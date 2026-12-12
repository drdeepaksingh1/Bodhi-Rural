const buyerRoots = [
  '/bodhimart/products',
  '/bodhimart/categories',
  '/bodhimart/cart',
  '/bodhimart/orders',
  '/bodhimart/account',
  '/bodhimart/addresses',
  '/bodhimart/wishlist',
  '/bodhimart/checkout',
];

export function usesBuyerLayout(pathname: string) {
  return pathname === '/bodhimart' || buyerRoots.some((root) => pathname === root || pathname.startsWith(root + '/'));
}
