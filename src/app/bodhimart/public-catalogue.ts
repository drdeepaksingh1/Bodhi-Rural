import { publicMarketplace } from '../../lib/marketplace-public';

export type Product = {
  id: string;
  product_id: string;
  sku: string | null;
  category_id: string | null;
  name: string;
  slug: string | null;
  image_url: string | null;
  description: string | null;
  brand: string | null;
  unit: string | null;
  weight: number | null;
  mrp: number;
  selling_price: number;
  tax_percent: number;
  minimum_order_quantity: number;
  maximum_order_quantity: number | null;
  delivery_available: boolean;
  status: string;
};

export type Inventory = { product_id: string; available_quantity: number };
export type Category = { id: string; name: string; slug: string; parent_id: string | null };
export type Catalogue = { products: Product[]; inventory: Inventory[]; categories: Category[] };

const cataloguePageSize = 250;

async function readPages<T>(readPage: (from: number, to: number) => PromiseLike<{
  data: T[] | null;
  error: { message: string } | null;
}>) {
  const rows: T[] = [];
  for (let from = 0; ; from += cataloguePageSize) {
    const { data, error } = await readPage(from, from + cataloguePageSize - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < cataloguePageSize) return rows;
  }
}

export async function readPublicCatalogue(): Promise<Catalogue | null> {
  // Cart and checkout still verify stock and price when the buyer acts.
  const client = publicMarketplace(45);
  if (!client) return null;

  try {
    const [products, inventory, categories] = await Promise.all([
      readPages<Product>((from, to) => client.from('marketplace_public_products')
        .select('id,product_id,sku,category_id,name,slug,image_url,description,brand,unit,weight,mrp,selling_price,tax_percent,minimum_order_quantity,maximum_order_quantity,delivery_available,status')
        .eq('status', 'ACTIVE').order('created_at', { ascending: false }).order('id').range(from, to)),
      readPages<Inventory>((from, to) => client.from('marketplace_public_inventory')
        .select('product_id,available_quantity').order('product_id').range(from, to)),
      readPages<Category>((from, to) => client.from('marketplace_categories')
        .select('id,name,slug,parent_id').order('name').order('id').range(from, to)),
    ]);
    return { products, inventory, categories };
  } catch (error) {
    console.warn('Unable to load the public BodhiMart catalogue.', error);
    return null;
  }
}
