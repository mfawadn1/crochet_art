'use client';
import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import OrderCard from './OrderCard';
import styles from './admin.module.css';
import type { AdminOrder } from './types';

const FILTERS: { id: string; label: string; match: (o: AdminOrder) => boolean }[] = [
  { id: 'open', label: 'Open', match: (o) => o.status !== 'Delivered' && o.status !== 'Cancelled' },
  { id: 'quote', label: 'Need price', match: (o) => o.status === 'Pending' || o.status === 'Changes Requested' },
  { id: 'waiting', label: 'Waiting for customer', match: (o) => o.status === 'Quoted' },
  { id: 'making', label: 'Being made', match: (o) => o.status === 'Confirmed' || o.status === 'In Progress' },
  { id: 'ready', label: 'Ready / sent', match: (o) => o.status === 'Ready' || o.status === 'Shipped' },
  { id: 'unpaid', label: 'Not paid', match: (o) => o.status !== 'Cancelled' && o.paymentStatus !== 'Paid' && o.totalAmount !== null },
  { id: 'done', label: 'Delivered', match: (o) => o.status === 'Delivered' },
  { id: 'cancelled', label: 'Cancelled', match: (o) => o.status === 'Cancelled' },
  { id: 'all', label: 'All', match: () => true },
];

export default function OrdersPanel({ orders, onOpen }: { orders: AdminOrder[]; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState('open');
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) ?? FILTERS[0];
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return orders.filter((o) => {
      if (!f.match(o)) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        (o.description ?? '').toLowerCase().includes(q) ||
        (digits.length >= 4 && o.phone.replace(/\D/g, '').includes(digits))
      );
    });
  }, [orders, filter, query]);

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Orders</h1>
        <a href="/api/admin/export" className={styles.iconLink} aria-label="Download all orders as a spreadsheet">
          <Download size={18} /> CSV
        </a>
      </div>

      <label className={styles.searchBox}>
        <Search size={18} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, phone, order ID…"
          aria-label="Search orders"
        />
      </label>

      <div className={styles.chipRow} role="tablist">
        {FILTERS.map((f) => {
          const n = orders.filter(f.match).length;
          return (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              className={`${styles.chip} ${filter === f.id ? styles.chipActive : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label} <span>{n}</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <div className={styles.emptyState}><p>No orders here.</p></div>
      ) : (
        <div className={styles.cardList}>
          {list.map((o) => (
            <OrderCard key={o.id} order={o} onOpen={onOpen} />
          ))}
        </div>
      )}
    </div>
  );
}
