import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Delivery, Returns and Support | BodhiMart',
  description: 'Find help with delivery, returns, payment status and privacy enquiries on BodhiMart.',
};

export default function BodhiMartHelpPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-5 py-12 text-[#173b2b]">
      <h1 className="text-3xl font-bold">BodhiMart Help</h1>
      <section id="delivery" className="space-y-2">
        <h2 className="text-xl font-bold">Delivery and pickup</h2>
        <p>Check the available fulfilment options, address and delivery charges at checkout before placing an order. If checkout cannot confirm delivery to your address, contact us for help.</p>
        <Link className="block underline" href="/bodhimart/delivery-coverage">Check delivery by PIN code</Link>
        <Link className="underline" href="/bodhimart/addresses">Manage delivery addresses</Link>
      </section>
      <section id="returns" className="space-y-2">
        <h2 className="text-xl font-bold">Returns and refunds</h2>
        <p>For a damaged, missing or incorrect item, contact BodhiMart with your order number and the affected items. Before ordering, ask support to confirm the return eligibility, reporting window and refund process for the specific listing.</p>
        <Link className="underline" href="/bodhimart/orders">View your orders</Link>
      </section>
      <section id="privacy" className="space-y-2">
        <h2 className="text-xl font-bold">Privacy and account requests</h2>
        <p>Contact us for questions about your account information or to request access, correction or deletion. In your first message, include your request and the email associated with the account. Keep passwords, verification codes and payment-card details private.</p>
      </section>
      <section id="cancellations" className="space-y-2">
        <h2 className="text-xl font-bold">Cancellations</h2>
        <p>Contact BodhiMart promptly with your order number if you need to cancel. Ask support to confirm the order status and available options.</p>
      </section>
      <section id="support" className="space-y-2">
        <h2 className="text-xl font-bold">Contact BodhiMart</h2>
        <p><a className="underline" href="mailto:ceo@brlps.co.in?subject=BodhiMart%20support">ceo@brlps.co.in</a> · <a className="underline" href="tel:+917667979679">+91 76679 79679</a></p>
      </section>
    </main>
  );
}
