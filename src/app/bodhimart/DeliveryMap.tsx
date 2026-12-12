'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { Copy, useBodhiMartLanguage } from './language';

export default function DeliveryMap({ latitude, longitude, partner = false }: {
  latitude: number;
  longitude: number;
  partner?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const language = useBodhiMartLanguage();
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;

  const side = partner ? 0.006 : 0.002;
  const bounds = [longitude - side, latitude - side, longitude + side, latitude + side];
  const params = new URLSearchParams({
    bbox: bounds.join(','),
    layer: 'mapnik',
    marker: [latitude, longitude].map((coordinate) => coordinate.toFixed(5)).join(','),
  });
  const title = partner
    ? language === 'hi' ? 'डिलीवरी पार्टनर का स्थान' : 'Delivery partner map'
    : language === 'hi' ? 'आपका वर्तमान स्थान' : 'Your current location map';

  return (
    <div className="mt-2 w-full">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-green-700 px-2.5 text-sm font-semibold text-green-800">
        <MapPin size={15} aria-hidden="true" />
        {open ? <Copy en="Hide map" hi="मैप छिपाएँ" /> : <Copy en="Show map" hi="मैप दिखाएँ" />}
      </button>
      {open && <iframe className="mt-2 h-56 w-full rounded-xl border"
        title={title} src={'https://www.openstreetmap.org/export/embed.html?' + params.toString()}
        referrerPolicy="no-referrer" loading="lazy" />}
    </div>
  );
}
