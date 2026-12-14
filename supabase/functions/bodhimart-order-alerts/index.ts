// @ts-ignore Deno resolves npm imports when the Edge Function is deployed.
import webPush from 'npm:web-push@3.6.7';
// @ts-ignore Deno expects the source extension for relative imports.
import { firebaseAccessToken, firebaseCredential, sendFirebaseDevice } from './firebase-android.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

type Alert = {
  id: number;
  notification_id: string | null;
  user_id: string;
  audience: 'buyer' | 'seller' | 'delivery';
  channel: 'email' | 'web_push' | 'android_push';
  reference: string;
  title: string;
  target_path: string;
  destination: string | null;
  attempts: number;
};
type Keys = { public_key: string; private_key: string };
type Subscription = { endpoint: string; p256dh: string; auth_secret: string };
type Status = 'accepted' | 'skipped' | 'pending' | 'failed' | 'review';

const setting = (key: string) => Deno.env.get(key)?.trim() ?? '';
const respond = (status: number, body: Record<string, unknown>) => Response.json(body, { status });
const origin = 'https://www.brlps.co.in';
const paths = /^\/bodhimart\/(?:orders|messages|seller\/orders|seller\/chat|delivery)(?:[/?#]|$)/;
const pushOrigins = /^(?:fcm\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

function databaseRequest(path: string, init?: RequestInit) {
  const key = setting('SUPABASE_SERVICE_ROLE_KEY');
  return fetch(setting('SUPABASE_URL').replace(/\/$/, '') + '/rest/v1/' + path, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const result = await databaseRequest(path, init);
  if (!result.ok) {
    await result.body?.cancel();
    throw new Error('Database request failed');
  }
  return result.json() as Promise<T>;
}

async function pushKeys(): Promise<Keys> {
  const path = 'bodhimart_push_credentials?select=public_key,private_key&singleton=eq.true';
  const [existing] = await json<Keys[]>(path);
  if (existing) return existing;
  const keys = webPush.generateVAPIDKeys();
  const saved = await databaseRequest('bodhimart_push_credentials?on_conflict=singleton', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates' },
    body: JSON.stringify({ singleton: true, public_key: keys.publicKey, private_key: keys.privateKey }),
  });
  await saved.body?.cancel();
  if (!saved.ok) throw new Error('Push key initialization failed');
  const [initialized] = await json<Keys[]>(path);
  if (!initialized) throw new Error('Push key initialization failed');
  return initialized;
}

function withinSameSite(path: string) {
  try {
    const target = new URL(path, origin);
    if (target.origin === origin && paths.test(target.pathname)) return target.href;
  } catch {
    // Older notifications may not have an order link.
  }
  return origin + '/bodhimart/notifications';
}

async function sendEmail(alert: Alert): Promise<Status> {
  if (!alert.destination) return 'skipped';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + setting('RESEND_API_KEY'),
      'Content-Type': 'application/json',
      'Idempotency-Key': 'bodhimart-order-alert/' + alert.id,
    },
    body: JSON.stringify({
      to: [alert.destination],
      from: 'BodhiMart <ceo@brlps.co.in>',
      subject: alert.title,
      text: [
        alert.title + '.',
        ...(alert.reference ? ['Order reference: ' + alert.reference] : []),
        'Open BodhiMart: ' + withinSameSite(alert.target_path),
      ].join('\n'),
    }),
  });
  await response.body?.cancel();
  if (response.ok) return 'accepted';
  if (response.status === 429 || response.status >= 500) return alert.attempts < 4 ? 'pending' : 'failed';
  return 'failed';
}

async function sendPush(alert: Alert, keys: Keys): Promise<Status> {
  if (!alert.notification_id) return 'skipped';
  const subscriptions = await json<Subscription[]>('bodhimart_push_subscriptions?select=endpoint,p256dh,auth_secret&user_id=eq.' + alert.user_id);
  if (!subscriptions.length) return 'skipped';
  const results = await Promise.all(subscriptions.map(async (subscription): Promise<Status> => {
    try {
      const target = new URL(subscription.endpoint);
      if (target.protocol !== 'https:' || target.port || target.username || target.password || !pushOrigins.test(target.hostname)) {
        return 'skipped';
      }
      const request = webPush.generateRequestDetails({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth_secret },
      }, JSON.stringify({ id: alert.notification_id }), {
        TTL: 3600,
        vapidDetails: { subject: 'mailto:ceo@brlps.co.in', publicKey: keys.public_key, privateKey: keys.private_key },
      });
      const headers = new Headers(request.headers);
      headers.delete('Content-Length');
      const pushed = await fetch(request.endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers,
        body: request.body,
      });
      await pushed.body?.cancel();
      if (pushed.ok) return 'accepted';
      if (pushed.status === 404 || pushed.status === 410) {
        const filter = new URLSearchParams({ endpoint: 'eq.' + subscription.endpoint, user_id: 'eq.' + alert.user_id });
        const removal = await databaseRequest('bodhimart_push_subscriptions?' + filter, { method: 'DELETE' });
        await removal.body?.cancel();
        return 'skipped';
      }
      return pushed.status === 429 || pushed.status >= 500 ? 'pending' : 'failed';
    } catch {
      return 'pending';
    }
  }));
  if (results.includes('pending') && alert.attempts < 4) return 'pending';
  if (results.includes('accepted')) return 'accepted';
  return results.every((result) => result === 'skipped') ? 'skipped' : 'failed';
}

