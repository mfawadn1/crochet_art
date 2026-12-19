'use client';
// Remembers the customer's private order links on this device,
// so "My Orders" works without signing in.

export interface SavedOrder {
  id: string;
  token: string;
  title: string;
  savedAt: string;
}

const KEY = 'crochetArtMyOrders';

export function getSavedOrders(): SavedOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((o) => o && typeof o.id === 'string' && typeof o.token === 'string') : [];
  } catch {
    return [];
  }
}

export function saveOrder(order: Omit<SavedOrder, 'savedAt'>) {
  try {
    const rest = getSavedOrders().filter((o) => o.id !== order.id);
    const next = [{ ...order, savedAt: new Date().toISOString() }, ...rest].slice(0, 50);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
}

export function forgetOrder(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(getSavedOrders().filter((o) => o.id !== id)));
  } catch {}
}
