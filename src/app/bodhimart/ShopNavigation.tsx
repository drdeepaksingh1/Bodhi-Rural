'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bell, Building2, ChevronDown, CircleHelp, Grid2X2, Heart, House, List, LogIn, MapPin, Package, Search, ShoppingCart, Sprout, UserRound } from 'lucide-react';
import { BuyerLanguageSwitch, Copy, useBodhiMartLanguage } from './language';
import { isBuyerStorefront, usesBuyerLayout } from './buyer-layout-routes';
import { createClient } from '../../lib/supabase/client';
import { buyerCartChanged } from './cart-events';

const items = [
  { href: '/bodhimart', en: 'Home', hi: 'होम', Icon: House },
  { href: '/bodhimart/categories', en: 'Categories', hi: 'श्रेणियाँ', Icon: Grid2X2 },
  { href: '/bodhimart/cart', en: 'Cart', hi: 'कार्ट', Icon: ShoppingCart },
  { href: '/bodhimart/orders', en: 'Orders', hi: 'ऑर्डर', Icon: Package },
  { href: '/bodhimart/account', en: 'Account', hi: 'खाता', Icon: UserRound },
];

const menuItems = [
  { href: '/bodhimart', en: 'Home', hi: 'होम', Icon: House },
  { href: '/bodhimart/login', en: 'Sign in', hi: 'लॉग इन', Icon: LogIn },
  { href: '/bodhimart/wishlist', en: 'Favourites', hi: 'पसंदीदा', Icon: Heart },
  { href: '/bodhimart/business-enquiry', en: 'BodhiMart Business', hi: 'BodhiMart बिज़नेस', Icon: Building2 },
  { href: '/bodhimart/help', en: 'Help', hi: 'सहायता', Icon: CircleHelp },
  { href: '/', en: 'Bodhi Rural', hi: 'बोधी रूरल', Icon: Sprout },
];

function SearchForm() {
  const language = useBodhiMartLanguage();
  const router = useRouter();
  return (
    <form action="/bodhimart/products" role="search" className="flex h-9 min-w-0 items-center rounded-lg bg-white px-2 text-[#173b2b]"
      onSubmit={(event) => {
        event.preventDefault();
        const query = String(new FormData(event.currentTarget).get('search') ?? '').trim();
        if (query) router.push('/bodhimart/products?' + new URLSearchParams({ search: query }).toString());
      }}>
      <input type="search" name="search" required maxLength={100}
        autoComplete="off"
        aria-label={language === 'hi' ? 'उत्पाद खोजें' : 'Search BodhiMart products'}
        placeholder={language === 'hi' ? 'उत्पाद, ब्रांड या श्रेणी' : 'Search products, brands and categories'}
        className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
        style={{ margin: 0, padding: '4px 6px' }} />
      <button type="submit" className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-green-50"
        aria-label={language === 'hi' ? 'खोजें' : 'Search'}>
        <Search size={16} aria-hidden="true" />
      </button>
    </form>
  );
}

