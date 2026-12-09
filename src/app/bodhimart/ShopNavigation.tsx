'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Grid2X2, House, MapPin, Menu, Package, ShoppingCart, UserRound } from 'lucide-react';
import { BuyerLanguageSwitch, Copy } from './language';
import { usesBuyerLayout } from './buyer-layout-routes';

const items = [
  { href: '/bodhimart', en: 'Home', hi: 'होम', Icon: House },
  { href: '/bodhimart/products', en: 'Categories', hi: 'श्रेणियाँ', Icon: Grid2X2 },
  { href: '/bodhimart/cart', en: 'Cart', hi: 'कार्ट', Icon: ShoppingCart },
  { href: '/bodhimart/orders', en: 'Orders', hi: 'ऑर्डर', Icon: Package },
  { href: '/bodhimart/account', en: 'Account', hi: 'खाता', Icon: UserRound },
];

function BuyerHeader() {
  return (
    <header className="bg-[linear-gradient(115deg,#043919,#0a652c)] text-white">
      <div className="mx-auto max-w-[1140px] px-3 pb-2 pt-2 sm:px-6 sm:pt-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1 sm:gap-4">
          <details className="relative shrink-0">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-white/10 [&::-webkit-details-marker]:hidden">
              <Menu size={22} aria-hidden="true" /><span className="sr-only"><Copy en="Open menu" hi="मेनू खोलें" /></span>
            </summary>
            <nav aria-label="BodhiMart menu" className="absolute left-0 top-full z-40 grid w-52 gap-1 rounded-xl bg-white p-2 text-sm font-semibold text-[#064619] shadow-xl">
              <Link href="/bodhimart" className="rounded-md px-2 py-2 hover:bg-green-50"><Copy en="Home" hi="होम" /></Link>
              <Link href="/bodhimart/login" className="rounded-md px-2 py-2 hover:bg-green-50"><Copy en="Buyer / Seller Login" hi="खरीदार / विक्रेता लॉग इन" /></Link>
              <Link href="/bodhimart/business-enquiry" className="rounded-md px-2 py-2 hover:bg-green-50"><Copy en="BodhiMart Business" hi="BodhiMart बिज़नेस" /></Link>
              <Link href="/bodhimart/help" className="rounded-md px-2 py-2 hover:bg-green-50"><Copy en="Help" hi="सहायता" /></Link>
              <Link href="/" className="rounded-md px-2 py-2 hover:bg-green-50"><Copy en="Bodhi Rural" hi="बोधी रूरल" /></Link>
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
            <Bell size={21} aria-hidden="true" /><span className="sr-only"><Copy en="Order updates" hi="ऑर्डर अपडेट" /></span>
          </Link>
          <Link href="/bodhimart/delivery-coverage" className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-white px-2 text-[clamp(.57rem,1.8vw,.88rem)] font-bold text-[#064619] no-underline sm:px-3">
            <MapPin size={16} aria-hidden="true" /><Copy en="Check delivery" hi="डिलीवरी जाँचें" />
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
  const active = items.find(({ href }) => pathname === href || (href !== '/bodhimart' && pathname.startsWith(href + '/')))
    ?? (pathname.startsWith('/bodhimart/checkout') ? items[2] : items[4]);

  return (
    <div className="pb-20 print:pb-0">
      <BuyerHeader key={pathname} />
      {children}
      <nav aria-label="BodhiMart" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#dce8dd] bg-white px-2 pt-1 shadow-lg pb-[max(0.25rem,env(safe-area-inset-bottom))] print:hidden">
        <div className="mx-auto flex max-w-[1140px] gap-1">
          {items.map(({ href, en, hi, Icon }) => (
            <Link key={href} href={href} aria-current={active.href === href ? 'page' : undefined}
              className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[clamp(.58rem,2vw,.9rem)] font-bold text-[#172016] aria-[current=page]:bg-[#064619] aria-[current=page]:text-white">
              <Icon size={23} aria-hidden="true" /><Copy en={en} hi={hi} />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
