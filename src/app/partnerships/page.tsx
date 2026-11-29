import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'Partnerships',
  description: 'Discuss rural livelihood programmes, research, training or sourcing with Bodhi Rural.',
  alternates: { canonical: '/partnerships' },
};

export default function Partnerships() {
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-14 text-[#14532d]">
    <h1 className="text-4xl font-extrabold tracking-tight"><Copy en="Partner with Bodhi Rural" hi="बोधी रूरल के साथ साझेदारी करें" /></h1>
    <p className="max-w-2xl text-lg"><Copy en="Tell us about your organisation, where you work and what you want to accomplish. We welcome enquiries about rural programmes, research, training and market access." hi="अपने संगठन, कार्यक्षेत्र और उद्देश्य के बारे में बताएँ। ग्रामीण कार्यक्रम, शोध, प्रशिक्षण और बाज़ार तक पहुँच से जुड़ी पूछताछ का स्वागत है।" /></p>
    <ul className="[display:grid] list-none gap-3 p-0 sm:grid-cols-2">
      {([['CSR programmes','सीएसआर कार्यक्रम'],['NGOs and community organisations','गैर-सरकारी और सामुदायिक संगठन'],['Academic and training institutions','शैक्षणिक और प्रशिक्षण संस्थान'],['Government agencies','सरकारी संस्थाएँ'],['Private sector and buyers','निजी क्षेत्र और खरीदार']]).map(([en,hi]) => <li key={en} className="rounded-lg border border-[#dce2d7] bg-[#faf8f2] p-4 font-semibold"><Copy en={en} hi={hi} /></li>)}
    </ul>
    <div className="flex flex-wrap gap-5 font-semibold underline underline-offset-4">
      <Link href="/contact?topic=partnership#enquiry"><Copy en="Prepare a partnership enquiry" hi="साझेदारी पूछताछ तैयार करें" /></Link>
      <Link id="institutions" href="/contact?topic=institutional#enquiry"><Copy en="Government and institutional enquiries" hi="सरकारी और संस्थागत पूछताछ" /></Link>
      <Link href="/bodhimart/business-enquiry"><Copy en="Discuss bulk sourcing" hi="थोक खरीद पर चर्चा करें" /></Link>
      <Link href="/contact"><Copy en="Other enquiries" hi="अन्य पूछताछ" /></Link>
    </div>
  </main>;
}
