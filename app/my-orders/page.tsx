import type { Metadata } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureAccessToken } from '@/lib/orderAccess';
import MyOrdersList from './MyOrdersList';
import styles from '../track/track.module.css';

export const metadata: Metadata = {
  title: 'My Orders | Crochet Art',
  robots: { index: false },
};

export default async function MyOrdersPage() {
  // Orders linked to a signed-in Google account (optional).
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  let accountOrders: { id: string; token: string; title: string; status: string }[] = [];
  if (userId) {
    const rows = await prisma.order.findMany({
      where: { userId },
      orderBy: { dateSubmitted: 'desc' },
      select: { id: true, accessToken: true, orderType: true, projectType: true, status: true },
      take: 50,
    });
    accountOrders = await Promise.all(
      rows.map(async (o) => ({
        id: o.id,
        token: await ensureAccessToken(o.id, o.accessToken),
        title: o.orderType === 'Standard' ? 'Shop order' : `Custom ${o.projectType ?? 'order'}`,
        status: o.status,
      })),
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <h1 className={styles.title}>My Orders</h1>
        <p className={styles.lead}>Orders you placed on this phone{userId ? ' or with your account' : ''}.</p>
        <MyOrdersList accountOrders={accountOrders} />
      </div>
    </div>
  );
}
