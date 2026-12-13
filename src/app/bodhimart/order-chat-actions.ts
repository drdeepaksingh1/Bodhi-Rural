'use server';

import { redirect } from 'next/navigation';
import { createClient } from '../../lib/supabase/server';
import { uuidPattern } from '../../lib/bodhimart/razorpay';

export async function sendOrderMessage(form: FormData) {
  const view = form.get('view');
  const buyer = view === 'buyer';
  const courier = view === 'delivery';
  const pack = String(form.get('package') ?? '');
  const order = String(form.get('order') ?? '');
  const body = String(form.get('body') ?? '').trim();
  const target = courier ? '/bodhimart/delivery/messages' : buyer ? '/bodhimart/messages' : '/bodhimart/seller/chat';
  const audience = courier || form.get('thread') === 'delivery' ? 'delivery' : 'buyer_seller';
  const validOrder = buyer ? uuidPattern.test(order) : !courier || (order.length > 0 && order.length <= 80);
  const params = new URLSearchParams();
  if (uuidPattern.test(pack)) params.set('package', pack);
  if ((buyer || courier) && validOrder) params.set('order', order);
  if (!courier && audience === 'delivery') params.set('thread', 'delivery');
  if (!uuidPattern.test(pack) || !body || body.length > 1500 || !validOrder) {
    params.set('result', 'invalid');
    redirect(target + '?' + params.toString());
  }
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.is_anonymous) {
    redirect('/login?account=' + (courier ? 'delivery' : buyer ? 'buyer' : 'seller') + '&redirect=' + encodeURIComponent(target + '?' + params.toString()));
  }
  const { error } = await client.from('bodhimart_order_messages').insert({ seller_order_id: pack, body, audience });
  if (error) params.set('result', 'failed');
  redirect(target + '?' + params.toString());
}
