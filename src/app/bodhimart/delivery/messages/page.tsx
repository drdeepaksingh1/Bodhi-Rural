import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import { Copy } from '../../language';
import OrderChat from '../../OrderChat';

const delivery = '/bodhimart/delivery';

export default async function DeliveryMessages({ searchParams }: {
  searchParams: Promise<{ order?: string; package?: string; result?: string }>;
}) {
  const { order, package: pack, result } = await searchParams;
  const orderNumber = order && order.length <= 80 ? order : null;
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.is_anonymous) {
    const destination = orderNumber ? delivery + '/messages?order=' + encodeURIComponent(orderNumber) : delivery;
    redirect('/login?account=delivery&redirect=' + encodeURIComponent(destination));
  }
  const packages = orderNumber
    ? await client.rpc('bodhimart_my_delivery_chat_packages', { p_order_number: orderNumber })
    : null;

  return <main className="mx-auto min-h-[65vh] max-w-5xl space-y-4 bg-[#f5f8f4] p-4 sm:p-6">
    <Link href={delivery + '?tab=ongoing'} className="text-sm font-semibold text-green-800 underline"><Copy en="Back to assigned orders" hi="सौंपे गए ऑर्डर पर लौटें" /></Link>
    <h1 className="text-2xl font-extrabold text-green-950"><Copy en="Delivery coordination" hi="डिलीवरी समन्वय" /></h1>
    {orderNumber && packages?.data?.length
      ? <OrderChat client={client} userId={user.id} packages={packages.data} selectedId={pack} deliveryOrder={orderNumber} failed={Boolean(result)} />
      : <p>{packages?.error
        ? <Copy en="The order conversation could not be loaded." hi="ऑर्डर की बातचीत लोड नहीं हो सकी।" />
        : <Copy en="Open an assigned order to see its pickup details and chat." hi="पिकअप जानकारी और चैट देखने के लिए सौंपा गया ऑर्डर खोलें।" />}</p>}
  </main>;
}
