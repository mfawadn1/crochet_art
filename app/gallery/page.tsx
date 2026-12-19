import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { thumbOf } from '@/lib/media';
import styles from './gallery.module.css';

export const metadata: Metadata = {
  title: 'Gallery | Crochet Art',
  description: 'Photos and videos of handmade crochet pieces we have made. Tap any piece to order your own.',
};

export const revalidate = 300;

export default async function GalleryPage() {
  const projects = await prisma.product
    .findMany({
      where: { isArchived: false },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        category: true,
        imageUrl: true,
        media: { orderBy: { position: 'asc' }, select: { url: true, type: true } },
      },
      take: 60,
    })
    .catch(() => []);

  // One tile per photo/video, so videos show up in the gallery too.
  const tiles = projects.flatMap((p) => {
    const media = p.media.length ? p.media : [{ url: p.imageUrl, type: 'image' }];
    return media.map((m, i) => ({
      key: `${p.id}-${i}`,
      href: `/shop/${p.id}`,
      title: p.title,
      category: p.category,
      thumb: thumbOf({ url: m.url, type: m.type === 'video' ? 'video' : 'image' }, 600),
      isVideo: m.type === 'video',
    }));
  });

  return (
    <div className={styles.galleryContainer}>
      <div className="container">
        <h1 className={styles.title}>Our Gallery</h1>
        <p className={styles.lead}>Pieces we&apos;ve made by hand. Tap one to see more, or order your own version.</p>

        {tiles.length === 0 ? (
          <p className={styles.lead}>New photos coming soon!</p>
        ) : (
          <div className={styles.galleryGrid}>
            {tiles.map((t) => (
              <Link key={t.key} href={t.href} className={styles.galleryItem}>
                <Image src={t.thumb} alt={t.title} fill sizes="(max-width: 640px) 50vw, 25vw" className={styles.galleryImage} />
                {t.isVideo && (
                  <span className={styles.playIcon} aria-label="Video">
                    <Play size={22} fill="currentColor" />
                  </span>
                )}
                <div className={styles.overlay}>
                  <span>{t.title}</span>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className={styles.cta}>
          <p>Like something? We can make it in your colours and size.</p>
          <Link href="/order" className={styles.ctaButton}>Order something custom</Link>
        </div>
      </div>
    </div>
  );
}
