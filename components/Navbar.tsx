'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Menu, X, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { useCart } from './CartContext';
import styles from './Navbar.module.css';

const NAV_LINKS = [
  { name: 'Home', path: '/' },
  { name: 'Shop', path: '/shop' },
  { name: 'Gallery', path: '/gallery' },
  { name: 'My Orders', path: '/my-orders' },
  { name: 'About', path: '/about' },
];

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { cartCount } = useCart();
  const close = () => setIsOpen(false);

  const cartLink = (
    <Link href="/cart" className={styles.cartLink} aria-label={`Cart, ${cartCount} items`} onClick={close}>
      <ShoppingCart size={24} />
      {cartCount > 0 && <span className={styles.cartBadge}>{cartCount}</span>}
    </Link>
  );

  return (
    <header className={styles.header}>
      <div className={`container ${styles.navContainer}`}>
        <Link href="/" className={styles.logo} onClick={close}>
          <Image src="/logo.png" alt="Crochet Art" width={150} height={50} style={{ objectFit: 'contain' }} priority />
        </Link>

        {/* Desktop Nav */}
        <nav className={styles.desktopNav}>
          {NAV_LINKS.map((link) => (
            <Link key={link.path} href={link.path} className={`${styles.navLink} ${pathname === link.path ? styles.active : ''}`}>
              {link.name}
            </Link>
          ))}

          {cartLink}

          {status === 'authenticated' && session.user ? (
            <div className={styles.userMenuContainer}>
              <button
                type="button"
                className={styles.userAvatarContainer}
                onClick={() => setDropdownOpen(!dropdownOpen)}
                aria-expanded={dropdownOpen}
              >
                {session.user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Google avatar, external host
                  <img src={session.user.image} alt="" className={styles.userAvatar} />
                ) : (
                  <span className={styles.avatarFallback}>{session.user.name?.charAt(0) || 'U'}</span>
                )}
              </button>
              {dropdownOpen && (
                <div className={styles.dropdownMenu}>
                  <Link href="/my-orders" className={styles.dropdownItem} onClick={() => setDropdownOpen(false)}>My Orders</Link>
                  <hr className={styles.dropdownDivider} />
                  <button onClick={() => { signOut(); setDropdownOpen(false); }} className={styles.dropdownItem}>Logout</button>
                </div>
              )}
            </div>
          ) : (
            <button onClick={() => signIn('google')} className={styles.loginBtn}>Login</button>
          )}
          <Link href="/order" className={styles.ctaButton}>Custom Order</Link>
        </nav>

        {/* Mobile: cart + menu always visible */}
        <div className={styles.mobileActions}>
          {cartLink}
          <button className={styles.mobileToggle} onClick={() => setIsOpen(!isOpen)} aria-label="Menu" aria-expanded={isOpen}>
            {isOpen ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>

      {isOpen && (
        <nav className={styles.mobileNav}>
          <Link href="/order" className={styles.mobileCtaButton} onClick={close}>✨ Order something custom</Link>
          {NAV_LINKS.map((link) => (
            <Link
              key={link.path}
              href={link.path}
              className={`${styles.mobileNavLink} ${pathname === link.path ? styles.mobileActive : ''}`}
              onClick={close}
            >
              {link.name}
            </Link>
          ))}
          <Link href="/track" className={styles.mobileNavLink} onClick={close}>Find an order</Link>
          {status === 'authenticated' && session.user ? (
            <button onClick={() => { signOut(); close(); }} className={styles.mobileNavLink} style={{ textAlign: 'left' }}>
              Logout ({session.user.name?.split(' ')[0]})
            </button>
          ) : (
            <button onClick={() => { signIn('google'); close(); }} className={styles.mobileNavLink} style={{ textAlign: 'left' }}>
              Login with Google (optional)
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
