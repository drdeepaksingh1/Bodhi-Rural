import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'BodhiFarm | Farm Operations and Reporting',
  description: 'Explore BodhiFarm, the Bodhi Rural workspace for farm operations, production and reporting.',
  alternates: { canonical: '/bodhifarm-overview' },
};

export default function BodhiFarmOverview() {
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-5 py-14 text-[#173b2b]">
      <section className="space-y-4">
        <h1 className="text-4xl font-bold">BodhiFarm</h1>
        <p className="max-w-2xl"><Copy en="BodhiFarm helps authorised teams manage farmer and farm records, track poultry batches and production, and review feed and payment records." hi="बोधीफ़ार्म अधिकृत टीमों को किसान और फार्म रिकॉर्ड, मुर्गीपालन बैच, उत्पादन, चारा और भुगतान रिकॉर्ड संभालने में मदद करता है।" /></p>
      </section>
      <nav aria-label="BodhiFarm" className="flex flex-wrap gap-x-6 gap-y-3 font-semibold underline">
        <Link href="/farmer/register"><Copy en="Farmer registration" hi="किसान पंजीकरण" /></Link>
        <Link href="/bodhifarm"><Copy en="Staff sign-in" hi="कर्मचारी लॉग इन" /></Link>
        <Link href="/contact"><Copy en="Discuss a demo or partnership" hi="डेमो या साझेदारी पर चर्चा करें" /></Link>
      </nav>
    </main>
  );
}
