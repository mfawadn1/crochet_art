'use client';
import { useMemo } from 'react';
import { AlertTriangle, Clock, Wallet, TrendingUp, PackageX } from 'lucide-react';
import styles from './admin.module.css';
import { formatRs } from '@/lib/validation';
import { daysUntil, formatDate, isOpenOrder, statusClass } from './format';
import type { AdminOrder, AdminProduct } from './types';

interface Props {
  orders: AdminOrder[];
  products: AdminProduct[];
  onOpenOrder: (id: string) => void;
  onGoTo: (tab: 'Orders' | 'Products') => void;
}

export default function OverviewPanel({ orders, products, onOpenOrder, onGoTo }: Props) {
  const stats = useMemo(() => {
    const now = new Date();
    const monthKey = now.toISOString().slice(0, 7);
    const live = orders.filter((o) => o.status !== 'Cancelled');

    const paid = live.filter((o) => o.paymentStatus === 'Paid');
    const revenueAll = paid.reduce((s, o) => s + (o.totalAmount ?? 0), 0);
    const revenueMonth = paid
      .filter((o) => o.date.slice(0, 7) === monthKey)
      .reduce((s, o) => s + (o.totalAmount ?? 0), 0);

    const unpaid = live.filter((o) => o.paymentStatus !== 'Paid' && o.paymentStatus !== 'Refunded');
    const outstanding = unpaid.reduce((s, o) => s + (o.totalAmount ?? 0), 0);

    const pending = orders.filter((o) => o.status === 'Pending');
    const inProgress = orders.filter((o) => ['Confirmed', 'In Progress', 'Ready'].includes(o.status));
    const ordersThisMonth = orders.filter((o) => o.date.slice(0, 7) === monthKey).length;

    const dueSoon = orders
      .filter((o) => isOpenOrder(o.status))
      .map((o) => ({ order: o, days: daysUntil(o.neededBy) }))
      .filter((x): x is { order: AdminOrder; days: number } => x.days !== null && x.days <= 7)
      .sort((a, b) => a.days - b.days);

    const customNeedsQuote = orders.filter(
      (o) => o.orderType === 'Custom' && isOpenOrder(o.status) && !o.totalAmount,
    );

    const topProducts = [...products].filter((p) => p.soldCount > 0).sort((a, b) => b.soldCount - a.soldCount).slice(0, 5);
    const outOfStock = products.filter((p) => !p.inStock && !p.isArchived);

    return {
      revenueAll, revenueMonth, outstanding, unpaidCount: unpaid.length,
      pending, inProgress, ordersThisMonth, dueSoon, customNeedsQuote, topProducts, outOfStock,
    };
  }, [orders, products]);

  return (
    <div className={styles.panel}>
      <h1 className={styles.panelTitle}>Overview</h1>

      <div className={styles.statGrid}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}><Wallet size={16} /> Paid revenue (this month)</span>
          <strong className={styles.statValue}>{formatRs(stats.revenueMonth)}</strong>
          <span className={styles.statHint}>All time: {formatRs(stats.revenueAll)}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}><AlertTriangle size={16} /> Awaiting payment</span>
          <strong className={styles.statValue}>{formatRs(stats.outstanding)}</strong>
          <span className={styles.statHint}>{stats.unpaidCount} unpaid orders</span>
        </div>
        <button className={`${styles.statCard} ${styles.statClickable}`} onClick={() => onGoTo('Orders')}>
          <span className={styles.statLabel}><Clock size={16} /> New orders to review</span>
          <strong className={styles.statValue}>{stats.pending.length}</strong>
          <span className={styles.statHint}>{stats.inProgress.length} in progress</span>
        </button>
        <div className={styles.statCard}>
          <span className={styles.statLabel}><TrendingUp size={16} /> Orders this month</span>
          <strong className={styles.statValue}>{stats.ordersThisMonth}</strong>
          <span className={styles.statHint}>{orders.length} total</span>
        </div>
      </div>

      <div className={styles.overviewGrid}>
        <div className={styles.card}>
          <h3>Due within 7 days</h3>
          {stats.dueSoon.length === 0 ? (
            <p className={styles.muted}>No upcoming deadlines.</p>
          ) : (
            <ul className={styles.simpleList}>
              {stats.dueSoon.map(({ order, days }) => (
                <li key={order.id}>
                  <button className={styles.linkBtn} onClick={() => onOpenOrder(order.id)}>
                    {order.id} · {order.name}
                  </button>
                  <span className={days < 0 ? styles.textDanger : days <= 2 ? styles.textWarn : styles.muted}>
                    {days < 0 ? `${-days} day(s) overdue` : days === 0 ? 'Due today' : `in ${days} day(s)`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.card}>
          <h3>Custom orders needing a price</h3>
          {stats.customNeedsQuote.length === 0 ? (
            <p className={styles.muted}>All custom orders have a price set.</p>
          ) : (
            <ul className={styles.simpleList}>
              {stats.customNeedsQuote.slice(0, 8).map((o) => (
                <li key={o.id}>
                  <button className={styles.linkBtn} onClick={() => onOpenOrder(o.id)}>
                    {o.id} · {o.projectType}
                  </button>
                  <span className={styles.muted}>{o.name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.card}>
          <h3>Latest orders</h3>
          {orders.length === 0 ? (
            <p className={styles.muted}>No orders yet.</p>
          ) : (
            <ul className={styles.simpleList}>
              {orders.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <button className={styles.linkBtn} onClick={() => onOpenOrder(o.id)}>
                    {o.id} · {o.name}
                  </button>
                  <span>
                    <span className={`${styles.badge} ${styles[statusClass(o.status)] ?? ''}`}>{o.status}</span>{' '}
                    <span className={styles.muted}>{formatDate(o.date)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.card}>
          <h3>Best sellers</h3>
          {stats.topProducts.length === 0 ? (
            <p className={styles.muted}>No shop sales yet.</p>
          ) : (
            <ul className={styles.simpleList}>
              {stats.topProducts.map((p) => (
                <li key={p.id}>
                  <span>{p.title}</span>
                  <strong>{p.soldCount} sold</strong>
                </li>
              ))}
            </ul>
          )}
          {stats.outOfStock.length > 0 && (
            <button className={styles.warnNote} onClick={() => onGoTo('Products')}>
              <PackageX size={16} /> {stats.outOfStock.length} product(s) out of stock
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
