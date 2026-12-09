'use client';

import ProductPhoto from './ProductPhoto';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Package } from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
import { Copy } from './language';
import { belongsToCategory } from './category-tree';
import { ProductCardSummary } from './ProductCardSummary';

type Listing = { product_id: string; name: string; image_url: string | null; selling_price: number; mrp: number | null; unit: string | null; weight: number | null; brand: string | null };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export default function ShopProducts({ department, categorySlugs, browseHref }: {
  department: 'home' | 'food' | 'grocery' | 'farm';
  categorySlugs: readonly string[];
  browseHref: string;
}) {
  const client = useMemo(() => createClient(), []);
  const [products, setProducts] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        let idsForCategory: string[] = [];
        if (categorySlugs.length > 0) {
          const { data, error } = await client.from('marketplace_categories')
            .select('id,slug,parent_id').abortSignal(controller.signal);
          if (error) throw error;
          const categories = data ?? [];
          const byId = new Map(categories.map((category) => [category.id, category]));
          const roots = categories.filter((category) => categorySlugs.includes(category.slug));
          idsForCategory = categories.filter((category) =>
            roots.some((root) => belongsToCategory(category.id, root.id, byId))
          ).map((category) => category.id);

          if (idsForCategory.length === 0) {
            if (!controller.signal.aborted) setProducts([]);
            return;
          }
        }

        const { data: inventory, error: inventoryError } = await client.from('marketplace_public_inventory')
          .select('product_id')
          .gt('available_quantity', 0)
          .abortSignal(controller.signal);
        if (inventoryError) throw inventoryError;
        const ids = (inventory ?? []).map(({ product_id }) => product_id);
        if (ids.length === 0) {
          if (!controller.signal.aborted) setProducts([]);
          return;
        }
        let query = client.from('marketplace_public_products')
          .select('product_id,name,image_url,selling_price,mrp,unit,weight,brand')
          .eq('status', 'ACTIVE')
          .in('id', ids.slice(0, 100));
        if (idsForCategory.length) query = query.in('category_id', idsForCategory);
        const { data, error } = await query.order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(8)
          .abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setProducts(data ?? []);
      } catch {
        if (!controller.signal.aborted) { setFailed(true); setProducts([]); }
      }
    })();
    return () => controller.abort();
  }, [client, categorySlugs]);

  const savings = (item: Listing) => {
    const listPrice = Number(item.mrp);
    return listPrice > item.selling_price && listPrice > 0 ? Math.round(100 * (listPrice - item.selling_price) / listPrice) : 0;
  };
  const featured = [...(products ?? [])].sort((first, second) => savings(second) - savings(first));
  const showDeals = featured.some((product) => savings(product) > 0) && department !== 'food';
  const title = department === 'food' ? ['From Local Restaurants', 'स्थानीय रेस्तराँ से']
    : department === 'farm' ? ['Top Farm Inputs', 'प्रमुख कृषि सामग्री']
      : showDeals ? ['Today’s Best Deals', 'आज के बेहतरीन ऑफ़र'] : ['In-stock products', 'स्टॉक में उपलब्ध उत्पाद'];

  return (
    <section aria-labelledby="shop-products-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="shop-products-heading" className="text-lg font-extrabold text-[#064619] sm:text-3xl"><Copy en={title[0]} hi={title[1]} /></h2>
        <Link href={browseHref} className="inline-flex items-center gap-1 text-sm font-bold text-[#064619]"><Copy en="View all" hi="सभी देखें" /><ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      {products === null ? <p role="status"><Copy en="Loading products…" hi="उत्पाद लोड हो रहे हैं…" /></p>
        : failed ? <p role="status"><Copy en="Products could not load. Try the full catalogue." hi="उत्पाद लोड नहीं हुए। पूरा कैटलॉग खोलें।" /></p>
        : products.length === 0 ? <p><Copy en="No in-stock products to feature right now." hi="अभी दिखाने के लिए स्टॉक में कोई उत्पाद नहीं है।" /></p>
        : <ul className="m-0 list-none [display:grid] grid-cols-2 gap-2 p-0 min-[380px]:grid-cols-4 sm:gap-3">
          {featured.slice(0, 8).map((item) => (
            <li key={item.product_id} className="min-w-0">
              <Link href={'/bodhimart/products/' + encodeURIComponent(item.product_id) + '?from=' + encodeURIComponent(department === 'home' ? '/bodhimart' : '/bodhimart?department=' + department)}
                className="block h-full overflow-hidden rounded-xl border border-[#e2e8dd] bg-white shadow-sm">
                <div className="relative flex h-24 items-center justify-center sm:h-44 bg-[#edf2e8]">
                  <Package size={28} aria-hidden="true" />
                  {item.image_url?.startsWith('https://') && <ProductPhoto src={item.image_url}
                    alt="" fill sizes="(max-width: 1024px) 50vw, 25vw" className="bg-white object-contain p-2"
                    onError={(event) => { event.currentTarget.hidden = true; }} />}
                  {savings(item) > 0 && <span className="absolute left-1 top-1 rounded-full bg-[#bb1721] px-2 py-1 text-[10px] font-extrabold text-white">
                    {savings(item)}% <Copy en="OFF" hi="छूट" />
                  </span>}
                </div>
                <div className="space-y-1 p-2 sm:p-3">
                  <p className="line-clamp-2 text-[clamp(.64rem,2vw,1rem)] font-semibold">{item.name}</p>
                  <p className="flex flex-wrap items-baseline gap-x-1 text-sm font-bold text-[#a71919]">
                    {money.format(item.selling_price)}
                    {savings(item) > 0 && item.mrp && <del className="text-xs text-[#536357]">{money.format(item.mrp)}</del>}
                    {item.unit && <span className="text-xs font-medium text-[#536357]">/ {/^(full|half)$/i.test(item.unit.trim()) ? item.unit.trim().toLowerCase() + ' portion' : item.unit.trim()}</span>}
                  </p>
                  <ProductCardSummary product={item} />
                </div>
              </Link>
            </li>
          ))}
        </ul>}
    </section>
  );
}
