import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureAccessToken } from '@/lib/orderAccess';
import { phoneKey } from '@/lib/validation';

/** Find an order by ID + phone number, and return its private link. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const id = String(body.id || '').trim().toUpperCase().slice(0, 40);
  const phone = phoneKey(String(body.phone || ''));

  const notFound = NextResponse.json(
    { success: false, error: "We couldn't find an order with that ID and phone number." },
    { status: 404 },
  );
  if (!id || phone.length < 10) return notFound;

  const order = await prisma.order.findUnique({ where: { id }, select: { id: true, phone: true, accessToken: true } });
  // Same answer whether the ID or the phone is wrong, so IDs can't be probed.
  if (!order || phoneKey(order.phone) !== phone) return notFound;

  const token = await ensureAccessToken(order.id, order.accessToken);
  return NextResponse.json({ success: true, id: order.id, token });
}
