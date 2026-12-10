import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '../../../../lib/supabase/server';
import { Copy } from '../../language';

const route = '/bodhimart/delivery/register';

async function submitApplication(form: FormData) {
  'use server';
  const supabase = await createClient();
  const { error } = await supabase.rpc('bodhimart_apply_delivery_partner', {
    p_name: String(form.get('name') || ''),
    p_mobile: String(form.get('mobile') || ''),
    p_pin: String(form.get('pin') || ''),
    p_transport: String(form.get('transport') || ''),
  });
  redirect(route + (error ? '?result=error' : ''));
}

export default async function DeliveryRegistration({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: status, error } = user ? await supabase.rpc('bodhimart_my_partner_application') : { data: null, error: null };
  const { result } = await searchParams;
  return <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
    <h1 className="text-3xl font-bold text-green-950"><Copy en="Register as a delivery partner" hi="डिलीवरी पार्टनर के रूप में पंजीकरण करें" /></h1>
    <p><Copy en="Apply to deliver BodhiMart orders in your area. Our team reviews each application before enabling delivery access." hi="अपने क्षेत्र में बोधीमार्ट के ऑर्डर पहुँचाने के लिए आवेदन करें। डिलीवरी की सुविधा देने से पहले हमारी टीम आवेदन की समीक्षा करती है।" /></p>
    {!user ? <div className="flex flex-wrap gap-4 font-semibold underline">
      <Link href={'/bodhimart/register?redirect=' + encodeURIComponent(route)}><Copy en="Create an account and verify email" hi="खाता बनाएँ और ईमेल सत्यापित करें" /></Link>
      <Link href={'/login?account=delivery&redirect=' + encodeURIComponent(route)}><Copy en="Sign in to apply" hi="आवेदन के लिए लॉग इन करें" /></Link>
    </div> : error ? <p role="alert"><Copy en="Application status is temporarily unavailable." hi="आवेदन की स्थिति अभी उपलब्ध नहीं है।" /></p> : status ? <div className="space-y-3 rounded-lg border p-4" role="status">
      {status === 'PENDING' && <Copy en="Your application is awaiting review." hi="आपके आवेदन की समीक्षा बाकी है।" />}
      {status === 'REJECTED' && <Copy en="Your application was not approved. Contact BodhiMart support for help." hi="आपका आवेदन स्वीकृत नहीं हुआ। सहायता के लिए बोधीमार्ट से संपर्क करें।" />}
      {status === 'APPROVED' && <Link className="font-semibold underline" href="/bodhimart/delivery"><Copy en="Open delivery dashboard" hi="डिलीवरी डैशबोर्ड खोलें" /></Link>}
    </div> : <form action={submitApplication} className="space-y-4 rounded-lg border bg-white p-5">
      {result === 'error' && <p role="alert"><Copy en="Could not submit. Verify your email and check the details." hi="आवेदन जमा नहीं हुआ। अपना ईमेल सत्यापित करें और जानकारी जाँचें।" /></p>}
      <label className="block"><Copy en="Full name" hi="पूरा नाम" /><input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>
      <label className="block"><Copy en="Mobile number" hi="मोबाइल नंबर" /><input name="mobile" type="tel" autoComplete="tel-national" pattern="[6-9][0-9]{9}" maxLength={10} required /></label>
      <label className="block"><Copy en="Delivery area PIN code" hi="डिलीवरी क्षेत्र का पिन कोड" /><input name="pin" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required /></label>
      <label className="block"><Copy en="Transport" hi="वाहन" /><select name="transport" required defaultValue="">
        <option disabled value=""><Copy en="Choose transport" hi="वाहन चुनें" /></option>
        <option value="BICYCLE"><Copy en="Bicycle" hi="साइकिल" /></option>
        <option value="TWO_WHEELER"><Copy en="Motorbike or scooter" hi="मोटरसाइकिल या स्कूटर" /></option>
        <option value="OTHER"><Copy en="Other" hi="अन्य" /></option>
      </select></label>
      <p className="text-sm"><Copy en="Bodhi Rural uses these details to review your application and contact you about delivery onboarding." hi="बोधी रूरल इस जानकारी का उपयोग आवेदन की समीक्षा और डिलीवरी पंजीकरण के बारे में आपसे संपर्क करने के लिए करता है।" /> <Link className="underline" href="/privacy-policy"><Copy en="Privacy Policy" hi="गोपनीयता नीति" /></Link></p>
      <button className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white"><Copy en="Submit application" hi="आवेदन जमा करें" /></button>
    </form>}
    <Link href="/bodhimart/help#support" className="underline"><Copy en="Get help" hi="सहायता लें" /></Link>
  </main>;
}
