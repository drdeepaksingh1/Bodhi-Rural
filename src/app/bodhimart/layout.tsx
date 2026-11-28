import Link from 'next/link';
import type { ReactNode } from 'react';
import { Copy } from './language';
import { ShopNavigation } from './ShopNavigation';

export default function BodhiMartLayout({ children }: { children: ReactNode }) {
  return (
    <ShopNavigation>
      {children}
      <nav aria-label="BodhiMart customer support" className="flex flex-wrap justify-center gap-5 border-y border-[#e2e8dd] bg-[#f5f8f4] px-5 py-4 text-sm font-semibold text-[#173b2b] underline underline-offset-4 print:hidden">
        <Link href="/bodhimart/help#delivery"><Copy en="Delivery" hi="डिलीवरी" /></Link>
        <Link href="/bodhimart/help#returns"><Copy en="Returns & Refunds" hi="वापसी और रिफंड" /></Link>
        <Link href="/bodhimart/help#privacy"><Copy en="Privacy & Account Requests" hi="गोपनीयता और खाता अनुरोध" /></Link>
        <Link href="/bodhimart/help#support"><Copy en="Support" hi="सहायता" /></Link>
      </nav>
    </ShopNavigation>
  );
}
