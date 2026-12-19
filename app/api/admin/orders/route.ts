import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  STATUS_LABELS,
  ValidationError,
  isOneOf,
  optionalString,
  parsePrice,
  requiredString,
} from '@/lib/validation';

/**
 * Update one or more orders.
 * Body: { ids: string[], status?, paymentStatus?, adminNotes?, totalAmount? }
 * Several ids = bulk update (status/payment only).
 */
export async function PATCH(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = await request.json();
    const ids: string[] = Array.isArray(body.ids) ? body.ids.filter((x: unknown) => typeof x === 'string') : [];
    if (ids.length === 0) throw new ValidationError('No orders selected');
    if (ids.length > 200) throw new ValidationError('Too many orders selected');

    const data: {
      status?: string;
      paymentStatus?: string;
      adminNotes?: string | null;
      totalAmount?: number | null;
    } = {};

    if (body.status !== undefined) {
      if (!isOneOf(ORDER_STATUSES, body.status)) throw new ValidationError('Invalid status');
      data.status = body.status;
    }
    if (body.paymentStatus !== undefined) {
      if (!isOneOf(PAYMENT_STATUSES, body.paymentStatus)) throw new ValidationError('Invalid payment status');
      data.paymentStatus = body.paymentStatus;
    }
    if (body.adminNotes !== undefined) {
      data.adminNotes = optionalString(body.adminNotes, 'Notes', 5000);
    }
    if (body.totalAmount !== undefined) {
      data.totalAmount = body.totalAmount === null || body.totalAmount === '' ? null : parsePrice(body.totalAmount, 'Total');
    }
    if (Object.keys(data).length === 0) throw new ValidationError('Nothing to update');
    if (ids.length > 1 && (data.adminNotes !== undefined || data.totalAmount !== undefined)) {
      throw new ValidationError('Notes and totals can only be changed one order at a time');
    }

    const result = await prisma.order.updateMany({ where: { id: { in: ids } }, data });

    // Customers see status changes on their order page.
    const messages: string[] = [];
    if (data.status) messages.push(`Status: ${STATUS_LABELS[data.status] ?? data.status}`);
    if (data.paymentStatus === 'Paid') messages.push('Payment received. Thank you!');
    if (messages.length) {
      await prisma.orderEvent.createMany({
        data: ids.flatMap((orderId) => messages.map((message) => ({ orderId, actor: 'admin', type: 'status', message }))),
      });
    }
    return NextResponse.json({ success: true, updated: result.count, data });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Order update error:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const id = requiredString(new URL(request.url).searchParams.get('id'), 'Order ID', 50);
    await prisma.order.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Order delete error:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}
