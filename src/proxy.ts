import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { usesSellerWorkspace } from './app/bodhimart/seller/workspace-routes';

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const sellerWorkspace = usesSellerWorkspace(pathname);
  if (pathname.startsWith('/bodhimart/seller/') && !sellerWorkspace) return NextResponse.next({ request });
  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const protectedRoutes = [
    '/dashboard',
    '/db-test',
    '/bodhifarm',
    '/bodhimart/admin/sellers',
    '/bodhimart/admin/seller-services',
  ];

  const isProtectedRoute = sellerWorkspace || protectedRoutes.some(
    (route) =>
      pathname === route ||
      pathname.startsWith(`${route}/`)
  );

  if (isProtectedRoute && !user) {
    const loginUrl = request.nextUrl.clone();

    loginUrl.pathname = '/login';
    if (sellerWorkspace) {
      loginUrl.search = '';
      loginUrl.searchParams.set('account', 'seller');
      loginUrl.searchParams.set('redirect', pathname + request.nextUrl.search);
    } else {
      loginUrl.searchParams.set('redirect', pathname);
    }

    return NextResponse.redirect(loginUrl);
  }

  const switchToDelivery = request.nextUrl.searchParams.get('account') === 'delivery' && request.nextUrl.searchParams.get('switch') === '1';
  if (pathname === '/login' && user && !switchToDelivery) {
    const requestedRedirect = request.nextUrl.searchParams.get('redirect');
    let destination = new URL('/dashboard', request.url);

    // Accept only same-origin, root-relative paths to prevent open redirects.
    if (
      requestedRedirect &&
      requestedRedirect.startsWith('/') &&
      !requestedRedirect.startsWith('//')
    ) {
      try {
        const parsedRedirect = new URL(requestedRedirect, request.url);

        if (
          parsedRedirect.origin === request.nextUrl.origin &&
          parsedRedirect.pathname !== '/login'
        ) {
          destination = parsedRedirect;
        }
      } catch {
        // Fall back to the dashboard when the redirect is malformed.
      }
    }

    return NextResponse.redirect(destination);
  }

  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/db-test/:path*',
    '/bodhifarm/:path*',
    '/bodhimart/seller/:path*',
    '/bodhimart/admin/sellers/:path*',
    '/bodhimart/admin/seller-services/:path*',
    '/login',
  ],
};
