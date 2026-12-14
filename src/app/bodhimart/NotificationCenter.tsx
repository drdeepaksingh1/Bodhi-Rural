'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createClient } from '../../lib/supabase/client';
import { Copy, useBodhiMartLanguage } from './language';
import { androidPushBridge, androidPushStatus, clearAndroidPush, registerAndroidPush } from './android-push';

type Notice = {
  id: string;
  notification_type: string;
  title: string;
  message: string;
  target_path: string | null;
  order_id: string | null;
  seller_order_id: string | null;
  is_read: boolean;
  created_at: string;
};

const columns = 'id,notification_type,title,message,target_path,order_id,seller_order_id,is_read,created_at';
const pushWorkerPath = '/bodhimart-notifications-sw.js';
const pushScope = '/bodhimart/';
const localPushOwner = 'bodhimart-notification-owner';
const emptyInbox = { notices: [] as Notice[], unread: 0, failed: false, loading: true };
const NotificationContext = createContext({
  ...emptyInbox,
  userId: '',
  markRead: async (_id?: string) => false,
});

function safePath(notice: Notice) {
  if (notice.target_path && /^\/bodhimart\/[a-z0-9]/i.test(notice.target_path) && !notice.target_path.includes('\\')) {
    return notice.target_path;
  }
  if (notice.seller_order_id) return '/bodhimart/seller/orders?search=' + encodeURIComponent(notice.seller_order_id);
  return notice.order_id ? '/bodhimart/orders/' + encodeURIComponent(notice.order_id) : null;
}

export async function clearBodhiMartPush() {
  await clearAndroidPush();
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration(pushScope);
    if (!registration?.active?.scriptURL.endsWith(pushWorkerPath)) return;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      await createClient().rpc('bodhimart_remove_push', { p_endpoint: subscription.endpoint });
    }
    localStorage.removeItem(localPushOwner);
  } catch {
    // A signed-out browser can still clean up its local subscription after losing server access.
  }
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const enabled = pathname === '/bodhimart' || pathname.startsWith('/bodhimart/');
  const supabase = useMemo(() => enabled ? createClient() : null, [enabled]);
  const [identity, setIdentity] = useState<string | null>(null);
  const [inbox, setInbox] = useState(emptyInbox);
  const [toast, setToast] = useState<Notice | null>(null);
  const userId = enabled ? identity ?? '' : '';

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const auth = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const id = session?.user.id ?? '';
      setIdentity(id);
      window.setTimeout(() => {
        if (!active) return;
        try {
          const owner = localStorage.getItem(localPushOwner);
          if (event === 'SIGNED_OUT' || (owner && id && owner !== id)) void clearBodhiMartPush();
        } catch { /* Browser storage can be disabled. */ }
      }, 0);
    });
    return () => { active = false; auth.data.subscription.unsubscribe(); };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || !userId) return;
    let active = true;
    let request = 0;
    async function refresh() {
      if (!supabase || document.visibilityState === 'hidden') return;
      const current = ++request;
      const [rows, count] = await Promise.all([
        supabase.from('marketplace_notifications').select(columns).eq('user_id', userId).order('created_at', { ascending: false }).limit(100),
        supabase.from('marketplace_notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false),
      ]);
      if (!active || current !== request) return;
      if (rows.error || count.error) {
        setInbox((previous) => ({ ...previous, failed: true, loading: false }));
      } else {
        setInbox({ notices: rows.data as Notice[], unread: count.count ?? 0, failed: false, loading: false });
      }
    }
    const channel = supabase.channel('bodhimart-inbox:' + userId)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'marketplace_notifications', filter: 'user_id=eq.' + userId,
      }, ({ new: record }) => {
        const notice = record as Notice;
        if (active && document.visibilityState === 'visible') {
          setToast(notice);
          window.dispatchEvent(new CustomEvent('bodhimart:notification', { detail: notice }));
        }
        void refresh();
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'marketplace_notifications', filter: 'user_id=eq.' + userId,
      }, () => void refresh())
      .subscribe((status) => { if (status === 'SUBSCRIBED') void refresh(); });
    void refresh();
    const interval = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      active = false;
      void supabase.removeChannel(channel);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      setInbox(emptyInbox);
      setToast(null);
    };
  }, [supabase, userId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!userId || !androidPushBridge()) return;
    let syncing = false;
    async function sync() {
      if (syncing || document.visibilityState === 'hidden') return;
      syncing = true;
      try {
        await registerAndroidPush(userId);
      } finally {
        syncing = false;
      }
    }
    void sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [userId]);

  async function markRead(id?: string) {
    if (!supabase || !userId) return false;
    let update = supabase.from('marketplace_notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
    if (id) update = update.eq('id', id);
    const { error, data } = await update.select('id');
    if (error) return false;
    setInbox((current) => ({
      ...current,
      notices: current.notices.map((notice) => !id || notice.id === id ? { ...notice, is_read: true } : notice),
      unread: Math.max(0, current.unread - (data?.length ?? 0)),
    }));
    return true;
  }

  const inboxHref = pathname.startsWith('/bodhimart/seller/') ? '/bodhimart/seller/notifications'
    : pathname.startsWith('/bodhimart/delivery') && !pathname.startsWith('/bodhimart/delivery-')
      ? '/bodhimart/delivery/notifications' : '/bodhimart/notifications';

  return (
    <NotificationContext.Provider value={{ ...(userId ? inbox : emptyInbox), userId, markRead }}>
      {children}
      <div className="fixed bottom-24 right-3 z-[60] max-w-[calc(100vw-1.5rem)] sm:right-6" aria-live="polite">
        {userId && toast && <Link href={safePath(toast) ?? inboxHref} onClick={() => {
          setToast(null);
          void markRead(toast.id);
        }} className="flex items-center gap-3 rounded-xl border border-green-200 bg-white px-4 py-3 text-sm font-semibold text-green-950 shadow-lg">
          <Bell size={18} aria-hidden="true" />{toast.title}
        </Link>}
      </div>
    </NotificationContext.Provider>
  );
}

