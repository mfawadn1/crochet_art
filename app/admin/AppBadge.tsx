'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

type BadgeNavigator = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/**
 * Registers the admin service worker (so the admin can be installed as a phone app),
 * shows the number of things waiting on the app icon, and refreshes data whenever
 * the app is brought back to the screen.
 */
export default function AppBadge({ count }: { count: number }) {
  const router = useRouter();

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin' }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const nav = navigator as BadgeNavigator;
    document.title = count > 0 ? `(${count}) Crochet Art Admin` : 'Crochet Art Admin';
    if (!nav.setAppBadge) return;
    (count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge?.())?.catch(() => {});
  }, [count]);

  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      // Re-check for new orders when the app is reopened (at most every 20s).
      if (document.visibilityState === 'visible' && Date.now() - last > 20_000) {
        last = Date.now();
        router.refresh();
      }
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 120_000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      clearInterval(timer);
    };
  }, [router]);

  return null;
}
