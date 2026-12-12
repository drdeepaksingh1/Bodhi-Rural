import { linkPattern, paymentDatabase, razorpayRequest, uuidPattern, verifyCapturedLink, type PaymentLink, type RazorpayConfig } from './razorpay';

export type Ad = {
  id: string; seller_id: string; product_id: string; budget_paise: number; days: number;
  link_id: string | null; status: string; ends_at: string | null;
};

export async function readAd(config: RazorpayConfig, id: string, sellerId?: string) {
  if (!uuidPattern.test(id)) return null;
  const db = paymentDatabase(config);
  let query = db.from('bodhimart_seller_ads').select('id,seller_id,product_id,budget_paise,days,link_id,status,ends_at').eq('id', id);
  if (sellerId) query = query.eq('seller_id', sellerId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data as Ad | null;
}

export async function syncAdPayment(config: RazorpayConfig, ad: Ad, start: boolean, webhookLinkId?: string) {
  if (ad.status !== 'APPROVED') return null;
  const db = paymentDatabase(config);
  const reference = 'ad_' + ad.id;
  const amount = Number(ad.budget_paise);
  const findLink = async () => {
    const { payment_links } = await razorpayRequest<{ payment_links: PaymentLink[] }>(
      config, 'payment_links?reference_id=' + encodeURIComponent(reference),
    );
    return payment_links?.find((link) => link.reference_id === reference);
  };

  const knownLink = ad.link_id ?? webhookLinkId;
  if (knownLink && !linkPattern.test(knownLink)) throw new Error('Unexpected ad payment link');
  let link = knownLink ? await razorpayRequest<PaymentLink>(config, 'payment_links/' + knownLink) : await findLink();
  if (!link && start) {
    try {
      link = await razorpayRequest<PaymentLink>(config, 'payment_links', {
        amount, currency: 'INR', accept_partial: false, reference_id: reference,
        description: 'BodhiMart sponsored listing for ' + ad.days + ' days',
        expire_by: Math.floor(Date.now() / 1000) + 3600,
        notify: { sms: false, email: false }, reminder_enable: false,
        callback_url: config.returnOrigin + '/bodhimart/seller/ads', callback_method: 'get',
      });
    } catch (error) {
      link = await findLink();
      if (!link) throw error;
    }
  }
  if (!link) return null;
  if (!linkPattern.test(link.id) || (knownLink && link.id !== knownLink) || link.reference_id !== reference ||
    link.currency !== 'INR' || link.amount !== amount) throw new Error('Unexpected ad payment details');

  let update: Record<string, string> = { link_id: link.id };
  let url: string | null = null;
  if (link.status === 'paid') {
    const paymentId = await verifyCapturedLink(config, link, amount);
    const now = Date.now();
    update = { ...update, payment_id: paymentId, status: 'ACTIVE', starts_at: new Date(now).toISOString(),
      ends_at: new Date(now + ad.days * 86400000).toISOString() };
  } else if (['expired','cancelled'].includes(link.status) && link.amount_paid === 0) {
    update.status = 'EXPIRED';
  } else if (link.status === 'created' && link.amount_paid === 0) {
    const checkout = new URL(link.short_url);
    if (checkout.protocol !== 'https:' || checkout.hostname !== 'rzp.io' || checkout.port || checkout.username || checkout.password) {
      throw new Error('Unexpected ad checkout URL');
    }
    if (start) url = checkout.toString();
  } else {
    throw new Error('Ad payment requires review');
  }

  const { data, error } = await db.from('bodhimart_seller_ads').update(update)
    .eq('id', ad.id).eq('status', 'APPROVED').select('id').maybeSingle();
  if (error) throw error;
  return data ? url : null;
}
