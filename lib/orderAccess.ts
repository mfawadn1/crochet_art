import { randomBytes, timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/prisma';

/** Unguessable token that forms each customer's private order link. */
export function newAccessToken(): string {
  return randomBytes(18).toString('base64url');
}

export function orderPath(id: string, token: string): string {
  return `/orders/${encodeURIComponent(id)}?k=${encodeURIComponent(token)}`;
}

export function tokensMatch(expected: string | null | undefined, given: unknown): boolean {
  if (!expected || typeof given !== 'string' || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(given));
}

/** Older orders were created before private links existed: give them one on first use. */
export async function ensureAccessToken(orderId: string, current: string | null): Promise<string> {
  if (current) return current;
  const token = newAccessToken();
  await prisma.order.update({ where: { id: orderId }, data: { accessToken: token } });
  return token;
}

/** Loads an order only if the private-link token is correct. */
export async function getOrderForCustomer(id: string, token: unknown) {
  const order = await prisma.order.findUnique({ where: { id }, select: { id: true, accessToken: true } });
  if (!order || !tokensMatch(order.accessToken, token)) return null;
  return order;
}

export async function addOrderEvent(
  orderId: string,
  actor: 'customer' | 'admin',
  type: string,
  message?: string | null,
) {
  await prisma.orderEvent.create({ data: { orderId, actor, type, message: message ?? null } });
}
