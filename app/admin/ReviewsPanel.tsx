'use client';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import styles from './admin.module.css';
import { formatDate } from './format';
import type { AdminReview, Notify } from './types';

interface Props {
  reviews: AdminReview[];
  setReviews: React.Dispatch<React.SetStateAction<AdminReview[]>>;
  notify: Notify;
}

export default function ReviewsPanel({ reviews, setReviews, notify }: Props) {
  const [minRating, setMinRating] = useState(0);
  const [maxRating, setMaxRating] = useState(5);

  const filtered = reviews.filter((r) => r.rating >= minRating && r.rating <= maxRating);

  const remove = async (r: AdminReview) => {
    if (!window.confirm(`Delete this ${r.rating}-star review by ${r.userName || 'a customer'}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setReviews((prev) => prev.filter((x) => x.id !== r.id));
      notify('Review deleted');
    } catch {
      notify('Could not delete review', 'error');
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h1 className={styles.panelTitle}>Reviews</h1>
      </div>

      <div className={styles.chipRow}>
        {[
          { label: 'All', min: 0, max: 5 },
          { label: 'Low (1–2★)', min: 1, max: 2 },
          { label: '3★', min: 3, max: 3 },
          { label: 'Good (4–5★)', min: 4, max: 5 },
        ].map((f) => (
          <button
            key={f.label}
            className={`${styles.chip} ${minRating === f.min && maxRating === f.max ? styles.chipActive : ''}`}
            onClick={() => { setMinRating(f.min); setMaxRating(f.max); }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className={styles.card}><p className={styles.muted}>No reviews here yet.</p></div>
      ) : (
        <div className={styles.reviewList}>
          {filtered.map((r) => (
            <div key={r.id} className={styles.card}>
              <div className={styles.reviewHead}>
                <div>
                  <span className={styles.stars}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>{' '}
                  <strong>{r.productTitle}</strong>
                  <div className={styles.muted}>
                    {r.userName || 'Customer'}{r.userEmail ? ` · ${r.userEmail}` : ''} · {formatDate(r.createdAt)}
                  </div>
                </div>
                <button className={`${styles.iconBtn} ${styles.iconDanger}`} onClick={() => remove(r)} title="Delete review">
                  <Trash2 size={16} />
                </button>
              </div>
              {r.comment && <p style={{ marginTop: '0.5rem' }}>{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
