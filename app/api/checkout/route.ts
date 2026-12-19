import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { createOrderWithId } from '@/lib/orders';
import { newAccessToken } from '@/lib/orderAccess';
import {
  MAX_CART_QUANTITY,
  ValidationError,
  optionalDate,
  optionalString,
  requiredString,
  validatePhone,
} from '@/lib/validation';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const body = await req.json().catch(() => null);
    if (!body) throw new ValidationError('Invalid request');

    const name = requiredString(body.name, 'Name', 100);
    const phone = validatePhone(body.phone);
    const city = requiredString(body.city, 'City', 100);
    const address = requiredString(body.address, 'Delivery address', 500);
    const neededBy = optionalDate(body.neededBy);
    const notes = optionalString(body.notes, 'Notes', 1000);

    // Only product IDs and quantities are taken from the browser.
    // Prices always come from the database so they can't be tampered with.
    const rawItems: unknown[] = Array.isArray(body.cartItems) ? body.cartItems : [];
    if (rawItems.length === 0) throw new ValidationError('Your cart is empty');
    if (rawItems.length > 50) throw new ValidationError('Too many items in cart');

    const quantities = new Map<string, number>();
    for (const raw of rawItems) {
      const item = raw as { id?: unknown; quantity?: unknown };
      const id = typeof item.id === 'string' ? item.id : '';
      const qty = Number(item.quantity);
      if (!id || !Number.isInteger(qty) || qty < 1) throw new ValidationError('Invalid cart item');
      quantities.set(id, Math.min((quantities.get(id) || 0) + qty, MAX_CART_QUANTITY));
    }

    const products = await prisma.product.findMany({
      where: { id: { in: [...quantities.keys()] } },
      select: { id: true, title: true, price: true, inStock: true, isArchived: true },
    });

    const unavailable = [...quantities.keys()].filter((id) => {
      const p = products.find((pr) => pr.id === id);
      return !p || !p.inStock || p.isArchived;
    });
    if (unavailable.length > 0) {
      const names = products.filter((p) => unavailable.includes(p.id)).map((p) => p.title);
      return NextResponse.json(
        {
          success: false,
          error: names.length
            ? `Sorry, these items are no longer available: ${names.join(', ')}. Please remove them from your cart.`
            : 'Some items in your cart are no longer available. Please remove them and try again.',
          unavailableIds: unavailable,
        },
        { status: 409 },
      );
    }

    const lineItems = products.map((p) => ({
      productId: p.id,
      quantity: quantities.get(p.id)!,
      priceAtBuy: p.price,
    }));
    const totalAmount = lineItems.reduce((sum, i) => sum + i.priceAtBuy * i.quantity, 0);
    const userId = (session?.user as { id?: string } | undefined)?.id ?? null;
    const accessToken = newAccessToken();

    const orderId = await createOrderWithId((id) => ({
      id,
      name,
      phone,
      city,
      address,
      orderType: 'Standard',
      totalAmount,
      neededBy,
      description: notes,
      status: 'Pending',
      paymentStatus: 'Unpaid',
      ...(userId ? { user: { connect: { id: userId } } } : {}),
      accessToken,
      items: { create: lineItems },
      events: { create: { actor: 'customer', type: 'created', message: 'Order placed from the shop' } },
    }));

    // Delivery fee is added when the order is confirmed (sent as a quote), so it starts as Pending.
    return NextResponse.json({ success: true, orderId, token: accessToken, totalAmount });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Checkout API Error:', error);
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
