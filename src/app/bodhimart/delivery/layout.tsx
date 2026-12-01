import Link from 'next/link';
import { ClipboardList, History, TrendingUp, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';

const tabs = [
  { view: 'orders', label: 'Orders', Icon: ClipboardList },
  { view: 'history', label: 'Trip History', Icon: History },
  { view: 'earnings', label: 'Earnings', Icon: TrendingUp },
  { view: 'wallet', label: 'Wallet', Icon: Wallet },
];

export default function DeliveryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#fbf6ec] text-[#133329]">
      <header className="border-t-8 border-[#06492f] bg-[#fffbf1] shadow-sm">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/bodhimart/delivery" aria-label="BodhiMart Delivery Partner home" className="text-lg font-extrabold text-[#06492f]">
            <span className="mr-1 text-2xl italic text-[#c88500]" aria-hidden="true">B</span>Bodhi<span className="text-[#aa6d00]">Mart</span>
            <span className="ml-2 border-l border-[#84978d] pl-2 text-sm font-semibold">Delivery Partner</span>
          </Link>
          <Link href="/bodhimart/help#support" className="text-sm font-semibold underline underline-offset-4">Help</Link>
        </div>
        <nav aria-label="Delivery partner pages" className="mx-auto grid max-w-2xl grid-cols-4 gap-2 px-4 pb-3 sm:px-6">
          {tabs.map(({ view, label, Icon }) => (
            <Link key={view} href={'/bodhimart/delivery?view=' + view} className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl bg-[#e7efe4] px-1 py-2 text-center text-xs font-bold hover:bg-[#d4e7d6] sm:flex-row sm:text-sm">
              <Icon size={17} aria-hidden="true" />{label}
            </Link>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
