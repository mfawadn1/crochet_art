import { NextResponse } from 'next/server';
import cloudinary from '@/lib/cloudinary';
import { requireAdmin } from '@/lib/adminAuth';

const FOLDERS = { products: 'crochet_art_products', progress: 'crochet_art_progress' } as const;

/**
 * Gives the admin's browser a short-lived signature so photos and videos can
 * upload straight to Cloudinary (avoiding the website's 4.5 MB request limit).
 */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { folder } = await req.json().catch(() => ({}));
  const target = FOLDERS[folder as keyof typeof FOLDERS];
  if (!target) return NextResponse.json({ error: 'Invalid folder' }, { status: 400 });

  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!apiKey || !apiSecret || !cloudName) {
    return NextResponse.json({ error: 'Uploads are not configured' }, { status: 503 });
  }

  const timestamp = Math.round(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request({ timestamp, folder: target }, apiSecret);
  return NextResponse.json({ cloudName, apiKey, timestamp, signature, folder: target });
}
