import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { saveSettings } from '@/lib/settings';

/** Save shop settings (payment accounts, COD, notes). */
export async function PUT(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 });
  }
  try {
    const settings = await saveSettings(body);
    return NextResponse.json({ success: true, settings });
  } catch (error) {
    console.error('Settings save error:', error);
    return NextResponse.json({ success: false, error: 'Could not save settings' }, { status: 500 });
  }
}
