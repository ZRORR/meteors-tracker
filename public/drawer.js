const NOTIF_PREFS_KEY = 'meteors_notif_prefs_v3';
const FCM_TOKEN_KEY = 'meteors_fcm_token_v1';
const VAPID_KEY = 'BOxLJilsnDnwX3StVfbSjvf_HAFTjaquJ2hgOaBuTZ3yOCNDyGAqbx6CUf11EYZR5hhQOH5SaENK3EnUsQ_Dwcw';
const NOTIF_KEYS = ['pinnedFirst','pinnedRise','pinnedDrop','warSoon','warStarted','warAttacked','raidSoon','raidStarted','cgSoon','cgStarted','rankedStarted','finalDay','builderReady'];
const COC_VILLAGE_KEY = 'meteors_coc_village_v1';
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
function fmtCdAt(ms, p = 1) {
  const mTotal = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(mTotal / 1440), hrs = Math.floor((mTotal % 1440) / 60), mins = mTotal % 60;
  if (days > 0) return `${Math.round(days * p)}d ${Math.round(hrs * p)}h`;
  if (hrs > 0) return `${Math.round(hrs * p)}h ${Math.round(mins * p)}m`;
  return `${Math.round(mins * p)}m`;
}
function getVillageSummaryStatus(vData, nowMs = Date.now()) {
  if (!vData) return null;
  const active = (vData.timers || []).filter(t => t.endMs > nowMs);
  const byCat = c => active.filter(t => t.cat === c).sort((a, b) => a.endMs - b.endMs);
  const blds = byCat('Builder'), labs = byCat('Lab'), pets = byCat('Pet House');
  const bFree = Math.max(0, (vData.totalBuilders || 5) - blds.length);
  const bTxt = bFree > 0 ? `${bFree} Free` : (blds[0] ? fmtRem(blds[0].endMs - nowMs) : 'Busy');
  const lTxt = !vData.hasLab ? '' : (labs.length === 0 ? 'Free' : fmtRem(labs[0].endMs - nowMs));
  const pTxt = !vData.hasPetHouse ? '' : (pets.length === 0 ? 'Free' : fmtRem(pets[0].endMs - nowMs));
  const anyFree = bFree > 0 || (vData.hasLab && labs.length === 0) || (vData.hasPetHouse && pets.length === 0);
  const parts = [`Bld ${bTxt}`, lTxt ? `Lab ${lTxt}` : '', pTxt ? `Pet ${pTxt}` : ''].filter(Boolean);
  return { active, bFree, blds, labs, pets, bTxt, lTxt, pTxt, anyFree, shortText: parts.join(' • ') };
}
function getNotifCountdowns() {
  const phMs = Date.now() + 8 * 3600000, ph = new Date(phMs);
  const y = ph.getUTCFullYear(), m = ph.getUTCMonth(), day = ph.getUTCDate(), wd = ph.getUTCDay();
  const baseFriDay = day - ((wd + 2) % 7);
  const lastFriSoon = Date.UTC(y, m, baseFriDay, 12, 0, 0);
  const nextFriSoon = phMs < lastFriSoon ? lastFriSoon : lastFriSoon + 7 * 86400000;
  const lastFri = Date.UTC(y, m, baseFriDay, 15, 0, 0), raidEnd = lastFri + 72 * 3600000;
  const raidLive = phMs >= lastFri && phMs < raidEnd;
  const nextFri = phMs < lastFri ? lastFri : lastFri + 7 * 86400000;
  const cgSoonAt = Date.UTC(y, m, 22, 8, 0, 0);
  const nextCgSoon = phMs < cgSoonAt ? cgSoonAt : Date.UTC(y, m + 1, 22, 8, 0, 0);
  const cgStart = Date.UTC(y, m, 22, 16, 0, 0), cgEnd = Date.UTC(y, m, 28, 16, 0, 0);
  const cgLive = phMs >= cgStart && phMs < cgEnd;
  const nextCg = phMs < cgStart ? cgStart : Date.UTC(y, m + 1, 22, 16, 0, 0);
  const monBaseDay = day - ((wd + 6) % 7), thisMon13 = Date.UTC(y, m, monBaseDay, 13, 0, 0), thisTue01 = thisMon13 + 12 * 3600000, prevTue01 = thisMon13 - 6 * 86400000 + 12 * 3600000, nextMon13 = thisMon13 + 7 * 86400000;
  const rankedLive = (phMs < thisMon13 && phMs >= prevTue01) || (phMs >= thisTue01 && phMs < nextMon13);
  const rankedTarget = phMs < thisMon13 ? thisMon13 : (phMs < thisTue01 ? thisTue01 : nextMon13);
  const finalAt = Date.UTC(y, m + 1, 0, 8, 0, 0), monthEnd = Date.UTC(y, m + 1, 1, 0, 0, 0);
  const isFinal = phMs >= finalAt && phMs < monthEnd;
  const o = 8 * 3600000, wb = window.clanInfoCache?.warBoard || {}, nowMs = Date.now();
  const wStart = wb.startTime ? Date.parse(wb.startTime) : 0, wEnd = wb.endTime ? Date.parse(wb.endTime) : 0;
  const wPrep = wb.state === 'preparation' && wStart > nowMs, wLive = wb.state === 'inWar' && wEnd > nowMs;
  return {
    warSoon: wPrep ? { ms: wStart - nowMs, live: false, at: wStart, label: 'Battle Day starts' } : null,
    warStarted: wLive ? { ms: wEnd - nowMs, live: true, at: wEnd, label: 'War ends' } : null,
    raidSoon: { ms: nextFriSoon - phMs, live: false, at: nextFriSoon - o, label: 'Raid starts' },
    raidStarted: { ms: (raidLive ? raidEnd : nextFri) - phMs, live: raidLive, at: (raidLive ? raidEnd : nextFri) - o, label: raidLive ? 'Raid ends' : 'Next Raid starts' },
    cgSoon: { ms: nextCgSoon - phMs, live: false, at: nextCgSoon - o, label: 'Clan Games starts' },
    cgStarted: { ms: (cgLive ? cgEnd : nextCg) - phMs, live: cgLive, at: (cgLive ? cgEnd : nextCg) - o, label: cgLive ? 'Clan Games ends' : 'Next Clan Games starts' },
    rankedStarted: { ms: rankedTarget - phMs, live: rankedLive, at: rankedTarget - o, label: rankedLive ? 'Ranked week ends' : 'Ranked week starts' },
    finalDay: { ms: (isFinal ? monthEnd : finalAt) - phMs, live: isFinal, at: (isFinal ? monthEnd : finalAt) - o, label: isFinal ? 'Season ends' : 'Final day starts' },
    builderReady: (() => { const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null; const vd = cur?.tag ? getVillageStore()[cur.tag.toUpperCase()] : null; const st = getVillageSummaryStatus(vd, nowMs); if (!st) return null; const pool = st.active.filter(t => t.cat === 'Builder' || t.cat === 'Lab' || t.cat === 'Pet House'); const lowest = [...(pool.length ? pool : st.active)].sort((a, b) => a.endMs - b.endMs)[0] || null; const tagMap = { 'Builder': 'Bld ', 'Lab': 'Lab ', 'Pet House': 'Pet ', 'Builder Base': 'BB ', 'Star Lab': 'Star Lab ', 'Helper': 'Helper ' }; const prefix = lowest ? (tagMap[lowest.cat] || '') : ''; const ms = lowest ? Math.max(0, lowest.endMs - nowMs) : 0; const nx = lowest ? lowest.endMs : (nowMs + 60000); return { ms, prefix, live: st.anyFree, text: lowest ? (prefix + fmtCdAt(ms, 1)) : 'Free', at: nx, label: lowest ? `Next (${lowest.label})` : 'All builders & upgrades free' }; })()
  };
}
function animCdEl(el, ms, show, prefix = '', staticText = '') {
  if (el._raf) { cancelAnimationFrame(el._raf); el._raf = null; }
  const startP = el._curP ?? (show ? 0 : 1), endP = show ? 1 : 0;
  if (show) el.classList.remove('hidden');
  const dur = show ? 420 : 280, t0 = performance.now();
  const step = (now) => {
    const raw = Math.min(1, (now - t0) / dur);
    const e = show ? (1 - Math.pow(1 - raw, 3.5)) : (raw * raw);
    const p = startP + (endP - startP) * e;
    el._curP = p;
    el.textContent = staticText && ms <= 0 ? staticText : (prefix + fmtCdAt(ms, p));
    el.style.opacity = show ? Math.min(1, raw * 1.6).toFixed(3) : Math.max(0, 1 - raw * 1.1).toFixed(3);
    el.style.transform = `translateY(${(6 * (1 - p)).toFixed(2)}px)`;
    if (raw < 1) { el._raf = requestAnimationFrame(step); }
    else {
      el._raf = null; el._curP = endP;
      if (!show) { el.classList.add('hidden'); el.style.transform = ''; }
      else { el.textContent = staticText || (prefix + fmtCdAt(ms, 1)); el.style.opacity = '1'; el.style.transform = ''; }
    }
  };
  el._raf = requestAnimationFrame(step);
}
function syncNotifCountdowns(animate = false) {
  const prefs = getNotifPrefs(), perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  const masterOn = prefs.enabled && perm === 'granted', cds = getNotifCountdowns();
  Object.keys(cds).forEach(k => {
    const input = document.querySelector(`[data-notif-key="${k}"]`);
    if (!input) return;
    const row = input.closest('label') || input.parentElement?.parentElement;
    if (!row) return;
    let el = row.querySelector(`[data-notif-cd="${k}"]`);
    if (!el) {
      const titleEl = Array.from(row.children).find(c => c !== input && !c.contains(input) && c.textContent.trim().length > 0);
      if (!titleEl) return;
      titleEl.classList.add('inline-flex', 'items-center', 'gap-x-1.5', 'gap-y-0.5', 'flex-wrap', 'min-w-0', 'flex-1');
      el = document.createElement('span');
      el.dataset.notifCd = k;
      el.title = 'Tap for exact local time';
      el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); const inf = el._notifInfo; if (inf && typeof showToast === 'function') showToast(`${inf.label}: ${new Date(inf.at).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}`); };
      titleEl.appendChild(el);
    }
    const info = cds[k], want = Boolean(info) && masterOn && Boolean(prefs.types[k]);
    if (!info) { el.classList.add('hidden'); el._shown = false; return; }
    if (info.text) el.textContent = info.text;
    el._notifInfo = info;
    el.className = `text-[11px] font-mono font-medium whitespace-nowrap cursor-pointer hover:underline ${info.live ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'}`;
    if (el._shown === undefined) {
      el._shown = want; el._curP = want ? 1 : 0;
      el.textContent = info.text || fmtCdAt(info.ms, 1);
      el.classList.toggle('hidden', !want);
      el.style.opacity = want ? '1' : '0';
      return;
    }
    if (want !== el._shown) {
      el._shown = want;
      if (animate) animCdEl(el, info.ms, want, info.prefix || '', info.text || '');
      else {
        if (el._raf) { cancelAnimationFrame(el._raf); el._raf = null; }
        el._curP = want ? 1 : 0; el.textContent = info.text || fmtCdAt(info.ms, 1);
        el.classList.toggle('hidden', !want); el.style.opacity = want ? '1' : '0'; el.style.transform = '';
      }
    } else if (want && !el._raf) {
      el.textContent = info.text || fmtCdAt(info.ms, 1);
    }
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
        body: JSON.stringify({ token: tok, pinnedTag: pinned?.tag || '', pinnedName: pinned?.name || '', linkedTags: (typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList().map(a => String(a.tag || '').toUpperCase()).filter(Boolean) : []), types: prefs.types, builderTimers: (prefs.types.builderReady ? getActiveBuilderTimers() : []), updatedAt: Date.now() })
      });
      if (!res.ok) throw new Error('RTDB ' + res.status);
    }
    localStorage.setItem(FCM_TOKEN_KEY, tok);
    if (showFeedback && typeof showToast === 'function') showToast('Push alerts active!');
  } catch (err) {
    if (showFeedback && typeof showToast === 'function') showToast('Could not enable alerts on this browser');
  }
  syncDrawerAccount();
  syncNotifControls();
  if (typeof syncUnreadIndicators === 'function') syncUnreadIndicators();
}

function syncNotifControls(animateCd = false) {
  const prefs = getNotifPrefs(), master = document.getElementById('notifMasterToggle'), subGroup = document.getElementById('notifSubGroup'), badge = document.getElementById('notifStatusBadge');
  const perm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  if (prefs.enabled && perm !== 'granted') {
    prefs.enabled = false; saveNotifPrefs(prefs);
    const savedTok = localStorage.getItem(FCM_TOKEN_KEY) || '';
    const base = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '');
    if (savedTok && base) { fetch(`${base}/pushTokens/${tokenKey(savedTok)}.json`, { method: 'DELETE' }).catch(() => {}); }
    localStorage.removeItem(FCM_TOKEN_KEY);
  }
  const on = prefs.enabled && perm === 'granted', hasTok = Boolean(localStorage.getItem(FCM_TOKEN_KEY));
  if (master) master.checked = on;
  document.querySelectorAll('[data-notif-key]').forEach(el => { el.checked = Boolean(prefs.types[el.dataset.notifKey]); });
  if (subGroup) { subGroup.classList.toggle('opacity-45', !on); subGroup.classList.toggle('pointer-events-none', !on); }
  const _pin = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
  const _sub = master?.closest('label')?.querySelector('.text-muted');
  if (_sub) _sub.textContent = _pin?.name ? `Watching: ${_pin.name}` : 'Pin an account for rank alerts';
  ['pinnedFirst','pinnedRise','pinnedDrop'].forEach(k => { const lb = document.querySelector(`[data-notif-key="${k}"]`)?.closest('label'); if (lb) { lb.classList.remove('opacity-50'); lb.classList.toggle('opacity-35', !_pin); lb.classList.toggle('pointer-events-none', !_pin); lb.classList.toggle('cursor-not-allowed', !_pin); } });
  syncNotifCountdowns(animateCd);
  if (badge) {
    const [lbl, cls, dot] = perm === 'denied'
      ? ['Blocked', 'bg-rose-500/10 text-rose-600 dark:text-rose-400', 'bg-rose-500']
      : (on && hasTok ? ['Active', 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', 'bg-emerald-500']
      : (on ? ['Ready', 'bg-amber-500/10 text-amber-700 dark:text-amber-300', 'bg-amber-500']
      : ['Off', 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300', 'bg-zinc-400']));
    badge.className = `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${cls}`;
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${dot}"></span><span>${lbl}</span>`;
  }
}

async function onNotifMasterToggle(checked) {
  const prefs = getNotifPrefs();
  if (checked) {
    if (typeof Notification === 'undefined') {
      prefs.enabled = false; saveNotifPrefs(prefs); syncNotifControls(true);
      if (typeof showToast === 'function') showToast('Notifications not supported on this browser'); return;
    }
    if (Notification.permission !== 'granted') {
      try { await Notification.requestPermission(); } catch (e) {}
    }
    if (Notification.permission !== 'granted') {
      prefs.enabled = false; saveNotifPrefs(prefs); syncNotifControls(true);
      if (typeof showToast === 'function') showToast(Notification.permission === 'denied' ? 'Enable Notifications in browser site settings' : 'Permission required'); return;
    }
  }
  prefs.enabled = Boolean(checked); saveNotifPrefs(prefs); syncNotifControls(true);
  await syncPushSubscription(prefs.enabled);
  if (!prefs.enabled && typeof showToast === 'function') showToast('Push alerts turned off');
}

function onNotifSubChange(key, checked) {
  if ((key === 'pinnedFirst' || key === 'pinnedRise' || key === 'pinnedDrop') && !(typeof getPinnedPlayer === 'function' && getPinnedPlayer())) { syncNotifControls(false); return; }
  const prefs = getNotifPrefs(); prefs.types[key] = Boolean(checked); saveNotifPrefs(prefs); syncNotifCountdowns(true); syncPushSubscription(false);
}

function _cocRosterPool() {
  if (typeof isCocAccountLocked === 'function' && !isCocAccountLocked()) return [];
  const map = new Map();
  (window.clanInfoCache?.memberList || []).forEach(m => map.set(m.tag.toUpperCase(), { tag: m.tag, name: m.name, th: m.th }));
  (typeof currentRows !== 'undefined' ? currentRows : []).forEach(r => {
    const k = r.tag.toUpperCase(), prev = map.get(k) || {};
    map.set(k, { ...prev, tag: r.tag, name: r.name });
  });
  return Array.from(map.values());
}
function syncDrawerAccount() {
  const pin = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
  const outEl = document.getElementById('drawerAcctSignedOut'), inEl = document.getElementById('drawerAcctSignedIn');
  if (!outEl || !inEl) return;
  outEl.classList.toggle('hidden', Boolean(pin)); inEl.classList.toggle('hidden', !pin);
  if (pin) {
    document.getElementById('drawerAcctVerifiedIcon')?.classList.toggle('hidden', !isCocAccountLocked() || (typeof getVerifiedCocAccount==='function' && getVerifiedCocAccount()?.verified === false));
    const m = (window.clanInfoCache?.memberList || []).find(x => x.tag.toUpperCase() === (pin.tag || '').toUpperCase());
    const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
    const pt = String(pin.tag || '').toUpperCase();
    const xp = m?.xp || m?.expLevel || v?.xp || v?.expLevel || 0;
    const th = window.cocPlayerDetailsCache?.[pt]?.data?.townHallLevel || m?.th || v?.th || 0;
    document.getElementById('drawerAcctName').textContent = pin.name || pin.tag;
    document.getElementById('drawerAcctTag').textContent = pin.tag || '#—';
    const b = document.getElementById('drawerAcctBadge');
    if (b) {
      if (th > 0) {
        b.className = 'w-10 h-10 flex items-center justify-center shrink-0';
        b.innerHTML = `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${th}.webp" alt="TH${th}" class="w-10 h-10 object-contain" />`;
        b.title = `Town Hall ${th}`;
      } else {
        b.className = 'w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-ink dark:text-zinc-100 text-xs font-extrabold flex items-center justify-center gap-0.5 shrink-0';
        b.innerHTML = xp > 0 ? `<img src="https://assets.clashk.ing/bot/icons/xp.png" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='https://assets.clashk.ing/icons/Icon_HV_XP.png';}" alt="XP" class="w-4 h-4 object-contain shrink-0" /><span>${xp}</span>` : 'CoC';
        b.title = xp > 0 ? `XP Level ${xp}` : '';
      }
    }
    const cp = document.getElementById('drawerAcctCountPill'), acs = typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : [];
    if (cp) { cp.textContent = `+${acs.length - 1}`; cp.classList.toggle('hidden', acs.length <= 1); }
    const rw = document.getElementById('drawerAcctRoleWrap');
    if (rw) {
      const list = window.clanInfoCache?.memberList || [];
      if (!list.length) { rw.classList.add('hidden'); rw.innerHTML = ''; }
      else {
        rw.classList.remove('hidden');
        const rMap = { leader: ['Leader', 'bg-amber-500/15 text-amber-800 dark:text-amber-300'], coLeader: ['Co-Leader', 'bg-blue-500/10 text-blue-700 dark:bg-sky-500/15 dark:text-sky-300'], admin: ['Elder', 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'], member: ['Member', 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'] };
        const ri = m?.role ? rMap[m.role] : null;
        rw.innerHTML = m ? `<span class="text-[11px] text-zinc-400">In Clan${ri ? ` • ${ri[0]}` : ''}</span>` : `<span class="text-[11px] text-zinc-400">Not in Clan</span>`;
      }
    }
  }
}
function toggleDrawerSignupForm(force) {
  const f = document.getElementById('drawerAcctForm'), b = document.getElementById('drawerAcctToggleBtn');
  if (!f) return;
  const show = typeof force === 'boolean' ? force : f.classList.contains('hidden');
  f.classList.toggle('hidden', !show);
  if (b) b.textContent = show ? 'Cancel' : 'Sign Up';
  if (show) setTimeout(() => document.getElementById('drawerCocInput')?.focus(), 50);
}
function onDrawerCocInput(val) {
  const box = document.getElementById('drawerCocSuggestions'), q = String(val || '').trim().toLowerCase();
  if (!box || !q) { if (box) { box.classList.add('hidden'); box.innerHTML = ''; } return; }
  const matches = _cocRosterPool().filter(p => p.name.toLowerCase().includes(q) || p.tag.toLowerCase().includes(q)).slice(0, 4);
  if (!matches.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.classList.remove('hidden');
  box.innerHTML = matches.map(p => `<button type="button" onclick="linkCocAccount('${escapeHtml(p.tag)}', '${escapeHtml(p.name)}')" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-between text-left text-[11px]"><span class="font-semibold text-ink dark:text-zinc-100 truncate">${escapeHtml(p.name)}${p.th ? ` <span class="text-zinc-400">TH${p.th}</span>` : ''}</span><span class="font-mono text-zinc-400 ml-2 shrink-0">${escapeHtml(p.tag)}</span></button>`).join('');
}
function linkCocAccount(tag, name) {
  const inp = document.getElementById('drawerCocInput');
  if (inp) inp.value = tag;
  document.getElementById('drawerCocSuggestions')?.classList.add('hidden');
  document.getElementById('drawerCocApiToken')?.focus();
}
async function submitDrawerCocSignup(e) {
  e.preventDefault();
  const errEl = document.getElementById('drawerCocError'), btn = document.getElementById('drawerCocSubmitBtn');
  const raw = document.getElementById('drawerCocInput')?.value.trim() || '';
  const apiTok = document.getElementById('drawerCocApiToken')?.value.trim() || '';
  const showErr = (msg) => { if (errEl) { errEl.textContent = msg; errEl.classList.remove('hidden'); } };
  if (errEl) errEl.classList.add('hidden');
  const exact = _cocRosterPool().find(p => p.name.toLowerCase() === raw.toLowerCase());
  const norm = '#' + String(exact ? exact.tag : raw).replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4 || !apiTok) { showErr('Enter your Player Tag and in-game API Token.'); return; }
  if (!COC_VERIFY_URL) { showErr('Missing COC_VERIFY_URL in utils.js'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
  try {
    const res = await fetch(COC_VERIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tag: norm, token: apiTok }) });
    const data = await res.json();
    if (!res.ok || !data.ok) { showErr(data.error || 'Invalid Player Tag or API Token'); return; }
    const found = _cocRosterPool().find(p => p.tag.toUpperCase() === data.tag.toUpperCase());
    const acc = { tag: found ? found.tag : data.tag, name: found ? found.name : data.name, xp: data.expLevel || data.xp || found?.xp || 0 };
    localStorage.setItem(VERIFIED_COC_KEY, JSON.stringify({ ...acc, verifiedAt: Date.now() }));
    if (window.verifiedTagsSet) window.verifiedTagsSet.add(acc.tag.toUpperCase());
    const _b = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '');
    if (_b) fetch(`${_b}/verifiedAccounts/${tokenKey(acc.tag.toUpperCase())}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tag: acc.tag.toUpperCase(), name: acc.name, verifiedAt: Date.now() }) }).catch(() => {});
    localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(acc));
    toggleDrawerSignupForm(false);
    document.getElementById('drawerCocInput').value = '';
    document.getElementById('drawerCocApiToken').value = '';
    if (typeof updatePinnedPlayerCard === 'function') updatePinnedPlayerCard(true);
    if (typeof refreshPinnedUiOnly === 'function') refreshPinnedUiOnly();
    syncDrawerControls(); syncPushSubscription(false);
    if (typeof showToast === 'function') showToast(`Verified & linked ${acc.name}`);
  } catch (err) {
    showErr('Could not reach verification server');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Verify & Link Account'; }
  }
}
function signOutCocAccount() {
  const _pv = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  if (_pv?.tag) { if (window.verifiedTagsSet) window.verifiedTagsSet.delete(_pv.tag.toUpperCase()); const _b = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, ''); if (_b) fetch(`${_b}/verifiedAccounts/${tokenKey(_pv.tag.toUpperCase())}.json`, { method: 'DELETE' }).catch(() => {}); }
  try { localStorage.removeItem(VERIFIED_COC_KEY); localStorage.removeItem(PIN_STORAGE_KEY); } catch (e) {}
  if (typeof setPinnedExpanded === 'function') setPinnedExpanded(false);
  if (typeof animateHidePinnedCard === 'function') animateHidePinnedCard();
  if (typeof updateModalPinButton === 'function') updateModalPinButton();
  if (typeof refreshPinnedUiOnly === 'function') refreshPinnedUiOnly();
  syncDrawerControls(); syncPushSubscription(false);
  if (typeof showToast === 'function') showToast('Signed out');
}
function syncDrawerControls() {
  syncDrawerAccount();
  const t = document.getElementById('drawerThemeToggle'), s = document.getElementById('drawerSplitToggle'), g = document.getElementById('drawerGridToggle');
  const gr = document.getElementById('drawerGridRow'), ls = document.getElementById('drawerLayoutSection');
  const sb = document.getElementById('drawerStandingsBtn'), rb = document.getElementById('drawerResetFiltersBtn');
  const isHome = typeof currentMainView !== 'undefined' && currentMainView === 'home';
  const isBoard = typeof currentMainView !== 'undefined' && currentMainView === 'clanboard';
  const isCalc = typeof currentMainView !== 'undefined' && currentMainView === 'calc';
  const isTrk = typeof currentMainView !== 'undefined' && currentMainView === 'tracker';
  const isOv = isHome || isBoard || isCalc || currentTab === 'Overview', splitOn = typeof isSplitViewEnabled === 'function' && isSplitViewEnabled();
  const nh = document.getElementById('drawerNavHome'), nb = document.getElementById('drawerNavClanboard'), nt = document.getElementById('drawerNavTracker'), nc = document.getElementById('drawerBreakCalcBtn');
  const ns = document.getElementById('drawerNavSettings');
  const setNav = (el, on) => {
    if (!el) return;
    el.classList.remove('bg-blue-50/80', 'dark:bg-zinc-700/60', 'dark:opacity-75', 'opacity-50', 'text-zinc-500', 'dark:text-zinc-500', 'dark:text-zinc-100');
    el.classList.toggle('text-blue-600', on); el.classList.toggle('dark:text-white', on);
    el.classList.toggle('text-ink', !on); el.classList.toggle('dark:text-zinc-400', !on);
  };
  const isAuthed = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  const isMeteors = typeof isSelectedClanMeteors === 'function' ? isSelectedClanMeteors() : !(typeof window.viewedClanTag === 'string' && window.viewedClanTag.toUpperCase() !== '#88Q2PUGL');
  ['drawerSyncCard','drawerSearchWrap','drawerMenuSection'].forEach(id => document.getElementById(id)?.classList.remove('hidden'));
  document.getElementById('drawerClansSection')?.classList.toggle('hidden', !isAuthed);
  document.getElementById('drawerArchiveBtn')?.classList.toggle('hidden', !((isAuthed && isMeteors) || isTrk));
  document.getElementById('drawerSheetLink')?.classList.toggle('hidden', !isAuthed || !isMeteors);
  document.querySelector('#drawerSyncCard button')?.classList.toggle('hidden', !isAuthed);
  if (nt) nt.classList.toggle('hidden', !isAuthed || !isMeteors);
  const cbWrap = document.getElementById('drawerClanboardWrap');
  if (cbWrap) cbWrap.classList.toggle('hidden', !isAuthed);
  if (typeof syncDrawerClanboardMenu === 'function') syncDrawerClanboardMenu(isBoard, isMeteors);
  setNav(nh, isHome); setNav(nb, isBoard); setNav(nt, isTrk); setNav(nc, isCalc); setNav(ns, false);
  if (typeof renderDrawerClans === 'function') renderDrawerClans();
  const _ht = nh?.querySelector('span > span');
  if (_ht) { const _vc = typeof window.viewedClanTag === 'string' && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanName; _ht.textContent = _vc ? `Home / ${window.viewedClanName}` : 'Home'; _ht.classList.add('truncate'); nh.querySelector('span')?.classList.add('min-w-0'); }
  document.getElementById('drawerNavHomeDot')?.classList.toggle('hidden', !isHome);
  document.getElementById('drawerNavClanboardDot')?.classList.toggle('hidden', !isBoard);
  document.getElementById('drawerNavTrackerDot')?.classList.toggle('hidden', !isTrk);
  document.getElementById('drawerNavCalcDot')?.classList.toggle('hidden', !isCalc);
  if (t) t.checked = isDarkMode(); if (s) s.checked = splitOn;
  if (g) { g.checked = typeof getBoardMode === 'function' && getBoardMode() === 'grid'; g.disabled = !splitOn; }
  if (gr) gr.classList.toggle('opacity-45', !splitOn);
  if (ls) ls.className = isOv ? 'hidden' : 'hidden lg:block space-y-2';
  const hideT = !isAuthed || !isMeteors || isOv;
  if (sb) { sb.classList.toggle('hidden', hideT); sb.hidden = hideT; } if (rb) { rb.classList.toggle('hidden', hideT); rb.hidden = hideT; }
  syncNotifControls();
}

let _notifReturnPage = 'account', _notifViewTag = '', isManageAccounts = false, pendingRemoveTag = '';
function onDrawerSubBack() {
  if (!document.getElementById('drawerNotifPane')?.classList.contains('hidden')) {
    setDrawerPage(_notifReturnPage === 'settings' ? 'settings' : 'account');
  } else {
    setDrawerPage('main');
  }
}
function openRecentNotifsPane(fromPage = 'account', tag = '') {
  _notifReturnPage = fromPage === 'settings' ? 'settings' : 'account';
  _notifViewTag = tag ? String(tag).toUpperCase() : (typeof getActiveWatchTag === 'function' ? getActiveWatchTag() : '');
  setDrawerPage('notifs');
}
function setDrawerPage(page) {
  if (page === 'settings' && typeof markViewSeen === 'function') markViewSeen('settings');
  if (page === 'main') { isManageAccounts = false; pendingRemoveTag = ''; }
  const isSub = page === 'settings' || page === 'account' || page === 'notifs' ;
  document.getElementById('sideDrawer')?.classList.toggle('is-account-full', isSub && page !== 'settings');
  const tr = document.getElementById('drawerTrack');
  if (page === 'account' && typeof renderDrawerAccountPane === 'function') renderDrawerAccountPane();
  if (page === 'notifs' && typeof renderDrawerNotifPane === 'function') renderDrawerNotifPane();
    if (tr) {
    tr.style.transform = isSub ? 'translateX(-50%)' : 'translateX(0%)';
    const col = isSub ? tr.children[1] : tr.children[0];
    if (col) col.scrollTop = 0;
  }
  document.getElementById('drawerMainHeader')?.classList.toggle('hidden', isSub);
  document.getElementById('drawerSubHeader')?.classList.toggle('hidden', !isSub);
  document.getElementById('drawerSettingsPane')?.classList.toggle('hidden', page !== 'settings');
  document.getElementById('drawerAccountPane')?.classList.toggle('hidden', page !== 'account');
  document.getElementById('drawerNotifPane')?.classList.toggle('hidden', page !== 'notifs');
    const st = document.getElementById('drawerSubTitle');
  if (st) st.textContent = page === 'account' ? 'Accounts' : (page === 'notifs' ? 'Inbox' : 'Settings');
}

function isDesktopSidebarMode() {
  return window.innerWidth >= 1024 && document.documentElement.classList.contains('has-desktop-sidebar');
}
function initDesktopSidebar() {
  if (!isDesktopSidebarMode()) return;
  const d = document.getElementById('sideDrawer');
  if (!d) return;
  d.classList.remove('hidden');
  d.classList.add('is-open');
  document.documentElement.classList.remove('drawer-open');
  document.body.classList.remove('drawer-open');
  if (typeof injectDrawerBrand === 'function') injectDrawerBrand();
  if (typeof renderDiscordSyncSlot === 'function') renderDiscordSyncSlot();
  if (typeof renderDrawerSearchMode === 'function') renderDrawerSearchMode();
  if (typeof syncDrawerStatusIcon === 'function') syncDrawerStatusIcon(false);
}
function openSideDrawer() {
  setDrawerPage('main');
  const d = document.getElementById('sideDrawer'); if (!d) return;
  clearTimeout(drawerCloseTimer);
  clearTimeout(window._unreadCollapseTimer);
  document.querySelectorAll('.unread-pill').forEach(el => el.classList.remove('is-collapsed'));
  try { syncDrawerControls(); } catch (e) {}
  try { if (typeof syncDrawerStatusIcon === 'function') syncDrawerStatusIcon(true); } catch (e) {}
  if (typeof loadNotifHistory === 'function') loadNotifHistory().then(() => { if (typeof syncUnreadIndicators === 'function') syncUnreadIndicators(); if (!document.getElementById('drawerAccountPane')?.classList.contains('hidden')) renderDrawerAccountPane(false); });
  d.classList.remove('hidden');
  if (!isDesktopSidebarMode()) {
    document.documentElement.classList.add('drawer-open'); document.body.classList.add('drawer-open');
  }
  clearInterval(drawerCdTimer); drawerCdTimer = setInterval(syncNotifCountdowns, 30000);
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
  window._unreadCollapseTimer = setTimeout(() => { document.querySelectorAll('.unread-pill:not(.hidden)').forEach(el => el.classList.add('is-collapsed')); }, 950);
}
function closeSideDrawer() {
  if (isDesktopSidebarMode()) {
    setDrawerPage('main');
    if (typeof exitDrawerSearchMode === 'function' && _drawerSearchActive) exitDrawerSearchMode();
    return;
  }
  const d = document.getElementById('sideDrawer'); if (!d || d.classList.contains('hidden')) return;
  clearTimeout(window._unreadCollapseTimer);
  d.classList.remove('is-open', 'is-account-full'); document.documentElement.classList.remove('drawer-open'); document.body.classList.remove('drawer-open');
  clearInterval(drawerCdTimer); drawerCdTimer = null;
  clearTimeout(drawerCloseTimer); drawerCloseTimer = setTimeout(() => d.classList.add('hidden'), 260);
}

let _notifRefreshTimer = 0;
function scheduleNotifHistoryRefresh() {
  clearTimeout(_notifRefreshTimer);
  _notifRefreshTimer = setTimeout(() => {
    if (typeof loadNotifHistory === 'function') loadNotifHistory(true);
  }, 800);
}
try { const m = getFcm(); if (m) m.onMessage((p) => { const d = p.data || p.notification || {}; if (typeof showToast === 'function') showToast(d.title ? `${d.title}: ${d.body || ''}` : (d.body || 'New update!')); scheduleNotifHistoryRefresh(); }); } catch (e) {}
window.addEventListener('DOMContentLoaded', () => {
  syncDrawerControls();
  if (getNotifPrefs().enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    setTimeout(() => syncPushSubscription(false), 1200);
  }
});

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNotifControls(false); });
if (navigator.permissions && navigator.permissions.query) {
  navigator.permissions.query({ name: 'notifications' }).then(st => { st.onchange = () => syncNotifControls(true); }).catch(() => {});
}

const _cv = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
if (_cv?.tag) { const _b = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, ''); if (_b) fetch(`${_b}/verifiedAccounts/${tokenKey(_cv.tag.toUpperCase())}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tag: _cv.tag.toUpperCase(), name: _cv.name || '', verifiedAt: _cv.verifiedAt || Date.now() }) }).catch(() => {}); }

