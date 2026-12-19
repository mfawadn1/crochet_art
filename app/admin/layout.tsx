import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Crochet Art Admin',
  robots: { index: false, follow: false },
  // Lets the owner install the admin as an app on their phone.
  manifest: '/admin.webmanifest',
  appleWebApp: { capable: true, title: 'CA Admin', statusBarStyle: 'default' },
  icons: { apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#c1663b',
  viewportFit: 'cover',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
