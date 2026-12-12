import Link from 'next/link';
import { getServiceAdmin } from './admin';
import { registerSellerBank, reviewAd, updatePartnerRequest } from './actions';
import { getPayoutConfig } from '../../../../lib/bodhimart/seller-payouts';
import { readableStatus, serviceLabel } from '../../seller/service-types';
import { money, sellerDate } from '../../seller/workspace-data';

export default async function SellerServicesAdmin({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const admin = await getServiceAdmin();
  if (!admin) return <main className="mx-auto max-w-5xl p-6"><h1 className="text-2xl font-bold">Seller services</h1><p>Administrator access is required.</p></main>;
  const { client } = admin;
  const [{ result }, ads, partners, sellers, payoutReview] = await Promise.all([
    searchParams,
    client.from('bodhimart_seller_ads').select('id,seller_id,product_id,budget_paise,days,created_at').eq('status','REQUESTED').order('created_at').limit(100),
    client.from('bodhimart_partner_requests').select('id,seller_id,service,details,status,seller_update,created_at').order('created_at',{ ascending: false }).limit(100),
    client.from('marketplace_sellers').select('id,seller_id,shop_name').eq('status','ACTIVE').order('shop_name'),
    client.from('bodhimart_seller_payouts').select('id,seller_id,seller_order_id,amount_paise,state,updated_at')
      .in('state', ['REVIEW','BLOCKED','FAILED']).order('updated_at',{ ascending: false }).limit(100),
  ]);
  const names = new Map((sellers.data ?? []).map((seller) => [seller.id, seller.shop_name]));
  const adProducts = (ads.data ?? []).map(({ product_id }) => product_id);
  const products = adProducts.length ? await client.from('marketplace_public_products').select('id,name,product_id').in('id',adProducts) : null;
  const listings = new Map((products?.data ?? []).map((product) => [product.id, product]));
  const automation = Boolean(getPayoutConfig());
  return (
    <main className="mx-auto grid max-w-6xl gap-4 p-4 text-[#173125] sm:p-6">
      <header className="rounded-2xl bg-green-50 p-5">
        <Link href="/dashboard/marketplace" className="text-sm font-semibold text-green-800 underline">Marketplace administration</Link>
        <h1 className="mt-2 text-2xl font-black sm:text-3xl">Seller services</h1>
      </header>
      {result && <p role="status" className="rounded-lg border bg-white p-3">{result === 'updated' ? 'Saved.' : 'The change could not be saved. Check the current status and try again.'}</p>}
      <section className="rounded-xl border bg-white p-4">
        <h2 className="text-xl font-bold">Ad requests</h2>
        {ads.error ? <p role="alert">Ad requests could not be loaded.</p> : !(ads.data ?? []).length && <p className="mt-2 text-sm">No campaigns await review.</p>}
        <ul className="mt-3 list-none divide-y p-0">{(ads.data ?? []).map((ad) => {
          const listing = listings.get(ad.product_id);
          return <li key={ad.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <div><strong>{names.get(ad.seller_id) ?? 'Seller'}</strong>
              <p>{listing ? <Link className="underline" href={'/bodhimart/products/' + encodeURIComponent(listing.product_id)}>{listing.name}</Link> : 'Listing unavailable'} · {money(ad.budget_paise / 100)} · {ad.days} days</p></div>
            <form action={reviewAd} className="flex gap-2">
              <input type="hidden" name="id" value={ad.id} />
              <button name="status" value="APPROVED" disabled={!listing} className="rounded-lg bg-green-800 px-3 py-2 font-semibold text-white disabled:opacity-40">Approve</button>
              <button name="status" value="DECLINED" className="rounded-lg border border-slate-300 px-3 py-2 font-semibold">Decline</button>
            </form>
          </li>;
        })}</ul>
      </section>
      <section className="rounded-xl border bg-white p-4">
        <h2 className="text-xl font-bold">Partner service queue</h2>
        {partners.error ? <p role="alert">Partner requests could not be loaded.</p> : !(partners.data ?? []).length && <p className="mt-2 text-sm">No partner requests yet.</p>}
        <ul className="mt-3 list-none divide-y p-0">{(partners.data ?? []).map((request) => <li key={request.id} className="py-3">
          <p className="font-semibold">{names.get(request.seller_id) ?? 'Seller'} · {serviceLabel(request.service)} · {sellerDate(request.created_at)}</p>
          <p className="my-2 whitespace-pre-wrap break-words text-sm">{request.details}</p>
          <form action={updatePartnerRequest} className="grid gap-2 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
            <input type="hidden" name="id" value={request.id} />
            <label className="text-sm font-semibold">Status<select name="status" defaultValue={request.status}><option value="NEW">New</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option></select></label>
            <label className="text-sm font-semibold">Update visible to seller<input name="update" maxLength={1500} defaultValue={request.seller_update ?? ''} /></label>
            <button className="rounded-lg bg-green-800 px-3 py-2 text-sm font-semibold text-white">Save update</button>
          </form></li>)}</ul>
      </section>
      <section className="rounded-xl border bg-white p-4">
        <h2 className="text-xl font-bold">Seller payout setup and review</h2>
        {automation ? <form action={registerSellerBank} className="mt-3 space-y-2">
          <p className="text-sm">Match the seller’s legal identity to their verified RazorpayX bank fund account before enrolling. Automatic payouts apply to eligible orders placed after enrollment. Bank destination changes require finance review.</p>
          <label className="block text-sm font-semibold">Active seller<select name="seller" required>{(sellers.data ?? []).map((seller) =>
            <option key={seller.id} value={seller.id}>{seller.shop_name} · {seller.seller_id}</option>)}</select></label>
          <label className="block text-sm font-semibold">Verified RazorpayX fund account ID<input name="account" required pattern="fa_[A-Za-z0-9]{5,64}" placeholder="fa_…" /></label>
          <label className="flex items-center gap-2 text-sm"><input className="!m-0 !w-auto" type="checkbox" name="confirmed" value="yes" required />I verified this destination belongs to the selected seller.</label>
          <button className="rounded-lg bg-green-800 px-3 py-2 text-sm font-semibold text-white">Enroll verified destination</button>
        </form> : <p className="mt-2 text-sm">RazorpayX activation, funding, approved credentials and the live payout switch are required before bank destinations can be enrolled here.</p>}
        {!!payoutReview.data?.length && <ul className="mt-3 list-none divide-y p-0">{payoutReview.data.map((row) =>
          <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" key={row.id}>
            <span>{names.get(row.seller_id) ?? 'Seller'} · {sellerDate(row.updated_at)} · {readableStatus(row.state)}</span>
            <strong>{money(row.amount_paise / 100)}</strong><span className="break-all text-xs">Ledger reference {row.id}</span>
          </li>)}</ul>}
      </section>
    </main>
  );
}
