export const oauthReturnCookie = 'bodhimart-oauth-return';
export const oauthCallbackPath = '/auth/callback';

const roleDestinations = {
  buyer: '/bodhimart/products',
  seller: '/bodhimart/seller/dashboard',
  delivery: '/bodhimart/delivery',
  admin: '/dashboard/marketplace',
};

type MarketplaceAccount = keyof typeof roleDestinations;

export function marketplaceAccount(value: unknown): MarketplaceAccount | null {
  return typeof value === 'string' && Object.hasOwn(roleDestinations, value) ? value as MarketplaceAccount : null;
}

export function marketplaceDestination(account: MarketplaceAccount | null) {
  return account ? roleDestinations[account] : '/bodhimart/account';
}

export function authDestination(value: unknown, origin: string, fallback: string): URL {
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) {
    try {
      const destination = new URL(value, origin);
      if (destination.origin === origin && destination.pathname !== '/login') return destination;
    } catch {
      // Use the account's default when the requested path is invalid.
    }
  }
  return new URL(fallback, origin);
}

export function oauthFailure(origin: string, account: MarketplaceAccount | null, destination: URL, switchDelivery: boolean) {
  const login = new URL('/login', origin);
  login.searchParams.set('error', 'oauth_failed');
  if (account) login.searchParams.set('account', account);
  if (switchDelivery && account === 'delivery') login.searchParams.set('switch', '1');
  login.searchParams.set('redirect', destination.pathname + destination.search + destination.hash);
  return login;
}
