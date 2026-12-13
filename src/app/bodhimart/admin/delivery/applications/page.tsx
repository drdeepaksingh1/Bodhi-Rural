import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../../../lib/supabase/server';

const route = '/bodhimart/admin/delivery/applications';
type Application = { user_id: string; full_name: string; mobile: string; pincode: string; transport: string; created_at: string };

async function review(form: FormData) {
  'use server';
  const userId = String(form.get('user') || '');
  const decision = form.get('decision');
  const submittedAt = form.get('submittedAt');
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(userId) ||
    (decision !== 'approve' && decision !== 'reject') || typeof submittedAt !== 'string' || !submittedAt) {
    redirect(route + '?result=error');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('bodhimart_review_partner_application', {
    p_user: userId,
    p_approve: decision === 'approve',
    p_submitted_at: submittedAt,
  });
  redirect(route + (error ? error.code === 'P0002' ? '?result=changed' : '?result=error' : '?result=saved'));
}

export default async function ReviewDeliveryApplications({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=' + encodeURIComponent(route));
  const { data, error } = await supabase.rpc('bodhimart_pending_partner_applications');
  const { result } = await searchParams;
  const applications: Application[] = data ?? [];

  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-10">
    <Link className="underline" href="/bodhimart/admin/delivery">Back to dispatch</Link>
    <h1 className="text-3xl font-bold">Delivery partner applications</h1>
    {error ? <p role="alert">Super administrator access is required to open the application queue.</p> : <>
      {result && <p role="status">{result === 'saved' ? 'Review saved.' : result === 'changed'
        ? 'This application changed. Review the latest submission below.'
        : 'Could not save this review. The applicant may already have a different account role.'}</p>}
      {applications.length === 0 && <p>No applications are awaiting review.</p>}
      {applications.map((a) => <article key={a.user_id} className="space-y-3 rounded-lg border p-4">
        <h2 className="font-bold">{a.full_name}</h2>
        <p>{a.mobile} · PIN {a.pincode} · {a.transport.replaceAll('_', ' ')}</p>
        <form action={review} className="flex flex-wrap gap-3">
          <input type="hidden" name="user" value={a.user_id} />
          <input type="hidden" name="submittedAt" value={a.created_at} />
          <button name="decision" value="approve" className="min-h-11 rounded-lg bg-green-800 px-4 text-white">Approve delivery access</button>
          <button name="decision" value="reject" className="min-h-11 rounded-lg border px-4">Reject application</button>
        </form>
      </article>)}
    </>}
  </main>;
}
