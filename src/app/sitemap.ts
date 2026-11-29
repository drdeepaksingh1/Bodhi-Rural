import { publicMarketplace } from '../lib/marketplace-public';
import type { MetadataRoute } from 'next';

const siteUrl = 'https://www.brlps.co.in';

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [
    { path: '/', priority: 1, changeFrequency: 'monthly' as const },
    { path: '/about', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/trust', priority: 0.6, changeFrequency: 'monthly' as const },
    { path: '/research', priority: 0.6, changeFrequency: 'monthly' as const },
    { path: '/investors', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/partnerships', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/success-stories', priority: 0.6, changeFrequency: 'monthly' as const },
    { path: '/projects', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/farmer-network', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/skills-training', priority: 0.7, changeFrequency: 'weekly' as const },
    { path: '/bodhifarm-overview', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/bodhimart', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/bodhimart/products', priority: 0.8, changeFrequency: 'daily' as const },
    { path: '/bodhimart/business-enquiry', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/bodhimart/help', priority: 0.5, changeFrequency: 'monthly' as const },
    { path: '/careers', priority: 0.5, changeFrequency: 'weekly' as const },
    { path: '/privacy-policy', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/terms-and-conditions', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/disclaimer', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/contact', priority: 0.6, changeFrequency: 'yearly' as const },
  ];

  const { data } = await publicMarketplace()?.from('marketplace_public_products')
    .select('product_id')
    .eq('status', 'ACTIVE')
    .order('product_id')
    .limit(1000) ?? {};
  for (const product of data ?? []) {
    if (product.product_id) pages.push({
      path: '/bodhimart/products/' + encodeURIComponent(product.product_id),
      priority: 0.7,
      changeFrequency: 'daily',
    });
  }
  return pages.map((page) => ({
    url: new URL(page.path, siteUrl).toString(),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
