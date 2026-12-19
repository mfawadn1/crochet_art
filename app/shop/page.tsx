import type { Metadata } from 'next'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import Image from 'next/image'
import { Search } from 'lucide-react'
import styles from './shop.module.css'

export const metadata: Metadata = {
  title: 'Shop | Crochet Art',
  description: 'Handmade crochet amigurumi, bags, blankets and more, delivered across Pakistan.',
}

const SORTS: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }],
  'price-asc': [{ price: 'asc' }],
  'price-desc': [{ price: 'desc' }],
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
  const q = one(sp.q).trim().slice(0, 100)
  const category = one(sp.category).slice(0, 50)
  const sort = SORTS[one(sp.sort)] ? one(sp.sort) : 'newest'
  const inStockOnly = one(sp.instock) === '1'

  const where: Prisma.ProductWhereInput = {
    isArchived: false,
    ...(category ? { category } : {}),
    ...(inStockOnly ? { inStock: true } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const [products, categoryRows] = await Promise.all([
    // In-stock items first, then the chosen sort.
    prisma.product.findMany({
      where,
      orderBy: [{ inStock: 'desc' }, ...SORTS[sort]],
      include: { _count: { select: { media: { where: { type: 'video' } } } } },
    }),
    prisma.product.findMany({
      where: { isArchived: false },
      distinct: ['category'],
      select: { category: true },
      orderBy: { category: 'asc' },
    }),
  ])
  const categories = categoryRows.map((c) => c.category)
  const isFiltered = Boolean(q || category || inStockOnly)

  const categoryHref = (c: string) => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (c) params.set('category', c)
    if (sort !== 'newest') params.set('sort', sort)
    if (inStockOnly) params.set('instock', '1')
    const s = params.toString()
    return s ? `/shop?${s}` : '/shop'
  }

  return (
    <div className={styles.shopContainer}>
      <div className="container">
        <div className={styles.header}>
          <h1>Our Work</h1>
          <p>Pieces we&apos;ve made. Buy one as it is, or tap any item to order your own custom version.</p>
          <Link href="/order" className={styles.customBanner}>✨ Have your own idea? Order something custom →</Link>
        </div>

        {categories.length > 1 && (
          <nav className={styles.categoryRow} aria-label="Categories">
            <Link href={categoryHref('')} className={`${styles.categoryChip} ${!category ? styles.categoryActive : ''}`}>
              All
            </Link>
            {categories.map((c) => (
              <Link key={c} href={categoryHref(c)} className={`${styles.categoryChip} ${category === c ? styles.categoryActive : ''}`}>
                {c}
              </Link>
            ))}
          </nav>
        )}

        <form action="/shop" className={styles.filterBar}>
          {category && <input type="hidden" name="category" value={category} />}
          <label className={styles.searchField}>
            <Search size={18} aria-hidden />
            <input type="search" name="q" defaultValue={q} placeholder="Search for bunny, tote bag…" aria-label="Search products" />
          </label>
          <select name="sort" defaultValue={sort} aria-label="Sort by" className={styles.sortSelect}>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
          <label className={styles.stockToggle}>
            <input type="checkbox" name="instock" value="1" defaultChecked={inStockOnly} />
            In stock only
          </label>
          <button type="submit" className={styles.filterButton}>Apply</button>
        </form>

        {isFiltered && (
          <p className={styles.resultCount}>
            {products.length} {products.length === 1 ? 'item' : 'items'} found
            {q && <> for “{q}”</>} · <Link href="/shop">Clear filters</Link>
          </p>
        )}

        <div className={styles.grid}>
          {products.length === 0 ? (
            <div className={styles.emptyState}>
              {isFiltered ? (
                <>
                  <h2>No matches</h2>
                  <p>We couldn&apos;t find anything matching your search, but we can make it for you!</p>
                </>
              ) : (
                <>
                  <h2>Coming Soon!</h2>
                  <p>We are currently crafting beautiful pieces to add to our shop.</p>
                </>
              )}
              <Link href="/order" className={styles.ctaButton}>Request a Custom Piece</Link>
            </div>
          ) : (
            products.map((product) => (
              <Link key={product.id} href={`/shop/${product.id}`} className={styles.productCard}>
                <div className={styles.imageWrapper}>
                  <Image
                    src={product.imageUrl}
                    alt={product.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className={styles.productImage}
                  />
                  {!product.inStock && <span className={styles.outOfStock}>Made to order</span>}
                  {product._count.media > 0 && <span className={styles.videoBadge} aria-label="Has video">▶ Video</span>}
                </div>
                <div className={styles.productInfo}>
                  <p className={styles.category}>{product.category}</p>
                  <h3 className={styles.title}>{product.title}</h3>
                  <p className={styles.price}>Rs. {product.price.toLocaleString('en-PK')}</p>
                  <span className={styles.viewButton}>View Details</span>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
