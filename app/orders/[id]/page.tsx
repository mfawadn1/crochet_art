import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, MessageCircle } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { tokensMatch } from '@/lib/orderAccess';
import { getSettings, availableMethods } from '@/lib/settings';
import { STATUS_LABELS, formatRs } from '@/lib/validation';
import MediaGallery from '@/components/MediaGallery';
import type { MediaItem } from '@/lib/media';
import { QuoteActions, PaymentPanel, SaveToDevice, AddressBox, MessageBox, CancelOrder } from './OrderClient';
import styles from './orderPage.module.css';

export const metadata: Metadata = {
  title: 'Your Order | Crochet Art',
  robots: { index: false, follow: false },
};

const STEPS = [
  { label: 'Request sent', statuses: ['Pending'] },
  { label: 'Quote', statuses: ['Quoted', 'Changes Requested'] },
  { label: 'Confirmed', statuses: ['Confirmed'] },
  { label: 'Being made', statuses: ['In Progress'] },
  { label: 'Ready', statuses: ['Ready'] },
  { label: 'On the way', statuses: ['Shipped'] },
  { label: 'Delivered', statuses: ['Delivered'] },
];

const NEXT_STEP_TEXT: Record<string, string> = {
  Pending: "We're looking at your request and will send you a price here soon. We'll also message you on WhatsApp.",
  Quoted: 'Your quote is ready! Check the price below and accept it, or ask for changes.',
  'Changes Requested': "We got your message and will send an updated quote soon.",
  Confirmed: "Your order is confirmed. Choose how you'd like to pay below, and we'll start making it.",
  'In Progress': "We're making your order right now. Updates and photos will appear here.",
  Ready: "Your order is ready! We'll send it to you soon.",
  Shipped: 'Your order is on the way to you.',
  Delivered: "Your order has been delivered. We hope you love it!",
  Cancelled: 'This order was cancelled. Message us on WhatsApp if you have questions.',
};

