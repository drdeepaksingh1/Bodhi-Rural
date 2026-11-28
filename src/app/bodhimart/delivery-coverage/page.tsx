import Link from 'next/link';

export default async function DeliveryCoverage({ searchParams }: { searchParams: Promise<{ pin?: string }> }) {
  const { pin } = await searchParams;
  const coverage = (process.env.BODHIMART_DELIVERY_PIN_CODES || '').split(',').map((code) => code.trim()).filter((code) => /^[1-9][0-9]{5}$/.test(code));
  const valid = typeof pin === 'string' && /^[1-9][0-9]{5}$/.test(pin);
  return (
    <main className="mx-auto max-w-xl space-y-5 px-5 py-12 text-[#173b2b]">
      <h1 className="text-3xl font-bold">Check BodhiMart delivery</h1>
      <p>Check your PIN code before shopping. Availability also depends on the product and seller.</p>
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-2">Delivery PIN code
          <input name="pin" className="rounded-lg border px-3 py-2" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required defaultValue={valid ? pin : ''} />
        </label>
        <button className="rounded-lg bg-[#173b2b] px-4 py-2 text-white">Check PIN code</button>
      </form>
      {pin !== undefined && <p role="status">{!valid ? 'Enter a valid six-digit PIN code.' :
        !coverage.length ? 'Online coverage confirmation is unavailable. Contact BodhiMart to confirm delivery to your PIN code.' :
        coverage.includes(pin) ? 'This PIN code is in the delivery area. Confirm the available option at checkout.' :
        'Delivery is not listed for this PIN code. Contact BodhiMart for pickup or other options.'}</p>}
      <div className="flex flex-wrap gap-4 underline">
        <Link href="/bodhimart/help#support">Contact BodhiMart</Link>
        <Link href="/bodhimart/products">Continue shopping</Link>
      </div>
    </main>
  );
}
