'use client';
import Link from 'next/link';

/** Friendly message instead of a blank error page (e.g. if the database is briefly unreachable). */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: '4rem 1rem', textAlign: 'center' }}>
      <h1 style={{ fontSize: '1.6rem', marginBottom: '0.5rem' }}>Something went wrong</h1>
      <p style={{ marginBottom: '1.5rem' }}>Please try again in a moment. If it keeps happening, message us on WhatsApp.</p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          onClick={reset}
          style={{ background: 'var(--primary)', color: '#fff', border: 0, borderRadius: 12, padding: '0.8rem 1.4rem', fontWeight: 700, fontSize: '1rem' }}
        >
          Try again
        </button>
        <Link href="/" style={{ padding: '0.8rem 1.4rem', fontWeight: 700 }}>Go home</Link>
      </div>
    </div>
  );
}
