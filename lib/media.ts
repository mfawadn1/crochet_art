// Cloudinary URL helpers. Safe to use on both server and browser.

export type MediaType = 'image' | 'video';

export interface MediaItem {
  url: string;
  type: MediaType;
}

/** Insert a transformation right after "/upload/" in a Cloudinary URL. */
function transform(url: string, t: string): string {
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  return url.replace('/upload/', `/upload/${t}/`);
}

/** Small, mobile-friendly MP4 (auto codec, max 720px wide). */
export function videoSrc(url: string): string {
  return transform(url, 'q_auto,vc_auto,w_720,c_limit');
}

/** First frame of a video as a JPG, for posters and thumbnails. */
export function videoPoster(url: string, width = 720): string {
  if (!url.includes('res.cloudinary.com')) return url;
  return transform(url, `so_0,w_${width},c_limit,q_auto`).replace(/\.[a-z0-9]+$/i, '.jpg');
}

/** Thumbnail for any media item. */
export function thumbOf(item: MediaItem, width = 600): string {
  return item.type === 'video' ? videoPoster(item.url, width) : transform(item.url, `w_${width},c_limit,q_auto,f_auto`);
}

/** Only accept media hosted in our own Cloudinary account. */
export function isOwnCloudinaryUrl(url: unknown): url is string {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  return (
    typeof url === 'string' &&
    url.length < 500 &&
    !!cloud &&
    url.startsWith(`https://res.cloudinary.com/${cloud}/`)
  );
}

export function cleanMediaList(input: unknown, max = 20): MediaItem[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((m): m is { url: string; type: string } => !!m && typeof m === 'object' && isOwnCloudinaryUrl((m as { url?: unknown }).url))
    .slice(0, max)
    .map((m) => ({ url: m.url, type: m.type === 'video' ? 'video' : 'image' }));
}
