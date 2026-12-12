
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase/server';
import LogoutButton from '../../components/LogoutButton';

const ALLOWED_ROLES = [
  'SUPER_ADMIN',
  'CEO',
  'CORPORATE_ADMIN',
];

async function getAuthorizedAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('full_name, role_id, is_active')
    .eq('id', user.id)
    .single();

  if (profileError || !profile || profile.is_active !== true) {
    redirect('/dashboard');
  }

  const { data: role, error: roleError } = await supabase
    .from('roles')
    .select('code, name')
    .eq('id', profile.role_id)
    .single();

  if (
    roleError ||
    !role ||
    !ALLOWED_ROLES.includes(role.code)
  ) {
    redirect('/dashboard');
  }

  return { user, profile, role };
}

const modules = [
  { title: 'Orders', href: '/dashboard/marketplace/orders', description: 'Track orders, payments, and fulfilment.' },
  { title: 'Sellers', href: '/dashboard/marketplace/sellers', description: 'View seller profiles and account status.' },
  { title: 'Seller services', href: '/bodhimart/admin/seller-services', description: 'Review ad campaigns, partner service requests and payout setup.' },
  { title: 'Partners', href: '/bodhimart/admin/delivery', description: 'Review delivery partners and assign orders.' },
  { title: 'Approval', href: '/dashboard/marketplace/applications', description: 'Review seller applications and verify business details.' },
  { title: 'Products', href: '/dashboard/marketplace/products', description: 'Review product listings, categories, and product approvals.' },
  { title: 'Inventory', href: '/dashboard/marketplace/inventory', description: 'Review stock levels and inventory movements.' },
  { title: 'Training', href: '/dashboard/marketplace/training', description: 'Manage learning resources and online training sessions.' },
];

export default async function MarketplacePage() {
  const { user, profile, role } = await getAuthorizedAdmin();

  return (
    <main className="min-h-screen bg-[#f9f4e8] text-[#172820]">
      <header className="border-b border-[#c3cbc0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <p className="font-bold text-[#175735]">BodhiMart Admin</p>
            <p className="text-sm">{profile.full_name || user.email} · {role.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard" className="text-sm font-semibold text-[#175735] underline">Main Dashboard</Link>
            <Link href="/bodhimart/account/mobile?from=admin" className="text-sm font-semibold text-[#175735] underline">Mobile sign-in</Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <nav aria-label="Marketplace administration" className="bg-[#e8f5e9]">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 sm:px-6">
          <Link href="/dashboard/marketplace" aria-current="page"
            className="flex min-h-11 items-center rounded-lg bg-[#175735] px-3 text-sm font-bold text-white">
            Dashboard
          </Link>
          {modules.map((module) => (
            <Link key={module.href} href={module.href}
              className="flex min-h-11 shrink-0 items-center rounded-lg border border-[#c3cbc0] bg-[#f9f4e8] px-3 text-sm font-semibold text-[#175735] hover:bg-white">
              {module.title}
            </Link>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <section aria-labelledby="operations-heading" className="mt-4 rounded-xl border border-[#c3cbc0] bg-white p-4">
          <h2 id="operations-heading" className="text-lg font-bold">Marketplace Operations</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <Link key={module.href} href={module.href}
                className="block rounded-lg border border-[#c3cbc0] bg-[#f8fafc] p-4 hover:border-[#175735]">
                <h3 className="font-bold text-[#175735]">{module.title}</h3>
                <p className="mt-1 text-sm text-[#415649]">{module.description}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
