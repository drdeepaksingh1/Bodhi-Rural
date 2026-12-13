'use client';

import Link from 'next/link';
import { ChevronRight, CircleUserRound, CreditCard, Headset, Heart, MapPin, Package, Receipt, RotateCcw } from 'lucide-react';
import { Copy } from '../language';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import { clearBodhiMartPush } from '../NotificationCenter';

type RecentOrder = { id: string; order_number: string; order_status: string; total_amount: number };
type AccountSummary = {
  email: string | undefined;
  name: string | undefined;
  phone: string | undefined;
  orders: number;
  savedItems: number;
  addresses: number;
  recentOrders: RecentOrder[];
  activeOrder: RecentOrder | null;
};

const login = '/login?account=buyer&redirect=%2Fbodhimart%2Faccount';
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const terminal = ['DELIVERED', 'CANCELLED', 'RETURNED', 'COMPLETED', 'PICKED_UP', 'REJECTED', 'REFUNDED'];
const shortcuts = [
  { href: '/bodhimart/addresses', title: 'Saved Addresses', hi: 'सहेजे गए पते', Icon: MapPin, count: 'addresses' },
  { href: '/bodhimart/orders', title: 'My Orders', hi: 'मेरे ऑर्डर', Icon: Package, count: 'orders' },
  { href: '#billing', title: 'Payment', hi: 'भुगतान', Icon: CreditCard, count: null },
  { href: '/bodhimart/help#returns', title: 'Refunds', hi: 'रिफंड', Icon: RotateCcw, count: null },
] as const;

const billing = [
  { href: '/bodhimart/orders', title: 'Payment History', hi: 'भुगतान इतिहास', Icon: Receipt },
  { href: '/bodhimart/help#returns', title: 'Returns & Refunds', hi: 'वापसी और रिफंड', Icon: RotateCcw },
];
const tools = [
  { href: '/bodhimart/wishlist', title: 'Favourites', hi: 'पसंदीदा', Icon: Heart },
  { href: '/bodhimart/help#privacy', title: 'Privacy & Account Requests', hi: 'गोपनीयता और खाता अनुरोध', Icon: CircleUserRound },
  { href: '/bodhimart/help#support', title: 'Help', hi: 'सहायता', Icon: Headset },
];

