'use client';
import { useState } from 'react';
import {
  ArrowLeft, Camera, Check, Copy, ExternalLink, MessageCircle, Phone, Play, Send, Trash2, X,
} from 'lucide-react';
import { ORDER_STATUSES, PAYMENT_STATUSES, STATUS_LABELS, formatRs, whatsAppLink } from '@/lib/validation';
import { videoPoster } from '@/lib/media';
import { uploadDirect } from '@/lib/clientUpload';
import { formatDate, statusClass } from './format';
import { orderTitle } from './OrderCard';
import { useAdminApi } from './useAdminApi';
import styles from './admin.module.css';
import type { AdminOrder, Notify } from './types';

const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** The one obvious next button for each status. */
const NEXT: Record<string, { to: string; label: string; help: string }> = {
  Confirmed: { to: 'In Progress', label: 'Start making', help: 'Customer accepted the quote.' },
  'In Progress': { to: 'Ready', label: 'Mark as ready', help: 'Add progress photos below to keep the customer excited.' },
  Ready: { to: 'Shipped', label: 'Mark as sent', help: 'Once it is with the courier or rider.' },
  Shipped: { to: 'Delivered', label: 'Mark as delivered', help: 'When the customer has received it.' },
};

export default function OrderSheet({ order: o, onClose, notify }: { order: AdminOrder; onClose: () => void; notify: Notify }) {
  const { call, busy } = useAdminApi(notify);
  const firstName = o.name.split(' ')[0];

  // ---- customer link (for WhatsApp messages) ----
  const getLink = async (): Promise<string | null> => {
    const data = await call(`/api/admin/orders/${encodeURIComponent(o.id)}`, 'POST', { action: 'link' });
    return data?.link ? `${window.location.origin}${data.link}` : null;
  };
  const shareOnWhatsApp = async (text: (link: string) => string) => {
    // Open the window first (in the click) so phones don't block it as a popup.
    const win = window.open('about:blank', '_blank');
    const link = await getLink();
    if (!link) return win?.close();
    const url = whatsAppLink(o.phone, text(link));
    if (win) win.location.href = url;
    else window.location.href = url;
  };

  // ---- quote ----
  const isCustom = o.orderType !== 'Standard';
  const itemsTotal = o.items.reduce((s, i) => s + i.priceAtBuy * i.quantity, 0);
  const canQuote = ['Pending', 'Changes Requested', 'Quoted'].includes(o.status);
  const [editingQuote, setEditingQuote] = useState(o.status === 'Pending' || o.status === 'Changes Requested');
  const [quote, setQuote] = useState({
    quotedPrice: String(o.quotedPrice ?? (isCustom ? '' : itemsTotal)),
    deliveryFee: String(o.deliveryFee ?? ''),
    readyBy: o.readyBy ?? '',
    quoteNote: o.quoteNote ?? '',
  });
  const quoteTotal = (Number(quote.quotedPrice) || 0) + (Number(quote.deliveryFee) || 0);
  const [justQuoted, setJustQuoted] = useState(false);

  const sendQuote = async () => {
    const ok = await call(`/api/admin/orders/${encodeURIComponent(o.id)}`, 'POST', { action: 'quote', ...quote }, 'Quote saved');
    if (ok) {
      setEditingQuote(false);
      setJustQuoted(true);
    }
  };

  // ---- status / payment ----
  const setStatus = (status: string, message?: string) =>
    call('/api/admin/orders', 'PATCH', { ids: [o.id], status }, message ?? `Marked as ${STATUS_LABELS[status] ?? status}`);
  const setPayment = (paymentStatus: string) =>
    call('/api/admin/orders', 'PATCH', { ids: [o.id], paymentStatus }, 'Payment status updated');
  const reviewProof = (id: string, status: 'Accepted' | 'Rejected') =>
    call(`/api/admin/payments/${id}`, 'PATCH', { status }, status === 'Accepted' ? 'Payment confirmed' : 'Payment marked as not received');

  // ---- progress uploads ----
  const [uploading, setUploading] = useState<{ name: string; pct: number } | null>(null);
  const [caption, setCaption] = useState('');
  const uploadProgress = async (files: FileList | null) => {
    if (!files?.length) return;
    const done: { url: string; type: 'image' | 'video' }[] = [];
    try {
      for (const file of Array.from(files).slice(0, 10)) {
        setUploading({ name: file.name, pct: 0 });
        done.push(await uploadDirect(file, 'progress', (f) => setUploading({ name: file.name, pct: Math.round(f * 100) })));
      }
    } catch (e) {
      notify((e as Error).message, 'error');
    } finally {
      setUploading(null);
    }
    if (done.length) {
      const ok = await call(`/api/admin/orders/${encodeURIComponent(o.id)}`, 'POST', { action: 'progress', media: done, caption }, 'Added to the customer’s order page');
      if (ok) setCaption('');
    }
  };
  const progress = o.media.filter((m) => m.kind === 'progress');
  const references = o.media.filter((m) => m.kind === 'reference');
  if (references.length === 0 && o.imageUrl && isCustom) references.push({ id: 'legacy', url: o.imageUrl, type: 'image', kind: 'reference', caption: null });

  // ---- messages / notes ----
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState(o.adminNotes ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const next = NEXT[o.status];
  const pendingProofs = o.payments.filter((p) => p.status === 'Pending');

  return (
    <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={`Order ${o.id}`}>
      <header className={styles.sheetHeader}>
        <button className={styles.iconBtn} onClick={onClose} aria-label="Back"><ArrowLeft size={22} /></button>
        <div className={styles.sheetTitle}>
          <strong>{o.name}</strong>
          <span>{o.id} · {formatDate(o.date)}</span>
        </div>
        <span className={`${styles.badge} ${styles[statusClass(o.status)] ?? ''}`}>{STATUS_LABELS[o.status] ?? o.status}</span>
      </header>

      <div className={styles.sheetBody}>
        {/* Quick contact */}
        <div className={styles.quickRow}>
          <a className={styles.quickBtn} href={whatsAppLink(o.phone, `Hi ${firstName}! This is Crochet Art about your order ${o.id}. `)} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={20} /> WhatsApp
          </a>
          <a className={styles.quickBtn} href={`tel:${o.phone.replace(/[^\d+]/g, '')}`}><Phone size={20} /> Call</a>
          <button
            className={styles.quickBtn}
            onClick={async () => {
              const link = await getLink();
              if (!link) return;
              try {
                await navigator.clipboard.writeText(link);
                notify('Customer link copied');
              } catch {
                window.prompt('Copy this link:', link);
              }
            }}
          >
            <Copy size={20} /> Link
          </button>
        </div>

        {/* ---------- What they want ---------- */}
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>{orderTitle(o)}</h3>
          {isCustom ? (
            <>
              {o.description && <p className={styles.preLine}>{o.description}</p>}
              <dl className={styles.dl}>
                {o.colors && (<><dt>Colours</dt><dd>{o.colors}</dd></>)}
                {o.size && (<><dt>Size</dt><dd>{o.size}</dd></>)}
                {o.budget && (<><dt>Budget</dt><dd>{o.budget}</dd></>)}
                {o.neededBy && (<><dt>Needed by</dt><dd>{formatDate(o.neededBy)}</dd></>)}
              </dl>
              {references.length > 0 && (
                <div className={styles.thumbRow}>
                  {references.map((m) => (
                    <a key={m.id} href={m.url} target="_blank" rel="noopener noreferrer" className={styles.thumb}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- customer reference photo */}
                      <img src={m.url} alt="Reference" loading="lazy" />
                    </a>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <ul className={styles.itemList}>
                {o.items.map((i) => (
                  <li key={i.id}><span>{i.quantity} × {i.title}</span><span>{formatRs(i.priceAtBuy * i.quantity)}</span></li>
                ))}
              </ul>
              {o.description && <p className={styles.preLine}><strong>Note:</strong> {o.description}</p>}
              {o.neededBy && <p>Needed by {formatDate(o.neededBy)}</p>}
            </>
          )}
          <p className={styles.address}>
            <strong>Deliver to:</strong> {o.address ? `${o.address}, ` : ''}{o.city}
            {!o.address && <span className={styles.warn}> (no address yet)</span>}
            <br />{o.phone}{o.userEmail ? ` · ${o.userEmail}` : ''}
          </p>
        </section>

        {/* ---------- Quote ---------- */}
        {(canQuote || o.quoteSentAt) && o.status !== 'Cancelled' && (
          <section className={`${styles.block} ${editingQuote ? styles.blockFocus : ''}`}>
            <h3 className={styles.blockTitle}>Price</h3>
            {o.status === 'Changes Requested' && (
              <p className={styles.callout}>
                Customer asked: “{o.events.find((e) => e.type === 'changes')?.message ?? '—'}”
              </p>
            )}
            {editingQuote ? (
              <div className={styles.form}>
                <label className={styles.field}>
                  <span>{isCustom ? 'Price for making it (Rs)' : 'Items price (Rs)'}</span>
                  <input type="number" inputMode="numeric" min="0" value={quote.quotedPrice} onChange={(e) => setQuote({ ...quote, quotedPrice: e.target.value })} />
                </label>
                <label className={styles.field}>
                  <span>Delivery fee (Rs) — leave empty for free</span>
                  <input type="number" inputMode="numeric" min="0" value={quote.deliveryFee} onChange={(e) => setQuote({ ...quote, deliveryFee: e.target.value })} />
                </label>
                <label className={styles.field}>
                  <span>Ready by (optional)</span>
                  <input type="date" value={quote.readyBy} onChange={(e) => setQuote({ ...quote, readyBy: e.target.value })} />
                </label>
                <label className={styles.field}>
                  <span>Note to customer (optional)</span>
                  <textarea rows={2} maxLength={1000} value={quote.quoteNote} onChange={(e) => setQuote({ ...quote, quoteNote: e.target.value })} placeholder="e.g. Includes a gift box" />
                </label>
                <div className={styles.totalLine}>Total: <strong>{formatRs(quoteTotal)}</strong></div>
                <button className={styles.btnPrimary} disabled={busy || !quote.quotedPrice} onClick={sendQuote}>
                  <Send size={18} /> Send quote
                </button>
                {o.quoteSentAt && <button className={styles.btnGhost} onClick={() => setEditingQuote(false)}>Cancel</button>}
              </div>
            ) : (
              <>
                <dl className={styles.dl}>
                  <dt>{isCustom ? 'Making' : 'Items'}</dt><dd>{formatRs(o.quotedPrice)}</dd>
                  <dt>Delivery</dt><dd>{o.deliveryFee ? formatRs(o.deliveryFee) : 'Free'}</dd>
                  <dt>Total</dt><dd><strong>{formatRs(o.totalAmount)}</strong></dd>
                  {o.readyBy && (<><dt>Ready by</dt><dd>{formatDate(o.readyBy)}</dd></>)}
                </dl>
                {o.status === 'Quoted' && (
                  <p className={styles.sectionHelp}>Waiting for {firstName} to accept on the website.</p>
                )}
                {(justQuoted || o.status === 'Quoted') && (
                  <button
                    className={styles.btnWhatsApp}
                    onClick={() =>
                      shareOnWhatsApp(
                        (link) =>
                          `Hi ${firstName}! Your Crochet Art quote is ready: ${formatRs(o.totalAmount)}${o.deliveryFee ? ` (incl. delivery)` : ''}.\nYou can accept it or ask for changes here: ${link}`,
                      )
                    }
                  >
                    <MessageCircle size={18} /> Tell {firstName} on WhatsApp
                  </button>
                )}
                <div className={styles.btnRow}>
                  {canQuote && <button className={styles.btnSecondary} onClick={() => setEditingQuote(true)}>Change price</button>}
                  {o.status === 'Quoted' && (
                    <button className={styles.btnSecondary} disabled={busy} onClick={() => setStatus('Confirmed', 'Marked as accepted')}>
                      Customer agreed
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* ---------- Next step ---------- */}
        {next && (
          <section className={`${styles.block} ${styles.blockFocus}`}>
            <p className={styles.sectionHelp}>{next.help}</p>
            <button className={styles.btnPrimary} disabled={busy} onClick={() => setStatus(next.to)}>
              <Check size={18} /> {next.label}
            </button>
            {next.to === 'Shipped' && (
              <button
                className={styles.btnWhatsApp}
                onClick={() => shareOnWhatsApp((link) => `Hi ${firstName}! Your Crochet Art order ${o.id} is ready and on its way soon. Track it here: ${link}`)}
              >
                <MessageCircle size={18} /> Tell {firstName} it&apos;s ready
              </button>
            )}
          </section>
        )}

        {/* ---------- Payment ---------- */}
        {o.totalAmount !== null && (o.payments.length > 0 || ['Confirmed', 'In Progress', 'Ready', 'Shipped', 'Delivered'].includes(o.status)) && (
          <section className={`${styles.block} ${pendingProofs.length ? styles.blockFocus : ''}`}>
            <h3 className={styles.blockTitle}>Payment</h3>
            <p>
              <span className={`${styles.badge} ${styles[statusClass(o.paymentStatus)] ?? ''}`}>{o.paymentStatus}</span>
              {o.paymentMethod && <> · {o.paymentMethod === 'COD' ? 'Cash on delivery' : o.paymentMethod}</>}
            </p>
            {o.payments.map((p) => (
              <div key={p.id} className={styles.proof}>
                <a href={p.imageUrl} target="_blank" rel="noopener noreferrer" className={styles.proofImg}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- payment screenshot */}
                  <img src={p.imageUrl} alt="Payment screenshot" loading="lazy" />
                </a>
                <div className={styles.proofInfo}>
                  <strong>{p.method}{p.amount ? ` · ${formatRs(p.amount)}` : ''}</strong>
                  <span className={styles.muted}>{formatDate(p.date)} · {p.status === 'Pending' ? 'Needs checking' : p.status}</span>
                  {p.status === 'Pending' && (
                    <div className={styles.btnRow}>
                      <button className={styles.btnPrimarySm} disabled={busy} onClick={() => reviewProof(p.id, 'Accepted')}><Check size={16} /> Received</button>
                      <button className={styles.btnDangerSm} disabled={busy} onClick={() => reviewProof(p.id, 'Rejected')}><X size={16} /> Not received</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <label className={styles.fieldInline}>
              <span>Change payment status</span>
              <select value={o.paymentStatus} disabled={busy} onChange={(e) => setPayment(e.target.value)}>
                {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </section>
        )}

        {/* ---------- Progress photos & videos ---------- */}
        {['Confirmed', 'In Progress', 'Ready', 'Shipped', 'Delivered'].includes(o.status) && (
          <section className={styles.block}>
            <h3 className={styles.blockTitle}>Progress photos & videos</h3>
            <p className={styles.sectionHelp}>The customer sees these on their order page.</p>
            {progress.length > 0 && (
              <div className={styles.thumbRow}>
                {progress.map((m) => (
                  <div key={m.id} className={styles.thumb}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail */}
                    <img src={m.type === 'video' ? videoPoster(m.url, 300) : m.url} alt={m.caption ?? 'Progress'} loading="lazy" />
                    {m.type === 'video' && <span className={styles.playMark}><Play size={14} fill="currentColor" /></span>}
                    <button
                      className={styles.thumbRemove}
                      aria-label="Remove"
                      disabled={busy}
                      onClick={() => call(`/api/admin/orders/${encodeURIComponent(o.id)}`, 'POST', { action: 'removeMedia', mediaId: m.id }, 'Removed')}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <input className={styles.input} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional), e.g. Halfway done!" maxLength={300} />
            {uploading ? (
              <div className={styles.progressBar} aria-live="polite">
                <div style={{ width: `${uploading.pct}%` }} />
                <span>Uploading {uploading.name.slice(0, 20)}… {uploading.pct}%</span>
              </div>
            ) : (
              <label className={styles.btnSecondary}>
                <Camera size={18} /> Add photos / videos
                <input type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { uploadProgress(e.target.files); e.target.value = ''; }} />
              </label>
            )}
          </section>
        )}

        {/* ---------- Messages ---------- */}
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Messages & history</h3>
          <form
            className={styles.messageRow}
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call(`/api/admin/orders/${encodeURIComponent(o.id)}`, 'POST', { action: 'message', message }, 'Message posted')) setMessage('');
            }}
          >
            <input className={styles.input} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={`Message to ${firstName} (shows on their page)`} maxLength={1000} />
            <button className={styles.btnPrimarySm} disabled={busy || !message.trim()} aria-label="Send"><Send size={16} /></button>
          </form>
          <ul className={styles.timeline}>
            {o.events.map((e) => (
              <li key={e.id} className={e.actor === 'admin' ? styles.fromAdmin : styles.fromCustomer}>
                <span className={styles.muted}>{e.actor === 'admin' ? 'You' : firstName} · {timeFmt.format(new Date(e.date))}</span>
                <span className={styles.preLine}>{e.message}</span>
              </li>
            ))}
            {o.events.length === 0 && <li className={styles.muted}>No history yet.</li>}
          </ul>
        </section>

        {/* ---------- Private notes ---------- */}
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Private notes</h3>
          <textarea className={styles.input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Only you can see this (yarn used, costs…)" maxLength={5000} />
          {notes !== (o.adminNotes ?? '') && (
            <button className={styles.btnSecondary} disabled={busy} onClick={() => call('/api/admin/orders', 'PATCH', { ids: [o.id], adminNotes: notes }, 'Notes saved')}>
              Save notes
            </button>
          )}
        </section>

        {/* ---------- Other actions ---------- */}
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Other</h3>
          <label className={styles.fieldInline}>
            <span>Set status</span>
            <select value={o.status} disabled={busy} onChange={(e) => setStatus(e.target.value)}>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </label>
          <div className={styles.btnRow}>
            <button className={styles.btnGhost} onClick={async () => { const l = await getLink(); if (l) window.open(l, '_blank'); }}>
              <ExternalLink size={16} /> Open customer page
            </button>
            <button className={styles.btnGhost} onClick={() => window.print()}>Print</button>
          </div>
          {!confirmDelete ? (
            <button className={styles.btnDangerGhost} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete order</button>
          ) : (
            <div className={styles.confirmBox}>
              <p>Delete order {o.id} forever? This can&apos;t be undone. (To stop an order, set it to Cancelled instead.)</p>
              <div className={styles.btnRow}>
                <button
                  className={styles.btnDangerSm}
                  disabled={busy}
                  onClick={async () => {
                    if (await call(`/api/admin/orders?id=${encodeURIComponent(o.id)}`, 'DELETE', undefined, 'Order deleted')) onClose();
                  }}
                >
                  Yes, delete
                </button>
                <button className={styles.btnSecondary} onClick={() => setConfirmDelete(false)}>Keep it</button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