function _resolveTagInput(inputId = 'drawerCocInput') {
  const raw = document.getElementById(inputId)?.value.trim() || '';
  const exact = _cocRosterPool().find(p => p.name.toLowerCase() === raw.toLowerCase());
  const norm = '#' + String(exact ? exact.tag : raw).replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  const found = _cocRosterPool().find(p => p.tag.toUpperCase() === norm);
  return { norm, name: found ? found.name : '' };
}
function applyVerifiedCocAccount(acc) {
  if (!acc || !acc.tag) return;
  localStorage.setItem(VERIFIED_COC_KEY, JSON.stringify({ ...acc, verifiedAt: acc.verifiedAt || Date.now() }));
  localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify({ tag: acc.tag, name: acc.name || acc.tag }));
  if (window.verifiedTagsSet) window.verifiedTagsSet.add(acc.tag.toUpperCase());
  toggleDrawerSignupForm(false);
  const inp = document.getElementById('drawerCocInput'), tok = document.getElementById('drawerCocApiToken');
  if (inp) inp.value = ''; if (tok) tok.value = '';
  if (typeof updatePinnedPlayerCard === 'function') updatePinnedPlayerCard(true);
  if (typeof refreshPinnedUiOnly === 'function') refreshPinnedUiOnly();
  syncDrawerControls(); syncPushSubscription(false);
  if (typeof showToast === 'function') showToast(`Verified & linked ${acc.name || acc.tag}`);
}
async function sendCocVerifyNotification(askPerm, inputId = 'drawerCocInput', errId = 'drawerCocError') {
  const errEl = document.getElementById(errId);
  if (errEl) errEl.classList.add('hidden');
  const { norm, name } = _resolveTagInput(inputId);
  if (norm.length < 4) {
    if (askPerm && errEl) { errEl.textContent = 'Enter your Player Tag first.'; errEl.classList.remove('hidden'); }
    document.getElementById(inputId)?.focus();
    return false;
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    if (askPerm && typeof showToast === 'function') showToast('Use the API Token box below on this browser');
    return false;
  }
  if (Notification.permission !== 'granted') {
    if (!askPerm) return false;
    try { await Notification.requestPermission(); } catch (e) {}
    if (Notification.permission !== 'granted') {
      if (typeof showToast === 'function') showToast('Allow notifications to verify from your notification bar');
      return false;
    }
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(`Verify ${name ? name + ' (' + norm + ')' : norm}`, {
      body: 'Copy your API Token in CoC → More Settings, then reply here.',
      icon: '/icon-192.png?v=2', badge: '/icon-192.png?v=2',
      tag: 'coc-verify-prompt', renotify: true, requireInteraction: true,
      data: { kind: 'coc-verify', tag: norm, name, verifyUrl: COC_VERIFY_URL, rtdbUrl: String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '') },
      actions: [{ action: 'verify-token', type: 'text', title: 'Paste API Token', placeholder: 'Paste API Token here' }]
    });
    return true;
  } catch (e) {
    if (askPerm && typeof showToast === 'function') showToast('Notification reply not supported on this browser');
    return false;
  }
}
function onOpenInGameVerifyClick() { sendCocVerifyNotification(false); }
async function startNotifCocVerify(inputId = 'drawerCocInput', errId = 'drawerCocError') {
  if (await sendCocVerifyNotification(true, inputId, errId)) { await new Promise(r => setTimeout(r, 450)); window.open('https://link.clashofclans.com/en?action=OpenMoreSettings', '_blank', 'noopener,noreferrer'); }
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'COC_VERIFIED' && e.data.account) applyVerifiedCocAccount(e.data.account);
    if (e.data?.type === 'NOTIF_RECEIVED') scheduleNotifHistoryRefresh();
    if (e.data?.type === 'OPEN_VILLAGE_PASTE') { openSideDrawer(); setDrawerPage('account'); setTimeout(() => pasteVillageFromClipboard(e.data.tag || getVerifiedCocAccount()?.tag), 120); }
  });
}
if ('caches' in window) {
  caches.open('coc-auth').then(async c => {
    const rv = await c.match('/__coc_verified');
    if (rv) {
      const acc = await rv.json().catch(() => null);
      await c.delete('/__coc_verified');
      if (acc?.tag) applyVerifiedCocAccount(acc);
    }
    const rj = await c.match('/__coc_village');
    if (rj) {
      const d = await rj.json().catch(() => null);
      await c.delete('/__coc_village');
      if (d?.tag && d?.rawJson) saveVillageExportFor(d.tag, d.rawJson);
    }
  }).catch(() => {});
}
const COC_ACCOUNTS_KEY = 'meteors_coc_accounts_v1';
function getVerifiedAccountsList() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(COC_ACCOUNTS_KEY) || '[]'); } catch (e) { list = []; }
  if (!Array.isArray(list)) list = [];
  list = list.filter(x => x && x.tag);
  const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  if (cur?.tag && !list.some(x => x.tag?.toUpperCase() === cur.tag.toUpperCase())) {
    list.unshift(cur);
    try { localStorage.setItem(COC_ACCOUNTS_KEY, JSON.stringify(list)); } catch (e) {}
  }
  return list;
}
function saveVerifiedAccountsList(list) { try { localStorage.setItem(COC_ACCOUNTS_KEY, JSON.stringify(list)); } catch (e) {} }
function applyVerifiedCocAccount(acc) {
  if (!acc || !acc.tag) return;
  const isVer = acc.verified !== false;
  const norm = { tag: acc.tag.toUpperCase(), name: acc.name || acc.tag, xp: acc.xp || 0, th: acc.th || 0, verified: isVer, verifiedAt: acc.verifiedAt || Date.now() };
  const list = getVerifiedAccountsList(), ex = list.findIndex(x => x.tag.toUpperCase() === norm.tag);
  if (ex >= 0) list[ex] = { ...list[ex], ...norm }; else list.unshift(norm);
  saveVerifiedAccountsList(list);
  localStorage.setItem(VERIFIED_COC_KEY, JSON.stringify(norm));
  localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify({ tag: norm.tag, name: norm.name }));
  if (isVer) {
    if (window.verifiedTagsSet) window.verifiedTagsSet.add(norm.tag);
    const _b = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '');
    if (_b) fetch(`${_b}/verifiedAccounts/${tokenKey(norm.tag)}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tag: norm.tag, name: norm.name, verifiedAt: norm.verifiedAt }) }).catch(() => {});
  }
  toggleDrawerSignupForm(false);
  ['drawerCocInput','drawerCocApiToken','addCocInput','addCocApiToken'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  if (typeof updatePinnedPlayerCard === 'function') updatePinnedPlayerCard(true);
  if (typeof refreshPinnedUiOnly === 'function') refreshPinnedUiOnly();
  if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && typeof renderClanboard === 'function') renderClanboard();
  if (typeof currentMainView !== 'undefined' && currentMainView === 'home' && window.clanInfoCache && typeof renderClanHomeHub === 'function') renderClanHomeHub(window.clanInfoCache, false);
  if (typeof syncAuthGateUI === 'function') syncAuthGateUI();
  else syncDrawerControls();
  syncPushSubscription(false); renderDrawerAccountPane(false, true);
  if (typeof currentMainView !== 'undefined' && currentMainView === 'calc' && typeof renderBreakCalcPage === 'function') renderBreakCalcPage(true);
  if (typeof showToast === 'function') showToast(isVer ? `Verified & linked ${norm.name}` : `Added ${norm.name} (unverified)`);
}
function setActiveCocAccount(tag) {
  const acc = getVerifiedAccountsList().find(x => x.tag.toUpperCase() === String(tag || '').toUpperCase());
  if (!acc) return;
  localStorage.setItem(VERIFIED_COC_KEY, JSON.stringify(acc));
  localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify({ tag: acc.tag, name: acc.name }));
  if (typeof updatePinnedPlayerCard === 'function') updatePinnedPlayerCard(true);
  if (typeof refreshPinnedUiOnly === 'function') refreshPinnedUiOnly();
  if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && typeof renderClanboard === 'function') renderClanboard();
  if (typeof currentMainView !== 'undefined' && currentMainView === 'home' && window.clanInfoCache && typeof renderClanHomeHub === 'function') renderClanHomeHub(window.clanInfoCache, false);
  syncDrawerControls(); syncPushSubscription(false); renderDrawerAccountPane();
  if (typeof currentMainView !== 'undefined' && currentMainView === 'calc' && typeof renderBreakCalcPage === 'function') renderBreakCalcPage(true);
  if (typeof showToast === 'function') showToast(`Switched to ${acc.name}`);
}
function signOutCocAccount(tag) {
  const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const t = String(tag || cur?.tag || '').toUpperCase();
  const next = getVerifiedAccountsList().filter(x => x.tag.toUpperCase() !== t);
  saveVerifiedAccountsList(next);
  if (t) {
    if (window.verifiedTagsSet) window.verifiedTagsSet.delete(t);
    const _b = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '');
    if (_b) fetch(`${_b}/verifiedAccounts/${tokenKey(t)}.json`, { method: 'DELETE' }).catch(() => {});
  }
  if (next.length > 0 && (!cur || cur.tag.toUpperCase() === t)) { setActiveCocAccount(next[0].tag); return; }
  if (next.length === 0) {
    try { localStorage.removeItem(VERIFIED_COC_KEY); localStorage.removeItem(PIN_STORAGE_KEY); } catch (e) {}
    if (typeof setPinnedExpanded === 'function') setPinnedExpanded(false);
    if (typeof animateHidePinnedCard === 'function') animateHidePinnedCard();
    if (typeof updateModalPinButton === 'function') updateModalPinButton();
    if (typeof refreshPinnedUiOnly === 'function') refreshPinnedUiOnly();
    if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && typeof renderClanboard === 'function') renderClanboard();
  if (typeof currentMainView !== 'undefined' && currentMainView === 'home' && window.clanInfoCache && typeof renderClanHomeHub === 'function') renderClanHomeHub(window.clanInfoCache, false);
    setDrawerPage('main');
  if (typeof syncAuthGateUI === 'function') syncAuthGateUI();
  else syncDrawerControls();
  syncPushSubscription(false);
    if (typeof showToast === 'function') showToast('Signed out');
  } else { syncDrawerControls(); renderDrawerAccountPane(); }
}
async function submitDrawerCocSignup(e) {
  e.preventDefault();
  const errEl = document.getElementById('drawerCocError'), btn = document.getElementById('drawerCocSubmitBtn');
  const raw = document.getElementById('drawerCocInput')?.value.trim() || '', apiTok = document.getElementById('drawerCocApiToken')?.value.trim() || '';
  const showErr = m => { if (errEl) { errEl.textContent = m; errEl.classList.remove('hidden'); } };
  if (errEl) errEl.classList.add('hidden');
  const exact = _cocRosterPool().find(p => p.name.toLowerCase() === raw.toLowerCase());
  const norm = '#' + String(exact ? exact.tag : raw).replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4 || !apiTok) { showErr('Enter your Player Tag and in-game API Token.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
  try {
    const res = await fetch(COC_VERIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tag: norm, token: apiTok }) });
    const data = await res.json();
    if (!res.ok || !data.ok) { showErr(data.error || 'Invalid Player Tag or API Token'); return; }
    const found = _cocRosterPool().find(p => p.tag.toUpperCase() === data.tag.toUpperCase());
    applyVerifiedCocAccount({ tag: found ? found.tag : data.tag, name: found ? found.name : data.name, xp: data.expLevel || data.xp || found?.xp || 0, th: data.townHallLevel || data.th || found?.th || 0 });
  } catch (err) { showErr('Could not reach verification server'); } finally { if (btn) { btn.disabled = false; btn.textContent = 'Verify & Link Account'; } }
}
function onAddCocInput(val) {
  const box = document.getElementById('addCocSuggestions'), q = String(val || '').trim().toLowerCase();
  if (!box || !q) { if (box) { box.classList.add('hidden'); box.innerHTML = ''; } return; }
  const matches = _cocRosterPool().filter(p => p.name.toLowerCase().includes(q) || p.tag.toLowerCase().includes(q)).slice(0, 4);
  if (!matches.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.classList.remove('hidden');
  box.innerHTML = matches.map(p => `<button type="button" onclick="document.getElementById('addCocInput').value='${escapeHtml(p.tag)}'; document.getElementById('addCocSuggestions').classList.add('hidden'); document.getElementById('addCocApiToken').focus();" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-between text-left text-[11px]"><span class="font-semibold text-ink dark:text-zinc-100 truncate">${escapeHtml(p.name)}</span><span class="font-mono text-zinc-400 ml-2 shrink-0">${escapeHtml(p.tag)}</span></button>`).join('');
}
async function addUnverifiedCocAccount(inputId = 'addCocInput', errId = 'addCocError') {
  const errEl = document.getElementById(errId), raw = document.getElementById(inputId)?.value.trim() || '';
  const showErr = m => { if (errEl) { errEl.textContent = m; errEl.classList.remove('hidden'); } };
  if (errEl) errEl.classList.add('hidden');
  const norm = '#' + raw.replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4) { showErr('Enter a valid Player #Tag.'); return; }
  if (typeof showToast === 'function') showToast(`Looking up ${norm}...`);
  const pd = typeof fetchCocPlayerDetails === 'function' ? await fetchCocPlayerDetails(norm, true) : null;
  if (!pd?.tag) { showErr(`Player ${norm} not found.`); return; }
  applyVerifiedCocAccount({ tag: pd.tag, name: pd.name || pd.tag, xp: pd.expLevel || 0, th: pd.townHallLevel || 0, verified: false });
}
async function submitAddCocAccount(e) {
  e.preventDefault();
  const errEl = document.getElementById('addCocError'), btn = document.getElementById('addCocSubmitBtn');
  const raw = document.getElementById('addCocInput')?.value.trim() || '', apiTok = document.getElementById('addCocApiToken')?.value.trim() || '';
  const showErr = m => { if (errEl) { errEl.textContent = m; errEl.classList.remove('hidden'); } };
  if (errEl) errEl.classList.add('hidden');
  const exact = _cocRosterPool().find(p => p.name.toLowerCase() === raw.toLowerCase());
  const norm = '#' + String(exact ? exact.tag : raw).replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4 || !apiTok) { showErr('Enter your Player Tag and in-game API Token.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
  try {
    const res = await fetch(COC_VERIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tag: norm, token: apiTok }) });
    const data = await res.json();
    if (!res.ok || !data.ok) { showErr(data.error || 'Invalid Player Tag or API Token'); return; }
    const found = _cocRosterPool().find(p => p.tag.toUpperCase() === data.tag.toUpperCase());
    applyVerifiedCocAccount({ tag: found ? found.tag : data.tag, name: found ? found.name : data.name, xp: data.expLevel || data.xp || found?.xp || 0, th: data.townHallLevel || data.th || found?.th || 0 });
  } catch (err) { showErr('Could not reach verification server'); } finally { if (btn) { btn.disabled = false; btn.textContent = 'Verify & Link Account'; } }
}
window.cocPlayerDetailsCache = window.cocPlayerDetailsCache || {};
const HERO_TH_CAPS = {
  'Barbarian King': {4:1,5:1,6:1,7:10,8:20,9:30,10:40,11:50,12:65,13:75,14:85,15:90,16:95,17:100,18:110,19:115},
  'Archer Queen': {8:10,9:30,10:40,11:50,12:65,13:75,14:85,15:90,16:95,17:100,18:110,19:115},
  'Minion Prince': {9:10,10:20,11:30,12:40,13:50,14:60,15:70,16:80,17:90,18:95,19:100},
  'Grand Warden': {11:20,12:40,13:50,14:60,15:65,16:70,17:75,18:85,19:90},
  'Royal Champion': {13:25,14:30,15:40,16:45,17:50,18:55,19:60},
  'Dragon Duke': {15:10,16:15,17:20,18:25,19:30}
};
const HERO_ABBR = { 'Barbarian King':'BK', 'Archer Queen':'AQ', 'Minion Prince':'MP', 'Grand Warden':'GW', 'Royal Champion':'RC', 'Dragon Duke':'DD' };
const HERO_SLUGS = { 'Barbarian King':'barbarian_king', 'Archer Queen':'archer_queen', 'Minion Prince':'minion_prince', 'Grand Warden':'grand_warden', 'Royal Champion':'royal_champion', 'Dragon Duke':'dragon_duke' };
async function fetchCocPlayerDetails(tag, force = false) {
  const k = String(tag || '').trim().toUpperCase();
  if (!k || !COC_VERIFY_URL) return null;
  const c = window.cocPlayerDetailsCache[k];
  if (!force && c?.data && (Date.now() - c.at < 60000)) return c.data;
  if (c?.p) return c.p;
  const p = fetch(`${COC_VERIFY_URL}?playerTag=${encodeURIComponent(k)}${force ? '&fresh=1' : ''}`, { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(d => { if (d?.tag) window.cocPlayerDetailsCache[k] = { at: Date.now(), data: d }; return d?.tag ? d : null; })
    .catch(() => null);
  window.cocPlayerDetailsCache[k] = { ...(c || {}), p };
  const res = await p;
  if (window.cocPlayerDetailsCache[k]) delete window.cocPlayerDetailsCache[k].p;
  return res;
}
window.getApiItemThCap = function (x, th, bh, grpHint = '') {
  if (!x) return 0;
  const gMax = Number(x.maxLevel || 0), cur = Number(x.level || 0);
  const isBb = x.village === 'builderBase' || String(grpHint).startsWith('BB');
  const hall = isBb ? (Number(bh) || 10) : (Number(th) || 18);
  if (!isBb && HERO_TH_CAPS[x.name]) {
    const hCap = HERO_TH_CAPS[x.name][hall] || 0;
    if (hCap > 0) return Math.min(gMax || hCap, Math.max(cur, hCap));
  }
  const g = isBb ? (grpHint || 'BB Troop') : (grpHint || '');
  const inf = typeof _lookupAsset === 'function' ? _lookupAsset(0, x.name, g, Math.max(1, cur || 1)) : null;
  let cap = (inf && typeof _maxForHall === 'function') ? _maxForHall(inf, hall) : 0;
  if (!isBb && (g === 'Equipment' || inf?.grp === 'Equipment') && (!cap || cap >= gMax)) {
    if (gMax <= 18) cap = hall >= 14 ? 18 : (hall >= 12 ? 15 : (hall >= 10 ? 12 : 9));
    else if (gMax <= 27) cap = hall >= 16 ? 27 : (hall >= 15 ? 24 : (hall >= 14 ? 21 : (hall >= 12 ? 18 : (hall >= 10 ? 15 : 12))));
    else cap = hall >= 16 ? gMax : (hall >= 15 ? 27 : (hall >= 14 ? 24 : (hall >= 12 ? 18 : (hall >= 10 ? 15 : 12))));
  }
  if (!cap || cap <= 0) cap = gMax;
  return gMax > 0 ? Math.min(gMax, Math.max(cur, cap)) : Math.max(cur, cap);
};
function calcPlayerProgress(pd) {
  if (!pd || !pd.townHallLevel) return null;
  const th = pd.townHallLevel, bh = pd.builderHallLevel || 10, hvHeroes = (pd.heroes || []).filter(h => h.village === 'home');
  let curLvl = 0, curCap = 0, prevGap = 0, prevCapSum = 0;
  const heroChips = [];
  Object.entries(HERO_TH_CAPS).forEach(([name, caps]) => {
    const cap = caps[th] || 0; if (!cap) return;
    const prevCap = caps[th - 1] || 0;
    const h = hvHeroes.find(x => x.name === name);
    const lvl = h ? h.level : 0;
    curLvl += Math.min(lvl, cap); curCap += cap;
    if (prevCap > 0) { prevCapSum += prevCap; prevGap += Math.max(0, prevCap - lvl); }
    const slug = HERO_SLUGS[name] || ''; heroChips.push({ name, abbr: HERO_ABBR[name] || name.slice(0,2), icon: slug ? `https://assets.clashk.ing/heroes/${slug}/icon.webp` : '', lvl, cap });
  });
  const heroRem = Math.max(0, curCap - curLvl);
  const rushPct = prevCapSum > 0 ? Math.min(100, Math.round((prevGap / prevCapSum) * 100)) : 0;
  const labItems = [...(pd.troops || []), ...(pd.spells || [])].filter(x => x.village === 'home' && x.maxLevel > 0)
    .map(x => ({ lvl: x.level || 0, cap: window.getApiItemThCap(x, th, bh, 'Troop') }));
  const labRem = labItems.reduce((s, x) => s + Math.max(0, x.cap - x.lvl), 0);
  const labMaxed = labItems.filter(x => x.lvl >= x.cap).length;
  const eqItems = (pd.heroEquipment || []).filter(x => x.maxLevel > 0)
    .map(x => ({ lvl: x.level || 0, cap: window.getApiItemThCap(x, th, bh, 'Equipment') }));
  const eqRem = eqItems.reduce((s, x) => s + Math.max(0, x.cap - x.lvl), 0);
  return { heroRem, rushPct, heroChips, labRem, labMaxed, labTotal: labItems.length, eqRem, eqMaxed: eqItems.filter(x => x.lvl >= x.cap).length, eqTotal: eqItems.length };
}

const V_NAMES = {
  1000000:'Army Camp',1000001:'Town Hall',1000002:'Elixir Collector',1000003:'Elixir Storage',1000004:'Gold Mine',1000005:'Gold Storage',
  1000006:'Barracks',1000007:'Laboratory',1000008:'Cannon',1000009:'Archer Tower',1000010:'Wall',1000011:'Wizard Tower',
  1000012:'Air Defense',1000013:'Mortar',1000014:'Clan Castle',1000015:"Builder's Hut",1000019:'Hidden Tesla',1000020:'Spell Factory',
  1000021:'X-Bow',1000023:'DE Drill',1000024:'DE Storage',1000026:'Dark Barracks',1000027:'Inferno Tower',1000028:'Air Sweeper',
  1000029:'Dark Spell Factory',1000031:'Eagle Artillery',1000032:'Bomb Tower',1000034:'Builder Hall',1000046:'Star Laboratory',
  1000048:'BB Archer Tower',1000049:'Reinforcement Camp',1000050:'Firecrackers',1000051:'Guard Post',1000052:'Mega Tesla',
  1000054:'Air Bombs',1000055:'Crusher',1000056:'Roaster',1000057:'Giant Cannon',1000058:'Gem Mine',1000059:'Workshop',
  1000063:'Lava Launcher',1000064:"B.O.B's Hut",1000065:'B.O.B Control',1000067:'Scattershot',1000068:'Pet House',
  1000069:"B.O.B's Hut",1000070:'Blacksmith',1000071:'Hero Hall',1000072:'Spell Tower',1000077:'Monolith',1000078:"O.T.T.O's Outpost",
  1000079:'Multi-Gear Tower',1000081:'BB X-Bow',1000082:'Healing Hut',1000084:'Multi-Archer Tower',1000085:'Ricochet Cannon',
  1000086:'Revenge Tower',1000089:'Firespitter',1000093:'Helper Hut',1000097:'Crafting Station',1000102:'Super Wizard Tower',1000106:'Squad Barracks',1000107:'Spiky Tower',1000108:'Firecracker Tower',107000000:'Longshot',107000001:'Smasher',107000008:'Logger',
  12000000:'Bomb',12000001:'Spring Trap',12000002:'Giant Bomb',12000005:'Air Bomb',12000006:'Seeking Air Mine',
  12000008:'Skeleton Trap',12000010:'BB Spring Trap',12000011:'Push Trap',12000013:'BB Mine',12000014:'Mega Mine',
  12000016:'Tornado Trap',12000020:'Giga Bomb',
  28000000:'Barbarian King',28000001:'Archer Queen',28000002:'Grand Warden',28000003:'Battle Machine',
  28000004:'Royal Champion',28000005:'Battle Copter',28000006:'Minion Prince',28000007:'Dragon Duke',
  73000000:'L.A.S.S.I',73000001:'Electro Owl',73000002:'Mighty Yak',73000003:'Unicorn',73000004:'Phoenix',
  73000007:'Poison Lizard',73000008:'Diggy',73000009:'Frosty',73000010:'Spirit Fox',73000011:'Angry Jelly',
  73000016:'Sneezy',73000017:'Greedy Raven',
  93000000:"Builder's Apprentice",93000001:'Lab Assistant',93000002:'Alchemist',
  4000000:'Barbarian',4000001:'Archer',4000002:'Goblin',4000003:'Giant',4000004:'Wall Breaker',4000005:'Balloon',
  4000006:'Wizard',4000007:'Healer',4000008:'Dragon',4000009:'P.E.K.K.A',4000010:'Minion',4000011:'Hog Rider',
  4000012:'Valkyrie',4000013:'Golem',4000015:'Witch',4000017:'Lava Hound',4000022:'Bowler',4000023:'Baby Dragon',
  4000024:'Miner',4000031:'Raged Barbarian',4000032:'Sneaky Archer',4000033:'Beta Minion',4000034:'Boxer Giant',
  4000035:'Bomber',4000036:'Power P.E.K.K.A',4000037:'Cannon Cart',4000038:'Drop Ship',4000041:'Baby Dragon',4000042:'Night Witch',4000070:'Hog Glider',
  4000051:'Wall Wrecker',4000052:'Battle Blimp',4000053:'Yeti',4000058:'Ice Golem',4000059:'Electro Dragon',
  4000062:'Stone Slammer',4000065:'Dragon Rider',4000075:'Siege Barracks',4000082:'Headhunter',4000087:'Log Launcher',
  4000091:'Flame Flinger',4000092:'Battle Drill',4000095:'Electro Titan',4000097:'Apprentice Warden',4000106:'Electrofire Wizard',
  4000109:'Ruin Witch',4000110:'Root Rider',4000123:'Druid',4000132:'Thrower',
  4000135:'Troop Launcher',4000150:'Furnace',4000177:'Meteor Golem',4000188:'Sky Wagon',
  26000000:'Lightning Spell',26000001:'Healing Spell',26000002:'Rage Spell',26000003:'Jump Spell',26000005:'Freeze Spell',
  26000009:'Poison Spell',26000010:'Earthquake Spell',26000011:'Haste Spell',26000016:'Clone Spell',26000017:'Skeleton Spell',
  26000028:'Bat Spell',26000035:'Invisibility Spell',26000053:'Recall Spell',26000070:'Overgrowth Spell',26000098:'Revive Spell',26000109:'Ice Block Spell',26000120:'Totem Spell',26000123:'Angry Spell',26000153:'Heroic Spell'
};
let _vStoreRaw = null, _vStoreParsed = null;
function getVillageStore() {
  try {
    const raw = localStorage.getItem(COC_VILLAGE_KEY) || '{}';
    if (raw === _vStoreRaw && _vStoreParsed) return _vStoreParsed;
    _vStoreRaw = raw;
    _vStoreParsed = JSON.parse(raw) || {};
    return _vStoreParsed;
  } catch (e) { return {}; }
}
function getActiveBuilderTimers() {
  const st = getVillageStore(), now = Date.now(), out = [];
  Object.entries(st).forEach(([tag, v]) => {
    (v?.timers || []).forEach(t => { if (t.endMs > now - 30000) out.push({ tag, acct: v.name || tag, cat: t.cat, label: t.label, endMs: t.endMs }); });
  });
  return out.sort((a, b) => a.endMs - b.endMs).slice(0, 25);
}
function fmtTimerLabel(lbl) { return String(lbl || '').replace(/^(?:buildings|guardians|traps|units|spells|siege_machines|heroes|pets)\s+#(\d+)/i, (m, id) => V_NAMES[Number(id)] || m); }
function fmtRem(ms) {
  if (ms <= 0) return 'Done!';
  const m = Math.ceil(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mn = m % 60;
  return d > 0 ? `${d}d ${h}h` : (h > 0 ? `${h}h ${mn}m` : `${mn}m`);
}
let _vdCat = 'All', _vdOpen = false, _vdLay = (() => { try { return localStorage.getItem('meteors_vd_layout_v1') || 'tiles'; } catch (e) { return 'grid'; } })();
function openProfileProgressFromDrawer() {
  window.viewedProfileTag = ''; window.viewedProfileName = '';
  window._profSubTab = 'progress';
  homeSubTab = 'profile';
  if (typeof closeSideDrawer === 'function') closeSideDrawer();
  if (typeof currentMainView !== 'undefined' && currentMainView !== 'home' && typeof switchMainView === 'function') {
    switchMainView('home');
  } else if (typeof renderClanHomeHub === 'function') {
    if (typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'home', homeTab: 'profile', profileTag: '' });
    const d = (window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanCache?.[window.viewedClanTag])
      ? window.viewedClanCache[window.viewedClanTag]
      : (window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] });
    renderClanHomeHub(d, true);
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function toggleVillageDetails() { _vdOpen = !_vdOpen; renderDrawerAccountPane(false); }
function setVillageDetailCat(cat) { _vdCat = cat; renderDrawerAccountPane(false); }
function setVillageDetailLayout(lay) { _vdLay = lay; try { localStorage.setItem('meteors_vd_layout_v1', lay); } catch (e) {} renderDrawerAccountPane(false); }
let _idByName = null;
function _getIdByName() {
  if (_idByName && window._idByNameHasStatic === Boolean(window.COC_STATIC)) return _idByName;
  const m = new Map();
  const add = (id, nm, hasIc = false) => {
    if (!nm) return;
    const k = String(nm).toLowerCase(), prev = m.get(k);
    if (!prev || (hasIc && !window.COC_STATIC?.[prev]?.[4])) m.set(k, Number(id));
  };
  Object.entries(V_NAMES).forEach(([id, nm]) => add(id, nm, false));
  if (window.COC_ASSETS) Object.entries(window.COC_ASSETS).forEach(([id, v]) => add(id, v?.[0], false));
  if (window.COC_STATIC) Object.entries(window.COC_STATIC).forEach(([id, v]) => add(id, v?.[0], Boolean(v?.[4])));
  _idByName = m; window._idByNameHasStatic = Boolean(window.COC_STATIC);
  return m;
}
function _slugAsset(name) {
  return String(name || '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9-]+/g, '_').replace(/^_+|_+$/g, '');
}
function _buildIconUrls(rid, name, grp, lvl = 1) {
  const base = 'https://assets.clashk.ing/', s = _slugAsset(name);
  if (!s) return [];
  const g = rid ? Math.floor(rid / 1e6) : 0, isBb = String(grp || '').startsWith('BB'), v = isBb ? 'builder-base' : 'home-village', lv = Math.max(1, Number(lvl) || 1);
  const sClean = s.replace(/^bb_/, ''), slugs = [...new Set([s, sClean, sClean.replace(/s_hut$/, '_hut'), sClean.replace(/s_outpost$/, '_outpost'), sClean.replace(/-/g, '_')])];
  const out = [];
  slugs.forEach(sl => {
    if (g === 4 || ['Troop', 'Siege', 'BB Troop'].includes(grp)) out.push(`${base}troops/${sl}/icon.webp`, `${base}troops/${sl}.webp`);
    else if (g === 26 || grp === 'Spell') out.push(`${base}spells/${sl}.webp`, `${base}spells/${sl}/icon.webp`);
    else if (g === 28 || ['Hero', 'BB Hero'].includes(grp)) out.push(`${base}heroes/${sl}/icon.webp`, `${base}heroes/${sl}.webp`);
    else if (g === 73 || grp === 'Pet') out.push(`${base}pets/${sl}/icon.webp`, `${base}pets/${sl}.webp`);
    else if (g === 90 || grp === 'Equipment') out.push(`${base}equipment/${sl}.webp`, `${base}equipment/${sl}/icon.webp`);
    else if (g === 93 || grp === 'Helper') out.push(`${base}helpers/${sl}/icon.webp`, `${base}helpers/${sl}.webp`);
    else if (g === 107 || grp === 'Guardian') out.push(`${base}guardians/${sl}/icon.webp`, `${base}troops/${sl}/icon.webp`);
    else if (g === 12 || ['Trap', 'BB Trap'].includes(grp)) out.push(`${base}traps/${v}/${sl}/level_${lv}.webp`, `${base}traps/${v}/${sl}/level_1.webp`, `${base}traps/${v}/${sl}/icon.webp`, `${base}traps/${sl}.webp`);
    else if (g === 1 || ['Defense', 'Army', 'Resource', 'Core', 'Wall', 'BB Defense', 'BB Army', 'BB Resource', 'BB Core'].includes(grp)) out.push(`${base}buildings/${v}/${sl}/level_${lv}.webp`, `${base}buildings/${v}/${sl}/level_1.webp`, `${base}buildings/${v}/${sl}/icon.webp`, `${base}buildings/${sl}/icon.webp`);
  });
  const stIc = rid && window.COC_STATIC?.[rid]?.[4] ? window.COC_STATIC[rid][4].replace('{l}', String(lv)) : '';
  if (stIc) out.push(`${base}${stIc}`);
  const uniq = [...new Set(out)];
  return window._iconBust ? uniq.map(u => `${u}?v=${window._iconBust}`) : uniq;
}
function _lookupAsset(id, fallbackName = '', fallbackGrp = '', lvl = 1) {
  const rid = id || _getIdByName().get(String(fallbackName || '').toLowerCase()) || 0;
  const st = rid ? window.COC_STATIC?.[rid] : null, loc = rid ? window.COC_ASSETS?.[rid] : null;
  const name = st?.[0] || loc?.[0] || V_NAMES[rid] || fallbackName, grp = loc?.[1] || st?.[1] || fallbackGrp || 'Core';
  const icons = _buildIconUrls(rid, name, grp, lvl);
  return { id: rid, name, grp, max: st?.[2] || 0, thMap: Array.isArray(st?.[3]) && st[3].length ? st[3] : null, icon: icons[0] || '', iconFallbacks: icons.slice(1), costs: Array.isArray(st?.[5]) ? st[5] : null, times: Array.isArray(st?.[6]) ? st[6] : null };
}
function _maxForHall(stInfo, hallLvl) {
  if (!stInfo) return 0;
  if (Array.isArray(stInfo.thMap) && hallLvl > 0) {
    let best = 0;
    for (const [req, lv] of stInfo.thMap) { if (req <= hallLvl && lv > best) best = lv; }
    if (best > 0) return best;
  }
  return stInfo.max || 0;
}
window.getTimerIcon = function (t) {
  const lbl = fmtTimerLabel(t?.label || '');
  const m = lbl.match(/\s+Lv\.(\d+)$/i);
  const clean = lbl.replace(/\s+(?:Lv\.\d+|Ready)$/i, '').trim();
  return _lookupAsset(t?.id || 0, clean, '', m ? Number(m[1]) : 1)?.icon || '';
};
function parseVillageExport(raw) {
  const j = JSON.parse(String(raw || '').trim());
  if (!j || typeof j !== 'object' || !j.tag) throw new Error('Invalid Village JSON');
  let ts = Number(j.timestamp) || Math.floor(Date.now() / 1000);
  if (ts > 1e12) ts = Math.floor(ts / 1000);
  const baseMs = ts * 1000, timers = [], counts = {}, wallLevels = {}, itemsMap = new Map();
  let huts = 0, hasBob = false, hasLab = false, hasPetHouse = false, walls = 0, wallMin = 99, wallMax = 0, th = 0, bh = 0;
  const catOf = k => /2$/.test(k) ? (/^(units|spells|siege)/i.test(k) ? 'Star Lab' : 'Builder Base') : (/^(units|spells|siege)/i.test(k) ? 'Lab' : (/^pets/i.test(k) ? 'Pet House' : 'Builder'));
  const groupOf = (id, k, defGrp) => {
    if (defGrp && defGrp !== 'Core') return defGrp;
    if (/2$/.test(k)) return /^(units|spells)/i.test(k) ? 'BB Troop' : 'BB Defense';
    if (/equipment/i.test(k)) return 'Equipment';
    if (/spells/i.test(k)) return 'Spell';
    if (/siege/i.test(k)) return 'Siege';
    if (/units/i.test(k)) return 'Troop';
    if (/pets/i.test(k)) return 'Pet';
    if (/heroes/i.test(k)) return 'Hero';
    if (/traps/i.test(k)) return 'Trap';
    if (/helpers/i.test(k)) return 'Helper';
    return 'Core';
  };
  const scan = (arr, k) => {
    if (!Array.isArray(arr)) return;
    counts[k] = (counts[k] || 0) + arr.reduce((sum, x) => sum + (Number(x?.cnt) || 1), 0);
    arr.forEach(r => {
      if (!r || typeof r !== 'object') return;
      const id = Number(r.data), lvl = Number(r.lvl) || 0, c = Number(r.cnt) || 1;
      const info = _lookupAsset(id, `${k.replace(/2$/, '').replace(/_/g, ' ')} #${id}`);
      const nm = info.name, grp = groupOf(id, k, info.grp);
      if (k === 'buildings') {
        if (id === 1000001) th = lvl;
        if (id === 1000015) huts += r.timer ? 1 : c;
        if (id === 1000064 || id === 1000069) hasBob = true;
        if (id === 1000007) hasLab = true;
        if (id === 1000068) hasPetHouse = true;
        if (id === 1000010) { walls += c; wallMin = Math.min(wallMin, lvl); wallMax = Math.max(wallMax, lvl); wallLevels[lvl] = (wallLevels[lvl] || 0) + c; }
      }
      if (k === 'buildings2' && id === 1000034) bh = lvl;
      if (id !== 1000010 && !/obstacles|decos/i.test(k)) {
        const ik = `${id}|${lvl}`;
        const prev = itemsMap.get(ik);
        if (prev) prev.cnt += c;
        else itemsMap.set(ik, { id, name: nm, grp, lvl, cnt: c, upgrading: Number(r.timer) > 0 });
      }
      if (Number(r.timer) > 0) timers.push({ cat: catOf(k), label: `${nm} Lv.${lvl + 1}`, endMs: baseMs + Number(r.timer) * 1000 });
      if (Number(r.helper_cooldown) > 0 && k === 'helpers') timers.push({ cat: 'Helper', label: `${nm} Ready`, endMs: baseMs + Number(r.helper_cooldown) * 1000 });
      if (Array.isArray(r.types)) r.types.forEach(tp => scan(tp.modules, k));
    });
  };
  Object.entries(j).forEach(([k, v]) => { if (Array.isArray(v)) scan(v, k); });
  const homeBusy = timers.filter(t => t.cat === 'Builder').length;
  const totalBuilders = Math.min(6, Math.max(huts + (hasBob ? 1 : 0), homeBusy));
  const ord = { 'Builder':1, 'Lab':2, 'Pet House':3, 'Builder Base':4, 'Star Lab':5, 'Helper':6 };
  timers.sort((a, b) => (ord[a.cat] || 9) - (ord[b.cat] || 9) || a.endMs - b.endMs);
  const items = Array.from(itemsMap.values()).sort((a, b) => b.lvl - a.lvl || a.name.localeCompare(b.name));
  return { tag: '#' + String(j.tag).replace(/^#+/, '').toUpperCase(), exportedAt: baseMs, th, bh, totalBuilders, hasLab, hasPetHouse, walls, wallRange: walls ? (wallMin === wallMax ? `Lv.${wallMax}` : `Lv.${wallMin}-${wallMax}`) : '', wallLevels, timers, counts, items };
}
window.getVillageDetailsHtml = function (vData, onCatFn = 'setVillageDetailCat', fullPage = false, pd = null) {
  if (!vData?.items?.length) return '';
  const cats = ['All', 'Defense', 'Army', 'Hero', 'Trap', 'Helper', 'Builder Base'];
  const matchCat = it => _vdCat === 'All' ? true : (_vdCat === 'Army' ? ['Army','Troop','Spell','Siege','Pet','Equipment'].includes(it.grp) : (_vdCat === 'Hero' ? ['Hero','Pet','Equipment','Guardian'].includes(it.grp) : (_vdCat === 'Builder Base' ? it.grp.startsWith('BB') : (it.grp === _vdCat || (_vdCat === 'Defense' && it.grp === 'Resource')))));
  const rawResolved = vData.items.map(it => {
    const rid = it.id || Number(String(it.name || '').match(/#(\d+)/)?.[1]) || 0;
    const inf = _lookupAsset(rid, it.name, it.grp, Math.max(1, it.lvl || 1));
    let grp = inf.grp && (it.grp === 'Core' || !it.grp) ? inf.grp : it.grp;
    if (rid >= 102000000 && rid < 103000000) grp = 'Defense';
    const hall = grp.startsWith('BB') ? (vData.bh || 10) : (vData.th || 18);
    let max = _maxForHall(inf, hall);
    if (!max && rid >= 102000000 && rid < 103000000) max = 10;
    return { ...it, rid, name: inf.name || it.name, grp, icon: inf.icon, iconFallbacks: inf.iconFallbacks || [], max, costs: inf.costs, times: inf.times };
  });
  if (pd?.heroEquipment?.length) {
    const known = new Set(rawResolved.filter(x => x.grp === 'Equipment' && !/#\d+/.test(x.name)).map(x => x.name.toLowerCase()));
    const leftover = pd.heroEquipment.filter(e => e?.name && !known.has(e.name.toLowerCase()));
    const pdEqMap = new Map(pd.heroEquipment.map(e => [e.name.toLowerCase(), e]));
    rawResolved.forEach(it => {
      if (it.grp === 'Equipment' && /#\d+/.test(it.name)) {
        let idx = leftover.findIndex(e => e.level === it.lvl);
        if (idx < 0 && leftover.length === 1) idx = 0;
        if (idx >= 0) {
          const hit = leftover.splice(idx, 1)[0];
          it.name = hit.name; it.max = hit.maxLevel || it.max || 27;
          const eq = _buildIconUrls(90000000, hit.name, 'Equipment', it.lvl || 1);
          it.icon = eq[0] || it.icon; it.iconFallbacks = eq.slice(1);
        }
      } else if (it.grp === 'Equipment') {
        const liveEq = pdEqMap.get(it.name.toLowerCase());
        if (liveEq?.maxLevel && liveEq.maxLevel > it.max) it.max = liveEq.maxLevel;
      }
    });
  }
  const merged = new Map();
  rawResolved.forEach(it => {
    const mk = `${it.grp}|${it.name}`, prev = merged.get(mk), c = it.cnt || 1;
    if (!prev) merged.set(mk, { ...it, cnt: c, minLvl: it.lvl, maxLvl: it.lvl, sumLvl: it.lvl * c, anyUp: Boolean(it.upgrading) });
    else { prev.cnt += c; prev.minLvl = Math.min(prev.minLvl, it.lvl); prev.maxLvl = Math.max(prev.maxLvl, it.lvl); prev.sumLvl += it.lvl * c; prev.anyUp = prev.anyUp || Boolean(it.upgrading); if (it.max > prev.max) prev.max = it.max; }
  });
  const resolved = Array.from(merged.values()).map(it => {
    const cap = it.max || 0, pct = cap > 0 ? Math.min(100, Math.round((it.sumLvl / (cap * it.cnt)) * 100)) : 0;
    return { ...it, pct, maxed: cap > 0 && it.minLvl >= cap };
  });
  const shown = resolved.filter(matchCat);
  const SECS = [['Heroes',['Hero']],['Equipment',['Equipment']],['Pets',['Pet']],['Defenses & Guardians',['Defense','Guardian']],['Traps',['Trap']],['Troops & Sieges',['Troop','Siege']],['Spells',['Spell']],['Army & Resources',['Army','Resource','Core']],['Helpers',['Helper']],['Builder Base',['BB Hero','BB Defense','BB Trap','BB Troop','BB Army','BB Resource','BB Core']]];
  const calcStats = arr => { const wm = arr.filter(x => x.max > 0), cSum = wm.reduce((s, x) => s + Math.min(x.sumLvl, x.max * x.cnt), 0), mSum = wm.reduce((s, x) => s + x.max * x.cnt, 0); return { pct: mSum > 0 ? Math.round((cSum / mSum) * 100) : 0, maxd: wm.filter(x => x.maxed).reduce((s, x) => s + x.cnt, 0), tot: wm.reduce((s, x) => s + x.cnt, 0), has: mSum > 0 }; };
  const overall = calcStats(shown), resRem = [0,0,0,0,0,0,0,0], sums = { bld:{t:0,u:0,g:0,e:0,d:0}, lab:{t:0,u:0,e:0,d:0}, hero:{t:0,u:0,d:0,e:0} };
  rawResolved.filter(matchCat).forEach(it => {
    if (!it.max) return;
    const c = it.cnt || 1, start = (it.lvl || 0) + (it.upgrading ? 2 : 1), end = it.max;
    if (start > end) return;
    const isLab = ['Troop','Spell','Siege'].includes(it.grp), isHero = it.grp === 'Hero', isBld = ['Defense','Trap','Army','Resource','Core','Guardian'].includes(it.grp);
    for (let lv = start; lv <= end; lv++) {
      const sec = it.times?.[lv - 1] || 0;
      if (isBld) { sums.bld.t += sec * c; sums.bld.u += c; } else if (isLab) { sums.lab.t += sec * c; sums.lab.u += c; } else if (isHero) { sums.hero.t += sec * c; sums.hero.u += c; }
      if (it.costs?.length) {
        const rc = it.costs[0];
        if (rc === -1 && Array.isArray(it.costs[lv])) { resRem[5] += (it.costs[lv][0]||0)*c; resRem[6] += (it.costs[lv][1]||0)*c; resRem[7] += (it.costs[lv][2]||0)*c; }
        else if (rc >= 0) { const amt = (it.costs[lv]||0)*c; resRem[rc] += amt; if (isBld) { if (rc===0) sums.bld.g+=amt; if (rc===1) sums.bld.e+=amt; if (rc===2) sums.bld.d+=amt; } else if (isLab) { if (rc===1) sums.lab.e+=amt; if (rc===2) sums.lab.d+=amt; } else if (isHero) { if (rc===2) sums.hero.d+=amt; if (rc===1) sums.hero.e+=amt; } }
      }
    }
  });
  const wallInf = _lookupAsset(1000010), wallMax = _maxForHall(wallInf, vData.th || 18);
  if ((_vdCat === 'All' || _vdCat === 'Defense') && wallInf?.costs?.length && wallMax > 0 && vData.wallLevels) {
    Object.entries(vData.wallLevels).forEach(([wl, wc]) => { for (let lv = Number(wl)+1; lv <= wallMax; lv++) { const amt = (wallInf.costs[lv]||0)*Number(wc); resRem[wallInf.costs[0]] += amt; sums.bld.g += amt; } });
  }
  const fmtRes = n => n >= 1e9 ? (n/1e9).toFixed(2)+'B' : (n >= 1e6 ? (n/1e6).toFixed(1)+'M' : (n >= 1e3 ? Math.round(n/1e3)+'K' : n.toLocaleString()));
  const fmtDays = sec => { const h = Math.round(sec / 3600), d = Math.floor(h / 24); return d > 0 ? `${d}d ${h % 24}h` : `${h}h`; };
  const wallsHtml = vData.wallLevels ? Object.entries(vData.wallLevels).sort((a,b)=>b[0]-a[0]).map(([l,c])=>`<span class="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-[9.5px]">Lv.${l}${wallMax?'/'+wallMax:''} ×${c}</span>`).join('') : '';
  const summaryBar = overall.has ? `<div class="rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3 shadow-apple space-y-1.5"><div class="flex items-center justify-between text-xs font-semibold"><span class="text-ink dark:text-zinc-100">Town Hall ${vData.th || ''} • ${escapeHtml(_vdCat)} Progress</span><span class="font-mono font-extrabold ${overall.pct>=100?'text-emerald-600 dark:text-emerald-400':'text-blue-600 dark:text-white'}">${overall.pct}%</span></div><div class="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${overall.pct>=100?'bg-emerald-500':'bg-blue-600 dark:bg-white'}" style="width:${overall.pct}%"></div></div><div class="text-[10px] text-muted dark:text-zinc-400">${overall.maxd} of ${overall.tot} maxed for this Town Hall</div></div>` : '';
  const leftCards = [
    sums.bld.u > 0 ? ['Builders', fmtDays(sums.bld.t), `${sums.bld.u} upgrades`, [sums.bld.g?`${fmtRes(sums.bld.g)} gold`:'', sums.bld.e?`${fmtRes(sums.bld.e)} elixir`:''].filter(Boolean).join(' • ')] : null,
    sums.lab.u > 0 ? ['Laboratory', fmtDays(sums.lab.t), `${sums.lab.u} upgrades`, [sums.lab.e?`${fmtRes(sums.lab.e)} elixir`:'', sums.lab.d?`${fmtRes(sums.lab.d)} DE`:''].filter(Boolean).join(' • ')] : null,
    sums.hero.u > 0 ? ['Heroes', fmtDays(sums.hero.t), `${sums.hero.u} upgrades`, [sums.hero.d?`${fmtRes(sums.hero.d)} DE`:'', sums.hero.e?`${fmtRes(sums.hero.e)} elixir`:''].filter(Boolean).join(' • ')] : null,
    (resRem[5]+resRem[6]+resRem[7]) > 0 ? ['Equipment Ore', `${resRem[5].toLocaleString()} Shiny`, `${resRem[6].toLocaleString()} Glowy`, `${resRem[7].toLocaleString()} Starry`] : null
  ].filter(Boolean);
  const resChips = fullPage && leftCards.length ? `<div class="grid grid-cols-2 gap-2">${leftCards.map(([t, big, l1, l2])=>`<div class="rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 px-3 py-2.5 shadow-apple space-y-0.5"><div class="text-[10px] font-bold text-zinc-500 dark:text-zinc-400">${t}</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${big}</div><div class="text-[10px] text-zinc-400">${l1}</div>${l2?`<div class="text-[9.5px] text-zinc-400 truncate">${l2}</div>`:''}</div>`).join('')}</div>` : '';
  const fbFn = "var f=this.dataset.fb?this.dataset.fb.split('|'):[];if(f.length){var n=f.shift();this.dataset.fb=f.join('|');this.src=n;}else{this.classList.add('hidden');if(this.nextElementSibling)this.nextElementSibling.classList.remove('hidden');}";
  const renderCell = it => {
    const barCol = it.anyUp ? 'bg-blue-500' : (it.maxed ? 'bg-emerald-500' : 'bg-amber-500');
    const lvlStr = it.minLvl === it.maxLvl ? `${it.maxLvl}` : `${it.minLvl}–${it.maxLvl}`;
    const lvlHtml = it.max > 0 ? (it.maxed ? `<span class="text-emerald-600 dark:text-emerald-400">${it.maxLvl}/${it.max}</span>` : `<span class="text-ink dark:text-zinc-100">${lvlStr}</span><span class="text-zinc-400 dark:text-zinc-500">/${it.max}</span>`) : `<span class="text-ink dark:text-zinc-100">Lv.${lvlStr}</span>`;
    const fbAttr = it.iconFallbacks?.length ? ` data-fb="${escapeHtml(it.iconFallbacks.join('|'))}"` : '';
    const sz = fullPage ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-7 h-7';
    const noIcon = `<span class="${sz} rounded-xl bg-zinc-200/70 dark:bg-zinc-800 border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-zinc-400 dark:text-zinc-500 shrink-0 ${it.icon ? 'hidden' : ''}"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 19.5h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z"/></svg></span>`;
    const icHtml = it.icon ? `<img src="${escapeHtml(it.icon)}"${fbAttr} alt="" onerror="${fbFn}" class="${sz} object-contain shrink-0" />${noIcon}` : noIcon;
    const badge = it.cnt > 1 ? `<span class="absolute -top-1 -right-1.5 px-1 rounded bg-zinc-900/85 dark:bg-zinc-100/90 text-white dark:text-zinc-900 font-mono text-[8px] font-bold leading-tight">×${it.cnt}</span>` : (it.anyUp ? `<span class="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-blue-500 ring-2 ring-surface dark:ring-zinc-950"></span>` : '');
    return `<div title="${escapeHtml(it.name)}" class="px-0.5 py-1 flex flex-col items-center gap-0.5 min-w-0"><div class="relative flex items-center justify-center">${icHtml}${badge}</div><div class="w-full truncate text-[9px] font-medium text-zinc-500 dark:text-zinc-400 text-center leading-tight">${escapeHtml(it.name)}</div><div class="font-mono text-[9.5px] font-extrabold leading-none tabular-nums">${lvlHtml}</div><div class="mt-0.5 h-[3px] w-4/5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${barCol}" style="width:${it.max>0?it.pct:100}%"></div></div></div>`;
  };
  const gridCls = fullPage ? 'grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-8 gap-x-1.5 gap-y-2.5 pt-2' : 'grid grid-cols-4 gap-x-1 gap-y-2 pt-2';
  const sectionsHtml = SECS.map(([title, grps]) => {
    const items = shown.filter(x => grps.includes(x.grp)).sort((a, b) => a.name.localeCompare(b.name));
    if (!items.length) return '';
    const st = calcStats(items);
    return `<div class="space-y-0.5"><div class="px-0.5 pb-1 flex items-center justify-between gap-2 border-b border-line/70 dark:border-zinc-800 text-[10.5px] font-bold"><span class="text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">${title}</span>${st.has ? `<span class="font-mono ${st.pct>=100?'text-emerald-600 dark:text-emerald-400':'text-zinc-400 dark:text-zinc-500'}">${st.maxd}/${st.tot} • ${st.pct}%</span>` : ''}</div><div class="${gridCls}">${items.map(renderCell).join('')}</div></div>`;
  }).join('');
  return `<div class="space-y-2.5"><div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">${cats.map(c=>`<button type="button" onclick="${onCatFn}('${c}')" class="px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${_vdCat===c?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-white dark:bg-zinc-900 border border-line/80 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200'}">${c}</button>`).join('')}</div>${summaryBar}${resChips}${wallsHtml && (_vdCat === 'All' || _vdCat === 'Defense') ? `<div class="flex flex-wrap items-center gap-1 px-0.5 text-[9.5px] text-zinc-500"><span class="font-semibold">Walls (${vData.walls}):</span>${wallsHtml}</div>` : ''}<div class="${fullPage ? 'space-y-4 pt-1' : 'space-y-3 max-h-72 overflow-y-auto pr-0.5'}">${sectionsHtml}</div></div>`;
};
function saveVillageExportFor(curTag, rawText) {
  const err = document.getElementById('villageJsonErr');
  if (err) err.classList.add('hidden');
  try {
    const parsed = parseVillageExport(rawText), st = getVillageStore();
    const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
    if (parsed.tag !== curTag) {
      if (err) { err.textContent = `JSON tag (${parsed.tag}) does not match ${curTag}`; err.classList.remove('hidden'); }
      return;
    }
    st[curTag] = { ...parsed, name: cur?.name || curTag };
    localStorage.setItem(COC_VILLAGE_KEY, JSON.stringify(st));
    if (typeof syncPushSubscription === 'function') syncPushSubscription(false);
    renderDrawerAccountPane(false);
    if (typeof showToast === 'function') showToast(`Synced ${parsed.timers.length} upgrade timer(s)`);
  } catch (e) {
    if (err) { err.textContent = 'Invalid CoC Data Export JSON'; err.classList.remove('hidden'); }
  }
}
async function startNotifVillageSync(curTag, acctName) {
  const url = `/?pasteVillage=${encodeURIComponent(curTag)}`;
  if ('Notification' in window && 'serviceWorker' in navigator) {
    if (Notification.permission !== 'granted') { try { await Notification.requestPermission(); } catch (e) {} }
    if (Notification.permission === 'granted') {
      try {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(`Ready to paste (${acctName || curTag})`, {
          body: 'In CoC: More Settings → Data Export → Copy, then tap here!',
          icon: '/icon-192.png?v=2', badge: '/icon-192.png?v=2', tag: 'coc-village-prompt', renotify: true, requireInteraction: true,
          data: { kind: 'village-paste', tag: curTag, url }
        });
      } catch (e) {}
    }
  }
  await new Promise(r => setTimeout(r, 450));
  window.open('https://link.clashofclans.com/en?action=OpenMoreSettings', '_blank', 'noopener,noreferrer');
}
async function _unusedOldVillageSync(curTag, acctName) {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) { showToast('Use Paste Village JSON on this browser'); return; }
  if (Notification.permission !== 'granted') { try { await Notification.requestPermission(); } catch (e) {} }
  if (Notification.permission !== 'granted') { showToast('Allow notifications to sync from your notification bar'); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(`Update Village JSON (${acctName || curTag})`, {
      body: 'CoC → More Settings → Data Export → Copy, then reply here.',
      icon: '/icon-192.png?v=2', badge: '/icon-192.png?v=2',
      tag: 'coc-village-prompt', renotify: true, requireInteraction: true,
      data: { kind: 'village-json', tag: curTag, name: acctName || curTag },
      actions: [{ action: 'paste-village', type: 'text', title: 'Paste Village JSON', placeholder: 'Paste Data Export JSON here' }]
    });
    window.open('https://link.clashofclans.com/en?action=OpenMoreSettings', '_blank', 'noopener,noreferrer');
  } catch (e) { showToast('Notification reply not supported on this browser'); }
}
async function pasteVillageFromClipboard(curTag) {
  try {
    const txt = await navigator.clipboard.readText();
    if (txt && txt.trim().startsWith('{')) { saveVillageExportFor(curTag, txt); return; }
  } catch (e) {}
  document.getElementById('villageJsonBox')?.classList.remove('hidden');
  document.getElementById('villageJsonInput')?.focus();
}
function openGiveawayFromAccount(tag){const rs=currentRows.length?currentRows:getSheetMapForBoard().rows,t=String(tag||'').toUpperCase(),f=rs.find(r=>String(r?.tag||'').toUpperCase()===t);closeSideDrawer();if(f&&typeof openPlayerModal==='function'){const el=[...rs].filter(r=>!r.isAlt).sort((a,b)=>b.totalPts-a.totalPts||b.warPts-a.warPts||a.name.localeCompare(b.name));setTimeout(()=>openPlayerModal(f,f.isAlt?0:el.findIndex(r=>String(r?.tag||'').toUpperCase()===t)+1),160);}else switchMainView('tracker');}
function toggleManageAccounts() { isManageAccounts = !isManageAccounts; pendingRemoveTag = ''; renderDrawerAccountPane(false); }
function togglePendingRemoveAcct(tag, e) { if (e) e.stopPropagation(); const t = String(tag || '').toUpperCase(); pendingRemoveTag = pendingRemoveTag === t ? '' : t; renderDrawerAccountPane(false); }
function startAcctDrag(e, tag) {
  e.preventDefault(); e.stopPropagation();
  const listEl = document.getElementById('drawerAcctsList'), row = e.currentTarget?.closest('.acct-drag-row');
  if (!listEl || !row) return;
  let startY = e.clientY; row.classList.add('is-dragging');
  const onMove = (ev) => {
    const dy = ev.clientY - startY, prev = row.previousElementSibling, next = row.nextElementSibling;
    if (prev && dy < -(prev.offsetHeight / 2)) { const h = prev.offsetHeight; listEl.insertBefore(row, prev); startY -= h; }
    else if (next && dy > (next.offsetHeight / 2)) { const h = next.offsetHeight; listEl.insertBefore(next, row); startY += h; }
    row.style.transform = `translateY(${ev.clientY - startY}px)`;
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
    row.classList.remove('is-dragging'); row.style.transform = '';
    const order = Array.from(listEl.querySelectorAll('.acct-drag-row')).map(r => r.dataset.acctTag);
    const cur = getVerifiedAccountsList(), byT = new Map(cur.map(a => [String(a.tag || '').toUpperCase(), a]));
    const reordered = order.map(t => byT.get(t)).filter(Boolean);
    cur.forEach(a => { if (!order.includes(String(a.tag || '').toUpperCase())) reordered.push(a); });
    saveVerifiedAccountsList(reordered);
  };
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
}
function fmtRelTime(ts) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000)); if (s < 60) return 'Just now';
  const m = Math.floor(s / 60); if (m < 60) return m + 'm ago';
  const h = Math.floor(m / 60); if (h < 24) return h + 'h ago';
  return Math.floor(h / 24) + 'd ago';
}
function openNotifTarget(url) {
  closeSideDrawer(); if (!url || url === './' || url === '/') return;
  if (url.includes('warboard')) { openClanboardTab('war'); return; }
  if (url.includes('raidboard')) { openClanboardTab('raid'); return; }
  if (url.includes('cgboard')) { openClanboardTab('cg'); return; }
  try { const u = new URL(url, location.origin), m = u.searchParams.get('month'), p = u.searchParams.get('player'); if (p) window.pendingUrlPlayer = p; if (m && typeof switchTab === 'function') switchTab(m); else if (typeof switchMainView === 'function') switchMainView('tracker'); } catch (e) {}
}
function renderDrawerNotifPane() {
  const pane = document.getElementById('drawerNotifPane'); if (!pane) return;
  const _prevChipScroll = document.getElementById('notifAcctChips')?.scrollLeft || 0;
  const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const tag = _notifViewTag || String(cur?.tag || '').toUpperCase(), list = getVerifiedAccountsList();
  const acctObj = list.find(a => String(a.tag || '').toUpperCase() === tag);
  const inClan = !tag || (typeof isAcctInClan === 'function' ? isAcctInClan(tag) : true);
  if (typeof markAccountNotifsSeen === 'function' && tag) markAccountNotifsSeen(tag, inClan);
  const alerts = typeof getAlertsForAccount === 'function' ? getAlertsForAccount(tag, { includeClan: inClan }) : [];
  const chips = list.length > 1 ? `<div id="notifAcctChips" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">${list.map(a => { const aT = String(a.tag || '').toUpperCase(), act = aT === tag, un = typeof getUnreadCountForAccount === 'function' ? getUnreadCountForAccount(aT, typeof isAcctInClan === 'function' ? isAcctInClan(aT) : false) : 0; return `<button type="button" onclick="_notifViewTag='${escapeHtml(aT)}'; renderDrawerNotifPane();" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${act ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'} active:scale-95"><span>${escapeHtml(a.name || aT)}</span>${un > 0 && !act ? `<span class="min-w-[14px] h-[14px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold leading-none inline-flex items-center justify-center tabular-nums">${un > 99 ? '99+' : un}</span>` : ''}</button>`; }).join('')}</div>` : '';
  const rows = alerts.length ? alerts.map(al => `<button type="button" onclick="openNotifTarget('${escapeHtml(al.url || './')}')" class="w-full text-left rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 p-3.5 space-y-1 active:scale-[0.99] transition-transform"><div class="flex items-center justify-between gap-2"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(al.title || 'Alert')}</span><span class="text-[10px] font-mono text-zinc-400 shrink-0">${fmtRelTime(al.ts)}</span></div><div class="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">${escapeHtml(al.body || '')}</div><div class="pt-0.5"><span class="px-1.5 py-[1px] rounded text-[9px] font-semibold ${al.isClan ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-blue-500/10 text-blue-700 dark:text-sky-300'}">${al.isClan ? 'Clan' : escapeHtml(acctObj?.name || tag || 'Account')}</span></div></button>`).join('') : `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-6 text-center space-y-1"><div class="text-xs font-bold text-ink dark:text-zinc-100">No recent alerts</div><div class="text-[11px] text-muted dark:text-zinc-400">Alerts from the last 7 days will appear here.</div></div>`;
  pane.innerHTML = `<div class="flex items-center justify-between gap-2 px-1"><span class="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">${escapeHtml(acctObj?.name || tag || 'Inbox')}</span><div class="flex items-center gap-2.5"><button type="button" onclick="markAllAccountsNotifsSeen()" class="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-white active:scale-95">Mark read</button><button type="button" onclick="if(typeof loadNotifHistory==='function') loadNotifHistory(true).then(renderDrawerNotifPane)" class="text-[11px] font-semibold text-blue-600 dark:text-white hover:underline active:scale-95">Refresh</button></div></div>${chips}<div class="space-y-2">${rows}</div>`;
  const _nc = document.getElementById('notifAcctChips'); if (_nc && _prevChipScroll > 0) _nc.scrollLeft = _prevChipScroll;
}
function renderDrawerAccountPane(forceFetch = false, gentle = false) {
  const pane = document.getElementById('drawerAccountPane');
  if (!pane) return;
  pane.classList.remove('hidden');
  const sw = pane.parentElement, pa = document.getElementById('drawerAcctsSection'), pt = (!gentle && sw && pa && sw.scrollTop > 24) ? pa.getBoundingClientRect().top : null;
  try {
    const list = getVerifiedAccountsList(), cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : list[0];
    if (!cur || !cur.tag) { setDrawerPage('main'); return; }
    const curTag = String(cur.tag).toUpperCase();
    const ml = window.clanInfoCache?.memberList || [], m = ml.find(x => String(x?.tag || '').toUpperCase() === curTag);
    const pd = (!forceFetch && window.cocPlayerDetailsCache[curTag]?.data) || null;
    if (!pd || forceFetch) fetchCocPlayerDetails(curTag, forceFetch).then(res => {
      const activeNow = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
      if (res && !pane.classList.contains('hidden') && activeNow?.tag?.toUpperCase() === curTag) renderDrawerAccountPane(false);
    });
    const xp = pd?.expLevel || m?.xp || cur.xp || 0, th = pd?.townHallLevel || m?.th || cur.th || 0;
    const rows = (typeof currentRows !== 'undefined' && currentRows.length) ? currentRows : (typeof getSheetMapForBoard === 'function' ? getSheetMapForBoard().rows : []);
    const row = rows.find(r => String(r?.tag || '').toUpperCase() === curTag);
    const elig = row && !row.isAlt ? [...rows].filter(r => !r.isAlt).sort((a,b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name)).findIndex(r => String(r?.tag || '').toUpperCase() === curTag) + 1 : 0;
    const rankStr = row ? (row.isAlt ? 'Alt' : `#${elig}`) : '—';
    const wb = (window.clanInfoCache?.warBoard?.members || []).find(x => String(x?.tag || '').toUpperCase() === curTag);
    const wbLim = window.clanInfoCache?.warBoard?.attacksPerMember || (window.clanInfoCache?.warBoard?.warType === 'cwl' ? 1 : 2);
    const rb = (window.clanInfoCache?.raidSeasons?.[0]?.members || []).find(x => String(x?.tag || '').toUpperCase() === curTag);
    const rMap = { leader: ['Leader', 'bg-amber-500/15 text-amber-800 dark:text-amber-300'], coLeader: ['Co-Leader', 'bg-blue-500/10 text-blue-700 dark:bg-sky-500/15 dark:text-sky-300'], admin: ['Elder', 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'], member: ['Member', 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'] };
    const ri = m?.role ? rMap[m.role] : null;
    const warInBadge = pd?.warPreference ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${pd.warPreference === 'in' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-500 dark:text-zinc-400'}">War ${pd.warPreference === 'in' ? 'In' : 'Out'}</span>` : '';
    const extClanBtn = (!m && pd?.clan?.tag) ? `<button type="button" onclick="closeSideDrawer(); viewClanInHome('${escapeHtml(pd.clan.tag)}')" class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${pd.role === 'leader' ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' : 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'} active:scale-95">${escapeHtml(pd.clan.name || pd.clan.tag)}${pd.role === 'leader' ? ' • Owned' : ''} ›</button>` : '';
    const ownBadge = (m && pd?.role === 'leader') ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300">Owner</span>' : '';
    const roleBadges = (ml.length ? (m ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">In Clan</span>` + (ri ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${ri[1]}">${ri[0]}</span>` : '') + ownBadge : (extClanBtn || `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300">Not in Clan</span>`)) : '') + warInBadge;
    const donVal = Number(pd?.donations ?? m?.don ?? 0), recVal = Number(pd?.donationsReceived ?? m?.rec ?? 0);
    const wbHits = wb ? (Array.isArray(wb.attacks) ? wb.attacks.length : Number(wb.attacks || 0)) : 0;
    const cocUrl = typeof getClashPlayerProfileUrl === 'function' ? getClashPlayerProfileUrl(cur.tag) : '';
    const prog = calcPlayerProgress(pd), trophies = pd?.trophies ?? m?.trophies ?? 0, league = pd?.leagueTier?.name || pd?.league?.name || '', leagueIcon = pd?.leagueTier?.iconUrls?.small || pd?.league?.iconUrls?.small || m?.leagueIcon || '';
    const vData = getVillageStore()[curTag] || null, nowMs = Date.now(), vSum = getVillageSummaryStatus(vData, nowMs);
    const ordCat = ['Builder', 'Lab', 'Pet House', 'Builder Base', 'Star Lab', 'Helper'];
    const vSorted = vSum ? [...vSum.active].sort((a, b) => ordCat.indexOf(a.cat) - ordCat.indexOf(b.cat) || a.endMs - b.endMs) : [];
    const vGroupedHtml = vSorted.length ? ordCat.map(cat => {
      const items = vSorted.filter(x => x.cat === cat); if (!items.length) return '';
      return `<div class="space-y-1"><div class="text-[9px] font-bold uppercase tracking-wider text-zinc-400 px-0.5">${escapeHtml(cat)} (${items.length})</div>${items.map((t, idx) => { const isNx = cat === 'Builder' && idx === 0; return `<div class="flex items-center justify-between gap-2 text-[10px] rounded-lg px-2 py-1 ${isNx ? 'bg-zinc-50 dark:bg-zinc-800' : 'bg-zinc-50 dark:bg-zinc-800/60'}"><span class="inline-flex items-center gap-1.5 min-w-0 flex-1 ${isNx ? 'font-semibold text-ink dark:text-white' : 'text-zinc-700 dark:text-zinc-300'}">${(() => { const ic = window.getTimerIcon(t); return ic ? `<img src="${escapeHtml(ic)}" alt="" onerror="this.style.display='none'" class="w-4 h-4 rounded object-contain shrink-0" />` : ''; })()}<span class="truncate">${escapeHtml(fmtTimerLabel(t.label))}</span></span><span class="font-mono shrink-0 ${isNx ? 'font-bold text-blue-600 dark:text-white' : 'font-medium text-zinc-500 dark:text-zinc-300'}">${fmtRem(t.endMs - nowMs)}</span></div>`; }).join('')}</div>`;
    }).join('') : `<div class="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">All upgrades finished!</div>`;
    const vPills = vSum ? `<div class="grid grid-cols-3 gap-1.5 text-center text-[10px]"><div class="rounded-lg bg-zinc-50 dark:bg-zinc-800/60 px-1.5 py-1"><div class="text-[9px] text-zinc-400">Builders</div><div class="font-mono font-bold ${vSum.bFree > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-200'}">${vSum.bTxt}</div></div><div class="rounded-lg bg-zinc-50 dark:bg-zinc-800/60 px-1.5 py-1"><div class="text-[9px] text-zinc-400">Lab</div><div class="font-mono font-bold ${vSum.lTxt === 'Free' ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-200'}">${vSum.lTxt || '—'}</div></div><div class="rounded-lg bg-zinc-50 dark:bg-zinc-800/60 px-1.5 py-1"><div class="text-[9px] text-zinc-400">Pet House</div><div class="font-mono font-bold ${vSum.pTxt === 'Free' ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-200'}">${vSum.pTxt || '—'}</div></div></div>` : '';
    const vCard = vData ? `
      <div class="rounded-xl bg-white dark:bg-zinc-900 p-2 space-y-1.5">
        <div class="flex items-center justify-between gap-2 text-[10px]">
          <span class="font-bold text-ink dark:text-zinc-100">Village Timers</span>
          <div class="flex items-center gap-2"><button type="button" onclick="pasteVillageFromClipboard('${escapeHtml(curTag)}')" class="font-semibold text-blue-600 dark:text-white hover:underline">Paste JSON</button><button type="button" onclick="const s=getVillageStore(); delete s['${escapeHtml(curTag)}']; localStorage.setItem(COC_VILLAGE_KEY, JSON.stringify(s)); syncPushSubscription(false); renderDrawerAccountPane(false);" class="text-zinc-400 hover:text-rose-500">✕</button></div>
        </div>
        ${vPills}
        <div class="space-y-2">${vGroupedHtml}</div>
        <div class="flex items-center justify-between gap-2 pt-1 border-t border-line/60 dark:border-zinc-800 text-[9.5px] font-mono text-zinc-400">
          <span class="truncate">${[vData.th ? `TH${vData.th}` : '', vData.bh ? `BH${vData.bh}` : '', vData.counts?.buildings ? `Bldgs ${vData.counts.buildings}` : '', vData.walls ? `Walls ${vData.walls}` : ''].filter(Boolean).join(' • ')}</span>
          ${vData.items?.length ? `<button type="button" onclick="openProfileProgressFromDrawer()" class="font-sans font-bold text-blue-600 dark:text-white shrink-0 hover:underline">Full Details (${vData.items.length}) ›</button>` : ''}
        </div>
      </div>` : `
      <div class="rounded-xl bg-white dark:bg-zinc-900 p-2.5 space-y-2">
        <div class="flex items-center justify-between gap-2 text-[10px]">
          <span class="font-bold text-ink dark:text-zinc-100">Village Timers</span>
          <span class="text-zinc-400 truncate">More Settings → Data Export</span>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <button type="button" onclick="startNotifVillageSync('${escapeHtml(curTag)}', '${escapeHtml(pd?.name || cur.name || curTag)}')" class="py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[10px] font-semibold active:scale-[0.98]">Open CoC &amp; Sync</button>
          <button type="button" onclick="pasteVillageFromClipboard('${escapeHtml(curTag)}')" class="py-1.5 rounded-lg bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[10px] font-semibold active:scale-[0.98]">Paste JSON</button>
        </div>
      </div>`;
    const vPasteBox = `<div id="villageJsonBox" class="hidden rounded-xl bg-white dark:bg-zinc-900 p-2.5 space-y-2"><textarea id="villageJsonInput" rows="3" placeholder="Paste CoC Data Export JSON here..." class="w-full p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-[10px] font-mono text-ink dark:text-zinc-100 focus:outline-none"></textarea><div id="villageJsonErr" class="hidden text-[10px] text-rose-500"></div><div class="flex items-center justify-between gap-2"><button type="button" onclick="pasteVillageFromClipboard('${escapeHtml(curTag)}')" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-ink dark:text-zinc-100 text-[10px] font-semibold active:scale-95">Paste Clipboard</button><div class="flex gap-2"><button type="button" onclick="document.getElementById('villageJsonBox').classList.add('hidden')" class="px-2.5 py-1 text-[10px] text-zinc-400">Cancel</button><button type="button" onclick="saveVillageExportFor('${escapeHtml(curTag)}', document.getElementById('villageJsonInput').value)" class="px-3 py-1 rounded-lg bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[10px] font-semibold">Load JSON</button></div></div></div>`;
    const heroChipsHtml = prog ? prog.heroChips.map(h => {
      const pct = h.cap > 0 ? Math.min(100, Math.round((h.lvl / h.cap) * 100)) : 0, maxd = h.lvl >= h.cap;
      return `<div title="${escapeHtml(h.name || h.abbr)}" class="px-0.5 py-0.5 flex flex-col items-center gap-0.5 min-w-0">${h.icon ? `<img src="${escapeHtml(h.icon)}" alt="${escapeHtml(h.abbr)}" onerror="this.classList.add('hidden');this.nextElementSibling.classList.remove('hidden')" class="w-5 h-5 object-contain shrink-0" /><span class="hidden text-[9px] font-bold text-zinc-400">${h.abbr}</span>` : `<span class="text-[9.5px] font-bold text-zinc-400">${h.abbr}</span>`}<div class="font-mono text-[9px] font-extrabold leading-none tabular-nums ${maxd ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-200'}">${h.lvl}<span class="text-zinc-400 font-medium">/${h.cap}</span></div><div class="mt-0.5 h-[3px] w-4/5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${maxd ? 'bg-emerald-500' : 'bg-amber-500'}" style="width:${pct}%"></div></div></div>`;
    }).join('') : '';
    const heroHtml = prog ? `
      <div class="rounded-xl bg-white dark:bg-zinc-900 p-2.5 space-y-2">
        <div class="flex items-center justify-between gap-2 text-[10px]">
          <span class="font-bold text-ink dark:text-zinc-100">Hero Rush</span>
          <div class="flex items-center gap-1.5 shrink-0"><span class="px-1.5 py-0.5 rounded-full font-mono font-bold ${prog.rushPct > 15 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : (prog.rushPct > 0 ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500')}">${prog.rushPct}% Rush</span><span class="font-mono text-zinc-400">${prog.heroRem} left</span></div>
        </div>
        <div class="hero-rush-grid">${heroChipsHtml}</div>
        <div class="grid grid-cols-2 gap-1.5 text-[10px]">
          <div class="rounded-lg bg-zinc-50 dark:bg-zinc-800/70 px-2 py-1 flex items-center justify-between gap-1"><span class="text-muted dark:text-zinc-400">Lab ${prog.labMaxed}/${prog.labTotal}</span><span class="font-mono font-bold text-ink dark:text-zinc-100">${prog.labRem} left</span></div>
          <div class="rounded-lg bg-zinc-50 dark:bg-zinc-800/70 px-2 py-1 flex items-center justify-between gap-1"><span class="text-muted dark:text-zinc-400">Equip</span><span class="font-mono font-bold text-ink dark:text-zinc-100">${prog.eqRem} left</span></div>
        </div>
      </div>` : `<div class="rounded-xl bg-white dark:bg-zinc-900 px-3 py-2 text-[11px] text-muted dark:text-zinc-400">Loading player stats...</div>`;
    const curCnt = typeof getUnreadCountForAccount === 'function' ? getUnreadCountForAccount(curTag, typeof isAcctInClan === 'function' ? isAcctInClan(curTag) : true) : 0;
    const acctsHtml = list.map(a => {
      const aTag = String(a.tag).toUpperCase(), isAct = aTag === curTag, am = ml.find(x => String(x?.tag || '').toUpperCase() === aTag), axp = am?.xp || a.xp || 0;
      const ath = window.cocPlayerDetailsCache?.[aTag]?.data?.townHallLevel || am?.th || a.th || 0;
      const aIcon = ath > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${ath}.webp" alt="TH${ath}" class="w-7 h-7 object-contain shrink-0" />` : `<span class="w-7 h-7 rounded-xl ${isAct ? 'bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'} text-[11px] font-extrabold flex items-center justify-center shrink-0">${axp > 0 ? axp : 'CoC'}</span>`;
      const acctCnt = typeof getUnreadCountForAccount === 'function' ? getUnreadCountForAccount(aTag, false) : 0;
      if (isManageAccounts) {
        const confirmRem = pendingRemoveTag === aTag;
        return `<div data-acct-tag="${escapeHtml(aTag)}" class="acct-drag-row px-3 py-2 flex items-center justify-between gap-2 ${isAct ? 'bg-blue-50/40 dark:bg-zinc-800/80' : 'bg-zinc-50 dark:bg-zinc-800/60'}"><div class="flex items-center gap-2 min-w-0 flex-1"><button type="button" onpointerdown="startAcctDrag(event, '${escapeHtml(aTag)}')" aria-label="Drag to reorder" style="touch-action:none;" class="w-5 h-7 flex items-center justify-center text-zinc-400 dark:text-zinc-500 cursor-grab active:cursor-grabbing shrink-0"><svg class="w-3.5 h-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="5.5" r="1.35"/><circle cx="10.5" cy="5.5" r="1.35"/><circle cx="5.5" cy="10.5" r="1.35"/><circle cx="10.5" cy="10.5" r="1.35"/></svg></button>${aIcon}<div class="min-w-0"><div class="flex items-center gap-1.5"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(a.name || a.tag)}</span>${isAct ? '<span class="text-[9px] font-medium text-ink dark:text-white">• Current</span>' : ''}</div><div class="text-[10px] font-mono text-zinc-400 truncate mt-0.5">${escapeHtml(a.tag)}</div></div></div>${confirmRem ? `<button type="button" onclick="signOutCocAccount('${escapeHtml(a.tag)}')" class="px-2.5 py-1 rounded-full bg-rose-500 text-white text-[10px] font-bold shrink-0 active:scale-95">Remove</button>` : `<button type="button" onclick="togglePendingRemoveAcct('${escapeHtml(aTag)}', event)" aria-label="Remove account" class="w-6 h-6 rounded-full bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 flex items-center justify-center shrink-0 active:scale-90 transition-transform"><span class="w-2.5 h-[2px] rounded-full bg-zinc-600 dark:bg-zinc-200"></span></button>`}</div>`;
      }
      return `<div class="px-3 py-2 flex items-center justify-between gap-2 ${isAct ? 'bg-blue-50/40 dark:bg-zinc-800/80' : ''}"><button type="button" onclick="setActiveCocAccount('${escapeHtml(a.tag)}')" class="flex items-center gap-2.5 min-w-0 flex-1 text-left active:scale-[0.99] transition-transform">${aIcon}<div class="min-w-0 flex-1"><div class="flex items-center gap-1.5"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(a.name || a.tag)}</span>${isAct ? '<span class="text-[9px] font-medium text-ink dark:text-white">• Current</span>' : ''}</div><div class="text-[10px] font-mono text-zinc-400 truncate mt-0.5">${escapeHtml(a.tag)}</div></div>${acctCnt > 0 ? `<span class="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold leading-none inline-flex items-center justify-center shrink-0 tabular-nums">${acctCnt > 99 ? '99+' : acctCnt}</span>` : ''}</button></div>`;
    }).join('');
    pane.innerHTML = `
      <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3 space-y-2">
        <div class="flex items-start justify-between gap-2">
        <div class="flex items-start gap-3 min-w-0">
          ${th > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${th}.webp" alt="TH${th}" class="w-10 h-10 object-contain shrink-0" />` : `<div class="w-11 h-11 rounded-2xl bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900 flex flex-col items-center justify-center shrink-0"><span class="text-[8px] font-bold uppercase opacity-75 leading-none">XP</span><span class="text-xs font-extrabold leading-tight">${xp > 0 ? xp : '—'}</span></div>`}
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1 min-w-0"><span class="text-sm font-extrabold text-ink dark:text-zinc-100 truncate">${escapeHtml(pd?.name || cur.name || cur.tag)}</span>${cur.verified !== false ? '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24"><path class="text-blue-600 dark:text-zinc-100" fill="currentColor" d="M19.95 8.71 Q23.4 12 19.95 15.29 Q20.06 20.06 15.29 19.95 Q12 23.4 8.71 19.95 Q3.94 20.06 4.05 15.29 Q0.6 12 4.05 8.71 Q3.94 3.94 8.71 4.05 Q12 0.6 15.29 4.05 Q20.06 3.94 19.95 8.71 Z"/><path d="M8.8 12.2l2.1 2.1 4.4-4.6" fill="none" stroke="currentColor" class="text-white dark:text-zinc-900" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : `<button type="button" onclick="document.getElementById('addAcctForm')?.classList.remove('hidden');const inp=document.getElementById('addCocInput');if(inp)inp.value='${escapeHtml(curTag)}';document.getElementById('addCocApiToken')?.focus();" class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">Verify ›</button>`}</div>
            <div class="flex flex-wrap items-center gap-2 mt-0.5 text-[11px]">
              <button type="button" onclick="copyText('${escapeHtml(cur.tag)}')" class="font-mono text-muted dark:text-zinc-400 hover:text-ink dark:hover:text-white active:scale-95 transition-transform">${escapeHtml(cur.tag)}</button>${xp > 0 ? `<span class="inline-flex items-center gap-0.5 font-mono font-bold text-ink dark:text-zinc-100" title="XP Level ${xp}"><img src="https://assets.clashk.ing/bot/icons/xp.png" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='https://assets.clashk.ing/icons/Icon_HV_XP.png';}" alt="XP" class="w-3.5 h-3.5 object-contain shrink-0" />${xp}</span>` : ''}
              ${cocUrl ? `<a href="${cocUrl}" target="_blank" rel="noopener noreferrer" title="Open in Clash of Clans" aria-label="Open in Clash of Clans" class="inline-flex items-center justify-center text-zinc-400 hover:text-amber-600 dark:hover:text-amber-300"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg></a>` : ''}<button type="button" onclick="closeSideDrawer(); viewPlayerInProfile('${escapeHtml(curTag)}', '${escapeHtml(pd?.name || cur.name || curTag)}');" class="font-semibold text-blue-600 dark:text-white hover:underline">Profile ›</button>
            </div>
            ${roleBadges ? `<div class="flex flex-wrap gap-1 mt-1.5">${roleBadges}</div>` : ''}
          </div>
        </div>
          <button type="button" onclick="openRecentNotifsPane('account', '${escapeHtml(curTag)}')" title="Inbox" aria-label="Inbox" class="relative inline-flex items-center justify-center w-8 h-8 rounded-xl text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-white active:scale-90 shrink-0 transition-colors"><svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" /></svg>${curCnt > 0 ? `<span class="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[8.5px] font-extrabold leading-none flex items-center justify-center tabular-nums">${curCnt > 99 ? '99+' : curCnt}</span>` : ''}</button>
        </div>
        <div class="grid grid-cols-2 gap-1.5 text-left tabular-nums">
          <div class="rounded-xl bg-white dark:bg-zinc-900 px-2.5 py-1.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">TH • War Stars</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100 mt-0.5">${th ? `TH${th}` : '—'} <span class="text-amber-600 dark:text-amber-400">${pd?.warStars !== undefined ? `• ${pd.warStars}★` : ''}</span></div></div>
          <button type="button" onclick="openGiveawayFromAccount('${escapeHtml(curTag)}')" class="text-left rounded-xl bg-white dark:bg-zinc-900 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/80 px-2.5 py-1.5 active:scale-[0.98]"><div class="flex items-center justify-between text-[10px] font-medium text-muted dark:text-zinc-400"><span>Giveaway Rank</span><span>›</span></div><div class="font-mono text-xs font-extrabold text-amber-700 dark:text-amber-300 mt-0.5">${rankStr}${row ? ` <span class="text-ink dark:text-zinc-100">• ${Number(row.totalPts || 0).toFixed(1)}</span>` : ''}</div></button>
          <div class="rounded-xl bg-white dark:bg-zinc-900 px-2.5 py-1.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Trophies</div><div class="font-mono text-xs font-bold text-ink dark:text-zinc-100 mt-0.5">${trophies.toLocaleString()}${pd?.bestTrophies ? ` <span class="text-[10px] text-zinc-400">(Best ${pd.bestTrophies.toLocaleString()})</span>` : ''}</div>${(league || leagueIcon) ? `<div class="flex items-center gap-1 mt-0.5 text-[10px] text-zinc-400 truncate">${leagueIcon ? `<img src="${escapeHtml(leagueIcon)}" alt="" class="w-3.5 h-3.5 shrink-0 object-contain" />` : ''}<span class="truncate">${escapeHtml(league)}</span></div>` : ''}</div>
          <div class="rounded-xl bg-white dark:bg-zinc-900 px-2.5 py-1.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Donated / Received</div><div class="font-mono text-xs font-bold text-ink dark:text-zinc-100 mt-0.5">${(m || pd) ? `${donVal.toLocaleString()} <span class="text-zinc-400">/</span> ${recVal.toLocaleString()}` : '—'}</div></div>
          <div class="rounded-xl bg-white dark:bg-zinc-900 px-2.5 py-1.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Attack / Def Wins</div><div class="font-mono text-xs font-bold text-ink dark:text-zinc-100 mt-0.5">${pd ? `${pd.attackWins ?? 0} <span class="text-zinc-400">/</span> ${pd.defenseWins ?? 0}` : '—'}</div></div>
          <div class="rounded-xl bg-white dark:bg-zinc-900 px-2.5 py-1.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">War / Raid Hits</div><div class="font-mono text-xs font-bold text-ink dark:text-zinc-100 mt-0.5">${wb ? `${wbHits}/${wbLim}` : '—'} <span class="text-zinc-400">•</span> ${rb ? `${rb.attacks ?? 0}/${rb.limit ?? 6}` : '—'}</div></div>
          ${pd ? `<div class="rounded-xl bg-white dark:bg-zinc-900 px-2.5 py-1.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Builder Base</div><div class="font-mono text-xs font-bold text-ink dark:text-zinc-100 mt-0.5">BH${pd.builderHallLevel ?? '—'} • ${(pd.builderBaseTrophies ?? 0).toLocaleString()}</div></div><div class="rounded-xl bg-white dark:bg-zinc-900 px-2.5 py-1.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Capital Gold Total</div><div class="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 mt-0.5">${(pd.clanCapitalContributions ?? 0).toLocaleString()}</div></div>` : ''}
        </div>
        ${heroHtml}
        ${vCard}
        ${vPasteBox}
      </div>
      <div id="drawerAcctsSection" class="space-y-2">
        <div class="px-1 flex items-center justify-between"><span class="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Accounts (${list.length})</span><button type="button" onclick="toggleManageAccounts()" class="text-[11px] font-bold text-blue-600 dark:text-white hover:underline active:scale-95 transition-transform">${isManageAccounts ? 'Done' : 'Manage'}</button></div>
        ${isManageAccounts ? `<button type="button" onclick="document.getElementById('addAcctForm')?.classList.toggle('hidden')" class="w-full py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70 text-[11px] font-bold text-blue-600 dark:text-white active:scale-[0.99] transition-transform">+ Add Account</button>` : ''}
        <form id="addAcctForm" onsubmit="submitAddCocAccount(event)" class="hidden rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5 space-y-2">
          <input id="addCocInput" type="text" oninput="onAddCocInput(this.value)" placeholder="Player Tag" autocomplete="off" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-xs text-ink dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-blue-500" />
          <div id="addCocSuggestions" class="hidden space-y-1 max-h-24 overflow-y-auto"></div>
          <input id="addCocApiToken" type="text" placeholder="In-game API Token" autocomplete="off" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-xs font-mono text-ink dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-blue-500" />
          <div class="px-0.5 text-[10px] text-muted dark:text-zinc-400">Settings → More Settings → API Token</div>
          <div id="addCocError" class="hidden text-[11px] font-medium text-rose-600 dark:text-rose-400"></div>
          <button id="addCocSubmitBtn" type="submit" class="w-full py-2 rounded-xl bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-[0.98]">Verify &amp; Link Account</button>
          <button type="button" onclick="addUnverifiedCocAccount('addCocInput', 'addCocError')" class="w-full py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold active:scale-[0.98]">Add #Tag Only (Verify Later)</button>
          <button type="button" onclick="startNotifCocVerify('addCocInput', 'addCocError')" class="w-full py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold active:scale-[0.98]">Open CoC &amp; Verify via Notification</button>
        </form>
        <div id="drawerAcctsList" class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60 overflow-hidden">${acctsHtml}</div>
      </div>`;
    if (pt !== null && sw) { const na = document.getElementById('drawerAcctsSection'); if (na) { const d = na.getBoundingClientRect().top - pt; if (Math.abs(d) > 2) sw.scrollTop += d; } }
    if (gentle && sw) sw.scrollTo({ top: 0, behavior: 'smooth' });
    if (gentle && pane.animate) { try { pane.animate([{ opacity: 0.65 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' }); } catch (e) {} }
  } catch (err) {
    pane.innerHTML = `<div class="rounded-2xl bg-rose-500/10 p-3.5 text-xs font-mono text-rose-400">Account load error: ${escapeHtml(err?.message || String(err))}</div>`;
  }
}

(() => {
  const pv = new URLSearchParams(window.location.search).get('pasteVillage');
  if (pv) {
    try { history.replaceState(null, '', '/'); } catch (e) {}
    window.addEventListener('DOMContentLoaded', () => setTimeout(() => { openSideDrawer(); setDrawerPage('account'); setTimeout(() => pasteVillageFromClipboard(pv), 160); }, 250));
  }
})();

const RECENT_CLANS_KEY = 'meteors_recent_clans_v1';
function getRecentClans() { try { const a = JSON.parse(localStorage.getItem(RECENT_CLANS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function saveRecentClan(d) {
  if (!d || !d.tag) return;
  const tag = String(d.tag).toUpperCase();
  const next = [{ tag, name: d.name || tag, type: 'clan', level: d.level || 0, members: d.members || 0, badge: d.badge || '' }, ...getRecentClans().filter(x => !(x.tag === tag && (x.type || 'clan') === 'clan'))].slice(0, 8);
  try { localStorage.setItem(RECENT_CLANS_KEY, JSON.stringify(next)); } catch (e) {}
  renderDrawerRecentClans();
}
function saveRecentPlayer(tag, name) {
  if (!tag) return;
  const t = String(tag).toUpperCase();
  const next = [{ tag: t, name: name || t, type: 'player' }, ...getRecentClans().filter(x => !(x.tag === t && x.type === 'player'))].slice(0, 8);
  try { localStorage.setItem(RECENT_CLANS_KEY, JSON.stringify(next)); } catch (e) {}
  renderDrawerRecentClans();
}
function clearRecentClanSearches() {
  try { localStorage.removeItem(RECENT_CLANS_KEY); } catch (e) {}
  renderDrawerRecentClans();
}
function removeRecentClan(tag, type = '') {
  const t = String(tag || '').toUpperCase();
  const next = getRecentClans().filter(x => !(x.tag === t && (!type || (x.type || 'clan') === type)));
  try { localStorage.setItem(RECENT_CLANS_KEY, JSON.stringify(next)); } catch (e) {}
  renderDrawerRecentClans();
}
function _searchLocalPlayers(q) {
  if (!q) return [];
  const map = new Map();
  const add = (tag, name, th) => {
    const t = String(tag || '').trim().toUpperCase();
    if (!t || t === '#—') return;
    const prev = map.get(t) || {};
    map.set(t, { tag: t, name: name || prev.name || t, th: th || prev.th || 0 });
  };
  const isGuest = typeof isAuthGateActive === 'function' && isAuthGateActive();
  if (!isGuest) {
    (window.clanInfoCache?.memberList || []).forEach(m => add(m.tag, m.name, m.th));
    (typeof currentRows !== 'undefined' ? currentRows : []).forEach(r => add(r.tag, r.name, 0));
    (typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : []).forEach(a => add(a.tag, a.name, a.th));
  }
  Object.values(window.viewedClanCache || {}).forEach(c => (c?.memberList || []).forEach(m => add(m.tag, m.name, m.th)));
  Object.values(window.cocPlayerDetailsCache || {}).forEach(e => { if (e?.data?.tag) add(e.data.tag, e.data.name, e.data.townHallLevel); });
  getRecentClans().filter(x => x.type === 'player').forEach(x => add(x.tag, x.name, 0));
  return Array.from(map.values()).filter(p => p.name.toLowerCase().includes(q) || p.tag.toLowerCase().includes(q)).slice(0, 5);
}
let _drawerSearchActive = false, _smartSearchBusy = false;
async function smartSearchTag(rawTag, btnEl = null) {
  const tag = '#' + String(rawTag || '').replace(/^#+/, '').replace(/[^0-9A-Z]/gi, '').toUpperCase();
  if (tag.length < 4 || _smartSearchBusy) return;
  if ((tag === '#88Q2PUGL' && !(typeof isAuthGateActive === 'function' && isAuthGateActive())) || window.viewedClanCache?.[tag]) {
    const i = document.getElementById('drawerClanSearchInput'); if (i) i.value = '';
    openClanFromSearch(tag);
    return;
  }
  const localExact = _searchLocalPlayers(tag.toLowerCase()).find(p => p.tag === tag);
  if (localExact || window.cocPlayerDetailsCache?.[tag]?.data) {
    openPlayerFromSearch(tag, localExact?.name || window.cocPlayerDetailsCache?.[tag]?.data?.name || tag);
    return;
  }
  _smartSearchBusy = true;
  const orig = btnEl ? btnEl.innerHTML : '';
  if (btnEl) btnEl.innerHTML = `<span class="font-bold text-blue-600 dark:text-white">Searching ${escapeHtml(tag)}...</span>`;
  else if (typeof showToast === 'function') showToast(`Searching ${tag}...`);
  try {
    const cr = await fetch(`${COC_VERIFY_URL}?clanTag=${encodeURIComponent(tag)}`, { cache: 'no-store' });
    const cd = cr.ok ? await cr.json().catch(() => null) : null;
    if (cd?.name) {
      if (tag === '#88Q2PUGL' && typeof isAuthGateActive === 'function' && isAuthGateActive()) { window.clanInfoCache = cd; window._guestAllowOwnClan = true; } else { window.viewedClanCache = window.viewedClanCache || {}; window.viewedClanCache[tag] = cd; }
      window.viewedClanName = cd.name;
      saveRecentClan(cd);
      const i = document.getElementById('drawerClanSearchInput'); if (i) i.value = '';
      if (typeof closeSideDrawer === 'function') closeSideDrawer();
      if (typeof viewClanInHome === 'function') viewClanInHome(tag, (typeof isAuthGateActive === 'function' && isAuthGateActive()) ? { subTab: 'clan' } : {});
      return;
    }
    if (typeof fetchCocPlayerDetails === 'function') {
      const pd = await fetchCocPlayerDetails(tag);
      if (pd?.tag) { openPlayerFromSearch(pd.tag, pd.name || pd.tag); return; }
    }
    if (typeof showToast === 'function') showToast(`No clan or player found for ${tag}`);
  } catch (e) {
    if (typeof showToast === 'function') showToast(`Could not search ${tag}`);
  } finally {
    _smartSearchBusy = false;
    if (btnEl && btnEl.isConnected) btnEl.innerHTML = orig;
  }
}
function renderDrawerSearchMode() {
  const panel = document.getElementById('drawerSearchModePanel'), mainSecs = document.getElementById('drawerMainSections'), cancelBtn = document.getElementById('drawerSearchCancelBtn');
  if (mainSecs) mainSecs.classList.toggle('hidden', _drawerSearchActive);
  if (cancelBtn) cancelBtn.classList.toggle('hidden', !_drawerSearchActive);
  if (!panel) return;
  panel.classList.toggle('hidden', !_drawerSearchActive);
  if (!_drawerSearchActive) return;
  const raw = document.getElementById('drawerClanSearchInput')?.value.trim() || '', m = raw.match(/tag=([0-9A-Z]+)/i);
  const tagCandidate = m ? m[1] : (!/\s/.test(raw) ? raw.replace(/^#+/, '').replace(/[^0-9A-Z]/gi, '') : '');
  const tag = (raw.startsWith('#') ? tagCandidate.length >= 3 : tagCandidate.length >= 4) ? ('#' + tagCandidate.toUpperCase()) : '';
  const list = getRecentClans();
  const localMatches = _searchLocalPlayers(raw.toLowerCase());
  const quickFn = /OpenPlayerProfile/i.test(raw) ? `openPlayerFromSearch('${escapeHtml(tag)}')` : (/OpenClanProfile/i.test(raw) ? `openClanFromSearch('${escapeHtml(tag)}')` : `smartSearchTag('${escapeHtml(tag)}', this)`);
  const quick = tag ? `<button type="button" onclick="${quickFn}" class="w-full rounded-2xl bg-blue-50/80 dark:bg-zinc-800/80 px-3.5 py-3 flex items-center justify-between gap-2 text-left text-xs active:scale-[0.99]"><span class="min-w-0 truncate"><span class="font-bold text-blue-600 dark:text-white">Search ${escapeHtml(tag)}</span></span><span class="text-blue-500 dark:text-white text-sm shrink-0">›</span></button>` : '';
  const matchesHtml = localMatches.length
    ? `<div class="space-y-1.5"><div class="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Players</div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60 overflow-hidden">${localMatches.map(p => `<button type="button" onclick="openPlayerFromSearch('${escapeHtml(p.tag)}', '${escapeHtml(p.name)}')" class="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-zinc-100/70 dark:hover:bg-zinc-800"><span class="inline-flex items-center gap-2 min-w-0">${p.th > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${p.th}.webp" alt="" class="w-6 h-6 object-contain shrink-0" />` : ''}<span class="font-semibold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(p.name)}</span></span><span class="font-mono text-[10.5px] text-zinc-400 shrink-0">${escapeHtml(p.tag)}</span></button>`).join('')}</div></div>`
    : '';
  const rec = list.length
    ? `<div class="space-y-1.5"><div class="px-1 flex items-center justify-between"><span class="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Recent Searches</span><button type="button" onclick="clearRecentClanSearches()" class="text-[11px] font-semibold text-zinc-400 hover:text-ink dark:hover:text-white">Clear all</button></div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60 overflow-hidden">${list.map(c => { const isPl = c.type === 'player'; const fn = isPl ? `openPlayerFromSearch('${escapeHtml(c.tag)}', '${escapeHtml(c.name)}')` : `openClanFromSearch('${escapeHtml(c.tag)}')`; return `<div class="px-3.5 py-2.5 flex items-center justify-between gap-2"><button type="button" onclick="${fn}" class="flex items-center justify-between gap-2 min-w-0 flex-1 text-left"><span class="inline-flex items-center gap-1.5 min-w-0"><span class="px-1.5 py-[1px] rounded text-[9px] font-semibold shrink-0 ${isPl ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-blue-500/10 text-blue-700 dark:text-sky-300'}">${isPl ? 'Player' : 'Clan'}</span><span class="font-semibold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(c.name)}</span></span><span class="font-mono text-[10.5px] text-zinc-400 shrink-0">${escapeHtml(c.tag)}</span></button><button type="button" onclick="removeRecentClan('${escapeHtml(c.tag)}', '${isPl ? 'player' : 'clan'}')" aria-label="Remove" class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] text-zinc-400 hover:text-rose-500 shrink-0">✕</button></div>`; }).join('')}</div></div>`
    : `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-6 text-center space-y-1"><div class="text-xs font-bold text-ink dark:text-zinc-100">No recent searches</div><div class="text-[11px] text-muted dark:text-zinc-400">Search a Clan or Player #Tag, name, or CoC link above.</div></div>`;
  panel.innerHTML = quick + matchesHtml + rec;
}
function setDrawerSearchMode(a) { _drawerSearchActive = Boolean(a); renderDrawerSearchMode(); }
function exitDrawerSearchMode() { const i = document.getElementById('drawerClanSearchInput'); if (i) { i.value = ''; i.blur(); } setDrawerSearchMode(false); }
function renderDrawerRecentClans() {
  document.getElementById('drawerRecentClans')?.classList.add('hidden');
  document.getElementById('drawerRecentClearBtn')?.classList.add('hidden');
  if (_drawerSearchActive) renderDrawerSearchMode();
}
function openClanFromSearch(tag) {
  if (typeof closeSideDrawer === 'function') closeSideDrawer();
  if (typeof viewClanInHome === 'function') viewClanInHome(tag, (typeof isAuthGateActive === 'function' && isAuthGateActive()) ? { subTab: 'clan' } : {});
}
function openPlayerFromSearch(tag, name = '') {
  const norm = '#' + String(tag || '').replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4) return;
  saveRecentPlayer(norm, name || norm);
  if (typeof fetchCocPlayerDetails === 'function') {
    fetchCocPlayerDetails(norm).then(pd => { if (pd?.name) saveRecentPlayer(norm, pd.name); });
  }
  const i = document.getElementById('drawerClanSearchInput');
  if (i) i.value = '';
  if (typeof closeSideDrawer === 'function') closeSideDrawer();
  if (typeof viewPlayerInProfile === 'function') viewPlayerInProfile(norm, name || norm);
}
function submitDrawerClanSearch(e) {
  e.preventDefault();
  const inp = document.getElementById('drawerClanSearchInput'), raw = inp?.value.trim() || '';
  const m = raw.match(/tag=([0-9A-Z]+)/i);
  const tag = '#' + String(m ? m[1] : raw).replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (/OpenPlayerProfile/i.test(raw) && tag.length >= 4) { openPlayerFromSearch(tag); return; }
  if (/OpenClanProfile/i.test(raw) && tag.length >= 4) { if (inp) inp.value = ''; openClanFromSearch(tag); return; }
  const matches = _searchLocalPlayers(raw.toLowerCase());
  const exact = matches.find(p => p.name.toLowerCase() === raw.toLowerCase() || p.tag === tag);
  if (exact) { openPlayerFromSearch(exact.tag, exact.name); return; }
  if (/\s/.test(raw) && matches.length) { openPlayerFromSearch(matches[0].tag, matches[0].name); return; }
  if (tag.length < 4) { if (typeof showToast === 'function') showToast('Enter a valid #Tag or Player name'); return; }
  smartSearchTag(tag);
}
function openClanSearchInDrawer() {
  openSideDrawer();
  setTimeout(() => document.getElementById('drawerClanSearchInput')?.focus(), 220);
}
const DISCORD_CLIENT_ID = '1582732508900892806';
const DISCORD_USER_KEY = 'meteors_discord_user_v1';
const DISCORD_OWNER_KEY = 'meteors_discord_owner_v1';
function getDiscordUser() { try { return JSON.parse(localStorage.getItem(DISCORD_USER_KEY) || 'null'); } catch (e) { return null; } }
function saveDiscordUser(u) { try { if (u) localStorage.setItem(DISCORD_USER_KEY, JSON.stringify(u)); else localStorage.removeItem(DISCORD_USER_KEY); } catch (e) {} }
function startDiscordOAuth() {
  const redir = encodeURIComponent(window.location.origin + '/');
  window.location.href = `https://discord.com/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&redirect_uri=${redir}&response_type=token&scope=identify`;
}
function injectDrawerBrand() {
  const hdr = document.getElementById('drawerMainHeader'), sw = document.getElementById('drawerSearchWrap'), form = sw?.querySelector('form');
  if (hdr && form && !hdr.contains(form)) {
    hdr.className = 'min-w-0 flex-1 flex items-center gap-2';
    form.className = 'relative flex-1 min-w-0';
    const inp = document.getElementById('drawerClanSearchInput');
    if (inp) {
      inp.placeholder = 'Search Clan or Player #Tag...';
      inp.className = 'w-full pl-3.5 pr-9 py-2 rounded-full bg-zinc-100/80 dark:bg-zinc-800/80 text-xs font-mono text-ink dark:text-zinc-100 placeholder:font-sans placeholder:text-zinc-400 focus:outline-none';
      inp.onfocus = () => setDrawerSearchMode(true);
      inp.oninput = () => { if (!_drawerSearchActive) _drawerSearchActive = true; renderDrawerSearchMode(); };
    }
    hdr.insertBefore(form, hdr.firstChild);
    if (!document.getElementById('drawerSearchCancelBtn')) {
      const cb = document.createElement('button');
      cb.id = 'drawerSearchCancelBtn'; cb.type = 'button'; cb.textContent = 'Cancel';
      cb.className = 'hidden text-xs font-semibold text-blue-600 dark:text-white shrink-0 px-1 active:scale-95';
      cb.onclick = exitDrawerSearchMode; hdr.appendChild(cb);
    }
  }
  document.getElementById('drawerBotBrand')?.remove();
  const sc = document.getElementById('drawerSyncCard'); if (sc) { sc.classList.add('hidden'); sc.hidden = true; }
  if (sw) { sw.classList.add('hidden'); sw.hidden = true; }
  const track = document.getElementById('drawerTrack');
  const mainPane = track?.firstElementChild;
  if (mainPane && mainPane.dataset.branded !== '1') {
    mainPane.dataset.branded = '1';
    mainPane.querySelectorAll('.rounded-2xl.bg-zinc-50, .rounded-2xl.dark\\:bg-zinc-800\\/60').forEach(box => {
      if (box.id === 'drawerSyncCard' || box.id === 'drawerAcctCard' || box.closest('#drawerAcctForm')) return;
      box.classList.remove('rounded-2xl', 'bg-zinc-50', 'dark:bg-zinc-800/60', 'divide-y', 'divide-line/60', 'dark:divide-zinc-700/60', 'p-3.5');
      box.classList.add('bg-transparent', 'px-1', 'py-0.5');
    });
    mainPane.querySelectorAll('#drawerMenuSection a, #drawerMenuSection button, [onclick*="openRulesModal"], [onclick*="openArchiveModal"], [onclick*="openModalEl(\'privacyModal\')"], a[href*="docs.google.com"], a[href*="discord"]').forEach(row => {
      if (row.dataset.cbNav) return;
      row.classList.remove('p-3.5', 'hover:bg-zinc-100', 'dark:hover:bg-zinc-800');
      row.classList.add('px-1', 'py-2', 'hover:opacity-75');
    });
  }
  const cp = document.getElementById('drawerAcctCountPill');
  if (cp) cp.className = cp.classList.contains('hidden') ? 'hidden' : 'text-[11px] font-semibold text-zinc-400 shrink-0';
  const dSlot = document.getElementById('drawerDiscordSlot');
  if (dSlot) dSlot.className = 'mt-1.5 flex items-center justify-between gap-2 text-[11px]';
}
async function syncWithDiscord(opts = {}) {
  const du = getDiscordUser();
  if (!opts.accessToken && (!du?.id || !du?.syncToken)) return null;
  try {
    const body = opts.accessToken
      ? { accessToken: opts.accessToken, merge: opts.merge !== false, accounts: opts.merge !== false ? getVerifiedAccountsList() : [] }
      : { discordId: du.id, syncToken: du.syncToken, merge: Boolean(opts.merge), addAccount: opts.addAccount || null, removeTag: opts.removeTag || '' };
    const r = await fetch(`${COC_VERIFY_URL}/discord/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok || !d?.ok) return null;
    saveDiscordUser({ ...d.user, syncToken: d.syncToken, syncedAt: Date.now() });
    try { localStorage.setItem(DISCORD_OWNER_KEY, d.user.id); } catch (e) {}
    if (Array.isArray(d.accounts)) {
      const clean = d.accounts.filter(x => x && x.tag).map(x => ({ tag: x.tag.toUpperCase(), name: x.name || x.tag, xp: x.xp || 0, th: x.th || 0, verifiedAt: x.verifiedAt || Date.now() }));
      saveVerifiedAccountsList(clean);
      const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
      const pick = (cur && clean.find(x => x.tag === cur.tag.toUpperCase())) || clean.find(x => x.tag === String(d.primaryTag || '').toUpperCase()) || clean[0] || null;
      if (pick) {
        localStorage.setItem(VERIFIED_COC_KEY, JSON.stringify(pick));
        localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify({ tag: pick.tag, name: pick.name }));
        if (window.verifiedTagsSet) clean.forEach(a => { if (a.verified !== false) window.verifiedTagsSet.add(a.tag); });
      } else if (!opts.merge && !clean.length) {
        localStorage.removeItem(VERIFIED_COC_KEY); localStorage.removeItem(PIN_STORAGE_KEY); localStorage.removeItem(COC_ACCOUNTS_KEY); setDrawerPage('main');
      }
      if (typeof syncAuthGateUI === 'function') syncAuthGateUI();
      if (typeof updatePinnedPlayerCard === 'function') updatePinnedPlayerCard(false);
      if (typeof refreshPinnedUiOnly === 'function') refreshPinnedUiOnly();
      syncDrawerControls();
      if (!document.getElementById('drawerAccountPane')?.classList.contains('hidden')) renderDrawerAccountPane(false);
    }
    if (!opts.silent && typeof showToast === 'function') showToast(`Synced with Discord (@${d.user.username})`);
    return d;
  } catch (e) { return null; }
}
async function handleDiscordOAuthCallback() {
  const h = window.location.hash || '';
  if (!h.includes('access_token=')) return false;
  const p = new URLSearchParams(h.slice(1)), tok = p.get('access_token');
  try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
  if (!tok) return false;
  const prevOwner = localStorage.getItem(DISCORD_OWNER_KEY) || '';
  await syncWithDiscord({ accessToken: tok, merge: !prevOwner, silent: false });
  return true;
}
function disconnectDiscord() {
  saveDiscordUser(null);
  try { localStorage.removeItem(DISCORD_OWNER_KEY); localStorage.removeItem(COC_ACCOUNTS_KEY); localStorage.removeItem(VERIFIED_COC_KEY); localStorage.removeItem(PIN_STORAGE_KEY); } catch (e) {}
  if (typeof syncAuthGateUI === 'function') syncAuthGateUI();
  syncDrawerControls();
  if (!document.getElementById('drawerAccountPane')?.classList.contains('hidden')) renderDrawerAccountPane(false);
  if (typeof showToast === 'function') showToast('Disconnected Discord sync');
}
function renderDiscordSyncSlot() {
  const anchor = document.getElementById('drawerAcctSignedIn')?.parentElement || document.getElementById('drawerAcctSignedOut')?.parentElement;
  if (!anchor) return;
  let slot = document.getElementById('drawerDiscordSlot');
  if (!slot) { slot = document.createElement('div'); slot.id = 'drawerDiscordSlot'; anchor.appendChild(slot); }
  const du = getDiscordUser();
  slot.className = 'mt-2 pt-2 border-t border-line/50 dark:border-zinc-800/70 flex items-center justify-between gap-2 text-[11px] px-0.5';
  slot.innerHTML = du?.id
    ? `<div class="min-w-0 flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span><span class="truncate">Discord: <strong class="text-ink dark:text-zinc-200">@${escapeHtml(du.username || du.globalName || 'Linked')}</strong></span></div><button type="button" onclick="disconnectDiscord()" class="text-[10px] text-zinc-400 hover:text-rose-500 px-1 shrink-0">Unlink</button>`
    : `<span class="text-zinc-500 dark:text-zinc-400 truncate">Sync accounts with Discord</span><button type="button" onclick="startDiscordOAuth()" class="px-2.5 py-1 rounded-lg bg-[#5865F2] text-white text-[10px] font-bold shrink-0 active:scale-95">Link Discord</button>`;
}
function markAllAccountsNotifsSeen() {
  const list = typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : [];
  list.forEach(a => { if (a?.tag && typeof markAccountNotifsSeen === 'function') markAccountNotifsSeen(a.tag, true); });
  if (!list.length && typeof markAccountNotifsSeen === 'function') markAccountNotifsSeen('', true);
  renderDrawerNotifPane();
}
const _origApplyAcc = applyVerifiedCocAccount;
applyVerifiedCocAccount = function (acc) {
  _origApplyAcc(acc);
  if (getDiscordUser()?.id && acc?.tag) syncWithDiscord({ addAccount: { tag: acc.tag.toUpperCase(), name: acc.name || acc.tag, xp: acc.xp || 0, th: acc.th || 0 }, silent: true });
};
const _origSignOut = signOutCocAccount;
signOutCocAccount = function (tag) {
  const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const rm = String(tag || cur?.tag || '').toUpperCase();
  _origSignOut(tag);
  if (getDiscordUser()?.id && rm) syncWithDiscord({ removeTag: rm, silent: true });
};
const _origOpenDr = openSideDrawer;
openSideDrawer = function () { _drawerSearchActive = false; _origOpenDr(); injectDrawerBrand(); renderDiscordSyncSlot(); renderDrawerSearchMode(); };

const _origSyncDr = syncDrawerControls;
syncDrawerControls = function () { _origSyncDr(); injectDrawerBrand(); renderDiscordSyncSlot(); renderDrawerRecentClans(); };
renderDrawerRecentClans();

window.refreshProgressIcons = async function () {
  window._iconBust = Date.now();
  if (typeof showToast === 'function') showToast('Refreshing icons & TH data...');
  if (typeof loadStaticCocData === 'function') { try { await loadStaticCocData(true); } catch (e) {} }
  const actTag = window.viewedProfileTag || (typeof getActiveWatchTag === 'function' ? getActiveWatchTag() : '');
  if (actTag && typeof fetchCocPlayerDetails === 'function') { try { await fetchCocPlayerDetails(actTag, true); } catch (e) {} }
  if (typeof currentMainView !== 'undefined' && currentMainView === 'home' && typeof renderClanHomeHub === 'function') {
    renderClanHomeHub(window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] }, false);
  }
  if (!document.getElementById('drawerAccountPane')?.classList.contains('hidden')) renderDrawerAccountPane(true);
  if (typeof showToast === 'function') showToast('Icons & data up to date!');
};

var _lastDeskBp = window.innerWidth >= 1024;
window.addEventListener('resize', () => {
  const d = window.innerWidth >= 1024;
  if (d !== _lastDeskBp) { _lastDeskBp = d; if (typeof syncAppNavigation === 'function') syncAppNavigation(); }
});

var _cbMenuOpen = typeof currentMainView !== 'undefined' && currentMainView === 'clanboard';
function syncDrawerClanboardMenu(isBoard, isMeteors = true) {
  if (isBoard && !window._cbPrevBoard) _cbMenuOpen = true;
  window._cbPrevBoard = Boolean(isBoard);
  const sub = document.getElementById('drawerClanboardSub');
  const chev = document.getElementById('drawerClanboardChevron');
  const btn = document.getElementById('drawerNavClanboard');
  if (sub) sub.classList.toggle('is-open', _cbMenuOpen);
  if (chev) chev.classList.toggle('rotate-180', _cbMenuOpen);
  if (btn) btn.setAttribute('aria-expanded', _cbMenuOpen ? 'true' : 'false');
  const curCb = typeof clanboardTab !== 'undefined' ? clanboardTab : 'war';
  document.querySelectorAll('#drawerClanboardSub [data-cb-nav]').forEach(el => {
    if (el.dataset.cbNav === 'cg') el.classList.toggle('hidden', !isMeteors);
    const on = isBoard && el.dataset.cbNav === curCb;
    el.className = (el.dataset.cbNav === 'cg' && !isMeteors ? 'hidden ' : '') +
      'w-full px-2 py-1 rounded-xl flex items-center justify-between text-left text-[11.5px] font-semibold transition-colors ' +
      (on ? 'bg-blue-50/90 dark:bg-zinc-800 text-blue-600 dark:text-white' : 'text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200');
    el.querySelector('.cb-sub-dot')?.classList.toggle('hidden', !on);
  });
}
function toggleDrawerClanboardMenu() {
  _cbMenuOpen = !_cbMenuOpen;
  syncDrawerClanboardMenu(typeof currentMainView !== 'undefined' && currentMainView === 'clanboard');
}

const SAVED_CLANS_KEY = 'meteors_saved_clans_v1';
function getSavedClansList() {
  try { const a = JSON.parse(localStorage.getItem(SAVED_CLANS_KEY) || '[]'); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function toggleSaveClan(d) {
  if (!d?.tag) return;
  const tag = String(d.tag).toUpperCase();
  const list = getSavedClansList();
  const exists = list.some(c => c.tag === tag);
  const next = exists ? list.filter(c => c.tag !== tag) : [...list, { tag, name: d.name || tag, badge: d.badge || '' }];
  try { localStorage.setItem(SAVED_CLANS_KEY, JSON.stringify(next)); } catch (e) {}
  if (typeof currentMainView !== 'undefined' && currentMainView === 'home' && window.clanInfoCache && typeof renderClanHomeHub === 'function') {
    renderClanHomeHub(window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanCache?.[window.viewedClanTag] ? window.viewedClanCache[window.viewedClanTag] : window.clanInfoCache, false);
  }
  if (typeof showToast === 'function') showToast(exists ? `Removed ${d.name || tag}` : `Saved ${d.name || tag} to Clans`);
}
window._clanAcctAttemptAt = window._clanAcctAttemptAt || {};
let _clanListRefreshTimer = 0;
function _scheduleClanListUiRefresh() {
  clearTimeout(_clanListRefreshTimer);
  _clanListRefreshTimer = setTimeout(() => {
    if (typeof syncDrawerControls === 'function') syncDrawerControls();
    if (typeof currentMainView !== 'undefined' && currentMainView === 'home' && window.clanInfoCache && typeof renderClanHomeHub === 'function') {
      renderClanHomeHub(window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanCache?.[window.viewedClanTag] ? window.viewedClanCache[window.viewedClanTag] : window.clanInfoCache, false);
    }
  }, 250);
}
function getDrawerClansList() {
  const map = new Map();
  const accts = typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : [];
  const ml = window.clanInfoCache?.memberList || [];
  const now = Date.now();
  let fetchIdx = 0;
  accts.forEach(a => {
    const t = String(a.tag || '').toUpperCase();
    const pd = window.cocPlayerDetailsCache?.[t]?.data;
    const inM = ml.some(m => String(m?.tag || '').toUpperCase() === t);
    if (!pd && ml.length > 0 && !inM && t && typeof fetchCocPlayerDetails === 'function' && (now - (window._clanAcctAttemptAt[t] || 0) > 60000)) {
      window._clanAcctAttemptAt[t] = now;
      const delay = 250 + (fetchIdx++) * 180;
      setTimeout(() => {
        fetchCocPlayerDetails(t).then(res => { if (res) _scheduleClanListUiRefresh(); });
      }, delay);
    }
    const cTag = (pd?.clan?.tag || (inM ? '#88Q2PUGL' : '')).toUpperCase();
    if (cTag) {
      const prev = map.get(cTag) || {
        tag: cTag,
        name: pd?.clan?.name || (cTag === '#88Q2PUGL' ? (window.clanInfoCache?.name || 'mEtEorsClashed5') : cTag),
        badge: pd?.clan?.badgeUrls?.small || (cTag === '#88Q2PUGL' ? (window.clanInfoCache?.badge || '') : ''),
        accts: [], saved: false
      };
      if (!prev.accts.includes(a.name || t)) prev.accts.push(a.name || t);
      map.set(cTag, prev);
    }
  });
  getSavedClansList().forEach(c => {
    const ct = String(c.tag || '').toUpperCase();
    if (!ct) return;
    const prev = map.get(ct) || { tag: ct, name: c.name || ct, badge: c.badge || '', accts: [], saved: true };
    prev.saved = true;
    map.set(ct, prev);
  });
  return Array.from(map.values());
}
function renderDrawerClans() {
  const box = document.getElementById('drawerClansList');
  if (!box) return;
  const clans = getDrawerClansList();
  const activeTag = typeof getActiveClanTag === 'function' ? getActiveClanTag() : '#88Q2PUGL';
  if (!clans.length) {
    box.innerHTML = '<div class="px-3.5 py-2.5 text-[11px] text-zinc-400">No clan linked yet</div>';
    return;
  }
  box.innerHTML = clans.map(c => {
    const act = c.tag === activeTag && (currentMainView === 'home' || currentMainView === 'clanboard');
    const ic = c.badge
      ? `<img src="${escapeHtml(c.badge)}" alt="" class="w-5 h-5 object-contain shrink-0" />`
      : `<span class="w-5 h-5 rounded-md bg-zinc-200 dark:bg-zinc-700 text-[9px] font-bold flex items-center justify-center shrink-0">C</span>`;
    const sub = c.accts.length ? c.accts.join(', ') : c.tag;
    return `<div class="flex items-center justify-between gap-1 ${act ? 'bg-blue-50/70 dark:bg-zinc-800' : ''}">` +
      `<button type="button" onclick="viewClanInHome('${escapeHtml(c.tag)}', { subTab: 'home' }); closeSideDrawer();" class="flex-1 min-w-0 px-3 py-2 flex items-center gap-2.5 text-left hover:bg-zinc-100/80 dark:hover:bg-zinc-800 transition-colors">` +
      `${ic}<div class="min-w-0 flex-1"><div class="text-xs font-bold truncate ${act ? 'text-blue-600 dark:text-white' : 'text-ink dark:text-zinc-100'}">${escapeHtml(c.name)}</div>` +
      `<div class="text-[10px] text-zinc-400 truncate">${escapeHtml(sub)}</div></div>` +
      `${act ? '<span class="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100 shrink-0"></span>' : ''}</button>` +
      `${c.saved && !c.accts.length ? `<button type="button" onclick="toggleSaveClan({tag:'${escapeHtml(c.tag)}',name:'${escapeHtml(c.name)}'})" class="pr-2.5 text-[10px] text-zinc-400 hover:text-rose-500">✕</button>` : ''}` +
      `</div>`;
  }).join('');
}

const CALC_BUILDINGS = [
  { id: 'air_defense', name: 'Air Defense', hps: [800,850,900,950,1000,1050,1110,1210,1300,1400,1500,1650,1750,1850,1950,2000,2150] },
  { id: 'air_sweeper', name: 'Air Sweeper', hps: [750,800,850,900,950,1000,1050] },
  { id: 'inferno', name: 'Inferno Tower', scHp: 5300, hps: [1500,1800,2100,2400,2700,3000,3300,3700,4000,4400,4800,5100] },
  { id: 'scattershot', name: 'Scattershot', hps: [3600,4200,4800,5100,5410,5600,5800] },
  { id: 'eagle', name: 'Eagle Artillery', hps: [4000,4400,4800,5200,5600,5900,6200] },
  { id: 'monolith', name: 'Monolith', scHp: 6161, hps: [4747,5050,5353,5656,5959] },
  { id: 'xbow', name: 'X-Bow', hps: [1500,1900,2300,2700,3100,3400,3700,4000,4200,4400,4700,5000,5300,5450] },
  { id: 'ricochet', name: 'Ricochet Cannon', hps: [5400,5700,6000,6100,6500] },
  { id: 'multi_archer', name: 'Multi-Archer Tower', hps: [5000,5200,5400,5500,5900] },
  { id: 'multi_gear', name: 'Multi-Gear Tower', hps: [4000,4200,4350,4700] },
  { id: 'firespitter', name: 'Firespitter', scHp: 5550, hps: [4500,5000,5300] },
  { id: 'revenge', name: 'Revenge Tower', scHp: 6300, hps: [5800,6200] },
  { id: 'super_wiz', name: 'Super Wizard Tower', scHp: 6450, hps: [6000,6300] },
  { id: 'spiky', name: 'Spiky Tower', hps: [5959,6363] },
  { id: 'firecracker', name: 'Firecracker Tower', hps: [6500,6700] },
  { id: 'spell_tower', name: 'Spell Tower', hps: [2500,2800,3100,3200] },
  { id: 'cc', name: 'Clan Castle', zapImmune: true, hps: [1000,1400,2000,2600,3000,3400,4000,4400,4800,5200,5400,5600,5800,6000,6200] },
  { id: 'th', name: 'Town Hall', zapImmune: true, hps: [400,800,1600,2000,2400,2800,3300,3900,4600,5500,6800,7500,8200,8900,9600,10000,10400,10800,11200] },
  { id: 'custom', name: 'Custom HP', isCustom: true, hps: [5000] }
];
const CALC_EQ_GEAR = [
  { id: 'giant_arrow', minTh: 8, apiName: 'Giant Arrow', name: 'Giant Arrow', slug: 'giant_arrow', dmg: [750,750,850,850,850,1000,1000,1000,1100,1100,1100,1200,1200,1200,1350,1350,1350,1500] },
  { id: 'rocket_backpack', minTh: 15, apiName: 'Rocket Backpack', name: 'Rocket Backpack', slug: 'rocket_backpack', dmg: [575,575,750,750,750,950,950,950,1125,1125,1125,1325,1325,1325,1500,1500,1500,1700,1700,1700,1875,1875,1875,2050,2050,2050,2150] },
  { id: 'fireball', minTh: 11, apiName: 'Fireball', name: 'Fireball', slug: 'fireball', dmg: [1500,1500,1700,1700,1800,1950,1950,2050,2200,2200,2350,2650,2650,2750,3100,3100,3250,3400,3400,3500,3650,3650,3750,3900,3900,3950,4100] },
  { id: 'spiky_ball', minTh: 8, apiName: 'Spiky Ball', name: 'Spiky Ball', slug: 'spiky_ball', dmg: [1000,1000,1250,1250,1250,1500,1500,1500,1750,1750,1750,2000,2000,2000,2250,2250,2250,2500,2500,2500,2750,2750,2750,3000,3000,3000,3250] },
  { id: 'seeking_shield', minTh: 13, apiName: 'Seeking Shield', name: 'Seeking Shield', slug: 'seeking_shield', dmg: [1000,1000,1250,1250,1250,1500,1500,1500,1750,1750,1750,2000,2000,2000,2250,2250,2250,2500] },
  { id: 'flame_blower', minTh: 15, apiName: 'Flame Blower', name: 'Flame Blower', slug: 'flame_blower', dmg: [1300,1300,1375,1375,1375,1500,1500,1500,1750,1750,1750,2000,2000,2000,2250,2250,2250,2500] }
];
const CALC_ZAP_DMG = [150,180,210,240,270,320,400,480,560,600,640,680,720,760];
const CALC_EQ_PCT = [14,17,21,25,29];
const CALC_TH_MAPS = {
  air_defense:[[1,1],[4,2],[5,3],[6,4],[7,5],[8,6],[9,7],[10,8],[11,9],[12,10],[13,11],[14,12],[15,13],[16,14],[17,15],[18,16],[19,17]],
  air_sweeper:[[1,1],[6,2],[7,3],[8,4],[9,5],[10,6],[11,7]], inferno:[[1,1],[10,3],[11,5],[12,6],[13,7],[14,8],[15,9],[16,10],[17,11],[19,12]],
  scattershot:[[1,1],[13,2],[14,3],[15,4],[16,5],[17,6],[18,7]], eagle:[[1,1],[11,2],[12,3],[13,4],[14,5],[15,6],[16,7]],
  monolith:[[1,1],[15,2],[16,3],[17,4],[18,5]], xbow:[[1,1],[9,3],[10,4],[11,5],[12,6],[13,8],[14,9],[15,10],[16,11],[17,12],[18,13],[19,14]],
  ricochet:[[1,1],[16,2],[17,3],[18,4],[19,5]], multi_archer:[[1,1],[16,2],[17,3],[18,4],[19,5]], multi_gear:[[1,1],[17,2],[18,3],[19,4]],
  firespitter:[[1,1],[17,2],[18,3]], revenge:[[1,1],[18,2]], super_wiz:[[1,1],[18,2]], spiky:[[1,1],[19,2]], firecracker:[[1,1],[19,2]],
  spell_tower:[[1,1],[15,3],[18,4]], cc:[[1,1],[4,2],[6,3],[8,4],[9,5],[10,6],[11,7],[12,8],[13,9],[14,10],[15,11],[16,12],[17,13],[18,14],[19,15]]
};
const CALC_ORE_STEPS = [[0,0,0],[120,0,0],[240,20,0],[400,0,0],[600,0,0],[840,100,0],[1120,0,0],[1440,0,0],[1800,200,10],[1900,0,0],[2000,0,0],[2100,400,20],[2200,0,0],[2300,0,0],[2400,600,30],[2500,0,0],[2600,0,0],[2700,600,50],[2800,0,0],[2900,0,0],[3000,600,100],[3100,0,0],[3200,0,0],[3300,600,120],[3400,0,0],[3500,0,0],[3600,600,150]];
let _calcState = null, _calcLastWidths = { g: 0, z: 0, q: 0 };
let _scAnimPhase = 'off', _scAnimTimer = null, _scPourRaf = null, _scAnimHp = null, _scPourRem = 0;
function _scBoltsSvg(on, cls = 'w-3.5 h-3.5') {
  return `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="${on ? '#38bdf8' : 'currentColor'}"><path d="M9.5 2L3.5 12.5h4L6 22l6.5-11h-4L9.5 2zm8 0L11.5 12.5h4L14 22l6.5-11h-4L17.5 2z"/></svg>`;
}
function _getCalcAcctPd() {
  const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const tag = String(cur?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase();
  const pd = tag ? window.cocPlayerDetailsCache?.[tag]?.data || null : null;
  return { tag, pd, th: Number(pd?.townHallLevel || cur?.th || 0) || 19 };
}
function _calcDefaultBldLvl(b, th) {
  if (!b || b.isCustom) return 1;
  if (b.id === 'th') return Math.max(1, Math.min(b.hps.length, th || b.hps.length));
  const st = typeof _lookupAsset === 'function' ? _lookupAsset(0, b.name, 'Defense', 1) : null;
  const stLv = (st?.thMap?.length && th > 0 && typeof _maxForHall === 'function') ? _maxForHall(st, th) : 0;
  if (stLv > 0 && stLv <= b.hps.length) return stLv;
  let fb = 1; for (const [req, lv] of (CALC_TH_MAPS[b.id] || [])) if (req <= th && lv > fb) fb = lv;
  return Math.max(1, Math.min(b.hps.length, fb));
}
function _calcEqPctSum(eqLvl, eqCnt) {
  const base = CALC_EQ_PCT[Math.max(1, Math.min(CALC_EQ_PCT.length, eqLvl || 1)) - 1];
  let sum = 0; for (let i = 1; i <= Math.min(4, eqCnt || 0); i++) sum += base / (2 * i - 1);
  return Math.min(100, sum);
}
function _calcOreCost(isEpic, fromLv, toLv) {
  let shiny = 0, glowy = 0, starry = 0;
  for (let lv = fromLv + 1; lv <= toLv; lv++) { const st = CALC_ORE_STEPS[lv - 1] || [0,0,0]; shiny += st[0]; glowy += st[1]; if (isEpic) starry += st[2]; }
  return { shiny, glowy, starry, weight: shiny + glowy * 15 + starry * 150 };
}
function _fmtOreParts(o) { return [o.shiny ? `${o.shiny.toLocaleString()} Shiny` : '', o.glowy ? `${o.glowy.toLocaleString()} Glowy` : '', o.starry ? `${o.starry.toLocaleString()} Starry` : ''].filter(Boolean).join(' • '); }
const CALC_ORE_ICONS = {'shiny': 'https://assets.clashk.ing/resources/shiny_ore.webp', 'glowy': 'https://assets.clashk.ing/resources/glowy_ore.webp', 'starry': 'https://assets.clashk.ing/resources/starry_ore.webp'};
function _fmtOreHtml(o) {
  const mk = (k, lbl, v) => v ? `<span class="inline-flex items-center gap-1"><img src="${CALC_ORE_ICONS[k]}" alt="${lbl}" onerror="this.style.display='none';this.nextElementSibling.classList.remove('hidden')" class="w-3.5 h-3.5 object-contain shrink-0" /><span class="hidden text-[9.5px] opacity-75">${lbl}</span><span>${v.toLocaleString()}</span></span>` : '';
  return [mk('shiny', 'Shiny', o.shiny), mk('glowy', 'Glowy', o.glowy), mk('starry', 'Starry', o.starry)].filter(Boolean).join('<span class="opacity-40">•</span>');
}
const _ZAP_TH_CAPS = {5:4,6:4,7:4,8:5,9:6,10:7,11:8,12:9,13:9,14:9,15:10,16:11,17:12,18:13,19:14};
const _OWN_SPELL_CAPS = {5:2,6:4,7:6,8:7,9:9};
const _CC_SPELL_CAPS = {8:1,9:1,10:1,11:2,12:2,13:2,14:3,15:3,16:3,17:3,18:4,19:4};
function _calcSpellCaps(th) {
  const h = Number(th) || 19, own = h >= 10 ? 11 : (_OWN_SPELL_CAPS[h] || 0), cc = h >= 18 ? 4 : (_CC_SPELL_CAPS[h] || 0);
  return { own, cc, total: own + cc };
}
function _calcThCaps(th) {
  const h = Number(th) || 19;
  return {
    zap: _ZAP_TH_CAPS[h] || (h >= 19 ? 14 : 4),
    eq: h >= 11 ? 5 : (h === 10 ? 4 : (h === 9 ? 3 : 2)),
    eqMax: isEp => isEp ? (h >= 16 ? 27 : (h >= 15 ? 24 : (h >= 14 ? 21 : (h >= 12 ? 18 : (h >= 10 ? 15 : 12))))) : (h >= 14 ? 18 : (h >= 12 ? 15 : (h >= 10 ? 12 : 9)))
  };
}
function _initCalcStateFromPd(pd, keepTarget = false) {
  const baseEqLvls = {}, eqLvls = {}, pr = _calcState, th = Number(pd?.townHallLevel || 0) || 19;
  const swAcct = Boolean(pr && pr.acctTag !== (pd?.tag || ''));
  const eqOn = (keepTarget && pr && !swAcct) ? { ...pr.eqOn } : { giant_arrow: true };
  CALC_EQ_GEAR.forEach(g => {
    const f = (pd?.heroEquipment || []).find(x => x.name === g.apiName);
    const lv = f ? Math.max(1, Math.min(g.dmg.length, f.level || 1)) : (pd ? 1 : g.dmg.length);
    baseEqLvls[g.id] = lv; eqLvls[g.id] = lv;
    if (g.minTh > th) eqOn[g.id] = false;
  });
  const za = (pd?.spells || []).find(x => x.name === 'Lightning Spell'), ea = (pd?.spells || []).find(x => x.name === 'Earthquake Spell');
  const baseZapLvl = za ? Math.max(1, Math.min(CALC_ZAP_DMG.length, za.level || 1)) : (pd ? 1 : CALC_ZAP_DMG.length);
  const baseEqLvl = ea ? Math.max(1, Math.min(CALC_EQ_PCT.length, ea.level || 1)) : (pd ? 1 : CALC_EQ_PCT.length);
  const bId = keepTarget && pr ? pr.bId : 'air_defense', b = CALC_BUILDINGS.find(x => x.id === bId) || CALC_BUILDINGS[0], man = keepTarget && pr && pr.bLvlManual && !swAcct;
  _calcState = {
    acctTag: pd?.tag || '', th, mode: keepTarget && pr ? pr.mode : 'manual', autoMode: keepTarget && pr ? (pr.autoMode || 'default') : 'default',
    bId, bLvl: man ? pr.bLvl : _calcDefaultBldLvl(b, th), bLvlManual: Boolean(man), supercharge: keepTarget && pr && !swAcct ? Boolean(pr.supercharge) : false, customHp: keepTarget && pr ? pr.customHp : 5000,
    eqOn, eqLvls, baseEqLvls, zapCnt: keepTarget && pr ? pr.zapCnt : 0, zapLvl: baseZapLvl, baseZapLvl,
    eqCnt: keepTarget && pr ? pr.eqCnt : 0, eqLvl: baseEqLvl, baseEqLvl, autoZap: keepTarget && pr ? Boolean(pr.autoZap) : false, autoEq: keepTarget && pr ? Boolean(pr.autoEq) : false
  };
}
function _findBestSpells(hp, gearDmg, zLv, qLv, allowZ, allowQ, maxTotal = 15) {
  let best = null, maxFail = { z: 0, q: 0, zDmg: 0, qDmg: 0, tot: -1 };
  const maxQ = allowQ ? Math.min(4, maxTotal) : 0, maxZ = allowZ ? Math.min(15, maxTotal) : 0;
  const zPer = CALC_ZAP_DMG[Math.max(1, Math.min(CALC_ZAP_DMG.length, zLv)) - 1];
  for (let q = 0; q <= maxQ; q++) {
    const qDmg = Math.round(hp * (_calcEqPctSum(qLv, q) / 100)), zLim = Math.min(maxZ, maxTotal - q);
    for (let z = 0; z <= zLim; z++) {
      const zDmg = z * zPer, tot = qDmg + zDmg;
      if (tot > maxFail.tot) maxFail = { z, q, zDmg, qDmg, tot };
      if (gearDmg + tot >= hp) { const cost = z + q; if (!best || cost < best.cost || (cost === best.cost && q > best.q)) best = { ok: true, z, q, zDmg, qDmg, cost }; break; }
    }
  }
  return best || { ok: false, z: maxFail.z, q: maxFail.q, zDmg: maxFail.zDmg, qDmg: maxFail.qDmg, cost: maxFail.z + maxFail.q };
}
function _findMinOreUpgrade(bId, gearList, baseLvls, targetHp, th = 19) {
  if (targetHp <= 0) return { ok: true, lvls: { ...baseLvls }, dmg: 0, shiny: 0, glowy: 0, starry: 0, lvlUps: 0 };
  if (!gearList.length) return { ok: false, lvls: {}, dmg: 0, shiny: 0, glowy: 0, starry: 0, lvlUps: 0 };
  const caps = _calcThCaps(th), dmgOf = (g, lv) => g.dmg[lv - 1] * (g.id === 'giant_arrow' && bId === 'air_defense' ? 2 : 1);
  const capOf = g => Math.min(g.dmg.length, Math.max(baseLvls[g.id] || 1, caps.eqMax(g.dmg.length > 18)));
  if (gearList.length <= 3) {
    let best = null;
    const dfs = (i, dSum, sh, gl, st, wt, ups, ch) => {
      if (best && wt >= best.wt) return;
      if (dSum >= targetHp) { best = { ok: true, lvls: { ...ch }, dmg: dSum, shiny: sh, glowy: gl, starry: st, wt, lvlUps: ups }; return; }
      if (i >= gearList.length) return;
      const g = gearList[i], bLv = baseLvls[g.id] || 1, mLv = capOf(g), isEp = g.dmg.length > 18; let prevD = -1;
      for (let lv = bLv; lv <= mLv; lv++) {
        const d = dmgOf(g, lv); if (lv > bLv && d === prevD) continue; prevD = d;
        const o = _calcOreCost(isEp, bLv, lv); ch[g.id] = lv;
        dfs(i + 1, dSum + d, sh + o.shiny, gl + o.glowy, st + o.starry, wt + o.weight, ups + (lv - bLv), ch);
      }
    };
    dfs(0, 0, 0, 0, 0, 0, 0, { ...baseLvls });
    if (best) return best;
  } else {
    const lvs = { ...baseLvls }; gearList.forEach(g => { lvs[g.id] = baseLvls[g.id] || 1; });
    const sumD = () => gearList.reduce((s, g) => s + dmgOf(g, lvs[g.id]), 0);
    while (sumD() < targetHp) {
      let pick = null;
      gearList.forEach(g => {
        const cur = lvs[g.id], curD = dmgOf(g, cur), mLv = capOf(g), isEp = g.dmg.length > 18;
        for (let nx = cur + 1; nx <= mLv; nx++) {
          const gain = dmgOf(g, nx) - curD; if (gain <= 0) continue;
          const sc = gain / Math.max(1, _calcOreCost(isEp, cur, nx).weight);
          if (!pick || sc > pick.sc) pick = { id: g.id, nx, sc }; break;
        }
      });
      if (!pick) break; lvs[pick.id] = pick.nx;
    }
    if (sumD() >= targetHp) {
      let sh = 0, gl = 0, st = 0, ups = 0;
      gearList.forEach(g => { const o = _calcOreCost(g.dmg.length > 18, baseLvls[g.id] || 1, lvs[g.id]); sh += o.shiny; gl += o.glowy; st += o.starry; ups += lvs[g.id] - (baseLvls[g.id] || 1); });
      return { ok: true, lvls: lvs, dmg: sumD(), shiny: sh, glowy: gl, starry: st, lvlUps: ups };
    }
  }
  const maxLvs = { ...baseLvls }; let mD = 0, sh = 0, gl = 0, st = 0, ups = 0;
  gearList.forEach(g => { const mLv = capOf(g); maxLvs[g.id] = mLv; mD += dmgOf(g, mLv); const o = _calcOreCost(g.dmg.length > 18, baseLvls[g.id] || 1, mLv); sh += o.shiny; gl += o.glowy; st += o.starry; ups += mLv - (baseLvls[g.id] || 1); });
  return { ok: false, lvls: maxLvs, dmg: mD, shiny: sh, glowy: gl, starry: st, lvlUps: ups };
}
function _findSpellUpgrade(hp, gearDmg, zBase, qBase, zCap, qCap, allowZ, allowQ, maxCost) {
  let best = null;
  for (let zLv = zBase; zLv <= (allowZ ? zCap : zBase); zLv++) {
    for (let qLv = qBase; qLv <= (allowQ ? qCap : qBase); qLv++) {
      const sp = _findBestSpells(hp, gearDmg, zLv, qLv, allowZ, allowQ);
      if (!sp.ok || sp.cost > maxCost) continue;
      const ups = (zLv - zBase) + (qLv - qBase);
      if (!best || sp.cost < best.sp.cost || (sp.cost === best.sp.cost && ups < best.ups)) best = { zLv, qLv, sp, ups };
    }
  }
  return best;
}
function _solveAutoPlan(b, hp, modeOverride = _calcState.autoMode) {
  const th = _calcState.th || 19, caps = _calcThCaps(th), spCaps = _calcSpellCaps(th), maxSp = spCaps.total;
  const gearList = CALC_EQ_GEAR.filter(g => g.minTh <= th && _calcState.eqOn[g.id]), baseLvls = _calcState.baseEqLvls || _calcState.eqLvls;
  const allowZ = Boolean(_calcState.autoZap) && !b.zapImmune, allowQ = Boolean(_calcState.autoEq);
  const zLv = _calcState.baseZapLvl || _calcState.zapLvl, qLv = Math.min(5, _calcState.baseEqLvl || _calcState.eqLvl);
  const zCap = Math.max(zLv, caps.zap), qCap = Math.max(qLv, caps.eq);
  const dmgOf = (g, lv) => g.dmg[lv - 1] * (g.id === 'giant_arrow' && b.id === 'air_defense' ? 2 : 1);
  const curGearDmg = gearList.reduce((s, g) => s + dmgOf(g, baseLvls[g.id] || 1), 0);
  if (!gearList.length && !allowZ && !allowQ) return { status: 'empty', lvls: { ...baseLvls }, z: 0, q: 0, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: '' };
  if (curGearDmg >= hp && gearList.length) return { status: 'no_spells', lvls: { ...baseLvls }, z: 0, q: 0, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: 'Current equipment destroys it alone — no need for spells!' };
  if (modeOverride === 'efficient') {
    let maxGearDmg = 0;
    gearList.forEach(g => { maxGearDmg += dmgOf(g, Math.min(g.dmg.length, Math.max(baseLvls[g.id] || 1, caps.eqMax(g.dmg.length > 18)))); });
    const bestCap = _findBestSpells(hp, maxGearDmg, zCap, qCap, allowZ, allowQ, maxSp);
    if (bestCap.ok) {
      const minC = bestCap.cost;
      const spCurMin = _findSpellUpgrade(hp, curGearDmg, zLv, qLv, zCap, qCap, allowZ, allowQ, minC);
      if (spCurMin && spCurMin.sp.cost === minC) {
        const upSp = [spCurMin.zLv > zLv ? `Zap Lv.${zLv}→${spCurMin.zLv}` : '', spCurMin.qLv > qLv ? `EQ Lv.${qLv}→${spCurMin.qLv}` : ''].filter(Boolean).join(' + ');
        if (upSp) return { status: 'upgrade_sp', lvls: { ...baseLvls }, z: spCurMin.sp.z, q: spCurMin.sp.q, zLv: spCurMin.zLv, qLv: spCurMin.qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: `Efficient TH${th} min spells: ${upSp}` };
        return { status: minC === 0 ? 'no_spells' : (gearList.length ? 'cur_with_spells' : 'spells_only'), lvls: { ...baseLvls }, z: spCurMin.sp.z, q: spCurMin.sp.q, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: minC === 0 ? 'Already destroys it with 0 spells!' : `Already at TH${th} minimum spell count` };
      }
      let maxS = 0;
      for (let q = 0; q <= (allowQ ? Math.min(4, minC) : 0); q++) { const z = allowZ ? Math.min(maxSp, minC - q) : 0; maxS = Math.max(maxS, Math.round(hp * (_calcEqPctSum(qCap, q) / 100)) + z * CALC_ZAP_DMG[zCap - 1]); }
      const upEff = _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - maxS), th);
      if (upEff.ok) {
        const spFin = _findSpellUpgrade(hp, upEff.dmg, zLv, qLv, zCap, qCap, allowZ, allowQ, minC) || { zLv: zCap, qLv: qCap, sp: bestCap };
        const upSp = [spFin.zLv > zLv ? `Zap Lv.${zLv}→${spFin.zLv}` : '', spFin.qLv > qLv ? `EQ Lv.${qLv}→${spFin.qLv}` : ''].filter(Boolean).join(' + ');
        return { status: 'upgrade_eq', lvls: upEff.lvls, z: spFin.sp.z, q: spFin.sp.q, zLv: spFin.zLv, qLv: spFin.qLv, lvlUps: upEff.lvlUps, ore: { shiny: upEff.shiny, glowy: upEff.glowy, starry: upEff.starry }, tip: minC === 0 ? 'Upgraded within TH cap — no need for spells!' : `Efficient TH${th} min spells${upSp ? ` (${upSp})` : ''}` };
      }
    }
  }
  const spCur = _findBestSpells(hp, curGearDmg, zLv, qLv, allowZ, allowQ, maxSp);
  if (spCur.ok) {
    const fmtSaved = (cur, nxt) => {
      if (nxt.z === 0 && nxt.q === 0) return 'to need 0 spells';
      const txt = [nxt.z ? `${nxt.z}× Zap` : '', nxt.q ? `${nxt.q}× EQ` : ''].filter(Boolean).join(' + ');
      return `for ${nxt.cost} spell${nxt.cost > 1 ? 's' : ''} (${cur.cost}→${nxt.cost}: ${txt})`;
    };
    const tips = [], spUp = _findSpellUpgrade(hp, curGearDmg, zLv, qLv, zCap, qCap, allowZ, allowQ, Math.min(maxSp, spCur.cost - 1));
    if (spUp) {
      const spTxt = [spUp.zLv > zLv ? `Zap Lv.${zLv}→${spUp.zLv}` : '', spUp.qLv > qLv ? `EQ Lv.${qLv}→${spUp.qLv}` : ''].filter(Boolean).join(' + ');
      tips.push(`Upgrade ${spTxt} (TH${th} cap) ${fmtSaved(spCur, spUp.sp)}`);
    }
    let altUp = null;
    if (gearList.length) {
      const up0 = _findMinOreUpgrade(b.id, gearList, baseLvls, hp, th);
      if (up0.ok && up0.lvlUps > 0) altUp = { lvls: up0.lvls, ore: up0, goal: 'to need 0 spells' };
      else if (spCur.cost > 1) {
        for (let tc = 1; tc < spCur.cost; tc++) {
          let bestS = 0;
          for (let q = 0; q <= (allowQ ? Math.min(4, tc) : 0); q++) { const z = allowZ ? Math.min(maxSp, tc - q) : 0; bestS = Math.max(bestS, Math.round(hp * (_calcEqPctSum(qLv, q) / 100)) + z * CALC_ZAP_DMG[zLv - 1]); }
          const upL = _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - bestS), th);
          if (upL.ok && upL.lvlUps > 0) { const spAlt = _findBestSpells(hp, upL.dmg, zLv, qLv, allowZ, allowQ, maxSp); altUp = { lvls: upL.lvls, ore: upL, goal: fmtSaved(spCur, spAlt) }; break; }
        }
      }
    }
    return { status: gearList.length ? 'cur_with_spells' : 'spells_only', lvls: { ...baseLvls }, z: spCur.z, q: spCur.q, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: tips.join(' • '), altUp };
  }
  const spUpOnly = _findSpellUpgrade(hp, curGearDmg, zLv, qLv, zCap, qCap, allowZ, allowQ, maxSp);
  if (spUpOnly) {
    const spTxt = [spUpOnly.zLv > zLv ? `Zap Lv.${zLv}→${spUpOnly.zLv}` : '', spUpOnly.qLv > qLv ? `EQ Lv.${qLv}→${spUpOnly.qLv}` : ''].filter(Boolean).join(' + ');
    return { status: 'upgrade_sp', lvls: { ...baseLvls }, z: spUpOnly.sp.z, q: spUpOnly.sp.q, zLv: spUpOnly.zLv, qLv: spUpOnly.qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: `Adjusted within TH${th} cap: ${spTxt}` };
  }
  const spCap = _findBestSpells(hp, curGearDmg, zCap, qCap, allowZ, allowQ, maxSp);
  const upCur = _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - spCur.zDmg - spCur.qDmg), th);
  const upCap = upCur.ok ? upCur : _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - spCap.zDmg - spCap.qDmg), th);
  if (upCap.ok) {
    const spFin = _findSpellUpgrade(hp, upCap.dmg, zLv, qLv, zCap, qCap, allowZ, allowQ, maxSp) || { zLv, qLv, sp: _findBestSpells(hp, upCap.dmg, zLv, qLv, allowZ, allowQ, maxSp) };
    return { status: 'upgrade_eq', lvls: upCap.lvls, z: spFin.sp.z, q: spFin.sp.q, zLv: spFin.zLv, qLv: spFin.qLv, lvlUps: upCap.lvlUps, ore: { shiny: upCap.shiny, glowy: upCap.glowy, starry: upCap.starry }, tip: spFin.sp.cost === 0 && (allowZ || allowQ) ? 'No need for spells at this level!' : `Capped at TH${th} max levels` };
  }
  return { status: 'impossible', lvls: upCap.lvls, z: spCap.z, q: spCap.q, zLv: zCap, qLv: qCap, lvlUps: upCap.lvlUps, ore: { shiny: upCap.shiny, glowy: upCap.glowy, starry: upCap.starry }, tip: b.zapImmune && _calcState.autoZap && !allowQ && !gearList.length ? 'Target is Zap-immune — tap Equipment or Earthquake' : `Not enough at TH${th} cap (${maxSp} spells max) — add Equipment or Spells` };
}
function _calcOutcome() {
  const b = CALC_BUILDINGS.find(x => x.id === _calcState.bId) || CALC_BUILDINGS[0];
  const bLvl = Math.max(1, Math.min(b.hps.length, _calcState.bLvl || b.hps.length));
  const hasSc = Boolean(b.scHp && bLvl === b.hps.length), scOn = hasSc && Boolean(_calcState.supercharge);
  const _baseHp = b.isCustom ? Math.max(1, Math.min(999999, Number(_calcState.customHp) || 1)) : (scOn ? b.scHp : b.hps[bLvl - 1]);
  const hp = (!b.isCustom && _scAnimHp !== null) ? _scAnimHp : _baseHp;
  const isAuto = _calcState.mode === 'auto', plan = isAuto ? _solveAutoPlan(b, hp) : null;
  const effEqLvls = isAuto ? plan.lvls : _calcState.eqLvls, zapLvl = isAuto ? (plan.zLv || _calcState.baseZapLvl || _calcState.zapLvl) : _calcState.zapLvl, zapCnt = isAuto ? plan.z : _calcState.zapCnt;
  const eqLvl = isAuto ? Math.min(5, plan.qLv || _calcState.baseEqLvl || _calcState.eqLvl) : _calcState.eqLvl, eqCnt = isAuto ? plan.q : _calcState.eqCnt;
  let gearDmg = 0;
  CALC_EQ_GEAR.forEach(g => { if (g.minTh <= (_calcState.th || 19) && _calcState.eqOn[g.id]) gearDmg += g.dmg[Math.max(1, Math.min(g.dmg.length, effEqLvls[g.id] || 1)) - 1] * (g.id === 'giant_arrow' && b.id === 'air_defense' ? 2 : 1); });
  const zapPer = CALC_ZAP_DMG[Math.max(1, Math.min(CALC_ZAP_DMG.length, zapLvl)) - 1], zapDmg = b.zapImmune ? 0 : (zapCnt * zapPer);
  const eqPctSum = _calcEqPctSum(eqLvl, eqCnt), eqDmg = Math.round(hp * (eqPctSum / 100)), totalDmg = gearDmg + zapDmg + eqDmg;
  return { b, bLvl, hasSc, scOn, hp, isAuto, plan, effEqLvls, gearDmg, zapLvl, zapCnt, zapPer, zapDmg, eqLvl, eqCnt, eqPctSum, eqDmg, totalDmg, rem: Math.max(0, hp - totalDmg), killed: totalDmg >= hp, pct: hp > 0 ? Math.min(100, Math.round((totalDmg / hp) * 100)) : 0 };
}
function _calcBldIconHtml(b, lv, cls) {
  if (b.isCustom) return `<svg class="${cls} text-zinc-400 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18m9-9H3"/></svg>`;
  const urls = typeof _buildIconUrls === 'function' ? _buildIconUrls(0, b.name, 'Defense', lv) : [`https://assets.clashk.ing/buildings/home-village/${_slugAsset(b.name)}/level_${lv}.webp`];
  const fb = "var f=this.dataset.fb?this.dataset.fb.split('|'):[];if(f.length){var n=f.shift();this.dataset.fb=f.join('|');this.src=n;}else{this.style.display='none';}";
  return `<img src="${escapeHtml(urls[0])}" data-fb="${escapeHtml(urls.slice(1).join('|'))}" alt="" onerror="${fb}" class="${cls} object-contain shrink-0" />`;
}
function calcSetAutoMode(m) { if (_calcState && _calcState.autoMode !== m) { _calcState.autoMode = m; renderBreakCalcPage(false); } }
function calcSetMode(mode) {
  if (!_calcState || _calcState.mode === mode) return;
  if (mode === 'auto') { _calcState.autoZap = _calcState.zapCnt > 0 || _calcState.autoZap; _calcState.autoEq = _calcState.eqCnt > 0 || _calcState.autoEq; }
  _calcState.mode = mode; renderBreakCalcPage(false);
}
function calcToggleAutoSpell(w) { if (_calcState) { if (w === 'zap') _calcState.autoZap = !_calcState.autoZap; if (w === 'eq') _calcState.autoEq = !_calcState.autoEq; renderBreakCalcPage(false); } }
function calcSelectBuilding(id) {
  clearTimeout(_scAnimTimer); cancelAnimationFrame(_scPourRaf); _scAnimPhase = 'off'; _scAnimHp = null; _scPourRem = 0;
  const b = CALC_BUILDINGS.find(x => x.id === id) || CALC_BUILDINGS[0], { th } = _getCalcAcctPd();
  _calcState.bId = b.id; _calcState.bLvl = _calcDefaultBldLvl(b, th); _calcState.bLvlManual = false; _calcState.supercharge = false;
  renderBreakCalcPage(false);
}
function calcToggleGear(id) { _calcState.eqOn[id] = !_calcState.eqOn[id]; renderBreakCalcPage(false); }
function calcToggleSupercharge() {
  const b = CALC_BUILDINGS.find(x => x.id === _calcState?.bId);
  if (!b || !b.scHp) return;
  clearTimeout(_scAnimTimer); cancelAnimationFrame(_scPourRaf);
  const baseHp = b.hps[b.hps.length - 1], diff = Math.max(0, b.scHp - baseHp);
  const prevHp = _scAnimHp !== null ? _scAnimHp : (_calcState.supercharge ? b.scHp : baseHp);
  _calcState.supercharge = !_calcState.supercharge;
  const targetHp = _calcState.supercharge ? b.scHp : baseHp, dur = _calcState.supercharge ? 620 : 420, t0 = performance.now();
  _scAnimPhase = _calcState.supercharge ? 'added' : 'off';
  const btn = document.getElementById('calcScBtn');
  if (btn?.animate) btn.animate([{ transform: 'scale(0.86)', opacity: 0.65 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(0.22,1,0.36,1)' });
  const step = (now) => {
    const raw = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - raw, 3);
    _scAnimHp = Math.round(prevHp + (targetHp - prevHp) * e);
    _scPourRem = _calcState.supercharge ? Math.max(0, Math.round(diff * (1 - e))) : 0;
    updateBreakCalcResultsOnly();
    if (raw < 1) { _scPourRaf = requestAnimationFrame(step); return; }
    _scPourRaf = null; _scAnimHp = null; _scPourRem = 0; updateBreakCalcResultsOnly();
    if (_calcState.supercharge) {
      _scAnimTimer = setTimeout(() => {
        _scAnimPhase = 'icons';
        const b2 = document.getElementById('calcScBtn');
        if (b2 && _calcState?.supercharge) {
          b2.style.opacity = '0'; b2.style.transform = 'scale(0.85)';
          setTimeout(() => { updateBreakCalcResultsOnly(); const b3 = document.getElementById('calcScBtn'); if (b3) { b3.style.opacity = '1'; b3.style.transform = 'scale(1)'; } }, 140);
        }
      }, 220);
    }
  };
  _scPourRaf = requestAnimationFrame(step);
}
function calcClearCombo() { _calcState.eqOn = {}; _calcState.zapCnt = 0; _calcState.eqCnt = 0; _calcState.autoZap = false; _calcState.autoEq = false; renderBreakCalcPage(false); }
function calcResetMyLevels() {
  const { pd } = _getCalcAcctPd(), prevMode = _calcState?.mode || 'manual';
  _calcState.bLvlManual = false; _initCalcStateFromPd(pd, true); _calcState.mode = prevMode;
  _calcState.bLvl = _calcDefaultBldLvl(CALC_BUILDINGS.find(x => x.id === _calcState.bId) || CALC_BUILDINGS[0], _calcState.th);
  renderBreakCalcPage(false);
  if (typeof showToast === 'function') showToast(pd ? `Loaded ${pd.name}'s TH${_calcState.th} levels` : 'Reset to max levels');
}
function updateBreakCalcResultsOnly(deferBar = false) {
  if (!_calcState) return;
  const r = _calcOutcome(), gW = Math.min(100, (r.gearDmg / r.hp) * 100), zW = Math.min(100 - gW, (r.zapDmg / r.hp) * 100), qW = Math.min(100 - gW - zW, (r.eqDmg / r.hp) * 100);
    const defBtn = document.getElementById('calcAutoDefBtn'), effBtn = document.getElementById('calcAutoEffBtn');
  if (r.isAuto && defBtn && effBtn) {
    const sc = _calcSpellCaps(_calcState.th);
    const fmtBtn = (lbl, pl) => {
      if (!pl || pl.status === 'empty') return lbl;
      if (pl.status === 'impossible') return `${lbl} (Short)`;
      const pct = sc.total > 0 ? Math.max(0, Math.round(((sc.total - (pl.z + pl.q)) / sc.total) * 100)) : 100;
      return `${lbl} (${pct}% eff.)`;
    };
    const dPl = _calcState.autoMode === 'default' ? r.plan : _solveAutoPlan(r.b, r.hp, 'default');
    const ePl = _calcState.autoMode === 'efficient' ? r.plan : _solveAutoPlan(r.b, r.hp, 'efficient');
    defBtn.textContent = fmtBtn('Default', dPl); effBtn.textContent = fmtBtn('Efficient', ePl);
  }
  const stEl = document.getElementById('calcStatusLbl'), dEl = document.getElementById('calcDmgText'), hEl = document.getElementById('calcHpText'), pEl = document.getElementById('calcPctBadge');
  if (stEl) {
    let stText = r.killed ? 'Destroyed ✓' : `${r.rem.toLocaleString()} HP Left`, stCls = r.killed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400';
    if (r.isAuto && r.plan) {
      const sp = [r.plan.z ? `${r.plan.z}× Zap` : '', r.plan.q ? `${r.plan.q}× EQ` : ''].filter(Boolean).join(' + ');
      if (r.plan.status === 'empty') { stText = 'Tap Equipment or Spells below'; stCls = 'text-zinc-400'; }
      else if (r.plan.status === 'no_spells') { stText = 'Enough! No need for spells ✓'; stCls = 'text-emerald-600 dark:text-emerald-400'; }
      else if (r.plan.status === 'cur_with_spells' || r.plan.status === 'spells_only') { const nSp = r.plan.z + r.plan.q, sc = _calcSpellCaps(_calcState.th); stText = `Current Gear OK • Needs ${sp}${nSp > 1 ? ` (${nSp} spells${nSp > sc.own ? ', CC included' : ''})` : ''}`; stCls = 'text-emerald-600 dark:text-emerald-400'; }
      else if (r.plan.status === 'upgrade_sp') { stText = `Needs Spell Lv Up • ${sp}`; stCls = 'text-amber-600 dark:text-amber-400'; }
      else if (r.plan.status === 'upgrade_eq') { stText = `Needs +${r.plan.lvlUps} Gear Lv${sp ? ` + ${sp}` : ' • No spells'}`; stCls = 'text-amber-600 dark:text-amber-400'; }
      else { stText = `Short by ${r.rem.toLocaleString()} HP`; stCls = 'text-rose-500'; }
    }
    stEl.className = `text-[10.5px] font-bold uppercase tracking-wider ${stCls}`; stEl.textContent = stText;
  }
  if (dEl) dEl.textContent = r.totalDmg.toLocaleString();
  if (hEl) hEl.textContent = `/ ${r.hp.toLocaleString()} HP`;
  const ovEl = document.getElementById('calcOverkillLbl');
  if (ovEl) { const ov = r.totalDmg - r.hp; ovEl.textContent = ov > 0 ? `-${ov.toLocaleString()}` : ''; ovEl.classList.toggle('hidden', ov <= 0); }
  if (pEl) { pEl.className = `px-2.5 py-0.5 rounded-full font-mono text-xs font-bold ${r.killed ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}`; pEl.textContent = `${r.pct}%`; }
  if (!deferBar) {
    const bg = document.getElementById('calcBarGear'), bz = document.getElementById('calcBarZap'), bq = document.getElementById('calcBarEq');
    const tr = _scAnimHp !== null ? 'none' : 'width 400ms cubic-bezier(0.22,1,0.36,1)';
    [bg, bz, bq].forEach(el => { if (el) el.style.transition = tr; });
    if (bg) bg.style.width = `${gW.toFixed(1)}%`; if (bz) bz.style.width = `${zW.toFixed(1)}%`; if (bq) bq.style.width = `${qW.toFixed(1)}%`;
    _calcLastWidths = { g: gW, z: zW, q: qW };
  }
  const chEl = document.getElementById('calcChipsRow');
  if (chEl) {
    const chip = (c, l, v) => v > 0 ? `<span class="inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full" style="background:${c}"></span>${l} ${v.toLocaleString()}</span>` : '';
    const spUsed = r.zapCnt + r.eqCnt, sc = _calcSpellCaps(_calcState.th);
    const ccBadge = spUsed > sc.own ? (spUsed <= sc.total ? `<span class="px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-sky-300 text-[9.5px] font-bold">CC included (${spUsed - sc.own}/${sc.cc})</span>` : `<span class="px-1.5 py-0.5 rounded-full bg-rose-500/10 text-rose-500 text-[9.5px] font-bold">Over TH${_calcState.th} cap (${spUsed}/${sc.total})</span>`) : '';
    const effPct = sc.total > 0 ? Math.max(0, Math.round(((sc.total - spUsed) / sc.total) * 100)) : 0;
    const effBadge = (spUsed >= Math.max(4, Math.ceil(sc.total * 0.4)) && spUsed <= sc.total) ? `<span class="px-1.5 py-0.5 rounded-full ${effPct < 30 ? 'bg-rose-500/10 text-rose-500' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'} text-[9.5px] font-bold">${effPct}% efficient</span>` : '';
    chEl.innerHTML = ([chip('#f59e0b','Gear',r.gearDmg),chip('#0ea5e9','Zap',r.zapDmg),chip('#f97316','EQ',r.eqDmg),ccBadge,effBadge].filter(Boolean).join('')) || 'Select gear or spells';
  }
  const autoBox = document.getElementById('calcAutoBox');
  if (autoBox) {
    if (!r.isAuto || !r.plan || r.plan.status === 'empty') { autoBox.classList.add('hidden'); autoBox.innerHTML = ''; }
    else {
      const baseLvls = _calcState.baseEqLvls || _calcState.eqLvls, caps = _calcThCaps(_calcState.th || 19);
      const mkPills = (lvMap) => CALC_EQ_GEAR.filter(g => g.minTh <= (_calcState.th || 19) && _calcState.eqOn[g.id] && (lvMap[g.id] || 1) > (baseLvls[g.id] || 1)).map(g => {
        const cur = baseLvls[g.id] || 1, tgt = lvMap[g.id], gMax = g.dmg.length, tCap = Math.min(gMax, Math.max(cur, caps.eqMax(gMax > 18)));
        const maxTag = tgt >= gMax ? ' (Max)' : (tgt >= tCap ? ` (TH${_calcState.th || 19} Max)` : `/${gMax}`);
        return `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-mono font-bold"><img src="https://assets.clashk.ing/equipment/${g.slug}.webp" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='https://assets.clashk.ing/equipment/${g.slug}/icon.webp';}" alt="" class="w-4 h-4 object-contain shrink-0" /><span>${escapeHtml(g.name)} Lv.${cur}→${tgt}${maxTag}</span></span>`;
      }).join('');
      const ups = mkPills(r.plan.lvls), oreInner = _fmtOreHtml(r.plan.ore);
      const oreHtml = oreInner ? `<div class="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono font-bold text-ink dark:text-zinc-100"><span>Ore needed:</span><span class="inline-flex flex-wrap items-center gap-2 text-blue-600 dark:text-sky-300">${oreInner}</span></div>` : '';
      const alt = r.plan.altUp, altOre = alt ? _fmtOreHtml(alt.ore) : '';
      const altHtml = alt ? `<div class="space-y-1.5"><div class="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">Or upgrade equipment ${escapeHtml(alt.goal)}:</div><div class="flex flex-wrap gap-1">${mkPills(alt.lvls)}</div>${altOre ? `<div class="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono font-bold text-ink dark:text-zinc-100"><span>Ore:</span><span class="inline-flex flex-wrap items-center gap-2 text-blue-600 dark:text-sky-300">${altOre}</span></div>` : ''}</div>` : '';
      const tipHtml = r.plan.tip ? `<div class="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">${escapeHtml(r.plan.tip)}</div>` : '';
      autoBox.innerHTML = (ups ? `<div class="flex flex-wrap gap-1">${ups}</div>` : '') + oreHtml + tipHtml + altHtml;
      autoBox.classList.toggle('hidden', !autoBox.innerHTML);
    }
  }
  const bHpEl = document.getElementById('calcBldHpLbl'), bMeta = document.getElementById(`calcBldCardMeta_${r.b.id}`), bIc = document.getElementById('calcBldIcWrap'), scBtn = document.getElementById('calcScBtn');
  if (bHpEl) bHpEl.textContent = r.b.isCustom ? `${r.hp.toLocaleString()} HP` : `Lv.${r.bLvl}/${r.b.hps.length} • ${r.hp.toLocaleString()}`;
  if (bMeta) bMeta.textContent = r.b.isCustom ? `${r.hp.toLocaleString()} HP` : `Lv.${r.bLvl} • ${r.hp.toLocaleString()}`;
  if (bIc && !r.b.isCustom) bIc.innerHTML = _calcBldIconHtml(r.b, r.bLvl, 'w-10 h-10');
  if (scBtn) {
    scBtn.style.transition = 'all 200ms cubic-bezier(0.22,1,0.36,1)';
    if (!r.hasSc) { scBtn.className = 'hidden'; }
    else if (!r.scOn) {
      scBtn.className = 'px-1.5 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 text-[9.5px] font-semibold inline-flex items-center gap-1 shrink-0 active:scale-95';
      scBtn.style.background = ''; scBtn.style.color = '';
      scBtn.innerHTML = `${_scBoltsSvg(false, 'w-3 h-3')}<span>Supercharged?</span>`;
    } else if (_scAnimPhase === 'added') {
      scBtn.className = 'px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-bold inline-flex items-center shrink-0 tabular-nums';
      scBtn.style.background = 'rgba(56,189,248,0.14)'; scBtn.style.color = typeof isDarkMode === 'function' && isDarkMode() ? '#38bdf8' : '#0284c7';
      scBtn.innerHTML = `<span>+${_scPourRem.toLocaleString()} HP</span>`;
    } else {
      scBtn.className = 'w-5 h-5 inline-flex items-center justify-center shrink-0';
      scBtn.style.background = ''; scBtn.style.color = '#38bdf8';
      scBtn.innerHTML = _scBoltsSvg(true, 'w-3.5 h-3.5');
    }
  }
  CALC_EQ_GEAR.forEach(g => {
    const f = (pd?.heroEquipment || []).find(x => x.name === g.apiName);
    const lv = f ? Math.max(1, Math.min(g.dmg.length, f.level || 1)) : (pd ? 1 : g.dmg.length);
    baseEqLvls[g.id] = lv; eqLvls[g.id] = lv;
    if (g.minTh > th) eqOn[g.id] = false;
  });
  const za = (pd?.spells || []).find(x => x.name === 'Lightning Spell'), ea = (pd?.spells || []).find(x => x.name === 'Earthquake Spell');
  const baseZapLvl = za ? Math.max(1, Math.min(CALC_ZAP_DMG.length, za.level || 1)) : (pd ? 1 : CALC_ZAP_DMG.length);
  const baseEqLvl = ea ? Math.max(1, Math.min(CALC_EQ_PCT.length, ea.level || 1)) : (pd ? 1 : CALC_EQ_PCT.length);
  const bId = keepTarget && pr ? pr.bId : 'air_defense', b = CALC_BUILDINGS.find(x => x.id === bId) || CALC_BUILDINGS[0], man = keepTarget && pr && pr.bLvlManual && !swAcct;
  _calcState = {
    acctTag: pd?.tag || '', th, mode: keepTarget && pr ? pr.mode : 'manual', autoMode: keepTarget && pr ? (pr.autoMode || 'default') : 'default',
    bId, bLvl: man ? pr.bLvl : _calcDefaultBldLvl(b, th), bLvlManual: Boolean(man), supercharge: keepTarget && pr && !swAcct ? Boolean(pr.supercharge) : false, customHp: keepTarget && pr ? pr.customHp : 5000,
    eqOn, eqLvls, baseEqLvls, zapCnt: keepTarget && pr ? pr.zapCnt : 0, zapLvl: baseZapLvl, baseZapLvl,
    eqCnt: keepTarget && pr ? pr.eqCnt : 0, eqLvl: baseEqLvl, baseEqLvl, autoZap: keepTarget && pr ? Boolean(pr.autoZap) : false, autoEq: keepTarget && pr ? Boolean(pr.autoEq) : false
  };
}
function _findBestSpells(hp, gearDmg, zLv, qLv, allowZ, allowQ, maxTotal = 15) {
  let best = null, maxFail = { z: 0, q: 0, zDmg: 0, qDmg: 0, tot: -1 };
  const maxQ = allowQ ? Math.min(4, maxTotal) : 0, maxZ = allowZ ? Math.min(15, maxTotal) : 0;
  const zPer = CALC_ZAP_DMG[Math.max(1, Math.min(CALC_ZAP_DMG.length, zLv)) - 1];
  for (let q = 0; q <= maxQ; q++) {
    const qDmg = Math.round(hp * (_calcEqPctSum(qLv, q) / 100)), zLim = Math.min(maxZ, maxTotal - q);
    for (let z = 0; z <= zLim; z++) {
      const zDmg = z * zPer, tot = qDmg + zDmg;
      if (tot > maxFail.tot) maxFail = { z, q, zDmg, qDmg, tot };
      if (gearDmg + tot >= hp) { const cost = z + q; if (!best || cost < best.cost || (cost === best.cost && q > best.q)) best = { ok: true, z, q, zDmg, qDmg, cost }; break; }
    }
  }
  return best || { ok: false, z: maxFail.z, q: maxFail.q, zDmg: maxFail.zDmg, qDmg: maxFail.qDmg, cost: maxFail.z + maxFail.q };
}
function _findMinOreUpgrade(bId, gearList, baseLvls, targetHp, th = 19) {
  if (targetHp <= 0) return { ok: true, lvls: { ...baseLvls }, dmg: 0, shiny: 0, glowy: 0, starry: 0, lvlUps: 0 };
  if (!gearList.length) return { ok: false, lvls: {}, dmg: 0, shiny: 0, glowy: 0, starry: 0, lvlUps: 0 };
  const caps = _calcThCaps(th), dmgOf = (g, lv) => g.dmg[lv - 1] * (g.id === 'giant_arrow' && bId === 'air_defense' ? 2 : 1);
  const capOf = g => Math.min(g.dmg.length, Math.max(baseLvls[g.id] || 1, caps.eqMax(g.dmg.length > 18)));
  if (gearList.length <= 3) {
    let best = null;
    const dfs = (i, dSum, sh, gl, st, wt, ups, ch) => {
      if (best && wt >= best.wt) return;
      if (dSum >= targetHp) { best = { ok: true, lvls: { ...ch }, dmg: dSum, shiny: sh, glowy: gl, starry: st, wt, lvlUps: ups }; return; }
      if (i >= gearList.length) return;
      const g = gearList[i], bLv = baseLvls[g.id] || 1, mLv = capOf(g), isEp = g.dmg.length > 18; let prevD = -1;
      for (let lv = bLv; lv <= mLv; lv++) {
        const d = dmgOf(g, lv); if (lv > bLv && d === prevD) continue; prevD = d;
        const o = _calcOreCost(isEp, bLv, lv); ch[g.id] = lv;
        dfs(i + 1, dSum + d, sh + o.shiny, gl + o.glowy, st + o.starry, wt + o.weight, ups + (lv - bLv), ch);
      }
    };
    dfs(0, 0, 0, 0, 0, 0, 0, { ...baseLvls });
    if (best) return best;
  } else {
    const lvs = { ...baseLvls }; gearList.forEach(g => { lvs[g.id] = baseLvls[g.id] || 1; });
    const sumD = () => gearList.reduce((s, g) => s + dmgOf(g, lvs[g.id]), 0);
    while (sumD() < targetHp) {
      let pick = null;
      gearList.forEach(g => {
        const cur = lvs[g.id], curD = dmgOf(g, cur), mLv = capOf(g), isEp = g.dmg.length > 18;
        for (let nx = cur + 1; nx <= mLv; nx++) {
          const gain = dmgOf(g, nx) - curD; if (gain <= 0) continue;
          const sc = gain / Math.max(1, _calcOreCost(isEp, cur, nx).weight);
          if (!pick || sc > pick.sc) pick = { id: g.id, nx, sc }; break;
        }
      });
      if (!pick) break; lvs[pick.id] = pick.nx;
    }
    if (sumD() >= targetHp) {
      let sh = 0, gl = 0, st = 0, ups = 0;
      gearList.forEach(g => { const o = _calcOreCost(g.dmg.length > 18, baseLvls[g.id] || 1, lvs[g.id]); sh += o.shiny; gl += o.glowy; st += o.starry; ups += lvs[g.id] - (baseLvls[g.id] || 1); });
      return { ok: true, lvls: lvs, dmg: sumD(), shiny: sh, glowy: gl, starry: st, lvlUps: ups };
    }
  }
  const maxLvs = { ...baseLvls }; let mD = 0, sh = 0, gl = 0, st = 0, ups = 0;
  gearList.forEach(g => { const mLv = capOf(g); maxLvs[g.id] = mLv; mD += dmgOf(g, mLv); const o = _calcOreCost(g.dmg.length > 18, baseLvls[g.id] || 1, mLv); sh += o.shiny; gl += o.glowy; st += o.starry; ups += mLv - (baseLvls[g.id] || 1); });
  return { ok: false, lvls: maxLvs, dmg: mD, shiny: sh, glowy: gl, starry: st, lvlUps: ups };
}
function _findSpellUpgrade(hp, gearDmg, zBase, qBase, zCap, qCap, allowZ, allowQ, maxCost) {
  let best = null;
  for (let zLv = zBase; zLv <= (allowZ ? zCap : zBase); zLv++) {
    for (let qLv = qBase; qLv <= (allowQ ? qCap : qBase); qLv++) {
      const sp = _findBestSpells(hp, gearDmg, zLv, qLv, allowZ, allowQ);
      if (!sp.ok || sp.cost > maxCost) continue;
      const ups = (zLv - zBase) + (qLv - qBase);
      if (!best || sp.cost < best.sp.cost || (sp.cost === best.sp.cost && ups < best.ups)) best = { zLv, qLv, sp, ups };
    }
  }
  return best;
}
function _solveAutoPlan(b, hp) {
  const th = _calcState.th || 19, caps = _calcThCaps(th), spCaps = _calcSpellCaps(th), maxSp = spCaps.total;
  const gearList = CALC_EQ_GEAR.filter(g => g.minTh <= th && _calcState.eqOn[g.id]), baseLvls = _calcState.baseEqLvls || _calcState.eqLvls;
  const allowZ = Boolean(_calcState.autoZap) && !b.zapImmune, allowQ = Boolean(_calcState.autoEq);
  const zLv = _calcState.baseZapLvl || _calcState.zapLvl, qLv = Math.min(5, _calcState.baseEqLvl || _calcState.eqLvl);
  const zCap = Math.max(zLv, caps.zap), qCap = Math.max(qLv, caps.eq);
  const dmgOf = (g, lv) => g.dmg[lv - 1] * (g.id === 'giant_arrow' && b.id === 'air_defense' ? 2 : 1);
  const curGearDmg = gearList.reduce((s, g) => s + dmgOf(g, baseLvls[g.id] || 1), 0);
  if (!gearList.length && !allowZ && !allowQ) return { status: 'empty', lvls: { ...baseLvls }, z: 0, q: 0, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: '' };
  if (curGearDmg >= hp && gearList.length) return { status: 'no_spells', lvls: { ...baseLvls }, z: 0, q: 0, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: 'Current equipment destroys it alone — no need for spells!' };
  if (_calcState.autoMode === 'efficient') {
    let maxGearDmg = 0;
    gearList.forEach(g => { maxGearDmg += dmgOf(g, Math.min(g.dmg.length, Math.max(baseLvls[g.id] || 1, caps.eqMax(g.dmg.length > 18)))); });
    const bestCap = _findBestSpells(hp, maxGearDmg, zCap, qCap, allowZ, allowQ, maxSp);
    if (bestCap.ok) {
      const minC = bestCap.cost;
      const spCurMin = _findSpellUpgrade(hp, curGearDmg, zLv, qLv, zCap, qCap, allowZ, allowQ, minC);
      if (spCurMin && spCurMin.sp.cost === minC) {
        const upSp = [spCurMin.zLv > zLv ? `Zap Lv.${zLv}→${spCurMin.zLv}` : '', spCurMin.qLv > qLv ? `EQ Lv.${qLv}→${spCurMin.qLv}` : ''].filter(Boolean).join(' + ');
        if (upSp) return { status: 'upgrade_sp', lvls: { ...baseLvls }, z: spCurMin.sp.z, q: spCurMin.sp.q, zLv: spCurMin.zLv, qLv: spCurMin.qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: `Efficient TH${th} min spells: ${upSp}` };
        return { status: minC === 0 ? 'no_spells' : (gearList.length ? 'cur_with_spells' : 'spells_only'), lvls: { ...baseLvls }, z: spCurMin.sp.z, q: spCurMin.sp.q, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: minC === 0 ? 'Already destroys it with 0 spells!' : `Already at TH${th} minimum spell count` };
      }
      let maxS = 0;
      for (let q = 0; q <= (allowQ ? Math.min(4, minC) : 0); q++) { const z = allowZ ? Math.min(maxSp, minC - q) : 0; maxS = Math.max(maxS, Math.round(hp * (_calcEqPctSum(qCap, q) / 100)) + z * CALC_ZAP_DMG[zCap - 1]); }
      const upEff = _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - maxS), th);
      if (upEff.ok) {
        const spFin = _findSpellUpgrade(hp, upEff.dmg, zLv, qLv, zCap, qCap, allowZ, allowQ, minC) || { zLv: zCap, qLv: qCap, sp: bestCap };
        const upSp = [spFin.zLv > zLv ? `Zap Lv.${zLv}→${spFin.zLv}` : '', spFin.qLv > qLv ? `EQ Lv.${qLv}→${spFin.qLv}` : ''].filter(Boolean).join(' + ');
        return { status: 'upgrade_eq', lvls: upEff.lvls, z: spFin.sp.z, q: spFin.sp.q, zLv: spFin.zLv, qLv: spFin.qLv, lvlUps: upEff.lvlUps, ore: { shiny: upEff.shiny, glowy: upEff.glowy, starry: upEff.starry }, tip: minC === 0 ? 'Upgraded within TH cap — no need for spells!' : `Efficient TH${th} min spells${upSp ? ` (${upSp})` : ''}` };
      }
    }
  }
  const spCur = _findBestSpells(hp, curGearDmg, zLv, qLv, allowZ, allowQ, maxSp);
  if (spCur.ok) {
    const fmtSaved = (cur, nxt) => {
      if (nxt.z === 0 && nxt.q === 0) return 'to need 0 spells';
      const txt = [nxt.z ? `${nxt.z}× Zap` : '', nxt.q ? `${nxt.q}× EQ` : ''].filter(Boolean).join(' + ');
      return `for ${nxt.cost} spell${nxt.cost > 1 ? 's' : ''} (${cur.cost}→${nxt.cost}: ${txt})`;
    };
    const tips = [], spUp = _findSpellUpgrade(hp, curGearDmg, zLv, qLv, zCap, qCap, allowZ, allowQ, Math.min(maxSp, spCur.cost - 1));
    if (spUp) {
      const spTxt = [spUp.zLv > zLv ? `Zap Lv.${zLv}→${spUp.zLv}` : '', spUp.qLv > qLv ? `EQ Lv.${qLv}→${spUp.qLv}` : ''].filter(Boolean).join(' + ');
      tips.push(`Upgrade ${spTxt} (TH${th} cap) ${fmtSaved(spCur, spUp.sp)}`);
    }
    let altUp = null;
    if (gearList.length) {
      const up0 = _findMinOreUpgrade(b.id, gearList, baseLvls, hp, th);
      if (up0.ok && up0.lvlUps > 0) altUp = { lvls: up0.lvls, ore: up0, goal: 'to need 0 spells' };
      else if (spCur.cost > 1) {
        for (let tc = 1; tc < spCur.cost; tc++) {
          let bestS = 0;
          for (let q = 0; q <= (allowQ ? Math.min(4, tc) : 0); q++) { const z = allowZ ? Math.min(maxSp, tc - q) : 0; bestS = Math.max(bestS, Math.round(hp * (_calcEqPctSum(qLv, q) / 100)) + z * CALC_ZAP_DMG[zLv - 1]); }
          const upL = _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - bestS), th);
          if (upL.ok && upL.lvlUps > 0) { const spAlt = _findBestSpells(hp, upL.dmg, zLv, qLv, allowZ, allowQ, maxSp); altUp = { lvls: upL.lvls, ore: upL, goal: fmtSaved(spCur, spAlt) }; break; }
        }
      }
    }
    return { status: gearList.length ? 'cur_with_spells' : 'spells_only', lvls: { ...baseLvls }, z: spCur.z, q: spCur.q, zLv, qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: tips.join(' • '), altUp };
  }
  const spUpOnly = _findSpellUpgrade(hp, curGearDmg, zLv, qLv, zCap, qCap, allowZ, allowQ, maxSp);
  if (spUpOnly) {
    const spTxt = [spUpOnly.zLv > zLv ? `Zap Lv.${zLv}→${spUpOnly.zLv}` : '', spUpOnly.qLv > qLv ? `EQ Lv.${qLv}→${spUpOnly.qLv}` : ''].filter(Boolean).join(' + ');
    return { status: 'upgrade_sp', lvls: { ...baseLvls }, z: spUpOnly.sp.z, q: spUpOnly.sp.q, zLv: spUpOnly.zLv, qLv: spUpOnly.qLv, lvlUps: 0, ore: { shiny:0, glowy:0, starry:0 }, tip: `Adjusted within TH${th} cap: ${spTxt}` };
  }
  const spCap = _findBestSpells(hp, curGearDmg, zCap, qCap, allowZ, allowQ, maxSp);
  const upCur = _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - spCur.zDmg - spCur.qDmg), th);
  const upCap = upCur.ok ? upCur : _findMinOreUpgrade(b.id, gearList, baseLvls, Math.max(0, hp - spCap.zDmg - spCap.qDmg), th);
  if (upCap.ok) {
    const spFin = _findSpellUpgrade(hp, upCap.dmg, zLv, qLv, zCap, qCap, allowZ, allowQ, maxSp) || { zLv, qLv, sp: _findBestSpells(hp, upCap.dmg, zLv, qLv, allowZ, allowQ, maxSp) };
    return { status: 'upgrade_eq', lvls: upCap.lvls, z: spFin.sp.z, q: spFin.sp.q, zLv: spFin.zLv, qLv: spFin.qLv, lvlUps: upCap.lvlUps, ore: { shiny: upCap.shiny, glowy: upCap.glowy, starry: upCap.starry }, tip: spFin.sp.cost === 0 && (allowZ || allowQ) ? 'No need for spells at this level!' : `Capped at TH${th} max levels` };
  }
  return { status: 'impossible', lvls: upCap.lvls, z: spCap.z, q: spCap.q, zLv: zCap, qLv: qCap, lvlUps: upCap.lvlUps, ore: { shiny: upCap.shiny, glowy: upCap.glowy, starry: upCap.starry }, tip: b.zapImmune && _calcState.autoZap && !allowQ && !gearList.length ? 'Target is Zap-immune — tap Equipment or Earthquake' : `Not enough at TH${th} cap (${maxSp} spells max) — add Equipment or Spells` };
}
function _calcOutcome() {
  const b = CALC_BUILDINGS.find(x => x.id === _calcState.bId) || CALC_BUILDINGS[0];
  const bLvl = Math.max(1, Math.min(b.hps.length, _calcState.bLvl || b.hps.length));
  const hasSc = Boolean(b.scHp && bLvl === b.hps.length), scOn = hasSc && Boolean(_calcState.supercharge);
  const _baseHp = b.isCustom ? Math.max(1, Math.min(999999, Number(_calcState.customHp) || 1)) : (scOn ? b.scHp : b.hps[bLvl - 1]);
  const hp = (!b.isCustom && _scAnimHp !== null) ? _scAnimHp : _baseHp;
  const isAuto = _calcState.mode === 'auto', plan = isAuto ? _solveAutoPlan(b, hp) : null;
  const effEqLvls = isAuto ? plan.lvls : _calcState.eqLvls, zapLvl = isAuto ? (plan.zLv || _calcState.baseZapLvl || _calcState.zapLvl) : _calcState.zapLvl, zapCnt = isAuto ? plan.z : _calcState.zapCnt;
  const eqLvl = isAuto ? Math.min(5, plan.qLv || _calcState.baseEqLvl || _calcState.eqLvl) : _calcState.eqLvl, eqCnt = isAuto ? plan.q : _calcState.eqCnt;
  let gearDmg = 0;
  CALC_EQ_GEAR.forEach(g => { if (g.minTh <= (_calcState.th || 19) && _calcState.eqOn[g.id]) gearDmg += g.dmg[Math.max(1, Math.min(g.dmg.length, effEqLvls[g.id] || 1)) - 1] * (g.id === 'giant_arrow' && b.id === 'air_defense' ? 2 : 1); });
  const zapPer = CALC_ZAP_DMG[Math.max(1, Math.min(CALC_ZAP_DMG.length, zapLvl)) - 1], zapDmg = b.zapImmune ? 0 : (zapCnt * zapPer);
  const eqPctSum = _calcEqPctSum(eqLvl, eqCnt), eqDmg = Math.round(hp * (eqPctSum / 100)), totalDmg = gearDmg + zapDmg + eqDmg;
  return { b, bLvl, hasSc, scOn, hp, isAuto, plan, effEqLvls, gearDmg, zapLvl, zapCnt, zapPer, zapDmg, eqLvl, eqCnt, eqPctSum, eqDmg, totalDmg, rem: Math.max(0, hp - totalDmg), killed: totalDmg >= hp, pct: hp > 0 ? Math.min(100, Math.round((totalDmg / hp) * 100)) : 0 };
}
function _calcBldIconHtml(b, lv, cls) {
  if (b.isCustom) return `<svg class="${cls} text-zinc-400 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18m9-9H3"/></svg>`;
  const urls = typeof _buildIconUrls === 'function' ? _buildIconUrls(0, b.name, 'Defense', lv) : [`https://assets.clashk.ing/buildings/home-village/${_slugAsset(b.name)}/level_${lv}.webp`];
  const fb = "var f=this.dataset.fb?this.dataset.fb.split('|'):[];if(f.length){var n=f.shift();this.dataset.fb=f.join('|');this.src=n;}else{this.style.display='none';}";
  return `<img src="${escapeHtml(urls[0])}" data-fb="${escapeHtml(urls.slice(1).join('|'))}" alt="" onerror="${fb}" class="${cls} object-contain shrink-0" />`;
}
function calcSetAutoMode(m) { if (_calcState && _calcState.autoMode !== m) { _calcState.autoMode = m; renderBreakCalcPage(false); } }
function calcSetMode(mode) {
  if (!_calcState || _calcState.mode === mode) return;
  if (mode === 'auto') { _calcState.autoZap = _calcState.zapCnt > 0 || _calcState.autoZap; _calcState.autoEq = _calcState.eqCnt > 0 || _calcState.autoEq; }
  _calcState.mode = mode; renderBreakCalcPage(false);
}
function calcToggleAutoSpell(w) { if (_calcState) { if (w === 'zap') _calcState.autoZap = !_calcState.autoZap; if (w === 'eq') _calcState.autoEq = !_calcState.autoEq; renderBreakCalcPage(false); } }
function calcSelectBuilding(id) {
  clearTimeout(_scAnimTimer); cancelAnimationFrame(_scPourRaf); _scAnimPhase = 'off'; _scAnimHp = null; _scPourRem = 0;
  const b = CALC_BUILDINGS.find(x => x.id === id) || CALC_BUILDINGS[0], { th } = _getCalcAcctPd();
  _calcState.bId = b.id; _calcState.bLvl = _calcDefaultBldLvl(b, th); _calcState.bLvlManual = false; _calcState.supercharge = false;
  renderBreakCalcPage(false);
}
function calcToggleGear(id) { _calcState.eqOn[id] = !_calcState.eqOn[id]; renderBreakCalcPage(false); }
function calcToggleSupercharge() {
  const b = CALC_BUILDINGS.find(x => x.id === _calcState?.bId);
  if (!b || !b.scHp) return;
  clearTimeout(_scAnimTimer); cancelAnimationFrame(_scPourRaf);
  const baseHp = b.hps[b.hps.length - 1], diff = Math.max(0, b.scHp - baseHp);
  const prevHp = _scAnimHp !== null ? _scAnimHp : (_calcState.supercharge ? b.scHp : baseHp);
  _calcState.supercharge = !_calcState.supercharge;
  const targetHp = _calcState.supercharge ? b.scHp : baseHp, dur = _calcState.supercharge ? 620 : 420, t0 = performance.now();
  _scAnimPhase = _calcState.supercharge ? 'added' : 'off';
  const btn = document.getElementById('calcScBtn');
  if (btn?.animate) btn.animate([{ transform: 'scale(0.86)', opacity: 0.65 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(0.22,1,0.36,1)' });
  const step = (now) => {
    const raw = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - raw, 3);
    _scAnimHp = Math.round(prevHp + (targetHp - prevHp) * e);
    _scPourRem = _calcState.supercharge ? Math.max(0, Math.round(diff * (1 - e))) : 0;
    updateBreakCalcResultsOnly();
    if (raw < 1) { _scPourRaf = requestAnimationFrame(step); return; }
    _scPourRaf = null; _scAnimHp = null; _scPourRem = 0; updateBreakCalcResultsOnly();
    if (_calcState.supercharge) {
      _scAnimTimer = setTimeout(() => {
        _scAnimPhase = 'icons';
        const b2 = document.getElementById('calcScBtn');
        if (b2 && _calcState?.supercharge) {
          b2.style.opacity = '0'; b2.style.transform = 'scale(0.85)';
          setTimeout(() => { updateBreakCalcResultsOnly(); const b3 = document.getElementById('calcScBtn'); if (b3) { b3.style.opacity = '1'; b3.style.transform = 'scale(1)'; } }, 140);
        }
      }, 220);
    }
  };
  _scPourRaf = requestAnimationFrame(step);
}
function calcClearCombo() { _calcState.eqOn = {}; _calcState.zapCnt = 0; _calcState.eqCnt = 0; _calcState.autoZap = false; _calcState.autoEq = false; renderBreakCalcPage(false); }
function calcResetMyLevels() {
  const { pd } = _getCalcAcctPd(), prevMode = _calcState?.mode || 'manual';
  _calcState.bLvlManual = false; _initCalcStateFromPd(pd, true); _calcState.mode = prevMode;
  _calcState.bLvl = _calcDefaultBldLvl(CALC_BUILDINGS.find(x => x.id === _calcState.bId) || CALC_BUILDINGS[0], _calcState.th);
  renderBreakCalcPage(false);
  if (typeof showToast === 'function') showToast(pd ? `Loaded ${pd.name}'s TH${_calcState.th} levels` : 'Reset to max levels');
}
function updateBreakCalcResultsOnly(deferBar = false) {
  if (!_calcState) return;
  const r = _calcOutcome(), gW = Math.min(100, (r.gearDmg / r.hp) * 100), zW = Math.min(100 - gW, (r.zapDmg / r.hp) * 100), qW = Math.min(100 - gW - zW, (r.eqDmg / r.hp) * 100);
  const stEl = document.getElementById('calcStatusLbl'), dEl = document.getElementById('calcDmgText'), hEl = document.getElementById('calcHpText'), pEl = document.getElementById('calcPctBadge');
  if (stEl) {
    let stText = r.killed ? 'Destroyed ✓' : `${r.rem.toLocaleString()} HP Left`, stCls = r.killed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400';
    if (r.isAuto && r.plan) {
      const sp = [r.plan.z ? `${r.plan.z}× Zap` : '', r.plan.q ? `${r.plan.q}× EQ` : ''].filter(Boolean).join(' + ');
      if (r.plan.status === 'empty') { stText = 'Tap Equipment or Spells below'; stCls = 'text-zinc-400'; }
      else if (r.plan.status === 'no_spells') { stText = 'Enough! No need for spells ✓'; stCls = 'text-emerald-600 dark:text-emerald-400'; }
      else if (r.plan.status === 'cur_with_spells' || r.plan.status === 'spells_only') { const nSp = r.plan.z + r.plan.q, sc = _calcSpellCaps(_calcState.th); stText = `Current Gear OK • Needs ${sp}${nSp > 1 ? ` (${nSp} spells${nSp > sc.own ? ', CC included' : ''})` : ''}`; stCls = 'text-emerald-600 dark:text-emerald-400'; }
      else if (r.plan.status === 'upgrade_sp') { stText = `Needs Spell Lv Up • ${sp}`; stCls = 'text-amber-600 dark:text-amber-400'; }
      else if (r.plan.status === 'upgrade_eq') { stText = `Needs +${r.plan.lvlUps} Gear Lv${sp ? ` + ${sp}` : ' • No spells'}`; stCls = 'text-amber-600 dark:text-amber-400'; }
      else { stText = `Short by ${r.rem.toLocaleString()} HP`; stCls = 'text-rose-500'; }
    }
    stEl.className = `text-[10.5px] font-bold uppercase tracking-wider ${stCls}`; stEl.textContent = stText;
  }
  if (dEl) dEl.textContent = r.totalDmg.toLocaleString();
  if (hEl) hEl.textContent = `/ ${r.hp.toLocaleString()} HP`;
  const ovEl = document.getElementById('calcOverkillLbl');
  if (ovEl) { const ov = r.totalDmg - r.hp; ovEl.textContent = ov > 0 ? `-${ov.toLocaleString()}` : ''; ovEl.classList.toggle('hidden', ov <= 0); }
  if (pEl) { pEl.className = `px-2.5 py-0.5 rounded-full font-mono text-xs font-bold ${r.killed ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}`; pEl.textContent = `${r.pct}%`; }
  if (!deferBar) {
    const bg = document.getElementById('calcBarGear'), bz = document.getElementById('calcBarZap'), bq = document.getElementById('calcBarEq');
    const tr = _scAnimHp !== null ? 'none' : 'width 400ms cubic-bezier(0.22,1,0.36,1)';
    [bg, bz, bq].forEach(el => { if (el) el.style.transition = tr; });
    if (bg) bg.style.width = `${gW.toFixed(1)}%`; if (bz) bz.style.width = `${zW.toFixed(1)}%`; if (bq) bq.style.width = `${qW.toFixed(1)}%`;
    _calcLastWidths = { g: gW, z: zW, q: qW };
  }
  const chEl = document.getElementById('calcChipsRow');
  if (chEl) {
    const chip = (c, l, v) => v > 0 ? `<span class="inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full" style="background:${c}"></span>${l} ${v.toLocaleString()}</span>` : '';
    const spUsed = r.zapCnt + r.eqCnt, sc = _calcSpellCaps(_calcState.th);
    const ccBadge = spUsed > sc.own ? (spUsed <= sc.total ? `<span class="px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-sky-300 text-[9.5px] font-bold">CC included (${spUsed - sc.own}/${sc.cc})</span>` : `<span class="px-1.5 py-0.5 rounded-full bg-rose-500/10 text-rose-500 text-[9.5px] font-bold">Over TH${_calcState.th} cap (${spUsed}/${sc.total})</span>`) : '';
    const effPct = sc.total > 0 ? Math.max(0, Math.round(((sc.total - spUsed) / sc.total) * 100)) : 0;
    const effBadge = (spUsed >= Math.max(4, Math.ceil(sc.total * 0.4)) && spUsed <= sc.total) ? `<span class="px-1.5 py-0.5 rounded-full ${effPct < 30 ? 'bg-rose-500/10 text-rose-500' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'} text-[9.5px] font-bold">${effPct}% efficient</span>` : '';
    chEl.innerHTML = ([chip('#f59e0b','Gear',r.gearDmg),chip('#0ea5e9','Zap',r.zapDmg),chip('#f97316','EQ',r.eqDmg),ccBadge,effBadge].filter(Boolean).join('')) || 'Select gear or spells';
  }
  const autoBox = document.getElementById('calcAutoBox');
  if (autoBox) {
    if (!r.isAuto || !r.plan || r.plan.status === 'empty') { autoBox.classList.add('hidden'); autoBox.innerHTML = ''; }
    else {
      const baseLvls = _calcState.baseEqLvls || _calcState.eqLvls, caps = _calcThCaps(_calcState.th || 19);
      const mkPills = (lvMap) => CALC_EQ_GEAR.filter(g => g.minTh <= (_calcState.th || 19) && _calcState.eqOn[g.id] && (lvMap[g.id] || 1) > (baseLvls[g.id] || 1)).map(g => {
        const cur = baseLvls[g.id] || 1, tgt = lvMap[g.id], gMax = g.dmg.length, tCap = Math.min(gMax, Math.max(cur, caps.eqMax(gMax > 18)));
        const maxTag = tgt >= gMax ? ' (Max)' : (tgt >= tCap ? ` (TH${_calcState.th || 19} Max)` : `/${gMax}`);
        return `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-mono font-bold"><img src="https://assets.clashk.ing/equipment/${g.slug}.webp" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='https://assets.clashk.ing/equipment/${g.slug}/icon.webp';}" alt="" class="w-4 h-4 object-contain shrink-0" /><span>${escapeHtml(g.name)} Lv.${cur}→${tgt}${maxTag}</span></span>`;
      }).join('');
      const ups = mkPills(r.plan.lvls), oreInner = _fmtOreHtml(r.plan.ore);
      const oreHtml = oreInner ? `<div class="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono font-bold text-ink dark:text-zinc-100"><span>Ore needed:</span><span class="inline-flex flex-wrap items-center gap-2 text-blue-600 dark:text-sky-300">${oreInner}</span></div>` : '';
      const alt = r.plan.altUp, altOre = alt ? _fmtOreHtml(alt.ore) : '';
      const altHtml = alt ? `<div class="space-y-1.5"><div class="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">Or upgrade equipment ${escapeHtml(alt.goal)}:</div><div class="flex flex-wrap gap-1">${mkPills(alt.lvls)}</div>${altOre ? `<div class="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono font-bold text-ink dark:text-zinc-100"><span>Ore:</span><span class="inline-flex flex-wrap items-center gap-2 text-blue-600 dark:text-sky-300">${altOre}</span></div>` : ''}</div>` : '';
      const tipHtml = r.plan.tip ? `<div class="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">${escapeHtml(r.plan.tip)}</div>` : '';
      autoBox.innerHTML = (ups ? `<div class="flex flex-wrap gap-1">${ups}</div>` : '') + oreHtml + tipHtml + altHtml;
      autoBox.classList.toggle('hidden', !autoBox.innerHTML);
    }
  }
  const bHpEl = document.getElementById('calcBldHpLbl'), bMeta = document.getElementById(`calcBldCardMeta_${r.b.id}`), bIc = document.getElementById('calcBldIcWrap'), scBtn = document.getElementById('calcScBtn');
  if (bHpEl) bHpEl.textContent = r.b.isCustom ? `${r.hp.toLocaleString()} HP` : `Lv.${r.bLvl}/${r.b.hps.length} • ${r.hp.toLocaleString()}`;
  if (bMeta) bMeta.textContent = r.b.isCustom ? `${r.hp.toLocaleString()} HP` : `Lv.${r.bLvl} • ${r.hp.toLocaleString()}`;
  if (bIc && !r.b.isCustom) bIc.innerHTML = _calcBldIconHtml(r.b, r.bLvl, 'w-10 h-10');
  if (scBtn) {
    const diff = r.hasSc ? Math.max(0, r.b.scHp - r.b.hps[r.b.hps.length - 1]) : 0;
    scBtn.style.transition = 'all 220ms cubic-bezier(0.22,1,0.36,1)';
    if (!r.hasSc) { scBtn.className = 'hidden'; }
    else if (!r.scOn) {
      scBtn.className = 'px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 active:scale-95';
      scBtn.style.background = ''; scBtn.style.color = '';
      scBtn.innerHTML = `${_scBoltsSvg(false, 'w-3 h-3')}<span>Supercharged?</span>`;
    } else if (_scAnimPhase === 'added' && diff > 0) {
      scBtn.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold inline-flex items-center shrink-0';
      scBtn.style.background = 'rgba(56,189,248,0.14)'; scBtn.style.color = typeof isDarkMode === 'function' && isDarkMode() ? '#38bdf8' : '#0284c7';
      scBtn.innerHTML = `<span>+${diff.toLocaleString()} HP</span>`;
    } else {
      scBtn.className = 'w-5 h-5 inline-flex items-center justify-center shrink-0';
      scBtn.style.background = ''; scBtn.style.color = '#38bdf8';
      scBtn.innerHTML = _scBoltsSvg(true, 'w-3.5 h-3.5');
    }
  }
  CALC_EQ_GEAR.forEach(g => {
    const curLv = Math.max(1, Math.min(g.dmg.length, (_calcState.baseEqLvls?.[g.id] ?? _calcState.eqLvls[g.id]) || 1)), effLv = Math.max(1, Math.min(g.dmg.length, r.effEqLvls[g.id] || curLv));
    const mult = (g.id === 'giant_arrow' && r.b.id === 'air_defense') ? 2 : 1, dStr = `${(g.dmg[effLv - 1] * mult).toLocaleString()}${mult > 1 ? ' (2×)' : ''}`;
    const lbl = document.getElementById(`calcEqDmg_${g.id}`), sl = document.getElementById(`calcEqSl_${g.id}`);
    if (lbl) {
      if (r.isAuto && _calcState.eqOn[g.id]) { const gMax = g.dmg.length; lbl.textContent = effLv > curLv ? `Lv.${curLv}→${effLv}${effLv >= gMax ? ' (Max)' : `/${gMax}`} • ${dStr}` : `Lv.${curLv}${curLv >= gMax ? ' (Max)' : ' (OK)'} • ${dStr}`; lbl.className = `text-[10px] font-mono truncate ${effLv > curLv ? 'font-bold text-amber-600 dark:text-amber-400' : 'font-bold text-emerald-600 dark:text-emerald-400'}`; }
      else { lbl.textContent = `Lv.${effLv} • ${dStr}`; lbl.className = 'text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate'; }
    }
    if (sl) sl.textContent = `${g.name} Lv.${effLv} • ${dStr}`;
  });
  const zLbl = document.getElementById('calcZapLbl'), qLbl = document.getElementById('calcEqSpellLbl');
  const bZ = _calcState.baseZapLvl || r.zapLvl, bQ = Math.min(5, _calcState.baseEqLvl || r.eqLvl), zLvTxt = r.isAuto && r.zapLvl > bZ ? `Lv.${bZ}→${r.zapLvl}` : `Lv.${r.zapLvl}`, qLvTxt = r.isAuto && r.eqLvl > bQ ? `Lv.${bQ}→${r.eqLvl}` : `Lv.${r.eqLvl}`;
  if (zLbl) zLbl.textContent = r.b.zapImmune ? `${zLvTxt} • Immune` : (r.isAuto ? (_calcState.autoZap ? (r.zapCnt > 0 ? `${zLvTxt} • Need ${r.zapCnt}× (${r.zapDmg.toLocaleString()})` : `${zLvTxt} • 0× (No need)`) : `${zLvTxt} • Tap to include`) : `Lv.${r.zapLvl} • ${r.zapDmg.toLocaleString()}`);
  if (qLbl) qLbl.textContent = r.isAuto ? (_calcState.autoEq ? (r.eqCnt > 0 ? `${qLvTxt} • Need ${r.eqCnt}× (${r.eqPctSum.toFixed(1)}%)` : `${qLvTxt} • 0× (No need)`) : `${qLvTxt} • Tap to include`) : `Lv.${r.eqLvl} • ${r.eqPctSum.toFixed(1)}%`;
}
let _calcPrevBldPct = 0;
function _glideSlider(el, target, dur = 200) {
  if (!el) return;
  cancelAnimationFrame(el._glideRaf);
  const mn = Number(el.min) || 1, mx = Number(el.max) || 1, to = Math.max(mn, Math.min(mx, target)), from = Number(el.value);
  if (Math.abs(from - to) < 0.005) { el.value = to; return; }
  const t0 = performance.now();
  const step = (now) => {
    const raw = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - raw, 3);
    el.value = (from + (to - from) * e).toFixed(3);
    if (raw < 1) el._glideRaf = requestAnimationFrame(step);
    else { el._glideRaf = null; el.value = to; }
  };
  el._glideRaf = requestAnimationFrame(step);
}
function _onCalcSliderInput(el, applyFn) {
  cancelAnimationFrame(el._glideRaf);
  const mn = Number(el.min) || 1, mx = Number(el.max) || 1, lv = Math.max(mn, Math.min(mx, Math.round(Number(el.value))));
  if (el.dataset.lastLv !== String(lv)) { el.dataset.lastLv = String(lv); applyFn(lv); updateBreakCalcResultsOnly(); }
  if (el.id === 'calcBldSlider') _calcPrevBldPct = mx > 1 ? (Number(el.value) - 1) / (mx - 1) : 1;
}
function _snapCalcSlider(el) {
  const mn = Number(el.min) || 1, mx = Number(el.max) || 1, lv = Math.max(mn, Math.min(mx, Math.round(Number(el.value))));
  if (el.id === 'calcBldSlider') _calcPrevBldPct = mx > 1 ? (lv - 1) / (mx - 1) : 1;
  _glideSlider(el, lv, 180);
}
function renderBreakCalcPage(checkAccount = false) {
  const sec = document.getElementById('calcSection'); if (!sec) return;
  if (!document.getElementById('calcBarGear')) { _calcLastWidths = { g: 0, z: 0, q: 0 }; _calcPrevBldPct = 0; }
  const { tag, pd, th } = _getCalcAcctPd();
  if (checkAccount && tag && !pd && typeof fetchCocPlayerDetails === 'function') {
    fetchCocPlayerDetails(tag).then(res => { if (res && currentMainView === 'calc') { _initCalcStateFromPd(res, true); renderBreakCalcPage(false); } });
  }
  if (!_calcState || (checkAccount && tag && pd && _calcState.acctTag !== pd.tag)) _initCalcStateFromPd(pd, Boolean(_calcState));
  const r = _calcOutcome(), isAuto = r.isAuto;
  const bChips = CALC_BUILDINGS.map(b => {
    const sel = b.id === _calcState.bId, lv = sel ? r.bLvl : _calcDefaultBldLvl(b, th);
    const hp = b.isCustom ? (sel ? r.hp : _calcState.customHp) : (sel && r.scOn ? b.scHp : b.hps[lv - 1]);
    return `<button type="button" onclick="calcSelectBuilding('${b.id}')" class="px-2.5 py-2 rounded-2xl text-left flex items-center gap-2 min-w-0 active:scale-[0.98] transition-colors ${sel ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-zinc-100/80 dark:bg-zinc-800/70 text-ink dark:text-zinc-100'}">${_calcBldIconHtml(b, lv, 'w-6 h-6')}<div class="min-w-0 flex-1"><div class="text-[11px] font-bold truncate">${escapeHtml(b.name)}</div><div id="calcBldCardMeta_${b.id}" class="text-[9.5px] font-mono truncate ${sel ? 'opacity-80' : 'text-zinc-500 dark:text-zinc-400'}">${b.isCustom ? `${hp.toLocaleString()} HP` : `Lv.${lv} • ${hp.toLocaleString()}`}</div></div></button>`;
  }).join('');
  const targetBody = r.b.isCustom
    ? `<div class="flex items-center justify-between gap-3 pt-1"><span class="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Custom Target HP</span><input type="number" min="1" max="999999" value="${_calcState.customHp}" oninput="_calcState.customHp=Math.max(1,Math.min(999999,parseInt(this.value,10)||1));updateBreakCalcResultsOnly()" class="w-32 px-3 py-1.5 rounded-xl bg-zinc-100/80 dark:bg-zinc-800 font-mono text-xs font-extrabold text-right text-ink dark:text-zinc-100 focus:outline-none" /></div>`
    : `<div class="flex items-center gap-3 pt-1"><span id="calcBldIcWrap" class="shrink-0">${_calcBldIconHtml(r.b, r.bLvl, 'w-10 h-10')}</span><div class="flex-1 min-w-0 space-y-1.5"><div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs"><span class="font-bold text-ink dark:text-zinc-100 whitespace-nowrap">${escapeHtml(r.b.name)}${r.b.zapImmune ? ' <span class="text-[10px] font-medium text-rose-500">• Zap Immune</span>' : ''}</span><div class="flex items-center gap-1.5 shrink-0 ml-auto"><button id="calcScBtn" type="button" onclick="calcToggleSupercharge()" title="Supercharge" aria-label="Toggle Supercharge" class="hidden"></button><span id="calcBldHpLbl" class="font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400 tabular-nums"></span></div></div><input id="calcBldSlider" type="range" min="1" max="${r.b.hps.length}" step="0.01" value="${r.bLvl}" data-last-lv="${r.bLvl}" oninput="_onCalcSliderInput(this,v=>{_calcState.bLvl=v;_calcState.bLvlManual=true;})" onchange="_snapCalcSlider(this)" onpointerup="_snapCalcSlider(this)" ontouchend="_snapCalcSlider(this)" class="w-full accent-blue-600 dark:accent-zinc-100" /></div></div>`;
  const spCaps = _calcSpellCaps(th);
  const eqTiles = CALC_EQ_GEAR.filter(g => g.minTh <= th).map(g => `<button type="button" onclick="calcToggleGear('${g.id}')" class="rounded-2xl px-2.5 py-2 text-left flex items-center gap-2.5 active:scale-[0.97] transition-colors ${_calcState.eqOn[g.id] ? 'bg-blue-500/10 ring-1 ring-blue-500/40' : 'bg-zinc-100/60 dark:bg-zinc-800/45 opacity-75 hover:opacity-100'}"><img src="https://assets.clashk.ing/equipment/${g.slug}.webp" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='https://assets.clashk.ing/equipment/${g.slug}/icon.webp';}" alt="" class="w-7 h-7 object-contain shrink-0" /><div class="min-w-0 flex-1"><div class="text-xs font-bold text-ink dark:text-zinc-100 truncate">${g.name}</div><div id="calcEqDmg_${g.id}" class="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate"></div></div></button>`).join('');
  const activeSliders = isAuto ? '' : CALC_EQ_GEAR.filter(g => g.minTh <= th && _calcState.eqOn[g.id]).map(g => `<div class="py-1.5 space-y-1"><div id="calcEqSl_${g.id}" class="text-[11px] font-semibold text-ink dark:text-zinc-200 truncate"></div><input type="range" min="1" max="${g.dmg.length}" step="0.01" value="${Math.max(1, Math.min(g.dmg.length, _calcState.eqLvls[g.id] || 1))}" data-last-lv="${Math.max(1, Math.min(g.dmg.length, _calcState.eqLvls[g.id] || 1))}" oninput="_onCalcSliderInput(this,v=>{_calcState.eqLvls['${g.id}']=v;})" onchange="_snapCalcSlider(this)" onpointerup="_snapCalcSlider(this)" ontouchend="_snapCalcSlider(this)" class="w-full accent-blue-600 dark:accent-zinc-100" /></div>`).join('');
  const eqBtns = [0,1,2,3,4].map(n => `<button type="button" onclick="_calcState.eqCnt=${n};renderBreakCalcPage(false)" style="width:2rem;height:1.75rem" class="rounded-lg font-mono text-xs font-bold flex items-center justify-center transition-colors ${_calcState.eqCnt === n ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500'}">${n}</button>`).join('');
  const zapSec = isAuto
    ? `<button type="button" onclick="calcToggleAutoSpell('zap')" ${r.b.zapImmune ? 'disabled' : ''} class="w-full text-left rounded-2xl p-2.5 flex items-center justify-between gap-2.5 transition-colors ${r.b.zapImmune ? 'opacity-45 cursor-not-allowed bg-zinc-100/50 dark:bg-zinc-800/40' : (_calcState.autoZap ? 'bg-blue-500/10 ring-1 ring-blue-500/40' : 'bg-zinc-100/60 dark:bg-zinc-800/45 opacity-75 hover:opacity-100 active:scale-[0.99]')}"><div class="flex items-center gap-2.5 min-w-0"><img src="https://assets.clashk.ing/spells/lightning_spell.webp" alt="" class="w-7 h-7 object-contain shrink-0" /><div class="min-w-0"><div class="text-xs font-bold text-ink dark:text-zinc-100">Lightning</div><div id="calcZapLbl" class="text-[10.5px] font-mono text-zinc-500 dark:text-zinc-400 truncate"></div></div></div><span class="px-2.5 py-1 rounded-full font-mono text-xs font-bold shrink-0 ${_calcState.autoZap && !r.b.zapImmune ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100' : 'text-zinc-400'}">${_calcState.autoZap && !r.b.zapImmune ? `${r.zapCnt}×` : 'Off'}</span></button>`
    : `<div class="pb-3.5 space-y-2.5"><div class="flex items-center justify-between gap-2"><div class="flex items-center gap-2.5 min-w-0"><img src="https://assets.clashk.ing/spells/lightning_spell.webp" alt="" class="w-7 h-7 object-contain shrink-0" /><div class="min-w-0"><div class="text-xs font-bold text-ink dark:text-zinc-100">Lightning</div><div id="calcZapLbl" class="text-[10.5px] font-mono text-zinc-400 truncate"></div></div></div><div class="inline-flex items-center p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 shrink-0"><button type="button" onclick="_calcState.zapCnt=Math.max(0,_calcState.zapCnt-1);renderBreakCalcPage(false)" style="width:2rem;height:1.75rem" class="rounded-lg font-bold text-xs text-ink dark:text-zinc-100">−</button><span class="w-7 text-center font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${_calcState.zapCnt}</span><button type="button" onclick="_calcState.zapCnt=Math.min(12,_calcState.zapCnt+1);renderBreakCalcPage(false)" style="width:2rem;height:1.75rem" class="rounded-lg font-bold text-xs text-ink dark:text-zinc-100">+</button></div></div><input type="range" min="1" max="${CALC_ZAP_DMG.length}" step="0.01" value="${_calcState.zapLvl}" data-last-lv="${_calcState.zapLvl}" oninput="_onCalcSliderInput(this,v=>{_calcState.zapLvl=v;})" onchange="_snapCalcSlider(this)" onpointerup="_snapCalcSlider(this)" ontouchend="_snapCalcSlider(this)" class="w-full accent-blue-600 dark:accent-zinc-100" /></div>`;
  const eqSec = isAuto
    ? `<button type="button" onclick="calcToggleAutoSpell('eq')" class="w-full text-left rounded-2xl p-2.5 flex items-center justify-between gap-2.5 transition-colors ${_calcState.autoEq ? 'bg-blue-500/10 ring-1 ring-blue-500/40' : 'bg-zinc-100/60 dark:bg-zinc-800/45 opacity-75 hover:opacity-100 active:scale-[0.99]'}"><div class="flex items-center gap-2.5 min-w-0"><img src="https://assets.clashk.ing/spells/earthquake_spell.webp" alt="" class="w-7 h-7 object-contain shrink-0" /><div class="min-w-0"><div class="text-xs font-bold text-ink dark:text-zinc-100">Earthquake</div><div id="calcEqSpellLbl" class="text-[10.5px] font-mono text-zinc-500 dark:text-zinc-400 truncate"></div></div></div><span class="px-2.5 py-1 rounded-full font-mono text-xs font-bold shrink-0 ${_calcState.autoEq ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100' : 'text-zinc-400'}">${_calcState.autoEq ? `${r.eqCnt}×` : 'Off'}</span></button>`
    : `<div class="py-3.5 space-y-2.5"><div class="flex items-center justify-between gap-2"><div class="flex items-center gap-2.5 min-w-0"><img src="https://assets.clashk.ing/spells/earthquake_spell.webp" alt="" class="w-7 h-7 object-contain shrink-0" /><div class="min-w-0"><div class="text-xs font-bold text-ink dark:text-zinc-100">Earthquake</div><div id="calcEqSpellLbl" class="text-[10.5px] font-mono text-zinc-400 truncate"></div></div></div><div class="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 shrink-0">${eqBtns}</div></div><input type="range" min="1" max="${CALC_EQ_PCT.length}" step="0.01" value="${_calcState.eqLvl}" data-last-lv="${_calcState.eqLvl}" oninput="_onCalcSliderInput(this,v=>{_calcState.eqLvl=v;})" onchange="_snapCalcSlider(this)" onpointerup="_snapCalcSlider(this)" ontouchend="_snapCalcSlider(this)" class="w-full accent-blue-600 dark:accent-zinc-100" /></div>`;
  const modePill = `<div class="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 w-full"><button type="button" onclick="calcSetMode('manual')" class="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${!isAuto ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500'}">Manual</button><button type="button" onclick="calcSetMode('auto')" class="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${isAuto ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500'}">Auto</button></div>`;
  const effOn = _calcState.autoMode === 'efficient';
  const autoSubPill = isAuto ? `<div class="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 w-full"><button id="calcAutoDefBtn" type="button" onclick="calcSetAutoMode('default')" class="flex-1 py-1 rounded-lg text-[11px] font-semibold transition-colors ${!effOn ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500'}">Default</button><button id="calcAutoEffBtn" type="button" onclick="calcSetAutoMode('efficient')" class="flex-1 py-1 rounded-lg text-[11px] font-semibold transition-colors ${effOn ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500'}">Efficient</button></div>` : '';
  const barHtml = `<div id="calcResultCard" class="space-y-2"><div class="flex items-end justify-between gap-2"><div><div id="calcStatusLbl" class="text-[10.5px] font-bold uppercase tracking-wider"></div><div class="font-mono text-2xl font-extrabold text-ink dark:text-zinc-100 tabular-nums leading-tight mt-0.5"><span id="calcDmgText">0</span> <span id="calcHpText" class="text-xs font-medium text-zinc-400"></span> <span id="calcOverkillLbl" class="hidden text-xs font-mono font-bold text-rose-500"></span></div></div><span id="calcPctBadge" class="px-2.5 py-0.5 rounded-full font-mono text-xs font-bold">0%</span></div><div class="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex"><div id="calcBarGear" class="h-full" style="width:${_calcLastWidths.g.toFixed(1)}%;background:#f59e0b;transition:width 400ms cubic-bezier(0.22,1,0.36,1)"></div><div id="calcBarZap" class="h-full" style="width:${_calcLastWidths.z.toFixed(1)}%;background:#0ea5e9;transition:width 400ms cubic-bezier(0.22,1,0.36,1)"></div><div id="calcBarEq" class="h-full" style="width:${_calcLastWidths.q.toFixed(1)}%;background:#f97316;transition:width 400ms cubic-bezier(0.22,1,0.36,1)"></div></div><div id="calcChipsRow" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] font-mono text-zinc-400"></div><div id="calcAutoBox" class="hidden rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-2.5 space-y-1.5"></div></div>`;
  sec.innerHTML = `<div class="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">` +
    `<div class="lg:col-span-5 lg:sticky lg:top-20 rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 sm:p-5 shadow-apple space-y-3.5">` +
      `<div class="flex items-center justify-between gap-2"><div class="min-w-0"><h2 class="text-lg font-extrabold tracking-tight text-ink dark:text-zinc-100">StrikeLab</h2><p class="text-[11px] text-muted dark:text-zinc-400 truncate">${pd ? `${escapeHtml(pd.name)}'s TH${th} levels` : `TH${th} max levels`}</p></div><div class="flex items-center gap-3 shrink-0 text-xs font-semibold"><button type="button" onclick="calcClearCombo()" class="text-zinc-400 hover:text-ink dark:hover:text-white active:scale-95">Clear</button><button type="button" onclick="calcResetMyLevels()" class="text-blue-600 dark:text-white hover:underline active:scale-95">My Levels</button></div></div>` +
      `${modePill}${autoSubPill}${barHtml}<div class="pt-3 border-t border-line/60 dark:border-zinc-800 space-y-3"><div id="calcBldRow" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">${bChips}</div>${targetBody}</div></div>` +
    `<div class="lg:col-span-7 rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 sm:p-5 shadow-apple ${isAuto ? 'space-y-3' : 'divide-y divide-line/60 dark:divide-zinc-800'}">` +
      `${isAuto ? `<div class="space-y-2"><div class="text-[10px] font-bold uppercase tracking-wider text-zinc-400"><img src="https://assets.clashk.ing/buildings/home-village/spell_factory/level_1.webp" alt="" class="w-4 h-4 object-contain inline-block mr-1 -mt-0.5" />Spells • TH${th} cap ${spCaps.own}${spCaps.cc ? ` + ${spCaps.cc} CC` : ''}</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${zapSec}${eqSec}</div></div>` : `${zapSec}${eqSec}`}` +
      `<div class="${isAuto ? 'pt-1' : 'pt-3.5'} space-y-3"><div class="text-[10px] font-bold uppercase tracking-wider text-zinc-400"><img src="https://assets.clashk.ing/buildings/home-village/blacksmith/level_9.webp" alt="" class="w-4 h-4 object-contain inline-block mr-1 -mt-0.5" />Hero Equipment${isAuto ? ' (Tap to compare)' : ''}</div><div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${eqTiles}</div>${activeSliders ? `<div class="pt-1 divide-y divide-line/50 dark:divide-zinc-800/80">${activeSliders}</div>` : ''}</div></div></div>`;
  updateBreakCalcResultsOnly(true);
  const bs = document.getElementById('calcBldSlider');
  if (bs) {
    const mx = Number(bs.max) || 1, startV = 1 + _calcPrevBldPct * Math.max(0, mx - 1);
    bs.value = startV; _calcPrevBldPct = mx > 1 ? (r.bLvl - 1) / (mx - 1) : 1;
    requestAnimationFrame(() => requestAnimationFrame(() => { updateBreakCalcResultsOnly(false); _glideSlider(bs, r.bLvl, 280); }));
  } else {
    requestAnimationFrame(() => requestAnimationFrame(() => updateBreakCalcResultsOnly(false)));
  }
}
