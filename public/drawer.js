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
let drawerCdTimer = null;
function fmtCd(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(m / 1440), hrs = Math.floor((m % 1440) / 60), mins = m % 60;
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}
function getNotifCountdowns() {
  const phMs = Date.now() + 8 * 3600000, ph = new Date(phMs);
  const y = ph.getUTCFullYear(), m = ph.getUTCMonth(), day = ph.getUTCDate(), wd = ph.getUTCDay();
  const lastFri = Date.UTC(y, m, day - ((wd + 2) % 7), 15, 0, 0);
  const raidEnd = lastFri + 72 * 3600000, raidLive = phMs >= lastFri && phMs < raidEnd;
  const nextFri = phMs < lastFri ? lastFri : lastFri + 7 * 86400000;
  const cgStart = Date.UTC(y, m, 22, 16, 0, 0), cgEnd = Date.UTC(y, m, 28, 16, 0, 0);
  const cgLive = phMs >= cgStart && phMs < cgEnd;
  const nextCg = phMs < cgStart ? cgStart : Date.UTC(y, m + 1, 22, 16, 0, 0);
  const finalAt = Date.UTC(y, m + 1, 0, 8, 0, 0), monthEnd = Date.UTC(y, m + 1, 1, 0, 0, 0);
  const isFinal = phMs >= finalAt && phMs < monthEnd;
  return {
    raidSoon: fmtCd(nextFri - phMs),
    raidStarted: fmtCd((raidLive ? raidEnd : nextFri) - phMs),
    cgSoon: fmtCd(nextCg - phMs),
    cgStarted: fmtCd((cgLive ? cgEnd : nextCg) - phMs),
    finalDay: fmtCd((isFinal ? monthEnd : finalAt) - phMs)
  };
}
function syncNotifCountdowns() {
  const prefs = getNotifPrefs(), cds = getNotifCountdowns();
  Object.keys(cds).forEach(k => {
    const input = document.querySelector(`[data-notif-key="${k}"]`);
    if (!input) return;
    const row = input.closest('label') || input.parentElement?.parentElement;
    if (!row) return;
    let pill = row.querySelector(`[data-notif-cd="${k}"]`);
    if (!pill) {
      const titleEl = Array.from(row.children).find(c => c !== input && !c.contains(input) && c.textContent.trim().length > 0);
      if (!titleEl) return;
      titleEl.classList.add('inline-flex', 'items-center', 'gap-1.5', 'flex-wrap');
      pill = document.createElement('span');
      pill.dataset.notifCd = k;
      pill.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      titleEl.appendChild(pill);
    }
    const on = Boolean(prefs.types[k]);
    pill.textContent = cds[k];
    pill.className = 'text-[11px] font-mono font-medium text-zinc-400 dark:text-zinc-500 whitespace-nowrap';
    pill.style.opacity = on ? '1' : '0';
    pill.style.transform = on ? 'scale(1)' : 'scale(0.88)';
    pill.style.pointerEvents = on ? '' : 'none';
    if (!on) setTimeout(() => { if (!getNotifPrefs().types[k]) pill.classList.add('hidden'); }, 180);
    else pill.classList.remove('hidden');
  });
}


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
function tokenKey(tok) { return String(tok).replace(/\./g, '_dot_').replace(/[^A-Za-z0-9_-]/g, '_'); }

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
    const pinned = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
    if (base) {
      const res = await fetch(`${base}/pushTokens/${tokenKey(tok)}.json`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tok, pinnedTag: pinned?.tag || '', pinnedName: pinned?.name || '', types: prefs.types, updatedAt: Date.now() })
      });
      if (!res.ok) throw new Error('RTDB ' + res.status);
    }
    localStorage.setItem(FCM_TOKEN_KEY, tok);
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
  syncNotifCountdowns();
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
  const prefs = getNotifPrefs(); prefs.types[key] = Boolean(checked); saveNotifPrefs(prefs); syncNotifCountdowns(); syncPushSubscription(false);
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
  clearInterval(drawerCdTimer); drawerCdTimer = setInterval(syncNotifCountdowns, 30000);
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
}

function closeSideDrawer() {
  const d = document.getElementById('sideDrawer'); if (!d || d.classList.contains('hidden')) return;
  d.classList.remove('is-open'); document.documentElement.classList.remove('drawer-open'); document.body.classList.remove('drawer-open');
  clearInterval(drawerCdTimer); drawerCdTimer = null;
  clearTimeout(drawerCloseTimer); drawerCloseTimer = setTimeout(() => d.classList.add('hidden'), 260);
}

try { const m = getFcm(); if (m) m.onMessage((p) => { const d = p.data || p.notification || {}; if (typeof showToast === 'function') showToast(d.title ? `${d.title}: ${d.body || ''}` : (d.body || 'New update!')); }); } catch (e) {}
syncDrawerControls();
if (getNotifPrefs().enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') syncPushSubscription(false);
