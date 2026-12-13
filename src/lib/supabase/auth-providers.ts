export const socialProviders = [
  { id: 'google', name: 'Google' },
  { id: 'facebook', name: 'Facebook' },
  { id: 'apple', name: 'Apple' },
] as const;

export async function readAuthProviders(signal: AbortSignal): Promise<Record<string, unknown> | null> {
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!project || !key) return null;

  try {
    const response = await fetch(new URL('/auth/v1/settings', project), {
      headers: { apikey: key }, signal, cache: 'no-store',
    });
    if (!response.ok) return null;
    const { external } = await response.json();
    return external && typeof external === 'object' ? external : null;
  } catch {
    return null;
  }
}