async function sendAndroid(alert: Alert, credential: NonNullable<ReturnType<typeof firebaseCredential>>): Promise<Status> {
  const id = alert.notification_id;
  if (!id) return 'skipped';
  const devices = await json<{ token: string; binding: string }[]>('rpc/bodhimart_android_push_recipients', {
    method: 'POST',
    body: JSON.stringify({ p_user: alert.user_id, p_app: alert.audience }),
  });
  if (!devices.length) return 'skipped';
  const results = await Promise.all(devices.map(async (device): Promise<Status> => {
    try {
      const status = await sendFirebaseDevice(credential, alert.audience, device.token, device.binding, id);
      if (status !== 'unregistered') return status;
      const filter = new URLSearchParams({ binding: 'eq.' + device.binding, token: 'eq.' + device.token });
      const removal = await databaseRequest('bodhimart_android_push_devices?' + filter, { method: 'DELETE' });
      await removal.body?.cancel();
      return 'skipped';
    } catch {
      return 'pending';
    }
  }));
  if (results.includes('pending') && alert.attempts < 4) return 'pending';
  if (results.includes('accepted')) return 'accepted';
  return results.every((result) => result === 'skipped') ? 'skipped' : 'failed';
}

async function handlesRequest(request: Request): Promise<Response> {
  if (request.method !== 'POST') return respond(405, { error: 'Method not allowed' });
  const received = request.headers.get('x-bodhi-worker-token') ?? '';
  if (!/^[a-f0-9]{64}$/.test(received)) return respond(401, { error: 'Unauthorized' });
  const expected = await json<string>('rpc/bodhimart_worker_token', { method: 'POST', body: '{}' });
  if (!expected || expected.length !== received.length) return respond(401, { error: 'Unauthorized' });
  let difference = 0;
  for (let index = 0; index < expected.length; index++) difference |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  if (difference !== 0) return respond(401, { error: 'Unauthorized' });

  const keys = await pushKeys();
  const emailConfigured = Boolean(setting('RESEND_API_KEY'));
  const firebase = firebaseCredential(setting('BODHIMART_FCM_WORKLOAD_B64'),
    setting('SUPABASE_URL'), setting('SUPABASE_SERVICE_ROLE_KEY'));
  const options = await request.json().catch(() => ({}));
  if (options.statusOnly === true) {
    const androidConfigured = firebase ? await firebaseAccessToken(firebase).then(() => true, () => false) : false;
    return respond(200, { push: true, emailConfigured, androidConfigured });
  }
  const channels = emailConfigured ? ['email', 'web_push'] : ['web_push'];
  if (firebase) channels.push('android_push');
  const jobs = await json<Alert[]>('rpc/bodhimart_claim_notifications', {
    method: 'POST',
    body: JSON.stringify({ p_channels: channels }),
  });

  let recorded = 0;
  for (let offset = 0; offset < jobs.length; offset += 10) {
    await Promise.all(jobs.slice(offset, offset + 10).map(async (alert) => {
      let status: Status;
      try {
        switch (alert.channel) {
          case 'email': status = await sendEmail(alert); break;
          case 'web_push': status = await sendPush(alert, keys); break;
          case 'android_push': status = firebase ? await sendAndroid(alert, firebase) : 'pending'; break;
        }
      } catch {
        status = alert.attempts < 4 ? 'pending' : 'review';
      }
      const saved = await databaseRequest('bodhimart_order_alert_outbox?id=eq.' + alert.id
        + '&status=eq.sending&attempts=eq.' + alert.attempts, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(status === 'pending' ? { next_attempt_at: new Date(Date.now() + 30000 * 2 ** alert.attempts).toISOString() } : {}),
        }),
      });
      if (saved.ok) recorded++;
      await saved.body?.cancel();
    }));
  }
  return respond(recorded === jobs.length ? 200 : 502, { claimed: jobs.length, recorded, emailConfigured });
}

Deno.serve(async (request) => {
  try {
    return await handlesRequest(request);
  } catch {
    return respond(502, { error: 'Notification delivery worker could not complete the request' });
  }
});
