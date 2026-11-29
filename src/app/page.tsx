import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Copy } from './bodhimart/language';

export const metadata: Metadata = {
  title: 'Bodhi Rural | India’s Rural Livelihood Ecosystem',
  description: 'Connecting agriculture, rural enterprises, technology and markets for inclusive growth.',
  alternates: { canonical: '/' },
};

const areas = [
  ['Agriculture', 'कृषि', 'Crop production, horticulture and access to farm inputs.', 'फसल उत्पादन, बागवानी और कृषि सामग्री तक पहुँच।'],
  ['Livestock & dairy', 'पशुपालन और डेयरी', 'Farm operations, production records and market connections.', 'फार्म संचालन, उत्पादन रिकॉर्ड और बाज़ार से जुड़ाव।'],
  ['Fisheries', 'मत्स्य पालन', 'Aquaculture opportunities with local producers.', 'स्थानीय उत्पादकों के साथ जलीय कृषि के अवसर।'],
  ['Food processing', 'खाद्य प्रसंस्करण', 'Aggregation, packaging and routes to market.', 'उत्पादों का संग्रह, पैकेजिंग और बाज़ार तक पहुँच।'],
  ['Agri technology', 'कृषि प्रौद्योगिकी', 'Digital tools for farm operations and commerce.', 'फार्म संचालन और व्यापार के लिए डिजिटल उपकरण।'],
  ['Skills development', 'कौशल विकास', 'Practical learning for farmers, groups and enterprises.', 'किसानों, समूहों और उद्यमों के लिए व्यावहारिक प्रशिक्षण।'],
];

const stages = [
  ['Production', 'उत्पादन'], ['Aggregation', 'संग्रह'], ['Processing', 'प्रसंस्करण'],
  ['Market access', 'बाज़ार तक पहुँच'], ['Digital services', 'डिजिटल सेवाएँ'], ['Impact', 'प्रभाव'],
];

const opportunities = [
  ['/farmer/register', 'Register as a farmer', 'किसान पंजीकरण'],
  ['/farmer-network', 'Enquire as an SHG', 'स्वयं सहायता समूह के रूप में पूछताछ करें'],
  ['/partnerships', 'Become a partner', 'साझेदार बनें'],
  ['/skills-training', 'Host a training', 'प्रशिक्षण आयोजित करें'],
  ['/farmer-network', 'Join as an entrepreneur', 'उद्यमी के रूप में जुड़ें'],
];

const width = 'mx-auto w-full max-w-[1304px] px-4 sm:px-8';
const secondary = 'inline-flex min-h-11 items-center rounded-lg border border-[#14532d] px-4 py-2 text-sm font-bold text-[#14532d] hover:bg-[#edf2e8] focus-visible:outline focus-visible:outline-offset-4';
const heading = 'text-3xl font-extrabold tracking-tight text-[#14532d] sm:text-5xl';

