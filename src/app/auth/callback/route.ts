
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { authDestination, marketplaceAccount, marketplaceDestination, oauthCallbackPath, oauthFailure, oauthReturnCookie } from '../../../lib/supabase/auth-redirect';
import { createClient } from '../../../lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next');
  const cookie = (await cookies()).get(oauthReturnCookie);
  const context = cookie && !next ? new URLSearchParams(cookie.value) : null;
  const account = marketplaceAccount(context?.get('account'));
  const destination = authDestination(context?.get('next') ?? next, url.origin,
    context ? marketplaceDestination(account) : '/dashboard');
  let target = context
    ? oauthFailure(url.origin, account, destination, context.get('switch') === '1')
    : new URL('/login?error=recovery_failed', url.origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) target = destination;
  }

  const response = NextResponse.redirect(target);
  if (cookie) response.cookies.set(oauthReturnCookie, '', { path: oauthCallbackPath, maxAge: 0 });
  return response;
}
