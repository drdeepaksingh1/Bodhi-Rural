import type { Metadata } from 'next';
import { publicMarketplace } from '../../../../lib/marketplace-public';
import ProductDetails from './ProductDetails';

type Props = { params: Promise<{ productId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { productId } = await params;
  const { data } = await publicMarketplace()?.from('marketplace_public_products')
    .select('name,description')
    .eq('product_id', productId)
    .eq('status', 'ACTIVE')
    .maybeSingle() ?? {};
  return {
    title: data ? `${data.name} | BodhiMart` : 'Product details | BodhiMart',
    description: data?.description?.trim().slice(0, 160) || undefined,
    alternates: { canonical: `/bodhimart/products/${encodeURIComponent(productId)}` },
    robots: data ? undefined : { index: false },
  };
}

export default function ProductPage() {
  return <ProductDetails />;
}
