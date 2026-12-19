'use client';
import { CheckCircle2 } from 'lucide-react';
import { formatRs } from '@/lib/validation';
import OrderCard, { dueDate } from './OrderCard';
import { daysUntil } from './format';
import styles from './admin.module.css';
import type { AdminOrder } from './types';

const OPEN = ['Pending', 'Quoted', 'Changes Requested', 'Confirmed', 'In Progress', 'Ready', 'Shipped'];

export default function InboxPanel({
  orders,
  onOpen,
  onGoOrders,
}: {
  orders: AdminOrder[];
  onOpen: (id: string) => void;
  onGoOrders: () => void;
}) {
  const newRequests = orders.filter((o) => o.status === 'Pending');
  const changes = orders.filter((o) => o.status === 'Changes Requested');
  const payments = orders.filter((o) => o.payments.some((p) => p.status === 'Pending'));
  const dueSoon = orders
    .filter((o) => ['Confirmed', 'In Progress'].includes(o.status))
    .filter((o) => {
      const d = daysUntil(dueDate(o));
      return d !== null && d <= 3;
    })
    .sort((a, b) => (daysUntil(dueDate(a)) ?? 0) - (daysUntil(dueDate(b)) ?? 0));
  const toSend = orders.filter((o) => o.status === 'Ready');

  const openCount = orders.filter((o) => OPEN.includes(o.status)).length;
  const making = orders.filter((o) => o.status === 'In Progress' || o.status === 'Confirmed').length;
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthIncome = orders
    .filter((o) => o.paymentStatus === 'Paid' && new Date(o.date) >= monthStart)
    .reduce((s, o) => s + (o.totalAmount ?? 0), 0);

  const lastCustomerMessage = (o: AdminOrder) =>
    o.events.find((e) => e.actor === 'customer' && (e.type === 'changes' || e.type === 'message'))?.message ?? undefined;

  const sections: { title: string; help: string; list: AdminOrder[]; hint?: (o: AdminOrder) => string | undefined }[] = [
    { title: 'New requests', help: 'Send these customers a price', list: newRequests, hint: (o) => o.description?.slice(0, 90) ?? undefined },
    { title: 'Changes requested', help: 'Customer replied to your quote', list: changes, hint: lastCustomerMessage },
    {
      title: 'Payments to check',
      help: 'Check your account, then confirm',
      list: payments,
      hint: (o) => {
        const p = o.payments.find((x) => x.status === 'Pending');
        return p ? `${p.method}${p.amount ? ` · ${formatRs(p.amount)}` : ''}` : undefined;
      },
    },
    { title: 'Due soon', help: 'Due in the next 3 days', list: dueSoon },
    { title: 'Ready to send', help: 'Mark as sent once it is with the courier', list: toSend },
  ];

  const empty = sections.every((s) => s.list.length === 0);

  return (
    <div>
      <h1 className={styles.pageTitle}>Inbox</h1>

      <div className={styles.statsRow}>
        <button className={styles.statCard} onClick={onGoOrders}>
          <span className={styles.statValue}>{openCount}</span>
          <span className={styles.statLabel}>Open orders</span>
        </button>
        <div className={styles.statCard}>
          <span className={styles.statValue}>{making}</span>
          <span className={styles.statLabel}>Being made</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statValue}>{monthIncome >= 100000 ? `${Math.round(monthIncome / 1000)}k` : monthIncome.toLocaleString('en-PK')}</span>
          <span className={styles.statLabel}>Paid this month (Rs)</span>
        </div>
      </div>

      {empty && (
        <div className={styles.emptyState}>
          <CheckCircle2 size={40} />
          <p><strong>All caught up!</strong></p>
          <p>New requests, replies and payments will show up here.</p>
        </div>
      )}

      {sections
        .filter((s) => s.list.length > 0)
        .map((s) => (
          <section key={s.title} className={styles.inboxSection}>
            <h2 className={styles.sectionTitle}>
              {s.title} <span className={styles.count}>{s.list.length}</span>
            </h2>
            <p className={styles.sectionHelp}>{s.help}</p>
            <div className={styles.cardList}>
              {s.list.map((o) => (
                <OrderCard key={o.id} order={o} onOpen={onOpen} hint={s.hint?.(o)} />
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
