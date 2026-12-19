'use client';
import { usePathname } from 'next/navigation';

/** The admin is its own app (installable on the phone), so the shop header/footer are hidden there. */
export default function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;
  return <>{children}</>;
}
