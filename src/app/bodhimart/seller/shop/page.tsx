import Link from 'next/link';
import { getSellerWorkspace } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';

export default async function SellerShopPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const { seller } = workspace;
  const details = [
    ['Seller ID', seller.seller_id],
    ['Owner', seller.owner_name],
    ['Business type', seller.business_type],
    ['Contact email', seller.email],
    ['Contact number', seller.mobile],
    ['Shop address', seller.address],
  ] as const;
  return (
    <main className="seller-main">
      <header className="seller-panel"><h1 className="seller-title">My Shop</h1><p className="seller-subtitle">{seller.shop_name}</p></header>
      <section className="seller-panel">
        <h2 className="text-lg font-extrabold">Shop profile</h2>
        <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
          {details.map(([name, value]) => <div key={name}><dt className="font-semibold text-[#53665a]">{name}</dt><dd className="mt-1 break-words">{value || '—'}</dd></div>)}
          <div><dt className="font-semibold text-[#53665a]">Account status</dt><dd className="mt-1 font-semibold text-green-800">Active</dd></div>
        </dl>
        <Link className="seller-contact mt-5" href="/bodhimart/seller/help">Request a profile change</Link>
      </section>
    </main>
  );
}
