// sw-v=20261224z145548
try {
  importScripts('https://www.gstatic.com/firebasejs/13.0.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/13.0.0/firebase-messaging-compat.js');
  firebase.initializeApp({
    apiKey: "AIzaSyCfG5mJsHq-0qgkgKZwfk27rKf3B_g-qqQ",
    authDomain: "activity-tracker-481ed.firebaseapp.com",
    databaseURL: "https://activity-tracker-481ed-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "activity-tracker-481ed",
    storageBucket: "activity-tracker-481ed.firebasestorage.app",
    messagingSenderId: "865562172175",
    appId: "1:865562172175:web:ec70ba1421c07ea2e07c7a"
  });
  const messaging = firebase.messaging();
  let _swNotifQueue = Promise.resolve();
  let _swPostTimer = 0;
  function recordSwNotif(d) {
    _swNotifQueue = _swNotifQueue.then(async () => {
      try {
        const cache = await caches.open('meteors-notifs');
        const prev = await cache.match('/__notif_log');
        const arr = prev ? (await prev.json().catch(() => [])) : [];
        const item = { id: (d.tag || 'alert') + '-' + Date.now(), title: d.title || 'ClashFlare', body: d.body || 'New activity update!', tag: d.tag || 'meteors-alert', url: d.url || '/', acctTag: d.acctTag || '', ts: Date.now() };
        await cache.put('/__notif_log', new Response(JSON.stringify([item, ...(Array.isArray(arr) ? arr : [])].slice(0, 40)), { headers: { 'Content-Type': 'application/json' } }));
        clearTimeout(_swPostTimer);
        _swPostTimer = setTimeout(async () => {
          try {
            const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
            for (const c of list) c.postMessage({ type: 'NOTIF_RECEIVED', item });
          } catch (e) {}
        }, 250);
      } catch (e) {}
    });
    return _swNotifQueue;
  }
  messaging.onBackgroundMessage((payload) => {
    const d = payload.data || payload.notification || {};
    return Promise.all([recordSwNotif(d), self.registration.showNotification(d.title || 'ClashFlare', { body: d.body || 'New activity update!', icon: '/icon-192.png?v=18', badge: '/icon-192.png?v=18', tag: d.tag || 'meteors-alert', data: { url: d.url || '/', gameUrl: d.gameUrl || '' } })]);
  });
} catch (e) {}

function swTagKey(t) { return String(t).replace(/\./g, '_dot_').replace(/[^A-Za-z0-9_-]/g, '_'); }
async function handleSwCocVerify(data, apiTok) {
  const retry = (title, body) => self.registration.showNotification(title, {
    body, icon: '/icon-192.png?v=18', badge: '/icon-192.png?v=18', tag: 'coc-verify-prompt',
    renotify: true, requireInteraction: true, data,
    actions: [{ action: 'verify-token', type: 'text', title: 'Retry API Token', placeholder: 'Paste API Token here' }]
  });
  try {
    await self.registration.showNotification(`Verifying ${data.name || data.tag}...`, { body: 'Checking your API token with Clash of Clans...', icon: '/icon-192.png?v=18', badge: '/icon-192.png?v=18', tag: 'coc-verify-prompt' });
    const res = await fetch(data.verifyUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag: data.tag, token: apiTok })
    });
    const out = await res.json();
    if (!res.ok || !out.ok) return retry('Verification Failed', (out.error || 'Invalid Tag or API Token') + ' — reply to retry.');
    const acc = { tag: data.tag, name: data.name || out.name || data.tag, xp: out.expLevel || 0, th: out.townHallLevel || 0, verifiedAt: Date.now() };
    const cache = await caches.open('coc-auth');
    await cache.put('/__coc_verified', new Response(JSON.stringify(acc), { headers: { 'Content-Type': 'application/json' } }));
    if (data.rtdbUrl) {
      await fetch(`${data.rtdbUrl}/verifiedAccounts/${swTagKey(acc.tag.toUpperCase())}.json`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag: acc.tag.toUpperCase(), name: acc.name, verifiedAt: acc.verifiedAt })
      }).catch(() => {});
    }
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) c.postMessage({ type: 'COC_VERIFIED', account: acc });
    return self.registration.showNotification('CoC Account Verified!', {
      body: `Linked ${acc.name} (${acc.tag})`, icon: '/icon-192.png?v=18', badge: '/icon-192.png?v=18',
      tag: 'coc-verify-prompt', data: { url: '/giveaway-tracker' }
    });
  } catch (e) { return retry('Verification Error', 'Could not reach server — reply to retry.'); }
}
async function handleSwVillageJson(data, rawJson) {
  try {
    const j = JSON.parse(rawJson);
    if (!j || !j.tag) throw new Error("Missing tag");
    const norm = "#" + String(j.tag).replace(/^#+/, "").toUpperCase();
    if (data.tag && norm !== String(data.tag).toUpperCase()) {
      return self.registration.showNotification("Wrong Account JSON", { body: `JSON is for ${norm}, expected ${data.tag}.`, icon: "/icon-192.png?v=18", badge: "/icon-192.png?v=18", tag: "coc-village-prompt" });
    }
    const cache = await caches.open("coc-auth");
    await cache.put("/__coc_village", new Response(JSON.stringify({ tag: norm, rawJson }), { headers: { "Content-Type": "application/json" } }));
    const list = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of list) c.postMessage({ type: "VILLAGE_JSON_SYNCED", tag: norm, rawJson });
    return self.registration.showNotification("Village Timers Synced!", { body: `Updated timers for ${data.name || norm}. Tap to view.`, icon: "/icon-192.png?v=18", badge: "/icon-192.png?v=18", tag: "coc-village-prompt", data: { url: "/" } });
  } catch (e) {
    return self.registration.showNotification("Could Not Read JSON", { body: "Reply may have been cut off — tap to open app and use Paste Village JSON.", icon: "/icon-192.png?v=18", badge: "/icon-192.png?v=18", tag: "coc-village-prompt", data: { url: "/" } });
  }
}
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  if (d.kind === 'coc-verify' && event.reply && event.reply.trim()) {
    event.waitUntil(handleSwCocVerify(d, event.reply.trim()));
    return;
  }
  if (d.kind === 'village-json' && event.reply && event.reply.trim()) {
    event.waitUntil(handleSwVillageJson(d, event.reply.trim()));
    return;
  }
  if (d.gameUrl) {
    event.waitUntil(clients.openWindow(d.gameUrl));
    return;
  }
  const url = d.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      for (const c of list) {
        if (c.url.includes('activity-tracker-481ed') && 'focus' in c) {
          await c.focus();
          if (d.kind === 'village-paste') setTimeout(() => c.postMessage({ type: 'OPEN_VILLAGE_PASTE', tag: d.tag }), 120);
          return c;
        }
      }
      return clients.openWindow(url);
    })
  );
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // Chrome 123+: let the browser fetch everything except page loads without waking this worker
  try { if (event.addRoutes) event.addRoutes([{ condition: { not: { requestMode: 'navigate' } }, source: 'network' }]); } catch (e) {}
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try { if (self.registration.navigationPreload) await self.registration.navigationPreload.enable(); } catch (e) {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  // Page loads use the network response that was already started while this worker booted.
  // Every other request returns here without respondWith, so the browser handles it directly.
  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    try { const pre = await event.preloadResponse; if (pre) return pre; } catch (e) {}
    return fetch(event.request);
  })());
});