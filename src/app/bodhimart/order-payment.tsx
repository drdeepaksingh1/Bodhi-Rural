'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy } from './language';

type PaymentState = 'unavailable' | 'available' | 'creating' | 'open' | 'paid' | 'error';
type Action = 'start' | 'refresh' | 'cancel';

export function OrderPayment({ orderId, pickup, preferOnline = false }: { orderId: string; pickup: boolean; preferOnline?: boolean }) {
  const [state, setState] = useState<PaymentState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const payButton = useRef<HTMLButtonElement>(null);
  const endpoint = '/api/bodhimart/razorpay/' + orderId;

  const requestPayment = useCallback(async (action?: Action) => {
    if (pending.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    setBusy(true);
    setError(false);

    try {
      const response = await fetch(endpoint, {
        ...(action ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        } : {}),
        cache: 'no-store',
        signal,
      });
      if (!response.ok) throw new Error('Could not check payment');
      const result: { state: PaymentState; url?: string } = await response.json();
      if (signal.aborted) return;
      setState(result.state);
      if (action === 'start' && result.url) window.location.assign(result.url);
    } catch {
      if (!signal.aborted) setError(true);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }, [endpoint]);

  useEffect(() => {
    // The callback is only a reason to refresh. The server verifies the payment.
    const returned = new URLSearchParams(window.location.search).has('razorpay_payment_link_id');
    void requestPayment(returned ? 'refresh' : undefined);
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [requestPayment]);

  const linkOpen = state === 'open' || state === 'creating';
  useEffect(() => {
    if (preferOnline && state === 'available') payButton.current?.focus();
  }, [preferOnline, state]);

  if (state === 'paid') {
    return <p role="status" className="rounded-xl bg-green-50 p-4 text-sm font-semibold text-green-900">
      <Copy en="Razorpay payment confirmed." hi="रेज़रपे भुगतान की पुष्टि हो गई है।" />
    </p>;
  }

  return (
    <section className="rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-950">
      {state === null && !error && <p role="status"><Copy en="Checking payment options…" hi="भुगतान विकल्प देखे जा रहे हैं…" /></p>}
      {!error && preferOnline && state === 'available' && <p><Copy en="Continue to Razorpay to complete your payment." hi="भुगतान पूरा करने के लिए रेज़रपे पर जाएँ।" /></p>}
      {!error && state !== null && !linkOpen && !(preferOnline && state === 'available') && (
        <p>
          {pickup
            ? <Copy en="You can pay the seller at pickup." hi="आप सामान लेते समय विक्रेता को भुगतान कर सकते हैं।" />
            : <Copy en="You can pay the seller on delivery." hi="आप डिलीवरी के समय विक्रेता को भुगतान कर सकते हैं।" />}
        </p>
      )}
      {linkOpen && <p role="status">
        <Copy en="Online payment is pending. Check its status or close the payment link before paying the seller." hi="ऑनलाइन भुगतान लंबित है। विक्रेता को भुगतान करने से पहले स्थिति जाँचें या भुगतान लिंक बंद करें।" />
      </p>}
      {error && <p role="alert" className="text-red-800">
        <Copy en="We couldn’t check the payment. Try checking its status again before paying." hi="भुगतान की स्थिति जाँची नहीं जा सकी। भुगतान करने से पहले फिर से जाँचें।" />
      </p>}
      {(state === 'available' || linkOpen || error) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {(state === 'available' || linkOpen) && !error && <button
            ref={payButton}
            className="rounded-lg bg-green-800 px-4 py-2.5 font-semibold text-white disabled:opacity-50"
            type="button" disabled={busy} onClick={() => void requestPayment('start')}
          >
            {linkOpen
              ? <Copy en="Continue to Razorpay" hi="रेज़रपे पर जारी रखें" />
              : <Copy en="Pay with Razorpay" hi="रेज़रपे से भुगतान करें" />}
          </button>}
          {(linkOpen || error) && <button
            className="rounded-lg border border-green-700 px-4 py-2.5 font-semibold disabled:opacity-50"
            type="button" disabled={busy} onClick={() => void requestPayment('refresh')}
          ><Copy en="Check payment status" hi="भुगतान की स्थिति जाँचें" /></button>}
          {linkOpen && <button
            className="rounded-lg px-3 py-2.5 underline underline-offset-2 disabled:opacity-50"
            type="button" disabled={busy} onClick={() => void requestPayment('cancel')}
          ><Copy en="Close payment link" hi="भुगतान लिंक बंद करें" /></button>}
        </div>
      )}
    </section>
  );
}
