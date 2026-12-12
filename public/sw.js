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
  messaging.onBackgroundMessage((payload) => {
    const d = payload.data || payload.notification || {};
    return self.registration.showNotification(d.title || 'mEtEorsClashed5', {
      body: d.body || 'New activity update!',
      icon: './icon-192.png?v=2',
      badge: './icon-192.png?v=2',
      tag: d.tag || 'meteors-alert',
      data: { url: d.url || './' }
    });
  });
} catch (e) {}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.includes('activity-tracker-481ed') && 'focus' in c) return c.focus();
      }
      return clients.openWindow(url);
    })
  );
});

self.addEventListener('install', (event) => {
self.skipWaiting();
});

self.addEventListener('activate', (event) => {
event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
if (event.request.method !== 'GET') return;
const reqUrl = new URL(event.request.url);
if (reqUrl.origin !== self.location.origin) return;
event.respondWith(fetch(event.request));
});