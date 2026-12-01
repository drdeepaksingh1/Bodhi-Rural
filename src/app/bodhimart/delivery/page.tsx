import Link from 'next/link';
import { ArrowLeft, ChevronRight, CircleCheck, Clock, MapPin, Package, QrCode, Wallet } from 'lucide-react';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { DeliveryLocationSharing } from '../DeliveryLocation';

const base = '/bodhimart/delivery';
const panel = 'rounded-2xl border border-[#e3dbcc] bg-[#fffdf8] p-4 shadow-sm';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#06492f] px-4 py-2 font-bold text-white';
const outline = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#32765a] px-4 py-2 font-bold text-[#06492f]';
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

type Delivery = { order_number: string; order_status: string; assigned_at: string };
type Offer = { order_id: string; order_number: string; expires_at: string };
type Trip = Delivery & { picked_up_at: string | null; total_amount: number; payment_status: string; recipient_name: string | null; destination: string | null; contact_number: string | null };
type Params = { view?: string; order?: string; offer?: string; tab?: string; pickup?: string };

const titles = {
  orders: 'New Orders', accept: 'Accept Order', navigation: 'Navigation', pickup: 'Pickup',
  delivery: 'Delivery', collection: 'QR Collection', earnings: 'Earnings', wallet: 'Partner Wallet', history: 'Trip History',
};
const checklist = [
  ['items', 'Verify the items and quantity'],
  ['condition', 'Check that the products are in good condition and sealed'],
  ['collected', 'Collect the packed order from the seller'],
];

function route(view: string, order?: string) {
  return base + '?' + new URLSearchParams(order ? { view, order } : { view }).toString();
}

async function decideOffer(form: FormData) {
  'use server';
  const id = form.get('order');
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) redirect(base + '?offer=error');
  const client = await createClient();
  const decline = form.get('decision') === 'reject';
  const { data, error } = await client.rpc(decline ? 'bodhimart_reject_delivery_offer' : 'bodhimart_accept_delivery_offer', { p_order_id: id });
  const result = error ? 'error' : data === true ? (decline ? 'rejected' : 'accepted') : 'closed';
  redirect(base + '?offer=' + result + (result === 'accepted' ? '&tab=ongoing' : ''));
}

async function recordPickup(form: FormData) {
  'use server';
  const order = form.get('order');
  if (typeof order !== 'string' || !order || order.length > 100) redirect(base);
  if (!checklist.every(([key]) => form.get(key) === 'on')) redirect(route('pickup', order) + '&pickup=checklist');
  const client = await createClient();
  const { data, error } = await client.rpc('bodhimart_partner_record_pickup', { p_order_number: order });
  redirect(error || data !== true ? route('pickup', order) + '&pickup=unavailable' : route('delivery', order));
}

