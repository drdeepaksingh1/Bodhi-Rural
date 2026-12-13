
'use client';

import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

import { Copy, useBodhiMartLanguage } from '../bodhimart/language';
import MobileOtpForm from './MobileOtpForm';
import SocialSignIn from './SocialSignIn';

const loginCopy = {
  en: { farm: 'BodhiFarm', mall: 'BodhiMart', company: 'Bodhi Rural', welcome: 'Welcome to', email: 'Enter your registered email', password: 'Enter your password', missingEmail: 'Enter your registered email address.', invalid: 'Check your email and password and try again.', unavailable: 'Sign-in is unavailable. Please try again.', resetFailed: 'Unable to send the reset email. Please try again.', resetSent: 'If the address is registered, check your inbox for a password reset email.' },
  hi: { farm: 'बोधीफ़ार्म', mall: 'बोधीमार्ट', company: 'बोधी रूरल', welcome: 'में आपका स्वागत है', email: 'अपना पंजीकृत ईमेल दर्ज करें', password: 'अपना पासवर्ड दर्ज करें', missingEmail: 'अपना पंजीकृत ईमेल दर्ज करें।', invalid: 'अपना ईमेल और पासवर्ड जाँचकर फिर प्रयास करें।', unavailable: 'अभी लॉग इन उपलब्ध नहीं है। फिर प्रयास करें।', resetFailed: 'पासवर्ड बदलने का ईमेल नहीं भेजा जा सका। फिर प्रयास करें।', resetSent: 'अगर ईमेल पंजीकृत है, तो पासवर्ड बदलने के लिए अपना इनबॉक्स देखें।' },
} satisfies Record<'en' | 'hi', Record<string, string>>;
type LoginStatus = 'missingEmail' | 'invalid' | 'unavailable' | 'resetFailed' | 'resetSent';

