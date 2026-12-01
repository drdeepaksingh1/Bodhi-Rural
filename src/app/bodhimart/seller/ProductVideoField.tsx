'use client';

import { useEffect, useState } from 'react';
import { Film, Trash2 } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';

export const PRODUCT_VIDEO_BUCKET = 'bodhimart-product-videos';

export async function uploadProductVideo(client: SupabaseClient, userId: string, file: File) {
  const path = `${userId}/${crypto.randomUUID()}.mp4`;
  const { error } = await client.storage.from(PRODUCT_VIDEO_BUCKET).upload(path, file, {
    contentType: 'video/mp4',
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export function ProductVideoField({ file, onChange, client, savedPath, removeSaved, onRemoveSaved, disabled }: {
  file: File | null;
  onChange: (file: File | null) => void;
  client: SupabaseClient;
  savedPath?: string | null;
  removeSaved?: boolean;
  onRemoveSaved?: () => void;
  disabled?: boolean;
}) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (file || !savedPath || removeSaved) return;
    let current = true;
    void client.storage.from(PRODUCT_VIDEO_BUCKET).createSignedUrl(savedPath, 3600).then(({ data }) => {
      if (current && data) setPreview(data.signedUrl);
    });
    return () => { current = false; };
  }, [client, file, removeSaved, savedPath]);

  function selectVideo(selected: File) {
    if (selected.type !== 'video/mp4' || selected.size === 0 || selected.size > 50 * 1024 * 1024) {
      setError('Choose one MP4 video, up to 50 MB.');
      return;
    }
    setError('');
    onChange(selected);
  }

  return (
    <section aria-labelledby="product-video-heading" className="rounded-2xl border border-[#e5ddca] bg-[#fffaf0] p-4">
      <h2 id="product-video-heading" className="flex items-center gap-2 font-bold text-[#06452f]"><Film size={20} aria-hidden="true" /> Upload Video</h2>
      {(file || (savedPath && !removeSaved)) && preview && (
        <video src={preview} controls playsInline preload="metadata" className="mt-3 aspect-video w-full rounded-xl bg-black" />
      )}
      <p className="mt-2 text-sm text-slate-700">{file ? file.name : savedPath && !removeSaved ? 'Product video saved' : 'One product video (optional). MP4, up to 50 MB.'}</p>
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-[#0a5539] px-3 text-sm font-bold text-[#06452f] focus-within:ring">
          {savedPath && !removeSaved ? 'Replace video' : 'Choose video'}
          <input type="file" accept="video/mp4,.mp4" className="sr-only" disabled={disabled} onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            if (selected) selectVideo(selected);
            event.currentTarget.value = '';
          }} />
        </label>
        {(file || (savedPath && !removeSaved && onRemoveSaved)) && (
          <button type="button" disabled={disabled} onClick={() => {
            setError('');
            if (file) onChange(null);
            else onRemoveSaved?.();
          }} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-red-700"><Trash2 size={16} aria-hidden="true" /> Remove video</button>
        )}
      </div>
    </section>
  );
}
