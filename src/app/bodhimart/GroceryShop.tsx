'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, MapPin, Minus, Plus, Search, ShoppingBasket } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createClient } from '../../lib/supabase/client';
import { buyerCartChanged } from './cart-events';
import { checkGroceryCoverage } from './grocery-coverage';
import { Copy, useBodhiMartLanguage } from './language';
import ProductPhoto from './ProductPhoto';
import styles from './grocery-shop.module.css';

export type GroceryCategory = { en: string; hi: string; slug: string; tile: number; aliases?: readonly string[] };
export type GroceryProduct = {
  id: string;
  code: string;
  name: string;
  brand: string | null;
  unit: string | null;
  photo: string | null;
  price: number;
  mrp: number;
  available: boolean;
  delivery: boolean;
  categories: string[];
};
type CartLine = { product_id: string; quantity: number; price_snapshot: number };
type CartChange = { result: 'updated' | 'limit' | 'unavailable'; quantity: number | null; unit_price: number | null };
type CartIssue = 'limit' | 'unavailable' | 'error';

const groceryPath = '/bodhimart/departments/grocery';
const buyerLogin = '/login?account=buyer&redirect=' + encodeURIComponent(groceryPath);
const productLimit = 24;
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const cartMessages = {
  limit: ['No more units are available for this cart.', 'इस कार्ट के लिए और मात्रा उपलब्ध नहीं है।'],
  unavailable: ['This item is currently unavailable.', 'यह सामान अभी उपलब्ध नहीं है।'],
  error: ['The cart could not be updated. Please try again.', 'कार्ट अपडेट नहीं हुआ। फिर कोशिश करें।'],
} as const;
const coverageMessages = {
  covered: ['This PIN code is in the delivery area. Checkout confirms times and charges for your basket.', 'इस पिन कोड पर डिलीवरी उपलब्ध है। समय और शुल्क चेकआउट पर तय होंगे।'],
  unlisted: ['Delivery is not listed for this PIN code. Check pickup and other options at checkout.', 'इस पिन कोड के लिए डिलीवरी सूचीबद्ध नहीं है। चेकआउट पर पिकअप और अन्य विकल्प देखें।'],
  invalid: ['Enter a valid six-digit PIN code.', 'मान्य छह अंकों का पिन कोड डालें।'],
  unavailable: ['Coverage could not be confirmed online. Contact BodhiMart for your address.', 'ऑनलाइन डिलीवरी की पुष्टि नहीं हुई। अपने पते के लिए BodhiMart से संपर्क करें।'],
} as const;

function GroceryCoverage() {
  const [pin, setPin] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<keyof typeof coverageMessages | null>(null);
  const language = useBodhiMartLanguage();

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecking(true);
    try {
      setResult(await checkGroceryCoverage(pin));
    } catch {
      setResult('unavailable');
    } finally {
      setChecking(false);
    }
  }

  return <div className={styles.coverage}>
    <form className="flex flex-wrap items-center gap-2" onSubmit={check}>
      <MapPin size={17} aria-hidden="true" />
      <label className="text-sm font-bold" htmlFor="grocery-pin"><Copy en="Delivery PIN code" hi="डिलीवरी पिन कोड" /></label>
      <input id="grocery-pin" inputMode="numeric" autoComplete="postal-code" required pattern="[1-9][0-9]{5}" maxLength={6}
        placeholder={language === 'hi' ? 'छह अंक' : '6 digits'} value={pin} disabled={checking}
        onChange={(event) => { setPin(event.target.value.replace(/\D/g, '')); setResult(null); }} />
      <button className={styles.secondary} type="submit" disabled={checking}>
        {checking ? <Copy en="Checking…" hi="जाँच रहे हैं…" /> : <Copy en="Check delivery" hi="डिलीवरी जाँचें" />}
      </button>
    </form>
    {result && <p className="mt-2 text-sm" role="status"><Copy en={coverageMessages[result][0]} hi={coverageMessages[result][1]} /></p>}
  </div>;
}

