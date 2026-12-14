import { createClient } from '../../lib/supabase/client';

type Bridge = {
  postMessage(message: string): void;
  addEventListener(type: 'message', handler: (event: MessageEvent<string>) => void): void;
  removeEventListener(type: 'message', handler: (event: MessageEvent<string>) => void): void;
};

type AndroidResult = {
  request: string;
  status: 'ready' | 'enabled' | 'blocked' | 'unavailable' | 'token' | 'error';
  role?: 'buyer' | 'seller' | 'delivery';
  token?: string;
  binding?: string;
};

export function androidPushBridge(): Bridge | undefined {
  return (window as Window & { BodhiMartAndroidNotifications?: Bridge }).BodhiMartAndroidNotifications;
}

function androidRequest(action: string, viewer?: string): Promise<AndroidResult> {
  const bridge = androidPushBridge();
  const request = crypto.randomUUID();
  if (!bridge) return Promise.resolve({ request, status: 'unavailable' });
  return new Promise((resolve) => {
    const finish = (result: AndroidResult) => {
      clearTimeout(timer);
      bridge.removeEventListener('message', onMessage);
      resolve(result);
    };
    function onMessage(event: MessageEvent<string>) {
      try {
        const result = JSON.parse(event.data) as AndroidResult;
        if (result.request === request) finish(result);
      } catch {
        // A different WebView bridge response may use another format.
      }
    }
    const timer = window.setTimeout(() => finish({ request, status: 'error' }), 60000);
    bridge.addEventListener('message', onMessage);
    try {
      bridge.postMessage(JSON.stringify({ request, action, viewer }));
    } catch {
      finish({ request, status: 'error' });
    }
  });
}

export async function androidPushStatus(viewer: string) {
  return (await androidRequest('status', viewer)).status;
}

export async function registerAndroidPush(viewer: string, askPermission = false) {
  const result = await androidRequest(askPermission ? 'enable' : 'sync', viewer);
  if (result.status !== 'token') return result.status;
  if (!result.token || !result.binding || !result.role) return 'error';
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user.id !== viewer) return 'error';
  const { error } = await supabase.rpc('bodhimart_register_android_push', {
    p_token: result.token, p_binding: result.binding, p_app: result.role,
  });
  if (error) return 'error';
  androidPushBridge()?.postMessage(JSON.stringify({
    request: crypto.randomUUID(), action: 'registered', viewer, binding: result.binding,
  }));
  return 'enabled';
}

export async function clearAndroidPush() {
  if (!androidPushBridge()) return;
  const result = await androidRequest('disable');
  if (result.binding) await createClient().rpc('bodhimart_remove_android_push', { p_binding: result.binding });
}
