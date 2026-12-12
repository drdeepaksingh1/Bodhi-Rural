import { Bike, ChevronRight, ShieldCheck, ShoppingBag, Store } from 'lucide-react';
import Link from 'next/link';
import { Copy } from '../language';

const accounts = [
  { id: 'buyer', label: 'Buyer', hi: 'खरीदार', detail: 'Shop and track your orders', detailHi: 'खरीदारी करें और ऑर्डर देखें', href: '/bodhimart/products', register: '/bodhimart/register', action: 'Create a buyer account', actionHi: 'खरीदार खाता बनाएँ', Icon: ShoppingBag },
  { id: 'seller', label: 'Seller', hi: 'विक्रेता', detail: 'Manage your shop and orders', detailHi: 'दुकान और ऑर्डर प्रबंधित करें', href: '/bodhimart/seller/dashboard', register: '/bodhimart/seller/register', action: 'Apply to sell', actionHi: 'बेचने के लिए आवेदन करें', Icon: Store },
  { id: 'delivery', label: 'Delivery partner', hi: 'डिलीवरी पार्टनर', detail: 'Open offers and assignments', detailHi: 'ऑफ़र और असाइनमेंट देखें', href: '/bodhimart/delivery', register: '/bodhimart/delivery/register', action: 'Apply to deliver', actionHi: 'डिलीवरी के लिए आवेदन करें', Icon: Bike },
  { id: 'admin', label: 'Admin', hi: 'एडमिन', detail: 'Manage marketplace operations', detailHi: 'मार्केटप्लेस का संचालन करें', href: '/dashboard/marketplace', Icon: ShieldCheck },
];

export default function BodhiMartLoginChoicePage() {
  return (
    <main className="bg-[#f5f8f3] px-4 py-7 text-[#173a29] sm:py-9">
      <section className="mx-auto max-w-[860px]">
        <Link href="/bodhimart" className="text-xs font-semibold text-[#27623b] hover:underline">
          <Copy en="← Back to BodhiMart" hi="← बोधीमार्ट पर लौटें" />
        </Link>
        <h1 className="mb-4 mt-2 text-2xl font-bold sm:text-[27px]"><Copy en="Sign in to BodhiMart" hi="बोधीमार्ट में लॉग इन करें" /></h1>
        <div className="gap-3 [display:grid] sm:grid-cols-2">
          {accounts.map(({ id, label, hi, detail, detailHi, href, register, action, actionHi, Icon }) => (
            <article key={id} className="min-w-0 rounded-xl border border-[#dce8de] bg-white px-3.5 py-3 shadow-sm">
              <Link href={`/login?account=${id}&redirect=${encodeURIComponent(href)}`}
                className="flex min-h-11 items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-800">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#e9f3e8] text-[#145137]">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold"><Copy en={label} hi={hi} /></span>
                  <span className="block text-xs text-[#53665b]"><Copy en={detail} hi={detailHi} /></span>
                </span>
                <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
              </Link>
              {register && action && actionHi && <Link className="ml-10 mt-2 inline-flex min-h-7 items-center text-xs font-semibold text-[#28603e] underline underline-offset-2" href={register}>
                <Copy en={action} hi={actionHi} />
              </Link>}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
