'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { Copy } from './language';
import DeliveryMap from './DeliveryMap';

type LocationFix = { latitude: number; longitude: number; updated_at: string };

export function DeliveryLocationSharing({ orderNumber }: { orderNumber: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState<'waiting' | 'shared' | 'error' | 'stopped' | null>(null);
  const pending = useRef<Promise<void> | null>(null);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    if (!sharing) return;
    if (!navigator.geolocation) return;

    let alive = true;
    let lastSent = 0;
    const watcher = navigator.geolocation.watchPosition((position) => {
      if (!alive || document.visibilityState !== 'visible' || pending.current || Date.now() - lastSent < 12000) return;
      lastSent = Date.now();
      const upload = async () => {
        try {
          const { error } = await supabase.rpc('bodhimart_share_delivery_location', {
            p_order_number: orderNumber,
            p_latitude: position.coords.latitude,
            p_longitude: position.coords.longitude,
            p_accuracy_m: position.coords.accuracy,
          });
          if (alive) setStatus(error ? 'error' : 'shared');
        } catch {
          if (alive) setStatus('error');
        }
      };
      pending.current = upload().finally(() => { pending.current = null; });
    }, () => { if (alive) setStatus('error'); }, { maximumAge: 5000, timeout: 18000 });
    return () => {
      alive = false;
      navigator.geolocation.clearWatch(watcher);
    };
  }, [sharing, orderNumber, supabase]);

  async function stop() {
    setSharing(false);
    setStopping(true);
    try {
      await pending.current;
      const { error } = await supabase.rpc('bodhimart_stop_delivery_location', { p_order_number: orderNumber });
      setStatus(error ? 'error' : 'stopped');
    } catch {
      setStatus('error');
    } finally {
      setStopping(false);
    }
  }

  return <div className="mt-3 space-y-2 text-sm">
    <p><Copy en="Share your location with this buyer while this page is open and visible." hi="इस पेज को खुला और सामने रखकर इस खरीदार के साथ अपना स्थान साझा करें।" /></p>
    <button type="button" disabled={stopping} className="min-h-11 rounded-lg border border-green-800 px-3 font-semibold"
      onClick={() => {
        if (sharing) { void stop(); return; }
        if (!navigator.geolocation) { setStatus('error'); return; }
        setStatus('waiting'); setSharing(true);
      }}>
      {sharing ? <Copy en="Stop sharing" hi="साझा करना बंद करें" /> : <Copy en="Share delivery location" hi="डिलीवरी स्थान साझा करें" />}
    </button>
    {status && <p role="status">
      {status === 'shared' && <Copy en="Location shared." hi="स्थान साझा किया गया।" />}
      {status === 'waiting' && <Copy en="Waiting for GPS permission and location." hi="जीपीएस अनुमति और स्थान की प्रतीक्षा है।" />}
      {status === 'stopped' && <Copy en="Location sharing stopped." hi="स्थान साझा करना बंद हो गया।" />}
      {status === 'error' && <Copy en="Location update failed. Check GPS permissions and your connection." hi="स्थान अपडेट नहीं हुआ। जीपीएस अनुमति और कनेक्शन जाँचें।" />}
    </p>}
  </div>;
}

export function BuyerDeliveryLocation({ orderId }: { orderId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [location, setLocation] = useState<LocationFix | null>(null);
  const [checking, setChecking] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let running = false;
    async function refresh() {
      if (running || document.visibilityState !== 'visible') return;
      running = true;
      try {
        const { data, error } = await supabase.rpc('bodhimart_get_delivery_location', { p_order_id: orderId }).maybeSingle<LocationFix>();
        if (active) {
          setFailed(Boolean(error));
          setLocation(error ? null : data);
        }
      } catch {
        if (active) {
          setFailed(true);
          setLocation(null);
        }
      } finally {
        if (active) setChecking(false);
        running = false;
      }
    }
    void refresh();
    const interval = window.setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    function refreshOnTracking(event: Event) {
      const notice = (event as CustomEvent).detail;
      if (notice?.notification_type === 'TRACKING_READY' && notice.order_id === orderId) void refresh();
    }
    window.addEventListener('bodhimart:notification', refreshOnTracking);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('bodhimart:notification', refreshOnTracking);
    };
  }, [orderId, supabase]);

  return <section id="live-location" className="print-controls scroll-mt-20 rounded-xl border border-green-100 bg-green-50 p-4">
    <h2 className="font-bold text-green-900"><Copy en="Live delivery location" hi="लाइव डिलीवरी स्थान" /></h2>
    {location ? <>
      <p className="mt-1 text-sm"><Copy en="Location updated at" hi="स्थान अपडेट का समय" /> {new Date(location.updated_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>
      <DeliveryMap latitude={location.latitude} longitude={location.longitude} partner />
      <a className="mt-2 inline-flex min-h-11 items-center font-semibold text-green-800 underline" target="_blank" rel="noopener noreferrer"
        href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location.latitude + ',' + location.longitude)}>
        <Copy en="Open partner location in Google Maps" hi="पार्टनर का स्थान Google Maps में खोलें" />
      </a>
    </> : <p role="status" className="mt-1 text-sm">
      {checking ? <Copy en="Checking for the delivery partner’s location…" hi="डिलीवरी पार्टनर का स्थान जाँच रहे हैं…" />
        : failed ? <Copy en="Location is temporarily unavailable. We’ll check again shortly." hi="स्थान अभी उपलब्ध नहीं है। कुछ देर में फिर जाँचेंगे।" />
        : <Copy en="Waiting for the delivery partner to share a recent GPS location." hi="डिलीवरी पार्टनर के नए जीपीएस स्थान की प्रतीक्षा है।" />}
    </p>}
  </section>;
}
