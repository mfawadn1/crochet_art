import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { cleanMediaList, videoPoster, type MediaItem } from '@/lib/media';
import { ValidationError, parsePrice, requiredString } from '@/lib/validation';

const MAX_MEDIA = 15;

function readProductFields(body: Record<string, unknown>) {
  return {
    title: requiredString(body.title, 'Title', 120),
    description: requiredString(body.description, 'Description', 3000),
    price: parsePrice(body.price),
    category: requiredString(body.category, 'Category', 50),
    inStock: body.inStock === true,
  };
}

/** Photos/videos were uploaded straight to Cloudinary; we only store their URLs. */
function readMedia(body: Record<string, unknown>): MediaItem[] {
  const media = cleanMediaList(body.media, MAX_MEDIA);
  if (media.length === 0) throw new ValidationError('Please add at least one photo or video');
  return media;
}

/** The cover shown on cards/cart: first photo, or the first video's opening frame. */
function coverOf(media: MediaItem[]): string {
  const firstImage = media.find((m) => m.type === 'image');
  return firstImage ? firstImage.url : videoPoster(media[0].url, 1200);
}

/** Show changes on the cached public pages straight away. */
function refreshPublicPages() {
  revalidatePath('/');
  revalidatePath('/gallery');
}

function errorResponse(error: unknown, action: string) {
  if (error instanceof ValidationError) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
  console.error(`Error ${action} product:`, error);
  return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const fields = readProductFields(body);
    const media = readMedia(body);
    const product = await prisma.product.create({
      data: {
        ...fields,
        imageUrl: coverOf(media),
        media: { create: media.map((m, position) => ({ ...m, position })) },
      },
    });
    refreshPublicPages();
    return NextResponse.json({ success: true, product });
  } catch (error) {
    return errorResponse(error, 'creating');
  }
}

export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const id = requiredString(body.id, 'Product ID', 50);
    const fields = readProductFields(body);
    const media = readMedia(body);

    const product = await prisma.$transaction(async (tx) => {
      await tx.productMedia.deleteMany({ where: { productId: id } });
      return tx.product.update({
        where: { id },
        data: {
          ...fields,
          imageUrl: coverOf(media),
          media: { create: media.map((m, position) => ({ ...m, position })) },
        },
      });
    });
    refreshPublicPages();
    return NextResponse.json({ success: true, product });
  } catch (error) {
    return errorResponse(error, 'updating');
  }
}

/** Quick toggles: { id, inStock?, isArchived? } */
export async function PATCH(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const id = requiredString(body.id, 'Product ID', 50);
    const data: { inStock?: boolean; isArchived?: boolean } = {};
    if (typeof body.inStock === 'boolean') data.inStock = body.inStock;
    if (typeof body.isArchived === 'boolean') data.isArchived = body.isArchived;
    if (Object.keys(data).length === 0) throw new ValidationError('Nothing to update');

    const product = await prisma.product.update({ where: { id }, data });
    refreshPublicPages();
    return NextResponse.json({ success: true, product });
  } catch (error) {
    return errorResponse(error, 'updating');
  }
}

/**
 * Deletes a product. Products that appear in past orders can't be deleted
 * (that would break order history), so they are archived instead.
 */
export async function DELETE(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) throw new ValidationError('Missing product ID');

    const orderCount = await prisma.orderItem.count({ where: { productId: id } });
    if (orderCount > 0) {
      const product = await prisma.product.update({ where: { id }, data: { isArchived: true } });
      refreshPublicPages();
      return NextResponse.json({ success: true, archived: true, product });
    }

    await prisma.product.delete({ where: { id } });
    refreshPublicPages();
    return NextResponse.json({ success: true, archived: false });
  } catch (error) {
    return errorResponse(error, 'deleting');
  }
}