export default function GroceryShop({ groups, products }: {
  groups: readonly GroceryCategory[]; products: GroceryProduct[] | null;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const language = useBodhiMartLanguage();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [onlyStock, setOnlyStock] = useState(false);
  const [visibleCount, setVisibleCount] = useState(productLimit);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [issue, setIssue] = useState<{ id: string; reason: CartIssue } | null>(null);
  const read = useRef<AbortController | null>(null);
  const updating = useRef(false);
  const bill = cart.reduce((total, line) => total + line.quantity * line.price_snapshot, 0);
  const quantityById = new Map(cart.map((line) => [line.product_id, line.quantity]));
  const needle = search.trim().toLocaleLowerCase();
  const filtered = (products ?? []).filter((product) => (!category || product.categories.includes(category))
    && (!onlyStock || product.available)
    && (!needle || [product.name, product.brand, product.unit, ...groups.filter(({ slug }) => product.categories.includes(slug))
      .flatMap(({ en, hi }) => [en, hi])].some((value) => value?.toLocaleLowerCase().includes(needle))));

  const refresh = useCallback(async () => {
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    const { data: { user } } = await supabase.auth.getUser();
    if (controller.signal.aborted) return;
    const customer = Boolean(user && !user.is_anonymous);
    setSignedIn(customer);
    if (!customer || !user) {
      setCart([]);
      return;
    }
    const { data, error } = await supabase.from('marketplace_carts').select('marketplace_cart_items(product_id,quantity,price_snapshot)')
      .eq('user_id', user.id).abortSignal(controller.signal).maybeSingle();
    if (!controller.signal.aborted && !error) setCart(data?.marketplace_cart_items ?? []);
  }, [supabase]);

  useEffect(() => {
    const sync = () => { void refresh().catch(() => { /* Keep the last known basket. */ }); };
    sync();
    window.addEventListener(buyerCartChanged, sync);
    window.addEventListener('focus', sync);
    return () => {
      read.current?.abort();
      window.removeEventListener(buyerCartChanged, sync);
      window.removeEventListener('focus', sync);
    };
  }, [refresh]);

  async function change(product: GroceryProduct, direction: -1 | 1) {
    if (updating.current) return;
    if (signedIn === false) {
      router.push(buyerLogin);
      return;
    }
    updating.current = true;
    setPending(product.id);
    setIssue(null);
    try {
      const { data, error } = await supabase.rpc('bodhimart_change_cart_quantity', { p_product: product.id, p_direction: direction })
        .single<CartChange>();
      if (error?.code === '42501') {
        router.push(buyerLogin);
        return;
      }
      if (error || !data) throw error ?? new Error('Missing cart result');
      if (data.result !== 'updated') {
        setIssue({ id: product.id, reason: data.result });
        return;
      }
      read.current?.abort();
      setCart((previous) => {
        const rest = previous.filter((line) => line.product_id !== product.id);
        return data.quantity && data.unit_price !== null
          ? [...rest, { product_id: product.id, quantity: data.quantity, price_snapshot: data.unit_price }]
          : rest;
      });
      window.dispatchEvent(new Event(buyerCartChanged));
    } catch {
      setIssue({ id: product.id, reason: 'error' });
      void refresh().catch(() => {});
    } finally {
      updating.current = false;
      setPending(null);
    }
  }

  return <section id="groceries" className={styles.shop}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-extrabold text-green-950 sm:text-2xl"><Copy en="Shop groceries" hi="किराना खरीदें" /></h2>
      {!cart.length && <Link href="/bodhimart/cart" className={styles.secondary}><ShoppingBasket size={16} aria-hidden="true" />
        <Copy en="View cart" hi="कार्ट देखें" />
      </Link>}
    </div>
    <GroceryCoverage />
    <div className={styles.filters}>
      <label className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label={language === 'hi' ? 'किराना खोजें' : 'Search groceries'} value={search}
          placeholder={language === 'hi' ? 'किराना या ब्रांड खोजें' : 'Search groceries or brands'}
          onChange={(event) => { setSearch(event.target.value); setVisibleCount(productLimit); }} />
      </label>
      <label className={styles.stock}>
        <input type="checkbox" checked={onlyStock} onChange={(event) => { setOnlyStock(event.target.checked); setVisibleCount(productLimit); }} />
        <Copy en="In stock" hi="स्टॉक में" />
      </label>
    </div>
    <div className={styles.categories} role="group" aria-label={language === 'hi' ? 'किराना श्रेणियाँ' : 'Grocery categories'}>
      {[{ slug: '', en: 'All groceries', hi: 'सभी किराना', tile: 0 }, ...groups].map(({ slug, en, hi, tile }) =>
        <button type="button" key={slug} aria-pressed={category === slug} onClick={() => { setCategory(slug); setVisibleCount(productLimit); }}>
          <span aria-hidden="true" className={styles.categoryArt} style={{
            backgroundImage: 'url(/branding/buyer/grocery-category-tiles.webp)',
            backgroundPosition: (tile % 4) * (100 / 3) + '% ' + Math.floor(tile / 4) * (100 / 3) + '%',
          }} />
          <span><Copy en={en} hi={hi} /></span>
        </button>)}
    </div>
    {cart.length > 0 && <div className={styles.receiptWrap}><Link href="/bodhimart/cart" className={styles.receipt}>
      <ShoppingBasket size={20} aria-hidden="true" />
      <span aria-live="polite" className="flex-1"><strong>{cart.length} <Copy en={cart.length === 1 ? 'item' : 'items'} hi="उत्पाद" /></strong><br />
        <span className="text-xs"><Copy en="Items subtotal" hi="उत्पादों का कुल" /> {money.format(bill)}</span>
      </span>
      <span className="flex items-center gap-1 font-bold"><Copy en="View cart" hi="कार्ट देखें" /><ChevronRight size={17} aria-hidden="true" /></span>
    </Link></div>}
    {!filtered.length ? <p role="status" className="rounded-xl bg-green-50 p-4 text-sm">
      {products === null ? <Copy en="The grocery catalogue could not load. Try again shortly." hi="किराना सूची लोड नहीं हुई। थोड़ी देर में फिर कोशिश करें।" />
        : !products.length ? <Copy en="No groceries are listed yet." hi="अभी कोई किराना उत्पाद सूचीबद्ध नहीं है।" />
        : <Copy en="No groceries match these filters." hi="इन फ़िल्टर से कोई किराना उत्पाद नहीं मिला।" />}{' '}
      <Link href="/bodhimart/products" className="font-bold text-green-800 underline"><Copy en="Browse the marketplace" hi="मार्केटप्लेस देखें" /></Link>
    </p> : <ul className={styles.products}>
      {filtered.slice(0, visibleCount).map((product) => {
        const quantity = quantityById.get(product.id) ?? 0;
        const href = '/bodhimart/products/' + encodeURIComponent(product.code) + '?from=' + encodeURIComponent(groceryPath);
        const issueText = issue?.id === product.id ? cartMessages[issue.reason] : null;
        const disabled = pending !== null;
        return <li key={product.id} className={styles.product}>
          <Link href={href} tabIndex={-1} aria-hidden="true" prefetch={false} className={styles.photo}>
            <ShoppingBasket size={23} aria-hidden="true" />
            {product.photo && <ProductPhoto src={product.photo} alt="" fill sizes="126px" loading="lazy"
              className="object-contain p-2" onError={(event) => { event.currentTarget.hidden = true; }} />}
          </Link>
          <Link href={href} className={styles.name} prefetch={false}>{product.name}</Link>
          {product.unit && <p className="text-xs text-slate-600">{product.unit}</p>}
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm"><strong>{money.format(product.price)}</strong>
            {product.mrp > product.price && <del className="text-xs text-slate-600">{money.format(product.mrp)}</del>}
          </p>
          <div className={styles.buy}>
            {quantity > 0 ? <div className={styles.quantity}>
              <button type="button" disabled={disabled} onClick={() => change(product, -1)}
                aria-label={language === 'hi' ? product.name + ' की मात्रा घटाएँ' : 'Decrease ' + product.name}><Minus size={16} aria-hidden="true" /></button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" disabled={disabled || !product.available} onClick={() => change(product, 1)}
                aria-label={language === 'hi' ? product.name + ' की मात्रा बढ़ाएँ' : 'Increase ' + product.name}><Plus size={16} aria-hidden="true" /></button>
            </div> : product.available ? <button className={styles.secondary} type="button" disabled={disabled || signedIn === null}
              aria-label={language === 'hi' ? product.name + ' कार्ट में जोड़ें' : 'Add ' + product.name + ' to cart'} onClick={() => change(product, 1)}>
              {pending === product.id ? <Copy en="Adding…" hi="जोड़ रहे हैं…" /> : <><Plus size={15} aria-hidden="true" /><Copy en="Add" hi="जोड़ें" /></>}
            </button> : <span className="text-xs font-bold text-red-800"><Copy en="Out of stock" hi="स्टॉक में नहीं" /></span>}
            {product.available && !product.delivery && <span className="text-xs text-slate-600"><Copy en="Pickup only" hi="केवल पिकअप" /></span>}
            {issueText && <p role="alert" className="text-xs text-red-800"><Copy en={issueText[0]} hi={issueText[1]} /></p>}
          </div>
        </li>;
      })}
    </ul>}
    {filtered.length > visibleCount && <button className={styles.secondary} type="button" onClick={() => setVisibleCount((value) => value + productLimit)}>
      <Copy en="Show more groceries" hi="और किराना उत्पाद देखें" />
    </button>}
  </section>;
}
