import { NextResponse } from 'next/server';
import { socialProviders, readAuthProviders } from '../../../lib/supabase/auth-providers';
import { authDestination, marketplaceAccount, marketplaceDestination, oauthCallbackPath, oauthFailure, oauthReturnCookie } from '../../../lib/supabase/auth-redirect';
import { createClient } from '../../../lib/supabase/server';

export async function POST(request: Request) {
  const { origin, protocol } = new URL(request.url);
  if (request.headers.get('origin') !== origin) return new Response(null, { status: 403 });

  const form = await request.formData().catch(() => null);
  const provider = socialProviders.find(({ id }) => id === form?.get('provider'));
  if (!provider) return new Response(null, { status: 400 });

  const account = marketplaceAccount(form?.get('account'));
  const switchDelivery = account === 'delivery' && form?.get('switch') === '1';
  const destination = authDestination(form?.get('next'), origin, marketplaceDestination(account));
  const failure = oauthFailure(origin, account, destination, switchDelivery);
  const available = await readAuthProviders(request.signal);
  if (available?.[provider.id] !== true) return NextResponse.redirect(failure, 303);

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: provider.id,
      options: { redirectTo: new URL(oauthCallbackPath, origin).href, skipBrowserRedirect: true },
    });
    if (error || !data.url) return NextResponse.redirect(failure, 303);

    const context = new URLSearchParams();
    if (account) context.set('account', account);
    if (switchDelivery) context.set('switch', '1');
    context.set('next', destination.pathname + destination.search + destination.hash);

    const response = NextResponse.redirect(data.url, 303);
    response.cookies.set(oauthReturnCookie, context.toString(), {
      httpOnly: true,
      secure: protocol === 'https:',
      sameSite: 'lax',
      path: oauthCallbackPath,
      maxAge: 600,
    });
    return response;
  } catch {
    return NextResponse.redirect(failure, 303);
  }
}