export default function BodhiMartAccountPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (!user && (!authError || authError.message === 'Auth session missing!')) {
        setSummary(null);
        return;
      }
      if (authError || !user) throw authError ?? new Error('Unable to load your account.');

      const [orders, activeOrder, savedItems, addresses] = await Promise.all([
        supabase.from('marketplace_orders').select('id,order_number,order_status,total_amount', { count: 'exact' })
          .eq('customer_user_id', user.id).order('created_at', { ascending: false }).limit(4),
        supabase.from('marketplace_orders').select('id,order_number,order_status,total_amount')
          .eq('customer_user_id', user.id).not('order_status', 'in', '(' + terminal.join(',') + ')')
          .order('created_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('marketplace_wishlist_items').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('marketplace_customer_addresses').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      ]);

      const failedQuery = [orders, activeOrder, savedItems, addresses].find((result) => result.error);
      if (failedQuery?.error) throw failedQuery.error;

      setSummary({
        email: user.email,
        name: typeof user.user_metadata.full_name === 'string' ? user.user_metadata.full_name : undefined,
        phone: user.phone_confirmed_at ? user.phone : undefined,
        orders: orders.count ?? 0,
        savedItems: savedItems.count ?? 0,
        addresses: addresses.count ?? 0,
        recentOrders: (orders.data ?? []).filter((order) => terminal.includes(order.order_status)).slice(0, 3),
        activeOrder: activeOrder.data,
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your account summary.');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    // Load the signed-in customer's own marketplace summary.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAccount();
  }, [loadAccount]);

  async function handleSignOut() {
    setError('');
    setSigningOut(true);
    try {
      await clearBodhiMartPush();
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      router.replace('/bodhimart/login');
      router.refresh();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Unable to sign out. Please try again.');
      setSigningOut(false);
    }
  }

  if (loading) {
    return <main className="mx-auto grid min-h-64 max-w-5xl place-items-center p-5 text-[#064619]"><Copy en="Loading your account…" hi="आपका खाता लोड हो रहा है…" /></main>;
  }

  return (
    <main className="mx-auto max-w-[1140px] space-y-3 px-3 py-3 text-[#172016] sm:space-y-5 sm:px-6">
      <header className="flex flex-wrap items-center gap-3 rounded-3xl border border-[#d6e6d4] bg-[linear-gradient(110deg,#eef8e6,#e2f3dd)] p-3 sm:p-5">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-[#06721c] sm:size-20">
          <CircleUserRound size={36} aria-hidden="true" />
        </span>
        <div className="mr-auto min-w-0">
          <h1 className="break-words text-xl font-extrabold sm:text-3xl">
            {summary?.name || <Copy en="My Account" hi="मेरा खाता" />}
          </h1>
          {summary ? (
            <>
              {summary.phone && <p className="mt-0.5 break-words text-sm">{summary.phone}</p>}
              {summary.email && <p className="mt-0.5 break-words text-sm">{summary.email}</p>}
            </>
          ) : <p className="text-sm text-[#37483d]"><Copy en="Shopping as a guest" hi="अतिथि के रूप में खरीदारी" /></p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/bodhimart/help#support" className="inline-flex min-h-10 items-center gap-1 rounded-full border border-[#bc650c] bg-white px-3 text-sm font-bold text-[#923c00]">
            <Headset size={18} aria-hidden="true" /><Copy en="Help" hi="सहायता" />
          </Link>
          {summary ? (
            <>
              <Link href="/bodhimart/account/mobile" className="inline-flex min-h-10 items-center rounded-full border border-[#176138] bg-white px-3 text-sm font-semibold text-[#064619]"><Copy en="Mobile sign-in" hi="मोबाइल लॉगिन" /></Link>
              <button type="button" onClick={handleSignOut} disabled={signingOut} className="min-h-10 rounded-full border border-[#176138] bg-white px-3 text-sm font-semibold text-[#064619]">
                {signingOut ? <Copy en="Signing out…" hi="लॉग आउट हो रहा है…" /> : <Copy en="Sign out" hi="लॉग आउट" />}
              </button>
            </>
          ) : (
            <Link href={login} className="inline-flex min-h-10 items-center rounded-full bg-[#064619] px-3 text-sm font-bold text-white"><Copy en="Sign in" hi="लॉगिन करें" /></Link>
          )}
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <nav aria-label="Buyer account shortcuts" className="[display:grid] grid-cols-4 gap-2">
        {shortcuts.map(({ href, title, hi, Icon, count }) => (
          <Link key={href} href={href} className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border border-[#cfdfcf] p-1 text-center text-[clamp(.62rem,2vw,1rem)] font-bold ${href === '#billing' ? 'bg-[#ddf5d8]' : 'bg-[#f8fcf5]'}`}>
            <Icon size={24} className="text-[#08751e]" aria-hidden="true" />
            <span><Copy en={title} hi={hi} />{count && summary && <span className="ml-1 text-[#526355]">{summary[count]}</span>}</span>
          </Link>
        ))}
      </nav>

      <div className="[display:grid] gap-3 min-[390px]:grid-cols-2">
        {[
          { id: 'billing', title: 'My Payments & Billing', hi: 'मेरे भुगतान और बिल', items: billing, Icon: CreditCard },
          { id: 'account-tools', title: 'Account Tools', hi: 'खाता विकल्प', items: tools, Icon: CircleUserRound },
        ].map(({ id, title, hi, items, Icon: PanelIcon }) => (
          <section id={id} key={id} className="overflow-hidden rounded-2xl border border-[#cfdfcf] bg-white">
            <h2 className="flex items-center gap-2 bg-[#e4f5e2] p-3 font-extrabold">
              <PanelIcon size={24} className="text-[#08751e]" aria-hidden="true" /><Copy en={title} hi={hi} />
            </h2>
            {items.map(({ href, title: entry, hi: entryHi, Icon }) => (
              <Link href={href} key={href} className="mx-3 flex min-h-12 items-center gap-2 border-b border-[#e9eee6] py-2 last:border-b-0">
                <Icon size={21} className="shrink-0 text-[#08751e]" aria-hidden="true" />
                <span className="flex-1 text-sm font-semibold"><Copy en={entry} hi={entryHi} /></span>
                {entry === 'Favourites' && summary && <span className="text-xs text-[#526355]">{summary.savedItems}</span>}
                <ChevronRight size={17} className="text-[#526355]" aria-hidden="true" />
              </Link>
            ))}
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-[#08751e] bg-[#f6fbf4] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#064619]"><Package size={20} aria-hidden="true" /><Copy en="Live Order" hi="लाइव ऑर्डर" /></h2>
          <Link className="font-bold text-[#064619] underline" href={summary ? '/bodhimart/orders' : login}><Copy en="View orders" hi="ऑर्डर देखें" /></Link>
        </div>
        {summary?.activeOrder ? (
          <p className="mt-2 text-sm">
            <strong>{summary.activeOrder.order_number}</strong> · {summary.activeOrder.order_status.replaceAll('_', ' ').toLowerCase()} · {money.format(summary.activeOrder.total_amount)}
          </p>
        ) : <p className="mt-2 text-sm"><Copy
          en={summary ? 'You have no active orders.' : 'Sign in to see your active orders.'}
          hi={summary ? 'आपका कोई सक्रिय ऑर्डर नहीं है।' : 'अपने सक्रिय ऑर्डर देखने के लिए लॉगिन करें।'} /></p>}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold"><Copy en="Past Orders" hi="पिछले ऑर्डर" /></h2>
          <Link className="font-bold text-[#064619] underline" href={summary ? '/bodhimart/orders' : login}><Copy en="View All Orders" hi="सभी ऑर्डर देखें" /></Link>
        </div>
        {!!summary?.recentOrders.length && <ul className="mt-2 divide-y divide-[#e9eee6] rounded-2xl border border-[#cfdfcf] bg-white px-3">
          {summary.recentOrders.map((item) => (
            <li key={item.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <strong>{item.order_number}</strong><span className="capitalize">{item.order_status.replaceAll('_', ' ').toLowerCase()}</span>
            </li>
          ))}
        </ul>}
      </section>
      <Link href="/bodhimart/seller/dashboard" className="text-sm font-semibold text-[#064619] underline"><Copy en="Open seller workspace" hi="विक्रेता कार्यक्षेत्र खोलें" /></Link>
    </main>
  );
}
