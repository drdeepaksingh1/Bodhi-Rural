import { createHmac, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const linkPattern = /^plink_[A-Za-z0-9]+$/;
const paymentPattern = /^pay_[A-Za-z0-9]+$/;
const productionDatabase = 'ddsvokqqwkkjlzcuoimi.supabase.co';

type Attempt = {
  id: string;
  order_id: string;
  amount_paise: number;
  expires_at: number;
  state: 'CREATING' | 'OPEN' | 'CLOSED' | 'PAID';
  link_id: string | null;
};
export type PaymentLink = {
  id: string;
  reference_id: string;
  currency: string;
  amount: number;
  amount_paid: number;
  status: string;
  short_url: string;
  order_id: string;
  payments?: { payment_id: string; amount: number; status: string }[] | null;
};
type Payment = {
  id: string;
  order_id: string;
  amount: number;
  amount_refunded: number;
  currency: string;
  status: string;
  captured: boolean;
};

export function getRazorpayConfig() {
  const {
    BODHIMART_RAZORPAY_MODE: mode,
    BODHIMART_RAZORPAY_KEY_ID: keyId,
    BODHIMART_RAZORPAY_KEY_SECRET: keySecret,
    BODHIMART_RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    BODHIMART_RAZORPAY_RETURN_ORIGIN: returnOrigin,
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  } = process.env;
  if ((mode !== 'test' && mode !== 'live') || !keyId?.startsWith('rzp_' + mode + '_')
    || !keySecret || !webhookSecret || !returnOrigin || !supabaseUrl || !serviceKey) return null;

  const callback = new URL(returnOrigin);
  if (callback.protocol !== 'https:' || callback.origin !== returnOrigin) return null;
  const databaseHost = new URL(supabaseUrl).hostname;
  if (mode === 'test' && databaseHost === productionDatabase) return null;
  if (mode === 'live' && (databaseHost !== productionDatabase || callback.origin !== 'https://www.brlps.co.in')) return null;

  return { keyId, keySecret, webhookSecret, returnOrigin, supabaseUrl, serviceKey };
}

export type RazorpayConfig = NonNullable<ReturnType<typeof getRazorpayConfig>>;

export function paymentDatabase(config: RazorpayConfig) {
  return createClient(config.supabaseUrl, config.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type Database = ReturnType<typeof paymentDatabase>;

export function verifyRazorpayWebhook(body: Buffer, signature: string | null, secret: string) {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

export async function readAttempt(db: Database, orderId: string) {
  const { data, error } = await db.from('bodhimart_razorpay_attempts')
    .select('*').eq('order_id', orderId).neq('state', 'CLOSED').maybeSingle();
  if (error) throw error;
  return data as Attempt | null;
}

export async function claimAttempt(db: Database, orderId: string, buyerId: string) {
  const { data, error } = await db.rpc('bodhimart_claim_razorpay_attempt', {
    p_order_id: orderId, p_buyer_id: buyerId,
  });
  if (error) throw error;
  const result = Array.isArray(data) ? data[0] : data;
  return (result?.id ? result : null) as Attempt | null;
}

export async function razorpayRequest<T>(config: RazorpayConfig, path: string, body?: object): Promise<T> {
  const credentials = Buffer.from(config.keyId + ':' + config.keySecret).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Basic ' + credentials, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error('Razorpay returned HTTP ' + response.status);
  return await response.json() as T;
}

export async function verifyCapturedPayment(config: RazorpayConfig, paymentId: string, amount: number, providerOrder?: string) {
  if (!paymentPattern.test(paymentId)) throw new Error('Unexpected payment reference');
  const payment = await razorpayRequest<Payment>(config, 'payments/' + paymentId);
  return payment.id === paymentId && (!providerOrder || payment.order_id === providerOrder) &&
    payment.amount === amount && payment.currency === 'INR' &&
    payment.captured && payment.status === 'captured' && payment.amount_refunded === 0;
}

export async function verifyCapturedLink(config: RazorpayConfig, link: PaymentLink, amount: number) {
  const captured = link.payments?.filter((payment) => payment.status === 'captured') ?? [];
  const [entry] = captured;
  if (link.status !== 'paid' || link.amount_paid !== amount || captured.length !== 1 ||
    entry.amount !== amount || !link.order_id || !await verifyCapturedPayment(config, entry.payment_id, amount, link.order_id)) {
    throw new Error('Razorpay capture verification failed');
  }
  return entry.payment_id;
}

async function updateAttempt(
  db: Database, attempt: Attempt, state: Attempt['state'], linkId: string | null, paymentId: string | null = null,
) {
  const { data, error } = await db.rpc('bodhimart_update_razorpay_attempt', {
    p_attempt_id: attempt.id,
    p_state: state,
    p_amount_paise: attempt.amount_paise,
    p_link_id: linkId,
    p_payment_id: paymentId,
  });
  if (error) throw error;
  const result = Array.isArray(data) ? data[0] : data;
  return (result?.id ? result : null) as Attempt | null;
}

export async function reconcileAttempt(
  db: Database, config: RazorpayConfig, attempt: Attempt, action: 'start' | 'refresh' | 'cancel', orderNumber: string,
): Promise<{ state: string; url?: string }> {
  if (attempt.state === 'PAID') return { state: 'paid' };
  if (attempt.state === 'CLOSED') return { state: 'available' };

  const findLink = async () => {
    const result = await razorpayRequest<{ payment_links: PaymentLink[] }>(
      config, 'payment_links?reference_id=' + encodeURIComponent(attempt.id),
    );
    return result.payment_links?.find((link) => link.reference_id === attempt.id);
  };

  let link = attempt.link_id
    ? await razorpayRequest<PaymentLink>(config, 'payment_links/' + attempt.link_id)
    : await findLink();
  if (!link && action === 'start' && attempt.expires_at > Date.now() / 1000) {
    try {
      link = await razorpayRequest<PaymentLink>(config, 'payment_links', {
        amount: attempt.amount_paise,
        currency: 'INR',
        accept_partial: false,
        reference_id: attempt.id,
        description: 'BodhiMart order ' + orderNumber,
        expire_by: attempt.expires_at,
        notify: { sms: false, email: false },
        reminder_enable: false,
        callback_url: config.returnOrigin + '/bodhimart/orders/' + attempt.order_id,
        callback_method: 'get',
      });
    } catch (error) {
      // The provider might already have created the link. Reuse its unique
      // reference instead of issuing a different payable link on retry.
      link = await findLink();
      if (!link) throw error;
    }
  }
  if (!link) {
    if (attempt.expires_at < Date.now() / 1000) {
      const closed = await updateAttempt(db, attempt, 'CLOSED', null);
      if (closed?.state === 'CLOSED') return { state: 'available' };
    }
    return { state: 'creating' };
  }

  const validLink = (candidate: PaymentLink) => linkPattern.test(candidate.id)
    && (!attempt.link_id || candidate.id === attempt.link_id)
    && candidate.reference_id === attempt.id && candidate.currency === 'INR'
    && candidate.amount === attempt.amount_paise;
  if (!validLink(link)) throw new Error('Unexpected Razorpay payment link');

  if (action === 'cancel' && link.status === 'created') {
    const path = 'payment_links/' + link.id;
    try {
      link = await razorpayRequest<PaymentLink>(config, path + '/cancel', {});
    } catch {
      // A payment may have finished while the buyer was closing the link.
      link = await razorpayRequest<PaymentLink>(config, path);
    }
    if (!validLink(link)) throw new Error('Unexpected Razorpay payment link after cancellation');
  }

  if (link.status === 'paid' && link.amount_paid === attempt.amount_paise) {
    const paymentId = await verifyCapturedLink(config, link, attempt.amount_paise);
    const paid = await updateAttempt(db, attempt, 'PAID', link.id, paymentId);
    if (paid?.state !== 'PAID') throw new Error('Verified capture requires order reconciliation');
    return { state: 'paid' };
  }

  if ((link.status === 'expired' || link.status === 'cancelled') && link.amount_paid === 0) {
    const closed = await updateAttempt(db, attempt, 'CLOSED', link.id);
    return { state: closed?.state === 'PAID' ? 'paid' : 'available' };
  }

  if (link.status !== 'created' || link.amount_paid !== 0) throw new Error('Unexpected Razorpay payment state');
  const url = new URL(link.short_url);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hostname !== 'rzp.io') {
    throw new Error('Unexpected Razorpay checkout URL');
  }
  const saved = await updateAttempt(db, attempt, 'OPEN', link.id);
  if (saved?.state === 'PAID') return { state: 'paid' };
  if (saved?.state === 'CLOSED') return { state: 'available' };
  if (!saved) return { state: 'unavailable' };
  return { state: 'open', ...(action === 'start' ? { url: url.toString() } : {}) };
}
