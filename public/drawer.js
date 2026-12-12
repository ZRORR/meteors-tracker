const NOTIF_PREFS_KEY = 'meteors_notif_prefs_v3';
const FCM_TOKEN_KEY = 'meteors_fcm_token_v1';
const VAPID_KEY = 'BOxLJilsnDnwX3StVfbSjvf_HAFTjaquJ2hgOaBuTZ3yOCNDyGAqbx6CUf11EYZR5hhQOH5SaENK3EnUsQ_Dwcw';
const NOTIF_KEYS = ['pinnedFirst','pinnedRise','pinnedDrop','raidSoon','raidStarted','cgSoon','cgStarted','finalDay'];
const FB_CFG = {
  apiKey: 'AIzaSyCfG5mJsHq-0qgkgKZwfk27rKf3B_g-qqQ',
  authDomain: 'activity-tracker-481ed.firebaseapp.com',
  databaseURL: 'https://activity-tracker-481ed-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'activity-tracker-481ed',
  storageBucket: 'activity-tracker-481ed.firebasestorage.app',
  messagingSenderId: '865562172175',
  appId: '1:865562172175:web:ec70ba1421c07ea2e07c7a'
};
let drawerCloseTimer = null;

function getNotifPrefs() {
  const types = {};
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIF_PREFS_KEY) || '{}') || {};
    NOTIF_KEYS.forEach(k => { types[k] = raw.types?.[k] !== false; });
    return { enabled: Boolean(raw.enabled), types };
  } catch (e) {
    NOTIF_KEYS.forEach(k => { types[k] = true; });
    return { enabled: false, types };
  }
}

function saveNotifPrefs(p) { try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(p)); } catch (e) {} }
function getFcm() {
  if (typeof firebase === 'undefined' || !firebase.messaging) return null;
  if (!firebase.apps.length) firebase.initializeApp(FB_CFG);
  return firebase.messaging();
}
function tokenKey(tok) { return encodeURIComponent(tok).replace(/\./g, '%2E'); }

async function syncPushSubscription(showFeedback = false) {
  const prefs = getNotifPrefs(), base = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '');
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  const savedTok = localStorage.getItem(FCM_TOKEN_KEY) || '';
  if (!prefs.enabled || perm !== 'granted') {
    if (savedTok && base) { fetch(`${base}/pushTokens/${tokenKey(savedTok)}.json`, { method: 'DELETE' }).catch(() => {}); localStorage.removeItem(FCM_TOKEN_KEY); }
    syncNotifControls(); return;
  }
  try {
    const msg = getFcm(); if (!msg || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    const tok = await msg.getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!tok) return;
    if (savedTok && savedTok !== tok && base) fetch(`${base}/pushTokens/${tokenKey(savedTok)}.json`, { method: 'DELETE' }).catch(() => {});
    localStorage.setItem(FCM_TOKEN_KEY, tok);
    const pinned = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
    if (base) {
      await fetch(`${base}/pushTokens/${tokenKey(tok)}.json`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tok, pinnedTag: pinned?.tag || '', pinnedName: pinned?.name || '', types: prefs.types, updatedAt: Date.now() })
      });
    }
    if (showFeedback && typeof showToast === 'function') showToast('Push alerts active!');
  } catch (err) {
    if (showFeedback && typeof showToast === 'function') showToast('Could not enable alerts on this browser');
  }
  syncNotifControls();
}

