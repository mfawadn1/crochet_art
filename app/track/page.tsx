import type { Metadata } from 'next';
import TrackForm from './TrackForm';
import styles from './track.module.css';

export const metadata: Metadata = {
  title: 'Find Your Order | Crochet Art',
  robots: { index: false },
};

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const id = typeof sp.id === 'string' ? sp.id.slice(0, 40) : '';

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <h1 className={styles.title}>Find your order</h1>
        <p className={styles.lead}>Enter your order ID and the WhatsApp number you used when ordering.</p>
        <TrackForm initialId={id} />
      </div>
    </div>
  );
}
