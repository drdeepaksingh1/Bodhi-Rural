import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import { DeliveryLocationSharing } from '../DeliveryLocation';
import { Copy } from '../language';
import { NotificationBell } from '../NotificationCenter';

type Delivery = { order_number: string; order_status: string; assigned_at: string };

type Offer = { order_id: string; order_number: string; expires_at: string };
type Dropoff = { order_number: string; recipient: string | null; address_line1: string | null;
  address_line2: string | null; landmark: string | null; pincode: string | null };
const enRoute = ['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'];

async function confirmDelivery(form: FormData) {
  'use server';

  const order = form.get('order');
  const code = form.get('code');
  const target = '/bodhimart/delivery?tab=ongoing&handover=';
  if (typeof order !== 'string' || !order || order.length > 80 || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    redirect(target + 'invalid');
  }
  const client = await createClient();
  const { data, error } = await client.rpc('bodhimart_courier_confirm_delivery', { p_number: order, p_code: code });
  if (!error && data === 'delivered') redirect('/bodhimart/delivery?tab=completed&handover=delivered');
  const outcomes = ['incorrect', 'locked', 'code_required', 'unavailable'];
  redirect(target + (!error && outcomes.includes(data) ? data : 'unavailable'));
}

const outcomes = {
  delivered: ['Delivery confirmed.', 'डिलीवरी की पुष्टि हो गई।'],
  incorrect: ['This code did not match. Check it with the buyer.', 'कोड मेल नहीं खाता। खरीदार से जाँचें।'],
  locked: ['Code entry is locked. Contact dispatch for help.', 'कोड लॉक है। सहायता के लिए डिस्पैच से संपर्क करें।'],
  code_required: ['Ask the buyer to open their order and show the delivery code.', 'खरीदार से ऑर्डर खोलकर डिलीवरी कोड दिखाने को कहें।'],
  invalid: ['Enter the six-digit code from the buyer.', 'खरीदार का छह अंकों वाला कोड डालें।'],
  unavailable: ['This delivery cannot be confirmed here. Check its status or contact dispatch.', 'यहाँ डिलीवरी की पुष्टि नहीं हो सकी। स्थिति जाँचें या डिस्पैच से संपर्क करें।'],
} satisfies Record<string, [string, string]>;

async function acceptOffer(form: FormData) {
  'use server';

  const id = form.get('order');
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
    redirect('/bodhimart/delivery?offer=error');
  }
  const client = await createClient();
  const decline = form.get('decision') === 'reject';
  const { data, error } = await client.rpc(
    decline ? 'bodhimart_reject_delivery_offer' : 'bodhimart_accept_delivery_offer',
    { p_order_id: id }
  );
  if (decline && !error && data === true) redirect('/bodhimart/delivery?offer=rejected');
  const result = error ? 'error' : data === true ? 'accepted' : 'closed';
  const tab = result === 'accepted' ? '&tab=ongoing' : '';
  redirect('/bodhimart/delivery?offer=' + result + tab);
}

