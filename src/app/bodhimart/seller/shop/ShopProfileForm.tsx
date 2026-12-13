'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Copy } from '../../language';

type Shop = { shop_name: string; mobile: string | null; email: string | null; address: string | null };
type Fix = { latitude: number; longitude: number; accuracy: number };
type LocationError = 'permission' | 'accuracy' | 'unavailable';
const fieldClass = '!m-0 mt-1 block w-full rounded-lg border border-green-200 bg-white px-3 py-2';

function SaveShop({ locating }: { locating: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" className="seller-contact disabled:opacity-60" disabled={pending || locating}>
    {pending ? <Copy en="Saving…" hi="सहेजा जा रहा है…" /> : <Copy en="Save shop profile" hi="दुकान की प्रोफ़ाइल सहेजें" />}
  </button>;
}

export default function ShopProfileForm({ shop, locationSaved, save }: {
  shop: Shop; locationSaved: boolean | null; save: (data: FormData) => Promise<void>;
}) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<LocationError | null>(null);

  function capture() {
    setError(null);
    setFix(null);
    if (!navigator.geolocation) {
      setError('unavailable');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const { latitude, longitude, accuracy } = coords;
      if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 150) setError('accuracy');
      else setFix({ latitude, longitude, accuracy });
      setLocating(false);
    }, (failure) => {
      setError(failure.code === 1 ? 'permission' : 'unavailable');
      setLocating(false);
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }

  return <form action={save} className="mt-4 space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-semibold"><Copy en="Shop name" hi="दुकान का नाम" />
        <input name="shopName" className={fieldClass} autoComplete="organization" defaultValue={shop.shop_name} minLength={2} maxLength={120} required />
      </label>
      <label className="text-sm font-semibold"><Copy en="Contact number" hi="संपर्क नंबर" />
        <input name="mobile" type="tel" className={fieldClass} autoComplete="tel" defaultValue={shop.mobile ?? ''} maxLength={25} />
      </label>
      <label className="text-sm font-semibold"><Copy en="Contact email" hi="संपर्क ईमेल" />
        <input name="email" type="email" className={fieldClass} autoComplete="email" defaultValue={shop.email ?? ''} maxLength={254} />
      </label>
      <label className="text-sm font-semibold"><Copy en="Shop pickup address" hi="दुकान का पिकअप पता" />
        <textarea name="address" className={fieldClass} autoComplete="street-address" defaultValue={shop.address ?? ''} maxLength={500} rows={2} />
      </label>
    </div>
    <fieldset className="space-y-2 rounded-xl border border-green-200 bg-green-50 p-4">
      <legend className="px-1 font-bold text-green-950"><Copy en="Shop GPS and Quick Delivery" hi="दुकान का जीपीएस और त्वरित डिलीवरी" /></legend>
      <p className="text-sm">
        {locationSaved === null
          ? <Copy en="Saved GPS status is temporarily unavailable." hi="सहेजे गए जीपीएस की स्थिति अभी उपलब्ध नहीं है।" />
          : locationSaved
            ? <Copy en="Shop GPS is saved. Quick Delivery also requires an available slot and delivery partner." hi="दुकान का जीपीएस सहेजा गया है। त्वरित डिलीवरी के लिए समय और डिलीवरी पार्टनर की उपलब्धता भी ज़रूरी है।" />
            : <Copy en="Save your shop GPS to qualify for Quick Delivery." hi="त्वरित डिलीवरी की पात्रता के लिए अपनी दुकान का जीपीएस सहेजें।" />}
      </p>
      <p className="text-sm"><Copy en="Capture your current location at the shop. If the pickup address changes, capture the location again." hi="दुकान पर अपना वर्तमान स्थान लें। पिकअप पता बदलने पर स्थान फिर से लें।" /></p>
      <button type="button" className="seller-contact disabled:opacity-60" onClick={capture} disabled={locating}>
        {locating ? <Copy en="Getting location…" hi="स्थान लिया जा रहा है…" />
          : fix || locationSaved ? <Copy en="Update shop GPS" hi="दुकान का जीपीएस बदलें" />
          : <Copy en="Capture shop GPS" hi="दुकान का जीपीएस लें" />}
      </button>
      <div className="text-sm" aria-live="polite">
        {fix && <p><Copy en="Location captured. Save the profile to use it." hi="स्थान लिया गया है। इसे उपयोग करने के लिए प्रोफ़ाइल सहेजें।" /></p>}
        {error === 'permission' && <p><Copy en="Allow location access in the browser, then try again." hi="ब्राउज़र में स्थान की अनुमति देकर फिर कोशिश करें।" /></p>}
        {error === 'accuracy' && <p><Copy en="Your location is too approximate. Try from an open area at the shop." hi="स्थान पर्याप्त सटीक नहीं है। दुकान के पास खुले स्थान से फिर कोशिश करें।" /></p>}
        {error === 'unavailable' && <p><Copy en="Location is unavailable. Turn on GPS and try again." hi="स्थान उपलब्ध नहीं है। जीपीएस चालू करके फिर कोशिश करें।" /></p>}
      </div>
      {fix && <>
        <input type="hidden" name="latitude" value={fix.latitude} />
        <input type="hidden" name="longitude" value={fix.longitude} />
        <input type="hidden" name="accuracy" value={fix.accuracy} />
      </>}
    </fieldset>
    <SaveShop locating={locating} />
  </form>;
}
