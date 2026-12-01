'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, Grid2X2, House, ShoppingCart, UserRound } from 'lucide-react';
import { Copy } from './language';

const items = [
  { href: '/bodhimart', path: '/bodhimart', en: 'Home', hi: 'होम', Icon: House },
  { href: '/bodhimart/products', path: '/bodhimart/products', en: 'Categories', hi: 'श्रेणियाँ', Icon: Grid2X2 },
  { href: '/bodhimart/cart', path: '/bodhimart/cart', en: 'Cart', hi: 'टोकरी', Icon: ShoppingCart },
  { href: '/bodhimart/orders', path: '/bodhimart/orders', en: 'Orders', hi: 'ऑर्डर', Icon: ClipboardList },
  { href: '/bodhimart/account', path: '/bodhimart/account', en: 'Account', hi: 'खाता', Icon: UserRound },
];

export function ShopNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const roleRoute = /^\/bodhimart\/(seller|admin|delivery)(\/|$)/.test(pathname);
  if (roleRoute) return children;

  const active = items.find(({ path }) => pathname === path
    || (path !== '/bodhimart' && pathname.startsWith(path + '/')))
    ?? (pathname === '/bodhimart/checkout' ? items[2] : undefined);

  return (
    <div className="pb-20 md:pb-0 print:pb-0">
      {children}
      <nav aria-label="BodhiMart" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[#dce8dd] bg-white px-2 pt-1 shadow-lg pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden print:hidden">
        {items.map(({ href, en, hi, Icon }) => (
          <Link key={href} href={href} aria-current={pathname === href ? 'page' : active?.href === href ? 'location' : undefined}
            className={'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold ' + (active?.href === href ? 'bg-[#173e2e] text-white' : 'text-[#385345]')}>
            <Icon size={21} aria-hidden="true" /><Copy en={en} hi={hi} />
          </Link>
        ))}
      </nav>
    </div>
  );
}
