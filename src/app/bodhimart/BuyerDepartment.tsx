import Link from 'next/link';
import { ChevronRight, MapPin, Search } from 'lucide-react';
import { Copy } from './language';

const departments = [
  { slug: 'hotels-restaurants', en: 'Food / Restaurants', hi: 'खाना / रेस्तराँ', icon: '🍛' },
  { slug: 'groceries', en: 'Quick Grocery', hi: 'किराना', icon: '🛒' },
  { slug: 'seeds', en: 'Farm Inputs', hi: 'खेती का सामान', icon: '🌱' },
] as const;

const homeCategories = [
  ...departments.slice(0, 2),
  { slug: 'fresh-produce', en: 'Fresh Produce', hi: 'ताज़े फल और सब्ज़ियाँ', icon: '🍅' },
  departments[2],
  { slug: 'poultry', en: 'Livestock & Poultry', hi: 'पशुपालन और मुर्गीपालन', icon: '🐔' },
  { slug: 'dairy', en: 'Dairy & Daily Needs', hi: 'डेयरी और रोज़मर्रा', icon: '🥛' },
  { slug: 'household-personal-care', en: 'Home & Care', hi: 'घर और देखभाल', icon: '🧴' },
];

const restaurantCategories = [
  { slug: 'vegetarian-meals', en: 'Veg Meals', hi: 'शाकाहारी भोजन', icon: '🍱' },
  { slug: 'non-vegetarian-meals', en: 'Non-Veg Meals', hi: 'मांसाहारी भोजन', icon: '🍗' },
  { slug: 'restaurant-snacks', en: 'Snacks', hi: 'नाश्ता', icon: '🥟' },
  { slug: 'restaurant-beverages', en: 'Beverages', hi: 'पेय', icon: '🥤' },
  { slug: 'restaurant-desserts', en: 'Sweets', hi: 'मिठाइयाँ', icon: '🍰' },
];

const farmCategories = [
  departments[2],
  { slug: 'feed', en: 'Poultry Feed', hi: 'मुर्गियों का चारा', icon: '🌾' },
  { slug: 'poultry', en: 'Livestock Supplies', hi: 'पशुपालन का सामान', icon: '🐔' },
];

export function BuyerDepartment({ department }: { department?: string }) {
  const restaurant = department === 'hotels-restaurants';
  const farm = department === 'seeds';
  const grocery = department === 'groceries';
  const slug = department || '';
  const tiles = restaurant ? restaurantCategories : farm ? farmCategories : homeCategories;
  const destination = slug ? '/bodhimart/products?category=' + slug : '/bodhimart/products?availability=in_stock';
  return (
    <div className="bg-white text-[#06431e]">
      <header className="bg-gradient-to-r from-[#09501e] to-[#023416] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/bodhimart" className="inline-flex items-center gap-2 text-white">
            <span className="text-4xl font-black italic text-[#ffdf00]" aria-hidden="true">B</span>
            <span><span className="block text-2xl font-black italic leading-tight">BodhiMart</span><span className="block text-xs"><Copy en="Rural Commerce Platform for India" hi="भारत का ग्रामीण वाणिज्य मंच" /></span></span>
          </Link>
          <Link href="/bodhimart/delivery-coverage" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-3 text-xs font-bold text-[#06431e] sm:text-sm">
            <MapPin size={19} aria-hidden="true" /><Copy en="Check delivery location" hi="डिलीवरी स्थान जाँचें" />
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl space-y-4 px-3 py-4 sm:px-6">
        <nav aria-label="Shopping departments" className="grid grid-cols-3 gap-2">
          {departments.map(({ slug, en, hi, icon }) => (
            <a key={slug} href={'/bodhimart/products?category=' + slug} aria-current={department === slug ? 'page' : undefined}
              className={'flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-center text-xs font-extrabold sm:min-h-24 sm:flex-row sm:gap-4 sm:text-lg ' + (department === slug ? 'bg-gradient-to-br from-[#078332] to-[#003614] text-white' : 'bg-[#edf7e8] text-[#093c20]')}>
              <span className="text-2xl sm:text-4xl" aria-hidden="true">{icon}</span><Copy en={en} hi={hi} />
            </a>
          ))}
        </nav>
        <form action="/bodhimart/products" className="flex min-h-12 items-center gap-2 rounded-full border border-[#d4e2d3] bg-white px-3 shadow-sm sm:px-4">
          {slug && <input type="hidden" name="category" value={slug} />}
          <button type="submit" aria-label="Search products" className="flex min-h-11 shrink-0 items-center text-[#06431e]"><Search size={23} /></button>
          <label htmlFor="buyer-department-search" className="sr-only"><Copy en="Search products" hi="उत्पाद खोजें" /></label>
          <input id="buyer-department-search" name="search" type="search" maxLength={100} placeholder={restaurant ? 'Search dishes and cuisines…' : farm ? 'Search seeds and farm inputs…' : 'Search food, grocery, seeds…'} className="my-0! min-w-0 flex-1 border-0! bg-transparent px-1! text-sm sm:text-base" />
        </form>
        {!slug && <CategoryTiles items={tiles} />}
        <section className="relative overflow-hidden rounded-3xl bg-[#06431e] bg-cover bg-center text-white" style={{ backgroundImage: 'linear-gradient(90deg, rgba(0,40,15,.98), rgba(0,45,17,.80) 48%, rgba(0,51,17,.20)), url(/branding/bodhi-rural-hero-v2.webp)' }}>
          <div className="relative max-w-lg p-5 sm:p-10">
            <h1 className="text-2xl font-black leading-tight italic sm:text-5xl">{restaurant ? <Copy en="Delicious Food" hi="स्वादिष्ट खाना" /> : farm ? <Copy en="Farm Inputs" hi="खेती का सामान" /> : grocery ? <Copy en="Daily Essentials" hi="रोज़मर्रा का सामान" /> : <Copy en="Shop local" hi="स्थानीय खरीदारी" />}<br />
              <span className="text-[#ffdf00]">{restaurant ? <Copy en="Near You" hi="आपके आस-पास" /> : farm ? <Copy en="for Your Farm" hi="आपकी खेती के लिए" /> : <Copy en="with BodhiMart" hi="BodhiMart के साथ" />}</span>
            </h1>
            <a href={slug ? '#buyer-listings' : destination} className="mt-4 inline-flex min-h-11 items-center gap-1 rounded-full bg-[#ffdf00] px-4 text-sm font-black text-[#172712] sm:mt-6 sm:text-base"><Copy en="Shop now" hi="अभी खरीदें" /><ChevronRight size={18} aria-hidden="true" /></a>
          </div>
        </section>
        {slug && <CategoryTiles items={tiles} />}
      </div>
    </div>
  );
}

function CategoryTiles({ items }: { items: readonly { slug: string; en: string; hi: string; icon: string }[] }) {
  const colors = ['bg-[#e6f5dc]', 'bg-[#fff3d8]', 'bg-[#e1f3fc]', 'bg-[#fde8ec]', 'bg-[#efe6fa]'];
  return (
    <nav aria-label="Browse categories" className="flex gap-2 overflow-x-auto pb-2 sm:gap-3">
      {items.map(({ slug, en, hi, icon }, index) => (
        <a key={slug} href={'/bodhimart/products?category=' + slug} className={'flex min-h-20 min-w-[6rem] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-center text-xs font-bold sm:min-h-28 sm:text-sm ' + colors[index % colors.length]}>
          <span className="text-2xl sm:text-4xl" aria-hidden="true">{icon}</span><Copy en={en} hi={hi} />
        </a>
      ))}
    </nav>
  );
}
