'use server';

import { redirect } from 'next/navigation';
import { getSellerWorkspace } from './workspace-data';
import { partnerServices } from './service-types';
import { getRazorpayConfig, uuidPattern } from '../../../lib/bodhimart/razorpay';
import { readAd, syncAdPayment } from '../../../lib/bodhimart/seller-ads';

const ads = '/bodhimart/seller/ads';
const partners = '/bodhimart/seller/partners';
const sellerLogin = '/login?account=seller&redirect=';

export async function requestAd(form: FormData) {
  const workspace = await getSellerWorkspace();
  if (!workspace) redirect(sellerLogin + encodeURIComponent(ads));
  const product = String(form.get('product') ?? '');
  const budget = String(form.get('budget') ?? '');
  const days = Number(form.get('days'));
  if (!uuidPattern.test(product) || !/^\d{3,5}$/.test(budget) || Number(budget) < 100 ||
    Number(budget) > 50000 || ![7,14,30].includes(days)) redirect(ads + '?result=invalid');

  const { count, error: checkError } = await workspace.client.from('bodhimart_seller_ads')
    .select('id', { count: 'exact', head: true }).eq('seller_id', workspace.seller.id)
    .eq('product_id', product).eq('status', 'ACTIVE').gt('ends_at', new Date().toISOString());
  if (checkError || count) redirect(ads + '?result=exists');
  const { error } = await workspace.client.from('bodhimart_seller_ads').insert({
    seller_id: workspace.seller.id, product_id: product, budget_paise: Number(budget) * 100, days,
  });
  redirect(ads + '?result=' + (error?.code === '23505' ? 'exists' : error ? 'failed' : 'requested'));
}

export async function fundAd(form: FormData) {
  const workspace = await getSellerWorkspace();
  if (!workspace) redirect(sellerLogin + encodeURIComponent(ads));
  const config = getRazorpayConfig();
  if (!config) redirect(ads + '?result=unavailable');
  const start = form.get('action') === 'start';
  let target = ads + '?result=checked';
  try {
    const ad = await readAd(config, String(form.get('id') ?? ''), workspace.seller.id);
    if (ad?.status === 'APPROVED') {
      if (start) {
        const { data, error } = await workspace.client.from('marketplace_products').select('id,marketplace_inventory(available_quantity)')
          .eq('seller_id', workspace.seller.id).eq('id', ad.product_id).eq('status', 'ACTIVE').maybeSingle();
        type Stock = { available_quantity: number };
        const stock = data?.marketplace_inventory as Stock | Stock[] | undefined;
        const quantity = Array.isArray(stock) ? stock[0]?.available_quantity : stock?.available_quantity;
        if (error || Number(quantity ?? 0) < 1) throw new Error('Listing must be active and in stock');
      }
      target = await syncAdPayment(config, ad, start) ?? target;
    }
  } catch {
    target = ads + '?result=payment';
  }
  redirect(target);
}

export async function requestPartnerService(form: FormData) {
  const workspace = await getSellerWorkspace();
  if (!workspace) redirect(sellerLogin + encodeURIComponent(partners));
  const service = String(form.get('service') ?? '');
  const details = String(form.get('details') ?? '').trim();
  if (!Object.hasOwn(partnerServices, service) || !details || details.length > 1500) redirect(partners + '?result=invalid');
  const { error } = await workspace.client.from('bodhimart_partner_requests')
    .insert({ seller_id: workspace.seller.id, service, details });
  redirect(partners + '?result=' + (error ? 'failed' : 'requested'));
}
