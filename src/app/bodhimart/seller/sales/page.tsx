import Link from 'next/link';
import { getSellerWorkspace, money, orderPaymentLabel, readSellerOrders, reportStart, sellerDate } from '../workspace-data';
import { sellerOrderStage } from '../seller-order-stages';
import { WorkspaceAccess } from '../WorkspaceAccess';

export default async function SellerPaymentsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const { days } = await searchParams;
  const period = ['1', '7', '30', '90'].includes(days ?? '') ? Number(days) : 30;
  const orders = await readSellerOrders(workspace, { since: reportStart(period) });
  const current = orders.filter(({ status, order }) => order && !['cancelled', 'returns'].includes(sellerOrderStage(status, order.order_status)));
  const paid = current.filter(({ order }) => order?.payment_status === 'PAID');
  const pending = current.filter(({ order }) => order?.payment_status === 'PENDING');
  const sum = (rows: typeof orders) => rows.reduce((amount, row) => amount + Number(row.seller_amount ?? 0), 0);

  return (
    <main className="seller-main">
      <header className="seller-panel">
        <h1 className="seller-title">Payments</h1>
        <p className="seller-subtitle">Review buyer payment status and the portion of each order recorded for your shop. A paid order indicates buyer payment. Seller payouts require a separate settlement record.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {[1, 7, 30, 90].map((days) => <Link key={days} href={'?days=' + days} aria-current={period === days ? 'page' : undefined}
            className={'rounded-lg border px-3 py-2 text-sm font-semibold ' + (period === days ? 'border-green-700 bg-green-50 text-green-900' : 'border-green-100')}>
            {days === 1 ? 'Today' : 'Last ' + days + ' days'}
          </Link>)}
          <a className="seller-contact" href={'/bodhimart/seller/reports/download?type=payments&days=' + period}>Download payment CSV</a>
          <Link href="/bodhimart/seller/payouts" className="rounded-lg border border-green-700 px-3 py-2 text-sm font-semibold text-green-800">Seller payouts</Link>
        </div>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="seller-panel"><h2 className="font-semibold">Seller share on buyer-paid orders</h2><p className="mt-2 text-2xl font-black text-green-900">{money(sum(paid))}</p><p className="seller-subtitle">{paid.length} buyer-paid orders</p></section>
        <section className="seller-panel"><h2 className="font-semibold">Seller share on orders awaiting buyer payment</h2><p className="mt-2 text-2xl font-black text-green-900">{money(sum(pending))}</p><p className="seller-subtitle">{pending.length} orders awaiting payment</p></section>
      </div>
      <section className="seller-panel">
        <h2 className="text-lg font-extrabold">Order-wise payments</h2>
        {orders.length ? <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
            <thead><tr className="border-b bg-green-50">
              {['Seller order', 'Date', 'Order status', 'Buyer payment', 'Commission', 'Seller share'].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}
            </tr></thead>
            <tbody>{orders.map((row) => <tr key={row.id} className="border-b border-slate-100">
              <td className="p-3"><Link className="font-semibold text-green-800 underline" href={'/bodhimart/seller/orders?search=' + encodeURIComponent(row.id)}>{row.seller_order_number ?? row.order?.order_number ?? row.id}</Link></td>
              <td className="p-3">{sellerDate(row.created_at)}</td>
              <td className="p-3">{sellerOrderStage(row.status, row.order?.order_status) === 'returns' ? 'Return or refund' : row.status.replaceAll('_', ' ').toLowerCase()}</td>
              <td className="p-3">{orderPaymentLabel(row)}</td><td className="p-3">{row.commission_amount === null ? '—' : money(row.commission_amount)}</td><td className="p-3">{row.seller_amount === null ? '—' : money(row.seller_amount)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="seller-subtitle">There are no payments for this date range.</p>}
      </section>
    </main>
  );
}
