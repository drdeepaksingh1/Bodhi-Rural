import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import MobileOtpForm from '../../../login/MobileOtpForm';
import { Copy } from '../../language';

const accounts = [
  { role: 'buyer', href: '/bodhimart/account' },
  { role: 'seller', href: '/bodhimart/seller/shop' },
  { role: 'delivery', href: '/bodhimart/delivery' },
  { role: 'admin', href: '/dashboard/marketplace' },
] as const;

export default async function MobileSignInSettings({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const account = accounts.find(({ role }) => role === from) ?? accounts[0];
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    const returnPath = `/bodhimart/account/mobile?from=${account.role}`;
    redirect(`/login?account=${account.role}&redirect=${encodeURIComponent(returnPath)}`);
  }

  const confirmedPhone = user.phone_confirmed_at && user.phone ? user.phone.slice(-4) : null;

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-6 text-[#172820] sm:py-10">
      <Link href={account.href} className="inline-flex min-h-10 items-center text-sm font-semibold text-[#175735] underline">
        <Copy en="Back to account" hi="खाते पर वापस जाएँ" />
      </Link>
      <section className="mt-2 rounded-2xl border border-[#d6e8d8] bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-xl font-extrabold"><Copy en="Mobile sign-in" hi="मोबाइल लॉगिन" /></h1>
        <p className="mb-5 mt-2 text-sm text-[#415649]">
          <Copy en="Verify a mobile number to use SMS codes to sign in to this account. You can still sign in with email." hi="इस खाते में एसएमएस कोड से लॉगिन करने के लिए अपना मोबाइल नंबर सत्यापित करें। आप ईमेल से भी लॉगिन कर सकते हैं।" />
        </p>
        {confirmedPhone && (
          <p className="mb-4 text-sm font-semibold text-[#175735]">
            <Copy en={`Current verified number ends in ${confirmedPhone}.`} hi={`वर्तमान सत्यापित नंबर के अंतिम चार अंक ${confirmedPhone} हैं।`} />
          </p>
        )}
        <MobileOtpForm mode="link" userId={user.id} />
      </section>
    </main>
  );
}
