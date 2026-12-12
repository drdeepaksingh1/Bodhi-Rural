'use client';

import { useMemo, useRef, useState } from 'react';
import { createClient } from '../../../../lib/supabase/client';

type Listing = { id: string; code: string; name: string; stock: number; reserved: number };
type Change = { listing: Listing; quantity: number };

export function parseStockChanges(text: string, listings: readonly Listing[]) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter((line) => line.trim());
  if (lines[0]?.trim().replaceAll('"', '').toLowerCase() !== 'product id,new stock') {
    throw new Error('Use the headings Product ID,New stock.');
  }
  if (lines.length < 2 || lines.length > 101) throw new Error('Include between 1 and 100 product rows.');
  const byCode = new Map(listings.map((listing) => [listing.code, listing]));
  const seen = new Set<string>();
  const changes: Change[] = [];

  for (let index = 1; index < lines.length; index++) {
    const fields = lines[index].split(',').map((field) => field.trim().replace(/^"([^"]*)"$/, '$1'));
    const [code, quantityText] = fields;
    const listing = byCode.get(code);
    const quantity = Number(quantityText);
    if (fields.length !== 2 || !listing || !/^\d+$/.test(quantityText ?? '') || !Number.isSafeInteger(quantity)) {
      throw new Error('Row ' + (index + 1) + ' needs one of your product IDs and a whole-number stock quantity.');
    }
    if (seen.has(code)) throw new Error('Row ' + (index + 1) + ' repeats a product ID.');
    if (quantity < listing.reserved) throw new Error('Row ' + (index + 1) + ' sets stock below the reserved quantity.');
    seen.add(code);
    if (quantity !== listing.stock) changes.push({ listing, quantity });
  }
  return changes;
}

export default function BulkStockUpdate({ listings, disabled, onComplete, onSavingChange }: {
  listings: Listing[];
  disabled: boolean;
  onComplete: () => Promise<void>;
  onSavingChange: (saving: boolean) => void;
}) {
  const client = useMemo(() => createClient(), []);
  const pending = useRef(false);
  const [source, setSource] = useState('');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<Change[] | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ updated: number; failed: string[] } | null>(null);
  const [saving, setSaving] = useState(false);

  function setInput(text: string) {
    setSource(text);
    setPreview(null);
    setError('');
    setResult(null);
  }

  function review() {
    setError('');
    setPreview(null);
    setResult(null);
    try { setPreview(parseStockChanges(source, listings)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not read the stock changes.'); }
  }

  async function apply() {
    if (!preview?.length || !reason.trim() || pending.current) return;
    const byId = new Map(listings.map((listing) => [listing.id, listing]));
    if (preview.some(({ listing }) => {
      const current = byId.get(listing.id);
      return !current || current.stock !== listing.stock || current.reserved !== listing.reserved;
    })) {
      setPreview(null);
      setError('Stock changed after you reviewed it. Review the updated quantities.');
      return;
    }
    pending.current = true;
    setSaving(true);
    onSavingChange(true);
    setError('');
    const failed: string[] = [];
    let updated = 0;

    try {
      for (const { listing, quantity } of preview) {
        try {
          const { data, error } = await client.rpc('bodhi_adjust_seller_listing_stock', {
            p_marketplace_product_id: listing.id,
            p_new_quantity: quantity,
            p_adjustment_reason: reason.trim(),
            p_remarks: 'Seller workspace bulk stock update',
            p_evidence_url: null,
          });
          if (error || !data?.length) throw new Error('Unconfirmed stock change');
          updated++;
        } catch {
          failed.push(listing.code);
        }
      }
      setPreview(null);
      setResult({ updated, failed });
      if (updated) await onComplete();
    } finally {
      pending.current = false;
      setSaving(false);
      onSavingChange(false);
    }
  }

  return (
    <details className="seller-panel mb-4">
      <summary className="cursor-pointer font-bold text-green-900">Bulk stock update</summary>
      <fieldset disabled={disabled || saving} className="m-0 mt-3 space-y-3 border-0 p-0 text-sm">
        <p>Enter whole-number stock counts for up to 100 products. The Product ID is listed in your stock report.</p>
        <label className="block font-semibold">Upload a CSV
          <input type="file" accept=".csv,text/csv" className="block" onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 50000) { setInput(''); setError('Choose a CSV under 50 KB.'); return; }
            try { setInput(await file.text()); } catch { setError('Could not open the CSV.'); }
          }} />
        </label>
        <label className="block font-semibold">Stock rows
          <textarea value={source} rows={4} maxLength={50000} placeholder={'Product ID,New stock\nYOUR-PRODUCT-ID,25'} onChange={(event) => setInput(event.target.value)}
            className="mt-1 block w-full rounded-lg border p-2 font-mono font-normal" />
        </label>
        <label className="block font-semibold">Adjustment reason
          <input value={reason} maxLength={250} onChange={(event) => setReason(event.target.value)}
            className="mt-1 block w-full rounded-lg border p-2 font-normal" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={review} disabled={!source.trim()} className="seller-contact disabled:opacity-45">Review stock changes</button>
          {preview && preview.length > 0 && <button type="button" disabled={!reason.trim()} onClick={() => void apply()}
            className="seller-contact disabled:opacity-45">{saving ? 'Updating stock…' : 'Apply stock changes'}</button>}
        </div>
      </fieldset>
      {preview?.length ? <ul className="mt-3 list-none space-y-1 p-0 text-sm font-medium">
        {preview.map(({ listing, quantity }) => <li key={listing.id}>{listing.name} ({listing.code}) · {listing.stock} → {quantity}</li>)}
      </ul> : preview && <p role="status" className="mt-3 text-sm">All submitted quantities already match your stock.</p>}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-800">{error}</p>}
      {result && <p role="status" className="mt-3 text-sm">{result.updated} stock records updated. {result.failed.length > 0 &&
        ('Review the latest stock and retry these product IDs: ' + result.failed.join(', ') + '.')}</p>}
    </details>
  );
}
