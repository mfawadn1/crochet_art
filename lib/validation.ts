// Shared input validation and constants used by both API routes and UI.

export const ORDER_STATUSES = [
  'Pending', 'Quoted', 'Changes Requested', 'Confirmed', 'In Progress', 'Ready', 'Shipped', 'Delivered', 'Cancelled',
] as const;
export const PAYMENT_STATUSES = ['Unpaid', 'Proof Submitted', 'Partially Paid', 'Paid', 'Refunded'] as const;
export const PAYMENT_METHODS = ['JazzCash', 'Easypaisa', 'Bank', 'COD'] as const;

/** Friendly names shown to customers (and as subtitles in admin). */
export const STATUS_LABELS: Record<string, string> = {
  Pending: 'Request received',
  Quoted: 'Quote ready',
  'Changes Requested': 'Changes requested',
  Confirmed: 'Confirmed',
  'In Progress': 'Being made',
  Ready: 'Ready',
  Shipped: 'On the way',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

export const PROJECT_TYPES = [
  { value: 'Amigurumi', label: 'Toy / Amigurumi', emoji: '🧸' },
  { value: 'Bag', label: 'Bag / Purse', emoji: '👜' },
  { value: 'Blanket', label: 'Blanket', emoji: '🛏️' },
  { value: 'Clothing', label: 'Clothing', emoji: '🧶' },
  { value: 'Accessory', label: 'Accessory', emoji: '🧣' },
  { value: 'Home Decor', label: 'Home decor', emoji: '🏡' },
  { value: 'Gift', label: 'Gift / Keychain', emoji: '🎁' },
  { value: 'Other', label: 'Something else', emoji: '✨' },
] as const;
export const PRODUCT_CATEGORIES = ['Amigurumi', 'Bags', 'Blankets', 'Clothing', 'Accessories', 'Home Decor', 'Other'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel functions reject bodies over ~4.5MB
export const MAX_REFERENCE_PHOTOS = 5;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // Cloudinary free plan limit
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_CART_QUANTITY = 20;

export class ValidationError extends Error {}

/** Trimmed string, or throws a ValidationError with a user-friendly message. */
export function requiredString(value: unknown, label: string, max = 200): string {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s) throw new ValidationError(`${label} is required`);
  if (s.length > max) throw new ValidationError(`${label} is too long (max ${max} characters)`);
  return s;
}

/** Trimmed string or null when empty. */
export function optionalString(value: unknown, label: string, max = 200): string | null {
  if (value === null || value === undefined) return null;
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s) return null;
  if (s.length > max) throw new ValidationError(`${label} is too long (max ${max} characters)`);
  return s;
}

/** Accepts Pakistani formats like 0300-1234567, +92 300 1234567, 923001234567. */
export function validatePhone(value: unknown): string {
  const raw = requiredString(value, 'Phone number', 30);
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    throw new ValidationError('Please enter a valid phone number, e.g. 0300 1234567');
  }
  return raw;
}

/** Converts a stored phone number into the international digits wa.me expects. */
export function toWhatsAppNumber(phone: string | null | undefined): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = '92' + digits.slice(1); // local Pakistani 03xx…
  else if (digits.length === 10 && digits.startsWith('3')) digits = '92' + digits;
  return digits;
}

export function whatsAppLink(phone: string | null | undefined, message?: string): string {
  const number = toWhatsAppNumber(phone);
  return `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function optionalDate(value: unknown): string | null {
  const s = optionalString(value, 'Date', 20);
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(Date.parse(s))) {
    throw new ValidationError('Please enter a valid date');
  }
  return s;
}

export function parsePrice(value: unknown, label = 'Price'): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''));
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
    throw new ValidationError(`${label} must be a valid amount`);
  }
  return Math.round(n * 100) / 100;
}

export function isOneOf<T extends readonly string[]>(list: T, value: unknown): value is T[number] {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

export function formatRs(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '—';
  return `Rs. ${amount.toLocaleString('en-PK')}`;
}

/** Last 10 digits, so 0300…, +92300… and 92300… all compare equal. */
export function phoneKey(phone: string | null | undefined): string {
  return (phone || '').replace(/\D/g, '').slice(-10);
}
