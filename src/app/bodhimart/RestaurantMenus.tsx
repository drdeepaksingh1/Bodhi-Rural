'use client';

import { useState } from 'react';
import { ChevronDown, Search, ShoppingBasket, Store, Utensils } from 'lucide-react';
import Link from 'next/link';
import ProductPhoto from './ProductPhoto';
import ShopProductButton from './ShopProductButton';
import { Copy, useBodhiMartLanguage } from './language';

export type RestaurantDish = {
  listing_id: string;
  product_code: string;
  restaurant_id: string;
  restaurant_name: string;
  name: string;
  description: string | null;
  image_url: string | null;
  category_slug: string;
  price: number;
  mrp: number | null;
  available: boolean;
  delivery_available: boolean;
};

const filters = [
  ['all', 'All dishes', 'सभी व्यंजन'],
  ['vegetarian-meals', 'Vegetarian meals', 'शाकाहारी भोजन'],
  ['non-vegetarian-meals', 'Non-vegetarian meals', 'मांसाहारी भोजन'],
  ['restaurant-snacks', 'Snacks', 'नाश्ता'],
  ['restaurant-beverages', 'Drinks', 'पेय'],
  ['restaurant-desserts', 'Desserts', 'मिठाइयाँ'],
  ['offers', 'Offers', 'ऑफ़र'],
] as const;
const restaurantPath = '/bodhimart/departments/food';
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export default function RestaurantMenus({ dishes }: { dishes: RestaurantDish[] | null }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);
  const language = useBodhiMartLanguage();
  const query = search.trim().toLocaleLowerCase();
  const restaurants = new Map<string, RestaurantDish[]>();
  for (const dish of dishes ?? []) {
    if (availableOnly && !dish.available) continue;
    if (filter === 'offers' && !(dish.available && Number(dish.mrp) > dish.price)) continue;
    if (filter !== 'all' && filter !== 'offers' && dish.category_slug !== filter) continue;
    const category = filters.find(([key]) => key === dish.category_slug);
    if (query && ![dish.restaurant_name, dish.name, dish.description, category?.[1], category?.[2]]
      .some((value) => value?.toLocaleLowerCase().includes(query))) continue;
    const menu = restaurants.get(dish.restaurant_id) ?? [];
    menu.push(dish);
    restaurants.set(dish.restaurant_id, menu);
  }
  const menus = Array.from(restaurants.entries()).sort(([, first], [, second]) =>
    Number(second.some((dish) => dish.available)) - Number(first.some((dish) => dish.available)) ||
    first[0].restaurant_name.localeCompare(second[0].restaurant_name));

  return <section id="restaurants" className="scroll-mt-32 rounded-2xl border border-green-100 bg-white p-4 sm:p-6">
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-extrabold text-green-950 sm:text-2xl"><Copy en="Explore restaurant menus" hi="रेस्तराँ के मेनू देखें" /></h2>
        <p className="mt-1 text-sm text-slate-600"><Copy en="Delivery availability and time are confirmed for your address at checkout." hi="डिलीवरी की उपलब्धता और समय आपके पते के लिए चेकआउट पर तय होंगे।" /></p>
      </div>
      <div className="flex flex-wrap gap-2 text-sm font-bold text-green-800">
        <Link href="/bodhimart/cart" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-green-200 px-3"><ShoppingBasket size={16} aria-hidden="true" /><Copy en="View cart" hi="कार्ट देखें" /></Link>
        <Link href="/bodhimart/orders" className="inline-flex min-h-10 items-center rounded-full border border-green-200 px-3"><Copy en="My orders" hi="मेरे ऑर्डर" /></Link>
      </div>
    </header>
    {dishes === null ? <p role="status" className="rounded-xl bg-green-50 p-4 text-sm">
      <Copy en="Restaurant menus are temporarily unavailable." hi="रेस्तराँ के मेनू अभी उपलब्ध नहीं हैं।" />{' '}
      <Link className="font-bold text-green-800 underline" href="/bodhimart/products?category=hotels-restaurants"><Copy en="Browse food listings" hi="भोजन की सूची देखें" /></Link>
    </p> : <>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-44 flex-1 items-center gap-2 rounded-xl border border-green-200 px-3">
          <Search size={18} className="shrink-0 text-green-800" aria-hidden="true" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
            aria-label={language === 'hi' ? 'रेस्तराँ या व्यंजन खोजें' : 'Search restaurant or dish'}
            placeholder={language === 'hi' ? 'रेस्तराँ या व्यंजन खोजें' : 'Search restaurant or dish'}
            className="!m-0 min-h-11 min-w-0 flex-1 !border-0 !bg-transparent !px-0" />
        </label>
        <label className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} />
          <Copy en="In stock" hi="स्टॉक में" />
        </label>
      </div>
      <div role="group" aria-label={language === 'hi' ? 'व्यंजन फ़िल्टर' : 'Dish filters'} className="my-3 flex flex-wrap gap-2">
        {filters.map(([key, en, hi]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
          className="min-h-10 rounded-full bg-green-50 px-3 text-sm font-semibold text-green-900 aria-pressed:bg-green-800 aria-pressed:text-white">
          <Copy en={en} hi={hi} />
        </button>)}
      </div>
      {!menus.length && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm">
        <Copy en="No dishes match these filters." hi="इन फ़िल्टर से कोई व्यंजन नहीं मिला।" />
      </p>}
      <div className="grid gap-3">
        {menus.map(([id, menu]) => {
          const first = menu[0];
          const inStock = menu.filter((dish) => dish.available);
          const startingAt = inStock.length ? Math.min(...inStock.map((dish) => dish.price)) : null;
          const visibleDishes = [...menu].sort((left, right) => Number(right.available) - Number(left.available) || left.name.localeCompare(right.name));
          return <details key={id} open={menus.length === 1 ? true : undefined} className="group overflow-hidden rounded-2xl border border-green-100">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 bg-green-50 p-3 focus-visible:outline focus-visible:outline-green-800">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-green-800"><Store size={20} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <strong className="block break-words text-green-950">{first.restaurant_name}</strong>
                <span className="text-xs text-slate-700">
                  {menu.length} <Copy en={menu.length === 1 ? 'dish' : 'dishes'} hi="व्यंजन" />{' · '}
                  {startingAt === null ? <Copy en="Currently unavailable" hi="अभी उपलब्ध नहीं" /> : <><Copy en="From" hi="शुरू" /> {money.format(startingAt)}</>}
                </span>
              </span>
              <span className="shrink-0 text-xs font-bold text-green-800"><Copy en="Menu" hi="मेनू" /></span>
              <ChevronDown size={17} className="shrink-0 text-green-800 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="grid gap-x-5 divide-y divide-green-100 p-3 md:grid-cols-2 md:divide-y-0">
              {visibleDishes.map((dish) => {
                const product = { name: dish.name, product_id: dish.product_code };
                const href = '/bodhimart/products/' + encodeURIComponent(product.product_id) + '?from=' + encodeURIComponent(restaurantPath);
                return <li key={dish.listing_id} className="flex min-w-0 items-start gap-3 py-3 md:border-b md:border-green-100">
                  <Link href={href} prefetch={false} tabIndex={-1} aria-hidden="true" className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-green-50 text-green-800">
                    <Utensils size={20} aria-hidden="true" />
                    {dish.image_url?.startsWith('https://') && <ProductPhoto src={dish.image_url} alt="" fill sizes="64px" className="object-cover" onError={(event) => { event.currentTarget.hidden = true; }} />}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link className="break-words font-bold text-green-950 hover:underline" href={href} prefetch={false}>{dish.name}</Link>
                    {dish.description && <p className="mt-1 line-clamp-2 break-words text-xs text-slate-600">{dish.description}</p>}
                    <div className="mt-1 flex flex-wrap gap-x-2 text-sm"><strong>{money.format(dish.price)}</strong>
                      {dish.mrp != null && dish.mrp > dish.price && <del className="text-slate-600">{money.format(dish.mrp)}</del>}
                      {!dish.available ? <span className="text-red-800"><Copy en="Out of stock" hi="स्टॉक में नहीं" /></span>
                        : !dish.delivery_available && <span className="text-slate-700"><Copy en="Pickup only" hi="केवल पिकअप" /></span>}
                    </div>
                  </div>
                  {dish.available && <ShopProductButton action="addToCart" href={href} product={product} />}
                </li>;
              })}
            </ul>
          </details>;
        })}
      </div>
    </>}
  </section>;
}
