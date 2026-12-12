const prefix = '/bodhimart/seller/';
const sections = ['dashboard', 'products', 'inventory', 'orders', 'returns', 'sales', 'insights', 'reports', 'promotions', 'shop', 'help', 'notifications', 'ads', 'chat', 'partners', 'payouts'];

export function usesSellerWorkspace(pathname: string) {
  return sections.some((section) => {
    const path = prefix + section;
    return pathname === path || pathname.startsWith(path + '/');
  });
}
