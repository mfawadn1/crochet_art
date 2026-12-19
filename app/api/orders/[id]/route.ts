import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { addOrderEvent, getOrderForCustomer } from '@/lib/orderAccess';
import { getSettings } from '@/lib/settings';
import { ValidationError, requiredString } from '@/lib/validation';

const QUOTE_OPEN = ['Quoted'];
const CANCELLABLE = ['Pending', 'Quoted', 'Changes Requested'];
const ACCEPTED = ['Confirmed', 'In Progress', 'Ready', 'Shipped'];

/**
 * Customer actions on their own order (authorised by the private link token).
 * Body: { k, action: 'accept' | 'changes' | 'cancel' | 'method' | 'address' | 'message', message?, method?, address? }
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const access = await getOrderForCustomer(id, body.k);
    if (!access) return NextResponse.json({ success: false, error: 'This order link is not valid.' }, { status: 403 });

    const order = await prisma.order.findUnique({
      where: { id },
      select: { status: true, quotedPrice: true, totalAmount: true, paymentStatus: true },
    });
    if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });

    switch (body.action) {
      case 'accept': {
        if (!QUOTE_OPEN.includes(order.status) || order.totalAmount === null) {
          throw new ValidationError('There is no quote waiting for your approval.');
        }
        await prisma.order.update({ where: { id }, data: { status: 'Confirmed', quoteAcceptedAt: new Date() } });
        await addOrderEvent(id, 'customer', 'accepted', 'Quote accepted');
        break;
      }
      case 'changes': {
        if (!QUOTE_OPEN.includes(order.status)) throw new ValidationError('You can request changes while a quote is waiting for approval.');
        const message = requiredString(body.message, 'Your message', 1000);
        await prisma.order.update({ where: { id }, data: { status: 'Changes Requested' } });
        await addOrderEvent(id, 'customer', 'changes', message);
        break;
      }
      case 'cancel': {
        if (!CANCELLABLE.includes(order.status)) {
          throw new ValidationError('This order is already being made. Please message us on WhatsApp to cancel.');
        }
        await prisma.order.update({ where: { id }, data: { status: 'Cancelled' } });
        await addOrderEvent(id, 'customer', 'status', 'Cancelled by customer');
        break;
      }
      case 'method': {
        const settings = await getSettings();
        const method = body.method;
        if (method !== 'COD' && method !== 'JazzCash' && method !== 'Easypaisa' && method !== 'Bank') {
          throw new ValidationError('Please choose a payment method');
        }
        if (method === 'COD' && !settings.codEnabled) throw new ValidationError('Cash on delivery is not available');
        if (!ACCEPTED.includes(order.status)) throw new ValidationError('Please accept the quote first.');
        await prisma.order.update({ where: { id }, data: { paymentMethod: method } });
        if (method === 'COD') await addOrderEvent(id, 'customer', 'payment', 'Chose cash on delivery');
        break;
      }
      case 'address': {
        const address = requiredString(body.address, 'Address', 500);
        await prisma.order.update({ where: { id }, data: { address } });
        await addOrderEvent(id, 'customer', 'message', 'Delivery address updated');
        break;
      }
      case 'message': {
        const message = requiredString(body.message, 'Message', 1000);
        await addOrderEvent(id, 'customer', 'message', message);
        break;
      }
      default:
        throw new ValidationError('Unknown action');
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Customer order action error:', error);
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

