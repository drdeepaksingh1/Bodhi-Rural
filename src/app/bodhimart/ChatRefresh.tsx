'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ChatRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 12000);
    function refreshOnMessage(event: Event) {
      if ((event as CustomEvent).detail?.notification_type === 'ORDER_MESSAGE') router.refresh();
    }
    window.addEventListener('bodhimart:notification', refreshOnMessage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('bodhimart:notification', refreshOnMessage);
    };
  }, [router]);
  return null;
}
