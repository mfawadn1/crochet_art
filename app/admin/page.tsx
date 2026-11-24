import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { isAdmin } from '@/lib/adminAuth';
import AdminDashboardClient from './AdminDashboardClient';
import type { AdminOrder, AdminProduct, AdminReview } from './types';

export const metadata: Metadata = {
  title: 'Admin Dashboard',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  if (!(await isAdmin())) {
    redirect('/admin/login');
  }

  let loadError = false;
  let orders: AdminOrder[] = [];
  let products: AdminProduct[] = [];
  let reviews: AdminReview[] = [];

  try {
    const [rawOrders, rawProducts, rawReviews, soldCounts] = await Promise.all([
      prisma.order.findMany({
        orderBy: { dateSubmitted: 'desc' },
        include: {
          user: { select: { email: true } },
          items: { include: { product: { select: { title: true } } } },
        },
      }),
      prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
        include: { reviews: { select: { rating: true } } },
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
    ]);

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
      totalAmount: o.totalAmount,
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

  return (
    <div style={{ backgroundColor: 'var(--background)', minHeight: '100vh', padding: '2rem 0 3rem' }}>
      <div className="container">
        {loadError && (
          <div role="alert" style={{ background: '#fdecea', color: '#b71c1c', padding: '1rem', borderRadius: 8, marginBottom: '1.5rem' }}>
            Couldn&apos;t load data from the database. Check the database connection and refresh.
          </div>
        )}
        <AdminDashboardClient initialOrders={orders} initialProducts={products} initialReviews={reviews} />
      </div>
    </div>
  );
}
