import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { getUploadedFile, uploadImage } from '@/lib/upload';
import { ValidationError, parsePrice, requiredString } from '@/lib/validation';

function readProductFields(formData: FormData) {
  return {
    title: requiredString(formData.get('title'), 'Title', 120),
    description: requiredString(formData.get('description'), 'Description', 3000),
    price: parsePrice(formData.get('price')),
    category: requiredString(formData.get('category'), 'Category', 50),
    inStock: formData.get('inStock') === 'true',
  };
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
    const formData = await req.formData();
    const fields = readProductFields(formData);
    const image = getUploadedFile(formData.get('image'));
    if (!image) throw new ValidationError('Please upload a product image');
    const imageUrl = await uploadImage(image, 'crochet_art_products');

    const product = await prisma.product.create({ data: { ...fields, imageUrl } });
    return NextResponse.json({ success: true, product });
  } catch (error) {
    return errorResponse(error, 'creating');
  }
}

export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const formData = await req.formData();
    const id = requiredString(formData.get('id'), 'Product ID', 50);
    const fields = readProductFields(formData);
    const image = getUploadedFile(formData.get('image'));

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...fields,
        // Keep the current image unless a new one was uploaded.
        ...(image ? { imageUrl: await uploadImage(image, 'crochet_art_products') } : {}),
      },
    });
    return NextResponse.json({ success: true, product });
  } catch (error) {
    return errorResponse(error, 'updating');
  }
}

/** Quick toggles from the product table: { id, inStock?, isArchived? } */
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
      return NextResponse.json({ success: true, archived: true, product });
    }

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true, archived: false });
  } catch (error) {
    return errorResponse(error, 'deleting');
  }
}
