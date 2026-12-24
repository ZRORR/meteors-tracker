const CB_TAB_KEY = 'meteors_clanboard_tab_v1', CG_DRAFTS_KEY = 'meteors_cg_drafts_v1';
let clanboardTab = (() => {
  try { const v = localStorage.getItem(CB_TAB_KEY); return ['war','raid','cg'].includes(v) ? v : 'war'; }
  catch (e) { return 'war'; }
})();
let clanboardFilter = 'all', clanboardSearch = '', prevCbTab = clanboardTab;
const CB_COPY_SVG = '<svg class="w-3.5 h-3.5 inline-block ml-1 text-zinc-400 align-text-bottom" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>';


function getCgDrafts() {
  try { return JSON.parse(localStorage.getItem(CG_DRAFTS_KEY) || '{}') || {}; }
  catch (e) { return {}; }
}
function setCgDraft(tag, val) {
  const d = getCgDrafts();
  if (val === '' || val === null) delete d[tag]; else d[tag] = val;
  try { localStorage.setItem(CG_DRAFTS_KEY, JSON.stringify(d)); } catch (e) {}
}
function getClanboardMonth() {
  const m = (currentTab && currentTab !== 'Overview')
    ? currentTab : (typeof getDefaultMonth === 'function' ? getDefaultMonth() : '');
  if (m && m !== 'Overview') return m;
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila', month: 'long', year: 'numeric'
    }).format(new Date());
  } catch (e) { return ''; }
}
function getSheetMapForBoard() {
  const m = getClanboardMonth(), rows = sheetCache[m]?.players || currentRows || [], map = new Map();
  rows.forEach(p => map.set(p.tag.toUpperCase(), p));
  return { month: m, rows, map };
}
function canCopyClanboard() {
  if (typeof isSelectedClanMeteors === 'function' && !isSelectedClanMeteors()) return false;
  if (typeof isCocAccountLocked !== 'function' || !isCocAccountLocked()) return false;
  const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  if (!v?.tag || v.verified === false) return false;
  const m = (window.clanInfoCache?.memberList || []).find(x => x.tag.toUpperCase() === v.tag.toUpperCase());
  return Boolean(m && (m.role === 'coLeader' || m.role === 'leader'));
}
function calcWarMemberPts(m, all) {
  let maxAllowed = m.pos <= 5 ? 5 : m.pos;
  all.forEach(o => {
    if (o.tag !== m.tag && (o.attacks || []).some(a => a.defPos === m.pos) && o.pos > maxAllowed) {
      maxAllowed = o.pos;
    }
  });
  let pts = 0, rawStars = 0;
  const hits = (m.attacks || []).map(a => {
    const mult = (a.defPos > 0 && a.defPos <= maxAllowed) ? 1 : 0.5;
    const aPts = (a.stars || 0) * mult * 2;
    pts += aPts; rawStars += (a.stars || 0);
    return { ...a, mult, pts: aPts };
  });
  return { maxAllowed, pts, rawStars, validStars: Number((pts / 2).toFixed(2)), hits };
}
function sameMonthIso(iso, monthStr) {
  if (!iso || !monthStr) return false;
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila', month: 'long', year: 'numeric'
    }).format(new Date(iso)).toLowerCase() === monthStr.toLowerCase();
  } catch (e) { return false; }
}

function showClanboardSkeleton() {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  const rows = Array.from({ length: 8 }).map(() =>
    `<div class="px-4 py-3 flex items-center justify-between gap-3">` +
    `<div class="flex items-center gap-3"><div class="w-7 h-7 rounded-full skeleton-shimmer"></div>` +
    `<div class="space-y-1.5"><div class="h-3.5 w-32 rounded-lg skeleton-shimmer"></div>` +
    `<div class="h-2.5 w-20 rounded-md skeleton-shimmer"></div></div></div>` +
    `<div class="h-5 w-14 rounded-lg skeleton-shimmer"></div></div>`
  ).join('');
  el.innerHTML =
    `<div class="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">` +
    `<div class="lg:col-span-4 space-y-4"><div class="h-52 rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple"><div class="h-full w-full rounded-2xl skeleton-shimmer"></div></div></div>` +
    `<div class="lg:col-span-8 rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800">${rows}</div></div>`;
}

