import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, CalendarDays, MapPin, ShieldCheck, Store, Zap } from 'lucide-react';
import { Copy } from './language';
import ShopProducts from './ShopProducts';
import BuyerSearch from './BuyerSearch';
import styles from './buyer-storefront.module.css';
export const metadata: Metadata = {
  title: "BodhiMart | Farm & Rural Marketplace",
  description:
    "Explore BodhiMart, the farm and rural marketplace for agricultural inputs, livestock supplies, groceries and everyday essentials.",
  alternates: { canonical: "/bodhimart" },
  openGraph: {
    type: "website",
    title: "BodhiMart | Farm & Rural Marketplace",
    description:
      "Explore BodhiMart, the farm and rural marketplace for agricultural inputs, livestock supplies, groceries and everyday essentials.",
    url: "/bodhimart",
  },
  twitter: {
    card: "summary_large_image",
    title: "BodhiMart | Farm & Rural Marketplace",
    description:
      "Explore BodhiMart, the farm and rural marketplace for agricultural inputs, livestock supplies, groceries and everyday essentials.",
  },
};


const catalogue = '/bodhimart/products';
const categoryHref = (slug: string) => catalogue + '?category=' + slug;
const departments = [
  { id: 'food', en: 'Food / Restaurants', hi: 'भोजन / रेस्तराँ', detail: '', detailHi: '', tile: 7 },
  { id: 'grocery', en: 'Quick Grocery', hi: 'त्वरित किराना', detail: 'Daily essentials', detailHi: 'रोज़मर्रा का सामान', tile: 1 },
  { id: 'farm', en: 'Farm Inputs', hi: 'कृषि सामग्री', detail: 'Seeds, Crop Care & Livestock', detailHi: 'बीज, फसल देखभाल और पशुपालन', tile: 3 },
] as const;

const homeCategories = [
  { en: 'Restaurants', hi: 'रेस्तराँ', slug: 'hotels-restaurants', tile: 0 },
  { en: 'Groceries', hi: 'किराना', slug: 'groceries', tile: 1 },
  { en: 'Fresh Produce', hi: 'ताज़े उत्पाद', slug: 'fresh-produce', tile: 2 },
  { en: 'Seeds & Crop Care', hi: 'बीज और फसल देखभाल', slug: 'seeds', tile: 3 },
  { en: 'Livestock & Poultry', hi: 'पशुपालन और मुर्गीपालन', slug: 'poultry', tile: 4 },
  { en: 'Dairy & Daily Needs', hi: 'डेयरी और दैनिक ज़रूरतें', slug: 'grocery-dairy', tile: 5 },
  { en: 'Home & Care', hi: 'घरेलू सामान', slug: 'household-personal-care', tile: 6 },
];

const foodCategories = [
  { en: 'Meals', hi: 'भोजन', slug: 'hotels-restaurants', tile: 7, detail: 'Biryani, thali, rice & more', detailHi: 'बिरयानी, थाली, चावल और अन्य' },
  { en: 'Snacks', hi: 'नाश्ता', slug: 'restaurant-snacks', tile: 8, detail: 'Samosa, chaat & more', detailHi: 'समोसा, चाट और अन्य' },
  { en: 'Beverages', hi: 'पेय', slug: 'restaurant-beverages', tile: 9, detail: 'Juices, tea & coffee', detailHi: 'जूस, चाय और कॉफ़ी' },
  { en: 'Sweets', hi: 'मिठाइयाँ', slug: 'restaurant-desserts', tile: 10, detail: 'Mithai, cakes & desserts', detailHi: 'मिठाई, केक और डेज़र्ट' },
  { en: 'Restaurant Offers', hi: 'रेस्तराँ ऑफ़र', slug: 'hotels-restaurants', href: '/bodhimart/products?category=hotels-restaurants&sort=SAVINGS', tile: 11, detail: 'Deals & combos', detailHi: 'ऑफ़र और कॉम्बो' },
];

