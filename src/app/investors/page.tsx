import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'Investor Information',
  description: 'Explore Bodhi Rural’s operations, platforms and company information, or request an investor conversation.',
  alternates: { canonical: '/investors' },
};

export default function Investors() {
  return (
    <main className="mx-auto max-w-5xl space-y-7 px-4 py-14 text-[#14532d] sm:px-8">
      <header className="space-y-4">
        <h1 className="text-4xl font-extrabold tracking-tight"><Copy en="Investor information" hi="निवेशक जानकारी" /></h1>
        <p className="max-w-2xl text-lg"><Copy en="Bodhi Rural connects farm operations, practical training and market access. Explore the company and its platforms, or request a conversation with our team." hi="बोधी रूरल फार्म संचालन, व्यावहारिक प्रशिक्षण और बाज़ार तक पहुँच को जोड़ता है। कंपनी और उसके प्लेटफ़ॉर्म के बारे में जानें या हमारी टीम से बात करें।" /></p>
      </header>
      <nav aria-label="Investor resources" className="[display:grid] gap-4 sm:grid-cols-2">
        {([
          ['/about', 'Company profile', 'कंपनी का परिचय'],
          ['/projects', 'Areas of work', 'कार्य क्षेत्र'],
          ['/bodhifarm-overview', 'BodhiFarm overview', 'बोधीफ़ार्म का परिचय'],
          ['/bodhimart', 'BodhiMart marketplace', 'बोधीमार्ट बाज़ार'],
        ]).map(([href, en, hi]) => <Link key={href} className="rounded-lg border border-[#dce2d7] bg-[#faf8f2] p-4 font-semibold underline underline-offset-4" href={href}><Copy en={en} hi={hi} /></Link>)}
      </nav>
      <p className="text-sm">Bodhi Rural Livelihood &amp; Agri Private Limited · CIN U46209BR2026PTC083153</p>
      <a className="inline-flex min-h-11 items-center rounded-lg bg-[#14532d] px-4 font-semibold !text-white" href="mailto:ceo@brlps.co.in?subject=Bodhi%20Rural%20investor%20enquiry"><Copy en="Email an investor enquiry" hi="निवेशक पूछताछ ईमेल करें" /></a>
    </main>
  );
}
