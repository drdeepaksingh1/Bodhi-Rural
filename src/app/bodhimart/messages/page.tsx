import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { uuidPattern } from '../../../lib/bodhimart/razorpay';
import OrderChat from '../OrderChat';

export default async function BuyerMessages({ searchParams }: { searchParams: Promise<{ order?: string; package?: string; thread?: string; result?: string }> }) {
  const { order, package: pack, thread, result } = await searchParams;
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.is_anonymous) {
    const destination = order && uuidPattern.test(order)
      ? '/bodhimart/messages?order=' + order + (thread === 'delivery' ? '&thread=delivery' : '')
      : '/bodhimart/orders';
    redirect('/login?account=buyer&redirect=' + encodeURIComponent(destination));
  }
  const owned = order && uuidPattern.test(order)
    ? await client.from('marketplace_orders').select('id,order_number').eq('id', order).eq('customer_user_id', user.id).maybeSingle()
    : null;
  const packages = owned?.data ? await client.from('marketplace_seller_orders').select('id,seller_order_number,status')
    .eq('order_id', owned.data.id).order('id') : null;
  return <main className="mx-auto min-h-[65vh] max-w-5xl space-y-4 bg-[#f5f8f4] p-4 sm:p-6">
    <Link href={owned?.data ? '/bodhimart/orders/' + owned.data.id : '/bodhimart/orders'} className="text-sm font-semibold text-green-800 underline">Back to order details</Link>
    <h1 className="text-2xl font-extrabold text-green-950">Order chat</h1>
    {owned?.data && packages && !packages.error ?
      <OrderChat client={client} userId={user.id} packages={packages.data ?? []} selectedId={pack} buyerOrderId={owned.data.id}
        coordination={thread === 'delivery'} failed={Boolean(result)} /> :
      <p>Open one of your BodhiMart orders to start a conversation.</p>}
  </main>;
}
