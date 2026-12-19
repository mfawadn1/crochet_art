import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import OrderWizard from './OrderWizard';
import { PROJECT_TYPES } from '@/lib/validation';

export const metadata: Metadata = {
  title: 'Order Something Custom | Crochet Art',
  description: 'Tell us what you would like crocheted. We send you a price on the website, you approve it, and we make it by hand.',
};

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const ref = typeof sp.ref === 'string' ? sp.ref.slice(0, 50) : '';
  const type = typeof sp.type === 'string' && PROJECT_TYPES.some((t) => t.value === sp.type) ? sp.type : '';

  // "Order a custom version" of an existing project.
  const inspiration = ref
    ? await prisma.product
        .findFirst({
          where: { id: ref, isArchived: false },
          select: { id: true, title: true, imageUrl: true, category: true },
        })
        .catch(() => null)
    : null;

  return <OrderWizard inspiration={inspiration} initialType={type} />;
}
