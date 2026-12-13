'use client';

import { useEffect, useState } from 'react';
import { readAuthProviders, socialProviders } from '../../lib/supabase/auth-providers';
import { Copy } from '../bodhimart/language';

export default function SocialSignIn({ account, next, switchDelivery, disabled }: {
  account: string | null;
  next: string;
  switchDelivery: boolean;
  disabled: boolean;
}) {
  const [providers, setProviders] = useState<Awaited<ReturnType<typeof readAuthProviders>>>(null);

  useEffect(() => {
    const controller = new AbortController();
    void readAuthProviders(controller.signal).then((result) => {
      if (!controller.signal.aborted) setProviders(result);
    });
    return () => controller.abort();
  }, []);

  const available = socialProviders.filter(({ id }) => providers?.[id] === true);
  if (!available.length) return null;

  return (
    <form method="post" action="/auth/oauth" className="mt-4 space-y-2 border-t border-[#e2ebe3] pt-3">
      {account && <input type="hidden" name="account" value={account} />}
      <input type="hidden" name="next" value={next} />
      {switchDelivery && <input type="hidden" name="switch" value="1" />}
      <p className="text-xs text-[#486253]">
        <Copy en="Already have an account? Use the same verified email." hi="पहले से खाता है? उसी सत्यापित ईमेल का इस्तेमाल करें।" />
      </p>
      {available.map(({ id, name }) => (
        <button type="submit" key={id} name="provider" value={id} disabled={disabled}
          className="min-h-10 w-full rounded-lg border border-[#cad9ce] bg-white px-3 text-sm font-bold text-[#173b2b] hover:bg-[#f2f7f1] disabled:opacity-60">
          <Copy en={`Continue with ${name}`} hi={`${name} से जारी रखें`} />
        </button>
      ))}
    </form>
  );
}
