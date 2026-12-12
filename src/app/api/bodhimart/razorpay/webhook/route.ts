import { NextResponse, type NextRequest } from 'next/server';
import { getRazorpayConfig, linkPattern, paymentDatabase, readAttempt, reconcileAttempt, uuidPattern, verifyRazorpayWebhook } from '../../../../../lib/bodhimart/razorpay';
import { readAd, syncAdPayment } from '../../../../../lib/bodhimart/seller-ads';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const config = getRazorpayConfig();
  if (!config) return NextResponse.json({ received: false }, { status: 503 });

  const signature = request.headers.get('x-razorpay-signature');
  const body = Buffer.from(await request.arrayBuffer());
  if (!verifyRazorpayWebhook(body, signature, config.webhookSecret)) {
    return NextResponse.json({ received: false }, { status: 401 });
  }

  let event: { event?: string; payload?: { payment_link?: { entity?: { id?: string; reference_id?: string } } } };
  try {
    event = JSON.parse(body.toString('utf8'));
  } catch {
    return NextResponse.json({ received: false }, { status: 400 });
  }
  if (!['payment_link.paid', 'payment_link.expired', 'payment_link.cancelled'].includes(event?.event ?? '')) {
    return NextResponse.json({ received: true });
  }

  const link = event.payload?.payment_link?.entity;
  if (!link?.reference_id || !link.id || !linkPattern.test(link.id)) {
    return NextResponse.json({ received: true });
  }

  try {
    if (link.reference_id.startsWith('ad_') && uuidPattern.test(link.reference_id.slice(3))) {
      const ad = await readAd(config, link.reference_id.slice(3));
      if (ad) await syncAdPayment(config, ad, false, link.id);
      return NextResponse.json({ received: true });
    }
    if (!uuidPattern.test(link.reference_id)) return NextResponse.json({ received: true });
    const db = paymentDatabase(config);
    const { data, error } = await db.from('bodhimart_razorpay_attempts').select('order_id')
      .eq('id', link.reference_id).eq('link_id', link.id).maybeSingle();
    if (error) throw error;
    if (data) {
      const attempt = await readAttempt(db, data.order_id);
      if (attempt?.id === link.reference_id) await reconcileAttempt(db, config, attempt, 'refresh', '');
    }
    return NextResponse.json({ received: true });
  } catch {
    console.error('Could not reconcile BodhiMart Razorpay webhook', { linkId: link.id });
    return NextResponse.json({ received: false }, { status: 502 });
  }
}
