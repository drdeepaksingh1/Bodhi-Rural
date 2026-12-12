import Link from 'next/link';
import { getSellerWorkspace, money, readSellerListings } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';

export default async function PromotionsPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const listed = await readSellerListings(workspace);
  const discounted = listed.filter((item) => item.status === 'ACTIVE' && Number(item.mrp) > Number(item.selling_price) && Number(item.selling_price) >= 0);
  return (
    <main className="seller-main">
      <header className="seller-panel">
        <h1 className="seller-title">Promotions</h1>
        <p className="seller-subtitle">Find your discounted listings and open their public product pages to share them.</p>
      </header>
      <section className="seller-panel">
        <h2 className="text-lg font-extrabold">Current offers</h2>
        {discounted.length ? <ul className="mt-3 list-none divide-y divide-green-100 p-0">
          {discounted.map((item) => <li className="flex flex-wrap items-center justify-between gap-2 py-3" key={item.id}>
            <div><p className="font-bold">{item.name}</p><p className="text-sm">{money(item.selling_price)} <del className="text-gray-500">{money(item.mrp)}</del></p></div>
            <div className="flex items-center gap-3 text-sm font-semibold text-green-800">
              <Link className="underline" href={'/bodhimart/seller/products/' + encodeURIComponent(item.id)}>Edit listing</Link>
              <Link className="underline" href={'/bodhimart/products/' + encodeURIComponent(item.product_id)}>Public product page</Link>
            </div>
          </li>)}
        </ul> : <p className="seller-subtitle">You have no active discounts. Set your selling price below the MRP to list an offer.</p>}
        <Link className="seller-contact mt-4" href="/bodhimart/seller/products">Manage listing prices</Link>
      </section>
    </main>
  );
}
