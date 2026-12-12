import { getRazorpayConfig } from '../../../../lib/bodhimart/razorpay';

export function GET() {
  return Response.json({ online: Boolean(getRazorpayConfig()) }, { headers: { 'Cache-Control': 'no-store' } });
}