export function NotificationBell({ href = '/bodhimart/notifications' }: { href?: string }) {
  const { unread } = useContext(NotificationContext);
  const lang = useBodhiMartLanguage();
  const label = lang === 'hi' ? 'सूचनाएँ' : 'Notifications';
  const count = unread ? (lang === 'hi' ? `, ${unread} अपठित` : `, ${unread} unread`) : '';
  return <Link href={href} aria-label={label + count} title={label}
    className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-current/10">
    <Bell size={18} aria-hidden="true" />
    {unread > 0 && <span aria-hidden="true" className="absolute right-0 top-0 min-w-4 rounded-full bg-[#c91b28] px-0.5 text-center text-[10px] font-bold leading-4 text-white">
      {unread > 99 ? '99+' : unread}
    </span>}
  </Link>;
}

function AndroidDeviceNotifications({ userId }: { userId: string }) {
  const [status, setStatus] = useState('checking');
  useEffect(() => {
    let active = true;
    void androidPushStatus(userId).then((result) => { if (active) setStatus(result); });
    return () => { active = false; };
  }, [userId]);

  async function toggle() {
    setStatus('busy');
    try {
      if (status === 'enabled') {
        await clearAndroidPush();
        setStatus('ready');
      } else {
        setStatus(await registerAndroidPush(userId, true));
      }
    } catch {
      setStatus('error');
    }
  }

  if (status === 'checking') return null;
  if (status === 'unavailable') return <p className="text-sm text-green-900">
    <Copy en="Android alerts are unavailable in this app build." hi="इस ऐप संस्करण में Android अलर्ट उपलब्ध नहीं हैं।" />
  </p>;
  return <div>
    <button type="button" onClick={() => void toggle()} disabled={status === 'busy'}
      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-green-800 px-3 text-sm font-semibold text-green-900 disabled:opacity-60">
      <Bell size={16} aria-hidden="true" />
      {status === 'enabled' ? <Copy en="Turn off Android alerts" hi="Android अलर्ट बंद करें" />
        : status === 'busy' ? <Copy en="Updating…" hi="अपडेट हो रहा है…" />
          : <Copy en="Enable Android alerts" hi="Android अलर्ट चालू करें" />}
    </button>
    {status === 'blocked' && <p role="status" className="mt-1 text-sm text-green-900">
      <Copy en="Allow notifications for BodhiMart in Android settings, then try again." hi="Android सेटिंग में बोधिमार्ट की सूचनाएँ चालू करें, फिर कोशिश करें।" />
    </p>}
    {status === 'error' && <p role="status" className="mt-1 text-sm text-red-800">
      <Copy en="Android alerts could not be enabled. Try again." hi="Android अलर्ट चालू नहीं हुए। फिर कोशिश करें।" />
    </p>}
  </div>;
}

