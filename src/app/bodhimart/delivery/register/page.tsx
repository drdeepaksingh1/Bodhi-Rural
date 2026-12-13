import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import { Copy } from '../../language';

const route = '/bodhimart/delivery/register';
type Application = {
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  full_name: string;
  mobile: string;
  pincode: string;
  transport: string;
  submitted_at: string;
};

async function submitApplication(form: FormData) {
  'use server';
  const supabase = await createClient();
  const details = {
    p_name: String(form.get('name') || ''),
    p_mobile: String(form.get('mobile') || ''),
    p_pin: String(form.get('pin') || ''),
    p_transport: String(form.get('transport') || ''),
  };
  const submittedAt = form.get('submittedAt');
  if (typeof submittedAt === 'string' && submittedAt) {
    const { data, error } = await supabase.rpc('bodhimart_reapply_delivery_partner', {
      ...details,
      p_submitted_at: submittedAt,
    });
    if (error) redirect(route + '?reapply=1&result=error#application-form');
    redirect(route + (data === true ? '?result=reapplied' : '?result=changed'));
  }

  const { error } = await supabase.rpc('bodhimart_apply_delivery_partner', details);
  redirect(route + (error ? '?result=error' : ''));
}

export default async function DeliveryRegistration({ searchParams }: { searchParams: Promise<{ result?: string; reapply?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: application, error } = user
    ? await supabase.rpc('bodhimart_my_partner_application_details').maybeSingle<Application>()
    : { data: null, error: null };
  const { result, reapply } = await searchParams;
  const status = application?.status;
  const previous = status === 'REJECTED' && reapply === '1' ? application : null;
  const showForm = user && !error && (!application || previous);

  return <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
    <h1 className="text-3xl font-bold text-green-950"><Copy en="Register as a delivery partner" hi="डिलीवरी पार्टनर के रूप में पंजीकरण करें" /></h1>
    <p><Copy en="Apply to deliver BodhiMart orders in your area. Our team reviews each application before enabling delivery access." hi="अपने क्षेत्र में बोधीमार्ट के ऑर्डर पहुँचाने के लिए आवेदन करें। डिलीवरी की सुविधा देने से पहले हमारी टीम आवेदन की समीक्षा करती है।" /></p>
    {!user ? <div className="flex flex-wrap gap-4 font-semibold underline">
      <Link href={'/bodhimart/register?redirect=' + encodeURIComponent(route)}><Copy en="Create an account and verify email" hi="खाता बनाएँ और ईमेल सत्यापित करें" /></Link>
      <Link href={'/login?account=delivery&redirect=' + encodeURIComponent(route)}><Copy en="Sign in to apply" hi="आवेदन के लिए लॉग इन करें" /></Link>
    </div> : error ? <p role="alert"><Copy en="Application status is temporarily unavailable." hi="आवेदन की स्थिति अभी उपलब्ध नहीं है।" /></p> : status && <div className="space-y-3 rounded-lg border p-4">
      {status === 'PENDING' && <p role="status">
        {result === 'reapplied'
          ? <Copy en="Your updated application was submitted for review." hi="आपका संशोधित आवेदन समीक्षा के लिए जमा हो गया है।" />
          : <Copy en="Your application is awaiting review." hi="आपके आवेदन की समीक्षा बाकी है।" />}
      </p>}
      {status === 'REJECTED' && <>
        <p><Copy en="Your application was rejected. You can update your details and apply again." hi="आपका आवेदन अस्वीकार कर दिया गया। आप अपनी जानकारी सुधारकर फिर आवेदन कर सकते हैं।" /></p>
        {!previous && <Link href={route + '?reapply=1#application-form'} className="inline-flex min-h-11 items-center rounded-lg bg-green-800 px-4 font-semibold text-white">
          <Copy en="Reapply" hi="फिर आवेदन करें" />
        </Link>}
      </>}
      {status === 'APPROVED' && <Link className="font-semibold underline" href="/bodhimart/delivery"><Copy en="Open delivery dashboard" hi="डिलीवरी डैशबोर्ड खोलें" /></Link>}
    </div>}
    {result === 'changed' && <p role="alert"><Copy en="Your application status changed. Check the current status before trying again." hi="आपके आवेदन की स्थिति बदल गई है। दोबारा कोशिश करने से पहले वर्तमान स्थिति देखें।" /></p>}
    {showForm && <form id="application-form" action={submitApplication} className="scroll-mt-24 space-y-4 rounded-lg border bg-white p-5">
      {previous && <input type="hidden" name="submittedAt" value={previous.submitted_at} />}
      {result === 'error' && <p role="alert"><Copy en="Could not submit. Verify your email and check the details." hi="आवेदन जमा नहीं हुआ। अपना ईमेल सत्यापित करें और जानकारी जाँचें।" /></p>}
      <label className="block"><Copy en="Full name" hi="पूरा नाम" /><input name="name" autoComplete="name" defaultValue={previous?.full_name} minLength={2} maxLength={100} required /></label>
      <label className="block"><Copy en="Mobile number" hi="मोबाइल नंबर" /><input name="mobile" type="tel" autoComplete="tel-national" defaultValue={previous?.mobile} pattern="[6-9][0-9]{9}" maxLength={10} required /></label>
      <label className="block"><Copy en="Delivery area PIN code" hi="डिलीवरी क्षेत्र का पिन कोड" /><input name="pin" inputMode="numeric" defaultValue={previous?.pincode} pattern="[1-9][0-9]{5}" maxLength={6} required /></label>
      <label className="block"><Copy en="Transport" hi="वाहन" /><select name="transport" required defaultValue={previous?.transport ?? ''}>
        <option disabled value=""><Copy en="Choose transport" hi="वाहन चुनें" /></option>
        <option value="BICYCLE"><Copy en="Bicycle" hi="साइकिल" /></option>
        <option value="TWO_WHEELER"><Copy en="Motorbike or scooter" hi="मोटरसाइकिल या स्कूटर" /></option>
        <option value="OTHER"><Copy en="Other" hi="अन्य" /></option>
      </select></label>
      <p className="text-sm"><Copy en="Bodhi Rural uses these details to review your application and contact you about delivery onboarding." hi="बोधी रूरल इस जानकारी का उपयोग आवेदन की समीक्षा और डिलीवरी पंजीकरण के बारे में आपसे संपर्क करने के लिए करता है।" /> <Link className="underline" href="/privacy-policy"><Copy en="Privacy Policy" hi="गोपनीयता नीति" /></Link></p>
      <button className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white">
        {previous ? <Copy en="Resubmit application" hi="आवेदन फिर जमा करें" /> : <Copy en="Submit application" hi="आवेदन जमा करें" />}
      </button>
    </form>}
    <Link href="/bodhimart/help#support" className="underline"><Copy en="Get help" hi="सहायता लें" /></Link>
  </main>;
}
