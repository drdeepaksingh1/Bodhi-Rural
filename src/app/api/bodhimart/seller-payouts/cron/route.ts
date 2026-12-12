import { getPayoutConfig, runSellerPayouts, verifyCronAuthorization } from '../../../../../lib/bodhimart/seller-payouts';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!verifyCronAuthorization(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return Response.json({ authorized: false }, { status: 401 });
  }
  const config = getPayoutConfig();
  if (!config) return Response.json({ enabled: false });
  try {
    return Response.json({ enabled: true, ...await runSellerPayouts(config) });
  } catch {
    console.error('BodhiMart seller payout run requires review');
    return Response.json({ processed: false }, { status: 503 });
  }
}
