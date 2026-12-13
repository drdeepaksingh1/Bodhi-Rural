export type PhoneAuthState = 'enabled' | 'disabled' | 'unavailable';

export function normalizeMobileNumber(input: string): string | null {
  const value = input.trim().replace(/[\s().-]/g, '');
  if (/^[6-9]\d{9}$/.test(value)) return '+91' + value;
  return /^\+[1-9]\d{7,14}$/.test(value) ? value : null;
}

export async function readPhoneAuthState(signal: AbortSignal): Promise<PhoneAuthState> {
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!project || !key) return 'unavailable';
  try {
    const response = await fetch(new URL('/auth/v1/settings', project), {
      headers: { apikey: key }, signal, cache: 'no-store',
    });
    if (!response.ok) return 'unavailable';
    const data = await response.json();
    if (data?.external?.phone === true) return 'enabled';
    return data?.external?.phone === false ? 'disabled' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
