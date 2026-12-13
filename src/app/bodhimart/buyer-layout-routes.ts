export const buyerDepartments = ['food', 'grocery', 'farm'] as const;
export type BuyerDepartment = typeof buyerDepartments[number];

export function buyerDepartmentHref(department: BuyerDepartment) {
  return '/bodhimart/departments/' + department;
}

export function isBuyerStorefront(pathname: string) {
  return pathname === '/bodhimart' || buyerDepartments.some((department) => pathname === buyerDepartmentHref(department));
}

const buyerRoots = [
  '/bodhimart/products',
  '/bodhimart/categories',
  '/bodhimart/cart',
  '/bodhimart/orders',
  '/bodhimart/messages',
  '/bodhimart/notifications',
  '/bodhimart/account',
  '/bodhimart/addresses',
  '/bodhimart/wishlist',
  '/bodhimart/checkout',
];

export function usesBuyerLayout(pathname: string) {
  return isBuyerStorefront(pathname) || buyerRoots.some((root) => pathname === root || pathname.startsWith(root + '/'));
}
