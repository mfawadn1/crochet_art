'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { MediaItem, thumbOf, videoPoster, videoSrc } from '@/lib/media';
import styles from './MediaGallery.module.css';

interface Props {
  items: MediaItem[];
  alt: string;
  /** Square slides for product pages; 4:3 for order updates. */
  aspect?: 'square' | 'wide';
  priority?: boolean;
}

/** Swipeable gallery of photos and videos (native scroll-snap), with a full-screen viewer for photos. */
export default function MediaGallery({ items, alt, aspect = 'square', priority = false }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState<string | null>(null);

  const scrollTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(items.length - 1, i));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
  };

  // Pause videos that are swiped away.
  useEffect(() => {
    track.current?.querySelectorAll('video').forEach((v) => {
      if (Number(v.dataset.index) !== index && !v.paused) v.pause();
    });
  }, [index]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoomed(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  if (items.length === 0) return null;

  return (
    <div className={styles.gallery}>
      <div
        ref={track}
        className={`${styles.track} ${aspect === 'wide' ? styles.wide : ''}`}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {items.map((item, i) => (
          <div key={item.url + i} className={styles.slide}>
            {item.type === 'video' ? (
              <video
                data-index={i}
                className={styles.video}
                src={videoSrc(item.url)}
                poster={videoPoster(item.url)}
                controls
                playsInline
                muted
                preload="metadata"
              />
            ) : (
              <button type="button" className={styles.imageBtn} onClick={() => setZoomed(item.url)} aria-label="View full screen">
                <Image
                  src={item.url}
                  alt={`${alt} ${i + 1}`}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  style={{ objectFit: 'cover' }}
                  priority={priority && i === 0}
                />
              </button>
            )}
          </div>
        ))}
      </div>

      {items.length > 1 && (
        <>
          <button type="button" className={`${styles.arrow} ${styles.prev}`} onClick={() => scrollTo(index - 1)} disabled={index === 0} aria-label="Previous">
            <ChevronLeft size={20} />
          </button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={() => scrollTo(index + 1)} disabled={index === items.length - 1} aria-label="Next">
            <ChevronRight size={20} />
          </button>
          <div className={styles.thumbs}>
            {items.map((item, i) => (
              <button
                key={item.url + i}
                type="button"
                className={`${styles.thumb} ${i === index ? styles.thumbActive : ''}`}
                onClick={() => scrollTo(i)}
                aria-label={`Show ${item.type} ${i + 1}`}
              >
                <Image src={thumbOf(item, 160)} alt="" fill sizes="64px" style={{ objectFit: 'cover' }} />
                {item.type === 'video' && <span className={styles.playBadge}><Play size={12} fill="currentColor" /></span>}
              </button>
            ))}
          </div>
        </>
      )}

      {zoomed && (
        <div className={styles.lightbox} role="dialog" aria-modal="true" onClick={() => setZoomed(null)}>
          <button type="button" className={styles.close} aria-label="Close" onClick={() => setZoomed(null)}>
            <X size={24} />
          </button>
          <div className={styles.lightboxImage}>
            <Image src={zoomed} alt={alt} fill sizes="100vw" style={{ objectFit: 'contain' }} />
          </div>
        </div>
      )}
    </div>
  );
}
