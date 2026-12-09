import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '../../../../../lib/supabase/server';
import { claimAttempt, getRazorpayConfig, paymentDatabase, readAttempt, reconcileAttempt, uuidPattern } from '../../../../../lib/bodhimart/razorpay';

export const runtime = 'nodejs';
export const maxDuration = 30;

type Context = { params: Promise<{ orderId: string }> };

async function handle(request: NextRequest, { params }: Context) {
  const { orderId } = await params;
  if (!uuidPattern.test(orderId)) return NextResponse.json({ state: 'unavailable' }, { status: 404 });

  const config = getRazorpayConfig();
  if (!config) return NextResponse.json({ state: 'unavailable' });

  let action: 'start' | 'refresh' | 'cancel' | undefined;
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== request.nextUrl.origin) {
      return NextResponse.json({ state: 'unavailable' }, { status: 403 });
    }
    const body: unknown = await request.json().catch(() => null);
    const requested = body && typeof body === 'object' && 'action' in body ? body.action : null;
    if (requested !== 'start' && requested !== 'refresh' && requested !== 'cancel') {
      return NextResponse.json({ state: 'unavailable' }, { status: 400 });
    }
    action = requested;
  }

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || user.is_anonymous) return NextResponse.json({ state: 'unavailable' }, { status: 401 });

    const { data: order, error } = await supabase.from('marketplace_orders')
      .select('order_number, order_status, payment_status, total_amount')
      .eq('id', orderId).eq('customer_user_id', user.id).maybeSingle();
    if (error) throw error;
    if (!order) return NextResponse.json({ state: 'unavailable' }, { status: 404 });

    const db = paymentDatabase(config);
    const current = await readAttempt(db, orderId);
    if (order.payment_status === 'PAID' && current?.state === 'PAID') {
      return NextResponse.json({ state: 'paid' });
    }
    if (order.payment_status !== 'PENDING'
      || ['CANCELLED', 'RETURN_REQUESTED', 'RETURNED', 'REFUNDED'].includes(order.order_status)
      || Number(order.total_amount) < 1 || current?.state === 'PAID'
      || (order.order_status === 'DELIVERED' && !current)) {
      return NextResponse.json({ state: 'unavailable' });
    }

    if (!action) {
      return NextResponse.json({ state: current?.state.toLowerCase() ?? 'available' });
    }
    const attempt = current ?? (action === 'start' ? await claimAttempt(db, orderId, user.id) : null);
    if (!attempt) return NextResponse.json({ state: action === 'start' ? 'unavailable' : 'available' });

    return NextResponse.json(await reconcileAttempt(db, config, attempt, action, order.order_number));
  } catch {
    console.error('Could not reconcile BodhiMart Razorpay payment', { orderId });
    return NextResponse.json({ state: 'error' }, { status: 502 });
  }
}

export const GET = handle;
export const POST = handle;
