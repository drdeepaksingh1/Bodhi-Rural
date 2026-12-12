import Link from 'next/link';
import { Copy } from '../../language';
import { getSellerWorkspace } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';

export default async function SellerShopPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const { seller } = workspace;
  const details = [
    ['Seller ID', 'विक्रेता आईडी', seller.seller_id],
    ['Owner', 'मालिक', seller.owner_name],
    ['Business type', 'व्यवसाय का प्रकार', seller.business_type],
    ['Contact email', 'संपर्क ईमेल', seller.email],
    ['Contact number', 'संपर्क नंबर', seller.mobile],
    ['Shop address', 'दुकान का पता', seller.address],
  ] as const;
  return (
    <main className="seller-main">
      <header className="seller-panel">
        <h1 className="seller-title"><Copy en="Seller Profile" hi="विक्रेता प्रोफ़ाइल" /></h1>
        <p className="seller-subtitle break-words">{seller.shop_name}</p>
      </header>
      <section className="seller-panel">
        <h2 className="text-lg font-extrabold"><Copy en="Shop details" hi="दुकान की जानकारी" /></h2>
        <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
          {details.map(([en, hi, value]) => <div key={en}><dt className="font-semibold text-[#53665a]"><Copy en={en} hi={hi} /></dt><dd className="mt-1 break-words">{value || '—'}</dd></div>)}
          <div><dt className="font-semibold text-[#53665a]"><Copy en="Account status" hi="खाते की स्थिति" /></dt><dd className="mt-1 font-semibold text-green-800"><Copy en="Active" hi="सक्रिय" /></dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link className="seller-contact" href="/bodhimart/seller/help"><Copy en="Request a profile change" hi="प्रोफ़ाइल में बदलाव का अनुरोध करें" /></Link>
          <Link className="seller-contact" href="/bodhimart/account/mobile?from=seller"><Copy en="Mobile sign-in" hi="मोबाइल लॉगिन" /></Link>
        </div>
      </section>
    </main>
  );
}
