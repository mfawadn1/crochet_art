'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LayoutDashboard, ShoppingBag, Package, Star, LogOut, Download, ExternalLink } from 'lucide-react';
import styles from './admin.module.css';
import OverviewPanel from './OverviewPanel';
import OrdersPanel from './OrdersPanel';
import ProductsPanel from './ProductsPanel';
import ReviewsPanel from './ReviewsPanel';
import type { AdminOrder, AdminProduct, AdminReview, Notify } from './types';

type Tab = 'Overview' | 'Orders' | 'Products' | 'Reviews';

interface Props {
  initialOrders: AdminOrder[];
  initialProducts: AdminProduct[];
  initialReviews: AdminReview[];
}

export default function AdminDashboardClient({ initialOrders, initialProducts, initialReviews }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('Overview');
  const [orders, setOrders] = useState(initialOrders);
  const [products, setProducts] = useState(initialProducts);
  const [reviews, setReviews] = useState(initialReviews);
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const notify: Notify = useCallback((message, kind = 'success') => setToast({ message, kind }), []);

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  };

  const openOrder = (id: string) => {
    setOpenOrderId(id);
    setTab('Orders');
  };

  const pendingCount = orders.filter((o) => o.status === 'Pending').length;

  const tabs: { name: Tab; icon: React.ReactNode; badge?: number }[] = [
    { name: 'Overview', icon: <LayoutDashboard size={18} /> },
    { name: 'Orders', icon: <ShoppingBag size={18} />, badge: pendingCount },
    { name: 'Products', icon: <Package size={18} /> },
    { name: 'Reviews', icon: <Star size={18} /> },
  ];

  return (
    <div className={styles.dashboardLayout}>
      <aside className={styles.sidebar}>
        <h2 className={styles.sidebarTitle}>Admin</h2>
        <nav className={styles.tabList}>
          {tabs.map((t) => (
            <button
              key={t.name}
              className={`${styles.tabBtn} ${tab === t.name ? styles.tabActive : ''}`}
              onClick={() => {
                setTab(t.name);
                if (t.name !== 'Orders') setOpenOrderId(null);
              }}
            >
              {t.icon}
              <span>{t.name}</span>
              {!!t.badge && <span className={styles.tabBadge}>{t.badge}</span>}
            </button>
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          <a href="/api/admin/export" className={styles.sidebarLink}>
            <Download size={16} /> Export orders (CSV)
          </a>
          <a href="/shop" target="_blank" rel="noopener noreferrer" className={styles.sidebarLink}>
            <ExternalLink size={16} /> View shop
          </a>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>

      <section className={styles.mainContent}>
        {tab === 'Overview' && <OverviewPanel orders={orders} products={products} onOpenOrder={openOrder} onGoTo={setTab} />}
        {tab === 'Orders' && (
          <OrdersPanel
            orders={orders}
            setOrders={setOrders}
            openOrderId={openOrderId}
            setOpenOrderId={setOpenOrderId}
            notify={notify}
          />
        )}
        {tab === 'Products' && <ProductsPanel products={products} setProducts={setProducts} notify={notify} />}
        {tab === 'Reviews' && <ReviewsPanel reviews={reviews} setReviews={setReviews} notify={notify} />}
      </section>

      {toast && (
        <div role="status" className={`${styles.toast} ${toast.kind === 'error' ? styles.toastError : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
