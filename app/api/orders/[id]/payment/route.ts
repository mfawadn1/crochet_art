import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { addOrderEvent, getOrderForCustomer } from '@/lib/orderAccess';
import { getUploadedFile, uploadImage } from '@/lib/upload';
import { ValidationError, formatRs, parsePrice } from '@/lib/validation';

const ONLINE_METHODS = ['JazzCash', 'Easypaisa', 'Bank'];

/** Customer uploads a payment screenshot. FormData: k, method, amount?, image */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const form = await request.formData();
    const access = await getOrderForCustomer(id, form.get('k'));
    if (!access) return NextResponse.json({ success: false, error: 'This order link is not valid.' }, { status: 403 });

    const method = String(form.get('method') || '');
    if (!ONLINE_METHODS.includes(method)) throw new ValidationError('Please choose how you paid');
    const rawAmount = form.get('amount');
    const amount = rawAmount ? parsePrice(rawAmount, 'Amount') : null;

    const image = getUploadedFile(form.get('image'));
    if (!image) throw new ValidationError('Please add a screenshot of your payment');

    const pending = await prisma.paymentProof.count({ where: { orderId: id, status: 'Pending' } });
    if (pending >= 3) throw new ValidationError('We are still checking your earlier screenshots. Please wait or message us on WhatsApp.');

    const imageUrl = await uploadImage(image, 'crochet_art_payments');
    await prisma.paymentProof.create({ data: { orderId: id, imageUrl, method, amount } });
    await prisma.order.update({ where: { id }, data: { paymentMethod: method, paymentStatus: 'Proof Submitted' } });
    await addOrderEvent(id, 'customer', 'payment', `Payment screenshot sent (${method}${amount ? `, ${formatRs(amount)}` : ''})`);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Payment proof error:', error);
    return NextResponse.json({ success: false, error: 'Could not upload. Please try again.' }, { status: 500 });
  }
}
