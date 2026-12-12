import { createClient } from '@supabase/supabase-js';

export function publicMarketplace(revalidate = 300) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, next: { revalidate }, signal: AbortSignal.timeout(3000) }) },
  }) : null;
}
