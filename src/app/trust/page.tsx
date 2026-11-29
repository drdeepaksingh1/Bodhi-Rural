import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'Trust & Transparency',
  description: 'Find Bodhi Rural’s company details, policies and contact information.',
  alternates: { canonical: '/trust' },
};

export default function TrustPage() {
  return <main className="mx-auto max-w-5xl space-y-8 px-4 py-12 text-[#14532d] sm:px-8">
    <h1 className="text-4xl font-extrabold"><Copy en="Trust & Transparency" hi="विश्वास और पारदर्शिता" /></h1>
    <p><Copy en="Find company details, current policies and ways to request documents." hi="कंपनी की जानकारी, वर्तमान नीतियाँ और दस्तावेज़ माँगने के तरीके देखें।" /></p>
    <section className="space-y-4 rounded-xl border border-[#dce2d7] bg-[#faf8f2] p-5">
      <h2 className="text-2xl font-bold"><Copy en="Company details" hi="कंपनी की जानकारी" /></h2>
      <p>Bodhi Rural Livelihood &amp; Agri Private Limited</p>
      <p>CIN U46209BR2026PTC083153</p>
      <address className="not-italic"><Copy en="Islampur, Nalanda, Bihar 801303, India" hi="इस्लामपुर, नालंदा, बिहार 801303, भारत" /></address>
    </section>
    <nav aria-label="Company policies" className="flex flex-wrap gap-4 font-semibold underline">
      <Link href="/privacy-policy"><Copy en="Privacy Policy" hi="गोपनीयता नीति" /></Link>
      <Link href="/terms-and-conditions"><Copy en="Terms & Conditions" hi="नियम और शर्तें" /></Link>
      <Link href="/disclaimer"><Copy en="Disclaimer" hi="अस्वीकरण" /></Link>
    </nav>
    <Link className="inline-flex min-h-11 items-center rounded-lg bg-[#14532d] px-4 font-semibold !text-white" href="/contact?topic=documents#enquiry"><Copy en="Ask about a document" hi="दस्तावेज़ के बारे में पूछें" /></Link>
  </main>;
}