async function initClanboardView(force = false) {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  try {
    if (typeof trackedMonths !== 'undefined' && !trackedMonths.length && window._overviewPreload) {
      await Promise.race([window._overviewPreload, new Promise(r => setTimeout(r, 3500))]);
    }
    const m = getClanboardMonth();
    const isMeteors = typeof isSelectedClanMeteors === 'function' ? isSelectedClanMeteors() : true;
    const actTag = typeof getActiveClanTag === 'function' ? getActiveClanTag() : '#88Q2PUGL';
    const hasClan = isMeteors ? Boolean(window.clanInfoCache && window.clanInfoCache.name) : Boolean(window.viewedClanCache?.[actTag]?.name);
    const needApi = force || !hasClan || (isMeteors && !window.clanInfoCache?.raidSeasons);
    if (!hasClan) showClanboardSkeleton();
    else renderClanboard();

    const bgTasks = [];
    if (needApi) {
      if (isMeteors) {
        bgTasks.push(
          Promise.race([loadClanHomeInfo(force), new Promise(r => setTimeout(r, 7000))])
            .then(() => { if (currentMainView === 'clanboard') renderClanboard(); })
            .catch(() => {})
        );
      } else if (typeof COC_VERIFY_URL === 'string' && COC_VERIFY_URL) {
        bgTasks.push(
          fetch(`${COC_VERIFY_URL}?clanTag=${encodeURIComponent(actTag)}${force ? '&fresh=1' : ''}`, { cache: 'no-store' })
            .then(r => r.ok ? r.json() : null)
            .then(d => { if (d?.name) { window.viewedClanCache = window.viewedClanCache || {}; window.viewedClanCache[actTag] = d; } })
            .then(() => { if (currentMainView === 'clanboard') renderClanboard(); })
            .catch(() => {})
        );
      }
    }
    if (isMeteors && m && (force || !sheetCache[m])) {
      bgTasks.push(
        fetchGoogleSheetTab(m).then(tbl => {
          const players = parseLeaderboardTable(tbl);
          sheetCache[m] = { type: 'leaderboard', players, isLive: true, emptySheet: !players.length };
          if (players.length && typeof syncSharedDailyDeltas === 'function') {
            return syncSharedDailyDeltas(m, players, force);
          }
        }).then(() => { if (currentMainView === 'clanboard') renderClanboard(); }).catch(() => {})
      );
    }
    if (isMeteors && m) {
      const node = m.replace(/[^a-zA-Z0-9_-]/g, '_');
      window.raidHistoryCache = window.raidHistoryCache || {};
      if (force || !window.raidHistoryCache[node]) {
        const url = (typeof COC_VERIFY_URL === 'string' && COC_VERIFY_URL)
          ? `${COC_VERIFY_URL}?raidHistory=${encodeURIComponent(node)}${force ? '&fresh=1' : ''}`
          : `${FIREBASE_RTDB_URL.replace(/\/+$/,'')}/raidHistory/${encodeURIComponent(node)}.json`;
        bgTasks.push(
          fetch(url, { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
            .then(d => { if (d) window.raidHistoryCache[node] = d; })
            .then(() => { if (currentMainView === 'clanboard') renderClanboard(); })
            .catch(() => {})
        );
      }
    }
    if (isMeteors && m) {
      const node = m.replace(/[^a-zA-Z0-9_-]/g, '_');
      window.warHistoryCache = window.warHistoryCache || {};
      window._warHistAt = window._warHistAt || {};
      if (force || !window.warHistoryCache[node] || (Date.now() - (window._warHistAt[node] || 0) > 60000)) {
        const wUrl = COC_VERIFY_URL ? `${COC_VERIFY_URL}?warHistory=${encodeURIComponent(node)}${force ? '&fresh=1' : ''}` : `${FIREBASE_RTDB_URL.replace(/\/+$/,'')}/warHistory/${encodeURIComponent(node)}.json`;
        bgTasks.push(fetch(wUrl, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => { if (d) { window.warHistoryCache[node] = d; window._warHistAt[node] = Date.now(); } }).then(() => { if (currentMainView === 'clanboard') renderClanboard(); }).catch(() => {}));
      }
    }
    if (isMeteors && m) {
      const node = m.replace(/[^a-zA-Z0-9_-]/g, '_');
      window.cgHistoryCache = window.cgHistoryCache || {};
      window._cgHistAt = window._cgHistAt || {};
      if (force || !window.cgHistoryCache[node] || (Date.now() - (window._cgHistAt[node] || 0) > 60000)) {
        const cgUrl = (typeof COC_VERIFY_URL === 'string' && COC_VERIFY_URL)
          ? `${COC_VERIFY_URL}?cgHistory=${encodeURIComponent(node)}${force ? '&fresh=1' : ''}`
          : `${FIREBASE_RTDB_URL.replace(/\/+$/,'')}/cgHistory/${encodeURIComponent(node)}.json`;
        bgTasks.push(
          fetch(cgUrl, { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
            .then(d => { if (d) { window.cgHistoryCache[node] = d; window._cgHistAt[node] = Date.now(); } })
            .then(() => { if (currentMainView === 'clanboard') renderClanboard(); })
            .catch(() => {})
        );
      }
    }
    await Promise.all(bgTasks);
  } catch (err) {
    console.warn('initClanboardView error:', err);
  } finally {
    if (currentMainView === 'clanboard') renderClanboard();
  }
}

function setClanboardTab(t, opts = {}) {
  prevCbTab = clanboardTab; clanboardTab = t; clanboardFilter = 'all';
  try { localStorage.setItem(CB_TAB_KEY, t); } catch (e) {}
  if (!opts.skipUrl && typeof updateUrlMonth === 'function') {
    updateUrlMonth('', { view: 'clanboard', cbTab: t, replace: Boolean(opts.replace) });
  }
  if (typeof markViewSeen === 'function') markViewSeen('clanboard');
  if (typeof syncDrawerControls === 'function') syncDrawerControls();
  window.scrollTo(0, 0);
  renderClanboard({ animateTab: true });
}
function setClanboardFilter(f) { clanboardFilter = f; renderClanboard(); }
function onClanboardSearch(v) { clanboardSearch = v.trim().toLowerCase(); renderClanboard(); }
function clearClanboardSearch() {
  clanboardSearch = '';
  const inp = document.getElementById('cbSearchInput');
  if (inp) inp.value = '';
  renderClanboard();
}
function cbVerifiedBadge(tag) {
  if (typeof isTagVerified !== 'function' || !isTagVerified(tag)) return '';
  return '<svg class="w-3.5 h-3.5 shrink-0 inline-block ml-1" viewBox="0 0 24 24" title="Verified CoC Account"><path class="text-blue-600 dark:text-zinc-100" fill="currentColor" d="M19.95 8.71 Q23.4 12 19.95 15.29 Q20.06 20.06 15.29 19.95 Q12 23.4 8.71 19.95 Q3.94 20.06 4.05 15.29 Q0.6 12 4.05 8.71 Q3.94 3.94 8.71 4.05 Q12 0.6 15.29 4.05 Q20.06 3.94 19.95 8.71 Z"/><path d="M8.8 12.2l2.1 2.1 4.4-4.6" fill="none" stroke="currentColor" class="text-white dark:text-zinc-900" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function onCgDraftInput(inp, tag, fallbackVal) {
  setCgDraft(tag, inp.value);
  const btn = inp.nextElementSibling; if (!btn) return;
  const n = inp.value !== '' ? Math.min(10000, Math.max(0, parseInt(inp.value, 10) || 0)) : fallbackVal;
  btn.dataset.copyVal = n; btn.classList.toggle('hidden', n <= 0);
  btn.innerHTML = `${n.toLocaleString()} (${(n / 100).toFixed(2)})${CB_COPY_SVG}`;
}

var _cbSoftTimer = 0;
function _cbSoftRender() {
  clearTimeout(_cbSoftTimer);
  _cbSoftTimer = setTimeout(() => {
    if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && clanboardTab === 'war') renderClanboard();
  }, 450);
}
window.warRushCache = window.warRushCache || {};
window.warRushPending = window.warRushPending || new Set();
function ensureWarRushData(members) {
  if (!COC_VERIFY_URL || !members?.length) return;
  if (!members.some(m => m.oppTag) && !window._cbOppRefresh) {
    window._cbOppRefresh = true;
    loadClanHomeInfo(true).then(() => { if (currentMainView === 'clanboard') renderClanboard(); });
  }
  const need = [];
  members.forEach(m => {
    [m.tag, m.oppTag].forEach(t => {
      const k = String(t || '').trim().toUpperCase();
      if (k && k !== '#—' && window.warRushCache[k] === undefined && !window.warRushPending.has(k)) need.push(k);
    });
  });
  const uniq = [...new Set(need)];
  if (!uniq.length) return;
  uniq.forEach(k => window.warRushPending.add(k));
  for (let i = 0; i < uniq.length; i += 15) {
    const batch = uniq.slice(i, i + 15);
    fetch(`${COC_VERIFY_URL}?rushTags=${encodeURIComponent(batch.join(','))}`, { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(res => {
        if (res && typeof res === 'object') {
          Object.entries(res).forEach(([k, v]) => { if (typeof v === 'number') window.warRushCache[k.toUpperCase()] = v; });
        }
      })
      .catch(() => {})
      .finally(() => {
        batch.forEach(k => window.warRushPending.delete(k));
        _cbSoftRender();
      });
  }
}
function rushToneCls(v) {
  return v > 25 ? 'text-rose-500 dark:text-rose-400' : 'text-zinc-400 dark:text-zinc-500';
}
window.warOppPending = window.warOppPending || new Set();
function ensureWarOppDetails(members) {
  if (typeof fetchCocPlayerDetails !== 'function' || !members?.length) return;
  members.forEach(m => {
    const t = String(m.oppTag || '').trim().toUpperCase();
    const cached = window.cocPlayerDetailsCache?.[t]?.data;
    if (!t || t === '#—' || m.oppName || cached || window.warOppPending.has(t)) return;
    window.warOppPending.add(t);
    fetchCocPlayerDetails(t).then(res => {
      if (res) _cbSoftRender();
    }).catch(() => {}).finally(() => window.warOppPending.delete(t));
  });
}
function warStarImg(filled = true, cls = 'w-3 h-3') {
  const src = filled ? 'https://assets.clashk.ing/bot/icons/war_star.png' : 'https://assets.clashk.ing/bot/icons/no_star.png';
  const fb = filled ? 'https://assets.clashk.ing/icons/Icon_HV_Attack_Star.png' : 'https://assets.clashk.ing/icons/Icon_BB_Empty_Star.png';
  return `<img src="${src}" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='${fb}';}" alt="${filled ? '★' : '☆'}" class="${cls} inline-block object-contain shrink-0" />`;
}
function warStarsHtml(stars, max = 3, cls = 'w-3 h-3') {
  const n = Math.max(0, Math.min(max, Math.round(Number(stars) || 0)));
  let s = '';
  for (let i = 0; i < max; i++) s += warStarImg(i < n, cls);
  return `<span class="inline-flex items-center gap-0.5 align-text-bottom">${s}</span>`;
}
function fmtRegionalTime(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return '';
  try { return dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }); }
  catch (e) { return dt.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
}
function getPrevWarStarsMap(month, wb, sheetMap) {
  const mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const wh = (window.warHistoryCache && window.warHistoryCache[mNode]) || {};
  const curPrefix = String(wb?.startTime || '').slice(0, 10), out = new Map();
  let hasHist = false;
  Object.values(wh.wars || {}).forEach(w => {
    if (curPrefix && String(w.startTime || '').slice(0, 10) === curPrefix && (!wb.oppName || w.oppName === wb.oppName)) return;
    hasHist = true;
    Object.entries(w.members || {}).forEach(([pk, m]) => out.set(pk, Number(((out.get(pk) || 0) + (Number(m.validStars) || 0)).toFixed(2))));
  });
  const warKey = curPrefix ? curPrefix + '_' + cbFbK(wb?.oppName || 'cur').slice(0, 10) : '';
  const baseSh = (warKey && wh._baseline?.[warKey]) || null;
  const baseDerived = Boolean(warKey && wh._baselineMeta?.[warKey]?.derived);
  if (baseSh) {
    Object.entries(baseSh).forEach(([pk, v]) => {
      const nv = Number(v) || 0;
      out.set(pk, baseDerived ? nv : Math.max(out.get(pk) || 0, nv));
    });
  } else if (!hasHist && warKey && sheetMap?.size) {
    let loc = {};
    try { loc = JSON.parse(localStorage.getItem('meteors_war_pre_v1') || '{}') || {}; } catch (e) {}
    if (!loc[warKey]) {
      const snap = {};
      sheetMap.forEach((pl, tagU) => { if ((pl.warStars || 0) > 0) snap[cbFbK(tagU)] = pl.warStars; });
      if (Object.keys(snap).length) {
        loc[warKey] = snap;
        try { localStorage.setItem('meteors_war_pre_v1', JSON.stringify(loc)); } catch (e) {}
      }
    }
    Object.entries(loc[warKey] || {}).forEach(([pk, v]) => out.set(pk, Math.max(out.get(pk) || 0, Number(v) || 0)));
  }
  return out;
}
let cbSnapInspect = { war: null, raid: null, cg: null }, cbSnapMonth = '';
function _getSnapMonthList() {
  const cur = getClanboardMonth(), list = (typeof trackedMonths !== 'undefined' && Array.isArray(trackedMonths) && trackedMonths.length) ? [...trackedMonths].reverse() : [];
  if (cur && !list.includes(cur)) list.unshift(cur);
  return list;
}
function _getSnapMonth() { return cbSnapMonth || getClanboardMonth(); }
async function setCbSnapMonth(m, kind) {
  cbSnapMonth = m; const node = String(m || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const rr = () => kind === 'war' ? renderWarSnapshotsModal() : (kind === 'raid' ? renderRaidSnapshotsModal() : renderCgSnapshotsModal());
  rr(); const tasks = [];
  if (typeof COC_VERIFY_URL === 'string' && COC_VERIFY_URL && node) {
    const q = kind === 'war' ? 'warHistory' : (kind === 'raid' ? 'raidHistory' : 'cgHistory');
    const c = kind === 'war' ? 'warHistoryCache' : (kind === 'raid' ? 'raidHistoryCache' : 'cgHistoryCache');
    if (!window[c]?.[node]) tasks.push(fetch(`${COC_VERIFY_URL}?${q}=${encodeURIComponent(node)}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => { if (d) { window[c] = window[c] || {}; window[c][node] = d; } }).catch(() => {}));
  }
  if (m && !sheetCache[m] && typeof fetchGoogleSheetTab === 'function') tasks.push(fetchGoogleSheetTab(m).then(tbl => { const pl = parseLeaderboardTable(tbl); sheetCache[m] = { type: 'leaderboard', players: pl, isLive: true, emptySheet: !pl.length }; }).catch(() => {}));
  if (tasks.length) { await Promise.all(tasks); rr(); }
}
function _snapMonthSelectHtml(kind) {
  const list = _getSnapMonthList(), cur = _getSnapMonth();
  return list.length <= 1 ? '' : `<select aria-label="Snapshot month" onchange="setCbSnapMonth(this.value, '${kind}')" class="px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-line/70 dark:border-zinc-700 text-[11px] font-semibold text-ink dark:text-zinc-100 shrink-0">${list.map(m => `<option value="${escapeHtml(m)}"${m === cur ? ' selected' : ''}>${escapeHtml(m)}</option>`).join('')}</select>`;
}
function openSnapOnBoard(tab) {
  const cur = window._cbActiveSnapPayload?.[tab]; if (!cur) return;
  cbSnapInspect[tab] = cur;
  closeModal(tab === 'war' ? 'cbWarSnapshotsModal' : (tab === 'raid' ? 'cbSnapshotsModal' : 'cbCgSnapshotsModal'));
  if (clanboardTab !== tab) setClanboardTab(tab); else renderClanboard({ animateTab: true });
}
function exitSnapInspect(tab) { cbSnapInspect[tab] = null; renderClanboard({ animateTab: true }); }
let cbWarSnapTab = 'season';
async function takeWarSnapshot() {
  if (typeof COC_VERIFY_URL !== 'string' || !COC_VERIFY_URL) return;
  const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null, m = getClanboardMonth();
  if (typeof showToast === 'function') showToast('Syncing war snapshot...');
  try {
    const res = await fetch(COC_VERIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'warSnapshot', month: m, tag: v?.tag || '' }) });
    const data = await res.json();
    if (!res.ok || !data.ok) { if (typeof showToast === 'function') showToast(data.error || 'War snapshot failed'); return; }
    const node = m.replace(/[^a-zA-Z0-9_-]/g, '_');
    window.warHistoryCache = window.warHistoryCache || {};
    if (data.history) window.warHistoryCache[node] = data.history; else await initClanboardView(true);
    if (m && typeof fetchGoogleSheetTab === 'function') {
      try {
        const tbl = await fetchGoogleSheetTab(m);
        const players = parseLeaderboardTable(tbl);
        sheetCache[m] = { type: 'leaderboard', players, isLive: true, emptySheet: !players.length };
      } catch (e) {}
    }
    renderClanboard();
    if (!document.getElementById('cbWarSnapshotsModal')?.classList.contains('hidden')) renderWarSnapshotsModal();
    if (typeof showToast === 'function') showToast(data.baselineSkipped ? `Synced ${m} war snapshot (baseline kept)` : `Synced ${m} war snapshot!`);
  } catch (e) { if (typeof showToast === 'function') showToast('War snapshot error'); }
}
function ensureWarSnapshotsModal() {
  if (document.getElementById('cbWarSnapshotsModal')) return;
  const div = document.createElement('div');
  div.innerHTML = `<div id="cbWarSnapshotsModal" role="dialog" aria-modal="true" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'cbWarSnapshotsModal')"><div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('cbWarSnapshotsModal')"></div><div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()"><div class="px-5 pt-4 pb-3 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0"><div class="min-w-0"><h3 class="text-base sm:text-lg font-extrabold text-ink dark:text-zinc-100 truncate">War Star Snapshots</h3><p id="cbWarSnapSubtitle" class="text-[11px] text-muted dark:text-zinc-400 truncate"></p></div><div class="flex items-center gap-2 shrink-0"><button id="cbWarSnapSyncBtn" type="button" onclick="takeWarSnapshot()" class="hidden px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-ink dark:text-zinc-100">Sync</button><button type="button" onclick="closeModal('cbWarSnapshotsModal')" aria-label="Close snapshots" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm">✕</button></div></div><div id="cbWarSnapTabs" class="px-5 py-2.5 border-b border-line dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-zinc-50/70 dark:bg-zinc-800/35"></div><div id="cbWarSnapGrid" class="p-3 sm:p-4 overflow-y-auto overscroll-contain flex-1"></div></div></div>`;
  document.body.appendChild(div.firstElementChild);
}
function setWarSnapTab(id) { cbWarSnapTab = id; renderWarSnapshotsModal(); }
function openWarSnapshotsModal() { ensureWarSnapshotsModal(); renderWarSnapshotsModal(); openModalEl('cbWarSnapshotsModal'); }
function renderWarSnapshotsModal() {
  const month = _getSnapMonth(), mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_'), wh = (window.warHistoryCache && window.warHistoryCache[mNode]) || {};
  const d = window.clanInfoCache || {}, rows = sheetCache[month]?.players || [], map = new Map(rows.map(r => [r.tag.toUpperCase(), r])), wb = d.warBoard || {}, allCur = [...(wb.members || [])].sort((a, b) => a.pos - b.pos);
  document.getElementById('cbWarSnapSyncBtn')?.classList.toggle('hidden', !canCopyClanboard());
  const nameMap = new Map(); (d.memberList || []).forEach(m => nameMap.set(cbFbK(m.tag), { name: m.name, tag: m.tag })); rows.forEach(r => nameMap.set(cbFbK(r.tag), { name: r.name, tag: r.tag }));
  const warsMap = { ...(wh.wars || {}) };
  if (month === getClanboardMonth() && wb.warType === 'regular' && wb.state && wb.state !== 'notInWar' && wb.startTime) {
    const curMems = {}; allCur.forEach(m => { const c = calcWarMemberPts(m, allCur); curMems[cbFbK(m.tag)] = { name: m.name, tag: m.tag, validStars: c.validStars, rawStars: c.rawStars, hits: c.hits.length }; });
    warsMap[wb.startTime.slice(0, 10) + '_' + cbFbK(wb.oppName || 'cur').slice(0, 10)] = { oppName: wb.oppName || 'Current War', startTime: wb.startTime, members: curMems };
  }
  const seasonTotals = new Map();
  const liveWx = (month === getClanboardMonth() && wb.startTime) ? calcWarXpAndOres(d) : null;
  const liveOreMap = new Map((liveWx?.memberOres || []).map(x => [cbFbK(x.tag), x.win]));
  const liveKey = wb.startTime ? (wb.startTime.slice(0, 10) + '_' + cbFbK(wb.oppName || 'cur').slice(0, 10)) : '';
  const multFor = w => w?.outcome === 'draw' ? 0.75 : (w?.outcome === 'loss' ? 0.5 : 1);
  const oreFor = (wk, pk, m, w) => {
    let win = null;
    if (Array.isArray(m.atks) && Array.isArray(w?.oppThs)) {
      win = [0, 0, 0];
      m.atks.forEach(([dp, st, dt]) => {
        const o = calcAttackOre(w.oppThs[(dp || 1) - 1] || 0, st || 0, dt || 0);
        win = [win[0] + o[0], win[1] + o[1], win[2] + o[2]];
      });
    } else if (Array.isArray(m.winOres)) win = m.winOres;
    else if (wk === liveKey && liveOreMap.get(pk)) win = liveOreMap.get(pk);
    return win ? scaleOres(win, multFor(w)) : null;
  };
  Object.entries(warsMap).forEach(([wk, w]) => Object.entries(w.members || {}).forEach(([pk, m]) => { const cur = seasonTotals.get(pk) || { ...(nameMap.get(pk) || { name: m.name || '#' + pk, tag: m.tag || '#' + pk }), stars: 0, hits: 0, wars: 0, ores: [0,0,0] }; cur.stars = Number((cur.stars + (Number(m.validStars) || 0)).toFixed(2)); cur.hits += (Number(m.hits) || 0); const o = oreFor(wk, pk, m, w); if (o) cur.ores = [cur.ores[0]+o[0], cur.ores[1]+o[1], cur.ores[2]+o[2]]; if ((m.validStars || 0) > 0) cur.wars++; seasonTotals.set(pk, cur); }));
  const snaps = [{ id: 'season', label: `Season (${Object.keys(warsMap).length} wars)`, items: Array.from(seasonTotals.values()).map(x => ({ ...x, stars: Math.max(x.stars, map.get(String(x.tag || '').toUpperCase())?.warStars || 0), sub: `${x.wars} war${x.wars === 1 ? '' : 's'} • ${(x.stars * 2).toFixed(0)} pts` })) }, { id: 'sheet', label: 'Sheet', items: rows.map(r => ({ name: r.name, tag: r.tag, stars: r.warStars || 0, sub: `${(r.warPts || 0).toFixed(2)} pts` })).filter(x => x.stars > 0) }];
  Object.entries(warsMap).sort((a, b) => String(b[1].startTime || '').localeCompare(String(a[1].startTime || ''))).forEach(([wk, w]) => snaps.push({ id: `w-${wk}`, label: w.oppName ? `vs ${w.oppName.slice(0, 12)}` : wk.slice(0, 10), fullLabel: `${w.oppName ? 'vs ' + w.oppName : wk} (${String(w.startTime || '').slice(0, 10)})`, items: Object.entries(w.members || {}).map(([pk, m]) => ({ ...(nameMap.get(pk) || { name: m.name || '#' + pk, tag: m.tag || '#' + pk }), stars: Number(m.validStars) || 0, hits: Number(m.hits) || 0, ores: oreFor(wk, pk, m, w), sub: `${m.hits || 0} hits • ${m.rawStars || 0} raw` })) }));
  if (!snaps.some(s => s.id === cbWarSnapTab)) cbWarSnapTab = snaps[0].id;
  const cur = snaps.find(s => s.id === cbWarSnapTab) || snaps[0], sorted = [...cur.items].filter(x => x.stars > 0 || (x.hits || 0) > 0).sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));
  const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null, meTag = (curAcc?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase(), meIt = meTag ? cur.items.find(x => String(x.tag || '').toUpperCase() === meTag) : null;
  window._cbActiveSnapPayload = window._cbActiveSnapPayload || {};
  window._cbActiveSnapPayload.war = { id: cur.id, month, label: cur.fullLabel || cur.label, items: cur.items };
  document.getElementById('cbWarSnapSubtitle').textContent = `${month} • ${sorted.length} players • ${sorted.reduce((s, x) => s + x.stars, 0).toFixed(1)} valid ★`;
  document.getElementById('cbWarSnapTabs').innerHTML = _snapMonthSelectHtml('war') + snaps.map(s => `<button type="button" onclick="setWarSnapTab('${escapeHtml(s.id)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${s.id === cur.id ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-line/60 dark:border-zinc-700'}">${escapeHtml(s.label)}</button>`).join('');
  const topBar = `<div class="mb-2.5 rounded-2xl bg-zinc-100/80 dark:bg-zinc-800/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"><div class="min-w-0 truncate">${meIt ? `<span class="font-bold text-ink dark:text-zinc-100">You:</span> <span class="font-mono font-extrabold text-amber-600 dark:text-amber-400">${meIt.stars}★ (${(meIt.stars * 2).toFixed(1)} pts)</span>` : `<span class="text-muted dark:text-zinc-400">${escapeHtml(cur.fullLabel || cur.label)}</span>`}</div><button type="button" onclick="openSnapOnBoard('war')" class="px-2.5 py-1 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-bold shrink-0 active:scale-95">Open Board ›</button></div>`;
  document.getElementById('cbWarSnapGrid').innerHTML = topBar + (sorted.length ? `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${sorted.map((x, i) => `<button type="button" data-ptag="${escapeHtml(x.tag)}" data-pname="${escapeHtml(x.name)}" onclick="closeModal('cbWarSnapshotsModal'); openProfileFromEl(this)" class="w-full text-left rounded-2xl p-2.5 ${String(x.tag || '').toUpperCase() === meTag ? 'bg-blue-50/80 dark:bg-zinc-800 ring-1 ring-blue-500/40' : 'bg-zinc-50 dark:bg-zinc-800/60'}"><div class="text-[10px] font-bold text-ink dark:text-zinc-100 truncate">${i + 1}. ${escapeHtml(x.name)}</div><div class="mt-1 flex items-baseline justify-between gap-1"><span class="font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">${x.stars}${warStarImg(true, 'w-3 h-3')}</span><span class="text-[9.5px] font-mono text-zinc-400 truncate">${escapeHtml(x.sub)}</span></div></button>`).join('')}</div>` : '<div class="py-10 text-center text-xs text-muted">No war stars recorded yet.</div>');
}
function fmtWarAtkTime(ms) {
  if (!ms || ms <= 0) return '';
  try { return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  catch (e) { return ''; }
}
function _snapBannerHtml(tab, snap) {
  return `<div class="rounded-xl bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"><span class="font-semibold text-amber-800 dark:text-amber-200 truncate">Snapshot: ${escapeHtml(snap.label)} (${escapeHtml(snap.month)})</span><button type="button" onclick="exitSnapInspect('${tab}')" class="px-2 py-0.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[10px] font-bold shrink-0 active:scale-95">← Live</button></div>`;
}
function renderWarBoard(d, canCopy) {
  if (cbSnapInspect.war) {
    const sp = cbSnapInspect.war, all = [...(sp.items || [])].sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name)), list = all.filter(x => !clanboardSearch || x.name.toLowerCase().includes(clanboardSearch) || String(x.tag || '').toLowerCase().includes(clanboardSearch)), totStars = Number(all.reduce((n, x) => n + (Number(x.stars) || 0), 0).toFixed(2)), totHits = all.reduce((n, x) => n + (Number(x.hits) || 0), 0);
    const totOres = all.reduce((a, x) => x.ores ? [a[0]+x.ores[0], a[1]+x.ores[1], a[2]+x.ores[2]] : a, [0,0,0]);
    const hasOres = totOres[0] > 0;
    const oreMini = o => (o && o[0] > 0) ? `<div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[9.5px] font-mono text-zinc-500 dark:text-zinc-400"><span class="inline-flex items-center gap-0.5">${oreIconHtml(0,'w-2.5 h-2.5')}${o[0].toLocaleString()}</span><span class="inline-flex items-center gap-0.5">${oreIconHtml(1,'w-2.5 h-2.5')}${o[1]}</span><span class="inline-flex items-center gap-0.5">${oreIconHtml(2,'w-2.5 h-2.5')}${o[2]}</span></div>` : '';
    const extraStatHtml = hasOres ? `<div class="col-span-3 rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 px-3 py-2 shadow-apple flex flex-wrap items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Snapshot Ores</span><div class="flex items-center gap-2.5 font-mono text-[11px] font-bold"><span class="inline-flex items-center gap-1">${oreIconHtml(0,'w-3 h-3')}${totOres[0].toLocaleString()}</span><span class="inline-flex items-center gap-1 text-purple-600 dark:text-purple-300">${oreIconHtml(1,'w-3 h-3')}${totOres[1].toLocaleString()}</span><span class="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">${oreIconHtml(2,'w-3 h-3')}${totOres[2].toLocaleString()}</span></div></div>` : '';
    const bar = `<div class="space-y-2 text-xs">${_snapBannerHtml('war', sp)}<div class="flex items-center justify-between gap-2"><span class="font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(sp.label)}</span><button type="button" onclick="openWarSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div></div>`;
    const trs = list.length ? list.map((x, i) => `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45"><td class="py-1.5 pl-3 pr-1 w-8"><span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-500">${i + 1}</span></td><td class="py-1.5 px-2 min-w-0"><button type="button" data-ptag="${escapeHtml(x.tag)}" data-pname="${escapeHtml(x.name)}" onclick="openProfileFromEl(this)" class="text-left w-full hover:opacity-80"><div class="font-bold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(x.name)}</div><div class="text-[10px] font-mono text-zinc-400">${escapeHtml(x.sub)}</div>${oreMini(x.ores)}</button></td><td class="py-1.5 pl-2 pr-3 text-right whitespace-nowrap"><span class="inline-flex items-center gap-0.5 font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${x.stars}${warStarImg(x.stars > 0, 'w-3 h-3')}</span><div class="text-[9.5px] font-mono text-amber-600 dark:text-amber-400">${(x.stars * 2).toFixed(1)} pts</div></td></tr>`).join('') : '<tr><td colspan="3" class="py-12 text-center text-xs text-muted">No snapshot stars recorded.</td></tr>';
    return { title: 'War Snapshot', bar, tbl: `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-3 pr-1 w-8">#</th><th class="py-2 px-2">Player</th><th class="py-2 pl-2 pr-3 text-right">War ★</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`, stats: [['Valid Stars', `<span class="inline-flex items-center gap-1">${totStars}${warStarImg(true, 'w-3.5 h-3.5')}</span>`, 'text-ink dark:text-zinc-100'], ['Total Pts', (totStars * 2).toFixed(1), 'text-amber-600 dark:text-amber-400'], ['Hits / Players', totHits ? `${totHits} hits` : `${all.length}`, 'text-ink dark:text-zinc-100']], extraStatHtml, footer: `Snapshot: ${list.length} of ${all.length} members` };
  }
  const wb = d.warBoard || {}, w = d.war || {}, all = [...(wb.members || [])].sort((a, b) => a.pos - b.pos);
  const { month, map: sheetMap } = getSheetMapForBoard(), prevWarMap = getPrevWarStarsMap(month, wb, sheetMap);
  const isPrep = wb.state === 'preparation', wt = wb.warType || 'regular', lim = wb.attacksPerMember || (wt === 'cwl' ? 1 : 2);
  if (all.length) { if (isPrep) ensureWarRushData(all); ensureWarOppDetails(all); }
  const st = wb.state === 'inWar' ? 'Battle Day' : (isPrep ? 'Prep Day' : (wb.state === 'warEnded' ? 'War Ended' : 'Not in War'));
  const wtMeta = wt === 'cwl' ? ['CWL', 'bg-amber-500/15 text-amber-700 dark:text-amber-300'] : (wt === 'friendly' ? ['Friendly', 'bg-blue-500/10 text-blue-700 dark:text-sky-300'] : ['Regular', 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300']);
  const curFilter = (!canCopy && clanboardFilter === 'diff') || (isPrep && ['hits','nohits','diff'].includes(clanboardFilter)) ? 'all' : clanboardFilter;
  const calcMap = new Map(all.map(m => [m.tag, calcWarMemberPts(m, all)]));
  const list = all.filter(m => {
    if (clanboardSearch && !m.name.toLowerCase().includes(clanboardSearch) && !m.tag.toLowerCase().includes(clanboardSearch)) return false;
    if (curFilter === 'hits') return (m.attacks || []).length > 0;
    if (curFilter === 'nohits') return !(m.attacks || []).length;
    if (curFilter === 'diff') {
      const c = calcMap.get(m.tag), prev = prevWarMap.get(cbFbK(m.tag)) || 0, rec = Number((prev + (c?.validStars || 0)).toFixed(2));
      const sh = sheetMap.get(String(m.tag || '').toUpperCase())?.warStars || 0;
      return wt === 'regular' && rec > 0 && rec !== sh;
    }
    return true;
  });
  const totalHits = all.reduce((sum, m) => sum + (m.attacks || []).length, 0);
  const thList = all.map(m => m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0).filter(Boolean);
  const avgTh = thList.length ? (thList.reduce((a, b) => a + b, 0) / thList.length).toFixed(1) : '—';
  const oppStars = w.opp?.stars ?? 0, ourStars = w.clan?.stars ?? 0;
  const oppDest = w.opp?.dest ?? 0, ourDest = w.clan?.dest ?? 0;
  const leadCls = ourStars > oppStars || (ourStars === oppStars && ourDest > oppDest)
    ? 'text-emerald-600 dark:text-emerald-400'
    : (ourStars < oppStars || (ourStars === oppStars && ourDest < oppDest) ? 'text-rose-500 dark:text-rose-400' : 'text-zinc-400');
  const stats = isPrep
    ? [['War Size', `${wb.teamSize || all.length}v${wb.teamSize || all.length}`, 'text-ink dark:text-zinc-100'], ['Battle Starts', wb.startTime ? fmtIsoCd(wb.startTime) : 'Soon', 'text-ink dark:text-zinc-100'], ['Avg TH', avgTh === '—' ? '—' : `TH${avgTh}`, 'text-ink dark:text-zinc-100']]
    : [
        ['Clan Stars', `<span class="inline-flex items-center gap-1">${ourStars}${warStarImg(true, 'w-3.5 h-3.5')}</span><span class="block text-[10px] font-semibold mt-0.5 ${leadCls}">vs ${oppStars} ★</span>`, 'text-ink dark:text-zinc-100'],
        ['Hits Used', `${totalHits}/${(wb.teamSize || all.length) * lim}<span class="block text-[10px] font-normal text-zinc-400 mt-0.5">${wb.state === 'warEnded' ? 'Final' : 'Live'}</span>`, 'text-ink dark:text-zinc-100'],
        ['Destruction', `${ourDest}%<span class="block text-[10px] font-semibold text-zinc-400 mt-0.5">vs ${oppDest}%</span>`, 'text-ink dark:text-zinc-100']
      ];
  const trs = list.length ? list.map(m => {
    const mTh = m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0;
    const thImg = mTh > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${mTh}.webp" alt="TH${mTh}" class="w-6 h-6 object-contain shrink-0" />` : '';
    const posBadge = `<span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-600 dark:text-zinc-300">${m.pos}</span>`;
    if (isPrep) {
      const rv = window.warRushCache[String(m.tag || '').toUpperCase()], orv = m.oppTag ? window.warRushCache[String(m.oppTag).toUpperCase()] : undefined;
      const mPwr = mTh > 0 && rv !== undefined ? (mTh * 100 - rv * 1.2) : null, oPwr = m.oppTh > 0 && orv !== undefined ? (m.oppTh * 100 - orv * 1.2) : null;
      const pwrDiff = mPwr !== null && oPwr !== null ? Math.round(mPwr - oPwr) : null;
      const pwrPill = (pwrDiff !== null && pwrDiff !== 0) ? `<span class="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-zinc-100 dark:bg-zinc-800 ${pwrDiff > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'}">${pwrDiff > 0 ? '+' : ''}${pwrDiff}</span>` : '';
      const oppT = String(m.oppTag || '').trim().toUpperCase(), oppNm = m.oppName || (oppT ? window.cocPlayerDetailsCache?.[oppT]?.data?.name : '') || '';
      const oppThImg = m.oppTh > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${m.oppTh}.webp" alt="TH${m.oppTh}" class="w-6 h-6 object-contain shrink-0" />` : '';
      const oppSub = [orv !== undefined ? `<span class="text-[10px] font-mono ${rushToneCls(orv)}">${orv === 0 ? 'Maxed' : orv + '%'}</span>` : '', pwrPill].filter(Boolean).join('');
      const oppInner = m.oppTh ? `<div class="inline-flex items-center gap-1.5 justify-end"><div class="text-right min-w-0">${oppNm ? `<div class="text-xs font-bold text-ink dark:text-zinc-200 truncate max-w-[100px] sm:max-w-[140px]">${escapeHtml(oppNm)}</div>` : ''}${oppSub ? `<div class="inline-flex items-center gap-1 justify-end mt-0.5">${oppSub}</div>` : ''}</div>${oppThImg}</div>` : `<span class="text-xs font-mono text-zinc-400">#${m.pos}</span>`;
      const oppCol = oppT ? `<button type="button" data-ptag="${escapeHtml(oppT)}" data-pname="${escapeHtml(oppNm || oppT)}" onclick="openProfileFromEl(this)" class="inline-flex items-center justify-end text-right hover:opacity-75">${oppInner}</button>` : oppInner;
      const ourSub = rv !== undefined ? `<div class="text-[10px] font-mono mt-0.5"><span class="${rushToneCls(rv)}">${rv === 0 ? 'Maxed' : rv + '% rushed'}</span></div>` : '';
      return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45"><td class="py-1.5 pl-2.5 pr-1 w-7">${posBadge}</td><td class="py-1.5 px-1.5"><button type="button" data-ptag="${escapeHtml(m.tag)}" data-pname="${escapeHtml(m.name)}" onclick="openProfileFromEl(this)" class="flex items-center gap-1.5 text-left w-full hover:opacity-80">${thImg}<div class="min-w-0"><div class="flex items-center min-w-0"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate max-w-[115px] sm:max-w-none">${escapeHtml(m.name)}</span>${cbVerifiedBadge(m.tag)}</div>${ourSub}</div></button></td><td class="py-1.5 pl-1 pr-2.5 text-right whitespace-nowrap">${oppCol}</td></tr>`;
    }
    const c = calcMap.get(m.tag), z = wt === 'regular' ? c.validStars <= 0 : c.rawStars <= 0;
    const hitsHtml = c.hits.length
      ? `<div class="flex items-center gap-1 flex-wrap mt-1">${c.hits.map(h => { const tStr = fmtWarAtkTime(h.at); return `<span class="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-[9px] font-semibold whitespace-nowrap ${wt !== 'regular' || h.mult === 1 ? 'text-zinc-700 dark:text-zinc-200' : 'text-zinc-400'}">#${h.defPos}${warStarsHtml(h.stars, 3, 'w-2 h-2')}${Math.round(h.dest || 0)}%${tStr ? `<span class="text-zinc-400 dark:text-zinc-500">·${tStr}</span>` : ''}</span>`; }).join('')}</div>`
      : `<div class="mt-1 text-[10px] font-mono text-zinc-400">0/${lim} hits${wt === 'regular' ? ` • ≤#${c.maxAllowed}` : ''}</div>`;
    const defs = Array.isArray(m.defenses) ? m.defenses : [];
    const bestD = defs.length ? defs.reduce((b, x) => (x.stars > b.stars || (x.stars === b.stars && x.dest > b.dest)) ? x : b, defs[0]) : null;
    const bestDTime = bestD ? fmtWarAtkTime(bestD.at) : '';
    const defLine = defs.length
      ? `<div class="flex flex-wrap items-center gap-1 mt-1 text-[9px] font-mono text-zinc-400"><span class="px-1 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-semibold">Def ${defs.length}×</span><span class="inline-flex items-center gap-0.5">#${bestD.attPos || '?'}${warStarsHtml(bestD.stars, 3, 'w-2 h-2')}${Math.round(bestD.dest || 0)}%${bestDTime ? `<span>·${bestDTime}</span>` : ''}</span></div>`
      : `<div class="mt-1 text-[9px] font-mono text-zinc-400">0 def hits</div>`;
    const shStars = sheetMap.get(String(m.tag || '').toUpperCase())?.warStars || 0;
    const prevStars = prevWarMap.get(cbFbK(m.tag)) || 0;
    const recStars = Number((prevStars + c.validStars).toFixed(2)), starDiff = Number((recStars - shStars).toFixed(2));
    const diffBadge = canCopy && Math.abs(starDiff) >= 0.01 ? `<span class="font-mono text-[9.5px] font-bold ${starDiff > 0 ? 'text-blue-600 dark:text-sky-300' : 'text-amber-600'}">${starDiff > 0 ? '+' : ''}${starDiff}</span>` : (recStars > 0 && recStars === shStars ? '<span class="text-[9.5px] font-bold text-emerald-600">✓</span>' : '');
    const copyCol = wt !== 'regular'
      ? `<span class="inline-flex items-center gap-0.5 font-mono text-xs font-bold ${z ? 'text-zinc-400' : 'text-ink dark:text-zinc-100'}">${c.rawStars}${warStarImg(!z, 'w-3 h-3')}</span>`
      : (recStars <= 0 ? `<span class="inline-flex items-center gap-0.5 font-mono text-xs text-zinc-400">0${warStarImg(false, 'w-3 h-3')}</span>`
        : (canCopy && curFilter === 'diff'
          ? `<button type="button" onclick="copyText('${recStars}', 'Copied ${recStars} stars')" class="px-1.5 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 active:scale-95 inline-flex items-center gap-0.5">${recStars}${warStarImg(true, 'w-3 h-3')}${CB_COPY_SVG}</button>`
          : `<span class="inline-flex items-center gap-0.5 font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${recStars}${warStarImg(true, 'w-3 h-3')}</span>`));
    const subCol = wt !== 'regular'
      ? `<div class="text-[9.5px] font-mono text-zinc-400 mt-0.5">${(m.attacks || []).length}/${lim} hits</div>`
      : `<div class="text-[9.5px] font-mono text-zinc-400 mt-0.5">${prevStars > 0 ? `${prevStars}+${c.validStars}` : `+${c.pts}pts`} ${diffBadge}</div>`;
    return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45"><td class="py-1.5 pl-2.5 pr-1 w-7">${posBadge}</td><td class="py-1.5 px-1.5 min-w-0"><button type="button" data-ptag="${escapeHtml(m.tag)}" data-pname="${escapeHtml(m.name)}" onclick="openProfileFromEl(this)" class="flex items-center gap-1.5 text-left w-full hover:opacity-80">${thImg}<div class="min-w-0"><div class="flex items-center min-w-0"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate max-w-[125px] sm:max-w-none">${escapeHtml(m.name)}</span>${cbVerifiedBadge(m.tag)}</div>${hitsHtml}${defLine}</div></button></td><td class="py-1.5 pl-1 pr-2.5 text-right whitespace-nowrap">${copyCol}${subCol}</td></tr>`;
  }).join('') : `<tr><td colspan="3" class="py-12 text-center text-xs text-muted dark:text-zinc-400">${all.length ? 'No matching war members.' : 'No active war right now.'}</td></tr>`;
  const fBtns = isPrep ? '' : `<div class="inline-flex flex-wrap gap-1">${[['all','All'],...(canCopy?[['diff','Changes']]:[]),['hits','With Hits'],['nohits','No Hits']].map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${curFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div>`;
  const warLiveActive = wb.state === 'inWar' || isPrep;
  window._cbActive = window._cbActive || {};
  window._cbActive.war = warLiveActive;
  window._cbSyncFn = window._cbSyncFn || {};
  window._cbSyncFn.war = () => getBoardSyncLineText('war', d.updatedAt, warLiveActive, canCopy);
  const timeNote = isPrep ? (wb.startTime ? `Starts ${fmtRegionalTime(wb.startTime)}` : '') : (wb.endTime ? `Ends ${fmtRegionalTime(wb.endTime)}` : '');
  const getWarStatusHtml = () => { const cd = isPrep ? (wb.startTime ? fmtIsoCd(wb.startTime) : '') : (wb.endTime ? fmtIsoCd(wb.endTime) : ''); return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${wb.state==='inWar'?'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${st}${cd ? ' • ' + cd : ''}</span>`; };
  window._cbWarStatusFn = getWarStatusHtml;
  const oppHdr = wb.oppName ? (w.opp?.tag ? `<button type="button" onclick="viewClanInHome('${escapeHtml(w.opp.tag)}')" class="inline-flex items-center gap-1 font-bold text-ink dark:text-zinc-100 hover:opacity-75 active:scale-[0.98] transition-all min-w-0 flex-1 text-left"><span class="shrink-0">vs</span>${w.opp?.badge ? `<img src="${escapeHtml(w.opp.badge)}" alt="" class="w-4 h-4 object-contain shrink-0" />` : ''}<span class="truncate">${escapeHtml(wb.oppName)}</span><span class="text-zinc-400 shrink-0">›</span></button>` : `<span class="inline-flex items-center gap-1 font-bold text-ink dark:text-zinc-100 min-w-0 flex-1"><span class="shrink-0">vs</span>${w.opp?.badge ? `<img src="${escapeHtml(w.opp.badge)}" alt="" class="w-4 h-4 object-contain shrink-0" />` : ''}<span class="truncate">${escapeHtml(wb.oppName)}</span></span>`) : '<span class="font-bold text-ink dark:text-zinc-100">No Active War</span>';
  const bar = `<div class="space-y-2 text-xs"><div class="flex flex-wrap items-center justify-between gap-1.5">${oppHdr}<div class="flex items-center gap-1.5">${wb.state && wb.state !== 'notInWar' ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${wtMeta[1]}">${wtMeta[0]}</span>` : ''}<span id="cbWarStatusPill">${getWarStatusHtml()}</span></div></div><div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10.5px] font-mono text-zinc-400">${timeNote ? `<span>${escapeHtml(timeNote)}</span>` : '<span></span>'}<span id="cbWarSyncLine">${getBoardSyncLineText('war', d.updatedAt, warLiveActive, canCopy)}</span></div><div class="flex flex-wrap items-center justify-between gap-2">${fBtns || '<span></span>'}<button type="button" onclick="openWarSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div></div>`;
  const tbl = `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-2.5 pr-1 w-7">#</th><th class="py-2 px-1.5">${isPrep ? 'Player' : 'Player, Hits &amp; Def'}</th><th class="py-2 pl-1 pr-2.5 text-right">${isPrep ? 'Matchup' : 'War ★'}</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`;
  let extraStatHtml = '';
  if (isPrep && all.length) {
    let ourSum = 0, oppSum = 0, rushReady = 0, ourRushSum = 0, ourRushCnt = 0, oppRushSum = 0, oppRushCnt = 0, oppThSum = 0, oppThCnt = 0;
    all.forEach(m => {
      const mt = m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0, ot = m.oppTh || 0;
      const rv = window.warRushCache[String(m.tag || '').toUpperCase()], orv = m.oppTag ? window.warRushCache[String(m.oppTag).toUpperCase()] : undefined;
      if (mt > 0) ourSum += Math.max(0, mt * 100 - (rv ?? 0) * 1.2);
      if (ot > 0) { oppSum += Math.max(0, ot * 100 - (orv ?? 0) * 1.2); oppThSum += ot; oppThCnt++; }
      if (rv !== undefined) { ourRushSum += rv; ourRushCnt++; }
      if (orv !== undefined) { oppRushSum += orv; oppRushCnt++; }
      if (rv !== undefined && (!m.oppTag || orv !== undefined)) rushReady++;
    });
    const totP = ourSum + oppSum, ourPct = totP > 0 ? (ourSum / totP) * 100 : 50, oppPct = 100 - ourPct, edge = Number((ourPct - oppPct).toFixed(1));
    const edgeTxt = rushReady < all.length ? `Scouting ${rushReady}/${all.length}` : (Math.abs(edge) < 0.2 ? 'Even' : (edge > 0 ? `+${edge.toFixed(1)}% Edge` : `${edge.toFixed(1)}%`));
    const edgeCls = rushReady < all.length ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500' : (edge > 0.2 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : (edge < -0.2 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'));
    const ourAvg = Math.round(ourSum / all.length), oppAvg = Math.round(oppSum / all.length);
    const ourSub = [avgTh !== '—' ? `TH${avgTh}` : '', ourRushCnt ? `${Math.round(ourRushSum / ourRushCnt)}% rush` : ''].filter(Boolean).join(' • ');
    const oppSub = [oppThCnt ? `TH${(oppThSum / oppThCnt).toFixed(1)}` : '', oppRushCnt ? `${Math.round(oppRushSum / oppRushCnt)}% rush` : ''].filter(Boolean).join(' • ');
    extraStatHtml = `<div class="col-span-3 rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3 shadow-apple space-y-2.5"><div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Roster Power</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${edgeCls}">${edgeTxt}</span></div><div class="grid grid-cols-2 gap-2 tabular-nums"><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 space-y-0.5 min-w-0"><div class="flex items-center justify-between gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400"><span class="inline-flex items-center gap-1 font-semibold min-w-0"><span class="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100 shrink-0"></span><span class="truncate">${escapeHtml(d.name || 'Our Clan')}</span></span><span class="font-mono font-bold text-ink dark:text-zinc-200 shrink-0">${ourPct.toFixed(1)}%</span></div><div class="font-mono text-sm font-extrabold text-ink dark:text-zinc-100">${ourAvg.toLocaleString()}</div>${ourSub ? `<div class="text-[10px] font-mono text-zinc-400 truncate">${ourSub}</div>` : ''}</div><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-right space-y-0.5 min-w-0"><div class="flex items-center justify-between gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400"><span class="font-mono font-bold text-ink dark:text-zinc-200 shrink-0">${oppPct.toFixed(1)}%</span><span class="inline-flex items-center gap-1 font-semibold min-w-0 justify-end"><span class="truncate">${escapeHtml(wb.oppName || w.opp?.name || 'Opponent')}</span><span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span></span></div><div class="font-mono text-sm font-extrabold text-ink dark:text-zinc-100">${oppAvg.toLocaleString()}</div>${oppSub ? `<div class="text-[10px] font-mono text-zinc-400 truncate">${oppSub}</div>` : ''}</div></div><div class="relative h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex"><div class="h-full bg-blue-600 dark:bg-zinc-100" style="width:${ourPct.toFixed(1)}%"></div><div class="h-full bg-rose-500/80" style="width:${oppPct.toFixed(1)}%"></div><span aria-hidden="true" class="absolute bg-white dark:bg-zinc-900" style="left:50%;top:0;bottom:0;width:2px;transform:translateX(-50%);"></span></div></div>`;
  }
  if (!isPrep && wt !== 'friendly' && all.length) {
    const wx = calcWarXpAndOres(d);
    const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
    const meTag = (curAcc?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase();
    const meOre = meTag ? wx.memberOres.find(x => x.tag.toUpperCase() === meTag) : null;
    const clanWin = wx.memberOres.reduce((a, x) => [a[0] + x.win[0], a[1] + x.win[1], a[2] + x.win[2]], [0, 0, 0]);
    const showOre = meOre || { name: 'Clan Total', win: clanWin, draw: scaleOres(clanWin, 0.75), loss: scaleOres(clanWin, 0.5) };
    const oreTitle = meOre ? `${meOre.name} Ores` : 'Clan Total Ores';
    const xpBadge = wx.isEnded
      ? `<span class="inline-flex items-center gap-1">${xpIconHtml('w-3.5 h-3.5')}${wx.curXp}</span>`
      : `<span class="inline-flex items-center gap-1">${xpIconHtml('w-3.5 h-3.5')}${wx.curXp}${wx.curIfWinXp > wx.curXp ? ` • ${wx.curIfWinXp} Win` : ''}</span>`;
    const chip = (lbl, done) => `<span class="rounded-lg px-1.5 py-1 text-center font-mono text-[9.5px] font-bold ${done ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}">${lbl}</span>`;
    const oreRow = (lbl, o, cls) => `<div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-2 py-1.5 text-center space-y-0.5"><div class="text-[9px] font-bold uppercase ${cls}">${lbl}</div><div class="font-mono text-[10px] font-extrabold text-ink dark:text-zinc-100 tabular-nums inline-flex items-center justify-center gap-1">${oreIconHtml(0, 'w-3 h-3')}${o[0].toLocaleString()}</div><div class="font-mono text-[9px] text-zinc-500 dark:text-zinc-400 tabular-nums flex items-center justify-center gap-1.5"><span class="inline-flex items-center gap-0.5">${oreIconHtml(1, 'w-2.5 h-2.5')}${o[1]}</span><span class="inline-flex items-center gap-0.5">${oreIconHtml(2, 'w-2.5 h-2.5')}${o[2]}</span></div></div>`;
    extraStatHtml = `<div class="col-span-3 rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3 shadow-apple space-y-2">` +
      `<div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">War Rewards</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200">${xpBadge}</span></div>` +
      `<div class="grid grid-cols-4 gap-1">${chip(`Bases +${wx.baseXp}`, wx.clearedCount > 0)}${chip(`40% +10`, wx.xp40 > 0)}${chip(`60% +25`, wx.xp60 > 0)}${chip(`Win +50`, wx.didWin)}</div>` +
      `<div class="flex items-center justify-between text-[10px] font-mono text-zinc-500 dark:text-zinc-400"><span>${escapeHtml(oreTitle)} (Est.)</span><span>Max ${wx.maxWinXp}</span></div>` +
      `<div class="grid grid-cols-3 gap-1.5">${oreRow('Win 100%', showOre.win, 'text-emerald-600 dark:text-emerald-400')}${oreRow('Draw 75%', showOre.draw, 'text-amber-600 dark:text-amber-400')}${oreRow('Loss 50%', showOre.loss, 'text-rose-500 dark:text-rose-400')}</div>` +
      `<button type="button" onclick="openWarRewardsModal()" class="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-2.5 py-1.5 flex items-center justify-between text-[11px] font-semibold text-ink dark:text-zinc-100 active:scale-[0.99] transition-all"><span>Clan XP &amp; Roster Ore Details</span><span class="font-bold text-blue-600 dark:text-white">Details ›</span></button>` +
    `</div>`;
  }
  return { title: 'War Board', bar, tbl, stats, extraStatHtml, footer: `Showing ${list.length} of ${all.length} war members` };
}

const WAR_ORE_BY_TH = {
  8: [380, 15, 0], 9: [410, 18, 0], 10: [460, 21, 3], 11: [560, 24, 3],
  12: [610, 27, 4], 13: [710, 30, 4], 14: [810, 33, 5], 15: [960, 36, 5],
  16: [1110, 39, 6], 17: [1110, 39, 6], 18: [1110, 39, 6], 19: [1110, 39, 6]
};
function xpIconHtml(cls = 'w-3.5 h-3.5') {
  return `<img src="https://assets.clashk.ing/bot/icons/xp.png" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='https://assets.clashk.ing/icons/Icon_HV_XP.png';}" alt="XP" class="${cls} inline-block object-contain shrink-0" />`;
}
function oreIconHtml(idx, cls = 'w-3 h-3') {
  const specs = [
    ['Shiny Ore', 'shiny_ore', 'bg-sky-400'],
    ['Glowy Ore', 'glowy_ore', 'bg-purple-400'],
    ['Starry Ore', 'starry_ore', 'bg-amber-400']
  ];
  const [alt, slug, dot] = specs[idx] || specs[0];
  const base = 'https://assets.clashk.ing/';
  const urls = [`${base}resources/${slug}.webp`, `${base}other/${slug}.webp`, `${base}icons/Icon_HV_Resource_${slug}.png`];
  const fb = "var f=this.dataset.fb?this.dataset.fb.split('|'):[];if(f.length){var n=f.shift();this.dataset.fb=f.join('|');this.src=n;}else{this.classList.add('hidden');if(this.nextElementSibling)this.nextElementSibling.classList.remove('hidden');}";
  return `<img src="${urls[0]}" data-fb="${urls.slice(1).join('|')}" alt="${alt}" onerror="${fb}" class="${cls} inline-block object-contain shrink-0" /><span class="hidden w-2 h-2 rounded-full shrink-0 ${dot}" title="${alt}"></span>`;
}
function getWarBaseXpByTh(th) {
  if (!th || th < 1) return 0;
  if (th <= 5) return 1;
  if (th >= 13) return 11;
  if (th === 12) return 10;
  if (th === 11) return 9;
  if (th === 10) return 7;
  return th - 4;
}
function calcAttackOre(defTh, stars, dest) {
  const row = WAR_ORE_BY_TH[Math.min(19, Math.max(8, defTh || 0))];
  if (!row || !defTh || (stars <= 0 && dest <= 0)) return [0, 0, 0];
  const f = stars >= 1 ? 1 : Math.max(0, Math.min(1, (dest || 0) / 100));
  return [Math.round(row[0] * f), Math.round(row[1] * f), Math.round(row[2] * f)];
}
function scaleOres(ores, mult) {
  return [Math.round(ores[0] * mult), Math.round(ores[1] * mult), Math.round(ores[2] * mult)];
}
function calcWarXpAndOres(d) {
  const wb = d.warBoard || {}, w = d.war || {}, all = [...(wb.members || [])].sort((a, b) => a.pos - b.pos);
  const teamSize = wb.teamSize || all.length || 0;
  const oppThByPos = {};
  all.forEach(m => { if (m.pos && m.oppTh) oppThByPos[m.pos] = m.oppTh; });

  const cleared = new Set();
  const memberOres = all.map(m => {
    let win = [0, 0, 0];
    const atkDetails = (m.attacks || []).map(a => {
      if ((a.stars || 0) >= 1 && a.defPos) cleared.add(a.defPos);
      const dTh = oppThByPos[a.defPos] || 0;
      const o = calcAttackOre(dTh, a.stars || 0, a.dest || 0);
      win = [win[0] + o[0], win[1] + o[1], win[2] + o[2]];
      return { ...a, defTh: dTh, win: o };
    });
    return {
      tag: m.tag, name: m.name, pos: m.pos,
      th: m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0,
      hits: m.attacks || [],
      win, draw: scaleOres(win, 0.75), loss: scaleOres(win, 0.5),
      atkDetails
    };
  });

  let baseXp = 0, maxBaseXp = 0;
  for (let pos = 1; pos <= teamSize; pos++) {
    const xp = getWarBaseXpByTh(oppThByPos[pos] || 0);
    maxBaseXp += xp;
    if (cleared.has(pos)) baseXp += xp;
  }
  const clanStars = w.clan?.stars ?? 0, maxStars = teamSize * 3;
  const star40Req = Math.ceil(maxStars * 0.4), star60Req = Math.ceil(maxStars * 0.6);
  const xp40 = maxStars > 0 && clanStars >= maxStars * 0.4 ? 10 : 0;
  const xp60 = maxStars > 0 && clanStars >= maxStars * 0.6 ? 25 : 0;
  const oppStars = w.opp?.stars ?? 0;
  const isEnded = wb.state === 'warEnded';
  const didWin = isEnded && (clanStars > oppStars || (clanStars === oppStars && (w.clan?.dest ?? 0) > (w.opp?.dest ?? 0)));
  const curXp = baseXp + xp40 + xp60 + (didWin ? 50 : 0);
  const curIfWinXp = baseXp + xp40 + xp60 + 50;
  const maxWinXp = maxBaseXp + 10 + 25 + 50;

  return {
    teamSize, clearedCount: cleared.size, baseXp, maxBaseXp, xp40, xp60,
    star40Req, star60Req, clanStars, oppStars, maxStars, curXp, curIfWinXp, maxWinXp, didWin, isEnded, memberOres
  };
}
let cbWarOreOutcome = 'win';
function setWarOreOutcome(o) { cbWarOreOutcome = o; renderWarRewardsModal(); }
function ensureWarRewardsModal() {
  if (document.getElementById('cbWarRewardsModal')) return;
  const div = document.createElement('div');
  div.innerHTML = `<div id="cbWarRewardsModal" role="dialog" aria-modal="true" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'cbWarRewardsModal')"><div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('cbWarRewardsModal')"></div><div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()"><div class="px-5 pt-4 pb-3 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0"><div class="min-w-0"><h3 class="text-base sm:text-lg font-extrabold text-ink dark:text-zinc-100 truncate">War Clan XP &amp; Ore Details</h3><p id="cbWarRewSub" class="text-[11px] text-muted dark:text-zinc-400 truncate"></p></div><button type="button" onclick="closeModal('cbWarRewardsModal')" aria-label="Close war details" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0">✕</button></div><div id="cbWarRewBody" class="p-3 sm:p-4 overflow-y-auto overscroll-contain flex-1 space-y-3"></div></div></div>`;
  document.body.appendChild(div.firstElementChild);
}
function openWarRewardsModal() { ensureWarRewardsModal(); renderWarRewardsModal(); openModalEl('cbWarRewardsModal'); }
function renderWarRewardsModal() {
  const d = window.clanInfoCache || {}, wx = calcWarXpAndOres(d), wb = d.warBoard || {}, w = d.war || {};
  const subEl = document.getElementById('cbWarRewSub'), bodyEl = document.getElementById('cbWarRewBody');
  if (subEl) subEl.textContent = `${wb.oppName ? 'vs ' + wb.oppName + ' • ' : ''}${wx.clanStars}★ (${w.clan?.dest ?? 0}%) vs ${wx.oppStars}★ (${w.opp?.dest ?? 0}%)`;
  if (!bodyEl) return;

  const xpRows = [
    ['Bases Cleared (1+★)', `${wx.clearedCount}/${wx.teamSize}`, `+${wx.baseXp}/${wx.maxBaseXp}`],
    [`40% Stars (${wx.star40Req} ★)`, `${wx.clanStars}/${wx.star40Req}`, wx.xp40 ? '+10 ✓' : '0/+10'],
    [`60% Stars (${wx.star60Req} ★)`, `${wx.clanStars}/${wx.star60Req}`, wx.xp60 ? '+25 ✓' : '0/+25'],
    ['War Win Bonus', wx.didWin ? 'Won ✓' : (wx.isEnded ? 'Not Won' : 'If Win'), wx.didWin ? '+50 ✓' : '+50']
  ].map(([l, p, v]) => `<div class="flex items-center justify-between gap-2 text-xs py-1"><span class="text-zinc-600 dark:text-zinc-300">${l}</span><span class="font-mono text-[11px] text-zinc-400 ml-auto">${p}</span><span class="font-mono font-bold text-ink dark:text-zinc-100 inline-flex items-center justify-end gap-1 w-24 text-right">${xpIconHtml('w-3 h-3')}${v}</span></div>`).join('');

  const xpCard = `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3 space-y-1.5">` +
    `<div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink dark:text-zinc-100 pb-1.5 border-b border-line/60 dark:border-zinc-700/60"><span class="inline-flex items-center gap-1.5">${xpIconHtml('w-4 h-4')}Clan XP Breakdown</span><span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">${xpIconHtml('w-3 h-3')}${wx.curXp} now • ${wx.curIfWinXp} Win • ${wx.maxWinXp} max</span></div>` +
    xpRows + `</div>`;

  const outKey = cbWarOreOutcome;
  const clanTotals = wx.memberOres.reduce((a, x) => [a[0] + x[outKey][0], a[1] + x[outKey][1], a[2] + x[outKey][2]], [0, 0, 0]);
  const outTabs = [['win', 'Win 100%'], ['draw', 'Draw 75%'], ['loss', 'Loss 50%']].map(([k, l]) =>
    `<button type="button" onclick="setWarOreOutcome('${k}')" class="flex-1 py-1 px-2 rounded-lg text-[10.5px] font-bold transition-colors ${outKey === k ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500 dark:text-zinc-400'}">${l}</button>`
  ).join('');
  const oreChip = (idx, val, cls = '') => `<span class="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tabular-nums ${cls}">${oreIconHtml(idx, 'w-3 h-3')}${val.toLocaleString()}</span>`;

  const mRows = wx.memberOres.map(m => {
    const o = m[outKey] || [0, 0, 0];
    const thImg = m.th > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${m.th}.webp" alt="TH${m.th}" class="w-5 h-5 object-contain shrink-0" />` : '';
    const tgts = m.atkDetails.length
      ? m.atkDetails.map(a => `<span class="px-1 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">#${a.defPos} TH${a.defTh || '?'}</span>`).join(' ')
      : '<span class="text-zinc-400">No hits yet</span>';
    return `<div class="px-3 py-2 flex items-center justify-between gap-2 ${m.atkDetails.length ? '' : 'opacity-60'}">` +
      `<div class="flex items-center gap-2 min-w-0"><span class="w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-500 inline-flex items-center justify-center shrink-0">${m.pos}</span>${thImg}<div class="min-w-0"><div class="text-xs font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(m.name)}</div><div class="mt-0.5 flex flex-wrap items-center gap-1 text-[9.5px] font-mono">${tgts}</div></div></div>` +
      `<div class="flex items-center gap-2.5 shrink-0">${oreChip(0, o[0], 'text-ink dark:text-zinc-100')}${oreChip(1, o[1], 'text-purple-600 dark:text-purple-300')}${oreChip(2, o[2], 'text-amber-600 dark:text-amber-300')}</div>` +
    `</div>`;
  }).join('');

  const oreCard = `<div class="rounded-2xl border border-line dark:border-zinc-800 overflow-hidden">` +
    `<div class="p-2.5 bg-zinc-50 dark:bg-zinc-800/60 border-b border-line dark:border-zinc-800 space-y-2">` +
      `<div class="flex flex-wrap items-center justify-between gap-2"><span class="text-xs font-bold text-ink dark:text-zinc-100">Roster Ores</span><div class="flex items-center gap-2.5">${oreChip(0, clanTotals[0], 'text-ink dark:text-zinc-100')}${oreChip(1, clanTotals[1], 'text-purple-600 dark:text-purple-300')}${oreChip(2, clanTotals[2], 'text-amber-600 dark:text-amber-300')}</div></div>` +
      `<div class="flex p-0.5 rounded-xl bg-zinc-200/70 dark:bg-zinc-800">${outTabs}</div>` +
    `</div>` +
    `<div class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${mRows}</div>` +
  `</div>`;

  bodyEl.innerHTML = xpCard + oreCard + `<p class="text-[9.5px] text-center text-zinc-400">Est. from enemy TH max war weight (0★ scales by destruction %; rushed enemy weight may yield slightly less).</p>`;
}
const cbFbK = t => String(t || '').replace(/^#+/, '').toUpperCase().replace(/[^0-9A-Za-z_-]/g, '_');
let cbSnapTab = '';

async function takeRaidSnapshot() {
  if (typeof COC_VERIFY_URL !== 'string' || !COC_VERIFY_URL) return;
  const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null, m = getClanboardMonth();
  if (typeof showToast === 'function') showToast('Syncing season snapshot...');
  try {
    const res = await fetch(COC_VERIFY_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'raidSnapshot', month: m, tag: v?.tag || '' })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) { if (typeof showToast === 'function') showToast(data.error || 'Snapshot failed'); return; }
    const node = m.replace(/[^a-zA-Z0-9_-]/g, '_');
    window.raidHistoryCache = window.raidHistoryCache || {};
    if (data.history) window.raidHistoryCache[node] = data.history; else await initClanboardView(true);
    renderClanboard();
    if (!document.getElementById('cbSnapshotsModal')?.classList.contains('hidden')) renderRaidSnapshotsModal();
    if (typeof showToast === 'function') showToast(`Updated ${m} snapshot!`);
  } catch (e) { if (typeof showToast === 'function') showToast('Snapshot error'); }
}

function ensureRaidSnapshotsModal() {
  if (document.getElementById('cbSnapshotsModal')) return;
  const div = document.createElement('div');
  div.innerHTML = `<div id="cbSnapshotsModal" role="dialog" aria-modal="true" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'cbSnapshotsModal')"><div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('cbSnapshotsModal')"></div><div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()"><div class="px-5 pt-4 pb-3 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0"><div class="min-w-0"><h3 id="cbSnapTitle" class="text-base sm:text-lg font-extrabold text-ink dark:text-zinc-100 truncate">Saved Raid Snapshots</h3><p id="cbSnapSubtitle" class="text-[11px] text-muted dark:text-zinc-400 truncate"></p></div><div class="flex items-center gap-2 shrink-0"><button id="cbSnapSyncBtn" type="button" onclick="takeRaidSnapshot()" class="hidden px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-ink dark:text-zinc-100">Sync</button><button type="button" onclick="closeModal('cbSnapshotsModal')" aria-label="Close snapshots" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm">✕</button></div></div><div id="cbSnapTabs" class="px-5 py-2.5 border-b border-line dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-zinc-50/70 dark:bg-zinc-800/35"></div><div id="cbSnapGrid" class="p-3 sm:p-4 overflow-y-auto overscroll-contain flex-1"></div></div></div>`;
  document.body.appendChild(div.firstElementChild);
}
function setRaidSnapTab(id) { cbSnapTab = id; renderRaidSnapshotsModal(); }
function openRaidSnapshotsModal() { ensureRaidSnapshotsModal(); renderRaidSnapshotsModal(); openModalEl('cbSnapshotsModal'); }

function renderRaidSnapshotsModal() {
  const month = _getSnapMonth(), mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_'), histMap = (window.raidHistoryCache && window.raidHistoryCache[mNode]) || {};
  const d = window.clanInfoCache || {}, rows = sheetCache[month]?.players || [], base = histMap._baseline || {};
  document.getElementById('cbSnapSyncBtn')?.classList.toggle('hidden', !canCopyClanboard());
  const nameMap = new Map(); (d.memberList || []).forEach(m => nameMap.set(cbFbK(m.tag), { name: m.name, tag: m.tag })); rows.forEach(r => nameMap.set(cbFbK(r.tag), { name: r.name, tag: r.tag }));
  const snaps = [];
  if (base.settled?.sheet) snaps.push({ id: 'settled', label: `Settled (${base.settled.wk || 'Sheet'})`, items: Object.entries(base.settled.sheet).map(([k, g]) => ({ ...(nameMap.get(k) || { name: '#' + k, tag: '#' + k }), gold: Number(g) || 0, sub: 'Season Sheet' })) });
  Object.entries(base.weekends || {}).sort((a, b) => b[0].localeCompare(a[0])).forEach(([wk, w]) => { if (w?.sheet) snaps.push({ id: `wk-${wk}`, label: `Pre-${wk}`, items: Object.entries(w.sheet).map(([k, g]) => ({ ...(nameMap.get(k) || { name: '#' + k, tag: '#' + k }), gold: Number(g) || 0, sub: w.derivedFromSettled ? 'Derived Prev' : 'Pre-Wknd' })) }); });
  Object.entries(histMap).filter(([k, v]) => k !== '_baseline' && v?.members?.length).sort((a, b) => b[0].localeCompare(a[0])).forEach(([wk, rs]) => { snaps.push({ id: `api-${wk}`, label: `Raid ${wk}`, items: (rs.members || []).map(m => ({ name: m.name, tag: m.tag, gold: Number(m.loot) || 0, hits: Number(m.attacks) || 0, limit: Number(m.limit) || 6, sub: `${m.attacks || 0}/${m.limit || 6} hits` })) }); });
  const tabsEl = document.getElementById('cbSnapTabs'), gridEl = document.getElementById('cbSnapGrid'), subEl = document.getElementById('cbSnapSubtitle');
  if (!snaps.length) { if (subEl) subEl.textContent = `${month} • No snapshots`; if (tabsEl) tabsEl.innerHTML = _snapMonthSelectHtml('raid'); if (gridEl) gridEl.innerHTML = '<div class="py-10 text-center text-xs text-muted">No snapshots saved yet.</div>'; return; }
  if (!snaps.some(s => s.id === cbSnapTab)) cbSnapTab = snaps[0].id;
  const cur = snaps.find(s => s.id === cbSnapTab) || snaps[0], sorted = [...cur.items].filter(x => x.gold > 0).sort((a, b) => b.gold - a.gold || a.name.localeCompare(b.name));
  const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null, meTag = (curAcc?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase(), meIt = meTag ? cur.items.find(x => String(x.tag || '').toUpperCase() === meTag) : null;
  window._cbActiveSnapPayload = window._cbActiveSnapPayload || {};
  window._cbActiveSnapPayload.raid = { id: cur.id, month, label: cur.label, items: cur.items };
  if (subEl) subEl.textContent = `${month} • ${sorted.length} players • ${(sorted.reduce((s, x) => s + x.gold, 0) / 1000).toFixed(0)}k gold`;
  if (tabsEl) tabsEl.innerHTML = _snapMonthSelectHtml('raid') + snaps.map(s => `<button type="button" onclick="setRaidSnapTab('${escapeHtml(s.id)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${s.id === cur.id ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-line/60 dark:border-zinc-700'}">${escapeHtml(s.label)}</button>`).join('');
  const topBar = `<div class="mb-2.5 rounded-2xl bg-zinc-100/80 dark:bg-zinc-800/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"><div class="min-w-0 truncate">${meIt ? `<span class="font-bold text-ink dark:text-zinc-100">You:</span> <span class="font-mono font-extrabold text-amber-700 dark:text-amber-300">${meIt.gold.toLocaleString()} (${(meIt.gold / 1250).toFixed(2)} pts)</span>` : `<span class="text-muted dark:text-zinc-400">${escapeHtml(cur.label)}</span>`}</div><button type="button" onclick="openSnapOnBoard('raid')" class="px-2.5 py-1 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-bold shrink-0 active:scale-95">Open Board ›</button></div>`;
  if (gridEl) gridEl.innerHTML = topBar + (sorted.length ? `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${sorted.map((x, i) => `<button type="button" data-ptag="${escapeHtml(x.tag)}" data-pname="${escapeHtml(x.name)}" onclick="closeModal('cbSnapshotsModal'); openProfileFromEl(this)" class="w-full text-left rounded-2xl p-2.5 ${String(x.tag || '').toUpperCase() === meTag ? 'bg-blue-50/80 dark:bg-zinc-800 ring-1 ring-blue-500/40' : 'bg-zinc-50 dark:bg-zinc-800/60'}"><div class="flex items-center justify-between gap-1 text-[10px]"><span class="font-bold text-ink dark:text-zinc-100 truncate">${i + 1}. ${escapeHtml(x.name)}</span><span class="font-mono text-zinc-400">${(x.gold / 1250).toFixed(1)}</span></div><div class="mt-1 flex items-baseline justify-between gap-1"><span class="font-mono text-xs font-extrabold text-amber-700 dark:text-amber-300">${x.gold.toLocaleString()}</span><span class="text-[9.5px] font-mono text-zinc-400 truncate">${escapeHtml(x.sub)}</span></div></button>`).join('')}</div>` : '<div class="py-10 text-center text-xs text-muted">No gold recorded.</div>');
}

const CAPITAL_LEAGUE_XP = {
  'bronze iii': 5, 'bronze ii': 10, 'bronze i': 15,
  'silver iii': 20, 'silver ii': 25, 'silver i': 30,
  'gold iii': 35, 'gold ii': 40, 'gold i': 45,
  'crystal iii': 50, 'crystal ii': 60, 'crystal i': 70,
  'master iii': 80, 'master ii': 90, 'master i': 100,
  'champion iii': 110, 'champion ii': 120, 'champion i': 130,
  'titan iii': 140, 'titan ii': 160, 'titan i': 180,
  'legend': 200
};
function getCapitalLeagueXp(name) {
  const k = String(name || '').toLowerCase().replace(/\bleague\b/g, '').replace(/\s+/g, ' ').trim();
  return CAPITAL_LEAGUE_XP[k] || 0;
}
function renderRaidBoard(d, month, sheetRows, sheetMap, canCopy) {
  if (cbSnapInspect.raid) {
    const sp = cbSnapInspect.raid, all = [...(sp.items || [])].sort((a, b) => b.gold - a.gold || a.name.localeCompare(b.name)), list = all.filter(x => !clanboardSearch || x.name.toLowerCase().includes(clanboardSearch) || String(x.tag || '').toLowerCase().includes(clanboardSearch)), totGold = all.reduce((n, x) => n + (Number(x.gold) || 0), 0), done6 = all.filter(x => x.hits && x.hits >= (x.limit || 6)).length;
    const bar = `<div class="space-y-2 text-xs">${_snapBannerHtml('raid', sp)}<div class="flex items-center justify-between gap-2"><span class="font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(sp.label)}</span><button type="button" onclick="openRaidSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div></div>`;
    const trs = list.length ? list.map((x, i) => `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45"><td class="py-1.5 pl-3 pr-1 w-8"><span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-500">${i + 1}</span></td><td class="py-1.5 px-2 min-w-0"><button type="button" data-ptag="${escapeHtml(x.tag)}" data-pname="${escapeHtml(x.name)}" onclick="openProfileFromEl(this)" class="text-left w-full hover:opacity-80"><div class="font-bold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(x.name)}</div><div class="text-[10px] font-mono text-zinc-400">${escapeHtml(x.sub)}</div></button></td><td class="py-1.5 pl-2 pr-3 text-right whitespace-nowrap"><span class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${x.gold.toLocaleString()}</span><div class="text-[10px] font-mono text-amber-700 dark:text-amber-400">${(x.gold / 1250).toFixed(2)} pts</div></td></tr>`).join('') : '<tr><td colspan="3" class="py-12 text-center text-xs text-muted">No snapshot raid gold recorded.</td></tr>';
    return { title: 'Raid Snapshot', bar, tbl: `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-3 pr-1 w-8">#</th><th class="py-2 px-2">Raider</th><th class="py-2 pl-2 pr-3 text-right">Gold / Pts</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`, stats: [['Total Gold', `${(totGold / 1000).toFixed(0)}k`, 'text-amber-600 dark:text-amber-400'], ['Total Pts', (totGold / 1250).toFixed(1), 'text-ink dark:text-zinc-100'], ['6/6 / Raiders', done6 ? `${done6} done` : `${all.length}`, 'text-emerald-600 dark:text-emerald-400']], footer: `Snapshot: ${list.length} of ${all.length} raiders` };
  }
  const mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const histMap = (window.raidHistoryCache && window.raidHistoryCache[mNode]) || {};
  const mergedByWk = new Map();
  Object.entries(histMap).forEach(([wk, hs]) => { if (hs && hs.members?.length) mergedByWk.set(wk, hs); });
  (d.raidSeasons || []).forEach(rs => { const wk = String(rs.startTime || '').slice(0, 10); if (wk && (rs.members?.length || !mergedByWk.has(wk))) mergedByWk.set(wk, rs); });
  const seasons = Array.from(mergedByWk.values()).sort((a, b) => String(b.startTime || '').localeCompare(String(a.startTime || '')));
  const monthSeasons = seasons.filter(s => s.startTime ? sameMonthIso(s.startTime, month) : sameMonthIso(s.endTime, month));
  const curS = monthSeasons[0] || {}, curWk = String(curS.startTime || '').slice(0, 10);
  const curMap = new Map((curS.members || []).map(m => [m.tag.toUpperCase(), m])), monthTotals = new Map();
  monthSeasons.forEach(s => (s.members || []).forEach(m => monthTotals.set(m.tag.toUpperCase(), (monthTotals.get(m.tag.toUpperCase()) || 0) + (m.loot || 0))));
  const baseMap = histMap._baseline || {}, wkEntry = curWk ? baseMap.weekends?.[curWk] : null, settled = baseMap.settled || null, preWk = baseMap.preWeekend || null;
  const roster = new Map();
  (d.memberList || []).forEach(m => roster.set(m.tag.toUpperCase(), { tag: m.tag, name: m.name }));
  (curS.members || []).forEach(m => roster.set(m.tag.toUpperCase(), { tag: m.tag, name: m.name }));
  sheetRows.forEach(r => { if (!roster.has(r.tag.toUpperCase())) roster.set(r.tag.toUpperCase(), { tag: r.tag, name: r.name }); });
  const curFilter = (!canCopy && clanboardFilter === 'diff') ? 'all' : clanboardFilter;

  const full = Array.from(roster.values()).map(p => {
    const k = p.tag.toUpperCase(), pk = cbFbK(p.tag), cm = curMap.get(k), sh = sheetMap.get(k);
    const hits = cm ? cm.attacks : 0, limit = cm ? cm.limit : 6, wkndGold = cm ? cm.loot : 0;
    const apiMonthGold = monthTotals.get(k) || 0, sheetGold = sh ? sh.raidRaw : 0, prevApi = Math.max(0, apiMonthGold - wkndGold);
    const midApiGold = (settled?.wk && curWk) ? monthSeasons.reduce((acc, s) => {
      const swk = String(s.startTime || '').slice(0, 10);
      if (swk > settled.wk && swk < curWk) { const mm = (s.members || []).find(x => String(x.tag || '').toUpperCase() === k); if (mm) acc += (mm.loot || 0); }
      return acc;
    }, 0) : 0;
    let prevGold = prevApi;
    if (wkEntry?.sheet && !wkEntry.partialZeroOnly) prevGold = wkEntry.sheet[pk] !== undefined ? Math.max(prevApi, Number(wkEntry.sheet[pk]) || 0) : prevApi;
    else if (settled?.sheet) {
      if (curWk && settled.wk === curWk && settled.sheet[pk] !== undefined) {
        const sv = Number(settled.sheet[pk]) || 0;
        const settledAfter = settled.capturedAt && curS.startTime && Date.parse(settled.capturedAt) > Date.parse(curS.startTime);
        prevGold = (settledAfter && sv >= prevApi + wkndGold) ? (sv - wkndGold) : Math.max(prevApi, sv);
      } else if (settled.sheet[pk] !== undefined) prevGold = Math.max(prevApi, (Number(settled.sheet[pk]) || 0) + midApiGold);
    } else if (preWk?.sheet && (!curWk || (preWk.lastEndedWk && preWk.lastEndedWk !== curWk))) prevGold = preWk.sheet[pk] !== undefined ? Math.max(prevApi, Number(preWk.sheet[pk]) || 0) : prevApi;
    return { ...p, hits, limit, wkndGold, prevApi: prevGold, sheetGold, recGold: prevGold + wkndGold };
  }).sort((a, b) => b.recGold - a.recGold || b.wkndGold - a.wkndGold || a.name.localeCompare(b.name));

  const list = full.filter(p => (!clanboardSearch || p.name.toLowerCase().includes(clanboardSearch) || p.tag.toLowerCase().includes(clanboardSearch)) && (curFilter !== 'todo' || p.hits < p.limit || !p.hits) && (curFilter !== 'diff' || (p.recGold > 0 && p.recGold !== p.sheetGold)));
  const stats = [['Month Gold', `${(full.reduce((s, p) => s + p.recGold, 0) / 1000).toFixed(0)}k`, 'text-amber-600 dark:text-amber-400'], ['6/6 Done', String(full.filter(p => p.hits >= p.limit && p.hits > 0).length), 'text-emerald-600 dark:text-emerald-400'], ['Needs Hits', String(full.filter(p => !p.hits || p.hits < p.limit).length), 'text-ink dark:text-zinc-100']];

  const trs = list.length ? list.map((p, idx) => {
    const recGold = p.recGold, z = recGold <= 0, pts = Number((recGold / 1250).toFixed(2)), ptsDiff = Number((pts - (p.sheetGold / 1250)).toFixed(2));
    const goldEl = z ? `<span class="font-mono text-xs text-zinc-400">0</span>` : (canCopy && curFilter === 'diff' ? `<button type="button" onclick="copyText('${recGold}', 'Copied ${recGold.toLocaleString()}')" class="px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 active:scale-95 tabular-nums">${recGold.toLocaleString()}${CB_COPY_SVG}</button>` : `<span class="font-mono text-xs sm:text-sm font-extrabold text-ink dark:text-zinc-100 tabular-nums">${recGold.toLocaleString()}</span>`);
    const hitsCls = p.hits >= p.limit && p.hits > 0 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400';
    const diffEl = canCopy && Math.abs(ptsDiff) >= 0.01 ? `<span class="font-mono text-[10px] font-bold ${ptsDiff > 0 ? 'text-emerald-600' : 'text-amber-600'}">${ptsDiff > 0 ? '+' : ''}${ptsDiff.toFixed(2)}</span>` : (recGold > 0 && recGold === p.sheetGold ? '<span class="text-[10px] font-bold text-emerald-600">✓</span>' : '');
    return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45 transition-colors">` +
      `<td class="py-1.5 pl-3.5 pr-1 w-9"><span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-500">${idx + 1}</span></td>` +
      `<td class="py-1.5 px-2"><button type="button" data-ptag="${escapeHtml(p.tag)}" data-pname="${escapeHtml(p.name)}" onclick="openProfileFromEl(this)" class="text-left w-full hover:opacity-80"><div class="flex items-center min-w-0"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate max-w-[140px] sm:max-w-none">${escapeHtml(p.name)}</span>${cbVerifiedBadge(p.tag)}</div><div class="text-[10px] font-mono text-zinc-400 mt-0.5">${p.prevApi > 0 ? `Prev ${p.prevApi.toLocaleString()} • ` : ''}Wknd ${p.wkndGold.toLocaleString()}</div></button></td>` +
      `<td class="py-1.5 px-2 text-center whitespace-nowrap"><span class="px-2 py-0.5 rounded-full font-mono text-[10.5px] font-bold ${hitsCls}">${p.hits}/${p.limit}</span></td>` +
      `<td class="py-1.5 pl-2 pr-3.5 text-right whitespace-nowrap">${goldEl}<div class="text-[10px] font-mono text-amber-700 dark:text-amber-400 mt-0.5">${pts.toFixed(2)} pts ${diffEl}</div></td></tr>`;
  }).join('') : `<tr><td colspan="4" class="py-12 text-center text-xs text-muted">No raid data found.</td></tr>`;

  const tbl = `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-3.5 pr-1 w-9">#</th><th class="py-2 px-2">Raider</th><th class="py-2 px-2 text-center">Hits</th><th class="py-2 pl-2 pr-3.5 text-right">Gold / Pts</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`;

  const rTabs = [['all','All'],['todo','Needs Hits'], ...(canCopy ? [['diff','Changes']] : [])];
  const getRaidStatusHtml = () => {
    const cds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
    const fCd = ms => typeof fmtCdAt === 'function' ? fmtCdAt(ms, 1) : '';
    const isLive = curS.state === 'ongoing' || Boolean(cds?.raidStarted?.live);
    if (isLive) {
      const endCd = curS.endTime ? fmtIsoCd(curS.endTime) : (cds?.raidStarted?.live ? fCd(cds.raidStarted.ms) : '');
      return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">Live${endCd ? ' • ' + endCd : ''}</span>`;
    }
    const nextCd = cds?.raidStarted ? fCd(cds.raidStarted.ms) : '';
    return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">${curS.state === 'ended' ? 'Ended' : 'Idle'}${nextCd ? ' • Next ' + nextCd : ''}</span>`;
  };
  window._cbRaidStatusFn = getRaidStatusHtml;
  const raidCds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
  const raidLiveActive = curS.state === 'ongoing' || Boolean(raidCds?.raidStarted?.live);
  window._cbActive = window._cbActive || {};
  window._cbActive.raid = raidLiveActive;
  window._cbSyncFn = window._cbSyncFn || {};
  window._cbSyncFn.raid = () => getBoardSyncLineText('raid', d.updatedAt, raidLiveActive, canCopy);
  const bar = `<div class="space-y-2 text-xs"><div class="flex items-center justify-between gap-2"><div class="flex items-center gap-1.5 min-w-0"><span class="font-bold text-ink dark:text-zinc-100">${monthSeasons.length} Weekend${monthSeasons.length===1?'':'s'}</span><span id="cbRaidStatusPill">${getRaidStatusHtml()}</span></div><button type="button" onclick="openRaidSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div>${(() => { const capL = d.capitalLeague || '', capXp = getCapitalLeagueXp(capL); return `<div class="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-zinc-400"><span id="cbRaidSyncLine">${getBoardSyncLineText('raid', d.updatedAt, raidLiveActive, canCopy)}</span>${capXp > 0 ? `<span class="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-300 font-semibold">${escapeHtml(capL.replace(/\s+League/i, ''))} • ${xpIconHtml('w-3 h-3')}+${capXp}/wknd</span>` : ''}</div>`; })()}<div class="inline-flex flex-wrap gap-1">${rTabs.map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${curFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div></div>`;
  return { title: 'Raid Board', bar, tbl, stats, footer: `Showing ${list.length} of ${full.length} raiders` };
}

function isCgBoardActive(monthStr, sheetRows) {
  if (sheetRows && sheetRows.some(p => p.cgRaw > 0)) return { active: true };
  const p = typeof getClanNowParts === 'function' ? getClanNowParts() : null, mv = typeof parseMonthValue === 'function' ? parseMonthValue(monthStr) : null;
  if (!p || mv === null) return { active: true };
  const nowV = p.year * 12 + p.monthIndex;
  if (mv !== nowV) return { active: mv < nowV, startAt: '', prepAt: '' };
  let hr = 0; try { hr = parseInt(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', hour12: false }).format(new Date()), 10) || 0; } catch (e) {}
  if (p.day > 22 || (p.day === 22 && hr >= 8)) return { active: true };
  const cds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
  const fmt = ts => ts ? new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  return { active: false, startAt: fmt(cds?.cgStarted?.at), prepAt: fmt(cds?.cgSoon?.at) };
}

let cbCgSnapTab = 'live';
async function takeCgSnapshot() {
  if (typeof COC_VERIFY_URL !== 'string' || !COC_VERIFY_URL) return;
  const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null, m = getClanboardMonth();
  if (typeof showToast === 'function') showToast('Syncing live CG achievements...');
  try {
    const runPass = () => fetch(COC_VERIFY_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cgSnapshot', month: m, tag: v?.tag || '' })
    }).then(async r => ({ ok: r.ok, d: await r.json().catch(() => ({})) }));
    let { ok, d: data } = await runPass();
    if (!ok || !data.ok) { if (typeof showToast === 'function') showToast(data.error || 'Sync failed'); return; }
    let passes = 0;
    while (data.remaining > 0 && passes < 4) {
      passes++;
      const pn = await runPass();
      if (!pn.ok || !pn.d?.ok) break;
      data = pn.d;
    }
    const node = m.replace(/[^a-zA-Z0-9_-]/g, '_');
    window.cgHistoryCache = window.cgHistoryCache || {};
    if (data.history) window.cgHistoryCache[node] = data.history; else await initClanboardView(true);
    renderClanboard();
    if (!document.getElementById('cbCgSnapshotsModal')?.classList.contains('hidden')) renderCgSnapshotsModal();
    if (typeof showToast === 'function') showToast(`Synced ${Object.keys(data.history?.live || {}).length} CG players!`);
  } catch (e) { if (typeof showToast === 'function') showToast('CG sync error'); }
}
function ensureCgSnapshotsModal() {
  if (document.getElementById('cbCgSnapshotsModal')) return;
  const div = document.createElement('div');
  div.innerHTML = `<div id="cbCgSnapshotsModal" role="dialog" aria-modal="true" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'cbCgSnapshotsModal')"><div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('cbCgSnapshotsModal')"></div><div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()"><div class="px-5 pt-4 pb-3 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0"><div class="min-w-0"><h3 class="text-base sm:text-lg font-extrabold text-ink dark:text-zinc-100 truncate">CG Achievement Snapshots</h3><p id="cbCgSnapSubtitle" class="text-[11px] text-muted dark:text-zinc-400 truncate"></p></div><div class="flex items-center gap-2 shrink-0"><button id="cbCgSnapSyncBtn" type="button" onclick="takeCgSnapshot()" class="hidden px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-ink dark:text-zinc-100">Sync</button><button type="button" onclick="closeModal('cbCgSnapshotsModal')" aria-label="Close snapshots" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm">✕</button></div></div><div id="cbCgSnapTabs" class="px-5 py-2.5 border-b border-line dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-zinc-50/70 dark:bg-zinc-800/35"></div><div id="cbCgSnapGrid" class="p-3 sm:p-4 overflow-y-auto overscroll-contain flex-1"></div></div></div>`;
  document.body.appendChild(div.firstElementChild);
}
function setCgSnapTab(id) { cbCgSnapTab = id; renderCgSnapshotsModal(); }
function openCgSnapshotsModal() { ensureCgSnapshotsModal(); renderCgSnapshotsModal(); openModalEl('cbCgSnapshotsModal'); }

const CG_PICKS_KEY = 'meteors_cg_picks_v1';
const CG_REWARDS_BY_MONTH = {
  'December 2026': [
    { tier: 1, rom: 'I', req: 3000, items: [
      { id: 'gold30', name: '30% Gold', kind: 'gold', icon: 'other/gold', role: 'res', gems: 0 },
      { id: 'ctpot', name: 'Clock Tower', kind: 'magic', icon: 'clock_tower_potion', role: 'bb', gems: 10 },
      { id: 'gems20', name: '20 Gems', kind: 'gems', icon: 'other/gems', role: 'gems', gems: 20 }
    ]},
    { tier: 2, rom: 'II', req: 7500, items: [
      { id: 'de40', name: '40% DE', kind: 'de', icon: 'other/dark_elixir', role: 'res', gems: 0, note: 'TH6: Res Pot' },
      { id: 'heropot', name: 'Hero Potion', kind: 'magic', icon: 'hero_potion', role: 'hero', gems: 10, note: 'or Star Jar' },
      { id: 'respot', name: 'Resource Pot', kind: 'magic', icon: 'resource_potion', role: 'util', gems: 10 }
    ]},
    { tier: 3, rom: 'III', req: 12000, items: [
      { id: 'shovel', name: 'Shovel', kind: 'magic', icon: 'shovel_of_obstacles', role: 'shovel', gems: 50 },
      { id: 'labpot', name: 'Research Pot', kind: 'magic', icon: 'research_potion', role: 'lab', gems: 10 },
      { id: 'gems50', name: '50 Gems', kind: 'gems', icon: 'other/gems', role: 'gems', gems: 50 }
    ]},
    { tier: 4, rom: 'IV', req: 18000, items: [
      { id: 'gold70', name: '70% Gold', kind: 'gold', icon: 'other/gold', role: 'res', gems: 0 },
      { id: 'suppot', name: 'Super Potion', kind: 'magic', icon: 'super_potion', role: 'util', gems: 10 },
      { id: 'rings6', name: '6× Wall Ring', kind: 'magic', icon: 'wall_ring', role: 'walls', gems: 30 }
    ]},
    { tier: 5, rom: 'V', req: 30000, items: [
      { id: 'elix90', name: '90% Elixir', kind: 'elixir', icon: 'other/elixir', role: 'res', gems: 0 },
      { id: 'runebb', name: 'BB Elix Rune', kind: 'magic', icon: 'rune_of_builder_elixir', role: 'bb_rune', gems: 50 },
      { id: 'bldpot2', name: '2× Builder Pot', kind: 'magic', icon: 'builder_potion', role: 'bld', gems: 20 }
    ]},
    { tier: 6, rom: 'VI', req: 50000, items: [
      { id: 'boh', name: 'Book of Heroes', kind: 'magic', icon: 'book_of_heroes', role: 'boh', gems: 50 },
      { id: 'runeg', name: 'Rune of Gold', kind: 'magic', icon: 'rune_of_gold', role: 'rune', gems: 50 },
      { id: 'gems100', name: '100 Gems', kind: 'gems', icon: 'other/gems', role: 'gems', gems: 100 }
    ]}
  ]
};
function evalCgRewardItem(it, pd) {
  const th = pd?.townHallLevel || 0, bh = pd?.builderHallLevel || 0;
  const hv = (pd?.heroes || []).filter(h => h.village === 'home');
  const heroesNeed = pd ? hv.some(h => h.level < h.maxLevel) : true;
  const labNeed = pd ? [...(pd.troops || []), ...(pd.spells || [])].some(x => x.village === 'home' && x.level < x.maxLevel) : true;
  const bbNeed = pd ? (bh < 10 || (pd.heroes || []).some(h => h.village === 'builderBase' && h.level < h.maxLevel)) : true;
  const thMaxed = pd && !heroesNeed && !labNeed;
  let pct = 50;
  if (it.role === 'gems') pct = it.gems >= 100 ? (thMaxed ? 100 : 92) : (it.gems >= 50 ? (labNeed ? 88 : 100) : 100);
  else if (it.role === 'boh') pct = heroesNeed ? 100 : 70;
  else if (it.role === 'bld') pct = thMaxed ? 55 : 100;
  else if (it.role === 'lab') pct = labNeed ? 100 : 50;
  else if (it.role === 'walls') pct = 100;
  else if (it.role === 'shovel') pct = thMaxed ? 98 : 86;
  else if (it.role === 'bb_rune') pct = bbNeed ? 85 : 78;
  else if (it.role === 'rune') pct = thMaxed ? 75 : 85;
  else if (it.role === 'hero') pct = (th >= 7 && heroesNeed) ? 95 : 65;
  else if (it.role === 'bb') pct = bbNeed ? 75 : 50;
  else if (it.role === 'util') pct = 60;
  else if (it.role === 'res') pct = thMaxed ? 20 : 45;
  return { pct, gems: it.gems || 0 };
}

function cgRewardUrls(it) {
  const base = 'https://assets.clashk.ing/';
  if (it.kind === 'magic') {
    const k = it.icon;
    return [base + 'magic_items/' + k + '.webp', base + 'magic_items/' + k + '.png', base + 'magic_items/' + k + 's.webp'];
  }
  const n = it.icon.replace('other/', '');
  return [base + 'resources/' + n + '.webp', base + 'other/' + n + '.webp', base + 'magic_items/' + n + '.webp'];
}

function cgRewardBadgeMeta(it) {
  if (it.kind === 'gold') return ['Au', 'bg-amber-500/15 text-amber-700 dark:text-amber-300'];
  if (it.kind === 'elixir') return ['El', 'bg-rose-500/15 text-rose-600 dark:text-rose-300'];
  if (it.kind === 'de') return ['DE', 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'];
  if (it.kind === 'gems') return ['◆', 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'];
  return [it.name.slice(0, 2).toUpperCase(), 'bg-blue-500/10 text-blue-600 dark:text-sky-300'];
}

function cgRewardImgHtml(it, sizeCls = 'w-8 h-8') {
  const urls = cgRewardUrls(it);
  const [abbr, bCls] = cgRewardBadgeMeta(it);
  const fb = "var f=this.dataset.fb?this.dataset.fb.split('|'):[];if(f.length){var n=f.shift();this.dataset.fb=f.join('|');this.src=n;}else{this.classList.add('hidden');if(this.nextElementSibling)this.nextElementSibling.classList.remove('hidden');}";
  return '<img src="' + escapeHtml(urls[0]) + '" data-fb="' + escapeHtml(urls.slice(1).join('|')) + '" alt="' + escapeHtml(it.name) + '" onerror="' + fb + '" class="' + sizeCls + ' object-contain shrink-0" />' +
    '<span class="hidden ' + sizeCls + ' rounded-xl flex items-center justify-center text-[10px] font-extrabold shrink-0 ' + bCls + '">' + escapeHtml(abbr) + '</span>';
}

function getCgPicks(month) {
  try { return (JSON.parse(localStorage.getItem(CG_PICKS_KEY) || '{}') || {})[month] || {}; }
  catch (e) { return {}; }
}

function toggleCgRewardPick(month, tier, itemId, hasBonus) {
  let all = {};
  try { all = JSON.parse(localStorage.getItem(CG_PICKS_KEY) || '{}') || {}; } catch (e) {}
  const mPicks = all[month] || {};
  const arr = Array.isArray(mPicks[tier]) ? [...mPicks[tier]] : [];
  const idx = arr.indexOf(itemId);
  if (idx >= 0) {
    arr.splice(idx, 1);
  } else {
    const bonusUsedElsewhere = Object.entries(mPicks).some(([t, a]) => Number(t) !== tier && Array.isArray(a) && a.length > 1);
    const maxForTier = (hasBonus && !bonusUsedElsewhere) ? 2 : 1;
    if (arr.length >= maxForTier) arr.shift();
    arr.push(itemId);
  }
  mPicks[tier] = arr;
  all[month] = mPicks;
  try { localStorage.setItem(CG_PICKS_KEY, JSON.stringify(all)); } catch (e) {}
  renderCgRewardsModal();
}

function ensureCgRewardsModal() {
  if (document.getElementById('cbCgRewardsModal')) return;
  const div = document.createElement('div');
  div.innerHTML = `<div id="cbCgRewardsModal" role="dialog" aria-modal="true" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'cbCgRewardsModal')"><div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('cbCgRewardsModal')"></div><div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()"><div class="px-5 pt-4 pb-3 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0"><div class="min-w-0"><h3 class="text-base sm:text-lg font-extrabold text-ink dark:text-zinc-100 truncate">Clan Games Rewards</h3><p id="cbCgRewSubtitle" class="text-[11px] text-muted dark:text-zinc-400 truncate"></p></div><button type="button" onclick="closeModal('cbCgRewardsModal')" aria-label="Close rewards" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0">✕</button></div><div id="cbCgRewBody" class="p-2.5 sm:p-3 overflow-y-auto overscroll-contain flex-1 space-y-1.5"></div></div></div>`;
  document.body.appendChild(div.firstElementChild);
}

function autoPickBestCgRewards(month, totalCg, hasBonus) {
  const tiers = CG_REWARDS_BY_MONTH[month];
  if (!tiers) return;
  const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const meTag = (curAcc?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase();
  const pd = meTag ? window.cocPlayerDetailsCache?.[meTag]?.data : null;
  const mPicks = {};
  let bestBonus = null;
  tiers.forEach(t => {
    const scored = t.items.map(it => ({ it, ...evalCgRewardItem(it, pd) })).sort((a, b) => b.pct - a.pct || b.gems - a.gems);
    mPicks[t.tier] = [scored[0].it.id];
    if (totalCg >= t.req && scored[1]) {
      const bScore = scored[1].pct + t.tier * 2;
      if (!bestBonus || bScore > bestBonus.bScore) bestBonus = { tier: t.tier, id: scored[1].it.id, bScore };
    }
  });
  if (hasBonus && bestBonus) mPicks[bestBonus.tier].push(bestBonus.id);
  let all = {};
  try { all = JSON.parse(localStorage.getItem(CG_PICKS_KEY) || '{}') || {}; } catch (e) {}
  all[month] = mPicks;
  try { localStorage.setItem(CG_PICKS_KEY, JSON.stringify(all)); } catch (e) {}
  renderCgRewardsModal();
}
function openCgRewardsModal() {
  ensureCgRewardsModal();
  renderCgRewardsModal();
  openModalEl('cbCgRewardsModal');
  const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const meTag = (curAcc?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase();
  if (meTag && typeof fetchCocPlayerDetails === 'function' && !window.cocPlayerDetailsCache?.[meTag]?.data) {
    fetchCocPlayerDetails(meTag).then(res => {
      if (res && !document.getElementById('cbCgRewardsModal')?.classList.contains('hidden')) renderCgRewardsModal();
    }).catch(() => {});
  }
}

function renderCgRewardsModal() {
  const { month, rows } = getSheetMapForBoard();
  const mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const liveMap = (window.cgHistoryCache && window.cgHistoryCache[mNode]?.live) || {};
  const totalCg = rows.reduce((s, p) => s + Math.max(p.cgRaw || 0, Number(liveMap[cbFbK(p.tag)]?.gain || 0)), 0);
  const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const meTag = (curAcc?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase();
  const meRow = meTag ? rows.find(r => r.tag.toUpperCase() === meTag) : null;
  const myScore = meTag ? Math.max(meRow?.cgRaw || 0, Number(liveMap[cbFbK(meTag)]?.gain || 0)) : 0;
  const hasBonus = myScore >= 4000 || !meTag;
  const tiers = CG_REWARDS_BY_MONTH[month] || null;
  const unlockedCnt = tiers ? tiers.filter(t => totalCg >= t.req).length : 0;

  const subEl = document.getElementById('cbCgRewSubtitle'), bodyEl = document.getElementById('cbCgRewBody');
  if (subEl) subEl.textContent = month + ' • ' + unlockedCnt + '/6 Tiers Unlocked' + (meTag ? (myScore >= 4000 ? ' • +1 Bonus Pick Unlocked' : ' • ' + (4000 - myScore).toLocaleString() + ' pts to Bonus Pick') : ' • +1 Bonus Pick at 4,000 pts');
  if (!bodyEl) return;
  if (!tiers) {
    bodyEl.innerHTML = '<div class="py-10 text-center space-y-1.5"><div class="text-sm font-bold text-ink dark:text-zinc-100">Rewards Not Published Yet</div><p class="text-xs text-muted dark:text-zinc-400">The Clash of Clans API does not publish Clan Games reward tiers automatically.</p></div>';
    return;
  }

  const pd = meTag ? window.cocPlayerDetailsCache?.[meTag]?.data : null;
  const picks = getCgPicks(month);
  const pickedNames = [];
  let totalGemSell = 0;
  const rowsHtml = tiers.map(t => {
    const hit = totalCg >= t.req;
    const tPicks = Array.isArray(picks[t.tier]) ? picks[t.tier] : [];
    const scoredList = t.items.map(it => ({ id: it.id, ...evalCgRewardItem(it, pd) })).sort((a, b) => b.pct - a.pct || b.gems - a.gems);
    const bestId = scoredList[0]?.id;
    const cards = t.items.map(it => {
      const sel = tPicks.includes(it.id), isBest = it.id === bestId;
      const ev = evalCgRewardItem(it, pd);
      if (sel && hit) { pickedNames.push(it.name); totalGemSell += ev.gems; }
      const cls = sel
        ? 'border-emerald-500 ring-1 ring-emerald-500/40 bg-emerald-500/10 dark:bg-emerald-500/15'
        : 'border-line/70 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/45 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/75';
      const metaBadge = isBest
        ? '<span class="px-1 py-0.2 rounded text-[8.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">Best ' + ev.pct + '%</span>'
        : '<span class="text-[8.5px] font-mono text-zinc-400">' + ev.pct + '%</span>';
      return '<button type="button" onclick="toggleCgRewardPick(\'' + escapeHtml(month) + '\', ' + t.tier + ', \'' + it.id + '\', ' + (hasBonus ? 'true' : 'false') + ')" class="relative rounded-xl border px-1.5 py-1.5 flex flex-col items-center text-center gap-0.5 active:scale-[0.97] transition-all ' + cls + '">' +
        (sel ? '<span class="absolute top-1 right-1.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">✓</span>' : '') +
        '<div class="leading-none">' + metaBadge + '</div>' +
        cgRewardImgHtml(it, 'w-6 h-6') +
        '<div class="text-[10px] font-bold text-ink dark:text-zinc-100 leading-tight truncate max-w-full">' + escapeHtml(it.name) + '</div>' +
        '<div class="text-[8.5px] font-mono text-zinc-400 leading-none">' + (ev.gems > 0 ? ev.gems + '◆ sell' : (it.note || 'Loot')) + '</div>' +
      '</button>';
    }).join('');
    return '<div class="rounded-2xl border ' + (hit ? 'border-emerald-500/20 bg-white dark:bg-zinc-900' : 'border-line/60 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/60 opacity-75') + ' p-2 space-y-1.5">' +
      '<div class="flex items-center justify-between gap-2 text-[11px]">' +
      '<div class="flex items-center gap-1.5"><span class="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-extrabold ' + (hit ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500') + '">' + t.rom + ' • ' + (t.req / 1000) + 'k</span></div>' +
      '<span class="text-[10px] font-semibold ' + (hit ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400') + '">' + (hit ? 'Unlocked ✓' : (t.req - totalCg).toLocaleString() + ' needed') + '</span></div>' +
      '<div class="grid grid-cols-3 gap-1.5">' + cards + '</div></div>';
  }).join('');

  const accNote = pd ? ('TH' + pd.townHallLevel + ' Eval') : 'Account Eval';
  const summary = '<div class="rounded-2xl bg-zinc-100/80 dark:bg-zinc-800/60 p-2.5 flex items-center justify-between gap-2 text-xs">' +
    '<div class="min-w-0"><div class="flex items-center gap-1.5"><span class="font-bold text-ink dark:text-zinc-100">' + pickedNames.length + '/' + (unlockedCnt + (hasBonus && unlockedCnt > 0 ? 1 : 0)) + ' Picks</span><span class="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">' + totalGemSell + '◆ value</span><span class="text-[10px] font-mono text-zinc-400">' + accNote + '</span></div><div class="text-[10.5px] text-muted dark:text-zinc-400 truncate mt-0.5">' + (pickedNames.length ? escapeHtml(pickedNames.join(', ')) : 'Tap Auto-Pick or select items') + '</div></div>' +
    '<button type="button" onclick="autoPickBestCgRewards(\'' + escapeHtml(month) + '\', ' + totalCg + ', ' + (hasBonus ? 'true' : 'false') + ')" class="px-2.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[10.5px] font-bold shrink-0 active:scale-95">Auto-Pick</button></div>';
  bodyEl.innerHTML = summary + rowsHtml + '<p class="text-[9.5px] text-center text-zinc-400 pt-0.5">CoC API does not expose magic item stash • Scored via your TH/Hero/Lab profile + ◆ sell value.</p>';
}
function renderCgSnapshotsModal() {
  const month = _getSnapMonth(), mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_'), cgHist = (window.cgHistoryCache && window.cgHistoryCache[mNode]) || {};
  const d = window.clanInfoCache || {}, rows = sheetCache[month]?.players || [];
  document.getElementById('cbCgSnapSyncBtn')?.classList.toggle('hidden', !canCopyClanboard());
  const nameMap = new Map(); (d.memberList || []).forEach(m => nameMap.set(cbFbK(m.tag), { name: m.name, tag: m.tag })); rows.forEach(r => nameMap.set(cbFbK(r.tag), { name: r.name, tag: r.tag }));
  const tabs = [
    { id: 'live', label: 'Live CG', items: Object.entries(cgHist.live || {}).map(([k, v]) => ({ ...(nameMap.get(k) || { name: v.name || '#' + k, tag: '#' + k }), val: Number(v.gain) || 0, sub: `Ach ${(v.val || 0).toLocaleString()}` })).filter(x => x.val > 0) },
    { id: 'base', label: 'Pre-CG Baseline', items: Object.entries(cgHist.baseline || {}).map(([k, v]) => ({ ...(nameMap.get(k) || { name: '#' + k, tag: '#' + k }), val: Number(v) || 0, sub: 'Lifetime Base' })).filter(x => x.val > 0) },
    { id: 'sheet', label: 'Sheet', items: rows.map(r => ({ name: r.name, tag: r.tag, val: r.cgRaw || 0, sub: `${(r.cgRaw / 100).toFixed(2)} pts` })).filter(x => x.val > 0) }
  ];
  const cur = tabs.find(t => t.id === cbCgSnapTab) || tabs[0], sorted = [...cur.items].sort((a, b) => b.val - a.val || a.name.localeCompare(b.name));
  const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null, meTag = (curAcc?.tag || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer()?.tag : '') || '').toUpperCase(), meIt = meTag ? cur.items.find(x => String(x.tag || '').toUpperCase() === meTag) : null;
  window._cbActiveSnapPayload = window._cbActiveSnapPayload || {};
  window._cbActiveSnapPayload.cg = { id: cur.id, month, label: cur.label, items: cur.items };
  const subEl = document.getElementById('cbCgSnapSubtitle'), tabsEl = document.getElementById('cbCgSnapTabs'), gridEl = document.getElementById('cbCgSnapGrid');
  if (subEl) subEl.textContent = `${month} • ${sorted.length} players${cgHist.updatedAt ? ' • Synced ' + new Date(cgHist.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}`;
  if (tabsEl) tabsEl.innerHTML = _snapMonthSelectHtml('cg') + tabs.map(t => `<button type="button" onclick="setCgSnapTab('${t.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${t.id === cur.id ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-line/60 dark:border-zinc-700'}">${escapeHtml(t.label)}</button>`).join('');
  const topBar = cur.id !== 'base' ? `<div class="mb-2.5 rounded-2xl bg-zinc-100/80 dark:bg-zinc-800/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"><div class="min-w-0 truncate">${meIt ? `<span class="font-bold text-ink dark:text-zinc-100">You:</span> <span class="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">${meIt.val.toLocaleString()} (${(meIt.val / 100).toFixed(2)} pts)</span>` : `<span class="text-muted dark:text-zinc-400">${escapeHtml(cur.label)}</span>`}</div><button type="button" onclick="openSnapOnBoard('cg')" class="px-2.5 py-1 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-bold shrink-0 active:scale-95">Open Board ›</button></div>` : '';
  if (gridEl) gridEl.innerHTML = topBar + (sorted.length ? `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${sorted.map((x, i) => `<button type="button" data-ptag="${escapeHtml(x.tag)}" data-pname="${escapeHtml(x.name)}" onclick="closeModal('cbCgSnapshotsModal'); openProfileFromEl(this)" class="w-full text-left rounded-2xl p-2.5 ${String(x.tag || '').toUpperCase() === meTag ? 'bg-blue-50/80 dark:bg-zinc-800 ring-1 ring-blue-500/40' : 'bg-zinc-50 dark:bg-zinc-800/60'}"><div class="flex items-center justify-between gap-1 text-[10px]"><span class="font-bold text-ink dark:text-zinc-100 truncate">${i + 1}. ${escapeHtml(x.name)}</span></div><div class="mt-1 flex items-baseline justify-between gap-1"><span class="font-mono text-xs font-extrabold text-emerald-600 dark:text-emerald-400">${x.val.toLocaleString()}</span><span class="text-[9.5px] font-mono text-zinc-400 truncate">${escapeHtml(x.sub)}</span></div></button>`).join('')}</div>` : '<div class="py-10 text-center text-xs text-muted">No snapshot data yet.</div>');
}

window._cbNextRefreshAt = window._cbNextRefreshAt || {};
function getBoardSyncLineText(tab, updatedAt, isActive, canCopy) {
  const t = updatedAt ? new Date(updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  if (isActive && canCopy && !window._cbNextRefreshAt[tab]) window._cbNextRefreshAt[tab] = Date.now() + 60000;
  return t ? `Synced ${t}` : 'Syncing...';
}
async function refreshActiveBoardOnly(tab) {
  window._cbBoardRefreshing = window._cbBoardRefreshing || {};
  if (window._cbBoardRefreshing[tab] || typeof COC_VERIFY_URL !== 'string' || !COC_VERIFY_URL) return;
  window._cbBoardRefreshing[tab] = true;
  try {
    const m = getClanboardMonth(), node = String(m || '').replace(/[^a-zA-Z0-9_-]/g, '_');
    if (tab === 'cg') {
      const r = await fetch(`${COC_VERIFY_URL}?cgHistory=${encodeURIComponent(node)}&fresh=1`, { cache: 'no-store' });
      const d = r.ok ? await r.json() : null;
      if (d) {
        window.cgHistoryCache = window.cgHistoryCache || {};
        window.cgHistoryCache[node] = d;
        window._cgHistAt = window._cgHistAt || {};
        window._cgHistAt[node] = Date.now();
      }
    } else {
      const tasks = [loadClanHomeInfo(true).catch(() => {})];
      if (tab === 'raid') {
        tasks.push(
          fetch(`${COC_VERIFY_URL}?raidHistory=${encodeURIComponent(node)}&fresh=1`, { cache: 'no-store' })
            .then(r => r.ok ? r.json() : null)
            .then(d => { if (d) { window.raidHistoryCache = window.raidHistoryCache || {}; window.raidHistoryCache[node] = d; } })
            .catch(() => {})
        );
      }
      await Promise.all(tasks);
    }
  } catch (e) {
  } finally {
    window._cbBoardRefreshing[tab] = false;
    window._cbNextRefreshAt[tab] = Date.now() + 60000;
    if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && clanboardTab === tab) renderClanboard();
  }
}
function renderCgBoard(month, sheetRows, canCopy) {
  if (cbSnapInspect.cg) {
    const sp = cbSnapInspect.cg, all = [...(sp.items || [])].sort((a, b) => b.val - a.val || a.name.localeCompare(b.name)), list = all.filter(x => !clanboardSearch || x.name.toLowerCase().includes(clanboardSearch) || String(x.tag || '').toLowerCase().includes(clanboardSearch)), totCg = all.reduce((n, x) => n + (Number(x.val) || 0), 0);
    const bar = `<div class="space-y-2 text-xs">${_snapBannerHtml('cg', sp)}<div class="flex items-center justify-between gap-2"><span class="font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(sp.label)}</span><button type="button" onclick="openCgSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div></div>`;
    const trs = list.length ? list.map((x, i) => `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45"><td class="py-1.5 pl-3 pr-1 w-8"><span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-500">${i + 1}</span></td><td class="py-1.5 px-2 min-w-0"><button type="button" data-ptag="${escapeHtml(x.tag)}" data-pname="${escapeHtml(x.name)}" onclick="openProfileFromEl(this)" class="text-left w-full hover:opacity-80"><div class="font-bold text-xs text-ink dark:text-zinc-100 truncate">${escapeHtml(x.name)}</div><div class="text-[10px] font-mono text-zinc-400">${escapeHtml(x.sub)}</div></button></td><td class="py-1.5 pl-2 pr-3 text-right whitespace-nowrap"><span class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${x.val.toLocaleString()}</span><div class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">${(x.val / 100).toFixed(2)} pts</div></td></tr>`).join('') : '<tr><td colspan="3" class="py-12 text-center text-xs text-muted">No snapshot CG scores recorded.</td></tr>';
    return { title: 'CG Snapshot', bar, tbl: `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-3 pr-1 w-8">#</th><th class="py-2 px-2">Player</th><th class="py-2 pl-2 pr-3 text-right">Score / Pts</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`, stats: [['4k+ Bonus', String(all.filter(x => x.val >= 4000).length), 'text-emerald-600 dark:text-emerald-400'], ['10k Maxed', String(all.filter(x => x.val >= 10000).length), 'text-amber-600 dark:text-amber-400'], ['Total CG', totCg.toLocaleString(), 'text-ink dark:text-zinc-100']], footer: `Snapshot: ${list.length} of ${all.length} players` };
  }
  const mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const cgHist = (window.cgHistoryCache && window.cgHistoryCache[mNode]) || {};
  const liveMap = cgHist.live || {};
  const cgCds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
  const cgLiveActive = Boolean(cgCds?.cgStarted?.live);
  window._cbActive = window._cbActive || {};
  window._cbActive.cg = cgLiveActive;
  window._cbSyncFn = window._cbSyncFn || {};
  window._cbSyncFn.cg = () => getBoardSyncLineText('cg', cgHist.updatedAt, cgLiveActive, canCopy);
  const getCgStatusHtml = () => {
    const cds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
    const fCd = ms => typeof fmtCdAt === 'function' ? fmtCdAt(ms, 1) : '';
    if (cds?.cgStarted?.live) {
      return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">Live • ${fCd(cds.cgStarted.ms)}</span>`;
    }
    const nextCd = cds?.cgStarted ? fCd(cds.cgStarted.ms) : '';
    return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">${nextCd ? 'Next ' + nextCd : 'Idle'}</span>`;
  };
  window._cbCgStatusFn = getCgStatusHtml;

  const gate = isCgBoardActive(month, sheetRows);
  if (!gate.active && !Object.values(liveMap).some(x => (x?.gain || 0) > 0)) {
    const bar = `<div class="flex items-center justify-between gap-2 text-xs"><div class="flex items-center gap-1.5"><span class="font-bold text-ink dark:text-zinc-100">Upcoming</span><span id="cbCgStatusPill">${getCgStatusHtml()}</span></div><button type="button" onclick="openCgSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div>`;
    const tbl = `<div class="px-6 py-12 text-center space-y-1.5"><div class="text-sm font-extrabold text-ink dark:text-zinc-100">Clan Games Coming Soon</div><p class="text-xs text-muted dark:text-zinc-400">${gate.prepAt ? `Prep opens ${escapeHtml(gate.prepAt)}` : 'Clan Games opens on the 22nd.'}</p></div>`;
    return { title: 'CG Board', bar, tbl, stats: [['Status', 'Soon', 'text-ink dark:text-zinc-100'], ['Roster', String(sheetRows.length), 'text-ink dark:text-zinc-100'], ['Bonus / Max', '4k / 10k', 'text-emerald-600 dark:text-emerald-400']], footer: 'Clan Games opens on the 22nd' };
  }

  const sortedAll = [...sheetRows].map(p => {
    const liveGain = Number(liveMap[cbFbK(p.tag)]?.gain || 0), eff = Math.max(p.cgRaw || 0, liveGain);
    return { p, liveGain, eff };
  }).sort((a, b) => b.eff - a.eff || a.p.name.localeCompare(b.p.name));

  const curFilter = ['bonus', 'todo', ...(canCopy ? ['diff'] : [])].includes(clanboardFilter) ? clanboardFilter : 'all';
  const list = sortedAll.filter(({ p, eff }) =>
    (!clanboardSearch || p.name.toLowerCase().includes(clanboardSearch) || p.tag.toLowerCase().includes(clanboardSearch)) &&
    (curFilter !== 'bonus' || eff >= 4000) &&
    (curFilter !== 'todo' || eff < 4000) &&
    (curFilter !== 'diff' || (eff > 0 && eff !== (p.cgRaw || 0)))
  );

  const totalCg = sortedAll.reduce((s, x) => s + x.eff, 0);
  const bonusCnt = sortedAll.filter(x => x.eff >= 4000).length;
  const maxCnt = sortedAll.filter(x => x.eff >= 10000).length;
  const stats = [
    ['4k+ Bonus', String(bonusCnt), 'text-emerald-600 dark:text-emerald-400'],
    ['10k Maxed', String(maxCnt), 'text-amber-600 dark:text-amber-400'],
    ['Total CG', totalCg.toLocaleString(), 'text-ink dark:text-zinc-100']
  ];

  const TIERS = [[1, 'I', 0, 3000, '3k'], [2, 'II', 3000, 7500, '7.5k'], [3, 'III', 7500, 12000, '12k'], [4, 'IV', 12000, 18000, '18k'], [5, 'V', 18000, 30000, '30k'], [6, 'VI', 30000, 50000, '50k']];
  let curTier = 0, nextReq = 3000;
  for (const [n, , , req] of TIERS) {
    if (totalCg >= req) curTier = n;
    else { nextReq = req; break; }
  }
  const tierBadge = curTier >= 6 ? 'Tier VI Max' : (curTier > 0 ? `Tier ${TIERS[curTier - 1][1]} / VI` : 'Tier 0 / VI');
  const tierSub = curTier >= 6 ? 'All 6 tiers unlocked!' : `${(nextReq - totalCg).toLocaleString()} to Tier ${TIERS[curTier][1]} (${nextReq.toLocaleString()})`;
  const overallPct = Math.min(100, (totalCg / 50000) * 100);
  const tierSegs = TIERS.map(([, rom, prev, req]) => {
    const segPct = Math.max(0, Math.min(100, ((totalCg - prev) / (req - prev)) * 100));
    const hit = totalCg >= req;
    return `<div class="flex-1 h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${hit ? 'bg-emerald-500' : 'bg-blue-600 dark:bg-white'}" style="width:${segPct.toFixed(0)}%"></div></div>`;
  }).join('');
  const tierChips = TIERS.map(([, rom, prev, req, lbl]) => {
    const hit = totalCg >= req, act = !hit && totalCg > prev;
    const cls = hit ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : (act ? 'bg-blue-500/10 text-blue-600 dark:bg-zinc-800 dark:text-zinc-100' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400');
    return `<button type="button" onclick="openCgRewardsModal()" class="rounded-lg px-1 py-1 text-center font-mono text-[9.5px] font-bold active:scale-95 transition-transform ${cls}">${rom}·${lbl}</button>`;
  }).join('');
  const mRewards = CG_REWARDS_BY_MONTH[month];
  const previewItems = mRewards ? [mRewards[5].items[0], mRewards[5].items[1], mRewards[4].items[1], mRewards[4].items[2]] : [];
  const rewBtnHtml = `<button type="button" onclick="openCgRewardsModal()" class="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-2.5 py-2 flex items-center justify-between gap-2 active:scale-[0.99] transition-all">` +
    `<div class="flex items-center gap-1.5 min-w-0">${previewItems.length ? previewItems.map(it => cgRewardImgHtml(it, 'w-5 h-5')).join('') : ''}<span class="text-[11px] font-semibold text-ink dark:text-zinc-100 truncate">${mRewards ? 'View &amp; Plan Rewards' : 'Rewards Info'}</span></div>` +
    `<span class="text-[11px] font-bold text-blue-600 dark:text-white shrink-0">Rewards ›</span></button>`;
  const CG_TIER_XP = [20, 40, 60, 80, 100, 120];
  const cgXpEarned = TIERS.reduce((s, [, , , req], i) => s + (totalCg >= req ? CG_TIER_XP[i] : 0), 0);
  const extraStatHtml = `<div class="col-span-3 rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3 shadow-apple space-y-2.5">` +
    `<div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Clan Games Tiers</span><div class="flex items-center gap-1.5"><span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-blue-500/10 text-blue-700 dark:text-sky-300 inline-flex items-center gap-1">${xpIconHtml('w-3 h-3')}+${cgXpEarned}/420</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${curTier >= 6 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${tierBadge} • ${overallPct.toFixed(0)}%</span></div></div>` +
    `<div class="flex items-center gap-1">${tierSegs}</div>` +
    `<div class="grid gap-1" style="grid-template-columns:repeat(6,minmax(0,1fr))">${tierChips}</div>` +
    `<div class="flex items-center justify-between text-[10px] font-mono text-zinc-500 dark:text-zinc-400"><span>${totalCg.toLocaleString()} / 50,000</span><span>${tierSub}</span></div>` +
    rewBtnHtml + `</div>`;

  const trs = list.length ? list.map(({ p, liveGain, eff }, idx) => {
    const fillCls = eff >= 10000 ? 'bg-amber-500' : (eff >= 4000 ? 'bg-emerald-500' : 'bg-blue-500');
    const pipsHtml = Array.from({ length: 10 }, (_, i) => {
      const pipFill = Math.max(0, Math.min(100, ((eff - i * 1000) / 1000) * 100));
      const gapSt = i === 4 ? ' style="margin-left:3px;"' : '';
      return `<span${gapSt} class="relative flex-1 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">${pipFill > 0 ? `<span class="block h-full rounded-full ${fillCls}" style="width:${pipFill.toFixed(0)}%"></span>` : ''}</span>`;
    }).join('');
    const bonusPill = eff >= 10000 ? `<span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">Max</span>`
      : (eff >= 4000 ? `<span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">2×</span>` : '');
    const pts = Number((eff / 100).toFixed(2)), ptsDiff = Number((pts - (p.cgRaw / 100)).toFixed(2));
    const diffEl = canCopy && Math.abs(ptsDiff) >= 0.01 ? `<span class="font-mono text-[10px] font-bold text-blue-600 dark:text-sky-300">+${ptsDiff.toFixed(2)}</span>` : (eff > 0 && eff === p.cgRaw ? '<span class="text-[10px] font-bold text-emerald-600">✓</span>' : '');
    const scoreEl = eff <= 0 ? `<span class="font-mono text-xs text-zinc-400">0</span>`
      : (canCopy && curFilter === 'diff'
        ? `<button type="button" onclick="copyText('${eff}', 'Copied ${eff.toLocaleString()}')" class="px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 active:scale-95 tabular-nums">${eff.toLocaleString()}${CB_COPY_SVG}</button>`
        : `<span class="font-mono text-xs sm:text-sm font-extrabold text-ink dark:text-zinc-100 tabular-nums">${eff.toLocaleString()}</span>`);

    return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45 transition-colors">` +
      `<td class="py-1.5 pl-2.5 pr-1 w-7"><span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-500">${idx + 1}</span></td>` +
      `<td class="py-1.5 px-1.5 min-w-0"><button type="button" data-ptag="${escapeHtml(p.tag)}" data-pname="${escapeHtml(p.name)}" onclick="openProfileFromEl(this)" class="text-left w-full hover:opacity-80"><div class="flex items-center gap-1 min-w-0"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate max-w-[125px] sm:max-w-none">${escapeHtml(p.name)}</span>${cbVerifiedBadge(p.tag)}${bonusPill}</div><div class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5"><div class="flex items-center w-20 sm:w-24 shrink-0" style="gap:2px">${pipsHtml}</div><span class="text-[10px] font-mono text-zinc-400 whitespace-nowrap">${eff.toLocaleString()}/10k${p.cgRaw > 0 && p.cgRaw !== eff ? ` • Sh ${p.cgRaw.toLocaleString()}` : ''}</span></div></button></td>` +
      `<td class="py-1.5 pl-1 pr-2.5 text-right whitespace-nowrap">${scoreEl}<div class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">${pts.toFixed(2)} pts ${diffEl}</div></td></tr>`;
  }).join('') : `<tr><td colspan="3" class="py-12 text-center text-xs text-muted">No matching members.</td></tr>`;

  const fBtns = [['all', 'All'], ['bonus', '4k+ Bonus'], ['todo', 'Needs 4k'], ...(canCopy ? [['diff', 'Changes']] : [])].map(([k, l]) =>
    `<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${curFilter === k ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`
  ).join('');
  const bar = `<div class="space-y-2 text-xs"><div class="flex items-center justify-between gap-2"><div class="flex items-center gap-1.5 min-w-0"><span class="font-bold text-ink dark:text-zinc-100 truncate">4k Bonus • 10k Cap</span><span id="cbCgStatusPill" class="shrink-0">${getCgStatusHtml()}</span></div><button type="button" onclick="openCgSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div><div id="cbCgSyncLine" class="text-[10.5px] font-mono text-zinc-400">${getBoardSyncLineText('cg', cgHist.updatedAt, cgLiveActive, canCopy)}</div><div class="inline-flex flex-wrap gap-1">${fBtns}</div></div>`;
  const tbl = `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-2.5 pr-1 w-7">#</th><th class="py-2 px-1.5">Player</th><th class="py-2 pl-1 pr-2.5 text-right whitespace-nowrap">Score / Pts</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`;
  return { title: 'CG Board', bar, tbl, stats, extraStatHtml, footer: `Showing ${list.length} of ${sheetRows.length} members` };
}
function renderClanboard(opts = {}) {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  if (typeof revealSiteFooter === 'function') revealSiteFooter();

  const isMeteors = typeof isSelectedClanMeteors === 'function' ? isSelectedClanMeteors() : true;
  const actTag = typeof getActiveClanTag === 'function' ? getActiveClanTag() : '#88Q2PUGL';
  const d = (!isMeteors && window.viewedClanCache?.[actTag]) ? window.viewedClanCache[actTag] : (window.clanInfoCache || {});
  if (!isMeteors && clanboardTab === 'cg') clanboardTab = 'war';
  const { month, rows: rawRows, map } = isMeteors ? getSheetMapForBoard() : { month: getClanboardMonth(), rows: [], map: new Map() };
  const rows = rawRows, canCopy = canCopyClanboard();
  const view = clanboardTab === 'war' ? renderWarBoard(d, canCopy) : (clanboardTab === 'raid' ? renderRaidBoard(d, month, rows, map, canCopy) : renderCgBoard(month, rows, canCopy));
  const mTabCls = id => `flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors ${clanboardTab === id ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500 dark:text-zinc-400'}`;

  let barEl = document.getElementById('cbSubBar'), bodyEl = document.getElementById('cbBodyWrap'), titleEl = document.getElementById('cbBoardTitle'), monthEl = document.getElementById('cbMonthPill'), statsEl = document.getElementById('cbStatsGrid'), footEl = document.getElementById('cbFooterText');
  if (!barEl || !bodyEl || !monthEl || !statsEl || !titleEl) {
    el.innerHTML = `<div class="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
      <div class="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
        <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3.5 sm:p-4 shadow-apple space-y-2.5">
          <div class="flex items-center justify-between gap-2"><h2 id="cbBoardTitle" class="text-lg font-extrabold tracking-tight text-ink dark:text-zinc-100">War Board</h2><span id="cbMonthPill" class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"></span></div>
          <div id="cbMobileTabs" class="lg:hidden inline-flex p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800 w-full"><button type="button" data-cb-tab="war" onclick="setClanboardTab('war')" class="${mTabCls('war')}">War<span class="cb-tab-dot hidden w-1.5 h-1.5 rounded-full bg-rose-500 ml-1 inline-block align-middle"></span></button><button type="button" data-cb-tab="raid" onclick="setClanboardTab('raid')" class="${mTabCls('raid')}">Raid<span class="cb-tab-dot hidden w-1.5 h-1.5 rounded-full bg-rose-500 ml-1 inline-block align-middle"></span></button>${isMeteors ? `<button type="button" data-cb-tab="cg" onclick="setClanboardTab('cg')" class="${mTabCls('cg')}">CG<span class="cb-tab-dot hidden w-1.5 h-1.5 rounded-full bg-rose-500 ml-1 inline-block align-middle"></span></button>` : ''}</div>
          <div class="relative"><svg class="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg><input id="cbSearchInput" type="text" value="${escapeHtml(clanboardSearch)}" oninput="onClanboardSearch(this.value)" placeholder="Filter player name or #Tag..." class="w-full pl-9 pr-8 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 text-xs text-ink dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none" /><button id="cbSearchClearBtn" type="button" onclick="clearClanboardSearch()" class="${clanboardSearch ? '' : 'hidden '}absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-bold">✕</button></div>
          <div id="cbSubBar"></div>
        </div>
        <div id="cbStatsGrid" class="grid grid-cols-3 gap-2.5"></div>
      </div>
      <div class="lg:col-span-8 rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden">
        <div id="cbBodyWrap" class="overflow-x-auto lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto"></div>
        <div class="px-4 py-2.5 bg-zinc-50/70 dark:bg-zinc-800/35 border-t border-line dark:border-zinc-800 text-[11px] text-muted dark:text-zinc-400"><span id="cbFooterText"></span></div>
      </div>
    </div>`;
    barEl = document.getElementById('cbSubBar'); bodyEl = document.getElementById('cbBodyWrap'); titleEl = document.getElementById('cbBoardTitle'); monthEl = document.getElementById('cbMonthPill'); statsEl = document.getElementById('cbStatsGrid'); footEl = document.getElementById('cbFooterText');
  } else {
    el.querySelectorAll('#cbMobileTabs [data-cb-tab]').forEach(b => { b.className = mTabCls(b.dataset.cbTab); });
  }
  document.getElementById('cbSearchClearBtn')?.classList.toggle('hidden', !clanboardSearch);
  titleEl.textContent = view.title || 'Clanboard';
  monthEl.textContent = (isMeteors ? month : (d.name || actTag)) || 'Sheet';
  barEl.innerHTML = view.bar;
  bodyEl.innerHTML = view.tbl;
  statsEl.innerHTML = (view.stats || []).map(([lbl, val, cls]) => `<div class="rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 px-3 py-2 shadow-apple"><div class="text-[10px] font-medium text-muted dark:text-zinc-400 truncate">${lbl}</div><div class="font-mono text-sm font-extrabold mt-0.5 tabular-nums ${cls}">${val}</div></div>`).join('') + (view.extraStatHtml || '');
  if (footEl) footEl.textContent = view.footer || '';
  if (opts.animateTab && bodyEl.animate) {
    try { bodyEl.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 180, easing: 'ease-out' }); } catch (e) {}
  }
}

window._cbRaidTimer = window._cbRaidTimer || setInterval(() => {
  if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard') {
    if (clanboardTab === 'war') { const el = document.getElementById('cbWarStatusPill'); if (el && window._cbWarStatusFn) el.innerHTML = window._cbWarStatusFn(); }
    if (clanboardTab === 'raid') { const el = document.getElementById('cbRaidStatusPill'); if (el && window._cbRaidStatusFn) el.innerHTML = window._cbRaidStatusFn(); }
    if (clanboardTab === 'cg') { const el = document.getElementById('cbCgStatusPill'); if (el && window._cbCgStatusFn) el.innerHTML = window._cbCgStatusFn(); }
  }
}, 30000);
window._cbCgTickTimer = window._cbCgTickTimer || setInterval(() => {
  if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && document.visibilityState === 'visible') {
    const tab = clanboardTab;
    const id = tab === 'war' ? 'cbWarSyncLine' : (tab === 'raid' ? 'cbRaidSyncLine' : 'cbCgSyncLine');
    const line = document.getElementById(id);
    if (line && window._cbSyncFn?.[tab]) line.textContent = window._cbSyncFn[tab]();
    if (canCopyClanboard() && window._cbActive?.[tab] && window._cbNextRefreshAt?.[tab] && Date.now() >= window._cbNextRefreshAt[tab]) {
      refreshActiveBoardOnly(tab);
    }
  }
}, 1000);

// ---- Startup probe: open the site once with ?perf=1 to see what is slow (?perf=0 turns it off) ----
(function () {
  try {
    if (/[?&]perf=1/.test(location.search)) localStorage.setItem('perfProbe', '1');
    if (/[?&]perf=0/.test(location.search)) localStorage.removeItem('perfProbe');
    if (localStorage.getItem('perfProbe') !== '1' || typeof PerformanceObserver === 'undefined') return;
  } catch (e) { return; }
  const longTasks = [], marks = {}, mine = [];
  const watch = (type, fn) => { try { new PerformanceObserver(l => l.getEntries().forEach(fn)).observe({ type, buffered: true }); } catch (e) {} };
  watch('longtask', e => longTasks.push(e));
  watch('paint', e => { marks[e.name] = Math.round(e.startTime); });
  watch('largest-contentful-paint', e => { marks.LCP = Math.round(e.startTime); });
  const wrap = (name) => {
    const f = window[name];
    if (typeof f !== 'function' || f.__probed) return;
    const w = function () {
      const t0 = performance.now(), r = f.apply(this, arguments);
      if (r && typeof r.then === 'function') r.then(() => mine.push([name, performance.now() - t0, t0]));
      else mine.push([name, performance.now() - t0, t0]);
      return r;
    };
    w.__probed = true; window[name] = w;
  };
  ['renderClanboard', 'renderClanHomeHub', 'initClanboardView', 'loadClanHomeInfo'].forEach(wrap);
  window.addEventListener('DOMContentLoaded', () => ['renderClanboard', 'renderClanHomeHub', 'initClanboardView', 'loadClanHomeInfo', 'switchMainView'].forEach(wrap));
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:6px;right:6px;bottom:6px;z-index:99999;max-height:58vh;overflow:auto;margin:0;padding:8px;border-radius:10px;background:rgba(0,0,0,.9);color:#9f9;font:10px/1.35 monospace;white-space:pre-wrap';
  box.onclick = () => box.remove();
  const draw = () => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const blocking = longTasks.reduce((s, t) => s + Math.max(0, t.duration - 50), 0);
    const res = performance.getEntriesByType('resource');
    const slow = res.slice().sort((a, b) => b.duration - a.duration).slice(0, 7);
    const tail = s => String(s).replace(/^https?:\/\//, '').slice(-34);
    const L = [];
    L.push(`FCP ${marks['first-contentful-paint'] ?? '-'}  LCP ${marks.LCP ?? '-'}  DCL ${Math.round(nav.domContentLoadedEventEnd || 0)}  load ${Math.round(nav.loadEventEnd || 0)} ms`);
    L.push(`Long tasks: ${longTasks.length}, blocked ${Math.round(blocking)} ms. Longest:`);
    longTasks.slice().sort((a, b) => b.duration - a.duration).slice(0, 6).forEach(t => L.push(`  at ${Math.round(t.startTime)} ms: ${Math.round(t.duration)} ms`));
    L.push('Our code:');
    mine.slice().sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(m => L.push(`  ${m[0]} ${Math.round(m[1])} ms (at ${Math.round(m[2])})`));
    L.push(`Requests: ${res.length}. Slowest:`);
    slow.forEach(r => L.push(`  ${Math.round(r.duration)} ms ${Math.round((r.transferSize || 0) / 1024)} kB ${tail(r.name)}`));
    box.textContent = L.join('\n') + '\n(tap to close)';
  };
  const mount = () => { if (!document.body) return setTimeout(mount, 200); document.body.appendChild(box); draw(); };
  setTimeout(mount, 4000);
  const iv = setInterval(() => { if (box.isConnected) draw(); else if (performance.now() > 8000) clearInterval(iv); }, 3000);
})();
