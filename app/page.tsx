import Image from 'next/image';
import Link from 'next/link';
import { Play, Star } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { thumbOf } from '@/lib/media';
import { PROJECT_TYPES } from '@/lib/validation';
import styles from './page.module.css';

export const revalidate = 300;

const HOW_IT_WORKS = [
  { title: 'Tell us your idea', text: 'Pick what you want, describe it and add photos if you have them.' },
  { title: 'Get your price', text: 'We send you a quote on the website. Accept it or ask for changes.' },
  { title: 'We make it by hand', text: 'Pay by JazzCash, Easypaisa, bank or cash on delivery. See progress photos as we go.' },
  { title: 'Delivered to you', text: 'We send it to your door anywhere in Pakistan.' },
];

export default async function Home() {
  const [projects, reviews] = await Promise.all([
    prisma.product
      .findMany({
        where: { isArchived: false },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          title: true,
          imageUrl: true,
          media: { orderBy: { position: 'asc' }, select: { url: true, type: true } },
        },
      })
      .catch(() => []),
    prisma.review
      .findMany({
        where: { rating: { gte: 4 }, comment: { not: '' } },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: { id: true, rating: true, comment: true, user: { select: { name: true } } },
      })
      .catch(() => []),
  ]);

  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroOverlay}>
          <div className={`container ${styles.heroInner}`}>
            <p className={styles.heroKicker}>Handmade in Pakistan</p>
            <h1 className={styles.heroTitle}>Crochet made just for you</h1>
            <p className={styles.heroSubtitle}>
              Toys, bags, blankets, clothes and gifts, made in your colours and size. Tell us your idea and get a price.
            </p>
            <div className={styles.heroButtons}>
              <Link href="/order" className={styles.heroCta}>Start a custom order</Link>
              <Link href="/gallery" className={styles.heroSecondary}>See our work</Link>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className="container">
          <h2 className={styles.sectionTitle}>What would you like made?</h2>
          <div className={styles.typeGrid}>
            {PROJECT_TYPES.map((t) => (
              <Link key={t.value} href={`/order?type=${encodeURIComponent(t.value)}`} className={styles.typeTile}>
                <span className={styles.typeEmoji} aria-hidden>{t.emoji}</span>
                <span>{t.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.altSection}`}>
        <div className="container">
          <h2 className={styles.sectionTitle}>How it works</h2>
          <ol className={styles.steps}>
            {HOW_IT_WORKS.map((s, i) => (
              <li key={s.title} className={styles.step}>
                <span className={styles.stepNumber}>{i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {projects.length > 0 && (
        <section className={styles.section}>
          <div className="container">
            <h2 className={styles.sectionTitle}>Recent work</h2>
            <div className={styles.workGrid}>
              {projects.map((p) => {
                const first = p.media[0] ?? { url: p.imageUrl, type: 'image' };
                const hasVideo = p.media.some((m) => m.type === 'video');
                return (
                  <Link key={p.id} href={`/shop/${p.id}`} className={styles.workItem}>
                    <Image
                      src={thumbOf({ url: first.url, type: first.type === 'video' ? 'video' : 'image' }, 600)}
                      alt={p.title}
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className={styles.workImage}
                    />
                    {hasVideo && <span className={styles.videoBadge}><Play size={12} fill="currentColor" /> Video</span>}
                    <span className={styles.workTitle}>{p.title}</span>
                  </Link>
                );
              })}
            </div>
            <div className={styles.center}>
              <Link href="/gallery" className={styles.secondaryButton}>View full gallery</Link>
            </div>
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className={`${styles.section} ${styles.altSection}`}>
          <div className="container">
            <h2 className={styles.sectionTitle}>Happy customers</h2>
            <div className={styles.reviewsGrid}>
              {reviews.map((r) => (
                <figure key={r.id} className={styles.reviewCard}>
                  <div className={styles.stars} aria-label={`${r.rating} out of 5 stars`}>
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} fill="var(--primary)" color="var(--primary)" size={18} />
                    ))}
                  </div>
                  <blockquote className={styles.reviewText}>&ldquo;{r.comment}&rdquo;</blockquote>
                  <figcaption className={styles.reviewName}>{r.user.name?.split(' ')[0] ?? 'Customer'}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className={styles.finalCta}>
        <div className="container">
          <h2>Have an idea?</h2>
          <p>It only takes a minute to ask. Sending a request is free.</p>
          <Link href="/order" className={styles.heroCta}>Start a custom order</Link>
        </div>
      </section>
    </>
  );
}
