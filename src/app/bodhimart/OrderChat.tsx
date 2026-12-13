import Link from 'next/link';
import type { createClient } from '../../lib/supabase/server';
import { sendOrderMessage } from './order-chat-actions';
import ChatRefresh from './ChatRefresh';
import { Copy } from './language';

type Shipment = {
  id: string; seller_order_number: string | null; status: string;
  shop_name?: string; shop_address?: string | null; pickup_latitude?: number | null; pickup_longitude?: number | null;
};
type Message = { id: string; sender_id: string; body: string; created_at: string; sender_role?: 'buyer' | 'seller' | 'delivery' };

export default async function OrderChat({ client, userId, packages, selectedId, buyerOrderId, deliveryOrder, coordination, failed }: {
  client: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  packages: Shipment[];
  selectedId?: string;
  buyerOrderId?: string;
  deliveryOrder?: string;
  coordination?: boolean;
  failed?: boolean;
}) {
  const target = deliveryOrder ? '/bodhimart/delivery/messages' : buyerOrderId ? '/bodhimart/messages' : '/bodhimart/seller/chat';
  const shared = Boolean(deliveryOrder || coordination);
  const selected = selectedId ? packages.find(({ id }) => id === selectedId) : packages[0];
  const lookup = selected
    ? shared
      ? await client.rpc('bodhimart_delivery_chat_messages', { p_package: selected.id })
      : await client.from('bodhimart_order_messages').select('id,sender_id,body,created_at')
          .eq('seller_order_id', selected.id).eq('audience', 'buyer_seller')
          .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100)
    : null;
  const messages = ((lookup?.data ?? []) as Message[]).slice().reverse();
  const otherParty = buyerOrderId ? 'Seller' : 'Buyer';
  const pickup = deliveryOrder && selected && typeof selected.pickup_latitude === 'number' && typeof selected.pickup_longitude === 'number'
    ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(selected.pickup_latitude + ',' + selected.pickup_longitude)
    : null;

  function threadHref(id: string, deliveryThread: boolean) {
    const params = new URLSearchParams({ package: id });
    const order = buyerOrderId ?? deliveryOrder;
    if (order) params.set('order', order);
    if (deliveryThread && !deliveryOrder) params.set('thread', 'delivery');
    return target + '?' + params.toString();
  }

  return (
    <div className="grid gap-3 md:grid-cols-[14rem_minmax(0,1fr)]">
      <section className="rounded-xl border border-green-100 bg-white p-4">
        <h2 className="font-bold">Order conversations</h2>
        {packages.length ? <ul className="mt-3 list-none space-y-1 p-0">
          {packages.map((pack) => (
            <li key={pack.id}><Link href={threadHref(pack.id, shared)} aria-current={selected?.id === pack.id ? 'page' : undefined}
              className={'block rounded-lg p-2 text-sm font-semibold ' + (selected?.id === pack.id ? 'bg-green-100 text-green-900' : 'hover:bg-green-50')}>
              {pack.shop_name ?? pack.seller_order_number ?? pack.id.slice(0, 8)}
            </Link></li>
          ))}
        </ul> : <p className="mt-3 text-sm text-slate-600">Conversations open after an order is placed.</p>}
      </section>
      <section className="min-w-0 rounded-xl border border-green-100 bg-white p-4">
        <h2 className="font-bold">{selected ? 'Order ' + (selected.seller_order_number ?? selected.id.slice(0, 8)) : 'Order messages'}</h2>
        {selected && !deliveryOrder && <nav className="my-3 flex flex-wrap gap-2 text-sm font-semibold" aria-label="Order chat type">
          <Link className="rounded-lg border border-green-200 px-3 py-2 aria-[current=page]:bg-green-100"
            href={threadHref(selected.id, false)} aria-current={!shared ? 'page' : undefined}><Copy en="Buyer and seller" hi="खरीदार और विक्रेता" /></Link>
          <Link className="rounded-lg border border-green-200 px-3 py-2 aria-[current=page]:bg-green-100"
            href={threadHref(selected.id, true)} aria-current={shared ? 'page' : undefined}><Copy en="Delivery coordination" hi="डिलीवरी समन्वय" /></Link>
        </nav>}
        {deliveryOrder && selected && <div className="my-3 rounded-lg bg-green-50 p-3 text-sm">
          <p className="font-semibold">{selected.shop_name}</p>
          {selected.shop_address && <p>{selected.shop_address}</p>}
          {pickup && <a href={pickup} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-green-800 underline">
            <Copy en="Get pickup directions" hi="पिकअप का रास्ता देखें" />
          </a>}
        </div>}
        {shared && selected && <p className="mt-2 text-sm text-slate-700">
          <Copy en="The buyer, seller, and assigned delivery partner can read messages here." hi="यहाँ खरीदार, विक्रेता और नियुक्त डिलीवरी पार्टनर संदेश पढ़ सकते हैं।" />
        </p>}
        {failed && <p className="mt-2 text-sm text-red-800" role="alert">Message could not be sent. Check the order and try again.</p>}
        {!selected ? <p className="mt-2 text-sm text-slate-600">Select an order you’re part of.</p> :
          lookup?.error ? <p className="mt-2 text-sm text-red-800" role="alert">Messages could not be loaded.</p> : <>
            <ChatRefresh />
            <ol aria-label="Order conversation" className="my-3 max-h-[28rem] list-none space-y-2 overflow-y-auto p-0">
              {messages.length ? messages.map((message) => {
                const own = message.sender_id === userId;
                return <li key={message.id} className={'w-fit max-w-full rounded-xl p-3 text-sm ' + (own ? 'ml-auto bg-green-100' : 'bg-slate-100')}>
                  <p className="mb-1 text-xs font-bold">{own ? 'You' : message.sender_role === 'delivery' ? 'Delivery partner'
                    : message.sender_role === 'seller' ? 'Seller' : message.sender_role === 'buyer' ? 'Buyer' : otherParty} · {new Date(message.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</p>
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                </li>;
              }) : <li className="text-sm text-slate-600">No messages yet.</li>}
            </ol>
            <form action={sendOrderMessage} className="space-y-2">
              <input type="hidden" name="package" value={selected.id} />
              <input type="hidden" name="view" value={deliveryOrder ? 'delivery' : buyerOrderId ? 'buyer' : 'seller'} />
              {(buyerOrderId || deliveryOrder) && <input type="hidden" name="order" value={buyerOrderId ?? deliveryOrder} />}
              {shared && <input type="hidden" name="thread" value="delivery" />}
              <label className="block text-sm font-bold">Message
                <textarea name="body" maxLength={1500} rows={3} required className="mt-1 block w-full rounded-lg border p-2 font-normal" />
              </label>
              <button className="seller-contact rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Send message</button>
            </form>
          </>}
      </section>
    </div>
  );
}
