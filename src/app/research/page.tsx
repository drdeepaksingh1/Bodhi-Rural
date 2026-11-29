import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'Research Collaboration',
  description: 'Discuss rural livelihood research, field learning and market access with Bodhi Rural.',
  alternates: { canonical: '/research' },
};

export default function ResearchPage() {
  return <main className="mx-auto max-w-5xl space-y-8 px-4 py-12 text-[#14532d] sm:px-8">
    <h1 className="text-4xl font-extrabold"><Copy en="Research collaboration" hi="शोध सहयोग" /></h1>
    <p className="max-w-2xl"><Copy en="We welcome enquiries about rural livelihoods, producer market access and practical learning. Tell us your research question, institution, geography and timeline." hi="ग्रामीण आजीविका, उत्पादकों की बाज़ार तक पहुँच और व्यावहारिक प्रशिक्षण पर शोध प्रस्तावों का स्वागत है। अपना शोध प्रश्न, संस्था, क्षेत्र और समय-सीमा बताएँ।" /></p>
    <p className="max-w-2xl"><Copy en="If your proposal involves fieldwork or data access, describe the information needed and your consent and data protection arrangements." hi="यदि प्रस्ताव में क्षेत्रीय कार्य या डेटा की आवश्यकता है, तो ज़रूरी जानकारी, सहमति और डेटा सुरक्षा की व्यवस्था बताएँ।" /></p>
    <div className="flex flex-wrap gap-5 font-semibold underline">
      <Link href="/contact?topic=research#enquiry"><Copy en="Request research collaboration" hi="शोध सहयोग का अनुरोध करें" /></Link>
      <Link href="/projects"><Copy en="Explore areas of work" hi="कार्य क्षेत्र देखें" /></Link>
    </div>
  </main>;
}
