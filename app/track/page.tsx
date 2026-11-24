import type { Metadata } from 'next';
import Link from 'next/link';
import { Search, CheckCircle2, MessageCircle } from 'lucide-react';
import styles from './track.module.css';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = {
  title: 'Track Your Order | Crochet Art',
  robots: { index: false },
};

const STEPS = ['Pending', 'Confirmed', 'In Progress', 'Ready', 'Delivered'];

const STATUS_TEXT: Record<string, string> = {
  Pending: "We've received your order! We'll message you on WhatsApp to confirm details and payment.",
  Confirmed: 'Your order is confirmed and in our queue. We will start working on it soon.',
  'In Progress': "We are currently crafting your piece. It's coming to life!",
  Ready: 'Your item is finished! We are preparing it for delivery/pickup.',
  Delivered: 'Your order has been delivered. Enjoy! We would love a review.',
  Cancelled: 'This order has been cancelled. Message us on WhatsApp if you have any questions.',
};

const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric' });

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const rawId = Array.isArray(sp.id) ? sp.id[0] : sp.id;
  const orderId = (rawId || '').trim().toUpperCase().slice(0, 40);
  const isNew = sp.new === '1';

  let searchError = false;
  // Only non-personal fields are shown: anyone with an order ID can view this page.
  let order: Awaited<ReturnType<typeof findOrder>> = null;
  if (orderId) {
    try {
      order = await findOrder(orderId);
    } catch (error) {
      console.error('Error looking up order:', error);
      searchError = true;
    }
  }

  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/[^0-9]/g, '') || '';
  const waMessage = order
    ? `Hi Crochet Art! I just placed order ${order.id}.` +
      (order.orderType === 'Standard'
        ? `\n\n${order.items.map((i) => `${i.quantity}x ${i.product.title}`).join('\n')}\nTotal: Rs. ${(order.totalAmount ?? 0).toLocaleString('en-PK')}`
        : `\nProject: ${order.projectType}`) +
      '\n\nPlease confirm delivery charges and payment details.'
    : '';
  const waUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(waMessage || `Hi! I have a question about order ${orderId}`)}`;

  const stepIndex = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className={styles.trackContainer}>
      <div className="container">
        <h1 className={styles.title}>{isNew && order ? 'Thank You!' : 'Track Your Order'}</h1>

        {isNew && order && (
          <div className={styles.successBanner}>
            <CheckCircle2 size={28} aria-hidden />
            <div>
              <strong>Your order {order.id} has been placed.</strong>
              <p>Please save this order ID. Send us a quick WhatsApp message so we can confirm delivery and payment.</p>
              <a href={waUrl} target="_blank" rel="noopener noreferrer" className={styles.waButton}>
                <MessageCircle size={18} /> Confirm on WhatsApp
              </a>
            </div>
          </div>
        )}

        {!isNew && (
          <div className={styles.searchCard}>
            <p className="text-center" style={{ marginBottom: '2rem' }}>
              Enter your Order ID (e.g. CA-251125-001) to check the status of your order.
            </p>
            <form className={styles.searchForm} action="/track">
              <input
                type="text"
                name="id"
                placeholder="e.g. CA-251125-001"
                defaultValue={orderId}
                className={styles.searchInput}
                autoCapitalize="characters"
                required
              />
              <button type="submit" className={styles.searchButton}>
                <Search size={20} />
                Track
              </button>
            </form>
          </div>
        )}

        {orderId && (
          <div className={styles.resultsContainer}>
            {searchError ? (
              <div className={styles.errorBox}>
                Something went wrong connecting to our system. Please try again later or contact us on WhatsApp.
              </div>
            ) : order ? (
              <div className={styles.statusCard}>
                <div className={styles.statusHeader}>
                  <h2>Order #{order.id}</h2>
                  <span className={styles.dateText}>Placed {dateFmt.format(order.dateSubmitted)}</span>
                </div>

                {order.status === 'Cancelled' ? (
                  <div className={styles.statusDisplay}>
                    <div className={styles.statusLabel}>Current Status</div>
                    <div className={styles.statusBadge}>Cancelled</div>
                  </div>
                ) : (
                  <ol className={styles.timeline}>
                    {STEPS.map((step, i) => (
                      <li
                        key={step}
                        className={i < stepIndex ? styles.stepDone : i === stepIndex ? styles.stepCurrent : ''}
                        aria-current={i === stepIndex ? 'step' : undefined}
                      >
                        <span className={styles.stepDot}>{i < stepIndex ? '✓' : i + 1}</span>
                        <span className={styles.stepLabel}>{step}</span>
                      </li>
                    ))}
                  </ol>
                )}

                <div className={styles.statusExplanation}>
                  <p>{STATUS_TEXT[order.status] ?? order.status}</p>
                </div>

                {order.orderType === 'Standard' ? (
                  <div className={styles.itemsBox}>
                    {order.items.map((i) => (
                      <div key={i.id} className={styles.itemLine}>
                        <span>{i.quantity} × {i.product.title}</span>
                        <span>Rs. {(i.priceAtBuy * i.quantity).toLocaleString('en-PK')}</span>
                      </div>
                    ))}
                    <div className={`${styles.itemLine} ${styles.itemTotal}`}>
                      <span>Total</span>
                      <span>Rs. {(order.totalAmount ?? 0).toLocaleString('en-PK')}</span>
                    </div>
                  </div>
                ) : (
                  <div className={styles.projectType}>
                    Custom project: <strong>{order.projectType}</strong>
                    {order.totalAmount ? <> · Price: <strong>Rs. {order.totalAmount.toLocaleString('en-PK')}</strong></> : null}
                  </div>
                )}

                <div className={styles.paymentLine}>
                  Payment: <strong>{order.paymentStatus}</strong>
                </div>

                {!isNew && (
                  <a href={waUrl} target="_blank" rel="noopener noreferrer" className={styles.waLink}>
                    <MessageCircle size={16} /> Questions? Message us on WhatsApp
                  </a>
                )}
                {isNew && (
                  <p style={{ marginTop: '1rem' }}>
                    <Link href="/shop" style={{ color: 'var(--primary)', fontWeight: 600 }}>&larr; Continue shopping</Link>
                  </p>
                )}
              </div>
            ) : (
              <div className={styles.notFoundBox}>
                <h3>Order Not Found</h3>
                <p>We couldn&apos;t find an order with the ID <strong>{orderId}</strong>.</p>
                <p>Please check the ID and try again, or contact us on WhatsApp if you need help.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function findOrder(id: string) {
  return prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderType: true,
      projectType: true,
      status: true,
      paymentStatus: true,
      totalAmount: true,
      dateSubmitted: true,
      items: { select: { id: true, quantity: true, priceAtBuy: true, product: { select: { title: true } } } },
    },
  });
}
