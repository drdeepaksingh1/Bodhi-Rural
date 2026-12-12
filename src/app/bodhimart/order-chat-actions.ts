'use server';

import { redirect } from 'next/navigation';
import { createClient } from '../../lib/supabase/server';
import { uuidPattern } from '../../lib/bodhimart/razorpay';

export async function sendOrderMessage(form: FormData) {
  const buyer = form.get('view') === 'buyer';
  const pack = String(form.get('package') ?? '');
  const order = String(form.get('order') ?? '');
  const body = String(form.get('body') ?? '').trim();
  const target = buyer ? '/bodhimart/messages' : '/bodhimart/seller/chat';
  const params = new URLSearchParams();
  if (uuidPattern.test(pack)) params.set('package', pack);
  if (buyer && uuidPattern.test(order)) params.set('order', order);
  if (!uuidPattern.test(pack) || !body || body.length > 1500 || (buyer && !uuidPattern.test(order))) {
    params.set('result', 'invalid');
    redirect(target + '?' + params.toString());
  }
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.is_anonymous) {
    redirect('/login?account=' + (buyer ? 'buyer' : 'seller') + '&redirect=' + encodeURIComponent(target + '?' + params.toString()));
  }
  const { error } = await client.from('bodhimart_order_messages').insert({ seller_order_id: pack, body });
  if (error) params.set('result', 'failed');
  redirect(target + '?' + params.toString());
}
