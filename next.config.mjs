const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const productPhotoPattern = supabaseUrl?.startsWith('https://')
  ? [new URL('/storage/v1/object/public/bodhimart-product-images/**', supabaseUrl)]
  : [];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [{
      source: '/bodhimart',
      has: [{ type: 'query', key: 'department', value: '(?<buyerDepartment>food|grocery|farm)' }],
      destination: '/bodhimart/departments/:buyerDepartment',
      permanent: false,
    }];
  },
  images: { remotePatterns: productPhotoPattern, imageSizes: [32, 48, 64, 96, 128, 256, 300, 384] },
  // Keep release verification isolated from a running local dev server.
  distDir: process.env.BODHI_NEXT_DIST_DIR || '.next',
};

export default nextConfig;
