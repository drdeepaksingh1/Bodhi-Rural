import type { Metadata } from 'next';
import Link from 'next/link';
import { Copy } from '../bodhimart/language';

export const metadata: Metadata = {
  title: 'Success Stories | Bodhi Rural',
  description: 'Stories from farmers, women’s self-help groups and rural enterprises supported by Bodhi Rural.',
  alternates: { canonical: '/success-stories' },
};

export default function SuccessStories() {
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-14 text-[#14532d]">
    <h1 className="text-4xl font-extrabold tracking-tight"><Copy en="People behind the progress" hi="प्रगति के पीछे के लोग" /></h1>
    <p className="max-w-2xl text-lg"><Copy en="We publish farmer, self-help group and enterprise stories after participants approve publication and their outcomes are verified." hi="हम किसानों, स्वयं सहायता समूहों और उद्यमों की कहानियाँ उनकी अनुमति और परिणामों के सत्यापन के बाद प्रकाशित करते हैं।" /></p>
    <div className="flex flex-wrap gap-5 font-semibold underline underline-offset-4">
      <a href="mailto:ceo@brlps.co.in?subject=Share%20a%20Bodhi%20Rural%20story"><Copy en="Share a story" hi="अपनी कहानी साझा करें" /></a>
      <Link href="/projects"><Copy en="Explore areas of work" hi="कार्य क्षेत्र देखें" /></Link>
    </div>
  </main>;
}
