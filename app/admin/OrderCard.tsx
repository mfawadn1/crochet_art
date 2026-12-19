'use client';
import { ChevronRight } from 'lucide-react';
import { STATUS_LABELS, formatRs } from '@/lib/validation';
import { daysUntil, formatDate, statusClass } from './format';
import styles from './admin.module.css';
import type { AdminOrder } from './types';

export function orderTitle(o: AdminOrder): string {
  if (o.orderType === 'Standard') {
    const first = o.items[0]?.title ?? 'Shop order';
    return o.items.length > 1 ? `${first} +${o.items.length - 1} more` : first;
  }
  return `Custom ${o.projectType ?? 'order'}`;
}

/** The date that matters most: our promised ready date, else the customer's needed-by date. */
export function dueDate(o: AdminOrder): string | null {
  return o.readyBy || o.neededBy;
}

export default function OrderCard({ order: o, onOpen, hint }: { order: AdminOrder; onOpen: (id: string) => void; hint?: string }) {
  const due = dueDate(o);
  const days = daysUntil(due);
  const open = o.status !== 'Delivered' && o.status !== 'Cancelled';

  return (
    <button className={styles.orderCard} onClick={() => onOpen(o.id)}>
      <div className={styles.orderCardMain}>
        <div className={styles.orderCardTop}>
          <strong>{o.name}</strong>
          <span className={`${styles.badge} ${styles[statusClass(o.status)] ?? ''}`}>{STATUS_LABELS[o.status] ?? o.status}</span>
        </div>
        <div className={styles.orderCardTitle}>{orderTitle(o)}</div>
        <div className={styles.orderCardMeta}>
          <span>{o.id}</span>
          <span>{o.city}</span>
          {o.totalAmount !== null && <span>{formatRs(o.totalAmount)}</span>}
          {o.paymentStatus !== 'Unpaid' && <span className={o.paymentStatus === 'Paid' ? styles.good : ''}>{o.paymentStatus}</span>}
          {open && days !== null && (
            <span className={days < 0 ? styles.bad : days <= 3 ? styles.warn : ''}>
              {days < 0 ? `${-days}d late` : days === 0 ? 'Due today' : `Due in ${days}d`}
            </span>
          )}
          {!due && <span>{formatDate(o.date)}</span>}
        </div>
        {hint && <div className={styles.orderCardHint}>{hint}</div>}
      </div>
      <ChevronRight size={20} className={styles.chevron} />
    </button>
  );
}
