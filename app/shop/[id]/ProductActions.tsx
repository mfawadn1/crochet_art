'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Minus, Plus, MessageCircle } from 'lucide-react';
import { useCart } from '@/components/CartContext';
import { MAX_CART_QUANTITY } from '@/lib/validation';
import styles from './shopDetail.module.css';

interface Props {
  product: { id: string; title: string; price: number; imageUrl: string; inStock: boolean };
}

export default function ProductActions({ product }: Props) {
  const { addToCart, cart } = useCart();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const inCart = cart.find((i) => i.id === product.id)?.quantity ?? 0;
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/[^0-9]/g, '') || '';
  const askUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Hi Crochet Art! I'm interested in "${product.title}" (Rs. ${product.price.toLocaleString('en-PK')}). Can you tell me more?`,
  )}`;

  const add = () => {
    addToCart({ id: product.id, title: product.title, price: product.price, imageUrl: product.imageUrl, quantity });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  if (!product.inStock) {
    return (
      <div className={styles.actionsContainer}>
        <button className={styles.outOfStockBtn} disabled>Out of Stock</button>
        <p className={styles.helpText}>
          Want one anyway? <Link href="/order">Request a custom piece</Link> or{' '}
          <a href={askUrl} target="_blank" rel="noopener noreferrer">ask us on WhatsApp</a>.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.actionsContainer}>
      <div className={styles.qtyRow}>
        <span>Quantity</span>
        <div className={styles.qtyControls}>
          <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity"><Minus size={16} /></button>
          <span aria-live="polite">{quantity}</span>
          <button type="button" onClick={() => setQuantity((q) => Math.min(MAX_CART_QUANTITY, q + 1))} aria-label="Increase quantity"><Plus size={16} /></button>
        </div>
      </div>

      <button className={styles.addToCartBtn} onClick={add} disabled={added}>
        {added ? 'Added to Cart ✓' : 'Add to Cart'}
      </button>
      <button
        className={styles.buyNowBtn}
        onClick={() => {
          add();
          router.push('/cart');
        }}
      >
        Buy Now
      </button>

      {inCart > 0 && (
        <p className={styles.helpText}>
          {inCart} already in your cart · <Link href="/cart">View cart</Link>
        </p>
      )}
      <a href={askUrl} target="_blank" rel="noopener noreferrer" className={styles.askLink}>
        <MessageCircle size={16} /> Ask a question on WhatsApp
      </a>
    </div>
  );
}
