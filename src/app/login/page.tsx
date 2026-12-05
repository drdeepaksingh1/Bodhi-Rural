
'use client';

import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

import { Copy, useBodhiMartLanguage } from '../bodhimart/language';
import BuyerPhoneAuth from '../bodhimart/buyer-phone-auth';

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
  const requestedRedirect = searchParams.get('redirect') || '';
  const isBodhiFarmLogin = requestedRedirect === '/bodhifarm' || requestedRedirect.startsWith('/bodhifarm/');
  const isBodhiMartLogin = isSellerLogin || isBuyerLogin || requestedRedirect === '/bodhimart' || requestedRedirect.startsWith('/bodhimart/');
  const loginBrand = isBodhiMartLogin ? copy.mall : isBodhiFarmLogin ? copy.farm : copy.company;
  const fallbackRedirect = isSellerLogin
    ? '/bodhimart/seller/dashboard'
    : isBuyerLogin
      ? '/bodhimart/products'
      : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<LoginStatus | ''>('');
  const [isForgotPassword, setIsForgotPassword] = useState(() => isBuyerLogin && searchParams.get('forgot') === '1');
  const [useMobile, setUseMobile] = useState(false);
  const recoveryParams = new URLSearchParams(searchParams.toString());
  recoveryParams.set('forgot', '1');
  const buyerRecoveryHref = `/login?${recoveryParams.toString()}`;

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

      if (parsedUrl.origin !== window.location.origin) {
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

      // The PKCE verifier cookie belongs to the origin that requests recovery.
      const redirectUrl = new URL('/auth/callback', window.location.origin);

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
    if (isBuyerLogin && searchParams.get('forgot') === '1') {
      const loginUrl = new URL(window.location.href);
      loginUrl.searchParams.delete('forgot');
      window.history.replaceState(null, '', loginUrl);
    }
    setIsForgotPassword(false);
    setPassword('');
    setMessage('');
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#fff8e9] px-4 py-10">

      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">

        {/* Branding */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-[#173b2b]">
            {loginBrand}
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            {isForgotPassword
              ? <Copy en="Reset your account password" hi="अपने खाते का पासवर्ड बदलें" />
              : isSellerLogin
                ? <Copy en="Seller workspace sign in" hi="विक्रेता खाते में लॉग इन करें" />
                : isBuyerLogin
                  ? <Copy en="Shop and manage your BodhiMart orders" hi="खरीदारी करें और अपने BodhiMart ऑर्डर देखें" />
                  : language === "hi" ? `${loginBrand} ${copy.welcome}` : `${copy.welcome} ${loginBrand}`}
          </p>
        </div>

        {/* Form heading */}
        <h2 className="mb-6 text-xl font-semibold text-gray-800">
          {isForgotPassword
            ? <Copy en="Forgot Password" hi="पासवर्ड भूल गए" />
            : isSellerLogin
              ? <Copy en="Seller Login" hi="विक्रेता लॉग इन" />
              : isBuyerLogin
                ? <Copy en="Buyer Login" hi="खरीदार लॉग इन" />
                : <Copy en="Login to Your Account" hi="अपने खाते में लॉग इन करें" />}
        </h2>

        {!isForgotPassword && (isSellerLogin || isBuyerLogin) && (
          <p className="-mt-3 mb-5 text-sm leading-6 text-gray-600">
            {isSellerLogin
              ? <Copy en="Sign in to manage your approved shop. Seller tools are available after BodhiMart admin approval." hi="अपनी स्वीकृत दुकान प्रबंधित करने के लिए लॉग इन करें। विक्रेता सुविधाएँ स्वीकृति के बाद उपलब्ध होंगी।" />
              : <Copy en="Browse the catalogue as a guest. Sign in to save products, use your cart and manage orders." hi="बिना लॉग इन किए उत्पाद देखें। उत्पाद सहेजने, कार्ट इस्तेमाल करने और ऑर्डर प्रबंधित करने के लिए लॉग इन करें।" />}
          </p>
        )}

        {isBuyerLogin && <Link href="/bodhimart/products" className="mb-4 block text-sm font-semibold text-[#173b2b] underline"><Copy en="Continue shopping" hi="खरीदारी जारी रखें" /></Link>}

        {isBuyerLogin && !isForgotPassword && (
          <div aria-label={language === 'hi' ? 'लॉग इन का तरीका' : 'Sign-in method'} role="group" className="mb-5 flex gap-3">
            <button type="button" aria-pressed={!useMobile} disabled={loading}
              onClick={() => setUseMobile(false)}
              className="rounded-lg border border-[#173b2b] px-4 py-2 text-sm font-semibold text-[#173b2b] aria-pressed:bg-[#173b2b] aria-pressed:text-white disabled:opacity-60">
              <Copy en="Email" hi="ईमेल" />
            </button>
            <button type="button" aria-pressed={useMobile} disabled={loading}
              onClick={() => { setUseMobile(true); setPassword(''); setMessage(''); }}
              className="rounded-lg border border-[#173b2b] px-4 py-2 text-sm font-semibold text-[#173b2b] aria-pressed:bg-[#173b2b] aria-pressed:text-white disabled:opacity-60">
              <Copy en="Mobile number" hi="मोबाइल नंबर" />
            </button>
          </div>
        )}
        {isBuyerLogin && useMobile && !isForgotPassword ? (
          <>
            <p className="mb-4 text-sm text-gray-600"><Copy
              en="Use a verified number. To add a number, sign in by email and open My BodhiMart."
              hi="सत्यापित नंबर इस्तेमाल करें। नंबर जोड़ने के लिए ईमेल से लॉग इन करें और मेरा बोधीमार्ट खोलें।"
            /></p>
            <BuyerPhoneAuth mode="sign-in" onComplete={() => window.location.assign(getSafeRedirectPath())} />
          </>
        ) : (
        <form
          onSubmit={
            isForgotPassword
              ? handleForgotPassword
              : handleLogin
          }
          className="space-y-5"
        >

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              <Copy en="Email Address" hi="ईमेल पता" />
            </label>

            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={copy.email}
              autoComplete="email"
              required
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-[#173b2b] focus:ring-2 focus:ring-[#173b2b]/25 disabled:bg-gray-100"
            />
          </div>

          {/* Password - only during login */}
          {!isForgotPassword && (
            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                <Copy en="Password" hi="पासवर्ड" />
              </label>

              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={copy.password}
                autoComplete="current-password"
                required
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-[#173b2b] focus:ring-2 focus:ring-[#173b2b]/25 disabled:bg-gray-100"
              />
            </div>
          )}

          {/* Forgot password link */}
          {!isForgotPassword && (
            <div className="flex justify-end">
              {isBuyerLogin ? (
                <a href={buyerRecoveryHref} className="text-sm font-medium text-[#173b2b] hover:text-green-900">
                  <Copy en="Forgot Password?" hi="पासवर्ड भूल गए?" />
                </a>
              ) : (
              <button
                type="button"
                onClick={openForgotPassword}
                disabled={loading}
                className="text-sm font-medium text-[#173b2b] hover:text-green-900"
              >
                <Copy en="Forgot Password?" hi="पासवर्ड भूल गए?" />
              </button>
              )}
            </div>
          )}

          {/* Status message */}
          {message && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800"
            >
              {copy[message]}
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#173b2b] px-4 py-3 font-semibold text-white transition hover:bg-[#102c20] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? <Copy en="Please wait..." hi="कृपया प्रतीक्षा करें…" />
              : isForgotPassword
                ? <Copy en="Send Reset Password Link" hi="पासवर्ड बदलने का लिंक भेजें" />
                : <Copy en="Login" hi="लॉग इन करें" />}
          </button>

        </form>
        )}

        {!isForgotPassword && !isBodhiMartLogin && (
          <div className="mt-5 rounded-xl border border-green-100 bg-green-50 px-4 py-4 text-center">
            <p className="text-sm text-gray-700"><Copy en="Are you a farmer?" hi="क्या आप किसान हैं?" /></p>
            <Link
              href="/farmer/register"
              className="mt-1 inline-block text-sm font-bold text-[#173b2b] underline underline-offset-4 hover:text-green-950"
            >
              <Copy en="Register as a farmer" hi="किसान के रूप में पंजीकरण करें" /> <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}


        {/* Back to login */}
        {isForgotPassword && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={openLogin}
              disabled={loading}
              className="text-sm font-medium text-[#173b2b] hover:text-green-900"
            >
              <Copy en="Back to Login" hi="लॉग इन पर लौटें" />
            </button>
          </div>
        )}

        {!isForgotPassword && (
          <div className="mt-6 text-center text-sm text-gray-600">
            <a
              href={isSellerLogin
                ? '/login?account=buyer&redirect=%2Fbodhimart%2Fproducts'
                : isBuyerLogin
                  ? '/login?account=seller&redirect=%2Fbodhimart%2Fseller%2Fdashboard'
                  : isBodhiMartLogin
                    ? '/bodhimart/login'
                    : '/'}
              className="font-semibold text-[#173b2b] underline"
            >
              {isSellerLogin
                ? <Copy en="Shopping instead? Buyer login" hi="खरीदारी करनी है? खरीदार लॉग इन" />
                : isBuyerLogin
                  ? <Copy en="Selling on BodhiMart? Seller login" hi="BodhiMart पर बेचना है? विक्रेता लॉग इन" />
                  : isBodhiMartLogin
                    ? <Copy en="Choose buyer or seller sign in" hi="खरीदार या विक्रेता लॉग इन चुनें" />
                    : <Copy en="Return to Bodhi Rural" hi="बोधी रूरल पर वापस जाएँ" />}
            </a>
          </div>
        )}

        {!isForgotPassword && isBuyerLogin && (
          <p className="mt-3 text-center text-sm text-gray-600">
            <Copy en="New to BodhiMart?" hi="बोधीमार्ट पर नए हैं?" />{' '}
            <a
              href={`/bodhimart/register?redirect=${encodeURIComponent(searchParams.get('redirect') || '/bodhimart/products')}`}
              className="font-semibold text-[#173b2b] underline"
            >
              <Copy en="Create a buyer account" hi="खरीदार खाता बनाएँ" />
            </a>
          </p>
        )}

        {/* Footer */}
        <div className="mt-8 border-t border-gray-200 pt-5 text-center">
          <p className="text-xs text-gray-500">
            {loginBrand} | Bodhi Rural Livelihood & Agri Pvt. Ltd.
          </p>
        </div>

      </div>
    </main>
  );
}

// Suspense boundary required by Next.js 14
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-[#fff8e9]">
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
