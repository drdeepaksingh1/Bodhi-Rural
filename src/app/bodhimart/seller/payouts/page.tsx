import Link from 'next/link';
import { getSellerWorkspace, money, sellerDate } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';
import { readableStatus } from '../service-types';
import { getPayoutConfig } from '../../../../lib/bodhimart/seller-payouts';

export default async function PayoutsPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const { client, seller } = workspace;
  const [account, payoutRows] = await Promise.all([
    client.from('bodhimart_seller_payout_accounts').select('verified_at').eq('seller_id', seller.id).maybeSingle(),
    client.from('bodhimart_seller_payouts').select('id,seller_order_id,amount_paise,state,created_at,updated_at')
      .eq('seller_id', seller.id).order('created_at', { ascending: false }).limit(100),
  ]);
  const automation = Boolean(getPayoutConfig());
  const labels: Record<string, string> = { PAID: 'Paid to seller', REVIEW: 'Needs review', SUBMITTING: 'Submitting', BLOCKED: 'Held for checks' };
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
