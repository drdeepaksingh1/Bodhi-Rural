'use server';

import { redirect } from 'next/navigation';
import { getServiceAdmin } from './admin';
import { paymentDatabase, uuidPattern } from '../../../../lib/bodhimart/razorpay';
import { activeBankFundAccount, fundAccountPattern, getPayoutConfig } from '../../../../lib/bodhimart/seller-payouts';

const page = '/bodhimart/admin/seller-services';

export async function reviewAd(form: FormData) {
  const admin = await getServiceAdmin();
  const id = String(form.get('id') ?? '');
  const status = String(form.get('status') ?? '');
  if (!admin || !uuidPattern.test(id) || !['APPROVED','DECLINED'].includes(status)) redirect(page + '?result=failed');
  const { data, error } = await admin.client.from('bodhimart_seller_ads').update({ status })
    .eq('id', id).eq('status', 'REQUESTED').select('id').maybeSingle();
  redirect(page + (error || !data ? '?result=failed' : '?result=updated'));
}

export async function updatePartnerRequest(form: FormData) {
  const admin = await getServiceAdmin();
  const id = String(form.get('id') ?? '');
  const status = String(form.get('status') ?? '');
  const sellerUpdate = String(form.get('update') ?? '').trim();
  if (!admin || !uuidPattern.test(id) || !['NEW','IN_PROGRESS','RESOLVED'].includes(status) || sellerUpdate.length > 1500) {
    redirect(page + '?result=failed');
  }
  const { data, error } = await admin.client.from('bodhimart_partner_requests')
    .update({ status, seller_update: sellerUpdate || null }).eq('id', id).select('id').maybeSingle();
  redirect(page + (error || !data ? '?result=failed' : '?result=updated'));
}

export async function registerSellerBank(form: FormData) {
  const admin = await getServiceAdmin();
  const config = getPayoutConfig();
  const seller = String(form.get('seller') ?? '');
  const destination = String(form.get('account') ?? '').trim();
  if (!admin || !config || !uuidPattern.test(seller) || !fundAccountPattern.test(destination) || form.get('confirmed') !== 'yes') {
    redirect(page + '?result=bank');
  }

  let result = 'bank';
  try {
    const db = paymentDatabase(config.collections);
    const [account, enrollment] = await Promise.all([
      db.from('marketplace_sellers').select('id').eq('id', seller).eq('status', 'ACTIVE').maybeSingle(),
      db.from('bodhimart_seller_payout_accounts').select('fund_account_id').eq('seller_id', seller).maybeSingle(),
    ]);
    if (!account.error && account.data && !enrollment.error && await activeBankFundAccount(config, destination)) {
      if (enrollment.data?.fund_account_id === destination) {
        result = 'updated';
      } else if (!enrollment.data) {
        const { error: saved } = await db.from('bodhimart_seller_payout_accounts').insert({
          seller_id: seller, fund_account_id: destination, verified_by: admin.user.id,
        });
        if (!saved) result = 'updated';
      }
    }
  } catch {
    // The operator can check the verified destination in RazorpayX.
  }
  redirect(page + '?result=' + result);
}
