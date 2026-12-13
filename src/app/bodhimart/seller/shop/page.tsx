import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Copy } from '../../language';
import { getSellerWorkspace } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';
import ShopProfileForm from './ShopProfileForm';

const shopRoute = '/bodhimart/seller/shop';

async function saveShop(form: FormData) {
  'use server';
  const workspace = await getSellerWorkspace();
  if (!workspace) redirect('/login?account=seller&redirect=' + encodeURIComponent(shopRoute));
  const text = (key: string) => String(form.get(key) ?? '').trim();
  const coordinates = ['latitude', 'longitude', 'accuracy'].map((key) => text(key));
  if (coordinates.some((value) => value) && coordinates.some((value) => !value || !Number.isFinite(Number(value)))) {
    redirect(shopRoute + '?result=invalid');
  }
  const [lat, lon, accuracy] = coordinates.map((value) => value ? Number(value) : null);
  const { error } = await workspace.client.rpc('bodhimart_update_seller_shop', {
    p_seller: workspace.seller.id, p_shop_name: text('shopName'), p_mobile: text('mobile'),
    p_email: text('email'), p_address: text('address'), p_lat: lat, p_lon: lon, p_accuracy: accuracy,
  });
  const result = !error ? 'saved'
    : error.message.startsWith('Capture your shop GPS again') ? 'location'
    : error.code === '22023' ? 'invalid' : 'error';
  redirect(shopRoute + '?result=' + result);
}

export default async function SellerShopPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const { client, seller } = workspace;
  const [{ result }, { data: locationSaved }] = await Promise.all([
    searchParams,
    client.rpc('bodhimart_seller_has_pickup_point', { p_seller: seller.id }),
  ]);
  const details = [
    ['Seller ID', 'विक्रेता आईडी', seller.seller_id],
    ['Owner', 'मालिक', seller.owner_name],
    ['Business type', 'व्यवसाय का प्रकार', seller.business_type],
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
        {result === 'saved' && <p role="status" className="mt-3 rounded-lg bg-green-50 p-3"><Copy en="Shop profile saved." hi="दुकान की प्रोफ़ाइल सहेज दी गई है।" /></p>}
        {result === 'location' && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3"><Copy en="Capture your shop GPS again when changing the pickup address." hi="पिकअप पता बदलने पर दुकान का जीपीएस फिर से लें।" /></p>}
        {result === 'invalid' && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3"><Copy en="Check the shop details and GPS accuracy, then try again." hi="दुकान की जानकारी और जीपीएस की सटीकता जाँचकर फिर कोशिश करें।" /></p>}
        {result === 'error' && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3"><Copy en="The profile could not be saved. Please try again." hi="प्रोफ़ाइल सहेजी नहीं जा सकी। फिर कोशिश करें।" /></p>}
        <ShopProfileForm shop={seller} locationSaved={typeof locationSaved === 'boolean' ? locationSaved : null} save={saveShop} />
        <div className="mt-5 flex flex-wrap gap-2">
          <Link className="seller-contact" href="/bodhimart/seller/help"><Copy en="Get profile help" hi="प्रोफ़ाइल सहायता लें" /></Link>
          <Link className="seller-contact" href="/bodhimart/account/mobile?from=seller"><Copy en="Mobile sign-in" hi="मोबाइल लॉगिन" /></Link>
        </div>
      </section>
    </main>
  );
}
