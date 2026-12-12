import type { Metadata } from 'next';
import Storefront from './Storefront';

const title = 'BodhiMart | Farm & Rural Marketplace';
const description = 'Explore BodhiMart, the farm and rural marketplace for agricultural inputs, livestock supplies, groceries and everyday essentials.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/bodhimart' },
  openGraph: { type: 'website', title, description, url: '/bodhimart' },
  twitter: { card: 'summary_large_image', title, description },
};

export const revalidate = 45;

export default function BodhiMartPage() {
  return <Storefront active="home" />;
}
