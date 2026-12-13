import { readAuthProviders } from './auth-providers';

export type PhoneAuthState = 'enabled' | 'disabled' | 'unavailable';

export function normalizeMobileNumber(input: string): string | null {
  const value = input.trim().replace(/[\s().-]/g, '');
  if (/^[6-9]\d{9}$/.test(value)) return '+91' + value;
  return /^\+[1-9]\d{7,14}$/.test(value) ? value : null;
}

export async function readPhoneAuthState(signal: AbortSignal): Promise<PhoneAuthState> {
  const providers = await readAuthProviders(signal);
  if (providers?.phone === true) return 'enabled';
  return providers?.phone === false ? 'disabled' : 'unavailable';
}
