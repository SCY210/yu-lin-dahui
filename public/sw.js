// Cache only the public disconnected screen. Club pages, sessions, API data,
// avatars and uploaded photos always use the network and are never persisted here.
const OFFLINE_CACHE = 'yulin-offline-v1';
const OFFLINE_PAGE = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE_PAGE, {credentials: 'omit', cache: 'reload'});
    if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) {
      throw new Error('Offline screen unavailable');
    }
    const cache = await caches.open(OFFLINE_CACHE);
    // Static hosts may redirect offline.html to /offline. Strip the redirect
    // metadata so the cached response can serve a different navigation safely.
    await cache.put(OFFLINE_PAGE, new Response(response.body, {
      status: response.status, statusText: response.statusText, headers: response.headers,
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('yulin-offline-') && key !== OFFLINE_CACHE) await caches.delete(key);
    }
    // The page request starts while this worker is still waking up, so opening from the Home Screen does not wait for it.
    try { await self.registration?.navigationPreload?.enable(); } catch { /* Opening still works, only later. */ }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== self.location.origin || url.pathname !== '/') return;
  event.respondWith((async () => {
    try { return await event.preloadResponse ?? await fetch(request); }
    catch {
      const cache = await caches.open(OFFLINE_CACHE);
      return await cache.match(OFFLINE_PAGE) ?? Response.error();
    }
  })());
});

// Each section belongs to one tab (lib/client/club-navigation.ts); a registration notice may name its slot.
const sectionTabs = {pay:'fees', awards:'social', mine:'overview', dinner:'overview'};
const focusQuery = message => {
  const section = typeof message.section === 'string' && Object.prototype.hasOwnProperty.call(sectionTabs, message.section) ? message.section : '';
  if (!section || sectionTabs[section] !== (message.tab || 'overview')) return '';
  const booking = section === 'mine' && typeof message.bookingId === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(message.bookingId) ? '&booking=' + message.bookingId : '';
  return '&goto=' + section + booking;
};
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let message = {};
    try { const value = event.data?.json(); if (value && typeof value === 'object' && !Array.isArray(value)) message = value; } catch { /* Show a visible fallback. */ }
    // The title is the kind of notice itself (the system already shows the app name); the body stays one short line.
    const signup = ['signup','registration','changes','matches','fees','awards','upcoming','bounty','dinner'].includes(message.kind) && typeof message.eventId === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(message.eventId);
    const title = typeof message.title === 'string' && message.title ? message.title.slice(0,80) : signup ? (message.kind==='signup'?'新接龙':'活动提醒') : '通知';
    await self.registration.showNotification(title, {
      body: typeof message.body === 'string' ? message.body.slice(0,250) : '有新消息，点开查看。',
      icon: '/icons/app-192.png', badge: '/icons/app-192.png',
      tag: signup ? (message.kind==='signup'?'yulin-signup-'+message.eventId:typeof message.tag==='string'?message.tag.slice(0,240):'yulin-'+message.kind+'-'+message.eventId) : 'yulin-push-test', renotify: false,
      // A game notice names its round, so the rounds tab scrolls to the member's match; a fee, MVP, dinner or registration
      // notice names the section to bring into view (docs/JUMP_TO_MATCH.md).
      data: { path: signup ? '/?page=events&event='+encodeURIComponent(message.eventId)+(message.tab==='rounds'||message.tab==='fees'||message.tab==='social'?'&tab='+message.tab:'')+(message.tab==='rounds'&&typeof message.roundId==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(message.roundId)?'&round='+encodeURIComponent(message.roundId):'')+focusQuery(message) : '/?page=me' },
    });
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const path = event.notification.data?.path;
    // Push content can never direct users to another origin or a login endpoint.
    const safePath = typeof path === 'string' && /^\/\?page=(me|events)(?:&event=[A-Za-z0-9_%~-]{1,300})?(?:&tab=(overview|rounds|fees|social))?(?:&round=[A-Za-z0-9_-]{1,100})?(?:&goto=(pay|mine|awards|dinner))?(?:&booking=[A-Za-z0-9_-]{1,100})?$/.test(path) ? path : '/?page=me';
    const url = new URL(safePath,self.location.origin).href;
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for (const client of windows) if (new URL(client.url).origin === self.location.origin && 'navigate' in client) {
      await client.navigate(url);await client.focus();return;
    }
    await self.clients.openWindow(url);
  })());
});
