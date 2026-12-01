import type { SupabaseClient } from '@supabase/supabase-js';

export const MAX_ADDITIONAL_PRODUCT_PHOTOS = 9;

const PHOTO_BUCKET = 'bodhimart-product-images';

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function marketplaceProductPhotoPathFromUrl(
  url: string,
  userId: string
) {
  try {
    const pathname = new URL(url).pathname;
    const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
    const markerIndex = pathname.indexOf(marker);
    if (markerIndex < 0) return null;

    const encodedPath = pathname.slice(markerIndex + marker.length);
    const path = decodeURIComponent(encodedPath);
    return path.startsWith(`${userId}/`) ? path : null;
  } catch {
    return null;
  }
}

async function compressMarketplacePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const size = Math.min(1600, Math.max(bitmap.width, bitmap.height));
    const scale = Math.min(size / bitmap.width, size / bitmap.height);
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Photo processing is unavailable in this browser.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, size, size);
    context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height);
    const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.90));
    if (!result || result.type !== 'image/webp') throw new Error('This browser could not convert the photo to WebP.');
    return result;
  } finally {
    bitmap.close();
  }
}

export async function uploadMarketplaceProductPhoto(
  supabase: SupabaseClient,
  userId: string,
  file: File
) {
  const extension = EXTENSION_BY_TYPE[file.type];

  if (!extension) {
    throw new Error('Choose a JPG, PNG, or WebP product photo.');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Product photos must be 10 MB or smaller.');
  }

  const photo = await compressMarketplacePhoto(file);
  const path = `${userId}/${crypto.randomUUID()}.webp`;
  const { data, error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, photo, {
      cacheControl: '3600',
      contentType: photo.type,
      upsert: false,
    });

  if (error) throw error;

  return {
    path: data.path,
    publicUrl: supabase.storage.from(PHOTO_BUCKET).getPublicUrl(data.path)
      .data.publicUrl,
  };
}

export async function removeMarketplaceProductPhotos(
  supabase: SupabaseClient,
  paths: string[]
) {
  if (paths.length === 0) return;

  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .remove(paths);

  if (error) throw error;
}
