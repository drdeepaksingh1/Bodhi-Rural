import { timingSafeEqual } from 'node:crypto';
import { getRazorpayConfig, paymentDatabase, verifyCapturedPayment } from './razorpay';

export const fundAccountPattern = /^fa_[A-Za-z0-9]{5,64}$/;
const payoutPattern = /^pout_[A-Za-z0-9]+$/;

export function getPayoutConfig() {
  const collections = getRazorpayConfig();
  const {
    BODHIMART_PAYOUTS_LIVE: live, BODHIMART_PAYOUTS_KEY_ID: keyId,
    BODHIMART_PAYOUTS_KEY_SECRET: keySecret, BODHIMART_PAYOUTS_ACCOUNT_NUMBER: account,
    BODHIMART_PAYOUTS_MAX_PAISE: limit, CRON_SECRET: cronSecret, VERCEL_ENV: environment,
  } = process.env;
  const maxPaise = Number(limit);
  if (live !== 'enabled' || environment !== 'production' || !collections?.keyId.startsWith('rzp_live_') ||
    !keyId?.startsWith('rzp_live_') || !keySecret || !account || !/^\d{8,24}$/.test(account) ||
    !Number.isSafeInteger(maxPaise) || maxPaise < 100 || maxPaise > 100000000 ||
    !cronSecret || cronSecret.length < 16) return null;
  return { collections, keyId, keySecret, account, maxPaise };
}

type Config = NonNullable<ReturnType<typeof getPayoutConfig>>;
type Ledger = {
  id: string; fund_account_id: string; buyer_payment_id: string;
  buyer_amount_paise: number; amount_paise: number; provider_payout_id: string | null; state: string;
};
type ProviderPayout = {
  id: string; amount: number; currency: string; fund_account_id: string;
  reference_id: string; status: string;
};

async function payoutRequest<T>(config: Pick<Config, 'keyId' | 'keySecret'>, path: string, body?: object, key?: string) {
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Basic ' + Buffer.from(config.keyId + ':' + config.keySecret).toString('base64'),
      'Content-Type': 'application/json',
      ...(key ? { 'X-Payout-Idempotency': key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error('Payout provider returned HTTP ' + response.status);
  return await response.json() as T;
}

export function verifyCronAuthorization(header: string | null, secret: string | undefined) {
  if (!header || !secret || secret.length < 16) return false;
  const actual = Buffer.from(header);
  const expected = Buffer.from('Bearer ' + secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function activeBankFundAccount(config: Pick<Config, 'keyId' | 'keySecret'>, id: string) {
  if (!fundAccountPattern.test(id)) return false;
  const data = await payoutRequest<{ id: string; active: boolean; account_type: string }>(config, 'fund_accounts/' + id);
  return data.id === id && data.active === true && data.account_type === 'bank_account';
}

function verifiedStatus(item: Ledger, payout: ProviderPayout) {
  if (!payoutPattern.test(payout.id) || (item.provider_payout_id && payout.id !== item.provider_payout_id) ||
    payout.reference_id !== item.id || payout.currency !== 'INR' || payout.amount !== Number(item.amount_paise) ||
    payout.fund_account_id !== item.fund_account_id) throw new Error('Payout does not match seller ledger');
  if (payout.status === 'processed') return 'PAID';
  if (['reversed', 'failed', 'cancelled', 'rejected'].includes(payout.status)) return 'FAILED';
  if (['queued', 'pending', 'processing', 'initiated'].includes(payout.status)) return 'PROCESSING';
  return 'REVIEW';
}

export async function runSellerPayouts(config: Config) {
  const db = paymentDatabase(config.collections);
  const { error: queueError } = await db.rpc('bodhimart_queue_eligible_seller_payouts', { p_max: config.maxPaise });
  if (queueError) throw queueError;
  const { error: staleError } = await db.from('bodhimart_seller_payouts').update({
    state: 'REVIEW', updated_at: new Date().toISOString(),
  }).eq('state', 'SUBMITTING').lt('updated_at', new Date(Date.now() - 1200000).toISOString());
  if (staleError) throw staleError;

  const columns = 'id,fund_account_id,buyer_payment_id,buyer_amount_paise,amount_paise,provider_payout_id,state';
  const [pending, queued] = await Promise.all([
    db.from('bodhimart_seller_payouts').select(columns).eq('state', 'PROCESSING')
      .not('provider_payout_id', 'is', null).order('updated_at').limit(8),
    db.from('bodhimart_seller_payouts').select('id').eq('state','QUEUED').order('created_at').limit(3),
  ]);
  if (pending.error || queued.error) throw new Error('Payout ledger could not be loaded');

  const reconcile = async (item: Ledger, payout: ProviderPayout, previous: string) => {
    const next = verifiedStatus(item, payout);
    const { error } = await db.from('bodhimart_seller_payouts').update({
      state: next, provider_payout_id: payout.id, updated_at: new Date().toISOString(),
    }).eq('id', item.id).eq('state', previous);
    if (error) throw error;
  };
  const results = await Promise.allSettled((pending.data ?? []).map(async (item) => {
    if (!item.provider_payout_id || !payoutPattern.test(item.provider_payout_id)) return;
    const provider = await payoutRequest<ProviderPayout>(config, 'payouts/' + item.provider_payout_id);
    await reconcile(item, provider, 'PROCESSING');
  }));

  let submitted = 0;
  for (const { id } of queued.data ?? []) {
    const { data, error } = await db.rpc('bodhimart_claim_seller_payout', { p_id: id, p_max: config.maxPaise });
    if (error) throw error;
    const item = (Array.isArray(data) ? data[0] : data) as Ledger | null;
    if (!item?.id || item.state !== 'SUBMITTING') continue;
    let finalState = 'REVIEW';
    try {
      const [validDestination, paymentCaptured] = await Promise.all([
        activeBankFundAccount(config, item.fund_account_id),
        verifyCapturedPayment(config.collections, item.buyer_payment_id, Number(item.buyer_amount_paise)),
      ]);
      if (validDestination && paymentCaptured) {
        const provider = await payoutRequest<ProviderPayout>(config, 'payouts', {
          account_number: config.account, fund_account_id: item.fund_account_id,
          amount: Number(item.amount_paise), currency: 'INR', mode: 'IMPS',
          purpose: 'vendor bill', queue_if_low_balance: false, reference_id: item.id,
          narration: 'BodhiMart Seller Payout',
        }, item.id);
        await reconcile(item, provider, 'SUBMITTING');
        submitted++;
        continue;
      }
      finalState = 'BLOCKED';
    } catch {
      // An ambiguous provider outcome requires reconciliation. A second
      // submission is never created automatically for this ledger entry.
    }
    const { error: statusError } = await db.from('bodhimart_seller_payouts').update({
      state: finalState, updated_at: new Date().toISOString(),
    }).eq('id', item.id).eq('state', 'SUBMITTING');
    if (statusError) throw statusError;
  }
  return { submitted, reconciled: results.filter((result) => result.status === 'fulfilled').length,
    reconcileFailures: results.filter((result) => result.status === 'rejected').length };
}
