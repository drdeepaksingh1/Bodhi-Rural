import { getSellerWorkspace, sellerDate } from '../workspace-data';
import { WorkspaceAccess } from '../WorkspaceAccess';
import { requestPartnerService } from '../services-actions';
import { partnerServices, readableStatus, serviceLabel } from '../service-types';

export default async function PartnersPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const workspace = await getSellerWorkspace();
  if (!workspace) return <WorkspaceAccess />;
  const [{ result }, requests] = await Promise.all([
    searchParams,
    workspace.client.from('bodhimart_partner_requests').select('id,service,details,status,seller_update,created_at')
      .eq('seller_id', workspace.seller.id).order('created_at', { ascending: false }).limit(100),
  ]);
  return (
    <main className="seller-main">
      <header className="seller-panel"><h1 className="seller-title">Partner services</h1>
        <p className="seller-subtitle">Request help with your catalogue, deliveries, accounting or seller onboarding. BodhiMart reviews each request and posts updates here.</p>
      </header>
      {result && <p className="seller-panel" role="status">{result === 'requested' ? 'Your request was sent to the BodhiMart team.' : 'Your request could not be submitted. Check the details and try again.'}</p>}
      <section className="seller-panel">
        <h2 className="text-lg font-bold">Request a service</h2>
        <form action={requestPartnerService} className="mt-3 space-y-3">
          <label className="block">Service<select name="service" required>
            {Object.entries(partnerServices).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select></label>
          <label className="block">What do you need?<textarea name="details" rows={4} maxLength={1500} required className="block w-full rounded-lg border p-2" /></label>
          <button className="seller-contact">Submit request</button>
        </form>
      </section>
      <section className="seller-panel">
        <h2 className="text-lg font-bold">Your requests</h2>
        {requests.error ? <p role="alert">Requests could not be loaded.</p> : !(requests.data ?? []).length ?
          <p className="seller-subtitle">Your service requests will appear here.</p> :
          <ul className="mt-3 list-none divide-y divide-green-100 p-0">{(requests.data ?? []).map((request) =>
            <li className="py-3" key={request.id}><h3 className="font-bold">{serviceLabel(request.service)}</h3>
              <p className="text-sm">{readableStatus(request.status)} · {sellerDate(request.created_at)}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{request.details}</p>
              {request.seller_update && <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-green-50 p-2 text-sm font-medium">{request.seller_update}</p>}
            </li>)}</ul>}
      </section>
    </main>
  );
}
