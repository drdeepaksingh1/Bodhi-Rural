type FirebaseCredential = {
  audience: string;
  email: string;
  password: string;
  supabaseUrl: string;
  supabaseKey: string;
};

const packages = {
  buyer: 'in.co.brlps.bodhimart.nativeapp',
  seller: 'in.co.brlps.bodhimart.nativeapp.seller',
  delivery: 'in.co.brlps.bodhimart.nativeapp.delivery',
};

const project = 'bodhimart';
const sender = 'bodhimart-push-sender@bodhimart.iam.gserviceaccount.com';
const audience = '//iam.googleapis.com/projects/333371146891/locations/global/workloadIdentityPools/bodhimart-notifications/providers/supabase-worker';
const oauthScope = 'https://www.googleapis.com/auth/firebase.messaging';
let access: { token: string; expires: number } | undefined;
let refreshing: Promise<string> | undefined;

export function firebaseCredential(setting: string, supabaseUrl: string, supabaseKey: string): FirebaseCredential | undefined {
  try {
    const config = JSON.parse(atob(setting)) as FirebaseCredential;
    if (config.audience !== audience || config.email !== 'firebase-notification-worker@notifications.brlps.co.in'
        || !config.password || !supabaseUrl.startsWith('https://') || !supabaseKey) return undefined;
    return { ...config, supabaseUrl: supabaseUrl.replace(/\/$/, ''), supabaseKey };
  } catch {
    return undefined;
  }
}

async function fetchAccessToken(credential: FirebaseCredential) {
  const login = await fetch(credential.supabaseUrl + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { apikey: credential.supabaseKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: credential.email, password: credential.password }),
  });
  if (!login.ok) {
    await login.body?.cancel();
    throw new Error('Supabase workload authentication failed');
  }
  const identity = await login.json() as { access_token?: string };
  if (!identity.access_token) throw new Error('Missing Supabase workload identity token');

  const exchange = await fetch('https://sts.googleapis.com/v1/token', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audience: credential.audience,
      grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
      subjectToken: identity.access_token,
    }),
  });
  if (!exchange.ok) {
    await exchange.body?.cancel();
    throw new Error('Google workload identity exchange failed');
  }
  const federated = await exchange.json() as { access_token?: string };
  if (!federated.access_token) throw new Error('Missing federated Google access token');

  const iam = await fetch('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' + sender + ':generateAccessToken', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + federated.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: [oauthScope], lifetime: '900s' }),
  });
  if (!iam.ok) {
    await iam.body?.cancel();
    throw new Error('Firebase sender authorization failed');
  }
  const result = await iam.json() as { accessToken?: string; expireTime?: string };
  const expires = result.expireTime ? Date.parse(result.expireTime) / 1000 : 0;
  if (!result.accessToken || !Number.isFinite(expires) || expires === 0) throw new Error('Incomplete Firebase authorization');
  access = { token: result.accessToken, expires };
  return access.token;
}

export async function firebaseAccessToken(credential: FirebaseCredential) {
  if (access && access.expires - 60 > Date.now() / 1000) return access.token;
  if (!refreshing) {
    refreshing = fetchAccessToken(credential).finally(() => { refreshing = undefined; });
  }
  return refreshing;
}

export async function sendFirebaseDevice(
  credential: FirebaseCredential, app: keyof typeof packages, token: string, binding: string, id: string,
) {
  const accessToken = await firebaseAccessToken(credential);
  const response = await fetch('https://fcm.googleapis.com/v1/projects/' + project + '/messages:send', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        token,
        data: { id, binding },
        android: { priority: 'HIGH', ttl: '3600s', restricted_package_name: packages[app] },
      },
    }),
  });
  if (response.ok) {
    await response.body?.cancel();
    return 'accepted';
  }
  const failure = await response.json().catch(() => ({ error: {} })) as {
    error?: { details?: { errorCode?: string }[] };
  };
  if (failure.error?.details?.some((entry) => entry.errorCode === 'UNREGISTERED')) return 'unregistered';
  if (response.status === 401) access = undefined;
  return response.status === 429 || response.status === 401 || response.status >= 500 ? 'pending' : 'failed';
}
