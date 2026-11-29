import Image, { type ImageProps } from 'next/image';

function isOptimisedProductPhoto(src: ImageProps['src']) {
  if (typeof src !== 'string') return false;
  try {
    const url = new URL(src);
    return url.protocol === 'https:' &&
      url.origin === new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin &&
      !url.search && !url.hash &&
      url.pathname.startsWith('/storage/v1/object/public/bodhimart-product-images/');
  } catch {
    return false;
  }
}

export default function ProductPhoto({ src, ...props }: Omit<ImageProps, 'unoptimized' | 'loader'>) {
  return <Image {...props} src={src} unoptimized={!isOptimisedProductPhoto(src)} />;
}
