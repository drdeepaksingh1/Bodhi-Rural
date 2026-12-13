'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createClient } from '../../lib/supabase/client';
import { normalizeMobileNumber, readPhoneAuthState, type PhoneAuthState } from '../../lib/supabase/phone-auth';
import { Copy, useBodhiMartLanguage } from '../bodhimart/language';

const messages = {
  invalidPhone: ['Enter a 10-digit Indian mobile number or an international number starting with +.', 'भारत का 10 अंकों वाला मोबाइल नंबर या + से शुरू होने वाला अंतरराष्ट्रीय नंबर डालें।'],
  invalidCode: ['The code is incorrect or expired. Try again or request a new code.', 'कोड गलत है या उसकी अवधि समाप्त हो गई है। फिर कोशिश करें या नया कोड माँगें।'],
  sendFailed: ['The SMS code could not be sent. Check the number or try again later.', 'एसएमएस कोड नहीं भेजा जा सका। नंबर जाँचें या बाद में फिर कोशिश करें।'],
  limited: ['Wait at least a minute before requesting another code.', 'दूसरा कोड माँगने से पहले कम से कम एक मिनट रुकें।'],
  alreadyLinked: ['This number is linked to another account. Use a different number or contact support.', 'यह नंबर दूसरे खाते से जुड़ा है। दूसरा नंबर इस्तेमाल करें या सहायता लें।'],
  sessionEnded: ['Your session ended. Sign in again to verify your mobile number.', 'आपका सत्र समाप्त हुआ। मोबाइल नंबर सत्यापित करने के लिए फिर लॉग इन करें।'],
  linkSent: ['Enter the code sent to this number.', 'इस नंबर पर भेजा गया कोड डालें।'],
  signInSent: ['If this number is linked, you’ll receive an SMS code. Use email sign-in if you haven’t linked it yet.', 'अगर नंबर खाते से जुड़ा है, तो एसएमएस कोड मिलेगा। नंबर जोड़ने के लिए पहले ईमेल से लॉग इन करें।'],
  linked: ['Mobile number verified. You can now sign in to this account with a mobile OTP.', 'मोबाइल नंबर सत्यापित हुआ। अब इस खाते में मोबाइल ओटीपी से लॉग इन कर सकते हैं।'],
} as const;
type Notice = keyof typeof messages;

const control = 'block w-full rounded-lg border border-[#cad9ce] bg-white text-gray-900 outline-none focus:border-[#27623b] focus:ring-2 focus:ring-[#27623b]/25 disabled:bg-gray-100';
const button = 'min-h-10 w-full rounded-lg bg-[#173b2b] px-4 text-sm font-bold text-white hover:bg-[#102c20] disabled:opacity-60';
const textAction = 'min-h-8 text-xs font-semibold text-[#27623b] underline underline-offset-2 disabled:opacity-50';

function actionError(error: { code?: string; status?: number }, linking: boolean): Notice {
  if (error.status === 429 || error.code === 'over_sms_send_rate_limit' || error.code === 'over_request_rate_limit') return 'limited';
  if (linking && (error.code === 'phone_exists' || error.code === 'user_already_exists')) return 'alreadyLinked';
  if (linking && (error.status === 401 || error.code === 'session_not_found')) return 'sessionEnded';
  return 'sendFailed';
}

type Props = { mode: 'login'; onSignedIn: () => void; onEmail: () => void; onBusyChange: (busy: boolean) => void; } |
  { mode: 'link'; userId: string; };

