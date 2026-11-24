'use client';
import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, Copy, MessageCircle, Phone, Printer, Search, Trash2 } from 'lucide-react';
import styles from './admin.module.css';
import { ORDER_STATUSES, PAYMENT_STATUSES, formatRs, whatsAppLink } from '@/lib/validation';
import { daysUntil, formatDate, statusClass } from './format';
import type { AdminOrder, Notify } from './types';

interface Props {
  orders: AdminOrder[];
  setOrders: React.Dispatch<React.SetStateAction<AdminOrder[]>>;
  openOrderId: string | null;
  setOpenOrderId: (id: string | null) => void;
  notify: Notify;
}

type OrderPatch = Partial<Pick<AdminOrder, 'status' | 'paymentStatus' | 'adminNotes' | 'totalAmount'>>;

async function patchOrders(ids: string[], patch: OrderPatch) {
  const res = await fetch('/api/admin/orders', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, ...patch }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Update failed');
  return data;
}

export default function OrdersPanel({ orders, setOrders, openOrderId, setOpenOrderId, notify }: Props) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [type, setType] = useState('All');
  const [payment, setPayment] = useState('All');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const applyLocal = (ids: string[], patch: OrderPatch) =>
    setOrders((prev) => prev.map((o) => (ids.includes(o.id) ? { ...o, ...patch } : o)));

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: orders.length };
    for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
    return counts;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return orders.filter((o) => {
      if (status !== 'All' && o.status !== status) return false;
      if (type !== 'All' && o.orderType !== type) return false;
      if (payment !== 'All' && o.paymentStatus !== payment) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && o.phone.replace(/\D/g, '').includes(qDigits)) ||
        (o.userEmail ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, query, status, type, payment]);

  const openOrder = orders.find((o) => o.id === openOrderId) ?? null;

  if (openOrder) {
    return (
      <OrderDetail
        key={openOrder.id}
        order={openOrder}
        onBack={() => setOpenOrderId(null)}
        onSaved={(patch) => applyLocal([openOrder.id], patch)}
        onDeleted={() => {
          setOrders((prev) => prev.filter((o) => o.id !== openOrder.id));
          setOpenOrderId(null);
          notify(`Order ${openOrder.id} deleted`);
        }}
        notify={notify}
      />
    );
  }

  const allVisibleSelected = filtered.length > 0 && filtered.every((o) => selected.has(o.id));
  const toggleAll = () => {
    const next = new Set(selected);
    if (allVisibleSelected) filtered.forEach((o) => next.delete(o.id));
    else filtered.forEach((o) => next.add(o.id));
    setSelected(next);
  };
  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const runBulk = async () => {
    if (!bulkStatus || selected.size === 0) return;
    const ids = [...selected];
    const [field, value] = bulkStatus.split(':');
    const patch: OrderPatch = field === 'status' ? { status: value } : { paymentStatus: value };
    setBusy(true);
    try {
      await patchOrders(ids, patch);
      applyLocal(ids, patch);
      setSelected(new Set());
      setBulkStatus('');
      notify(`Updated ${ids.length} order(s)`);
    } catch (e) {
      notify((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h1 className={styles.panelTitle}>Orders</h1>
      </div>

      <div className={styles.chipRow}>
        {['All', ...ORDER_STATUSES].map((s) => (
          <button
            key={s}
            className={`${styles.chip} ${status === s ? styles.chipActive : ''}`}
            onClick={() => setStatus(s)}
          >
            {s} <span className={styles.chipCount}>{statusCounts[s] || 0}</span>
          </button>
        ))}
      </div>

      <div className={styles.toolbar}>
        <label className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            placeholder="Search ID, name, phone, city…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select value={type} onChange={(e) => setType(e.target.value)} className={styles.select} aria-label="Order type">
          <option value="All">All types</option>
          <option value="Standard">Shop orders</option>
          <option value="Custom">Custom orders</option>
        </select>
        <select value={payment} onChange={(e) => setPayment(e.target.value)} className={styles.select} aria-label="Payment">
          <option value="All">Any payment</option>
          {PAYMENT_STATUSES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>

      {selected.size > 0 && (
        <div className={styles.bulkBar}>
          <strong>{selected.size} selected</strong>
          <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className={styles.select}>
            <option value="">Choose action…</option>
            <optgroup label="Set order status">
              {ORDER_STATUSES.map((s) => <option key={s} value={`status:${s}`}>{s}</option>)}
            </optgroup>
            <optgroup label="Set payment">
              {PAYMENT_STATUSES.map((p) => <option key={p} value={`payment:${p}`}>{p}</option>)}
            </optgroup>
          </select>
          <button className={styles.primaryBtn} disabled={!bulkStatus || busy} onClick={runBulk}>
            {busy ? 'Applying…' : 'Apply'}
          </button>
          <button className={styles.ghostBtn} onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      <div className={styles.tableCard}>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th><input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} aria-label="Select all" /></th>
                <th>Order</th>
                <th>Customer</th>
                <th>Type</th>
                <th>Total</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Needed by</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className={styles.emptyState}>No orders match these filters.</td></tr>
              ) : (
                filtered.map((o) => {
                  const days = o.status === 'Delivered' || o.status === 'Cancelled' ? null : daysUntil(o.neededBy);
                  return (
                    <tr key={o.id} className={styles.clickRow} onClick={() => setOpenOrderId(o.id)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggleOne(o.id)} aria-label={`Select ${o.id}`} />
                      </td>
                      <td>
                        <strong>{o.id}</strong>
                        <div className={styles.muted}>{formatDate(o.date)}</div>
                      </td>
                      <td>
                        {o.name}
                        <div className={styles.muted}>{o.city}</div>
                      </td>
                      <td>{o.orderType === 'Standard' ? `Shop (${o.items.reduce((s, i) => s + i.quantity, 0)} items)` : o.projectType}</td>
                      <td>{o.totalAmount ? formatRs(o.totalAmount) : <span className={styles.textWarn}>Not set</span>}</td>
                      <td><span className={`${styles.badge} ${styles[statusClass(o.status)] ?? ''}`}>{o.status}</span></td>
                      <td><span className={`${styles.badge} ${styles[statusClass(o.paymentStatus)] ?? ''}`}>{o.paymentStatus}</span></td>
                      <td>
                        {o.neededBy ? (
                          <span className={days !== null && days < 0 ? styles.textDanger : days !== null && days <= 3 ? styles.textWarn : ''}>
                            {o.neededBy}
                          </span>
                        ) : <span className={styles.muted}>—</span>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className={styles.muted} style={{ marginTop: '0.75rem' }}>
        Showing {filtered.length} of {orders.length} orders. Click a row to open it.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const STATUS_MESSAGES: Record<string, string> = {
  Pending: 'we have received your order and will confirm the details with you shortly.',
  Confirmed: 'your order is confirmed and in our queue. We will start crafting it soon!',
  'In Progress': 'we are now crafting your order. It is coming to life!',
  Ready: 'your order is ready! Let us arrange delivery/pickup.',
  Delivered: 'your order has been delivered. We hope you love it! We would really appreciate a review.',
  Cancelled: 'your order has been cancelled. Please message us if you have any questions.',
};

function OrderDetail({
  order,
  onBack,
  onSaved,
  onDeleted,
  notify,
}: {
  order: AdminOrder;
  onBack: () => void;
  onSaved: (patch: OrderPatch) => void;
  onDeleted: () => void;
  notify: Notify;
}) {
  const [notes, setNotes] = useState(order.adminNotes ?? '');
  const [total, setTotal] = useState(order.totalAmount?.toString() ?? '');
  const [busy, setBusy] = useState(false);

  const save = async (patch: OrderPatch, message: string) => {
    setBusy(true);
    try {
      const data = await patchOrders([order.id], patch);
      onSaved({ ...patch, ...data.data });
      notify(message);
    } catch (e) {
      notify((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete order ${order.id} permanently? This cannot be undone.\n\nTip: use status "Cancelled" instead if you want to keep a record.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders?id=${encodeURIComponent(order.id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      onDeleted();
    } catch (e) {
      notify((e as Error).message, 'error');
      setBusy(false);
    }
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied`);
    } catch {
      notify('Could not copy', 'error');
    }
  };

  const firstName = order.name.split(' ')[0];
  const totalText = order.totalAmount ? formatRs(order.totalAmount) : null;
  const waTemplates = [
    { label: 'Status update', text: `Hi ${firstName}! Update on your Crochet Art order ${order.id}: ${STATUS_MESSAGES[order.status] ?? order.status}` },
    ...(totalText && order.paymentStatus !== 'Paid'
      ? [{ label: 'Payment reminder', text: `Hi ${firstName}! A friendly reminder that payment of ${totalText} for your Crochet Art order ${order.id} is pending. Please share the payment screenshot here once done. Thank you!` }]
      : []),
    ...(order.orderType === 'Custom' && totalText
      ? [{ label: 'Send quote', text: `Hi ${firstName}! Thank you for your custom ${order.projectType?.toLowerCase() ?? ''} request (${order.id}). The price will be ${totalText}. Shall we go ahead?` }]
      : []),
    { label: 'Just open chat', text: '' },
  ];

  const itemsTotal = order.items.reduce((s, i) => s + i.priceAtBuy * i.quantity, 0);
  const days = daysUntil(order.neededBy);

  return (
    <div className={`${styles.panel} ${styles.printArea}`}>
      <div className={styles.detailTopBar}>
        <button className={styles.ghostBtn} onClick={onBack}><ArrowLeft size={16} /> Back to orders</button>
        <div className={styles.detailActions}>
          <button className={styles.ghostBtn} onClick={() => window.print()}><Printer size={16} /> Print</button>
          <button className={styles.dangerBtn} onClick={handleDelete} disabled={busy}><Trash2 size={16} /> Delete</button>
        </div>
      </div>

      <div className={styles.detailHeader}>
        <div>
          <h1 className={styles.panelTitle}>Order {order.id}</h1>
          <span className={styles.muted}>
            {order.orderType === 'Standard' ? 'Shop order' : 'Custom request'} · placed {formatDate(order.date)}
          </span>
        </div>
        <div className={styles.detailBadges}>
          <span className={`${styles.badge} ${styles[statusClass(order.status)] ?? ''}`}>{order.status}</span>
          <span className={`${styles.badge} ${styles[statusClass(order.paymentStatus)] ?? ''}`}>{order.paymentStatus}</span>
        </div>
      </div>

      {/* Quick status controls */}
      <div className={`${styles.card} ${styles.noPrint}`}>
        <div className={styles.controlsGrid}>
          <label className={styles.field}>
            <span>Order status</span>
            <select
              className={styles.select}
              value={order.status}
              disabled={busy}
              onChange={(e) => save({ status: e.target.value }, `Status set to ${e.target.value}`)}
            >
              {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Payment</span>
            <select
              className={styles.select}
              value={order.paymentStatus}
              disabled={busy}
              onChange={(e) => save({ paymentStatus: e.target.value }, `Payment set to ${e.target.value}`)}
            >
              {PAYMENT_STATUSES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <form
            className={styles.field}
            onSubmit={(e) => {
              e.preventDefault();
              save({ totalAmount: total === '' ? null : Number(total) }, 'Total saved');
            }}
          >
            <span>{order.orderType === 'Custom' ? 'Quoted price (Rs.)' : 'Order total (Rs.)'}</span>
            <div className={styles.inlineForm}>
              <input
                type="number"
                min="0"
                step="1"
                className={styles.input}
                value={total}
                placeholder="e.g. 3500"
                onChange={(e) => setTotal(e.target.value)}
              />
              <button className={styles.primaryBtn} disabled={busy || total === (order.totalAmount?.toString() ?? '')}>Save</button>
            </div>
          </form>
        </div>
      </div>

      <div className={styles.detailGrid}>
        <div className={styles.card}>
          <h3>Customer</h3>
          <dl className={styles.dl}>
            <dt>Name</dt><dd>{order.name}</dd>
            <dt>Phone</dt><dd>{order.phone}</dd>
            <dt>City</dt><dd>{order.city}</dd>
            {order.address && (<><dt>Address</dt><dd>{order.address}</dd></>)}
            {order.userEmail && (<><dt>Account</dt><dd>{order.userEmail}</dd></>)}
            {order.neededBy && (
              <>
                <dt>Needed by</dt>
                <dd>
                  {order.neededBy}
                  {days !== null && order.status !== 'Delivered' && order.status !== 'Cancelled' && (
                    <span className={days < 0 ? styles.textDanger : days <= 3 ? styles.textWarn : styles.muted}>
                      {' '}({days < 0 ? `${-days} days overdue` : days === 0 ? 'today' : `in ${days} days`})
                    </span>
                  )}
                </dd>
              </>
            )}
          </dl>
          <div className={`${styles.buttonRow} ${styles.noPrint}`}>
            <a className={styles.ghostBtn} href={`tel:${order.phone.replace(/[^\d+]/g, '')}`}><Phone size={16} /> Call</a>
            <button
              className={styles.ghostBtn}
              onClick={() => copy([order.name, order.phone, order.address, order.city].filter(Boolean).join('\n'), 'Delivery details')}
            >
              <Copy size={16} /> Copy delivery details
            </button>
          </div>
        </div>

        <div className={`${styles.card} ${styles.noPrint}`}>
          <h3>Message on WhatsApp</h3>
          <p className={styles.muted} style={{ marginBottom: '0.75rem' }}>Opens WhatsApp with a ready-made message you can edit before sending.</p>
          <div className={styles.waList}>
            {waTemplates.map((t) => (
              <a
                key={t.label}
                href={whatsAppLink(order.phone, t.text || undefined)}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.waBtn}
              >
                <MessageCircle size={16} /> {t.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      {order.orderType === 'Standard' ? (
        <div className={styles.card}>
          <h3>Items</h3>
          <table className={styles.itemsTable}>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.quantity} ×</td>
                  <td>{i.title}</td>
                  <td className={styles.right}>{formatRs(i.priceAtBuy)} each</td>
                  <td className={styles.right}><strong>{formatRs(i.priceAtBuy * i.quantity)}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Items total</td>
                <td className={styles.right}><strong>{formatRs(itemsTotal)}</strong></td>
              </tr>
              {order.totalAmount !== null && order.totalAmount !== itemsTotal && (
                <tr>
                  <td colSpan={3}>Order total (incl. delivery / adjustments)</td>
                  <td className={styles.right}><strong>{formatRs(order.totalAmount)}</strong></td>
                </tr>
              )}
            </tfoot>
          </table>
          {order.description && (
            <p style={{ marginTop: '1rem' }}><strong>Customer note:</strong> {order.description}</p>
          )}
        </div>
      ) : (
        <div className={styles.card}>
          <h3>Custom request</h3>
          <dl className={styles.dl}>
            <dt>Type</dt><dd>{order.projectType}</dd>
            <dt>Colors</dt><dd>{order.colors || '—'}</dd>
            <dt>Size</dt><dd>{order.size || '—'}</dd>
            <dt>Budget</dt><dd>{order.budget || '—'}</dd>
          </dl>
          <h4 style={{ marginTop: '1rem' }}>Description</h4>
          <p className={styles.descriptionText}>{order.description}</p>
          {order.imageUrl && (
            <>
              <h4 style={{ marginTop: '1rem' }}>Reference image</h4>
              <a href={order.imageUrl} target="_blank" rel="noopener noreferrer">
                <div className={styles.refImageWrapper}>
                  <Image src={order.imageUrl} alt="Customer reference" fill className={styles.refImage} sizes="400px" />
                </div>
              </a>
            </>
          )}
        </div>
      )}

      <div className={`${styles.card} ${styles.notesCard}`}>
        <h3>Private notes</h3>
        <p className={styles.muted}>Only visible to you (yarn used, delivery tracking number, etc.)</p>
        <textarea
          className={styles.textarea}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add private notes…"
          rows={4}
        />
        <button
          className={`${styles.primaryBtn} ${styles.noPrint}`}
          disabled={busy || notes === (order.adminNotes ?? '')}
          onClick={() => save({ adminNotes: notes }, 'Notes saved')}
        >
          Save notes
        </button>
      </div>
    </div>
  );
}
