import { NextResponse } from 'next/server';
import {
  checkAdminPassword,
  clearFailedLogins,
  createAdminToken,
  getClientIp,
  isAdminConfigured,
  isLoginRateLimited,
  recordFailedLogin,
  setAdminCookie,
} from '@/lib/adminAuth';

export async function POST(request: Request) {
  try {
    if (!isAdminConfigured()) {
      console.error('Admin login disabled: set ADMIN_PASSWORD and ADMIN_JWT_SECRET (or NEXTAUTH_SECRET).');
      return NextResponse.json({ success: false, error: 'Admin login is not configured' }, { status: 503 });
    }

    const ip = await getClientIp();
    if (await isLoginRateLimited(ip)) {
      return NextResponse.json(
        { success: false, error: 'Too many failed attempts. Please wait 15 minutes and try again.' },
        { status: 429 },
      );
    }

    const body = await request.json().catch(() => ({}));
    if (!checkAdminPassword(body?.password)) {
      await recordFailedLogin(ip);
      return NextResponse.json({ success: false, error: 'Invalid password' }, { status: 401 });
    }

    await clearFailedLogins(ip);
    const response = NextResponse.json({ success: true });
    setAdminCookie(response, await createAdminToken());
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}
