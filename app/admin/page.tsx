import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { isAdmin } from '@/lib/adminAuth';
import { getSettings, DEFAULT_SETTINGS, type SiteSettings } from '@/lib/settings';
import AdminApp from './AdminApp';
import type { AdminOrder, AdminProduct, AdminReview } from './types';

export const metadata: Metadata = {
  title: 'Crochet Art Admin',
  robots: { index: false, follow: false },
};

const asMediaType = (t: string): 'image' | 'video' => (t === 'video' ? 'video' : 'image');

export default async function AdminPage() {
  if (!(await isAdmin())) {
    redirect('/admin/login');
  }

  let loadError = false;
  let orders: AdminOrder[] = [];
  let products: AdminProduct[] = [];
  let reviews: AdminReview[] = [];
  let settings: SiteSettings = DEFAULT_SETTINGS;

  try {
    const [rawOrders, rawProducts, rawReviews, soldCounts, loadedSettings] = await Promise.all([
      prisma.order.findMany({
        orderBy: { dateSubmitted: 'desc' },
        take: 500,
        include: {
          user: { select: { email: true } },
          items: { include: { product: { select: { title: true } } } },
          media: { orderBy: { createdAt: 'asc' } },
          events: { orderBy: { createdAt: 'desc' }, take: 40 },
          payments: { orderBy: { createdAt: 'desc' } },
        },
      }),
      prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          reviews: { select: { rating: true } },
          media: { orderBy: { position: 'asc' }, select: { url: true, type: true } },
        },
      }),
      prisma.review.findMany({
        orderBy: { createdAt: 'desc' },
        take: 300,
        include: {
          product: { select: { title: true } },
          user: { select: { name: true, email: true } },
        },
      }),
      prisma.orderItem.groupBy({
        by: ['productId'],
        where: { order: { status: { not: 'Cancelled' } } },
        _sum: { quantity: true },
      }),
      getSettings(),
    ]);
    settings = loadedSettings;

    orders = rawOrders.map((o) => ({
      id: o.id,
      name: o.name,
      phone: o.phone,
      city: o.city,
      address: o.address,
      orderType: o.orderType,
      projectType: o.projectType,
      description: o.description,
      colors: o.colors,
      size: o.size,
      imageUrl: o.imageUrl,
      budget: o.budget,
      neededBy: o.neededBy,
      status: o.status,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      totalAmount: o.totalAmount,
      quotedPrice: o.quotedPrice,
      deliveryFee: o.deliveryFee,
      readyBy: o.readyBy,
      quoteNote: o.quoteNote,
      quoteSentAt: o.quoteSentAt?.toISOString() ?? null,
      adminNotes: o.adminNotes,
      date: o.dateSubmitted.toISOString(),
      userEmail: o.user?.email ?? null,
      items: o.items.map((i) => ({
        id: i.id,
        quantity: i.quantity,
        priceAtBuy: i.priceAtBuy,
        title: i.product.title,
        productId: i.productId,
      })),
      media: o.media.map((m) => ({ id: m.id, url: m.url, type: asMediaType(m.type), kind: m.kind, caption: m.caption })),
      events: o.events.map((e) => ({ id: e.id, actor: e.actor, type: e.type, message: e.message, date: e.createdAt.toISOString() })),
      payments: o.payments.map((p) => ({
        id: p.id,
        imageUrl: p.imageUrl,
        method: p.method,
        amount: p.amount,
        status: p.status,
        date: p.createdAt.toISOString(),
      })),
    }));

    const sold = new Map(soldCounts.map((s) => [s.productId, s._sum.quantity ?? 0]));
    products = rawProducts.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      price: p.price,
      imageUrl: p.imageUrl,
      category: p.category,
      inStock: p.inStock,
      isArchived: p.isArchived,
      createdAt: p.createdAt.toISOString(),
      soldCount: sold.get(p.id) ?? 0,
      reviewCount: p.reviews.length,
      avgRating: p.reviews.length
        ? Math.round((p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length) * 10) / 10
        : null,
      media: p.media.length
        ? p.media.map((m) => ({ url: m.url, type: asMediaType(m.type) }))
        : [{ url: p.imageUrl, type: 'image' as const }],
    }));

    reviews = rawReviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      productId: r.productId,
      productTitle: r.product.title,
      userName: r.user.name,
      userEmail: r.user.email,
    }));
  } catch (error) {
    console.error('Error loading admin data:', error);
    loadError = true;
  }

  return <AdminApp orders={orders} products={products} reviews={reviews} settings={settings} loadError={loadError} />;
}
