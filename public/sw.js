// 30 Days service worker (2026-12-08): shows 고비 알림 pushed by the server and opens the app where it points.
// No fetch handler: pages and data are never cached or served from here.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : '' }; }
  // Every push shows a notification (iOS withdraws silent subscriptions).
  event.waitUntil(self.registration.showNotification(data.title || '30 Days', {
    body: data.body || '', tag: data.tag || undefined, icon: '/app-icon-192.png?v=gauge-20261204', badge: '/app-icon-maskable-192.png?v=gauge-20261204',
    data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/' },
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (open) { await open.focus(); if ('navigate' in open) await open.navigate(url).catch(() => undefined); return; }
    await self.clients.openWindow(url);
  })());
});