const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default async function CustomerOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const token = typeof sp.k === 'string' ? sp.k : '';
  const isNew = sp.new === '1';

  const order = await prisma.order.findUnique({
    where: { id: decodeURIComponent(id) },
    include: {
      items: { include: { product: { select: { title: true } } } },
      media: { orderBy: { createdAt: 'asc' } },
      events: { orderBy: { createdAt: 'desc' }, take: 50 },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!order || !tokensMatch(order.accessToken, token)) {
    return (
      <div className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.card}>
            <h1 className={styles.h1}>Order link not valid</h1>
            <p>This link is incomplete or has expired. You can find your order with its ID and your phone number.</p>
            <Link href="/track" className={styles.primaryLink}>Find my order</Link>
          </div>
        </div>
      </div>
    );
  }

  const settings = await getSettings();
  const methods = availableMethods(settings);
  const whatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/\D/g, '');
  const waLink = `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi Crochet Art! About my order ${order.id}: `)}`;

  const stepIndex = STEPS.findIndex((s) => s.statuses.includes(order.status));
  const isCustom = order.orderType !== 'Standard';
  const title = isCustom ? `Custom ${order.projectType ?? 'order'}` : 'Shop order';
  const accepted = ['Confirmed', 'In Progress', 'Ready', 'Shipped', 'Delivered'].includes(order.status);
  const quoteVisible = order.totalAmount !== null && order.status !== 'Pending' && order.quoteSentAt !== null;
  const progressMedia: MediaItem[] = order.media
    .filter((m) => m.kind === 'progress')
    .map((m) => ({ url: m.url, type: m.type === 'video' ? 'video' : 'image' }));
  const referenceMedia: MediaItem[] = order.media
    .filter((m) => m.kind === 'reference')
    .map((m) => ({ url: m.url, type: 'image' }));
  if (referenceMedia.length === 0 && order.imageUrl && isCustom) referenceMedia.push({ url: order.imageUrl, type: 'image' });
  const itemsTotal = order.items.reduce((s, i) => s + i.priceAtBuy * i.quantity, 0);
  const showPayment = accepted && order.paymentStatus !== 'Paid' && order.paymentStatus !== 'Refunded' && order.status !== 'Delivered';

  return (
    <div className={styles.page}>
      <SaveToDevice id={order.id} token={token} title={title} />
      <div className={styles.shell}>
        {isNew && (
          <div className={styles.successBanner} role="status">
            <Check size={22} />
            <div>
              <strong>Request sent!</strong>
              <p>
                Bookmark this page or find it later under <Link href="/my-orders">My Orders</Link>. We&apos;ll post your quote
                here and let you know on WhatsApp.
              </p>
            </div>
          </div>
        )}

        <header className={styles.header}>
          <div>
            <p className={styles.muted}>Order {order.id} · {dateFmt.format(order.dateSubmitted)}</p>
            <h1 className={styles.h1}>{title}</h1>
          </div>
          <span className={`${styles.statusPill} ${order.status === 'Cancelled' ? styles.pillCancelled : ''}`}>
            {STATUS_LABELS[order.status] ?? order.status}
          </span>
        </header>

        {order.status !== 'Cancelled' && (
          <ol className={styles.steps}>
            {STEPS.map((s, i) => (
              <li key={s.label} className={i < stepIndex ? styles.stepDone : i === stepIndex ? styles.stepCurrent : ''}>
                <span className={styles.dot}>{i < stepIndex ? <Check size={12} /> : null}</span>
                <span className={styles.stepLabel}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}

        <p className={styles.nextText}>{NEXT_STEP_TEXT[order.status] ?? ''}</p>

        {/* ---------- Quote ---------- */}
        {quoteVisible && (
          <section className={`${styles.card} ${order.status === 'Quoted' ? styles.highlight : ''}`}>
            <h2 className={styles.h2}>{order.status === 'Quoted' ? 'Your quote' : 'Price'}</h2>
            <dl className={styles.priceList}>
              <dt>{isCustom ? 'Making price' : 'Items'}</dt>
              <dd>{formatRs(order.quotedPrice ?? itemsTotal)}</dd>
              <dt>Delivery</dt>
              <dd>{order.deliveryFee ? formatRs(order.deliveryFee) : 'Free'}</dd>
              <dt className={styles.totalLabel}>Total</dt>
              <dd className={styles.totalValue}>{formatRs(order.totalAmount)}</dd>
            </dl>
            {order.readyBy && <p className={styles.muted}>Ready by: <strong>{dateFmt.format(new Date(order.readyBy))}</strong></p>}
            {order.quoteNote && <p className={styles.note}>{order.quoteNote}</p>}
            {order.status === 'Quoted' && <QuoteActions id={order.id} token={token} />}
          </section>
        )}

        {/* ---------- Payment ---------- */}
        {showPayment && (
          <PaymentPanel
            id={order.id}
            token={token}
            total={order.totalAmount ?? 0}
            paymentStatus={order.paymentStatus}
            paymentMethod={order.paymentMethod}
            methods={methods}
            settings={{
              jazzcashTitle: settings.jazzcashTitle,
              jazzcashNumber: settings.jazzcashNumber,
              easypaisaTitle: settings.easypaisaTitle,
              easypaisaNumber: settings.easypaisaNumber,
              bankName: settings.bankName,
              bankTitle: settings.bankTitle,
              bankAccount: settings.bankAccount,
              bankIban: settings.bankIban,
              paymentNote: settings.paymentNote,
            }}
            proofs={order.payments.map((p) => ({ id: p.id, method: p.method, amount: p.amount, status: p.status, date: dateFmt.format(p.createdAt) }))}
          />
        )}
        {accepted && order.paymentStatus === 'Paid' && (
          <div className={styles.paidBanner}><Check size={18} /> Payment received. Thank you!</div>
        )}

        {/* ---------- Progress photos & videos ---------- */}
        {progressMedia.length > 0 && (
          <section className={styles.card}>
            <h2 className={styles.h2}>Progress photos & videos</h2>
            <MediaGallery items={progressMedia} alt="Progress" aspect="wide" />
          </section>
        )}

        {/* ---------- What was ordered ---------- */}
        <section className={styles.card}>
          <h2 className={styles.h2}>{isCustom ? 'Your request' : 'Items'}</h2>
          {isCustom ? (
            <>
              <p className={styles.description}>{order.description}</p>
              <dl className={styles.details}>
                {order.colors && (<><dt>Colours</dt><dd>{order.colors}</dd></>)}
                {order.size && (<><dt>Size</dt><dd>{order.size}</dd></>)}
                {order.budget && (<><dt>Budget</dt><dd>{order.budget}</dd></>)}
                {order.neededBy && (<><dt>Needed by</dt><dd>{dateFmt.format(new Date(order.neededBy))}</dd></>)}
              </dl>
              {referenceMedia.length > 0 && (
                <div className={styles.refGrid}>
                  {referenceMedia.map((m) => (
                    <a key={m.url} href={m.url} target="_blank" rel="noopener noreferrer" className={styles.refThumb}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnails of the customer's own photos */}
                      <img src={m.url} alt="Your reference" loading="lazy" />
                    </a>
                  ))}
                </div>
              )}
            </>
          ) : (
            <ul className={styles.items}>
              {order.items.map((i) => (
                <li key={i.id}>
                  <span>{i.quantity} × {i.product.title}</span>
                  <span>{formatRs(i.priceAtBuy * i.quantity)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------- Delivery ---------- */}
        <section className={styles.card}>
          <h2 className={styles.h2}>Delivery to</h2>
          <p>{order.name} · {order.phone}</p>
          <p>{order.city}</p>
          <AddressBox id={order.id} token={token} address={order.address} locked={['Shipped', 'Delivered', 'Cancelled'].includes(order.status)} />
        </section>

        {/* ---------- Updates timeline ---------- */}
        <section className={styles.card}>
          <h2 className={styles.h2}>Updates</h2>
          <MessageBox id={order.id} token={token} />
          <ul className={styles.timeline}>
            {order.events.map((e) => (
              <li key={e.id} className={e.actor === 'admin' ? styles.fromShop : styles.fromYou}>
                <span className={styles.who}>{e.actor === 'admin' ? 'Crochet Art' : 'You'} · {timeFmt.format(e.createdAt)}</span>
                <span>{e.message}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.footerActions}>
          <a href={waLink} target="_blank" rel="noopener noreferrer" className={styles.waButton}>
            <MessageCircle size={18} /> Chat on WhatsApp
          </a>
          {['Pending', 'Quoted', 'Changes Requested'].includes(order.status) && <CancelOrder id={order.id} token={token} />}
        </div>
      </div>
    </div>
  );
}
