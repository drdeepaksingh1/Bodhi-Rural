self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data?.json();
  } catch {
    return;
  }
  if (!data || typeof data.id !== 'string') return;
  event.waitUntil(self.registration.showNotification('BodhiMart', {
    body: 'You have a new BodhiMart update. Open your notifications to view it.',
    icon: '/branding/bodhi-rural-logo.png',
    tag: 'bodhimart-' + data.id,
    data: { path: '/bodhimart/notifications' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL('/bodhimart/notifications', self.location.origin).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const inbox = clients.find((client) => client.url === target);
    if (inbox) return inbox.focus();
    return self.clients.openWindow(target);
  })());
});
