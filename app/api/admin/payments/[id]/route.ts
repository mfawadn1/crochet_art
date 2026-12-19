import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { addOrderEvent } from '@/lib/orderAccess';
import { formatRs } from '@/lib/validation';

/** Accept or reject a customer's payment screenshot. Body: { status: 'Accepted' | 'Rejected' } */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await params;
  const { status } = await request.json().catch(() => ({}));
  if (status !== 'Accepted' && status !== 'Rejected') {
    return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
  }

  const proof = await prisma.paymentProof.findUnique({
    where: { id },
    include: { order: { select: { id: true, totalAmount: true, payments: { select: { id: true, amount: true, status: true } } } } },
  });
  if (!proof) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });

  await prisma.paymentProof.update({ where: { id }, data: { status } });

  // Work out the order's payment status from all accepted payments.
  const order = proof.order;
  const payments = order.payments.map((p) => (p.id === id ? { ...p, status } : p));
  const acceptedSum = payments.filter((p) => p.status === 'Accepted').reduce((s, p) => s + (p.amount ?? 0), 0);
  const anyAccepted = payments.some((p) => p.status === 'Accepted');
  const anyPending = payments.some((p) => p.status === 'Pending');
  let paymentStatus = 'Unpaid';
  if (anyAccepted) {
    // If amounts weren't entered, trust the admin's acceptance as full payment.
    paymentStatus = !order.totalAmount || acceptedSum === 0 || acceptedSum >= order.totalAmount ? 'Paid' : 'Partially Paid';
  } else if (anyPending) {
    paymentStatus = 'Proof Submitted';
  }
  await prisma.order.update({ where: { id: order.id }, data: { paymentStatus } });
  await addOrderEvent(
    order.id,
    'admin',
    'payment',
    status === 'Accepted'
      ? `Payment confirmed${proof.amount ? ` (${formatRs(proof.amount)})` : ''}. Thank you!`
      : 'We could not find this payment. Please check and send the screenshot again, or message us on WhatsApp.',
  );

  return NextResponse.json({ success: true, paymentStatus });
}
