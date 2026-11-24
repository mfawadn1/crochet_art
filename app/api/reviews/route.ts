import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { ValidationError, optionalString } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Please sign in to leave a review' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const productId = typeof body.productId === 'string' ? body.productId : '';
    const rating = Number(body.rating);
    const comment = optionalString(body.comment, 'Comment', 1000);

    if (!productId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, error: 'Invalid review' }, { status: 400 });
    }

    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    // One review per customer per product: submitting again updates it.
    const existing = await prisma.review.findFirst({ where: { productId, userId }, select: { id: true } });
    const review = existing
      ? await prisma.review.update({ where: { id: existing.id }, data: { rating, comment } })
      : await prisma.review.create({ data: { productId, userId, rating, comment } });

    return NextResponse.json({ success: true, review, updated: Boolean(existing) });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Review submission error:', error);
    return NextResponse.json({ success: false, error: 'Failed to submit review' }, { status: 500 });
  }
}
