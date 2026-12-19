import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { addOrderEvent, ensureAccessToken } from '@/lib/orderAccess';
import { cleanMediaList } from '@/lib/media';
import { ValidationError, formatRs, optionalDate, optionalString, parsePrice, requiredString } from '@/lib/validation';

/**
 * Admin actions on one order.
 *  quote:    { action, quotedPrice, deliveryFee?, readyBy?, quoteNote? }
 *  message:  { action, message }
 *  progress: { action, media: [{url,type}], caption? }
 *  removeMedia: { action, mediaId }
 *  link:     { action }  -> returns the customer's private link path
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const order = await prisma.order.findUnique({
      where: { id },
      select: { id: true, accessToken: true, status: true },
    });
    if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    const token = await ensureAccessToken(order.id, order.accessToken);
    const link = `/orders/${encodeURIComponent(order.id)}?k=${encodeURIComponent(token)}`;

    switch (body.action) {
      case 'quote': {
        const quotedPrice = parsePrice(body.quotedPrice, 'Price');
        const deliveryFee = body.deliveryFee === '' || body.deliveryFee == null ? 0 : parsePrice(body.deliveryFee, 'Delivery fee');
        const readyBy = optionalDate(body.readyBy);
        const quoteNote = optionalString(body.quoteNote, 'Note', 1000);
        const totalAmount = quotedPrice + deliveryFee;
        await prisma.order.update({
          where: { id },
          data: {
            quotedPrice,
            deliveryFee,
            readyBy,
            quoteNote,
            totalAmount,
            quoteSentAt: new Date(),
            quoteAcceptedAt: null,
            status: 'Quoted',
          },
        });
        await addOrderEvent(id, 'admin', 'quote', `Quote sent: ${formatRs(totalAmount)}${deliveryFee ? ` (incl. ${formatRs(deliveryFee)} delivery)` : ''}`);
        break;
      }
      case 'message': {
        await addOrderEvent(id, 'admin', 'message', requiredString(body.message, 'Message', 1000));
        break;
      }
      case 'progress': {
        const media = cleanMediaList(body.media, 10);
        if (media.length === 0) throw new ValidationError('Please add a photo or video');
        const caption = optionalString(body.caption, 'Caption', 300);
        await prisma.orderMedia.createMany({
          data: media.map((m) => ({ orderId: id, url: m.url, type: m.type, kind: 'progress', caption })),
        });
        const what = media.length === 1 ? `a progress ${media[0].type === 'video' ? 'video' : 'photo'}` : `${media.length} progress photos/videos`;
        await addOrderEvent(id, 'admin', 'progress', caption ? `Added ${what}: ${caption}` : `Added ${what}`);
        break;
      }
      case 'removeMedia': {
        const mediaId = requiredString(body.mediaId, 'Media', 50);
        await prisma.orderMedia.deleteMany({ where: { id: mediaId, orderId: id, kind: 'progress' } });
        break;
      }
      case 'link':
        break;
      default:
        throw new ValidationError('Unknown action');
    }

    return NextResponse.json({ success: true, link });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Admin order action error:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}
