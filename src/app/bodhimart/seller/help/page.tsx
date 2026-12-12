import Link from 'next/link';

const resources = [
  { en: 'Listings and pricing', href: '/bodhimart/seller/products', text: 'Review listing status, edit products, and change selling prices.' },
  { en: 'Stock and availability', href: '/bodhimart/seller/inventory', text: 'Check low stock or adjust available quantities.' },
  { en: 'Returns and refunds', href: '/bodhimart/seller/orders?stage=returns', text: 'Find orders with a return or refund status. Contact support for the next step.' },
  { en: 'Payment queries', href: '/bodhimart/seller/sales', text: 'Check buyer payment status and get the seller order number before contacting support.' },
];

export default function SellerHelpPage() {
  return (
    <main className="seller-main">
      <header className="seller-panel"><h1 className="seller-title">Seller support</h1><p className="seller-subtitle">Get help with your BodhiMart shop.</p></header>
      <div className="grid gap-3 sm:grid-cols-2">
        {resources.map(({ en, href, text }) => <section className="seller-panel" key={href}>
          <h2 className="font-bold">{en}</h2><p className="seller-subtitle">{text}</p>
          <Link className="mt-3 inline-flex text-sm font-semibold text-green-800 underline" href={href}>Open {en.toLowerCase()}</Link>
        </section>)}
      </div>
      <section className="seller-panel">
        <h2 className="text-lg font-extrabold">Contact BodhiMart</h2>
        <p className="seller-subtitle">Include your seller ID and the relevant order number when contacting support.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a className="seller-contact" href="mailto:ceo@brlps.co.in?subject=BodhiMart%20seller%20support">Email support</a>
          <a className="text-sm font-semibold text-green-800 underline" href="tel:+917667979679">Call +91 76679 79679</a>
        </div>
      </section>
    </main>
  );
}
