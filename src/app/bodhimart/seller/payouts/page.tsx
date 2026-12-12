import Link from 'next/link';
import { getSellerWorkspace, money, readSellerOrders, sellerDate } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';
import { readableStatus } from '../service-types';
import { getPayoutConfig } from '../../../../lib/bodhimart/seller-payouts';

export default async function PayoutsPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const { client, seller } = workspace;
  const [account, payoutRows, orders] = await Promise.all([
    client.from('bodhimart_seller_payout_accounts').select('verified_at').eq('seller_id', seller.id).maybeSingle(),
    client.from('bodhimart_seller_payouts').select('id,seller_order_id,amount_paise,state,created_at,updated_at')
      .eq('seller_id', seller.id).order('created_at', { ascending: false }).limit(100),
    readSellerOrders(workspace, { limit: 100 }).catch(() => null),
  ]);
  const automation = Boolean(getPayoutConfig());
  const labels: Record<string, string> = { PAID: 'Paid to seller', REVIEW: 'Needs review', SUBMITTING: 'Submitting', BLOCKED: 'Held for checks' };
  const payoutByOrder = new Map((payoutRows.data ?? []).map((row) => [row.seller_order_id, row]));
  return <main className="seller-main">
    <header className="seller-panel">
      <h1 className="seller-title">Automatic seller payouts</h1>
      <p className="seller-subtitle">Eligible orders paid through Razorpay and placed after bank enrollment are released after delivery and a seven-day hold.</p>
    </header>
    <section className="seller-panel">
      <h2 className="text-lg font-bold">Payout setup</h2>
      <p role="status" className="mt-2">{account.error ? 'Bank destination status could not be loaded.' :
        !automation ? 'BodhiMart is awaiting RazorpayX activation.' :
        account.data ? 'Automatic payouts are ready for eligible orders.' : 'Your bank destination is awaiting verification.'}</p>
      {(!account.data || !automation) && <Link href="/bodhimart/seller/help" className="mt-3 inline-block font-semibold text-green-800 underline">Contact seller support</Link>}
    </section>
    <section className="seller-panel">
      <h2 className="text-lg font-bold">Order settlement statement</h2>
      <p className="seller-subtitle">Latest 100 seller orders. Each line shows the recorded commission, net seller amount and transfer progress.</p>
      {orders === null ? <p role="alert" className="mt-3">Order settlements could not be loaded.</p> :
        !orders.length ? <p className="seller-subtitle">No seller orders to show.</p> :
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[41rem] text-left text-sm">
              <thead className="bg-green-50"><tr>
                {['Order', 'Subtotal', 'Commission', 'Net to seller', 'Settlement'].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-green-100">{orders.map((item) => {
                const recorded = payoutByOrder.get(item.id);
                const parent = item.order;
                let status = 'A transfer has not been queued';
                if (payoutRows.error || !parent) status = 'Status temporarily unavailable';
                else if (recorded) status = labels[recorded.state] ?? readableStatus(recorded.state);
                else if (['CANCELLED', 'RETURNED', 'REFUNDED'].includes(item.status) ||
                  ['CANCELLED', 'RETURN_REQUESTED', 'RETURNED', 'REFUNDED'].includes(parent.order_status) ||
                  ['REFUNDED', 'PARTIALLY_REFUNDED'].includes(parent.payment_status)) status = 'Cancelled, returned or under refund review';
                else if (parent.payment_status !== 'PAID') status = 'Buyer payment pending';
                else if (parent.razorpay_collection_state !== 'PAID') status = 'Outside automatic payouts';
                else if (!['DELIVERED', 'PICKED_UP', 'COMPLETED'].includes(item.status) ||
                  !['DELIVERED', 'PICKED_UP', 'COMPLETED'].includes(parent.order_status)) status = 'Awaiting completed fulfilment';
                else if (account.error) status = 'Payout setup status unavailable';
                else if (!automation || !account.data) status = 'Automatic payout setup pending';
                else if (item.created_at < account.data.verified_at) status = 'Order predates bank enrollment';
                return <tr key={item.id}>
                  <th scope="row" className="p-3"><Link className="text-green-800 underline" href={'/bodhimart/seller/orders?search=' + item.id}>{item.seller_order_number || parent?.order_number || item.id.slice(0, 8)}</Link>
                    <span className="block pt-1 text-xs font-normal text-slate-600">{sellerDate(item.created_at)}</span></th>
                  {[item.subtotal, item.commission_amount, item.seller_amount].map((amount, index) =>
                    <td key={index} className="whitespace-nowrap p-3">{amount === null ? '—' : money(amount)}</td>)}
                  <td className="p-3">{status}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
    </section>
    <section className="seller-panel">
      <h2 className="text-lg font-bold">Payout history</h2>
      {payoutRows.error ? <p role="alert">Payout history could not be loaded.</p> :
        !(payoutRows.data ?? []).length ? <p className="seller-subtitle">Payouts will appear here once eligible orders are processed.</p> :
          <ul className="mt-3 list-none divide-y divide-green-100 p-0">{(payoutRows.data ?? []).map((row) =>
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div><Link className="font-semibold text-green-800 underline" href={'/bodhimart/seller/orders?search=' + row.seller_order_id}>View seller order</Link>
                <p>Updated {sellerDate(row.updated_at)}</p></div>
              <span>{labels[row.state] ?? readableStatus(row.state)}</span><strong>{money(row.amount_paise / 100)}</strong>
            </li>)}</ul>}
    </section>
  </main>;
}
