export interface AdminOrderItem {
  id: string;
  quantity: number;
  priceAtBuy: number;
  title: string;
  productId: string;
}

export interface AdminMedia {
  id: string;
  url: string;
  type: 'image' | 'video';
  kind: string;
  caption: string | null;
}

export interface AdminEvent {
  id: string;
  actor: string;
  type: string;
  message: string | null;
  date: string;
}

export interface AdminPayment {
  id: string;
  imageUrl: string;
  method: string;
  amount: number | null;
  status: string;
  date: string;
}

export interface AdminOrder {
  id: string;
  name: string;
  phone: string;
  city: string;
  address: string | null;
  orderType: string;
  projectType: string | null;
  description: string | null;
  colors: string | null;
  size: string | null;
  imageUrl: string | null;
  budget: string | null;
  neededBy: string | null;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  totalAmount: number | null;
  quotedPrice: number | null;
  deliveryFee: number | null;
  readyBy: string | null;
  quoteNote: string | null;
  quoteSentAt: string | null;
  adminNotes: string | null;
  date: string; // ISO timestamp
  userEmail: string | null;
  items: AdminOrderItem[];
  media: AdminMedia[];
  events: AdminEvent[];
  payments: AdminPayment[];
}

export interface AdminProduct {
  id: string;
  title: string;
  description: string;
  price: number;
  imageUrl: string;
  category: string;
  inStock: boolean;
  isArchived: boolean;
  createdAt: string;
  soldCount: number;
  reviewCount: number;
  avgRating: number | null;
  media: { url: string; type: 'image' | 'video' }[];
}

export interface AdminReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  productId: string;
  productTitle: string;
  userName: string | null;
  userEmail: string | null;
}

export type Notify = (message: string, kind?: 'success' | 'error') => void;

/** Things waiting for the admin: new requests, change requests, payment screenshots. */
export function needsAction(o: AdminOrder): boolean {
  return (
    o.status === 'Pending' ||
    o.status === 'Changes Requested' ||
    o.payments.some((p) => p.status === 'Pending')
  );
}
