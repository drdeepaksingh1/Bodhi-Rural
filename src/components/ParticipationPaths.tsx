import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Copy } from '../app/bodhimart/language';

type Path = { href: string; title: [string, string]; detail: [string, string]; action: [string, string] };

const paths: Path[] = [
  { href: '/research', title: ['Researcher', 'शोधकर्ता'], detail: ['Discuss rural livelihoods research, field learning and market access.', 'ग्रामीण आजीविका, क्षेत्रीय अध्ययन और बाज़ार तक पहुँच पर शोध करें।'], action: ['Explore research collaboration', 'शोध सहयोग देखें'] },
  { href: '/farmer/register', title: ['Farmer', 'किसान'], detail: ['Register with Bodhi Rural and explore farm services.', 'बोधी रूरल में पंजीकरण करें और कृषि सेवाएँ देखें।'], action: ['Register as a farmer', 'किसान पंजीकरण करें'] },
  { href: '/farmer-network#shg', title: ['Self-help group', 'स्वयं सहायता समूह'], detail: ['Ask about group training, aggregation and market access.', 'समूह प्रशिक्षण, उत्पाद संग्रह और बाज़ार तक पहुँच के बारे में पूछें।'], action: ['Explore group opportunities', 'समूह के अवसर देखें'] },
  { href: '/farmer-network#enterprise', title: ['Rural enterprise', 'ग्रामीण उद्यम'], detail: ['Explore sourcing, selling and practical business training.', 'खरीद, बिक्री और व्यावहारिक व्यवसाय प्रशिक्षण के अवसर देखें।'], action: ['Explore enterprise support', 'उद्यम सहायता देखें'] },
  { href: '/bodhimart', title: ['Buyer', 'खरीदार'], detail: ['Shop available products or enquire about bulk sourcing.', 'उपलब्ध उत्पाद खरीदें या थोक खरीद की पूछताछ करें।'], action: ['Explore BodhiMart', 'बोधीमार्ट देखें'] },
  { href: '/partnerships', title: ['Partner', 'साझेदार'], detail: ['Discuss a programme, training or market linkage.', 'कार्यक्रम, प्रशिक्षण या बाज़ार से जुड़ाव पर चर्चा करें।'], action: ['Discuss a partnership', 'साझेदारी पर चर्चा करें'] },
  { href: '/investors', title: ['Investor', 'निवेशक'], detail: ['Review how Bodhi Rural connects operations, learning and commerce.', 'देखें कि बोधी रूरल संचालन, प्रशिक्षण और व्यापार को कैसे जोड़ता है।'], action: ['Review the business', 'व्यवसाय की जानकारी देखें'] },
];

export default function ParticipationPaths() {
  return (
    <section id="opportunities" aria-labelledby="opportunities-heading" className="mx-auto w-full max-w-[1304px] scroll-mt-6 px-4 py-12 sm:px-8 sm:py-16">
      <h2 id="opportunities-heading" className="text-3xl font-extrabold tracking-tight text-[#14532d] sm:text-5xl"><Copy en="Find your next step" hi="अपना अगला कदम चुनें" /></h2>
      <div className="mt-6 [display:grid] gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {paths.map(({ href, title, detail, action }) => (
          <article key={href} className="flex flex-col items-start gap-3 rounded-lg border border-[#dce2d7] bg-[#fffdf7] p-5">
            <h3 className="text-xl font-bold text-[#14532d]"><Copy en={title[0]} hi={title[1]} /></h3>
            <p className="flex-1 text-[#4b5d52]"><Copy en={detail[0]} hi={detail[1]} /></p>
            <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-semibold text-[#14532d] underline underline-offset-4 focus-visible:outline focus-visible:outline-offset-4">
              <Copy en={action[0]} hi={action[1]} /><ArrowUpRight aria-hidden="true" size={16} className="shrink-0" />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