export default function MobileOtpForm(props: Props) {
  const linking = props.mode === 'link';
  const language = useBodhiMartLanguage();
  const [availability, setAvailability] = useState<PhoneAuthState | null>(null);
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | ''>('');
  const request = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void readPhoneAuthState(controller.signal).then((state) => {
      if (!controller.signal.aborted) setAvailability(state);
    });
    return () => controller.abort();
  }, [availabilityAttempt]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeMobileNumber(phone);
    if (!normalized) {
      setNotice('invalidPhone');
      return;
    }
    if (request.current || availability !== 'enabled') return;
    request.current = true;
    setBusy(true);
    if (props.mode === 'login') props.onBusyChange(true);
    setNotice('');
    try {
      const client = createClient();
      if (props.mode === 'link') {
        const { data: { user } } = await client.auth.getUser();
        if (!user || user.id !== props.userId || user.is_anonymous) {
          setNotice('sessionEnded');
          return;
        }
        const { error } = await client.auth.updateUser({ phone: normalized });
        if (error) {
          setNotice(actionError(error, true));
          return;
        }
      } else {
        const { error } = await client.auth.signInWithOtp({ phone: normalized, options: { shouldCreateUser: false } });
        if (error && !['user_not_found', 'signup_disabled', 'otp_disabled', 'phone_not_confirmed'].includes(error.code ?? '')) {
          setNotice(actionError(error, false));
          return;
        }
      }
      setSentTo(normalized);
      setNotice(linking ? 'linkSent' : 'signInSent');
    } catch {
      setNotice('sendFailed');
    } finally {
      request.current = false;
      setBusy(false);
      if (props.mode === 'login') props.onBusyChange(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code) || !sentTo || request.current || availability !== 'enabled') return;
    request.current = true;
    setBusy(true);
    if (props.mode === 'login') props.onBusyChange(true);
    setNotice('');
    try {
      const client = createClient();
      if (props.mode === 'link') {
        const { data: { user } } = await client.auth.getUser();
        if (!user || user.id !== props.userId || user.is_anonymous) {
          setNotice('sessionEnded');
          return;
        }
      }
      const { data, error } = await client.auth.verifyOtp({
        phone: sentTo, token: code, type: linking ? 'phone_change' : 'sms',
      });
      if (error) {
        setNotice(error.status === 429 ? 'limited' : 'invalidCode');
        return;
      }
      if (props.mode === 'login') {
        if (data.session && data.user && !data.user.is_anonymous) props.onSignedIn();
        else setNotice('invalidCode');
        return;
      }
      const { data: { user } } = await client.auth.getUser();
      if (!user || user.id !== props.userId || !user.phone_confirmed_at ||
        user.phone?.replace(/^\+/, '') !== sentTo.slice(1)) {
        setNotice('invalidCode');
        return;
      }
      setCode('');
      setSentTo('');
      setNotice('linked');
    } catch {
      setNotice('invalidCode');
    } finally {
      request.current = false;
      setBusy(false);
      if (props.mode === 'login') props.onBusyChange(false);
    }
  }

  function resetCode() {
    setSentTo('');
    setCode('');
    setNotice('');
  }

  if (availability !== 'enabled') return <div className="space-y-2">
    <p role="status" className="rounded-lg bg-[#f2f7f1] p-3 text-sm text-[#234b35]">
      {availability === null ? <Copy en="Checking SMS availability…" hi="एसएमएस की उपलब्धता जाँच रहे हैं…" />
        : availability === 'disabled' ? <Copy en="BodhiMart SMS sign-in is awaiting activation. Email sign-in is available." hi="बोधीमार्ट एसएमएस लॉग इन अभी सक्रिय होना बाकी है। ईमेल से लॉग इन कर सकते हैं।" />
        : <Copy en="SMS availability could not be checked. Please try again." hi="एसएमएस की उपलब्धता जाँची नहीं जा सकी। फिर कोशिश करें।" />}
    </p>
    {availability === 'unavailable' && <button type="button" className={textAction} onClick={() => {
      setAvailability(null);
      setAvailabilityAttempt((value) => value + 1);
    }}><Copy en="Try again" hi="फिर कोशिश करें" /></button>}
    {props.mode === 'login' && <button type="button" className={textAction} onClick={props.onEmail}><Copy en="Use email" hi="ईमेल से लॉग इन करें" /></button>}
  </div>;

  if (notice === 'linked') return <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">
    <Copy en={messages.linked[0]} hi={messages.linked[1]} />
  </p>;

  return <form onSubmit={sentTo ? verify : send} className="space-y-3">
    {!sentTo ? <label className="block text-sm font-medium text-gray-700">
      <Copy en="Mobile number" hi="मोबाइल नंबर" />
      <input type="tel" autoComplete="tel" maxLength={24} inputMode="tel" required disabled={busy}
        placeholder={language === 'hi' ? '+91 या 10 अंकों का नंबर' : '+91 or 10-digit number'}
        value={phone} onChange={(event) => setPhone(event.target.value)}
        className={control} style={{ margin: '4px 0 0', padding: '9px 12px' }} />
    </label> : <label className="block text-sm font-medium text-gray-700">
      <Copy en="Six-digit SMS code" hi="छह अंकों का एसएमएस कोड" />
      <input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
        required maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
        disabled={busy} className={control} style={{ margin: '4px 0 0', padding: '9px 12px' }} />
    </label>}
    {notice && <p role="status" className="rounded-lg bg-[#f2f7f1] p-3 text-sm text-[#234b35]"><Copy en={messages[notice][0]} hi={messages[notice][1]} /></p>}
    <button type="submit" className={button} disabled={busy}>
      {busy ? <Copy en="Please wait…" hi="कृपया प्रतीक्षा करें…" /> : sentTo
        ? <Copy en="Verify code" hi="कोड सत्यापित करें" /> : <Copy en="Send SMS code" hi="एसएमएस कोड भेजें" />}
    </button>
    {sentTo && <button type="button" disabled={busy} className={textAction} onClick={resetCode}>
      <Copy en="Change number or request another code" hi="नंबर बदलें या नया कोड माँगें" />
    </button>}
  </form>;
}
