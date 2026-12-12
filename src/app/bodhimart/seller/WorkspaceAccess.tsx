import Link from 'next/link';

export function WorkspaceAccess() {
  return <main className="seller-main">
    <section className="seller-panel">
      <h1 className="seller-title">Seller account required</h1>
      <p className="seller-subtitle">Sign in with an active BodhiMart seller account, or check your application status.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link href="/login?account=seller" className="seller-contact">Seller sign-in</Link>
        <Link className="font-semibold text-green-800 underline" href="/bodhimart/seller/status">Application status</Link>
      </div>
    </section>
  </main>;
}
