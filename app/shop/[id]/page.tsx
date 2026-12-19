import type { Metadata } from 'next'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import styles from './shopDetail.module.css'
import ProductActions from './ProductActions'
import ProductReviews from '@/components/ProductReviews'
import MediaGallery from '@/components/MediaGallery'
import type { MediaItem } from '@/lib/media'

// Shared between generateMetadata and the page, so the DB is queried once.
const getProduct = cache(async (id: string) =>
  prisma.product.findFirst({
    where: { id, isArchived: false },
    include: {
      media: { orderBy: { position: 'asc' } },
      reviews: {
        orderBy: { createdAt: 'desc' },
        // Only public fields: never send reviewers' emails to the browser.
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          userId: true,
          user: { select: { name: true, image: true } },
        },
      },
    },
  }),
)

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const product = await getProduct((await params).id)
  if (!product) return { title: 'Product not found | Crochet Art' }
  return {
    title: `${product.title} | Crochet Art`,
    description: product.description.slice(0, 160),
    openGraph: { title: product.title, description: product.description.slice(0, 160), images: [product.imageUrl] },
  }
}

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const product = await getProduct((await params).id)
  if (!product) notFound()

  const reviews = product.reviews.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
  const media: MediaItem[] = product.media.length
    ? product.media.map((m) => ({ url: m.url, type: m.type === 'video' ? 'video' : 'image' }))
    : [{ url: product.imageUrl, type: 'image' }]
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0

  return (
    <div className={styles.pageContainer}>
      <div className="container">
        <Link href="/shop" className={styles.backLink}>&larr; Back to Shop</Link>

        <div className={styles.productLayout}>
          <div className={styles.imageSection}>
            <MediaGallery items={media} alt={product.title} priority />
          </div>

          <div className={styles.infoSection}>
            <p className={styles.category}>{product.category}</p>
            <h1 className={styles.title}>{product.title}</h1>
            {reviews.length > 0 && (
              <a href="#reviews" className={styles.ratingLink}>
                <span aria-hidden>{'★'.repeat(Math.round(avg))}{'☆'.repeat(5 - Math.round(avg))}</span>{' '}
                {avg.toFixed(1)} ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
              </a>
            )}
            <p className={styles.price}>Rs. {product.price.toLocaleString('en-PK')}</p>

            <div className={styles.description}>
              <h3>Product Details</h3>
              <p style={{ whiteSpace: 'pre-line' }}>{product.description}</p>
              <p><em>Note: Since all our items are handmade, slight variations may occur, making your piece truly unique!</em></p>
            </div>

            <ProductActions
              product={{
                id: product.id,
                title: product.title,
                price: product.price,
                imageUrl: product.imageUrl,
                inStock: product.inStock,
              }}
            />

            <div className={styles.customBox}>
              <p><strong>Want it your way?</strong> Different colours, size or name on it? We can make a custom version.</p>
              <Link href={`/order?ref=${product.id}`} className={styles.customBtn}>Order a custom version</Link>
            </div>
          </div>
        </div>

        <div id="reviews">
          <ProductReviews productId={product.id} reviews={reviews} />
        </div>
      </div>
    </div>
  )
}
