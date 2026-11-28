import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'BodhiFarm | Farm Operations and Reporting',
  description: 'Explore BodhiFarm, the Bodhi Rural workspace for farm operations, production and reporting.',
  alternates: { canonical: '/bodhifarm-overview' },
};

const features = [
  { en: 'Farmer and farm records', hi: 'किसान और फार्म रिकॉर्ड', detail: 'Keep farmer profiles and farm details together.', detailHi: 'किसान प्रोफ़ाइल और फार्म की जानकारी एक जगह रखें।' },
  { en: 'Poultry batch tracking', hi: 'मुर्गीपालन बैच की निगरानी', detail: 'Track batches and record production across the farming cycle.', detailHi: 'पालन चक्र के दौरान बैच और उत्पादन दर्ज करें।' },
  { en: 'Feed and payments', hi: 'चारा और भुगतान', detail: 'Review feed activity and payment records in one workspace.', detailHi: 'चारा और भुगतान के रिकॉर्ड एक जगह देखें।' },
  { en: 'Reporting and coordination', hi: 'रिपोर्ट और समन्वय', detail: 'Give authorised teams a shared view of field activity.', detailHi: 'अधिकृत टीमों को क्षेत्र की गतिविधियाँ देखने की सुविधा दें।' },
];

export default function BodhiFarmOverview() {
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-5 py-14 text-[#173b2b]">
      <section className="space-y-4">
        <h1 className="text-4xl font-bold"><Copy en="Manage farm operations in one place" hi="फार्म का काम एक जगह संभालें" /></h1>
        <p className="max-w-2xl"><Copy en="BodhiFarm helps authorised teams manage farmer and farm records, track poultry batches and production, and review feed and payment records." hi="बोधीफ़ार्म अधिकृत टीमों को किसान और फार्म रिकॉर्ड, मुर्गीपालन बैच, उत्पादन, चारा और भुगतान रिकॉर्ड संभालने में मदद करता है।" /></p>
      </section>
      <ul className="grid list-none gap-4 p-0 sm:grid-cols-2">
        {features.map(({ en, hi, detail, detailHi }) => (
          <li key={en} className="rounded-xl border border-[#dedfd4] bg-[#fff8e9] p-5">
            <h2 className="font-bold"><Copy en={en} hi={hi} /></h2>
            <p className="mt-2"><Copy en={detail} hi={detailHi} /></p>
          </li>
        ))}
      </ul>
      <nav aria-label="BodhiFarm" className="flex flex-wrap gap-x-6 gap-y-3 font-semibold underline">
        <Link href="/farmer/register"><Copy en="Farmer registration" hi="किसान पंजीकरण" /></Link>
        <Link href="/login?redirect=%2Fbodhifarm"><Copy en="Staff sign-in" hi="कर्मचारी लॉग इन" /></Link>
        <Link href="/contact"><Copy en="Discuss a demo or partnership" hi="डेमो या साझेदारी पर चर्चा करें" /></Link>
      </nav>
    </main>
  );
}
