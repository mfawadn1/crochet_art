import cloudinary from '@/lib/cloudinary';
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, ValidationError } from '@/lib/validation';

/** Returns the File if the form field holds a non-empty upload, else null. */
export function getUploadedFile(value: FormDataEntryValue | null): File | null {
  if (!value || typeof value === 'string') return null;
  return value.size > 0 ? value : null;
}

/** Validates type/size, then uploads to Cloudinary as an image. Returns the secure URL. */
export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new ValidationError('Image must be a JPG, PNG, WEBP or GIF');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ValidationError('Image is too large (max 4 MB)');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error || !result?.secure_url) return reject(error || new Error('Upload failed'));
        resolve(result.secure_url);
      },
    );
    stream.end(buffer);
  });
}