const farmCategories = [
  { en: 'Seeds', hi: 'बीज', slug: 'seeds', tile: 0, detail: 'Hybrid, OP & vegetables', detailHi: 'हाइब्रिड, ओपी और सब्ज़ियाँ' },
  { en: 'Fertilizers', hi: 'उर्वरक', slug: 'fertilisers', tile: 1, detail: 'NPK, DAP, urea & organic', detailHi: 'एनपीके, डीएपी, यूरिया और जैविक' },
  { en: 'Pesticides', hi: 'कीटनाशक', slug: 'crop-protection', tile: 2, detail: 'Crop protection', detailHi: 'फसल सुरक्षा' },
  { en: 'Farming Tools', hi: 'खेती के औज़ार', slug: 'farm-tools', tile: 3, detail: 'Sprayers and hand tools', detailHi: 'स्प्रेयर और हाथ के औज़ार' },
  { en: 'Poultry Feed', hi: 'मुर्गियों का चारा', slug: 'poultry-feed', tile: 4, detail: 'Starter, grower & layer', detailHi: 'स्टार्टर, ग्रोवर और लेयर' },
  { en: 'Agricultural Supplies', hi: 'कृषि आपूर्तियाँ', slug: 'irrigation-equipment', tile: 5, detail: 'Irrigation and equipment', detailHi: 'सिंचाई और उपकरण' },
];

const screen = {
  home: { en: 'Quick Delivery', hi: 'त्वरित डिलीवरी', accent: 'From Nearby Sellers', accentHi: 'नज़दीकी विक्रेताओं से', sub: 'Check availability for your address', subHi: 'अपने पते के लिए उपलब्धता जाँचें', action: 'Order Now', actionHi: 'अभी ऑर्डर करें', search: 'Search for food, grocery, seeds, medicines…', searchHi: 'भोजन, किराना, बीज और दवाएँ खोजें…', categories: homeCategories, catalog: [], primary: '', banner: 'home' },
  food: { en: 'Delicious Food', hi: 'स्वादिष्ट भोजन', accent: 'Near You', accentHi: 'आपके नज़दीक', sub: 'From Local Restaurants', subHi: 'स्थानीय रेस्तराँ से', action: 'Order Now', actionHi: 'अभी ऑर्डर करें', search: 'Search for restaurants, dishes, cuisines…', searchHi: 'रेस्तराँ, व्यंजन और भोजन खोजें…', categories: foodCategories, catalog: ['hotels-restaurants'], primary: 'hotels-restaurants', banner: 'food' },
  grocery: { en: 'Quick Grocery', hi: 'त्वरित किराना', accent: 'Everyday Essentials', accentHi: 'रोज़मर्रा का सामान', sub: 'Browse groceries and fresh produce', subHi: 'किराना और ताज़े उत्पाद देखें', action: 'Shop Now', actionHi: 'अभी खरीदें', search: 'Search for groceries and daily essentials…', searchHi: 'किराना और रोज़मर्रा का सामान खोजें…', categories: homeCategories.slice(1).filter(({ tile }) => [1, 2, 5, 6].includes(tile)), catalog: ['groceries', 'fresh-produce', 'household-personal-care'], primary: 'groceries', banner: 'home' },
  farm: { en: 'Farm Inputs', hi: 'कृषि सामग्री', accent: 'for Higher Yield', accentHi: 'बेहतर उपज के लिए', sub: 'Seeds, fertilizer, crop care & equipment', subHi: 'बीज, उर्वरक, फसल सुरक्षा और उपकरण', action: 'Shop Now', actionHi: 'अभी खरीदें', search: 'Search farm inputs, seeds, fertilizers, tools…', searchHi: 'कृषि सामग्री, बीज, उर्वरक और औज़ार खोजें…', categories: farmCategories, catalog: ['agriculture', 'farm-inputs', 'seeds', 'fertilisers', 'crop-protection', 'equipment', 'feed'], primary: 'farm-inputs', banner: 'farm' },
};

function TileArt({ tile, farm = false }: { tile: number; farm?: boolean }) {
  return (
    <span aria-hidden="true" className={styles.tileArt} style={{
      backgroundImage: 'url(/branding/buyer/' + (farm ? 'farm' : 'store') + '-tiles.jpg)',
      backgroundPosition: (tile % 4) * (100 / 3) + '% ' + Math.floor(tile / 4) * (100 / 3) + '%',
    }} />
  );
}

