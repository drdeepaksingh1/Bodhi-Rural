'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createClient } from '../../../lib/supabase/client';

type View = 'analytics' | 'revenue' | 'reviews' | 'account';
type Seller = { id: string; seller_id: string; shop_name: string; owner_name: string; email: string | null; mobile: string | null; status: string };
type Order = { id: string; seller_order_number: string | null; seller_amount: number | null; created_at: string; status: string };
type Rating = { average_rating: number | null; rating_count: number };
type Data = { seller: Seller; orders: Order[]; rating: Rating | null };

const headings: Record<View, string> = { analytics: 'Analytics', revenue: 'Revenue', reviews: 'Reviews', account: 'Account' };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const msPerDay = 86_400_000;
const kolkataOffset = 330 * 60_000;

export function SellerOverview({ view }: { view: View }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const client = createClient();
    const controller = new AbortController();
    async function load() {
      try {
        const { data: { user } } = await client.auth.getUser();
        if (!user) throw new Error('Sign in with your seller account to continue.');
        const { data: seller, error: sellerError } = await client.from('marketplace_sellers')
          .select('id,seller_id,shop_name,owner_name,email,mobile,status').eq('user_id', user.id).abortSignal(controller.signal).maybeSingle<Seller>();
        if (sellerError || !seller) throw new Error('Unable to load your seller account.');
        const result: Data = { seller, orders: [], rating: null };
        if (view === 'reviews') {
          const { data: rating, error } = await client.rpc('get_bodhimart_seller_engagement').abortSignal(controller.signal).maybeSingle<Rating>();
          if (error) throw new Error('Unable to load customer ratings.');
          result.rating = rating;
        }
        if (view === 'analytics' || view === 'revenue') {
          const kolkataMidnight = Math.floor((Date.now() + kolkataOffset) / msPerDay) * msPerDay - kolkataOffset;
          const start = new Date(kolkataMidnight - 29 * msPerDay);
          for (let offset = 0; !controller.signal.aborted; offset += 500) {
            const { data: rows, error } = await client.from('marketplace_seller_orders')
              .select('id,seller_order_number,seller_amount,created_at,status')
              .eq('seller_id', seller.id).gte('created_at', start.toISOString())
              .order('created_at', { ascending: false }).order('id')
              .range(offset, offset + 499).abortSignal(controller.signal);
            if (error) throw new Error('Unable to load seller orders.');
            result.orders.push(...(rows ?? []));
            if (!rows || rows.length < 500) break;
          }
        }
        if (!controller.signal.aborted) setData(result);
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Unable to load this page.');
      }
    }
    void load();
    return () => controller.abort();
  }, [view]);

  const delivered = data?.orders.filter(({ status }) => status === 'DELIVERED') ?? [];
  const total = delivered.reduce((sum, order) => sum + Number(order.seller_amount ?? 0), 0);
  const trend = Array.from({ length: 30 }, (_, index) => {
    const day = new Date(Date.now() - (29 - index) * msPerDay);
    const key = dayKey.format(day);
    return { label: dates.format(day), amount: delivered.filter(order => dayKey.format(new Date(order.created_at)) === key)
      .reduce((sum, order) => sum + Number(order.seller_amount ?? 0), 0) };
  });
  const top = Math.max(1, ...trend.map(point => point.amount));

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link href="/bodhimart/seller/dashboard" className="text-sm font-semibold text-[#07533b]">← Dashboard</Link>
      <h1 className="mb-4 mt-2 text-3xl font-extrabold text-[#06432e]">{headings[view]}</h1>
      {error ? <div role="alert" className="rounded-xl bg-white p-4"><p>{error}</p><Link href="/bodhimart/login" className="mt-2 inline-block font-bold underline">Sign in</Link></div> : !data ? <p role="status">Loading seller information…</p> : (
        <div className="space-y-4">
          {(view === 'analytics' || view === 'revenue') && <>
            <div className="rounded-2xl bg-[#06432e] p-5 text-white">
              <p className="text-sm font-semibold">Delivered order value · Last 30 days</p>
              <p className="mt-1 text-3xl font-black">{money.format(total)}</p>
              <p className="mt-2 text-sm">{delivered.length} delivered · {data.orders.length} total orders</p>
            </div>
            {view === 'analytics' && <section className="rounded-2xl border border-[#ded9cb] bg-[#fffaf0] p-4">
              <h2 className="font-bold">Daily delivered order value</h2>
              {total === 0 ? <p className="mt-3 text-sm">No delivered order value in this period.</p> : <div className="mt-3 overflow-x-auto"><div className="flex h-36 min-w-[28rem] items-end gap-1 border-b border-[#ded9cb]">
                {trend.map(({ label, amount }) => <div key={label} className="flex-1 rounded-t bg-[#16904e]" style={{ height: Math.max(2, amount / top * 100) + '%' }} title={label + ': ' + money.format(amount)} />)}
              </div><p className="mt-2 text-xs">{trend[0].label} – {trend[29].label}</p></div>}
            </section>}
            {view === 'revenue' && <section className="rounded-2xl border border-[#ded9cb] bg-[#fffaf0] p-4">
              <h2 className="font-bold">Revenue history</h2>
              {delivered.length === 0 ? <p className="mt-3 text-sm">No delivered orders in this period.</p> : <ul className="mt-2 divide-y divide-[#ded9cb]">{delivered.map(order => <li key={order.id} className="flex justify-between gap-3 py-3"><span>{order.seller_order_number ?? 'Order'} · {dates.format(new Date(order.created_at))}</span><strong>{money.format(Number(order.seller_amount ?? 0))}</strong></li>)}</ul>}
              <Link href="/bodhimart/seller/orders" className="mt-3 inline-block font-semibold underline">View orders</Link>
            </section>}
          </>}
          {view === 'reviews' && <section className="rounded-2xl border border-[#ded9cb] bg-[#fffaf0] p-5">
            <p className="text-3xl font-black">{data.rating?.average_rating ?? '—'} <span className="text-[#aa7000]">★</span></p>
            <p className="mt-2">{data.rating?.rating_count ?? 0} verified customer ratings</p>
          </section>}
          {view === 'account' && <section className="rounded-2xl border border-[#ded9cb] bg-[#fffaf0] p-5">
            <h2 className="text-xl font-extrabold">{data.seller.shop_name}</h2>
            <p className="mt-1 text-sm">Seller ID {data.seller.seller_id} · {data.seller.status}</p>
            <dl className="mt-4 divide-y divide-[#ded9cb]">
              <div className="flex flex-wrap justify-between gap-2 py-3"><dt>Owner</dt><dd>{data.seller.owner_name}</dd></div>
              {data.seller.email && <div className="flex flex-wrap justify-between gap-2 py-3"><dt>Email</dt><dd>{data.seller.email}</dd></div>}
              {data.seller.mobile && <div className="flex flex-wrap justify-between gap-2 py-3"><dt>Mobile</dt><dd>{data.seller.mobile}</dd></div>}
            </dl>
            <Link href="/bodhimart/help#support" className="mt-4 inline-block font-semibold underline">Seller support</Link>
          </section>}
        </div>
      )}
    </main>
  );
}
