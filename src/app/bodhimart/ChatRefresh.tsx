'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ChatRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}
