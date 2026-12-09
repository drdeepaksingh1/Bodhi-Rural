'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Bell, Building2, CircleHelp, Grid2X2, House, List, LogIn, MapPin, Package, ShoppingCart, Sprout, UserRound } from 'lucide-react';
import { BuyerLanguageSwitch, Copy } from './language';
import { usesBuyerLayout } from './buyer-layout-routes';

const items = [
  { href: '/bodhimart', en: 'Home', hi: 'होम', Icon: House },
  { href: '/bodhimart/products', en: 'Categories', hi: 'श्रेणियाँ', Icon: Grid2X2 },
  { href: '/bodhimart/cart', en: 'Cart', hi: 'कार्ट', Icon: ShoppingCart },
  { href: '/bodhimart/orders', en: 'Orders', hi: 'ऑर्डर', Icon: Package },
  { href: '/bodhimart/account', en: 'Account', hi: 'खाता', Icon: UserRound },
];

const menuItems = [
  { href: '/bodhimart', en: 'Home', hi: 'होम', Icon: House },
  { href: '/bodhimart/login', en: 'Buyer / Seller Login', hi: 'खरीदार / विक्रेता लॉग इन', Icon: LogIn },
  { href: '/bodhimart/business-enquiry', en: 'BodhiMart Business', hi: 'BodhiMart बिज़नेस', Icon: Building2 },
  { href: '/bodhimart/help', en: 'Help', hi: 'सहायता', Icon: CircleHelp },
  { href: '/', en: 'Bodhi Rural', hi: 'बोधी रूरल', Icon: Sprout },
];

function BuyerHeader({ compact }: { compact: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);

  return (
    <header className="bg-[linear-gradient(115deg,#043919,#0a652c)] text-white">
      <div className="mx-auto max-w-[1140px] px-3 pb-2 pt-2 sm:px-6 sm:pt-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1 sm:gap-4">
          <details ref={menu} className="relative shrink-0">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
              <List size={compact ? 16 : 22} aria-hidden="true" /><span className="sr-only"><Copy en="BodhiMart menu" hi="बोधीमार्ट मेनू" /></span>
            </summary>
            <nav aria-label="BodhiMart menu" className="absolute left-0 top-full z-40 mt-1.5 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-green-100 bg-white p-1.5 text-sm font-semibold text-[#064619] shadow-xl">
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {menuItems.map(({ href, en, hi, Icon }) => (
                  <li key={href}>
                    <Link href={href} onClick={() => { if (menu.current) menu.current.open = false; }}
                      className="flex min-h-11 items-center gap-2.5 rounded-md px-2.5 py-1.5 leading-snug hover:bg-green-50 focus-visible:bg-green-50">
                      <Icon size={compact ? 15 : 18} className="shrink-0" aria-hidden="true" />
                      <span><Copy en={en} hi={hi} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </details>
          <Link href="/bodhimart" className="mr-auto flex min-w-0 items-center gap-1.5 text-white no-underline sm:gap-2">
            <Image src="/branding/bodhi-mart-mark.jpg" alt="" width={44} height={44}
              sizes="(max-width: 639px) 32px, 44px" className="size-8 shrink-0 rounded-md bg-white object-contain sm:size-11" />
            <span className="min-w-0">
              <span className="block whitespace-nowrap text-[clamp(1.05rem,4.7vw,2.35rem)] font-black italic leading-none tracking-tight">BodhiMart</span>
              <span className="block text-[clamp(.5rem,1.7vw,.95rem)] leading-snug">
                <Copy en="Rural Commerce Platform for India" hi="भारत का ग्रामीण वाणिज्य मंच" />
              </span>
            </span>
          </Link>
          <Link href="/bodhimart/orders" className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-white/10">
            <Bell size={compact ? 16 : 21} aria-hidden="true" /><span className="sr-only"><Copy en="Order updates" hi="ऑर्डर अपडेट" /></span>
          </Link>
          <Link href="/bodhimart/delivery-coverage" className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-white px-2 text-[clamp(.57rem,1.8vw,.88rem)] font-bold text-[#064619] no-underline sm:px-3">
            <MapPin size={compact ? 13 : 16} aria-hidden="true" /><Copy en="Check delivery" hi="डिलीवरी जाँचें" />
          </Link>
        </div>
        <div className="flex justify-end pt-1"><BuyerLanguageSwitch /></div>
      </div>
    </header>
  );
}

export function ShopNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (!usesBuyerLayout(pathname)) return children;
  const compact = pathname.startsWith('/bodhimart/checkout');
  const active = items.find(({ href }) => pathname === href || (href !== '/bodhimart' && pathname.startsWith(href + '/')))
    ?? (compact ? items[2] : items[4]);

  return (
    <div className="pb-20 print:pb-0">
      <BuyerHeader key={pathname} compact={compact} />
      {children}
      <nav aria-label="BodhiMart" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#dce8dd] bg-white px-2 pt-1 shadow-lg pb-[max(0.25rem,env(safe-area-inset-bottom))] print:hidden">
        <div className="mx-auto flex max-w-[1140px] gap-1">
          {items.map(({ href, en, hi, Icon }) => (
            <Link key={href} href={href} aria-current={active.href === href ? 'page' : undefined}
              className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[clamp(.58rem,2vw,.9rem)] font-bold text-[#172016] aria-[current=page]:bg-[#064619] aria-[current=page]:text-white">
              <Icon size={compact ? 17 : 23} aria-hidden="true" /><Copy en={en} hi={hi} />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
