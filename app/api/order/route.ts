import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { createOrderWithId } from '@/lib/orders';
import { getUploadedFile, uploadImage } from '@/lib/upload';
import {
  ValidationError,
  optionalDate,
  optionalString,
  requiredString,
  validatePhone,
} from '@/lib/validation';

const PROJECT_TYPES = ['Amigurumi', 'Bag', 'Blanket', 'Clothing', 'Accessory', 'Home Decor', 'Other'];

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const name = requiredString(formData.get('name'), 'Name', 100);
    const phone = validatePhone(formData.get('phone'));
    const city = requiredString(formData.get('city'), 'City', 100);
    const address = optionalString(formData.get('address'), 'Address', 500);
    const projectType = requiredString(formData.get('projectType'), 'Project type', 50);
    if (!PROJECT_TYPES.includes(projectType)) throw new ValidationError('Please choose a project type');
    const description = requiredString(formData.get('description'), 'Description', 2000);
    const colors = optionalString(formData.get('colors'), 'Colors', 200);
    const size = optionalString(formData.get('size'), 'Size', 200);
    const budget = optionalString(formData.get('budget'), 'Budget', 50);
    const neededBy = optionalDate(formData.get('neededBy'));

    // Validate everything before uploading, so bad requests never reach Cloudinary.
    const image = getUploadedFile(formData.get('image'));
    const imageUrl = image ? await uploadImage(image, 'corchet_art_orders') : null;

    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id ?? null;

    const orderId = await createOrderWithId((id) => ({
      id,
      name,
      phone,
      city,
      address,
      projectType,
      description,
      colors,
      size,
      imageUrl,
      budget,
      neededBy,
      status: 'Pending',
      paymentStatus: 'Unpaid',
      orderType: 'Custom',
      ...(userId ? { user: { connect: { id: userId } } } : {}),
    }));

    return NextResponse.json({ success: true, orderId });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('Order submission error:', error);
    return NextResponse.json({ success: false, error: 'Failed to process order' }, { status: 500 });
  }
}
