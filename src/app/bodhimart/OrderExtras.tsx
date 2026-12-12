'use client';

import Link from 'next/link';
import { useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { buyerCartChanged } from './cart-events';
import { Copy } from './language';

const button = 'inline-flex min-h-10 items-center rounded-xl border border-green-700 px-3 text-sm font-bold text-green-800 disabled:opacity-60';

export function OrderAgain({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ready: number; unavailable: number } | null>(null);
  const [failed, setFailed] = useState(false);

  async function restore() {
    setBusy(true);
    setFailed(false);
    try {
      const { data, error } = await createClient().rpc('bodhimart_restore_order_to_cart', { p_order: orderId }).single<{ ready: number; unavailable: number }>();
      if (error || !data) throw error ?? new Error('Missing cart result');
      setResult(data);
      if (data.ready > 0) window.dispatchEvent(new Event(buyerCartChanged));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return <div className="print-controls rounded-xl border border-green-100 p-4">
    <button type="button" onClick={restore} disabled={busy} className={button}>
      {busy ? <Copy en="Checking stock…" hi="स्टॉक जाँच रहे हैं…" /> : <Copy en="Order again" hi="फिर से ऑर्डर करें" />}
    </button>
    {failed && <p role="alert" className="mt-2 text-sm text-red-800"><Copy en="Couldn’t restore the dishes. Please try again." hi="व्यंजन कार्ट में नहीं जुड़ सके। फिर कोशिश करें।" /></p>}
    {result && <div role="status" className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      {result.ready > 0
        ? <><span>{result.ready} <Copy en="available listings in your cart at today’s prices." hi="उपलब्ध व्यंजन आज की कीमत पर आपके कार्ट में हैं।" /></span>
          <Link href="/bodhimart/cart" className="font-bold text-green-800 underline"><Copy en="Review cart" hi="कार्ट देखें" /></Link></>
        : <span><Copy en="None of these dishes could be added." hi="इनमें से कोई व्यंजन नहीं जोड़ा जा सका।" /></span>}
      {result.unavailable > 0 && <span>{result.unavailable} <Copy en="listings left out, including non-restaurant items and unavailable quantities." hi="कुछ सामान छोड़ दिया गया, जैसे गैर-रेस्तराँ उत्पाद और अनुपलब्ध मात्रा।" /></span>}
    </div>}
  </div>;
}

export function BuyerDeliveryCode({ orderId }: { orderId: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  async function showCode() {
    setBusy(true);
    setUnavailable(false);
    try {
      const { data, error } = await createClient().rpc('bodhimart_buyer_delivery_code', { p_order: orderId });
      if (error || typeof data !== 'string' || !/^\d{6}$/.test(data)) throw error ?? new Error('Code unavailable');
      setCode(data);
    } catch {
      setUnavailable(true);
    } finally {
      setBusy(false);
    }
  }

  return <section className="print-controls rounded-xl border border-green-100 p-4">
    <h2 className="font-bold text-green-950"><Copy en="Confirm handover" hi="डिलीवरी की पुष्टि" /></h2>
    <p className="mt-1 text-sm text-slate-700"><Copy en="Share the code with your delivery partner when you receive the order." hi="ऑर्डर मिलने पर ही डिलीवरी पार्टनर को कोड बताएँ।" /></p>
    {code ? <p role="status" className="mt-2 font-mono text-2xl font-bold tracking-widest text-green-950">{code}</p> :
      <button type="button" onClick={showCode} disabled={busy} className={'mt-2 ' + button}>
        {busy ? <Copy en="Loading code…" hi="कोड लोड हो रहा है…" /> : <Copy en="Show delivery code" hi="डिलीवरी कोड दिखाएँ" />}
      </button>}
    {unavailable && <p role="status" className="mt-2 text-sm text-slate-700">
      <Copy en="A code isn’t available for this delivery. Contact support if your delivery partner needs help." hi="इस डिलीवरी का कोड उपलब्ध नहीं है। सहायता के लिए संपर्क करें।" />
    </p>}
  </section>;
}
