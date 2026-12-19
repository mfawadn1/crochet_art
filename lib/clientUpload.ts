'use client';
// Browser-only upload helpers.

import { MAX_VIDEO_BYTES } from '@/lib/validation';

/**
 * Shrinks a phone photo (often 5–10 MB) to a ~300–800 KB JPEG before upload.
 * Falls back to the original file if the browser can't decode it.
 */
export async function compressImage(file: File, maxSize = 1600, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export interface UploadedMedia {
  url: string;
  type: 'image' | 'video';
}

/**
 * Admin-only: uploads straight from the browser to Cloudinary (no 4.5 MB
 * website limit), reporting progress from 0 to 1.
 */
export async function uploadDirect(
  file: File,
  folder: 'products' | 'progress',
  onProgress?: (fraction: number) => void,
): Promise<UploadedMedia> {
  const isVideo = file.type.startsWith('video/');
  if (!isVideo && !file.type.startsWith('image/')) throw new Error(`${file.name}: only photos and videos can be uploaded`);
  if (isVideo && file.size > MAX_VIDEO_BYTES) throw new Error(`${file.name} is over 100 MB. Trim the video and try again.`);

  const toSend = isVideo ? file : await compressImage(file, 2000, 0.85);

  const sigRes = await fetch('/api/admin/upload-signature', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder }),
  });
  if (!sigRes.ok) throw new Error('Not allowed to upload. Please log in again.');
  const sig = await sigRes.json();

  const form = new FormData();
  form.append('file', toSend);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          resolve({ url: data.secure_url, type: data.resource_type === 'video' ? 'video' : 'image' });
        } else {
          reject(new Error(data?.error?.message || 'Upload failed'));
        }
      } catch {
        reject(new Error('Upload failed'));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your internet connection.'));
    xhr.send(form);
  });
}