function DeviceNotifications({ userId }: { userId: string }) {
  const [android, setAndroid] = useState<boolean | null>(null);
  useEffect(() => { setAndroid(Boolean(androidPushBridge())); }, []);
  if (android === null) return null;
  return android ? <AndroidDeviceNotifications userId={userId} /> : <BrowserDeviceNotifications userId={userId} />;
}

function BrowserDeviceNotifications({ userId }: { userId: string }) {
  const [status, setStatus] = useState<'checking' | 'ready' | 'enabled' | 'blocked' | 'unsupported' | 'busy' | 'error'>('checking');

  useEffect(() => {
    let active = true;
    async function check() {
      if (!('Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator)) {
        if (active) setStatus('unsupported');
        return;
      }
      if (Notification.permission === 'denied') {
        if (active) setStatus('blocked');
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration(pushScope);
      const previous = await registration?.pushManager.getSubscription();
      if (active) setStatus(previous && localStorage.getItem(localPushOwner) === userId ? 'enabled' : 'ready');
    }
    void check().catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [userId]);

  async function toggle() {
    const disabling = status === 'enabled';
    setStatus('busy');
    try {
      if (disabling) {
        await clearBodhiMartPush();
        setStatus('ready');
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus(permission === 'denied' ? 'blocked' : 'ready');
        return;
      }
      const supabase = createClient();
      const { data: key, error } = await supabase.rpc('bodhimart_push_public_key');
      if (error || typeof key !== 'string') throw new Error('Push unavailable');
      await navigator.serviceWorker.register(pushWorkerPath, { scope: pushScope });
      const registration = await navigator.serviceWorker.ready;
      if (!registration.active?.scriptURL.endsWith(pushWorkerPath)) throw new Error('Push unavailable');
      const paddedKey = (key + '='.repeat((4 - key.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
      const applicationServerKey = Uint8Array.from(atob(paddedKey), (char) => char.charCodeAt(0));
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      const json = subscription.toJSON();
      if (!json.keys?.p256dh || !json.keys.auth) throw new Error('Push unavailable');
      const { error: registrationError } = await supabase.rpc('bodhimart_register_push', {
        p_endpoint: subscription.endpoint, p_p256dh: json.keys.p256dh, p_auth: json.keys.auth,
      });
      if (registrationError) throw registrationError;
      localStorage.setItem(localPushOwner, userId);
      setStatus('enabled');
    } catch {
      setStatus('error');
    }
  }

  if (status === 'checking') return null;
  if (status === 'unsupported') return <p className="text-sm text-green-900">
    <Copy en="Device notifications are available in a supported browser." hi="डिवाइस सूचनाएँ समर्थित ब्राउज़र में उपलब्ध हैं।" />
  </p>;
  if (status === 'blocked') return <p className="text-sm text-green-900">
    <Copy en="Allow notifications in your browser’s site settings to receive device alerts." hi="डिवाइस अलर्ट के लिए ब्राउज़र की साइट सेटिंग में सूचनाओं की अनुमति दें।" />
  </p>;
  return <div>
    <button type="button" onClick={() => void toggle()} disabled={status === 'busy'}
      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-green-800 px-3 text-sm font-semibold text-green-900 disabled:opacity-60">
      <Bell size={16} aria-hidden="true" />
      {status === 'enabled' ? <Copy en="Turn off device alerts" hi="डिवाइस अलर्ट बंद करें" />
        : status === 'busy' ? <Copy en="Updating…" hi="अपडेट हो रहा है…" />
          : <Copy en="Enable device alerts" hi="डिवाइस अलर्ट चालू करें" />}
    </button>
    {status === 'error' && <p role="status" className="mt-1 text-sm text-red-800"><Copy en="Device alerts could not be enabled. Try again." hi="डिवाइस अलर्ट चालू नहीं हुए। फिर कोशिश करें।" /></p>}
  </div>;
}

export function NotificationInbox({ role = 'buyer' }: { role?: 'buyer' | 'seller' | 'delivery' }) {
  const { userId, notices, loading, failed, unread, markRead } = useContext(NotificationContext);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const path = role === 'buyer' ? '/bodhimart/notifications' : '/bodhimart/' + role + '/notifications';
  const locale = useBodhiMartLanguage();

  async function markAllRead() {
    setSaving(true);
    setSaveFailed(!(await markRead()));
    setSaving(false);
  }

  return <main className="mx-auto min-h-[65vh] max-w-4xl px-4 py-6 text-green-950">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold"><Copy en="Notifications" hi="सूचनाएँ" /></h1>
      {userId && <button type="button" onClick={() => void markAllRead()} disabled={!unread || saving}
        className="min-h-10 rounded-lg bg-green-900 px-3 text-sm font-semibold text-white disabled:opacity-50">
        <Copy en="Mark all as read" hi="सभी को पढ़ा हुआ चिह्नित करें" />
      </button>}
    </header>
    {!userId ? <Link href={'/login?account=' + role + '&redirect=' + encodeURIComponent(path)} className="font-semibold underline">
      <Copy en="Sign in to see your notifications" hi="अपनी सूचनाएँ देखने के लिए लॉग इन करें" />
    </Link> : <>
      <DeviceNotifications key={userId} userId={userId} />
      {(failed || saveFailed) && <p role="status" className="mt-4 text-sm text-red-800"><Copy en="Unable to update notifications. Please try again." hi="सूचनाएँ अपडेट नहीं हो सकीं। फिर कोशिश करें।" /></p>}
      {!failed && loading && <p role="status" className="mt-5 text-sm"><Copy en="Loading notifications…" hi="सूचनाएँ लोड हो रही हैं…" /></p>}
      {!loading && !failed && !notices.length && <p className="mt-5 rounded-xl border border-green-100 bg-white p-5"><Copy en="You’re all caught up." hi="कोई नई सूचना नहीं है।" /></p>}
      <ul className="mt-4 space-y-2">
        {notices.map((notice) => {
          const href = safePath(notice);
          return <li key={notice.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 ${notice.is_read ? 'border-gray-200 bg-white' : 'border-green-200 bg-green-50'}`}>
            <div className="min-w-0">
              <h2 className="break-words font-bold">{notice.title}</h2>
              <p className="break-words text-sm">{notice.message}</p>
              <time className="text-xs text-gray-600" dateTime={notice.created_at}>
                {new Date(notice.created_at).toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}
              </time>
            </div>
            {href ? <Link className="inline-flex min-h-9 items-center px-2 text-sm font-semibold underline" href={href}
              onClick={() => { if (!notice.is_read) void markRead(notice.id); }}><Copy en="Open" hi="खोलें" /></Link>
              : !notice.is_read && <button type="button" className="min-h-9 px-2 text-sm font-semibold underline"
                onClick={() => void markRead(notice.id).then((ok) => setSaveFailed(!ok))}><Copy en="Mark as read" hi="पढ़ा हुआ चिह्नित करें" /></button>}
          </li>;
        })}
      </ul>
    </>}
  </main>;
}
