const NOTIF_PREFS_KEY = 'meteors_notif_prefs_v1';
const FCM_TOKEN_KEY = 'meteors_fcm_token_v1';
const VAPID_KEY = 'BOxLJilsnDnwX3StVfbSjvf_HAFTjaquJ2hgOaBuTZ3yOCNDyGAqbx6CUf11EYZR5hhQOH5SaENK3EnUsQ_Dwcw';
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
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIF_PREFS_KEY) || '{}') || {};
    return { enabled: Boolean(raw.enabled), pinned: raw.pinned !== false, events: raw.events !== false };
  } catch (e) {
    return { enabled: false, pinned: true, events: true };
  }
}

function saveNotifPrefs(p) {
  try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(p)); } catch (e) {}
}

function getFcm() {
  if (typeof firebase === 'undefined' || !firebase.messaging) return null;
  if (!firebase.apps.length) firebase.initializeApp(FB_CFG);
  return firebase.messaging();
}

function tokenKey(tok) {
  return encodeURIComponent(tok).replace(/\./g, '%2E');
}

async function syncPushSubscription(showFeedback = false) {
  const prefs = getNotifPrefs();
  const base = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '');
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  const savedTok = localStorage.getItem(FCM_TOKEN_KEY) || '';

  if (!prefs.enabled || perm !== 'granted') {
    if (savedTok && base) {
      fetch(`${base}/pushTokens/${tokenKey(savedTok)}.json`, { method: 'DELETE' }).catch(() => {});
      localStorage.removeItem(FCM_TOKEN_KEY);
    }
    syncNotifControls();
    return;
  }

  try {
    const msg = getFcm();
    if (!msg || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    const tok = await msg.getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!tok) return;
    if (savedTok && savedTok !== tok && base) {
      fetch(`${base}/pushTokens/${tokenKey(savedTok)}.json`, { method: 'DELETE' }).catch(() => {});
    }
    localStorage.setItem(FCM_TOKEN_KEY, tok);
    const pinned = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
    if (base) {
      await fetch(`${base}/pushTokens/${tokenKey(tok)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: tok,
          pinnedTag: pinned?.tag || '',
          pinnedName: pinned?.name || '',
          pinnedAlerts: prefs.pinned,
          eventAlerts: prefs.events,
          updatedAt: Date.now()
        })
      });
    }
    if (showFeedback && typeof showToast === 'function') showToast('Push alerts active!');
  } catch (err) {
    console.warn('FCM setup error:', err);
    if (showFeedback && typeof showToast === 'function') showToast('Could not enable alerts on this browser');
  }
  syncNotifControls();
}

function syncNotifControls() {
  const prefs = getNotifPrefs();
  const master = document.getElementById('notifMasterToggle');
  const pinnedT = document.getElementById('notifPinnedToggle');
  const eventsT = document.getElementById('notifEventsToggle');
  const subGroup = document.getElementById('notifSubGroup');
  const badge = document.getElementById('notifStatusBadge');
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  const on = prefs.enabled && perm === 'granted';
  const hasTok = Boolean(localStorage.getItem(FCM_TOKEN_KEY));

  if (master) master.checked = prefs.enabled && perm !== 'denied';
  if (pinnedT) pinnedT.checked = prefs.pinned;
  if (eventsT) eventsT.checked = prefs.events;
  if (subGroup) {
    subGroup.classList.toggle('opacity-45', !(prefs.enabled && perm !== 'denied'));
    subGroup.classList.toggle('pointer-events-none', !(prefs.enabled && perm !== 'denied'));
  }
  if (badge) {
    if (perm === 'denied') {
      badge.textContent = 'Blocked';
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400';
    } else if (on && hasTok) {
      badge.textContent = 'Active';
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    } else if (prefs.enabled) {
      badge.textContent = 'Ready';
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300';
    } else {
      badge.textContent = 'Off';
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300';
    }
  }
}

async function onNotifMasterToggle(checked) {
  const prefs = getNotifPrefs();
  if (checked && typeof Notification !== 'undefined') {
    if (Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) {}
    }
    if (Notification.permission !== 'granted') {
      prefs.enabled = false;
      saveNotifPrefs(prefs);
      syncNotifControls();
      showToast(Notification.permission === 'denied' ? 'Blocked in browser settings' : 'Permission required');
      return;
    }
  }
  prefs.enabled = Boolean(checked);
  saveNotifPrefs(prefs);
  syncNotifControls();
  await syncPushSubscription(prefs.enabled);
  if (!prefs.enabled && typeof showToast === 'function') showToast('Push alerts turned off');
}

function saveNotifSubPrefs() {
  const prefs = getNotifPrefs();
  const p = document.getElementById('notifPinnedToggle');
  const e = document.getElementById('notifEventsToggle');
  prefs.pinned = p ? p.checked : true;
  prefs.events = e ? e.checked : true;
  saveNotifPrefs(prefs);
  syncPushSubscription(false);
}

function syncDrawerControls() {
  const themeT = document.getElementById('drawerThemeToggle');
  const splitT = document.getElementById('drawerSplitToggle');
  const gridT = document.getElementById('drawerGridToggle');
  const gridRow = document.getElementById('drawerGridRow');
  const layoutSec = document.getElementById('drawerLayoutSection');
  const standingsBtn = document.getElementById('drawerStandingsBtn');
  const resetBtn = document.getElementById('drawerResetFiltersBtn');
  const isOv = currentTab === 'Overview';
  const splitOn = typeof isSplitViewEnabled === 'function' && isSplitViewEnabled();

  if (themeT) themeT.checked = isDarkMode();
  if (splitT) splitT.checked = splitOn;
  if (gridT) { gridT.checked = typeof getBoardMode === 'function' && getBoardMode() === 'grid'; gridT.disabled = !splitOn; }
  if (gridRow) gridRow.classList.toggle('opacity-45', !splitOn);
  if (layoutSec) layoutSec.className = isOv ? 'hidden' : 'hidden lg:block space-y-2';
  if (standingsBtn) standingsBtn.classList.toggle('hidden', isOv);
  if (resetBtn) resetBtn.classList.toggle('hidden', isOv);
  syncNotifControls();
}

function openSideDrawer() {
  const d = document.getElementById('sideDrawer');
  if (!d) return;
  clearTimeout(drawerCloseTimer);
  syncDrawerControls();
  d.classList.remove('hidden');
  document.documentElement.classList.add('drawer-open');
  document.body.classList.add('drawer-open');
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
}

function closeSideDrawer() {
  const d = document.getElementById('sideDrawer');
  if (!d || d.classList.contains('hidden')) return;
  d.classList.remove('is-open');
  document.documentElement.classList.remove('drawer-open');
  document.body.classList.remove('drawer-open');
  clearTimeout(drawerCloseTimer);
  drawerCloseTimer = setTimeout(() => d.classList.add('hidden'), 260);
}

try {
  const msg = getFcm();
  if (msg) {
    msg.onMessage((payload) => {
      const d = payload.data || payload.notification || {};
      if (typeof showToast === 'function') showToast(d.title ? `${d.title}: ${d.body || ''}` : (d.body || 'New update!'));
    });
  }
} catch (e) {}

syncDrawerControls();
if (getNotifPrefs().enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
  syncPushSubscription(false);
}
