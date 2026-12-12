import { getSellerWorkspace } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';

const reports = [
  { id: 'listings', title: 'Listings', description: 'Product IDs, SKUs, prices and listing status.' },
  { id: 'inventory', title: 'Inventory', description: 'Stock, reservations, available quantities and reorder thresholds.' },
  { id: 'orders', title: 'Orders', description: 'Seller order numbers, dates, statuses and totals.' },
  { id: 'payments', title: 'Payments', description: 'Buyer payment status, commission and seller order share.' },
] as const;

export default async function SellerReportsPage() {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  return (
    <main className="seller-main">
      <header className="seller-panel">
        <h1 className="seller-title">Reports</h1>
        <p className="seller-subtitle">Download CSV files for {workspace.seller.shop_name}.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {reports.map(({ id, title, description }) => <article key={id} className="seller-panel">
          <h2 className="text-lg font-extrabold">{title}</h2><p className="seller-subtitle">{description}</p>
          <form className="mt-4 flex flex-wrap items-end gap-3" action="/bodhimart/seller/reports/download">
            <input type="hidden" name="type" value={id} />
            {['orders', 'payments'].includes(id) && <label className="text-sm font-semibold">Order date
              <select name="days" defaultValue="30" className="!mb-0 !mt-1 block rounded-lg border">
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>
            </label>}
            <button className="seller-contact" type="submit">Download {title} CSV</button>
          </form>
        </article>)}
      </div>
    </main>
  );
}
