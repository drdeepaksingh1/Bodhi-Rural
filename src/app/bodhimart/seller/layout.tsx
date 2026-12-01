import type { ReactNode } from 'react';
import Link from 'next/link';
import { Bell, CircleHelp } from 'lucide-react';

const sections = [
  ['Dashboard', 'dashboard'],
  ['Products', 'products'],
  ['Inventory', 'inventory'],
  ['Orders', 'orders'],
  ['Analytics', 'analytics'],
  ['Revenue', 'revenue'],
  ['Reviews', 'reviews'],
  ['Account', 'account'],
];

export default function SellerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#fbf6e9] text-[#103429]">
      <header className="border-t-8 border-[#06432e] bg-[#fffaf0] shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/bodhimart/seller/dashboard" className="font-extrabold text-[#06432e]">
            <span className="mr-1 text-xl italic text-[#cc8500]">B</span>Bodhi<span className="text-[#a96a00]">Mart</span>
            <span className="ml-2 border-l border-[#7d9389] pl-2 text-sm font-medium">Seller</span>
          </Link>
          <div className="flex gap-3">
            <Link href="/bodhimart/seller/notifications" aria-label="Notifications"><Bell size={20} /></Link>
            <Link href="/bodhimart/help#support" aria-label="Seller help"><CircleHelp size={20} /></Link>
          </div>
        </div>
        <nav aria-label="Seller pages" className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3">
          {sections.map(([label, path]) => (
            <Link key={path} href={'/bodhimart/seller/' + path} className="shrink-0 rounded-lg border border-[#ded9cb] bg-[#f4eee1] px-3 py-2 text-sm font-semibold text-[#06432e] hover:bg-[#e1efdf]">{label}</Link>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
