import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'Farmer and SHG Network',
  description: 'Find training, farm services and market opportunities for farmers, groups and rural enterprises.',
  alternates: { canonical: '/farmer-network' },
};

const resources = [
  ['/skills-training', 'Learning and events', 'प्रशिक्षण और कार्यक्रम', 'Find practical training and confirmed sessions.', 'व्यावहारिक प्रशिक्षण और पुष्टि किए गए सत्र देखें।'],
  ['/bodhimart/business-enquiry?type=supplier', 'Market access', 'बाज़ार तक पहुँच', 'Tell us about the products you want to supply.', 'उन उत्पादों के बारे में बताएँ जिन्हें आप आपूर्ति करना चाहते हैं।'],
  ['/contact?topic=farmer-help#enquiry', 'Farmer and group help', 'किसान और समूह सहायता', 'Ask about registration, training or farm services.', 'पंजीकरण, प्रशिक्षण या कृषि सेवाओं के बारे में पूछें।'],
];

export default function FarmerNetwork() {
  return <main className="bg-[#faf8f2] text-[#14532d]">
    <header className="bg-[#edf2e8]">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-12 sm:px-8">
        <h1 className="max-w-3xl text-4xl font-extrabold sm:text-5xl"><Copy en="Find people, learn new skills and reach new markets" hi="लोगों से जुड़ें, नए कौशल सीखें और नए बाज़ारों तक पहुँचें" /></h1>
        <p><Copy en="Join as a farmer, self-help group representative or rural entrepreneur." hi="किसान, स्वयं सहायता समूह के प्रतिनिधि या ग्रामीण उद्यमी के रूप में जुड़ें।" /></p>
        <a className="inline-flex min-h-11 items-center rounded-lg bg-[#14532d] px-4 font-semibold !text-white" href="#join-network-title"><Copy en="Join the network" hi="नेटवर्क से जुड़ें" /></a>
      </div>
    </header>
      <section aria-labelledby="join-network-title" className="mx-auto max-w-6xl space-y-4 px-4 py-8 text-[#14532d] sm:px-8">
        <h2 id="join-network-title" className="text-2xl font-bold"><Copy en="Join the rural network" hi="ग्रामीण नेटवर्क से जुड़ें" /></h2>
        <div className="[display:grid] gap-4 sm:grid-cols-3">
          <article className="rounded-lg border border-[#dce2d7] bg-[#faf8f2] p-4">
            <h3 className="font-bold"><Copy en="Farmers" hi="किसान" /></h3>
            <p className="my-2"><Copy en="Register your interest in farm services and training." hi="कृषि सेवाओं और प्रशिक्षण के लिए अपनी रुचि दर्ज करें।" /></p>
            <Link className="font-semibold underline" href="/farmer/register"><Copy en="Register as a farmer" hi="किसान पंजीकरण करें" /></Link>
          </article>
          <article id="shg" className="scroll-mt-4 rounded-lg border border-[#dce2d7] bg-[#faf8f2] p-4">
            <h3 className="font-bold"><Copy en="Self-help groups" hi="स्वयं सहायता समूह" /></h3>
            <p className="my-2"><Copy en="Tell us your group name, district and the support you need." hi="अपने समूह का नाम, जिला और ज़रूरी सहायता बताएँ।" /></p>
            <Link className="font-semibold underline" href="/contact?topic=farmer-help#enquiry"><Copy en="Prepare a group enquiry" hi="समूह की पूछताछ तैयार करें" /></Link>
          </article>
          <article id="enterprise" className="scroll-mt-4 rounded-lg border border-[#dce2d7] bg-[#faf8f2] p-4">
            <h3 className="font-bold"><Copy en="Rural enterprises" hi="ग्रामीण उद्यम" /></h3>
            <p className="my-2"><Copy en="Ask about product sourcing, packaging or market access." hi="उत्पाद खरीद, पैकेजिंग या बाज़ार तक पहुँच के बारे में पूछें।" /></p>
            <Link className="font-semibold underline" href="/bodhimart/business-enquiry?type=supplier"><Copy en="Open the supplier enquiry" hi="आपूर्तिकर्ता पूछताछ खोलें" /></Link>
          </article>
        </div>
      </section>
    <section className="mx-auto max-w-6xl space-y-4 px-4 pb-12 sm:px-8">
      <h2 className="text-2xl font-bold"><Copy en="Find support and opportunities" hi="सहायता और अवसर खोजें" /></h2>
      <ul className="[display:grid] list-none gap-4 p-0 sm:grid-cols-3">
        {resources.map(([href, en, hi, description, descriptionHi]) => <li key={href} className="space-y-2 rounded-lg border border-[#dce2d7] bg-white p-4">
          <h3><Link className="font-bold underline" href={href}><Copy en={en} hi={hi} /></Link></h3>
          <p><Copy en={description} hi={descriptionHi} /></p>
        </li>)}
      </ul>
    </section>
  </main>;
}
