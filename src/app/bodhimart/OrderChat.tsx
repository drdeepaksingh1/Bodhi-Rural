import Link from 'next/link';
import type { createClient } from '../../lib/supabase/server';
import { sendOrderMessage } from './order-chat-actions';
import ChatRefresh from './ChatRefresh';

type Shipment = { id: string; seller_order_number: string | null; status: string };

export default async function OrderChat({ client, userId, packages, selectedId, buyerOrderId, failed }: {
  client: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  packages: Shipment[];
  selectedId?: string;
  buyerOrderId?: string;
  failed?: boolean;
}) {
  const target = buyerOrderId ? '/bodhimart/messages' : '/bodhimart/seller/chat';
  const selected = selectedId ? packages.find(({ id }) => id === selectedId) : packages[0];
  const lookup = selected
    ? await client.from('bodhimart_order_messages').select('id,sender_id,body,created_at')
        .eq('seller_order_id', selected.id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100)
    : null;
  const messages = (lookup?.data ?? []).slice().reverse();
  const otherParty = buyerOrderId ? 'Seller' : 'Buyer';

  return (
    <div className="grid gap-3 md:grid-cols-[14rem_minmax(0,1fr)]">
      <section className="rounded-xl border border-green-100 bg-white p-4">
        <h2 className="font-bold">Order conversations</h2>
        {packages.length ? <ul className="mt-3 list-none space-y-1 p-0">
          {packages.map((pack) => {
            const params = new URLSearchParams({ package: pack.id });
            if (buyerOrderId) params.set('order', buyerOrderId);
            return <li key={pack.id}><Link href={target + '?' + params.toString()} aria-current={selected?.id === pack.id ? 'page' : undefined}
              className={'block rounded-lg p-2 text-sm font-semibold ' + (selected?.id === pack.id ? 'bg-green-100 text-green-900' : 'hover:bg-green-50')}>
              {pack.seller_order_number ?? pack.id.slice(0, 8)}
            </Link></li>;
          })}
        </ul> : <p className="mt-3 text-sm text-slate-600">Conversations open after an order is placed.</p>}
      </section>
      <section className="min-w-0 rounded-xl border border-green-100 bg-white p-4">
        <h2 className="font-bold">{selected ? 'Order ' + (selected.seller_order_number ?? selected.id.slice(0, 8)) : 'Order messages'}</h2>
        {failed && <p className="mt-2 text-sm text-red-800" role="alert">Message could not be sent. Check the order and try again.</p>}
        {!selected ? <p className="mt-2 text-sm text-slate-600">Select an order you’re part of.</p> :
          lookup?.error ? <p className="mt-2 text-sm text-red-800" role="alert">Messages could not be loaded.</p> : <>
            <ChatRefresh />
            <ol aria-label="Order conversation" className="my-3 max-h-[28rem] list-none space-y-2 overflow-y-auto p-0">
              {messages.length ? messages.map((message) => {
                const own = message.sender_id === userId;
                return <li key={message.id} className={'w-fit max-w-full rounded-xl p-3 text-sm ' + (own ? 'ml-auto bg-green-100' : 'bg-slate-100')}>
                  <p className="mb-1 text-xs font-bold">{own ? 'You' : otherParty} · {new Date(message.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</p>
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                </li>;
              }) : <li className="text-sm text-slate-600">No messages yet.</li>}
            </ol>
            <form action={sendOrderMessage} className="space-y-2">
              <input type="hidden" name="package" value={selected.id} />
              <input type="hidden" name="view" value={buyerOrderId ? 'buyer' : 'seller'} />
              {buyerOrderId && <input type="hidden" name="order" value={buyerOrderId} />}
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
