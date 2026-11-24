export interface AdminOrderItem {
  id: string;
  quantity: number;
  priceAtBuy: number;
  title: string;
  productId: string;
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
  totalAmount: number | null;
  adminNotes: string | null;
  date: string; // ISO timestamp
  userEmail: string | null;
  items: AdminOrderItem[];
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