function BuyerHeader({ showSearch }: { showSearch: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[linear-gradient(110deg,#064a23,#053719)] text-white shadow-sm print:static">
      <div className="mx-auto flex min-h-14 max-w-[1140px] items-center gap-1 px-2 py-1 sm:gap-3 sm:px-6">
        <details ref={menu} className="relative shrink-0">
          <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-white/10 focus-visible:outline focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
            <List size={18} aria-hidden="true" /><span className="sr-only"><Copy en="BodhiMart menu" hi="बोधीमार्ट मेनू" /></span>
          </summary>
          <nav aria-label="BodhiMart menu" className="absolute left-0 top-full mt-1.5 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-green-100 bg-white p-1.5 text-sm font-semibold text-[#064619] shadow-xl">
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {menuItems.map(({ href, en, hi, Icon }) => (
                <li key={href}>
                  <Link href={href} onClick={() => { if (menu.current) menu.current.open = false; }}
                    className="flex min-h-10 items-center gap-2 rounded-md px-2.5 hover:bg-green-50 focus-visible:bg-green-50">
                    <Icon size={16} className="shrink-0" aria-hidden="true" />
                    <span><Copy en={en} hi={hi} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </details>
        <Link href="/bodhimart" className="mr-auto flex min-w-0 items-center gap-1.5 text-white no-underline sm:gap-2">
          <Image src="/branding/bodhi-mart-mark.jpg" alt="" width={36} height={36}
            sizes="(max-width: 639px) 27px, 34px" className="size-[27px] shrink-0 rounded bg-white object-contain sm:size-[34px]" />
          <span className="min-w-0">
            <strong className="block truncate text-[clamp(1rem,4.2vw,1.65rem)] font-black italic leading-none tracking-tight">BodhiMart</strong>
            <small className="mt-0.5 block truncate text-[clamp(.53rem,1.95vw,.76rem)] font-semibold leading-tight text-white/95">
              <Copy en="Rural Commerce Platform for India" hi="भारत का ग्रामीण व्यापार मंच" />
            </small>
          </span>
        </Link>
        {showSearch && <div className="hidden w-full max-w-[510px] flex-1 px-1 lg:block"><SearchForm /></div>}
        {showSearch && (
          <details className="shrink-0 lg:hidden">
            <summary className="flex size-8 cursor-pointer list-none items-center justify-center rounded-md hover:bg-white/10 focus-visible:outline focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
              <Search size={17} aria-hidden="true" /><span className="sr-only"><Copy en="Open product search" hi="उत्पाद खोज खोलें" /></span>
            </summary>
            <div className="absolute inset-x-2 top-full mt-1 rounded-lg border border-green-100 bg-white p-1 shadow-lg"><SearchForm /></div>
          </details>
        )}
        <Link href="/bodhimart/orders" className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-white/10 sm:size-9">
          <Bell size={17} aria-hidden="true" /><span className="sr-only"><Copy en="Order updates" hi="ऑर्डर अपडेट" /></span>
        </Link>
        <Link href="/bodhimart/delivery-coverage" className="inline-flex min-h-8 shrink-0 items-center justify-center gap-1 rounded-full bg-white px-2 text-[#064619] no-underline">
          <MapPin size={15} aria-hidden="true" />
          <span className="leading-tight"><small className="block text-[.55rem] font-medium sm:text-[.6rem]"><Copy en="Deliver to" hi="डिलीवरी का पता" /></small>
            <strong className="block text-[.62rem] sm:text-xs"><Copy en="Check delivery" hi="डिलीवरी जाँचें" /></strong>
          </span>
          <ChevronDown size={12} className="hidden sm:block" aria-hidden="true" />
        </Link>
        <div className="hidden sm:block"><BuyerLanguageSwitch compact /></div>
      </div>
      <div className="flex justify-end px-2 pb-1.5 sm:hidden"><BuyerLanguageSwitch compact /></div>
    </header>
  );
}

function CartBadge() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    let currentRequest: AbortController | undefined;

    const refresh = async () => {
      currentRequest?.abort();
      const request = new AbortController();
      currentRequest = request;
      const { data: { user } } = await supabase.auth.getUser();
      if (request.signal.aborted) return;
      if (!user) {
        setCount(0);
        return;
      }
      const { data, error } = await supabase.from('marketplace_carts')
        .select('marketplace_cart_items(quantity)').eq('user_id', user.id)
        .abortSignal(request.signal).maybeSingle();
      if (!request.signal.aborted && !error) {
        setCount(data?.marketplace_cart_items.reduce((sum, item) => sum + Number(item.quantity || 0), 0) ?? 0);
      }
    };
    void refresh();
    window.addEventListener(buyerCartChanged, refresh);
    return () => {
      currentRequest?.abort();
      window.removeEventListener(buyerCartChanged, refresh);
    };
  }, [pathname]);

  if (!count) return null;
  return <span className="absolute -right-2 -top-1 min-w-4 rounded-full bg-[#c91b28] px-0.5 text-center text-[.62rem] font-bold leading-4 text-white" aria-hidden="true">{count > 99 ? '99+' : count}</span>;
}

export function ShopNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (!usesBuyerLayout(pathname)) return children;
  const compact = pathname.startsWith('/bodhimart/checkout');
  const active = items.find(({ href }) => pathname === href || (href !== '/bodhimart' && pathname.startsWith(href + '/')))
    ?? (isBuyerStorefront(pathname) ? items[0] : pathname.startsWith('/bodhimart/products') ? items[1] : compact ? items[2] : items[4]);

  return (
    <div className="pb-20 print:pb-0">
      <BuyerHeader key={pathname} showSearch={!isBuyerStorefront(pathname) && pathname !== '/bodhimart/categories' && !pathname.startsWith('/bodhimart/products')} />
      {children}
      <nav aria-label="BodhiMart" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#dce8dd] bg-white px-2 pt-1 shadow-lg pb-[max(0.25rem,env(safe-area-inset-bottom))] print:hidden">
        <div className="mx-auto flex max-w-[1140px] gap-1">
          {items.map(({ href, en, hi, Icon }) => (
            <Link key={href} href={href} aria-current={active.href === href ? 'page' : undefined}
              className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[clamp(.58rem,2vw,.9rem)] font-bold text-[#172016] aria-[current=page]:bg-[#064619] aria-[current=page]:text-white">
              <span className="relative"><Icon size={compact ? 17 : 23} aria-hidden="true" />{href === '/bodhimart/cart' && <CartBadge />}</span><Copy en={en} hi={hi} />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
