import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createOrderWithId } from '@/lib/orders';
import { newAccessToken } from '@/lib/orderAccess';
import { getUploadedFile, uploadImage } from '@/lib/upload';
import {
  MAX_REFERENCE_PHOTOS,
  PROJECT_TYPES,
  ValidationError,
  optionalDate,
  optionalString,
  requiredString,
  validatePhone,
} from '@/lib/validation';

/** Creates a custom order request. Returns the order ID and its private-link token. */
export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const name = requiredString(formData.get('name'), 'Name', 100);
    const phone = validatePhone(formData.get('phone'));
    const city = requiredString(formData.get('city'), 'City', 100);
    const address = optionalString(formData.get('address'), 'Address', 500);
    const projectType = requiredString(formData.get('projectType'), 'Project type', 50);
    if (!PROJECT_TYPES.some((t) => t.value === projectType)) throw new ValidationError('Please choose what you would like made');
    const description = requiredString(formData.get('description'), 'Description', 2000);
    const colors = optionalString(formData.get('colors'), 'Colours', 200);
    const size = optionalString(formData.get('size'), 'Size', 200);
    const budget = optionalString(formData.get('budget'), 'Budget', 50);
    const neededBy = optionalDate(formData.get('neededBy'));

    // Optional: the project the customer wants something similar to.
    const refId = optionalString(formData.get('inspiredBy'), 'Reference', 50);
    const inspiredBy = refId
      ? await prisma.product.findUnique({ where: { id: refId }, select: { id: true, title: true, imageUrl: true } })
      : null;

    const files = formData.getAll('images').map(getUploadedFile).filter((f): f is File => !!f);
    if (files.length > MAX_REFERENCE_PHOTOS) throw new ValidationError(`You can add up to ${MAX_REFERENCE_PHOTOS} photos`);
    // Validate all fields before uploading, so bad requests never reach Cloudinary.
    const imageUrls = await Promise.all(files.map((f) => uploadImage(f, 'corchet_art_orders')));

    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id ?? null;
    const accessToken = newAccessToken();

    const fullDescription = inspiredBy ? `${description}\n\n(Inspired by: ${inspiredBy.title})` : description;

    const orderId = await createOrderWithId((id) => ({
      id,
      name,
      phone,
      city,
      address,
      projectType,
      description: fullDescription,
      colors,
      size,
      imageUrl: imageUrls[0] ?? inspiredBy?.imageUrl ?? null,
      budget,
      neededBy,
      status: 'Pending',
      paymentStatus: 'Unpaid',
      orderType: 'Custom',
      accessToken,
      ...(userId ? { user: { connect: { id: userId } } } : {}),
      media: {
        create: imageUrls.map((url) => ({ url, type: 'image', kind: 'reference' })),
      },
      events: {
        create: { actor: 'customer', type: 'created', message: 'Custom order request sent' },
      },
    }));

    return NextResponse.json({ success: true, orderId, token: accessToken });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Order submission error:', error);
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
