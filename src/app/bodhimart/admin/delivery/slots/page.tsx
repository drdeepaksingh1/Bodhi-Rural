import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../../../lib/supabase/server';

const route = '/bodhimart/admin/delivery/slots';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const dateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
type Options = {
  sellers: { id: string; seller_id: string; shop_name: string }[];
  slots: { id: string; seller_code: string; pincode: string; starts_at: string; ends_at: string; capacity: number; fee: number; open: boolean; booked: number }[];
};

async function createSlot(form: FormData) {
  'use server';
  const seller = String(form.get('seller') || '');
  const pin = String(form.get('pin') || '').trim();
  const start = String(form.get('start') || '');
  const end = String(form.get('end') || '');
  const capacity = Number(form.get('capacity'));
  const rawFee = String(form.get('fee') || '');
  const fee = Number(rawFee);
  if (!uuid.test(seller) || !/^[1-9]\d{5}$/.test(pin) || !dateTime.test(start) || !dateTime.test(end) ||
    !Number.isInteger(capacity) || capacity < 1 || capacity > 100 || !rawFee || !Number.isFinite(fee) || fee < 0 || fee > 5000) {
    redirect(route + '?result=failed');
  }
  const supabase = await createClient();
  const common = { p_seller: seller, p_pincode: pin, p_start: start + ':00+05:30', p_end: end + ':00+05:30', p_capacity: capacity, p_fee: fee };
  const minutes = Number(form.get('quick_minutes') || 0);
  const { error } = minutes
    ? await supabase.rpc('bodhimart_create_quick_delivery_slot', { ...common, p_minutes: minutes, p_radius: Number(form.get('quick_radius')) })
    : await supabase.rpc('bodhimart_create_delivery_slot', common);
  redirect(route + (error ? '?result=failed' : '?result=saved'));
}

async function closeSlot(form: FormData) {
  'use server';
  const slot = String(form.get('slot') || '');
  if (!uuid.test(slot)) redirect(route + '?result=failed');
  const supabase = await createClient();
  const { error } = await supabase.rpc('bodhimart_close_delivery_slot', { p_slot: slot });
  redirect(route + (error ? '?result=failed' : '?result=closed'));
}

function time(value: string) {
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
}

export default async function DeliverySlots({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=' + encodeURIComponent(route));
  const { data, error } = await supabase.rpc('bodhimart_slot_admin_options');
  const { result } = await searchParams;
  const options = data as Options | null;

  return <main className="mx-auto max-w-4xl space-y-5 px-5 py-10">
    <Link href="/bodhimart/admin/delivery" className="font-semibold underline">Back to dispatch</Link>
    <h1 className="text-3xl font-bold">Delivery windows</h1>
    {error || !options ? <p role="status">An active super administrator account is required to manage delivery windows.</p> : <>
      <p>Open a window only after confirming seller readiness and delivery capacity for the PIN code. Closing stops new bookings. Existing orders keep their booked window.</p>
      {result && <p role="status">{result === 'saved' ? 'Window opened.' : result === 'closed' ? 'Window closed.' : 'Could not save the window. Check the seller, dates, PIN and fee.'}</p>}
      <form action={createSlot} className="space-y-3 rounded-xl border bg-white p-4">
        <h2 className="text-xl font-bold">Open a window</h2>
        <label className="block">Seller<select name="seller" required defaultValue=""><option disabled value="">Select a seller</option>{options.sellers.map((s) => <option key={s.id} value={s.id}>{s.seller_id} · {s.shop_name}</option>)}</select></label>
        <label className="block">Delivery PIN code<input name="pin" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required /></label>
        <label className="block">Start (IST)<input name="start" type="datetime-local" required /></label>
        <label className="block">End (IST)<input name="end" type="datetime-local" required /></label>
        <label className="block">Order capacity<input name="capacity" type="number" min="1" max="100" required /></label>
        <label className="block">Fee in rupees<input name="fee" type="number" min="0" max="5000" step="0.01" required /></label>
        <label className="block">Delivery mode<select name="quick_minutes" defaultValue="0">
          <option value="0">Scheduled</option>
          {[15,30,60,90,120].map((n) => <option value={n} key={n}>Quick · {n} minutes</option>)}
        </select></label>
        <label className="block">Quick radius in km<input type="number" name="quick_radius" min="0.1" max="10" step="0.1" defaultValue="1" /></label>
        <p className="text-sm">Quick windows also require approved seller GPS and an active delivery partner.</p>
        <button className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white">Open window</button>
      </form>
      <h2 className="text-xl font-bold">Upcoming windows</h2>
      {!options.slots.length && <p>No upcoming windows are configured.</p>}
      {options.slots.map((s) => <section key={s.id} className="rounded-xl border bg-white p-4">
        <p className="font-semibold">{s.seller_code} · PIN {s.pincode}</p>
        <p>{time(s.starts_at)} – {time(s.ends_at)} IST</p>
        <p>₹{Number(s.fee).toFixed(2)} · {s.booked}/{s.capacity} booked · {s.open ? 'Open' : 'Closed'}</p>
        {s.open && <form action={closeSlot}><input type="hidden" name="slot" value={s.id} /><button className="mt-2 min-h-11 rounded-lg border px-3">Close window</button></form>}
      </section>)}
    </>}
  </main>;
}
