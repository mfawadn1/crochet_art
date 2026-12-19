'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Search } from 'lucide-react';
import styles from './track.module.css';

export default function TrackForm({ initialId }: { initialId: string }) {
  const router = useRouter();
  const [id, setId] = useState(initialId);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, phone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Order not found');
      router.push(`/orders/${encodeURIComponent(data.id)}?k=${encodeURIComponent(data.token)}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className={styles.card} onSubmit={submit}>
      <label className={styles.field}>
        <span>Order ID</span>
        <input
          value={id}
          onChange={(e) => setId(e.target.value.toUpperCase())}
          placeholder="e.g. CA-251220-001"
          autoCapitalize="characters"
          required
        />
      </label>
      <label className={styles.field}>
        <span>WhatsApp number</span>
        <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300 1234567" required />
      </label>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button type="submit" className={styles.button} disabled={busy}>
        {busy ? <Loader2 size={18} className={styles.spin} /> : <Search size={18} />} Find my order
      </button>
      <p className={styles.hint}>
        Ordered on this phone? Your orders are saved under <Link href="/my-orders">My Orders</Link>.
      </p>
    </form>
  );
}