const services = [
  { en: 'Quick Delivery', hi: 'त्वरित डिलीवरी', Icon: Zap },
  { en: 'Scheduled Delivery', hi: 'तय समय पर डिलीवरी', Icon: CalendarDays },
  { en: 'Local Sellers', hi: 'स्थानीय विक्रेता', Icon: Store },
  { en: 'Secure Payment', hi: 'सुरक्षित भुगतान', Icon: ShieldCheck },
];

export default async function BodhiMartPage({ searchParams }: {
  searchParams: Promise<{ department?: string | string[] }>;
}) {
  const { department } = await searchParams;
  const active = department === 'food' || department === 'farm' || department === 'grocery' ? department : 'home';
  const current = screen[active];
  const browse = current.primary ? categoryHref(current.primary) : catalogue + '?availability=in_stock';

  const categoryNavigation = (
    <nav aria-label="Shop by category" className={styles.categories} data-screen={active}>
    {current.categories.map((category) => (
      <Link key={category.en} href={'href' in category && typeof category.href === 'string' ? category.href : categoryHref(category.slug)} className={styles.category}>
        <TileArt tile={category.tile} farm={active === 'farm'} />
        <span>
          <strong><Copy en={category.en} hi={category.hi} /></strong>
          {'detail' in category && typeof category.detail === 'string' && typeof category.detailHi === 'string'
            && <small><Copy en={category.detail} hi={category.detailHi} /></small>}
        </span>
      </Link>
    ))}
  </nav>
  );

  return (
    <main className={styles.market}>
      <div className={styles.content}>
        <h1 className="sr-only">BodhiMart</h1>
        <nav aria-label="Marketplace departments" className={styles.departments}>
          {departments.map(({ id, en, hi, detail, detailHi, tile }) => (
            <Link key={id} href={'/bodhimart?department=' + id}
              aria-current={active === id ? 'page' : undefined} className={styles.department}>
              <TileArt tile={tile} />
              <span><strong><Copy en={en} hi={hi} /></strong>
                {detail && <small><Copy en={detail} hi={detailHi} /></small>}
              </span>
            </Link>
          ))}
        </nav>

        <BuyerSearch title={current.search} hindiTitle={current.searchHi} category={current.primary} />

        {(active === 'home' || active === 'grocery') && categoryNavigation}

        <section className={styles.hero}>
          <Image src={'/branding/buyer/' + current.banner + '-banner.jpg'} alt="" fill sizes="(max-width: 1140px) 100vw, 1120px" priority className={styles.heroImage} />
          <div className={styles.heroCopy}>
            <h2><Copy en={current.en} hi={current.hi} /><br />
              <em><Copy en={current.accent} hi={current.accentHi} /></em>
            </h2>
            <p><MapPin size={17} aria-hidden="true" /><Copy en={current.sub} hi={current.subHi} /></p>
            <Link href={browse}><Copy en={current.action} hi={current.actionHi} /><ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </section>

        {(active === 'food' || active === 'farm') && categoryNavigation}

        {active === 'home' && <ul className={styles.services}>
          {services.map(({ en, hi, Icon }) => (
            <li key={en}><Icon size={21} aria-hidden="true" /><strong><Copy en={en} hi={hi} /></strong></li>
          ))}
        </ul>}

        <ShopProducts key={active} department={active} categorySlugs={current.catalog} browseHref={browse} />

        <nav aria-label="BodhiMart services" className={styles.servicesLinks}>
          <Link href="/bodhimart/business-enquiry"><Copy en="Bulk sourcing enquiries" hi="थोक खरीद पूछताछ" /></Link>
          <Link href="/bodhimart/seller/register"><Copy en="Sell on BodhiMart" hi="BodhiMart पर बेचें" /></Link>
          <Link href="/bodhimart/delivery/register"><Copy en="Register as a delivery partner" hi="डिलीवरी पार्टनर पंजीकरण" /></Link>
        </nav>
      </div>
    </main>
  );
}
