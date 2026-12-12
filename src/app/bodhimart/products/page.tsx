import { Suspense } from 'react';
import ProductCatalogue from './ProductCatalogue';
import { readPublicCatalogue } from '../public-catalogue';
import { ShelfLoading } from '../StorefrontShelves';

type Params = Record<string, string | string[] | undefined>;

async function CatalogueResults({ params }: { params: Params }) {
  const param = (key: string) => {
    const value = params[key];
    return typeof value === 'string' ? value : '';
  };
  const initialSearch = param('search');
  const restaurantSearch = initialSearch === 'hotels & restaurants' && !param('category');
  const availability = param('availability');
  const sort = param('sort');
  const options = {
    search: restaurantSearch ? '' : initialSearch,
    category: param('category') || (restaurantSearch ? 'hotels-restaurants' : 'ALL'),
    stockFilter: availability === 'in_stock' ? 'IN_STOCK' : availability === 'out_of_stock' ? 'OUT_OF_STOCK' : 'ALL',
    sort: ['PRICE_LOW', 'PRICE_HIGH', 'SAVINGS', 'NAME'].includes(sort) ? sort : 'DEFAULT',
  };
  const catalogue = await readPublicCatalogue();
  return <ProductCatalogue key={JSON.stringify(options)} initialCatalogue={catalogue} options={options} />;
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  return (
    <Suspense key={JSON.stringify(params)} fallback={<div className="mx-auto max-w-[1140px] px-4 py-6"><ShelfLoading /></div>}>
      <CatalogueResults params={params} />
    </Suspense>
  );
}
