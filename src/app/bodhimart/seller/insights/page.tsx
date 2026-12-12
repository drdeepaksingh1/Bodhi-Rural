import Link from 'next/link';
import { getSellerWorkspace, money, readSellerEngagement, readSellerOrders, reportStart, sellerDay } from '../workspace-data';
import { sellerOrderStage } from '../seller-order-stages';
import { WorkspaceAccess } from '../WorkspaceAccess';

export default async function SellerInsightsPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const since = reportStart(7);
  const [activity, orders] = await Promise.all([readSellerEngagement(workspace), readSellerOrders(workspace, { since })]);
  const daily = Array.from({ length: 7 }, (_, index) => {
    const start = Date.parse(since) + index * 86400000;
    const date = sellerDay(start);
    const included = orders.filter((order) => sellerDay(order.created_at) === date &&
      !['returns', 'cancelled'].includes(sellerOrderStage(order.status, order.order?.order_status)));
    const label = new Date(start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'Asia/Kolkata' });
    return { date, label, count: included.length, value: included.reduce((sum, item) => sum + Number(item.subtotal ?? 0), 0) };
  });
  const maximum = Math.max(1, ...daily.map(({ count }) => count));

  return (
    <main className="seller-main">
      <header className="seller-panel"><h1 className="seller-title">Insights</h1>
        <p className="seller-subtitle">Order activity and how shoppers engage with your listings.</p></header>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['Wishlist saves', activity?.wishlist_count],
          ['Buyer ratings', activity?.rating_count],
          ['Average rating', activity?.average_rating ? activity.average_rating + ' / 5' : undefined],
        ].map(([label, value]) => <section className="seller-panel" key={label}><h2 className="font-semibold">{label}</h2><p className="mt-2 text-2xl font-black">{value ?? '—'}</p></section>)}
      </div>
      <section className="seller-panel">
        <h2 className="text-lg font-extrabold">Orders in the past seven days</h2>
        <div className="mt-3 grid gap-2">
          {daily.map(({ date, label, count, value }) => <div key={date} className="grid grid-cols-[4.25rem_minmax(3rem,1fr)_5rem] items-center gap-2 text-sm">
            <time dateTime={date}>{label}</time>
            <div className="relative min-h-7 rounded-md bg-green-50">
              <div className="absolute inset-y-0 left-0 rounded-md bg-[#98c5a2]" style={{ width: count / maximum * 100 + '%' }} aria-hidden="true" />
              <span className="relative inline-block px-2 py-1 font-semibold">{count} {count === 1 ? 'order' : 'orders'}</span>
            </div>
            <span className="text-right font-semibold">{money(value)}</span>
          </div>)}
        </div>
        <Link href="/bodhimart/seller/reports" className="mt-4 inline-flex text-sm font-bold text-green-800 underline">Download reports</Link>
      </section>
    </main>
  );
}
