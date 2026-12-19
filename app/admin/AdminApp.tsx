'use client';
import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Inbox, ShoppingBag, Package, Menu } from 'lucide-react';
import type { SiteSettings } from '@/lib/settings';
import styles from './admin.module.css';
import InboxPanel from './InboxPanel';
import OrdersPanel from './OrdersPanel';
import OrderSheet from './OrderSheet';
import ProjectsPanel from './ProjectsPanel';
import MorePanel from './MorePanel';
import AppBadge from './AppBadge';
import { needsAction, type AdminOrder, type AdminProduct, type AdminReview, type Notify } from './types';

type Tab = 'inbox' | 'orders' | 'projects' | 'more';
const TABS: Tab[] = ['inbox', 'orders', 'projects', 'more'];

interface Props {
  orders: AdminOrder[];
  products: AdminProduct[];
  reviews: AdminReview[];
  settings: SiteSettings;
  loadError: boolean;
}

export default function AdminApp({ orders, products, reviews, settings, loadError }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab: Tab = TABS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'inbox';
  const openOrderId = params.get('order');
  const openOrder = openOrderId ? orders.find((o) => o.id === openOrderId) ?? null : null;

  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  const notify: Notify = useCallback((message, kind = 'success') => setToast({ message, kind }), []);

  // Tabs and the open order live in the URL, so the phone's Back button works.
  const go = (next: { tab?: Tab; order?: string | null }) => {
    const sp = new URLSearchParams(params.toString());
    if (next.tab) sp.set('tab', next.tab);
    if (next.order === null) sp.delete('order');
    else if (next.order) sp.set('order', next.order);
    router.push(`${pathname}?${sp.toString()}`, { scroll: !next.order });
  };
  const open = (id: string) => go({ order: id });
  const closeOrder = () => (window.history.length > 1 ? router.back() : go({ order: null }));

  const actionCount = orders.filter(needsAction).length;

  const nav: { id: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'inbox', label: 'Inbox', icon: <Inbox size={22} />, badge: actionCount },
    { id: 'orders', label: 'Orders', icon: <ShoppingBag size={22} /> },
    { id: 'projects', label: 'Projects', icon: <Package size={22} /> },
    { id: 'more', label: 'More', icon: <Menu size={22} /> },
  ];

  return (
    <div className={styles.app}>
      <AppBadge count={actionCount} />

      <nav className={styles.tabBar} aria-label="Admin sections">
        <div className={styles.brand}>Crochet Art<span>Admin</span></div>
        {nav.map((n) => (
          <button
            key={n.id}
            className={`${styles.tabBtn} ${tab === n.id ? styles.tabActive : ''}`}
            onClick={() => go({ tab: n.id, order: null })}
            aria-current={tab === n.id ? 'page' : undefined}
          >
            <span className={styles.tabIcon}>
              {n.icon}
              {!!n.badge && <span className={styles.tabBadge}>{n.badge}</span>}
            </span>
            <span className={styles.tabLabel}>{n.label}</span>
          </button>
        ))}
      </nav>

      <main className={styles.main}>
        {loadError && (
          <div role="alert" className={styles.alert}>
            Couldn&apos;t load data from the database. Check your connection and pull down to refresh.
          </div>
        )}
        {tab === 'inbox' && <InboxPanel orders={orders} onOpen={open} onGoOrders={() => go({ tab: 'orders' })} />}
        {tab === 'orders' && <OrdersPanel orders={orders} onOpen={open} />}
        {tab === 'projects' && <ProjectsPanel products={products} notify={notify} />}
        {tab === 'more' && <MorePanel settings={settings} reviews={reviews} notify={notify} />}
      </main>

      {openOrder && <OrderSheet key={openOrder.id} order={openOrder} onClose={closeOrder} notify={notify} />}
      {openOrderId && !openOrder && (
        <div className={styles.sheet}>
          <div className={styles.sheetBody}>
            <p>This order was not found. It may have been deleted.</p>
            <button className={styles.btnSecondary} onClick={() => go({ order: null })}>Back</button>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className={`${styles.toast} ${toast.kind === 'error' ? styles.toastError : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
