'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getSavedOrders, type SavedOrder } from '@/lib/myOrders';
import { STATUS_LABELS } from '@/lib/validation';
import styles from '../track/track.module.css';

interface AccountOrder {
  id: string;
  token: string;
  title: string;
  status: string;
}

export default function MyOrdersList({ accountOrders }: { accountOrders: AccountOrder[] }) {
  const [saved, setSaved] = useState<SavedOrder[] | null>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is only readable after hydration
  useEffect(() => setSaved(getSavedOrders()), []);

  if (saved === null) return null;

  const accountIds = new Set(accountOrders.map((o) => o.id));
  const deviceOnly = saved.filter((o) => !accountIds.has(o.id));
  const statusOf = new Map(accountOrders.map((o) => [o.id, o.status]));
  const all = [
    ...accountOrders.map((o) => ({ id: o.id, token: o.token, title: o.title })),
    ...deviceOnly,
  ];

  if (all.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No orders on this phone yet.</p>
        <p style={{ margin: '1rem 0' }}>
          <Link href="/order" className={styles.button} style={{ padding: '0 1.25rem', color: '#fff' }}>Order something custom</Link>
        </p>
        <p className={styles.hint}>Ordered on another phone? <Link href="/track">Find it with your order ID</Link>.</p>
      </div>
    );
  }

  return (
    <>
      <ul className={styles.list}>
        {all.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${encodeURIComponent(o.id)}?k=${encodeURIComponent(o.token)}`} className={styles.orderLink}>
              <span>
                <strong>{o.title}</strong>
                <span style={{ fontSize: '0.85rem', color: '#7a6a60' }}>{o.id}</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                {statusOf.get(o.id) && <span className={styles.status}>{STATUS_LABELS[statusOf.get(o.id)!] ?? statusOf.get(o.id)}</span>}
                <ChevronRight size={18} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.hint} style={{ marginTop: '1.5rem' }}>
        Missing an order? <Link href="/track">Find it with your order ID</Link>.
      </p>
    </>
  );
}
