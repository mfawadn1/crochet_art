'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, ExternalLink, LogOut, Smartphone, Star, Trash2 } from 'lucide-react';
import type { SiteSettings } from '@/lib/settings';
import { formatDate } from './format';
import { useAdminApi } from './useAdminApi';
import styles from './admin.module.css';
import type { AdminReview, Notify } from './types';

export default function MorePanel({ settings, reviews, notify }: { settings: SiteSettings; reviews: AdminReview[]; notify: Notify }) {
  const router = useRouter();
  const { call, busy } = useAdminApi(notify);
  const [form, setForm] = useState(settings);
  const [section, setSection] = useState<'payments' | 'reviews' | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(settings);
  const field = (key: keyof SiteSettings, label: string, opts: { placeholder?: string; inputMode?: 'numeric' | 'tel' | 'text' } = {}) => (
    <label className={styles.field}>
      <span>{label}</span>
      <input
        value={String(form[key] ?? '')}
        inputMode={opts.inputMode}
        placeholder={opts.placeholder}
        maxLength={200}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  };

  return (
    <div>
      <h1 className={styles.pageTitle}>More</h1>

      <div className={styles.menuList}>
        <button className={styles.menuItem} onClick={() => setSection(section === 'payments' ? null : 'payments')} aria-expanded={section === 'payments'}>
          <span>💳 Payment details & settings</span>
          <span className={styles.muted}>{section === 'payments' ? 'Close' : 'Edit'}</span>
        </button>

        {section === 'payments' && (
          <section className={styles.block}>
            <p className={styles.sectionHelp}>Customers see these after they accept a quote. Leave a method empty to hide it.</p>
            <div className={styles.form}>
              <h4 className={styles.formHeading}>JazzCash</h4>
              {field('jazzcashNumber', 'JazzCash number', { inputMode: 'tel', placeholder: '03xx xxxxxxx' })}
              {field('jazzcashTitle', 'Account name')}
              <h4 className={styles.formHeading}>Easypaisa</h4>
              {field('easypaisaNumber', 'Easypaisa number', { inputMode: 'tel', placeholder: '03xx xxxxxxx' })}
              {field('easypaisaTitle', 'Account name')}
              <h4 className={styles.formHeading}>Bank transfer</h4>
              {field('bankName', 'Bank name', { placeholder: 'e.g. Meezan Bank' })}
              {field('bankTitle', 'Account title')}
              {field('bankAccount', 'Account number', { inputMode: 'numeric' })}
              {field('bankIban', 'IBAN (optional)', { placeholder: 'PK..' })}
              <h4 className={styles.formHeading}>Other</h4>
              <label className={styles.switch}>
                <input type="checkbox" checked={form.codEnabled} onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })} />
                <span>Allow cash on delivery</span>
              </label>
              <label className={styles.field}>
                <span>Payment note for customers</span>
                <textarea rows={2} maxLength={500} value={form.paymentNote} onChange={(e) => setForm({ ...form, paymentNote: e.target.value })} />
              </label>
            </div>
            <div className={styles.stickySave}>
              <button className={styles.btnPrimary} disabled={busy || !dirty} onClick={() => call('/api/admin/settings', 'PUT', form, 'Settings saved')}>
                {dirty ? 'Save settings' : 'Saved'}
              </button>
            </div>
          </section>
        )}

        <button className={styles.menuItem} onClick={() => setSection(section === 'reviews' ? null : 'reviews')} aria-expanded={section === 'reviews'}>
          <span>⭐ Reviews ({reviews.length})</span>
          <span className={styles.muted}>{section === 'reviews' ? 'Close' : 'View'}</span>
        </button>

        {section === 'reviews' && (
          <section className={styles.block}>
            {reviews.length === 0 && <p className={styles.muted}>No reviews yet.</p>}
            <ul className={styles.reviewList}>
              {reviews.map((r) => (
                <li key={r.id}>
                  <div>
                    <strong>{r.productTitle}</strong>
                    <span className={styles.stars} aria-label={`${r.rating} stars`}>
                      {Array.from({ length: r.rating }).map((_, i) => <Star key={i} size={13} fill="currentColor" />)}
                    </span>
                  </div>
                  {r.comment && <p>{r.comment}</p>}
                  <span className={styles.muted}>{r.userName ?? 'Customer'} · {formatDate(r.createdAt)}</span>
                  <button className={styles.btnDangerGhost} disabled={busy} onClick={() => call(`/api/admin/reviews?id=${r.id}`, 'DELETE', undefined, 'Review removed')}>
                    <Trash2 size={14} /> Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <a className={styles.menuItem} href="/api/admin/export">
          <span><Download size={16} /> Download all orders (CSV)</span>
        </a>
        <a className={styles.menuItem} href="/" target="_blank" rel="noopener noreferrer">
          <span><ExternalLink size={16} /> View website</span>
        </a>
        <div className={styles.menuItem}>
          <span><Smartphone size={16} /> Install as phone app</span>
        </div>
        <p className={styles.installHelp}>
          <strong>Android (Chrome):</strong> tap ⋮ menu → <em>Add to Home screen</em> / <em>Install app</em>.<br />
          <strong>iPhone (Safari):</strong> tap Share → <em>Add to Home Screen</em>.<br />
          The app icon shows a number when something needs your attention.
        </p>
        <button className={`${styles.menuItem} ${styles.menuDanger}`} onClick={logout}>
          <span><LogOut size={16} /> Log out</span>
        </button>
      </div>
    </div>
  );
}
