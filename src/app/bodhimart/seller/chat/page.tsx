import OrderChat from '../../OrderChat';
import { getSellerWorkspace } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';
import { uuidPattern } from '../../../../lib/bodhimart/razorpay';

export default async function SellerChat({ searchParams }: { searchParams: Promise<{ package?: string; thread?: string; result?: string }> }) {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const { package: pack, thread, result } = await searchParams;
  const columns = 'id,seller_order_number,status';
  const { client, seller, userId } = workspace;
  const [recent, requested] = await Promise.all([
    client.from('marketplace_seller_orders').select(columns).eq('seller_id', seller.id)
      .order('created_at', { ascending: false }).limit(60),
    pack && uuidPattern.test(pack) ? client.from('marketplace_seller_orders').select(columns)
      .eq('id', pack).eq('seller_id', seller.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const packages = recent.data ?? [];
  if (requested.data && !packages.some(({ id }) => id === requested.data?.id)) packages.unshift(requested.data);
  return <main className="seller-main">
    <header className="seller-panel"><h1 className="seller-title">Order chat</h1><p className="seller-subtitle">Message your buyer or coordinate an order with its assigned delivery partner.</p></header>
    {recent.error ? <p role="alert">Order conversations could not be loaded.</p> :
      <OrderChat client={client} userId={userId} packages={packages} selectedId={pack} coordination={thread === 'delivery'} failed={Boolean(result)} />}
  </main>;
}
