'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ArrowUpRight, Banknote, BarChart3, Bell, CircleHelp, CircleUserRound, FileDown, Handshake, LayoutDashboard, LogOut, Megaphone, MessageSquare, Package, Search, ShoppingBag, Store, Tags, Truck, Wallet } from 'lucide-react';
import { createClient } from '../../../lib/supabase/client';
import { BuyerLanguageSwitch, Copy, useBodhiMartLanguage } from '../language';
import { usesSellerWorkspace } from './workspace-routes';
import './seller-workspace.css';
import { NotificationBell, clearBodhiMartPush } from '../NotificationCenter';

const prefix = '/bodhimart/seller/';
const profile = prefix + 'shop';
const headerAction = 'inline-flex min-h-10 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-semibold text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white';
const tools = [
  { path: 'dashboard', en: 'Overview', hi: 'अवलोकन', Icon: LayoutDashboard, terms: 'home dashboard' },
  { path: 'products', en: 'Listings', hi: 'लिस्टिंग', Icon: Package, terms: 'products catalogue sku price' },
  { path: 'inventory', en: 'Inventory', hi: 'स्टॉक', Icon: ShoppingBag, terms: 'stock warehouse low quantity' },
  { path: 'orders', en: 'Orders', hi: 'ऑर्डर', Icon: Truck, terms: 'fulfilment orders pack dispatch shipping returns cancellations pickup' },
  { path: 'sales', en: 'Payments', hi: 'भुगतान', Icon: Wallet, terms: 'paid pending razorpay collection statements sales' },
  { path: 'insights', en: 'Insights', hi: 'व्यापार की जानकारी', Icon: BarChart3, terms: 'growth traffic wishlists ratings' },
  { path: 'reports', en: 'Reports', hi: 'रिपोर्ट', Icon: FileDown, terms: 'export download csv sales stock orders' },
  { path: 'promotions', en: 'Promotions', hi: 'प्रचार', Icon: Tags, terms: 'discount offers marketing share' },
  { path: 'ads', en: 'Paid ads', hi: 'सशुल्क विज्ञापन', Icon: Megaphone, terms: 'advertising campaign sponsored listings' },
  { path: 'chat', en: 'Buyer chat', hi: 'खरीदार चैट', Icon: MessageSquare, terms: 'messages customer conversation' },
  { path: 'partners', en: 'Partner services', hi: 'साझेदार सेवाएँ', Icon: Handshake, terms: 'catalogue logistics accounting training requests' },
  { path: 'payouts', en: 'Seller payouts', hi: 'विक्रेता पेआउट', Icon: Banknote, terms: 'bank transfer settlement automatic' },
  { path: 'shop', en: 'Seller Profile', hi: 'विक्रेता प्रोफ़ाइल', Icon: CircleUserRound, terms: 'my shop account contact address दुकान' },
  { path: 'notifications', en: 'Notifications', hi: 'सूचनाएँ', Icon: Bell, terms: 'alerts updates' },
  { path: 'help', en: 'Seller Support', hi: 'विक्रेता सहायता', Icon: CircleHelp, terms: 'support help returns seller partner service' },
];

export function SellerToolSearch() {
  const [query, setQuery] = useState('');
  const language = useBodhiMartLanguage();
  const term = query.trim().toLowerCase();
  const matches = term ? tools.filter(({ en, hi, terms }) => (en + ' ' + hi + ' ' + terms).toLowerCase().includes(term)) : [];

  return (
    <div className="relative w-full max-w-xl">
      <label className="flex items-center gap-2 rounded-xl border border-green-200 bg-white px-3 text-[#064619]">
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label={language === 'hi' ? 'विक्रेता सुविधाएँ खोजें' : 'Find a seller tool'} value={query}
          onChange={(event) => setQuery(event.target.value)} className="!m-0 min-w-0 flex-1 !border-0 !bg-transparent !px-1"
          placeholder={language === 'hi' ? 'ऑर्डर, स्टॉक या रिपोर्ट खोजें' : 'Find orders, stock or reports'} />
      </label>
      {term && <ul aria-label="Matching seller tools" className="absolute inset-x-0 top-full z-20 mt-1 list-none rounded-xl border border-green-100 bg-white p-1 text-sm text-[#064619] shadow-lg">
        {matches.length ? matches.map(({ path, en, hi, Icon }) => <li key={path}>
          <Link href={prefix + path} onClick={() => setQuery('')} className="flex min-h-10 items-center gap-2 rounded-lg px-3 font-semibold hover:bg-green-50">
            <Icon size={16} aria-hidden="true" /><Copy en={en} hi={hi} />
          </Link>
        </li>) : <li className="px-3 py-2"><Copy en="No matching tools." hi="कोई सुविधा नहीं मिली।" /></li>}
      </ul>}
    </div>
  );
}

export default function SellerShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [signOutState, setSignOutState] = useState<'idle' | 'pending' | 'failed'>('idle');

  async function signOut() {
    setSignOutState('pending');
    try {
      await clearBodhiMartPush();
      const { error } = await createClient().auth.signOut({ scope: 'local' });
      if (error) throw error;
      window.location.replace('/login?account=seller');
    } catch {
      setSignOutState('failed');
    }
  }

  if (!usesSellerWorkspace(pathname)) return children;

  return (
    <div data-seller-workspace className="seller-workspace">
      <header className="seller-bar">
        <Link href={prefix + 'dashboard'} className="flex items-center gap-2 font-bold text-white">
          <Store size={20} aria-hidden="true" /> BodhiMart <Copy en="Seller" hi="विक्रेता" />
        </Link>
        <div className="order-2 flex w-full flex-wrap items-center gap-x-1 sm:order-none sm:ml-auto sm:w-auto">
          <Link href="/bodhimart" className={headerAction}>
            <Copy en="Marketplace" hi="मार्केटप्लेस" /><ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link href={profile} aria-current={pathname === profile ? 'page' : undefined} className={headerAction + ' aria-[current=page]:bg-white/15'}>
            <CircleUserRound size={16} aria-hidden="true" /><Copy en="Seller Profile" hi="विक्रेता प्रोफ़ाइल" />
          </Link>
          <button type="button" onClick={signOut} disabled={signOutState === 'pending'} className={headerAction + ' disabled:opacity-75'}>
            <LogOut size={16} aria-hidden="true" />
            {signOutState === 'pending' ? <Copy en="Signing out…" hi="लॉग आउट हो रहा है…" /> : <Copy en="Sign out" hi="लॉग आउट" />}
          </button>
        </div>
        <div className="order-1 sm:order-none">
          <div className="flex items-center gap-1">
            <NotificationBell href="/bodhimart/seller/notifications" />
            <BuyerLanguageSwitch compact />
          </div>
        </div>
        {signOutState === 'failed' && <p role="alert" className="order-last m-0 basis-full text-sm text-red-100">
          <Copy en="Couldn’t sign out. Please try again." hi="लॉग आउट नहीं हो सका। कृपया फिर से कोशिश करें।" />
        </p>}
      </header>
      <div className="seller-workspace-grid">
        <nav aria-label="Seller workspace" className="seller-sidebar">
          {tools.map(({ path, en, hi, Icon }) => {
            const href = prefix + path;
            const current = pathname === href || pathname.startsWith(href + '/');
            return <Link key={path} href={href} aria-current={current ? 'page' : undefined}>
              <Icon size={17} aria-hidden="true" /><Copy en={en} hi={hi} />
            </Link>;
          })}
        </nav>
        <div className="seller-content">{children}</div>
      </div>
    </div>
  );
}