function LoginForm() {
  const language = useBodhiMartLanguage();
  const copy = loginCopy[language];
  const searchParams = useSearchParams();
  const accountType = searchParams.get('account');
  const isSellerLogin = accountType === 'seller';
  const isBuyerLogin = accountType === 'buyer';
  const isDeliveryLogin = accountType === 'delivery';
  const isAdminLogin = accountType === 'admin';
  const requestedRedirect = searchParams.get('redirect') || '';
  const isBodhiFarmLogin = requestedRedirect === '/bodhifarm' || requestedRedirect.startsWith('/bodhifarm/');
  const isBodhiMartLogin = isSellerLogin || isBuyerLogin || isDeliveryLogin || isAdminLogin ||
    requestedRedirect === '/bodhimart' || requestedRedirect.startsWith('/bodhimart/') ||
    requestedRedirect === '/dashboard/marketplace' || requestedRedirect.startsWith('/dashboard/marketplace/');
  const loginBrand = isBodhiMartLogin ? copy.mall : isBodhiFarmLogin ? copy.farm : copy.company;
  const fallbackRedirect = isDeliveryLogin
    ? '/bodhimart/delivery'
    : isSellerLogin
    ? '/bodhimart/seller/dashboard'
    : isBuyerLogin
      ? '/bodhimart/products'
      : isAdminLogin ? '/dashboard/marketplace' : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [mobileBusy, setMobileBusy] = useState(false);
  const [method, setMethod] = useState<'email' | 'mobile'>('email');
  const [message, setMessage] = useState<LoginStatus | ''>('');
  const [isForgotPassword, setIsForgotPassword] = useState(searchParams.get('forgot') === '1');

  // Safely determine the page to open after successful login
  function getSafeRedirectPath() {
    const requestedPath = searchParams.get('redirect');

    if (!requestedPath) {
      return fallbackRedirect;
    }

    try {
      const parsedUrl = new URL(
        requestedPath,
        window.location.origin
      );

      if (parsedUrl.origin !== window.location.origin || parsedUrl.pathname === '/login') {
        return fallbackRedirect;
      }

      return (
        parsedUrl.pathname +
        parsedUrl.search +
        parsedUrl.hash
      );
    } catch {
      return fallbackRedirect;
    }
  }

  // Normal login
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setMessage('');

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setMessage(error.code === 'invalid_credentials' ? 'invalid' : 'unavailable');
        return;
      }

      window.location.assign(getSafeRedirectPath());

    } catch {
      setMessage('unavailable');
    } finally {
      setLoading(false);
    }
  }

  // Forgot password
  async function handleForgotPassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!email.trim()) {
      setMessage('missingEmail');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const supabase = createClient();

      // Always use the canonical production domain
      const redirectUrl = new URL(
        'https://brlps.co.in/auth/callback'
      );

      redirectUrl.searchParams.set(
        'next',
        '/reset-password'
      );

      const { error } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: redirectUrl.toString(),
          }
        );

      if (error) {
        setMessage('resetFailed');
        return;
      }

      setMessage('resetSent');

    } catch {
      setMessage('resetFailed');
    } finally {
      setLoading(false);
    }
  }

  function openForgotPassword() {
    setIsForgotPassword(true);
    setPassword('');
    setMessage('');
  }

  function openLogin() {
    setIsForgotPassword(false);
    setPassword('');
    setMessage('');
  }

  function switchMethod(value: 'email' | 'mobile') {
    setMethod(value);
    setPassword('');
    setMessage('');
  }

  const heading = isForgotPassword
    ? <Copy en="Reset password" hi="पासवर्ड बदलें" />
    : isDeliveryLogin
      ? <Copy en="Delivery partner login" hi="डिलीवरी पार्टनर लॉग इन" />
      : isSellerLogin
        ? <Copy en="Seller login" hi="विक्रेता लॉग इन" />
        : isBuyerLogin
          ? <Copy en="Buyer login" hi="खरीदार लॉग इन" />
          : isAdminLogin ? <Copy en="Admin login" hi="एडमिन लॉग इन" /> : <Copy en="Sign in" hi="लॉग इन करें" />;
  const fieldStyle = { margin: '4px 0 0', padding: '9px 12px' };
  const inputClass = 'block w-full rounded-lg border border-[#cad9ce] bg-white text-gray-900 outline-none focus:border-[#27623b] focus:ring-2 focus:ring-[#27623b]/25 disabled:bg-gray-100';
  return (
    <main className="bg-[#f4f8f3] px-4 py-7 sm:py-9">
      <section className="mx-auto w-full max-w-[380px] rounded-xl border border-[#dae7dd] bg-white p-4 shadow-sm sm:p-5">
        <p className="mb-1 text-xs font-bold text-[#486253]">{loginBrand}</p>
        <h1 className="mb-3 text-xl font-bold text-[#173b2b]">{heading}</h1>
        {!isForgotPassword && <div role="group" aria-label={language === 'hi' ? 'लॉग इन का तरीका' : 'Sign-in method'}
          className="mb-4 flex gap-1 rounded-lg border border-[#dce8de] bg-[#f5f8f4] p-1">
          <button type="button" aria-pressed={method === 'email'} disabled={loading || mobileBusy}
            className="min-h-10 flex-1 rounded-md px-2 text-sm font-bold text-green-950 aria-pressed:bg-[#173b2b] aria-pressed:text-white"
            onClick={() => switchMethod('email')}><Copy en="Email" hi="ईमेल" /></button>
          <button type="button" aria-pressed={method === 'mobile'} disabled={loading || mobileBusy}
            className="min-h-10 flex-1 rounded-md px-2 text-sm font-bold text-green-950 aria-pressed:bg-[#173b2b] aria-pressed:text-white"
            onClick={() => switchMethod('mobile')}><Copy en="Mobile OTP" hi="मोबाइल ओटीपी" /></button>
        </div>}
        {method === 'mobile' && !isForgotPassword ? <MobileOtpForm mode="login" onEmail={() => switchMethod('email')}
          onSignedIn={() => window.location.assign(getSafeRedirectPath())} onBusyChange={setMobileBusy} /> :
        <form onSubmit={isForgotPassword ? handleForgotPassword : handleLogin} className="space-y-3">
          <label htmlFor="email" className="block text-sm font-medium text-gray-700">
            <Copy en="Email address" hi="ईमेल पता" />
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder={copy.email} autoComplete="email" required disabled={loading} className={inputClass} style={fieldStyle} />
          </label>
          {!isForgotPassword && (
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              <Copy en="Password" hi="पासवर्ड" />
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder={copy.password} autoComplete="current-password" required disabled={loading} className={inputClass} style={fieldStyle} />
            </label>
          )}
          {!isForgotPassword && (
            <button type="button" onClick={openForgotPassword} disabled={loading}
              className="block min-h-7 text-left text-xs font-semibold text-[#27623b] underline underline-offset-2">
              <Copy en="Forgot password?" hi="पासवर्ड भूल गए?" />
            </button>
          )}
          {message && <p role="status" className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">{copy[message]}</p>}
          <button type="submit" disabled={loading}
            className="min-h-10 w-full rounded-lg bg-[#173b2b] px-4 text-sm font-bold text-white hover:bg-[#102c20] disabled:opacity-60">
            {loading
              ? <Copy en="Please wait…" hi="कृपया प्रतीक्षा करें…" />
              : isForgotPassword
                ? <Copy en="Send reset link" hi="पासवर्ड बदलने का लिंक भेजें" />
                : <Copy en="Sign in" hi="लॉग इन करें" />}
          </button>
        </form>}
        {!isForgotPassword && isBodhiMartLogin && (
          <>
            {searchParams.get('error') === 'oauth_failed' && (
              <p role="status" className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">
                <Copy en="Social sign-in could not be completed. Try again or sign in with email." hi="सोशल लॉग इन पूरा नहीं हुआ। फिर कोशिश करें या ईमेल से लॉग इन करें।" />
              </p>
            )}
            <SocialSignIn account={accountType} next={requestedRedirect || fallbackRedirect}
              switchDelivery={isDeliveryLogin && searchParams.get('switch') === '1'} disabled={loading || mobileBusy} />
          </>
        )}
        {isForgotPassword ? (
          <button type="button" onClick={openLogin} disabled={loading} className="mt-2 min-h-8 text-xs font-semibold text-[#27623b] underline underline-offset-2">
            <Copy en="Back to login" hi="लॉग इन पर लौटें" />
          </button>
        ) : (
          <nav aria-label="Account options" className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#e2ebe3] pt-3 text-xs font-semibold text-[#27623b] underline underline-offset-2">
            {isBodhiMartLogin ? (
              <>
                <Link href="/bodhimart/login"><Copy en="Other accounts" hi="अन्य खाते" /></Link>
                {isBuyerLogin && (
                  <>
                    <Link href={`/bodhimart/register?redirect=${encodeURIComponent(requestedRedirect || '/bodhimart/products')}`}><Copy en="Create account" hi="खाता बनाएँ" /></Link>
                    <Link href="/bodhimart/products"><Copy en="Continue shopping" hi="खरीदारी जारी रखें" /></Link>
                  </>
                )}
                {isDeliveryLogin && <Link href="/bodhimart/delivery/register"><Copy en="Apply to deliver" hi="डिलीवरी के लिए आवेदन करें" /></Link>}
              </>
            ) : (
              <>
                <Link href="/farmer/register"><Copy en="Register as a farmer" hi="किसान के रूप में पंजीकरण करें" /></Link>
                <Link href="/login?account=delivery&redirect=%2Fbodhimart%2Fdelivery"><Copy en="Delivery partner login" hi="डिलीवरी पार्टनर लॉग इन" /></Link>
                <Link href="/"><Copy en="Bodhi Rural home" hi="बोधी रूरल होम" /></Link>
              </>
            )}
          </nav>
        )}
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="bg-[#f4f8f3] px-4 py-10 text-center">
          <p className="text-gray-600">
            <Copy en="Loading login…" hi="लॉग इन पेज खुल रहा है…" />
          </p>
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
