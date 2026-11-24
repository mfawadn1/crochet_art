import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { SignJWT, jwtVerify } from 'jose';
import { createHash, timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/prisma';

export const ADMIN_COOKIE = 'admin_token';
const SESSION_SECONDS = 60 * 60 * 12; // 12 hours

// Brute-force protection: max failed attempts per IP inside the window.
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

/**
 * The signing key must be a real secret, never the admin password itself and
 * never a hard-coded fallback. Returns null (fail closed) when nothing is set.
 */
function getSigningKey(): Uint8Array | null {
  const raw = process.env.ADMIN_JWT_SECRET || process.env.NEXTAUTH_SECRET;
  if (!raw || raw.length < 16) return null;
  return new TextEncoder().encode(raw);
}

function sha256(value: string) {
  return createHash('sha256').update(value).digest();
}

/**
 * A short fingerprint of the current password is stored in the token, so
 * changing ADMIN_PASSWORD logs out every existing admin session.
 */
function passwordFingerprint(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return sha256(`fp:${pw}`).toString('hex').slice(0, 16);
}

export function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && getSigningKey());
}

/** Constant-time password check. Always false when no password is configured. */
export function checkAdminPassword(input: unknown): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof input !== 'string' || input.length === 0 || input.length > 200) {
    return false;
  }
  return timingSafeEqual(sha256(input), sha256(expected));
}

export async function createAdminToken(): Promise<string> {
  const key = getSigningKey();
  const fp = passwordFingerprint();
  if (!key || !fp) throw new Error('Admin auth is not configured');
  return new SignJWT({ admin: true, fp })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(key);
}

export function setAdminCookie(res: NextResponse, token: string) {
  res.cookies.set({
    name: ADMIN_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: SESSION_SECONDS,
    path: '/',
  });
}

export function clearAdminCookie(res: NextResponse) {
  res.cookies.set({
    name: ADMIN_COOKIE,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    expires: new Date(0),
    path: '/',
  });
}

/** True only for a valid, unexpired token signed with the current secret and password. */
export async function isAdmin(): Promise<boolean> {
  // Read the cookie first: this marks admin pages as per-request (never prerendered),
  // even in environments where the secrets are missing.
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;

  const key = getSigningKey();
  const fp = passwordFingerprint();
  if (!key || !fp || !token) return false;

  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    return payload.admin === true && payload.fp === fp;
  } catch {
    return false;
  }
}

/** Use at the top of every admin API handler: `const denied = await requireAdmin(); if (denied) return denied;` */
export async function requireAdmin(): Promise<NextResponse | null> {
  if (await isAdmin()) return null;
  return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim().slice(0, 64);
  return (h.get('x-real-ip') || 'unknown').slice(0, 64);
}

export async function isLoginRateLimited(ip: string): Promise<boolean> {
  const since = new Date(Date.now() - ATTEMPT_WINDOW_MS);
  const failures = await prisma.adminLoginAttempt.count({
    where: { ip, createdAt: { gte: since } },
  });
  return failures >= MAX_FAILED_ATTEMPTS;
}

export async function recordFailedLogin(ip: string) {
  await prisma.adminLoginAttempt.create({ data: { ip } });
  // Opportunistic cleanup so the table never grows without bound.
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await prisma.adminLoginAttempt.deleteMany({ where: { createdAt: { lt: cutoff } } });
}

export async function clearFailedLogins(ip: string) {
  await prisma.adminLoginAttempt.deleteMany({ where: { ip } });
}
