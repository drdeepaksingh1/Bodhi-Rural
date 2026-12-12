import Link from 'next/link';
import { ChevronRight, Grid2X2, ShoppingBasket, Sprout, Utensils } from 'lucide-react';
import BuyerSearch from '../BuyerSearch';
import { Copy } from '../language';
import { readPublicCatalogue } from '../public-catalogue';
import { buyerDepartmentHref } from '../buyer-layout-routes';

const departments = [
  { id: 'food', en: 'Food / Restaurants', hi: 'भोजन / रेस्तराँ', Icon: Utensils, roots: ['hotels-restaurants', 'food-products'] },
  { id: 'grocery', en: 'Quick Grocery', hi: 'त्वरित किराना', Icon: ShoppingBasket, roots: ['groceries', 'fresh-produce', 'household-personal-care'] },
  { id: 'farm', en: 'Farm Inputs', hi: 'कृषि सामग्री', Icon: Sprout, roots: ['seeds', 'equipment', 'feed', 'poultry', 'livestock', 'dairy', 'fisheries'] },
] as const;

export default async function CategoriesPage() {
  const catalogue = await readPublicCatalogue();
  const roots = (catalogue?.categories ?? []).filter((item) => !item.parent_id);
  const shortcuts = departments.map((department) => ({
    ...department,
    items: roots.filter(({ slug }) => department.roots.some((root) => root === slug)),
  }));
  const other = roots.filter(({ slug }) => !departments.some((department) => department.roots.some((root) => root === slug)));

  return (
    <main className="mx-auto max-w-[1140px] space-y-4 px-3 py-4 text-[#172016] sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-[#064619] sm:text-2xl"><Copy en="Shop by Category" hi="श्रेणी के अनुसार खरीदें" /></h1>
        <Link href="/bodhimart/products" className="inline-flex min-h-9 items-center gap-1 font-bold text-[#064619]">
          <Grid2X2 size={16} aria-hidden="true" /><Copy en="All Products" hi="सभी उत्पाद" />
        </Link>
      </div>
      <BuyerSearch title="Search products, brands and categories…" hindiTitle="उत्पाद, ब्रांड और श्रेणियाँ खोजें…" category="" />
      {shortcuts.map(({ id, en, hi, Icon, items }) => (
        <section key={id} className="overflow-hidden rounded-2xl border border-[#dce9d8]">
          <h2 className="bg-[#eaf5e5] font-extrabold text-[#064619]">
            <Link className="flex min-h-12 items-center gap-2 px-3 py-2" href={buyerDepartmentHref(id)}>
              <Icon size={21} aria-hidden="true" /><Copy en={en} hi={hi} /><ChevronRight className="ml-auto" size={16} aria-hidden="true" />
            </Link>
          </h2>
          {!!items.length && <ul className="m-0 grid list-none grid-cols-2 gap-2 p-2 sm:grid-cols-4">
            {items.map(({ slug, name }) => <li key={slug}>
              <Link href={'/bodhimart/products?category=' + encodeURIComponent(slug)}
                className="grid min-h-12 place-items-center rounded-xl border border-[#e4eee2] bg-white p-2 text-center text-sm font-semibold hover:bg-[#f2f8ef]">{name}</Link>
            </li>)}
          </ul>}
        </section>
      ))}
      {!!other.length && <section>
        <h2 className="mb-2 font-extrabold text-[#064619]"><Copy en="More Categories" hi="और श्रेणियाँ" /></h2>
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
          {other.map(({ slug, name }) => <li key={slug}>
            <Link href={'/bodhimart/products?category=' + encodeURIComponent(slug)}
              className="grid min-h-12 place-items-center rounded-xl border border-[#e4eee2] bg-white p-2 text-center text-sm font-semibold hover:bg-[#f2f8ef]">{name}</Link>
          </li>)}
        </ul>
      </section>}
    </main>
  );
}
