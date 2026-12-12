import { getSellerWorkspace, money, readSellerListings, sellerDate } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';
import { fundAd, requestAd } from '../services-actions';
import { readableStatus } from '../service-types';
import { getRazorpayConfig } from '../../../../lib/bodhimart/razorpay';

const feedback: Record<string, string> = {
  requested: 'Campaign submitted for review. Payment opens after approval.',
  invalid: 'Choose a listing, valid duration and whole-rupee budget.',
  exists: 'This listing already has a pending or running campaign.',
  failed: 'The campaign request could not be saved. Try again.',
  checked: 'Payment status checked.',
  payment: 'Payment could not be opened or checked. Confirm the listing is active and in stock, then try again.',
  unavailable: 'Online payment is currently unavailable.',
};

export default async function AdsPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const [{ result }, products, campaigns] = await Promise.all([
    searchParams, readSellerListings(workspace),
    workspace.client.from('bodhimart_seller_ads').select('id,product_id,budget_paise,days,status,ends_at')
      .eq('seller_id', workspace.seller.id).order('created_at', { ascending: false }).limit(100),
  ]);
  const available = products.filter((product) => product.status === 'ACTIVE' && Number(product.inventory?.available_quantity) > 0);
  const names = new Map(products.map((product) => [product.id, product.name]));
  const checkout = Boolean(getRazorpayConfig());
  return (
    <main className="seller-main">
      <header className="seller-panel"><h1 className="seller-title">Paid advertising</h1>
        <p className="seller-subtitle">Promote an in-stock listing in the rotating Sponsored section on the BodhiMart homepage. Choose a fixed total budget and campaign duration. Campaigns start after review and confirmed payment.</p>
      </header>
      {result && feedback[result] && <p className="seller-panel" role="status">{feedback[result]}</p>}
      <section className="seller-panel">
        <h2 className="text-lg font-bold">Request a campaign</h2>
        {available.length ? <form action={requestAd} className="mt-3 grid gap-3 sm:grid-cols-3">
          <label>Product<select name="product" required>{available.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
          <label>Total campaign budget (₹)<input name="budget" type="number" min={100} max={50000} step={1} required /></label>
          <label>Duration<select name="days"><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option></select></label>
          <div><button className="seller-contact">Submit for review</button></div>
        </form> : <p className="seller-subtitle">Add stock to an active listing to promote it.</p>}
      </section>
      <section className="seller-panel">
        <h2 className="text-lg font-bold">Campaigns</h2>
        {campaigns.error ? <p role="alert">Campaigns could not be loaded.</p> : (campaigns.data ?? []).length === 0 ?
          <p className="seller-subtitle">Your campaign requests will appear here.</p> :
          <ul className="mt-3 list-none divide-y divide-green-100 p-0">{(campaigns.data ?? []).map((ad) => {
            const ended = ad.ends_at && Date.parse(ad.ends_at) <= Date.now();
            return <li key={ad.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><h3 className="font-semibold">{names.get(ad.product_id) ?? 'Listing'}</h3>
                <p className="text-sm">{money(ad.budget_paise / 100)} · {ad.days} days · {ended ? 'Ended' : readableStatus(ad.status)}</p>
                {ad.ends_at && !ended && <p className="seller-subtitle">Ends {sellerDate(ad.ends_at)}</p>}
              </div>
              {ad.status === 'APPROVED' && checkout && <form action={fundAd} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={ad.id} />
                <button className="seller-contact" name="action" value="start">Pay with Razorpay</button>
                <button className="px-2 text-sm font-semibold text-green-800 underline" name="action" value="refresh">Check payment</button>
              </form>}
            </li>;
          })}</ul>}
      </section>
    </main>
  );
}
