'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Trash2, Plus, Minus } from 'lucide-react';
import { useCart } from '@/components/CartContext';
import { MAX_CART_QUANTITY } from '@/lib/validation';
import { saveOrder } from '@/lib/myOrders';
import styles from './cart.module.css';

const DETAILS_KEY = 'crochetArtDeliveryDetails';
const emptyDetails = { name: '', phone: '', city: '', address: '', neededBy: '', notes: '' };

export default function CartPage() {
  const { cart, removeFromCart, updateQuantity, cartTotal, clearCart } = useCart();
  const { data: session } = useSession();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState(emptyDetails);
  const [remember, setRemember] = useState(true);
  const [nameEdited, setNameEdited] = useState(false);
  const name = nameEdited || formData.name ? formData.name : session?.user?.name || '';

  // Pre-fill details saved on this device from a previous order.
  // (localStorage only exists in the browser, so this must run after hydration.)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DETAILS_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read from browser storage
        setFormData((prev) => ({ ...prev, name: saved.name || '', phone: saved.phone || '', city: saved.city || '', address: saved.address || '' }));
      }
    } catch {}
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name: field, value } = e.target;
    if (field === 'name') setNameEdited(true);
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setError('');

    if (formData.phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid WhatsApp number, e.g. 0300 1234567');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Only IDs and quantities are sent; the server looks up current prices.
        body: JSON.stringify({ ...formData, name, cartItems: cart.map(({ id, quantity }) => ({ id, quantity })) }),
      });
      const data = await response.json().catch(() => ({}));

      if (data.success) {
        try {
          if (remember) {
            const { phone, city, address } = formData;
            localStorage.setItem(DETAILS_KEY, JSON.stringify({ name, phone, city, address }));
          } else {
            localStorage.removeItem(DETAILS_KEY);
          }
        } catch {}
        clearCart();
        saveOrder({ id: data.orderId, token: data.token, title: 'Shop order' });
        router.push(`/orders/${encodeURIComponent(data.orderId)}?k=${encodeURIComponent(data.token)}&new=1`);
        return;
      }

      if (Array.isArray(data.unavailableIds)) {
        data.unavailableIds.forEach((id: string) => removeFromCart(id));
      }
      setError(data.error || 'Failed to place order. Please try again.');
    } catch {
      setError('Could not connect. Please check your internet and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className={styles.cartContainer}>
        <div className="container">
          <div className={styles.emptyCart}>
            <h2>Your Cart is Empty</h2>
            <p>{error || "Looks like you haven't added anything to your cart yet."}</p>
            <Link href="/shop" className={styles.continueBtn}>Browse the Shop</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.cartContainer}>
      <div className="container">
        <h1 className={styles.pageTitle}>Shopping Cart</h1>

        <div className={styles.cartLayout}>
          <div className={styles.cartItems}>
            <div className={styles.cartHeader}>
              <span>Product</span>
              <span>Quantity</span>
              <span>Total</span>
            </div>

            {cart.map((item) => (
              <div key={item.id} className={styles.cartRow}>
                <div className={styles.productCol}>
                  <Link href={`/shop/${item.id}`} className={styles.imageWrapper}>
                    <Image src={item.imageUrl} alt={item.title} fill sizes="80px" className={styles.itemImage} />
                  </Link>
                  <div>
                    <Link href={`/shop/${item.id}`}><h3 className={styles.itemTitle}>{item.title}</h3></Link>
                    <p className={styles.itemPrice}>Rs. {item.price.toLocaleString('en-PK')}</p>
                  </div>
                </div>

                <div className={styles.quantityCol}>
                  <div className={styles.quantityControls}>
                    <button type="button" aria-label="Decrease quantity" onClick={() => updateQuantity(item.id, item.quantity - 1)}><Minus size={16} /></button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={item.quantity >= MAX_CART_QUANTITY}
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <button type="button" className={styles.removeBtn} onClick={() => removeFromCart(item.id)}>
                    <Trash2 size={16} /> Remove
                  </button>
                </div>

                <div className={styles.totalCol}>Rs. {(item.price * item.quantity).toLocaleString('en-PK')}</div>
              </div>
            ))}
            <div style={{ padding: '1rem 0' }}>
              <Link href="/shop" style={{ color: 'var(--primary)', fontWeight: 600 }}>&larr; Continue shopping</Link>
            </div>
          </div>

          <div className={styles.checkoutSidebar}>
            <h2>Order Summary</h2>
            <div className={styles.summaryRow}>
              <span>Subtotal</span>
              <span>Rs. {cartTotal.toLocaleString('en-PK')}</span>
            </div>
            <div className={styles.summaryRow}>
              <span>Delivery</span>
              <span>Added when we confirm</span>
            </div>
            <hr className={styles.divider} />
            <div className={`${styles.summaryRow} ${styles.totalRow}`}>
              <span>Estimated Total</span>
              <span>Rs. {cartTotal.toLocaleString('en-PK')}</span>
            </div>

            <form onSubmit={handleCheckout} className={styles.checkoutForm}>
              <h3>Delivery Details</h3>
              <div className={styles.formGroup}>
                <label htmlFor="name">Full Name *</label>
                <input id="name" type="text" name="name" required maxLength={100} autoComplete="name" value={name} onChange={handleChange} />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="phone">Phone Number (WhatsApp) *</label>
                <input id="phone" type="tel" name="phone" required maxLength={30} autoComplete="tel" placeholder="0300 1234567" value={formData.phone} onChange={handleChange} />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="city">City *</label>
                <input id="city" type="text" name="city" required maxLength={100} autoComplete="address-level2" value={formData.city} onChange={handleChange} />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="address">Full Delivery Address *</label>
                <textarea id="address" name="address" required maxLength={500} rows={2} autoComplete="street-address" placeholder="House #, street, area" value={formData.address} onChange={handleChange} />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="neededBy">Needed By (Optional)</label>
                <input id="neededBy" type="date" name="neededBy" min={new Date().toISOString().slice(0, 10)} value={formData.neededBy} onChange={handleChange} />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="notes">Notes (Optional)</label>
                <textarea id="notes" name="notes" maxLength={1000} rows={2} placeholder="Gift wrapping, colour preference, etc." value={formData.notes} onChange={handleChange} />
              </div>
              <label className={styles.rememberRow}>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Remember my details on this device
              </label>

              {error && <p role="alert" className={styles.errorText}>{error}</p>}

              <button type="submit" className={styles.submitBtn} disabled={isSubmitting}>
                {isSubmitting ? 'Sending...' : 'Send order'}
              </button>
              <p className={styles.disclaimer}>
                No payment now. We&apos;ll confirm delivery charges and payment with you on WhatsApp.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