export default function HomePage() {
  return (
    <main className="bg-[#faf8f2] text-[#1f2937]">
      <section className={width + ' [display:grid] gap-8 py-8 lg:grid-cols-2 lg:py-14'}>
        <div className="flex flex-col justify-center gap-5">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#854207]"><Copy en="India’s Rural Livelihood Ecosystem" hi="भारत का ग्रामीण आजीविका तंत्र" /></p>
          <h1 className="max-w-[11ch] text-[clamp(2.6rem,6vw,6.35rem)] font-extrabold leading-[1.03] tracking-[-0.055em] text-[#14532d]">
            <Copy en="Building Sustainable Rural Livelihoods" hi="टिकाऊ ग्रामीण आजीविका का निर्माण" />
          </h1>
          <p className="max-w-lg text-lg leading-relaxed text-[#4b5d52]"><Copy en="Connecting agriculture, rural enterprises, technology and markets for inclusive growth." hi="समावेशी विकास के लिए कृषि, ग्रामीण उद्यमों, प्रौद्योगिकी और बाज़ारों को जोड़ना।" /></p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/bodhimart" className={secondary + ' !bg-[#14532d] !text-white'}><Copy en="Explore BodhiMart" hi="बोधीमार्ट देखें" /></Link>
            <Link href="/farmer-network" className={secondary}><Copy en="Join Farmer Network" hi="किसान नेटवर्क से जुड़ें" /></Link>
            <Link href="/partnerships" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#14532d] underline underline-offset-4"><Copy en="Partner With Us" hi="हमारे साथ साझेदारी करें" /> <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <figure className="relative m-0 min-h-[260px] overflow-hidden rounded-lg bg-[#dde6d6] sm:min-h-[390px] lg:min-h-[530px]">
          <Image src="/branding/bodhi-rural-hero-v2.webp" alt="Fields and homes in a rural landscape" fill preload sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#142819] to-transparent px-5 pb-4 pt-12 text-sm text-white"><Copy en="Rooted in Bihar · Islampur, Nalanda" hi="बिहार से जुड़े · इस्लामपुर, नालंदा" /></figcaption>
        </figure>
      </section>

      <section aria-labelledby="impact-title" className="border-y border-[#dce2d7] bg-[#edf2e8] py-8">
        <div className={width}>
          <h2 id="impact-title" className="text-2xl font-extrabold text-[#14532d]"><Copy en="Impact at a glance" hi="प्रभाव की एक झलक" /></h2>
          <p className="mt-2 text-[#4b5d52]"><Copy en="Verified figures will be published here." hi="सत्यापित आँकड़े यहाँ प्रकाशित किए जाएँगे।" /></p>
          <ul className="mt-6 [display:grid] list-none grid-cols-2 gap-x-4 gap-y-3 p-0 lg:grid-cols-5">
            {([['Farmers connected','जुड़े किसान'],['SHGs supported','सहायता प्राप्त समूह'],['Rural entrepreneurs','ग्रामीण उद्यमी'],['Projects','परियोजनाएँ'],['Districts covered','कार्य क्षेत्र के जिले']]).map(([en,hi]) => <li key={en} className="border-t-2 border-[#ca8a04] pt-3 text-sm font-semibold"><Copy en={en} hi={hi} /></li>)}
          </ul>
        </div>
      </section>

      <section id="businesses" className={width + ' py-12 sm:py-16'}>
        <h2 className={heading}><Copy en="From production to prosperity" hi="उत्पादन से समृद्धि तक" /></h2>
        <ol className="mt-7 [display:grid] list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-6">
          {stages.map(([en,hi]) => <li key={en} className="border-t-2 border-[#ca8a04] bg-[#edf2e8] p-4 font-bold text-[#14532d]"><Copy en={en} hi={hi} /></li>)}
        </ol>
        <nav className="mt-6 flex flex-wrap gap-3" aria-label="Bodhi Rural platforms">
          <Link href="/bodhifarm-overview" className={secondary}>BodhiFarm</Link>
          <Link href="/bodhimart" className={secondary}>BodhiMart</Link>
          <Link href="/skills-training" className={secondary}><Copy en="Skills & Training" hi="कौशल और प्रशिक्षण" /></Link>
        </nav>
      </section>

      <section className="border-y border-[#dce2d7] bg-[#edf2e8] py-12 sm:py-16">
        <div className={width}>
          <h2 className={heading}><Copy en="Areas of work" hi="कार्य क्षेत्र" /></h2>
          <div className="mt-7 [display:grid] gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {areas.map(([en,hi,detail,detailHi]) => <article key={en} className="rounded-lg border border-[#dce2d7] bg-[#fffdf7] p-5">
              <h3 className="text-xl font-bold text-[#14532d]"><Copy en={en} hi={hi} /></h3>
              <p className="mt-2 leading-relaxed text-[#4b5d52]"><Copy en={detail} hi={detailHi} /></p>
            </article>)}
          </div>
        </div>
      </section>

      <section className="bg-[#f1eadc] py-12 sm:py-16">
        <div className={width}>
          <h2 className={heading}><Copy en="People behind the progress" hi="प्रगति के पीछे के लोग" /></h2>
          <p className="mt-3 max-w-xl text-[#4b5d52]"><Copy en="Explore stories from farmers, women’s self-help groups and rural enterprises as they become available." hi="किसानों, महिला स्वयं सहायता समूहों और ग्रामीण उद्यमों की कहानियाँ उपलब्ध होने पर यहाँ देखें।" /></p>
          <Link href="/success-stories" className={secondary + ' mt-5'}><Copy en="Explore success stories" hi="सफलता की कहानियाँ देखें" /></Link>
        </div>
      </section>

      <section className={width + ' py-12 sm:py-16'}>
        <h2 className={heading}><Copy en="Find your opportunity" hi="अपने लिए अवसर खोजें" /></h2>
        <div className="mt-6 flex flex-wrap gap-3">
          {opportunities.map(([href,en,hi]) => <Link key={en} href={href} className={secondary}><Copy en={en} hi={hi} /></Link>)}
        </div>
      </section>
      <section className="bg-[#14532d] py-10 text-white">
        <div className={width + ' flex flex-wrap items-center justify-between gap-5'}>
          <div><h2 className="text-3xl font-extrabold"><Copy en="Growing Together" hi="साथ मिलकर बढ़ें" /></h2><p className="mt-2"><Copy en="Work with Bodhi Rural on a programme, sourcing opportunity or training initiative." hi="कार्यक्रम, खरीद या प्रशिक्षण पहल पर बोधी रूरल के साथ काम करें।" /></p></div>
          <Link href="/partnerships" className={secondary + ' !bg-[#faf8f2]'}><Copy en="Discuss a partnership" hi="साझेदारी पर चर्चा करें" /></Link>
        </div>
      </section>
    </main>
  );
}
