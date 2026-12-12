import Link from 'next/link';
import { ArrowDownToLine, ArrowUpRight, Bell, CirclePlus, ClipboardList, PackageCheck, TriangleAlert, Wallet } from 'lucide-react';
import { Copy } from '../../language';
import { SellerToolSearch } from '../SellerShell';
import { sellerOrderStage, sellerStages } from '../seller-order-stages';
import { getSellerWorkspace, money, readPendingOrders, readSellerListings, readSellerOrders, reportStart, sellerDate, sellerDay } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';

export default async function SellerDashboardPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;

  const { client, seller, userId } = workspace;
  const [listings, pending, recent, today, notificationCount] = await Promise.all([
    readSellerListings(workspace),
    readPendingOrders(workspace),
    readSellerOrders(workspace, { limit: 6 }),
    readSellerOrders(workspace, { since: reportStart(1) }),
    client.from('marketplace_notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false),
  ]);
  const openOrders = pending.map((order) => sellerOrderStage(order.status, order.orderStatus));
  const active = listings.filter((item) => item.status === 'ACTIVE');
  const out = active.filter((item) => item.inventory && Number(item.inventory.available_quantity) <= 0).length;
  const low = active.filter(({ inventory }) => inventory && Number(inventory.available_quantity) > 0 &&
    Number(inventory.available_quantity) <= Number(inventory.low_stock_threshold)).length;
  const todaysOrders = today.filter((order) => sellerDay(order.created_at) === sellerDay(Date.now()) &&
    !['returns', 'cancelled'].includes(sellerOrderStage(order.status, order.order?.order_status)));
  const todaysValue = todaysOrders.reduce((total, order) => total + Number(order.subtotal ?? 0), 0);
  const queue = sellerStages.filter(({ id }) => ['accept', 'pack', 'dispatch'].includes(id));
  const metrics = [
    { en: 'New orders', hi: 'नए ऑर्डर', value: openOrders.filter((stage) => stage === 'accept').length, href: 'orders?stage=accept', Icon: ClipboardList },
    { en: 'Order value today', hi: 'आज के ऑर्डर का मूल्य', value: money(todaysValue), href: 'sales?days=1', Icon: Wallet },
    { en: 'Active listings', hi: 'सक्रिय लिस्टिंग', value: active.length, href: 'products?status=ACTIVE', Icon: PackageCheck },
    { en: 'Low stock', hi: 'कम स्टॉक', value: low, href: 'inventory?stock=LOW', Icon: TriangleAlert },
  ];

  return (
    <main className="seller-main">
      <section className="seller-panel !bg-[#e7f2e8]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="seller-title"><Copy en="Seller dashboard" hi="विक्रेता डैशबोर्ड" /></h1>
            <p className="seller-subtitle">{seller.shop_name}</p>
          </div>
          <Link href="/bodhimart/seller/products/add" className="seller-contact gap-2"><CirclePlus size={17} aria-hidden="true" /><Copy en="Add listing" hi="लिस्टिंग जोड़ें" /></Link>
        </div>
        <div className="mt-5"><SellerToolSearch /></div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ en, hi, value, href, Icon }) => <Link key={href} href={'/bodhimart/seller/' + href} className="seller-panel block hover:border-green-600">
          <Icon size={20} className="mb-2 text-green-800" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#496457]"><Copy en={en} hi={hi} /></p>
          <p className="mt-1 break-words text-xl font-black text-[#153e2e] sm:text-2xl">{value}</p>
        </Link>)}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <section className="seller-panel">
          <h2 className="text-lg font-extrabold"><Copy en="Orders to act on" hi="कार्रवाई वाले ऑर्डर" /></h2>
          <ul className="mt-3 list-none divide-y divide-green-100 p-0">
            {queue.map(({ id, en, hi }) => <li key={id}>
              <Link href={'/bodhimart/seller/orders?stage=' + id} className="flex min-h-11 items-center justify-between gap-3 text-sm font-semibold hover:text-green-800">
                <Copy en={en} hi={hi} /><span className="ml-auto font-bold">{openOrders.filter((stage) => stage === id).length}</span><ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </li>)}
          </ul>
        </section>
        <section className="seller-panel">
          <h2 className="text-lg font-extrabold"><Copy en="Store alerts" hi="दुकान की सूचनाएँ" /></h2>
          <ul className="mt-3 list-none divide-y divide-green-100 p-0">
            <li><Link href="/bodhimart/seller/inventory?stock=OUT" className="flex min-h-11 items-center justify-between gap-2 text-sm font-semibold"><Copy en="Out of stock" hi="स्टॉक खत्म" /><strong>{out}</strong></Link></li>
            <li><Link href="/bodhimart/seller/notifications" className="flex min-h-11 items-center gap-2 text-sm font-semibold"><Bell size={16} aria-hidden="true" /><Copy en="Unread notifications" hi="अपठित सूचनाएँ" /><strong className="ml-auto">{notificationCount.count ?? '—'}</strong></Link></li>
            <li><Link href="/bodhimart/seller/reports" className="flex min-h-11 items-center gap-2 text-sm font-semibold"><ArrowDownToLine size={16} aria-hidden="true" /><Copy en="Download reports" hi="रिपोर्ट डाउनलोड करें" /></Link></li>
          </ul>
        </section>
      </div>

      <section className="seller-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold"><Copy en="Recent orders" hi="हाल के ऑर्डर" /></h2>
          <Link href="/bodhimart/seller/orders" className="text-sm font-bold text-green-800 underline"><Copy en="All orders" hi="सभी ऑर्डर" /></Link>
        </div>
        {recent.length ? <ul className="mt-2 list-none divide-y divide-green-100 p-0">
          {recent.map((order) => <li key={order.id}>
            <Link href={'/bodhimart/seller/orders?search=' + encodeURIComponent(order.id)}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md py-3 text-sm hover:bg-green-50">
              <span className="font-semibold">{order.seller_order_number || order.order?.order_number || order.id}</span>
              <span>{sellerDate(order.created_at)}</span>
              <span className="text-green-900">{order.status.replaceAll('_', ' ').toLowerCase()}</span>
              <strong>{money(order.subtotal)}</strong>
            </Link>
          </li>)}
        </ul> : <p className="seller-subtitle"><Copy en="New customer orders will appear here." hi="ग्राहकों के नए ऑर्डर यहाँ दिखेंगे।" /></p>}
      </section>
    </main>
  );
}