export default async function DeliveryPartnerPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const view = typeof params.view === 'string' && Object.hasOwn(titles, params.view) ? params.view as keyof typeof titles : 'orders';
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();

  if (!user) return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <h1 className="text-2xl font-extrabold">Partner Login</h1>
      <p>Sign in to accept and deliver BodhiMart orders.</p>
      <div role="img" aria-label="Bodhi Rural marketplace" className="aspect-video rounded-2xl bg-[#095033] bg-cover bg-center" style={{ backgroundImage: 'url(/branding/bodhi-rural-hero-v2.webp)' }} />
      <Link className={primary + ' w-full'} href={'/login?redirect=' + encodeURIComponent(base)}>Sign in as a delivery partner</Link>
      <Link className={outline + ' w-full'} href={base + '/register'}>Register as a delivery partner</Link>
    </main>
  );

  const { data, error } = await client.rpc('bodhimart_my_deliveries');
  if (error) return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <h1 className="text-2xl font-extrabold">Delivery Partner</h1>
      <p role="alert" className={panel}>{error.code === '42501' ? 'An approved delivery partner account is required.' : 'Delivery assignments could not load. Try again.'}</p>
      <Link className={outline} href={base + '/register'}>View partner application</Link>
    </main>
  );

  const deliveries = (data ?? []) as Delivery[];
  const history = deliveries.filter(item => item.order_status === 'DELIVERED');
  const ongoing = deliveries.filter(item => item.order_status !== 'DELIVERED');
  const order = typeof params.order === 'string' && params.order.length <= 100 ? params.order : '';
  const lookupOffers = view === 'orders' || view === 'accept';
  const offerResult = lookupOffers ? await client.rpc('bodhimart_my_delivery_offers') : null;
  const offers = (offerResult?.data ?? []) as Offer[];
  const offer = view === 'accept' ? offers.find(item => item.order_id === order) : undefined;
  const tripView = ['navigation', 'pickup', 'delivery', 'collection'].includes(view);
  const tripResult = tripView && order ? await client.rpc('bodhimart_partner_trip', { p_order_number: order }).maybeSingle<Trip>() : null;
  const trip = tripResult?.data;
  const tab = params.tab === 'ongoing' || params.tab === 'completed' ? params.tab : 'new';
  const offerMessage = { accepted: 'Order accepted and assigned to you.', rejected: 'Offer declined.', closed: 'This offer has expired or already been assigned.', error: 'The offer could not be updated.' };

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
      <header className="flex items-center gap-3">
        {view !== 'orders' && <Link href={base} aria-label="Back to orders"><ArrowLeft size={21} /></Link>}
        <h1 className="text-2xl font-extrabold">{titles[view]}</h1>
      </header>
      {typeof params.offer === 'string' && Object.hasOwn(offerMessage, params.offer) && <p role="status" className={panel}>{offerMessage[params.offer as keyof typeof offerMessage]}</p>}

      {view === 'orders' && <>
        <nav aria-label="Delivery order status" className="grid grid-cols-3 gap-2 text-center text-sm">
          {[['new', 'New', offers.length], ['ongoing', 'Ongoing', ongoing.length], ['completed', 'Completed', history.length]].map(([key, label, count]) => (
            <Link key={key} href={base + '?tab=' + key} aria-current={tab === key ? 'page' : undefined} className={tab === key ? primary : outline}>{label} ({count})</Link>
          ))}
        </nav>
        {tab === 'new' && (offerResult?.error ? <p className={panel}>Delivery offers could not load.</p> : offers.length ? offers.map(item =>
          <Link key={item.order_id} href={route('accept', item.order_id)} className={panel + ' flex items-center gap-3'}>
            <Package size={24} className="text-[#087943]" aria-hidden="true" />
            <span className="min-w-0 flex-1"><strong className="block">Order #{item.order_number}</strong><span className="text-sm">Offer expires {date.format(new Date(item.expires_at))}</span></span>
            <span className="rounded-full bg-[#ffedb7] px-2 py-1 text-xs font-bold">NEW</span><ChevronRight size={17} aria-hidden="true" />
          </Link>) : <p className={panel}>No new offers right now.</p>)}
        {tab !== 'new' && <TripList items={tab === 'ongoing' ? ongoing : history} links={tab === 'ongoing'} />}
      </>}

      {view === 'accept' && (offer ? <>
        <div className={panel}><Package className="mb-2 text-[#087943]" aria-hidden="true" /><h2 className="font-extrabold">Order #{offer.order_number}</h2><p className="mt-2 flex items-center gap-2 text-sm"><Clock size={16} aria-hidden="true" /> Offer expires {date.format(new Date(offer.expires_at))}</p></div>
        <form action={decideOffer} className="grid gap-2">
          <input type="hidden" name="order" value={offer.order_id} />
          <button className={primary}>Accept Order</button><button className={outline} name="decision" value="reject">Decline</button>
        </form>
      </> : <p className={panel}>This offer is no longer available.</p>)}

      {tripView && (trip ? <>
        <div className={panel + ' flex flex-wrap items-center justify-between gap-2'}>
          <div><strong>Order #{trip.order_number}</strong><p className="mt-1 text-sm">{trip.order_status.replaceAll('_', ' ')}</p></div>
          <strong>{money.format(trip.total_amount)}</strong>
        </div>
        <nav aria-label="Trip steps" className="flex flex-wrap gap-2 text-sm">
          {['navigation', 'pickup', 'delivery', 'collection'].map(step => <Link key={step} href={route(step, order)} aria-current={step === view ? 'page' : undefined} className={step === view ? primary : outline}>{titles[step as keyof typeof titles]}</Link>)}
        </nav>
        {view === 'navigation' && <section className={panel + ' space-y-3'}>
          <h2 className="flex items-center gap-2 font-bold"><MapPin size={20} aria-hidden="true" /> Route & location</h2>
          {trip.destination ? <><p>{trip.destination}</p><a className={primary} href={'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', destination: trip.destination })} target="_blank" rel="noopener noreferrer">Open directions</a></> : <p>Complete pickup to view the delivery destination.</p>}
          {trip.order_status === 'DISPATCHED' && <DeliveryLocationSharing orderNumber={trip.order_number} />}
        </section>}
        {view === 'pickup' && <section className={panel}>
          <h2 className="mb-3 font-bold">Pickup Checklist</h2>
          {trip.picked_up_at ? <p className="text-[#087943]">Picked up {date.format(new Date(trip.picked_up_at))}</p> : ['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(trip.order_status) ? <form action={recordPickup} className="grid gap-2">
            <input type="hidden" name="order" value={order} />
            {checklist.map(([key, label]) => <label key={key} className="flex min-h-11 items-center gap-2 rounded-lg border px-3"><input name={key} type="checkbox" required /> {label}</label>)}
            <button className={primary}>Complete Pickup</button>
          </form> : <p>Pickup becomes available when the seller dispatches the order.</p>}
          {params.pickup && <p role="alert" className="mt-3 text-sm text-red-800">Pickup was not recorded. Verify the order status and complete every checklist item.</p>}
        </section>}
        {view === 'delivery' && <section className={panel + ' space-y-3'}>
          <h2 className="flex items-center gap-2 font-bold"><MapPin size={20} aria-hidden="true" /> Deliver to</h2>
          {trip.picked_up_at ? <><strong>{trip.recipient_name ?? 'Order recipient'}</strong><p>{trip.destination ?? 'Delivery address is unavailable.'}</p>
            {trip.contact_number && /^\+?[0-9 ()-]{7,20}$/.test(trip.contact_number) && <a className={outline} href={'tel:' + trip.contact_number.replace(/[^+0-9]/g, '')}>Call recipient</a>}
          </> : <Link className={outline} href={route('pickup', order)}>Complete pickup to view delivery details</Link>}
          <p className="rounded-lg bg-[#f4edd9] p-3 text-sm">Payment status: <strong>{trip.payment_status.replaceAll('_', ' ')}</strong></p>
          <Link className={outline} href={route('collection', order)}>View payment status</Link>
        </section>}
        {view === 'collection' && <section className={panel + ' space-y-3'}>
          <h2 className="flex items-center gap-2 font-bold">{trip.payment_status === 'PAID' ? <CircleCheck size={21} /> : <QrCode size={21} />} {trip.payment_status === 'PAID' ? 'Order recorded as paid' : 'Collection status'}</h2>
          <p>Order total <strong>{money.format(trip.total_amount)}</strong></p>
          <p>Payment status <strong>{trip.payment_status.replaceAll('_', ' ')}</strong></p>
          {trip.payment_status !== 'PAID' && <p className="rounded-lg bg-[#f4edd9] p-3 text-sm">A verified collection QR is unavailable for this order.</p>}
          <Link className={outline} href={route('collection', order)}>Refresh payment status</Link>
        </section>}
      </> : <p className={panel}>{tripResult?.error ? 'Trip details could not load.' : 'This trip is unavailable. Open an active assignment from Ongoing orders.'}</p>)}

      {view === 'earnings' && <><div className="rounded-2xl bg-[#06492f] p-5 text-white"><h2 className="font-bold">Recent Completed Deliveries</h2><p className="mt-2 text-3xl font-black">{history.length}</p></div><p className={panel}>Partner earnings are unavailable until trip fees are recorded.</p><TripList items={history} /></>}
      {view === 'wallet' && <><div className="rounded-2xl bg-[#06492f] p-5 text-white"><Wallet size={22} aria-hidden="true" /><h2 className="mt-2 font-bold">Wallet Balance</h2><p className="mt-2 text-xl font-bold">Unavailable</p></div><section className={panel}><h2 className="font-bold">Payout Ledger</h2><p className="mt-2">Payouts and ledger entries are unavailable.</p></section></>}
      {view === 'history' && <TripList items={history} />}
    </main>
  );
}

function TripList({ items, links }: { items: Delivery[]; links?: boolean }) {
  if (!items.length) return <p className={panel}>No deliveries in this list.</p>;
  return <ul className="space-y-2">{items.map(item => <li key={item.order_number} className={panel + ' flex items-center gap-3'}>
    <Package size={22} className="shrink-0 text-[#087943]" aria-hidden="true" />
    <div className="min-w-0 flex-1"><strong>Order #{item.order_number}</strong><p className="text-xs">Assigned {date.format(new Date(item.assigned_at))}</p></div>
    {links ? <Link className={outline} href={route('pickup', item.order_number)}>Open trip <ChevronRight size={16} aria-hidden="true" /></Link> : <span className="rounded-full bg-[#e5f3df] px-2 py-1 text-xs font-bold">{item.order_status.replaceAll('_', ' ')}</span>}
  </li>)}</ul>;
}
