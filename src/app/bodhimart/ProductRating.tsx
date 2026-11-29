'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
import { Copy, useBodhiMartLanguage } from './language';

type Rating = { average_rating: number | null; rating_count: number; my_rating: number | null; eligible: boolean };

export default function ProductRating({ productId, listingId }: { productId: string; listingId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const language = useBodhiMartLanguage();
  const [rating, setRating] = useState<Rating | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [selected, setSelected] = useState(0);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'saved' | 'save-error' | 'load-error' | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_bodhimart_product_rating', { p_product: productId }).maybeSingle<Rating>();
    if (error || !data) throw error ?? new Error('Rating unavailable');
    return data;
  }, [productId, supabase]);

  useEffect(() => {
    let active = true;
    async function initialise() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const result = await load();
        if (!active) return;
        setSignedIn(Boolean(session));
        setRating(result);
        setSelected(result.my_rating ?? 0);
      } catch {
        if (active) setStatus('load-error');
      }
    }
    void initialise();
    return () => { active = false; };
  }, [load, supabase]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !rating?.eligible || !selected) return;
    setSaving(true);
    setStatus(null);
    try {
      const { error } = await supabase.rpc('save_bodhimart_product_rating', { p_product: productId, p_rating: selected });
      if (error) throw error;
      setStatus('saved');
      try { setRating(await load()); } catch { /* Keep the save confirmation. */ }
    } catch {
      setStatus('save-error');
    } finally {
      setSaving(false);
    }
  }

  return <section id="ratings" className="mt-6 space-y-3 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm" aria-labelledby="product-rating-heading">
    <h2 id="product-rating-heading" className="text-xl font-bold"><Copy en="Customer ratings" hi="ग्राहक रेटिंग" /></h2>
    {rating && <>
      <p>{rating.rating_count > 0 ? <><strong>{rating.average_rating}/5</strong> · {rating.rating_count} <Copy en="verified purchase ratings" hi="सत्यापित खरीद रेटिंग" /></> : <Copy en="No ratings yet." hi="अभी कोई रेटिंग नहीं है।" />}</p>
      {rating.eligible ? <form onSubmit={save} className="space-y-3">
        <fieldset disabled={saving}>
          <legend className="font-semibold"><Copy en="Rate this product" hi="इस उत्पाद को रेटिंग दें" /></legend>
          <div className="flex flex-wrap gap-1">
            {[1, 2, 3, 4, 5].map((value) => <label key={value} className="relative flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md focus-within:outline focus-within:outline-2">
              <input className="sr-only" type="radio" name="product-rating" value={value} checked={selected === value} onChange={() => setSelected(value)} aria-label={language === 'hi' ? `${value} स्टार` : `${value} star${value === 1 ? '' : 's'}`} />
              <Star aria-hidden="true" size={24} className={value <= selected ? 'fill-amber-500 text-amber-700' : 'text-gray-500'} />
            </label>)}
          </div>
        </fieldset>
        <button type="submit" disabled={saving || !selected} className="min-h-11 rounded-lg bg-[#14532d] px-4 font-bold text-white disabled:opacity-50">
          {saving ? <Copy en="Saving…" hi="सहेजा जा रहा है…" /> : <Copy en="Save rating" hi="रेटिंग सहेजें" />}
        </button>
      </form> : signedIn
        ? <p><Copy en="You can rate this product after receiving it." hi="उत्पाद मिलने के बाद आप रेटिंग दे सकते हैं।" /></p>
        : <Link href={'/login?account=buyer&redirect=' + encodeURIComponent('/bodhimart/products/' + listingId + '#ratings')} className="font-semibold underline"><Copy en="Sign in to rate a delivered purchase" hi="प्राप्त उत्पाद को रेटिंग देने के लिए लॉग इन करें" /></Link>}
    </>}
    {status && <p role="status">
      {status === 'saved' ? <Copy en="Rating saved." hi="रेटिंग सहेज दी गई।" /> : <Copy en="Ratings are temporarily unavailable. Please try again." hi="रेटिंग अभी उपलब्ध नहीं है। कृपया फिर कोशिश करें।" />}
    </p>}
  </section>;
}