export default async function DeliveryPartnerPage({ searchParams }: {
  searchParams: Promise<{ offer?: string; tab?: string; handover?: string }>;
}) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/login?account=delivery&redirect=%2Fbodhimart%2Fdelivery');

  const { offer, tab, handover } = await searchParams;
  const [{ data, error }, { data: dropoffRows, error: dropoffError }] = await Promise.all([
    client.rpc('bodhimart_my_deliveries'),
    tab === 'ongoing' ? client.rpc('bodhimart_my_delivery_dropoffs') : { data: [], error: null },
  ]);
  const deliveries: Delivery[] = data ?? [];
  const dropoffs = new Map<string, Dropoff>(((dropoffRows ?? []) as Dropoff[]).map((row) => [row.order_number, row]));
  const handoverMessage = handover ? Object.entries(outcomes).find(([key]) => key === handover)?.[1] : null;

  const { data: offerData, error: offerError } = error
    ? { data: null, error: null }
    : await client.rpc('bodhimart_my_delivery_offers');
  const { data: applicationStatus } = error?.code === '42501'
    ? await client.rpc('bodhimart_my_partner_application')
    : { data: null };
  const offers: Offer[] = offerData ?? [];

  const selectedTab = tab === 'ongoing' || tab === 'completed' ? tab : 'new';
  const completed = deliveries.filter((order) => order.order_status === 'DELIVERED');
  const ongoing = deliveries.filter((order) => order.order_status !== 'DELIVERED');
  const visibleOrders = selectedTab === 'completed' ? completed : ongoing;
  const tabs = [
    { id: 'new', en: 'New', hi: 'नए', count: offers.length },
    { id: 'ongoing', en: 'Ongoing', hi: 'जारी', count: ongoing.length },
    { id: 'completed', en: 'Completed', hi: 'पूर्ण', count: completed.length },
  ];

  return (
    <main className="min-h-[70vh] bg-[#f9f4e8] px-4 py-6 text-[#172820] sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between text-[#175735]">
          <Link href="/bodhimart" className="text-sm font-semibold underline">BodhiMart</Link>
          <NotificationBell href="/bodhimart/delivery/notifications" />
        </div>
      <p className="mt-1 text-sm text-[#415649]"><Copy en="Delivery partner" hi="डिलीवरी पार्टनर" /></p>
      {!error && <Link href="/bodhimart/account/mobile?from=delivery" className="mt-1 inline-flex min-h-10 items-center text-sm font-semibold text-[#175735] underline"><Copy en="Mobile sign-in" hi="मोबाइल लॉगिन" /></Link>}
      <h1 className="mt-4 text-2xl font-bold">
        <Copy en="Orders" hi="ऑर्डर" />
      </h1>
      {!error && (
        <nav className="my-4 grid grid-cols-3 gap-2" aria-label="Delivery order status">
          {tabs.map((item) => (
            <Link key={item.id} href={`/bodhimart/delivery?tab=${item.id}`}
              aria-current={selectedTab === item.id ? 'page' : undefined}
              className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-[#e8eedc] px-2 text-center text-sm font-semibold aria-[current=page]:bg-[#175735] aria-[current=page]:text-white">
              <Copy en={item.en} hi={item.hi} /> <span>({item.count})</span>
            </Link>
          ))}
        </nav>
      )}
      {error?.code === '42501' && (
        <div className="mt-2 flex flex-wrap gap-3 text-sm font-semibold underline underline-offset-2">
          <Link href="/login?account=delivery&switch=1&redirect=%2Fbodhimart%2Fdelivery"><Copy en="Sign in with a delivery partner account" hi="डिलीवरी पार्टनर खाते से लॉग इन करें" /></Link>
          {applicationStatus === 'REJECTED'
            ? <Link href="/bodhimart/delivery/register?reapply=1#application-form"><Copy en="Reapply as a delivery partner" hi="डिलीवरी पार्टनर के लिए फिर आवेदन करें" /></Link>
            : <Link href="/bodhimart/delivery/register">
                {applicationStatus === 'PENDING'
                  ? <Copy en="Check application status" hi="आवेदन की स्थिति देखें" />
                  : <Copy en="Apply to become a delivery partner" hi="डिलीवरी पार्टनर के लिए आवेदन करें" />}
              </Link>}
        </div>
      )}
      {offer === 'accepted' && <p role="status"><Copy en="Delivery assigned to you." hi="डिलीवरी आपको सौंपी गई है।" /></p>}
      {offer === 'rejected' && <p role="status"><Copy en="Delivery offer declined." hi="डिलीवरी ऑफ़र अस्वीकार किया गया।" /></p>}
      {offer === 'closed'  && <p role="status"><Copy en="This offer expired or is already assigned." hi="ऑफ़र समाप्त हो गया है या डिलीवरी किसी को सौंपी जा चुकी है।" /></p>}
      {offer === 'error' && <p role="alert"><Copy en="Could not accept the offer. Please try again." hi="ऑफ़र स्वीकार नहीं हुआ। फिर कोशिश करें।" /></p>}
      {offerError && <p role="status"><Copy en="Delivery offers are temporarily unavailable." hi="डिलीवरी ऑफ़र अभी उपलब्ध नहीं हैं।" /></p>}
      {handoverMessage && <p role="status" className="rounded-xl bg-green-50 p-3"><Copy en={handoverMessage[0]} hi={handoverMessage[1]} /></p>}
      {!error && selectedTab === 'new' && (
        <section className="mt-6">
          <h2 className="text-xl font-semibold"><Copy en="New orders" hi="नए ऑर्डर" /></h2>
          {!offerError && offers.length === 0 && <p className="mt-3 rounded-xl border border-[#e2dfd7] bg-white p-4"><Copy en="No new delivery offers." hi="कोई नया डिलीवरी ऑफ़र नहीं है।" /></p>}
          {offers.length > 0 && <ul className="mt-3 grid gap-3">
            {offers.map((item) => (
              <li key={item.order_id} className="rounded-xl border bg-white p-4">
                <strong>{item.order_number}</strong>
                <form action={acceptOffer} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="order" value={item.order_id} />
                  <button className="rounded-lg bg-green-800 px-4 py-2 font-semibold text-white">
                    <Copy en="Accept delivery" hi="डिलीवरी स्वीकार करें" />
                  </button>
                  <button name="decision" value="reject" className="rounded-lg border px-4 py-2 font-semibold">
                    <Copy en="Decline delivery" hi="डिलीवरी अस्वीकार करें" />
                  </button>
                </form>
              </li>
            ))}
          </ul>}
        </section>
      )}
      {error ? (
        <p role="status" className="mt-5 rounded-xl bg-amber-50 p-4">
          {error.code === '42501'
            ? <Copy en="Sign in with an approved delivery partner account." hi="स्वीकृत डिलीवरी पार्टनर खाते से लॉग इन करें।" />
            : <Copy en="Delivery assignments are temporarily unavailable." hi="डिलीवरी असाइनमेंट अभी उपलब्ध नहीं हैं।" />}
        </p>
      ) : selectedTab !== 'new' && (
        <section className="mt-6">
          <h2 className="text-xl font-semibold">
            {selectedTab === 'completed'
              ? <Copy en="Completed orders" hi="पूर्ण ऑर्डर" />
              : <Copy en="Ongoing orders" hi="जारी ऑर्डर" />}
          </h2>
          {visibleOrders.length === 0 ? (
            <p className="mt-3 text-gray-700">
              <Copy en="No orders in this section." hi="इस अनुभाग में कोई ऑर्डर नहीं है।" />
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {visibleOrders.map((order) => {
                const dropoff = dropoffs.get(order.order_number);
                return (
                <li key={order.order_number} className="rounded-xl border bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{order.order_number}</strong>
                    <span className="rounded-md bg-[#e8eedc] px-2 py-1 text-xs font-bold text-[#175735]">{order.order_status.replaceAll('_', ' ')}</span>
                  </div>
                  {selectedTab === 'ongoing' && <Link href={'/bodhimart/delivery/messages?order=' + encodeURIComponent(order.order_number)}
                    className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-green-800 underline">
                    <Copy en="Order chat and pickup" hi="ऑर्डर चैट और पिकअप" />
                  </Link>}
                  {order.order_status === 'DISPATCHED' && <DeliveryLocationSharing orderNumber={order.order_number} />}
                  {enRoute.includes(order.order_status) && <>
                    {dropoff && <address className="mt-3 text-sm not-italic text-slate-700">
                      {dropoff.recipient && <strong>{dropoff.recipient}</strong>}
                      <p>{[dropoff.address_line1, dropoff.address_line2, dropoff.landmark, dropoff.pincode].filter(Boolean).join(', ')}</p>
                    </address>}
                    {dropoffError && <p role="status" className="mt-2 text-sm"><Copy en="Delivery address could not be loaded." hi="डिलीवरी का पता लोड नहीं हुआ।" /></p>}
                    <form action={confirmDelivery} className="mt-3 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="order" value={order.order_number} />
                      <label className="text-sm font-semibold"><Copy en="Buyer’s delivery code" hi="खरीदार का डिलीवरी कोड" />
                        <input type="text" name="code" required maxLength={6} inputMode="numeric" pattern="[0-9]{6}"
                          className="!m-0 mt-1 block h-10 w-32 rounded-lg border border-green-200 px-2 text-sm" />
                      </label>
                      <button type="submit" className="min-h-10 rounded-lg bg-green-800 px-3 text-sm font-bold text-white">
                        <Copy en="Confirm delivery" hi="डिलीवरी की पुष्टि करें" />
                      </button>
                    </form>
                  </>}
                </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      </div>
    </main>
  );
}
