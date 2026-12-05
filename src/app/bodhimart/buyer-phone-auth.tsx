'use client';

import { FormEvent, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { Copy } from './language';

type Props = {
  mode: 'sign-in' | 'link';
  onComplete: () => void;
};

type Status = 'invalid-number' | 'send-failed' | 'code-sent' | 'invalid-code' | 'unavailable' | '';

const messages = {
  'invalid-number': ['Enter a 10-digit Indian mobile number or include your country code.', '10 अंकों का भारतीय मोबाइल नंबर दर्ज करें या देश का कोड जोड़ें।'],
  'send-failed': ['Unable to send a code. Check the number or try again later.', 'कोड नहीं भेजा जा सका। नंबर जाँचें या बाद में फिर कोशिश करें।'],
  'code-sent': ['Enter the code sent to your phone.', 'अपने फ़ोन पर भेजा गया कोड दर्ज करें।'],
  'invalid-code': ['The code is incorrect or expired. Check it or request a new one.', 'कोड गलत है या उसकी अवधि समाप्त हो गई है। कोड जाँचें या नया कोड मँगाएँ।'],
  unavailable: ['Mobile sign-in is temporarily unavailable. You can still use email.', 'मोबाइल लॉग इन अभी उपलब्ध नहीं है। आप ईमेल इस्तेमाल कर सकते हैं।'],
} as const;

function normalizePhone(input: string): string | null {
  const digits = input.trim().replace(/[ ()-]/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

export default function BuyerPhoneAuth({ mode, onComplete }: Props) {
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<Status>('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('');
    const number = sentTo || normalizePhone(phone);
    if (!number) {
      setStatus('invalid-number');
      return;
    }

    setPending(true);
    try {
      const { auth } = createClient();
      if (sentTo) {
        const { data, error } = await auth.verifyOtp({
          phone: number,
          token: code.trim(),
          type: mode === 'link' ? 'phone_change' : 'sms',
        });
        if (error || !data.session) {
          setStatus('invalid-code');
          return;
        }
        onComplete();
        return;
      }

      const { error } = mode === 'link'
        ? await auth.updateUser({ phone: number })
        : await auth.signInWithOtp({
            phone: number,
            options: { channel: 'sms', shouldCreateUser: false },
          });
      if (error) {
        setStatus(error.code === 'phone_provider_disabled' ? 'unavailable' : 'send-failed');
        return;
      }
      setSentTo(number);
      setStatus('code-sent');
    } catch {
      setStatus('unavailable');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {sentTo ? (
        <label className="block text-sm font-medium text-gray-700">
          <Copy en="SMS verification code" hi="एसएमएस सत्यापन कोड" />
          <input type="text" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6,10}" maxLength={10} value={code}
            onChange={(event) => setCode(event.target.value)} disabled={pending} required
            className="mt-2 block w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900" />
        </label>
      ) : (
        <label className="block text-sm font-medium text-gray-700">
          <Copy en="Mobile number" hi="मोबाइल नंबर" />
          <input type="tel" autoComplete="tel" placeholder="+91" maxLength={24} value={phone}
            onChange={(event) => setPhone(event.target.value)} disabled={pending} required
            className="mt-2 block w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900" />
        </label>
      )}
      {status && <p role="status" className="text-sm text-gray-700">
        <Copy en={messages[status][0]} hi={messages[status][1]} />
      </p>}
      <button type="submit" disabled={pending}
        className="w-full rounded-lg bg-[#173b2b] px-4 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? <Copy en="Please wait…" hi="कृपया प्रतीक्षा करें…" />
          : sentTo ? <Copy en="Verify code" hi="कोड सत्यापित करें" />
            : <Copy en="Send SMS code" hi="एसएमएस कोड भेजें" />}
      </button>
      {sentTo && <button type="button" disabled={pending} className="text-sm font-semibold underline"
        onClick={() => { setSentTo(''); setCode(''); setStatus(''); }}>
        <Copy en="Change number or get a new code" hi="नंबर बदलें या नया कोड पाएँ" />
      </button>}
    </form>
  );
}
