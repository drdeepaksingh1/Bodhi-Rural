import Link from 'next/link';
import { Bike, Headphones, Store } from 'lucide-react';
import { Copy } from '../app/bodhimart/language';

const groups = [
  {
    title: 'About', hi: 'हमारे बारे में',
    links: [
      { label: 'About us', hi: 'हमारे बारे में', href: '/about' },
      { label: 'Contact us', hi: 'संपर्क करें', href: '/contact' },
      { label: 'Careers', hi: 'करियर', href: '/careers' },
      { label: 'Projects', hi: 'परियोजनाएँ', href: '/projects' },
      { label: 'Training', hi: 'प्रशिक्षण', href: '/skills-training' },
      { label: 'Trust & transparency', hi: 'विश्वास और पारदर्शिता', href: '/trust' },
    ],
  },
  {
    title: 'Group companies', hi: 'समूह की कंपनियाँ',
    links: [
      { label: 'Tattvabodhini Technologies', hi: 'Tattvabodhini Technologies' },
      { label: 'Bodhi Rural & Agri', hi: 'Bodhi Rural & Agri', href: '/about' },
    ],
  },
  {
    title: 'Our brands', hi: 'हमारे ब्रांड',
    links: [
      { label: 'Bodhivibes', hi: 'Bodhivibes' },
      { label: 'BodhiFarm', hi: 'BodhiFarm', href: '/bodhifarm-overview' },
      { label: 'BodhiMart', hi: 'BodhiMart', href: '/bodhimart' },
      { label: 'Bodhibowl', hi: 'Bodhibowl', href: '/bodhimart/products?search=Bodhibowl' },
      { label: 'Abhinav Bihar', hi: 'Abhinav Bihar' },
    ],
  },
  {
    title: 'Help & policies', hi: 'सहायता और नीतियाँ',
    links: [
      { label: 'Payments & orders', hi: 'भुगतान और ऑर्डर', href: '/bodhimart/help#support' },
      { label: 'Delivery', hi: 'डिलीवरी', href: '/bodhimart/help#delivery' },
      { label: 'Returns & refunds', hi: 'वापसी और रिफंड', href: '/bodhimart/help#returns' },
      { label: 'Cancellations', hi: 'रद्द करना', href: '/bodhimart/help#cancellations' },
      { label: 'Privacy policy', hi: 'गोपनीयता नीति', href: '/privacy-policy' },
      { label: 'Terms & conditions', hi: 'नियम और शर्तें', href: '/terms-and-conditions' },
      { label: 'Disclaimer', hi: 'अस्वीकरण', href: '/disclaimer' },
    ],
  },
];
const footerActions = [
  { Icon: Store, href: '/bodhimart/seller/register', label: 'Become a seller', hi: 'विक्रेता बनें' },
  { Icon: Bike, href: '/bodhimart/delivery/register', label: 'Deliver with BodhiMart', hi: 'बोधीमार्ट के साथ डिलीवरी करें' },
  { Icon: Headphones, href: '/bodhimart/help', label: 'Help centre', hi: 'सहायता केंद्र' },
];
const linkStyle = 'rounded-sm underline-offset-4 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';

export default function Footer() {
  return (
    <footer data-site-footer className="border-t-2 border-[#85a971] bg-[#13271f] text-[#e3ebe5]">
      <div className="mx-auto grid-cols-2 gap-x-5 gap-y-7 px-5 py-8 [display:grid] sm:grid-cols-3 lg:max-w-[1320px] lg:grid-cols-[1fr_1.2fr_.85fr_1.15fr_1.55fr] lg:gap-x-8 lg:py-10">
        {groups.map(({ title, hi, links }) => (
          <section key={title}>
            <h2 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#b4c7b8]"><Copy en={title} hi={hi} /></h2>
            <ul className="space-y-1.5 break-words text-[13px] leading-snug">
              {links.map((link) => (
                <li key={link.label}>
                  {link.href
                    ? <Link className={linkStyle} href={link.href}><Copy en={link.label} hi={link.hi} /></Link>
                    : <Copy en={link.label} hi={link.hi} />}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="col-span-2 border-t border-white/15 pt-5 sm:col-span-2 lg:col-span-1 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#b4c7b8]"><Copy en="Registered office" hi="पंजीकृत कार्यालय" /></h2>
          <address className="space-y-1 text-[13px] not-italic leading-relaxed">
            <p className="font-semibold text-white">Bodhi Rural Livelihood &amp; Agri Pvt. Ltd.</p>
            <p><Copy en="Islampur, Nalanda, Bihar, India – 801303" hi="इस्लामपुर, नालंदा, बिहार, भारत – 801303" /></p>
            <p>CIN U46209BR2026PTC083153</p>
            <p><Link className={linkStyle} href="tel:+917667979679">+91 76679 79679</Link></p>
            <p><Link className={linkStyle} href="mailto:ceo@brlps.co.in">ceo@brlps.co.in</Link></p>
          </address>
        </section>
      </div>
      <div className="border-t border-white/15 bg-[#0d2018]">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-3 text-xs">
          <nav aria-label="Marketplace services" className="flex flex-wrap gap-x-5 gap-y-2">
            {footerActions.map(({ Icon, href, label, hi }) => (
              <Link key={href} href={href} className={`inline-flex items-center gap-1.5 ${linkStyle}`}>
                <Icon size={15} aria-hidden="true" className="text-[#cae2ac]" /><Copy en={label} hi={hi} />
              </Link>
            ))}
          </nav>
          <small className="text-xs text-[#c2cfc5]">© {new Date().getFullYear()} Bodhi Rural Livelihood &amp; Agri Pvt. Ltd.</small>
        </div>
      </div>
    </footer>
  );
}