function syncNotifControls() {
  const prefs = getNotifPrefs(), master = document.getElementById('notifMasterToggle'), subGroup = document.getElementById('notifSubGroup'), badge = document.getElementById('notifStatusBadge');
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported', on = prefs.enabled && perm === 'granted', hasTok = Boolean(localStorage.getItem(FCM_TOKEN_KEY));
  if (master) master.checked = prefs.enabled && perm !== 'denied';
  document.querySelectorAll('[data-notif-key]').forEach(el => { el.checked = Boolean(prefs.types[el.dataset.notifKey]); });
  if (subGroup) { subGroup.classList.toggle('opacity-45', !(prefs.enabled && perm !== 'denied')); subGroup.classList.toggle('pointer-events-none', !(prefs.enabled && perm !== 'denied')); }
  if (badge) {
    badge.textContent = perm === 'denied' ? 'Blocked' : (on && hasTok ? 'Active' : (prefs.enabled ? 'Ready' : 'Off'));
    badge.className = perm === 'denied' ? 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400'
      : (on && hasTok ? 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      : (prefs.enabled ? 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300'
      : 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'));
  }
}

async function onNotifMasterToggle(checked) {
  const prefs = getNotifPrefs();
  if (checked && typeof Notification !== 'undefined') {
    if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) {} }
    if (Notification.permission !== 'granted') {
      prefs.enabled = false; saveNotifPrefs(prefs); syncNotifControls();
      showToast(Notification.permission === 'denied' ? 'Blocked in browser settings' : 'Permission required'); return;
    }
  }
  prefs.enabled = Boolean(checked); saveNotifPrefs(prefs); syncNotifControls();
  await syncPushSubscription(prefs.enabled);
  if (!prefs.enabled && typeof showToast === 'function') showToast('Push alerts turned off');
}

function onNotifSubChange(key, checked) {
  const prefs = getNotifPrefs(); prefs.types[key] = Boolean(checked); saveNotifPrefs(prefs); syncPushSubscription(false);
}

async function sendTestNotification() {
  if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) { showToast('Notifications not supported here'); return; }
  if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) {} }
  if (Notification.permission !== 'granted') { showToast('Allow notifications first'); return; }
  showToast('Test popup in 3s — minimize app to see it');
  const reg = await navigator.serviceWorker.ready;
  setTimeout(() => {
    reg.showNotification('1st Place Reached', {
      body: 'Your pinned account now holds #1 on the leaderboard. (Test)',
      icon: './icon-192.png?v=2', badge: './icon-192.png?v=2', tag: 'meteors-test', data: { url: './' }
    });
  }, 3000);
}

function syncDrawerControls() {
  const t = document.getElementById('drawerThemeToggle'), s = document.getElementById('drawerSplitToggle'), g = document.getElementById('drawerGridToggle');
  const gr = document.getElementById('drawerGridRow'), ls = document.getElementById('drawerLayoutSection');
  const sb = document.getElementById('drawerStandingsBtn'), rb = document.getElementById('drawerResetFiltersBtn');
  const isOv = currentTab === 'Overview', splitOn = typeof isSplitViewEnabled === 'function' && isSplitViewEnabled();
  if (t) t.checked = isDarkMode(); if (s) s.checked = splitOn;
  if (g) { g.checked = typeof getBoardMode === 'function' && getBoardMode() === 'grid'; g.disabled = !splitOn; }
  if (gr) gr.classList.toggle('opacity-45', !splitOn);
  if (ls) ls.className = isOv ? 'hidden' : 'hidden lg:block space-y-2';
  if (sb) sb.classList.toggle('hidden', isOv); if (rb) rb.classList.toggle('hidden', isOv);
  syncNotifControls();
}

function openSideDrawer() {
  const d = document.getElementById('sideDrawer'); if (!d) return;
  clearTimeout(drawerCloseTimer); syncDrawerControls(); d.classList.remove('hidden');
  document.documentElement.classList.add('drawer-open'); document.body.classList.add('drawer-open');
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
}

function closeSideDrawer() {
  const d = document.getElementById('sideDrawer'); if (!d || d.classList.contains('hidden')) return;
  d.classList.remove('is-open'); document.documentElement.classList.remove('drawer-open'); document.body.classList.remove('drawer-open');
  clearTimeout(drawerCloseTimer); drawerCloseTimer = setTimeout(() => d.classList.add('hidden'), 260);
}

try { const m = getFcm(); if (m) m.onMessage((p) => { const d = p.data || p.notification || {}; if (typeof showToast === 'function') showToast(d.title ? `${d.title}: ${d.body || ''}` : (d.body || 'New update!')); }); } catch (e) {}
syncDrawerControls();
if (getNotifPrefs().enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') syncPushSubscription(false);
