const CB_TAB_KEY = 'meteors_clanboard_tab_v1', CG_DRAFTS_KEY = 'meteors_cg_drafts_v1';
let clanboardTab = (() => {
  try { const v = localStorage.getItem(CB_TAB_KEY); return ['war','raid','cg'].includes(v) ? v : 'war'; }
  catch (e) { return 'war'; }
})();
let clanboardFilter = 'all', clanboardSearch = '', prevCbTab = clanboardTab;

const CB_WAR_MARK_KEY = 'meteors_war_marker_v1';
const CB_COPY_SVG = '<svg class="w-3.5 h-3.5 inline-block ml-1 text-zinc-400 align-text-bottom" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>';

function getWarMarkerScope(wb) { return `war|${wb?.startTime || wb?.oppName || 'cur'}`; }
function getWarMarkerOrder(wb) {
  try {
    const a = JSON.parse(localStorage.getItem(CB_WAR_MARK_KEY) || '{}') || {};
    const v = a[getWarMarkerScope(wb)];
    return typeof v === 'number' ? v : null;
  } catch (e) { return null; }
}
function setWarMarkerOrder(wb, ord) {
  try {
    const a = JSON.parse(localStorage.getItem(CB_WAR_MARK_KEY) || '{}') || {};
    a[getWarMarkerScope(wb)] = ord;
    localStorage.setItem(CB_WAR_MARK_KEY, JSON.stringify(a));
  } catch (e) {}
}
function initWarMarkerDrag() {
  const row = document.getElementById('cbWarMarkerRow');
  const handle = document.getElementById('cbWarMarkerHandle');
  const tbody = row?.parentElement;
  if (!row || !handle || !tbody) return;
  handle.onpointerdown = (e) => {
    e.preventDefault(); handle.setPointerCapture(e.pointerId);
    handle.classList.add('scale-105', 'shadow-md');
    const move = (ev) => {
      const rows = Array.from(tbody.querySelectorAll('tr[data-war-ord]'));
      const target = rows.find(r => ev.clientY < r.getBoundingClientRect().top + r.getBoundingClientRect().height / 2);
      if (target) tbody.insertBefore(row, target); else tbody.appendChild(row);
    };
    const up = () => {
      try { handle.releasePointerCapture(e.pointerId); } catch (er) {}
      handle.classList.remove('scale-105', 'shadow-md');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const nxt = row.nextElementSibling;
      const ord = (nxt && nxt.dataset.warOrd !== undefined) ? (parseInt(nxt.dataset.warOrd, 10) || 0) : 0;
      setWarMarkerOrder(window.clanInfoCache?.warBoard || {}, ord);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
}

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
  if (!v?.tag) return false;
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
    const hasClan = Boolean(window.clanInfoCache && window.clanInfoCache.name);
    const needApi = force || !hasClan || !window.clanInfoCache.raidSeasons;
    if (!hasClan) showClanboardSkeleton();
    else renderClanboard();

    const bgTasks = [];
    if (needApi) {
      bgTasks.push(
        Promise.race([loadClanHomeInfo(force), new Promise(r => setTimeout(r, 7000))])
          .then(() => { if (currentMainView === 'clanboard') renderClanboard(); })
          .catch(() => {})
      );
    }
    if (m && (force || !sheetCache[m])) {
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
    if (m) {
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
  if (typeof syncDrawerControls === 'function') syncDrawerControls();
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
  return v > 15 ? 'text-rose-600 dark:text-rose-400'
    : (v > 0 ? 'text-amber-600 dark:text-amber-400'
    : 'text-emerald-600 dark:text-emerald-400');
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
var WAR_VIEW_KEY = 'meteors_war_view_v1';
var warViewMode = (() => {
  try { return localStorage.getItem(WAR_VIEW_KEY) === 'table' ? 'table' : 'map'; }
  catch (e) { return 'map'; }
})();
var warMapFull = false;
var warSide = 'our';
var selectedWarPos = 0;
var _warAnimRaf = 0;
function switchWarSide(s) { warSide = s === 'opp' ? 'opp' : 'our'; renderClanboard(); }
function selectWarBase(pos) { selectedWarPos = Number(pos) || 0; renderClanboard(); if (selectedWarPos) focusWarBase(selectedWarPos); }
function focusWarBase(pos) {
  const vp = document.getElementById('warBattleViewport');
  const node = vp?.querySelector(`[data-war-pos="${pos}"]`);
  if (!vp || !node) return;
  const bx = parseFloat(node.style.left) || 0, by = parseFloat(node.style.top) || 0;
  const s = Math.max(warMapState.scale, getWarMinScale(vp));
  const tTx = vp.clientWidth / 2 - bx * s, tTy = vp.clientHeight / 2 - by * s;
  animateWarMapTo(tTx, tTy, s);
}
function animateWarMapTo(tx, ty, sc) {
  cancelAnimationFrame(_warAnimRaf);
  const sx = warMapState.tx, sy = warMapState.ty, ss = warMapState.scale, t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / 300), e = 1 - Math.pow(1 - p, 3);
    warMapState.tx = sx + (tx - sx) * e; warMapState.ty = sy + (ty - sy) * e; warMapState.scale = ss + (sc - ss) * e;
    applyWarMapTransform();
    if (p < 1) _warAnimRaf = requestAnimationFrame(step);
  };
  _warAnimRaf = requestAnimationFrame(step);
}
var warMapState = { tx: 0, ty: 0, scale: 1, key: '', w: 760, h: 600 };

function setWarViewMode(mode) {
  warViewMode = mode === 'table' ? 'table' : 'map';
  if (warViewMode === 'table') warMapFull = false;
  try { localStorage.setItem(WAR_VIEW_KEY, warViewMode); } catch (e) {}
  renderClanboard();
}
function toggleWarMapFullscreen(force) {
  warMapFull = typeof force === 'boolean' ? force : !warMapFull;
  document.documentElement.classList.toggle('modal-open', warMapFull);
  renderClanboard();
}
function getWarMinScale(vp) {
  if (!vp) return 0.75;
  return Math.max(0.65, (vp.clientWidth || 720) / warMapState.w, (vp.clientHeight || 440) / warMapState.h);
}
function clampWarMap() {
  const vp = document.getElementById('warBattleViewport');
  if (!vp) return;
  const minS = getWarMinScale(vp);
  if (warMapState.scale < minS) warMapState.scale = Number(minS.toFixed(3));
  const vpW = vp.clientWidth || 720, vpH = vp.clientHeight || 440;
  const stW = warMapState.w * warMapState.scale;
  const stH = warMapState.h * warMapState.scale;
  const minX = Math.min(0, vpW - stW), maxX = 0;
  const minY = Math.min(0, vpH - stH), maxY = 0;
  warMapState.tx = Math.round(Math.min(maxX, Math.max(minX, warMapState.tx)));
  warMapState.ty = Math.round(Math.min(maxY, Math.max(minY, warMapState.ty)));
}
function zoomWarMap(delta) {
  const vp = document.getElementById('warBattleViewport');
  const minS = getWarMinScale(vp);
  const prev = warMapState.scale;
  const next = Math.min(1.85, Math.max(minS, Number((prev + delta).toFixed(3))));
  if (vp && next !== prev) {
    const cx = vp.clientWidth / 2, cy = vp.clientHeight / 2;
    warMapState.tx = cx - ((cx - warMapState.tx) / prev) * next;
    warMapState.ty = cy - ((cy - warMapState.ty) / prev) * next;
  }
  warMapState.scale = next;
  applyWarMapTransform();
}
function resetWarMapView() {
  const vp = document.getElementById('warBattleViewport');
  const minS = getWarMinScale(vp);
  const vpW = vp?.clientWidth || 720;
  warMapState.scale = Number(Math.max(minS, Math.min(1.05, vpW / warMapState.w)).toFixed(3));
  warMapState.tx = Math.round((vpW - warMapState.w * warMapState.scale) / 2);
  warMapState.ty = 0;
  applyWarMapTransform();
}
function applyWarMapTransform() {
  clampWarMap();
  const st = document.getElementById('warBattleStage');
  const lbl = document.getElementById('warMapZoomLabel');
  if (st) {
    st.style.transform =
      `translate3d(${warMapState.tx}px, ${warMapState.ty}px, 0) scale(${warMapState.scale})`;
  }
  if (lbl) lbl.textContent = `${Math.round(warMapState.scale * 100)}%`;
}
function initWarMapInteractions() {
  const vp = document.getElementById('warBattleViewport');
  if (!vp) return;
  warMapState.w = Number(vp.dataset.mapW) || 960;
  warMapState.h = Number(vp.dataset.mapH) || 1050;
  const nKey = `${vp.dataset.mapKey || ''}|${vp.clientWidth}`;
  if (warMapState.key !== nKey) {
    warMapState.key = nKey;
    requestAnimationFrame(resetWarMapView);
  } else { applyWarMapTransform(); }
  let drag = null;
  vp.onpointerdown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('[data-map-hud]')) return;
    cancelAnimationFrame(_warAnimRaf);
    vp.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId, sx: e.clientX, sy: e.clientY,
      ox: warMapState.tx, oy: warMapState.ty, dist: 0,
      el: e.target.closest('[data-ptag]')
    };
  };
  vp.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    drag.dist = Math.hypot(dx, dy);
    warMapState.tx = drag.ox + dx;
    warMapState.ty = drag.oy + dy;
    applyWarMapTransform();
  };
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    try { vp.releasePointerCapture(e.pointerId); } catch (err) {}
    const tap = drag.dist < 7 ? drag.el : null;
    drag = null;
    if (tap) {
      const wp = Number(tap.dataset.warPos || 0);
      if (wp) selectWarBase(wp);
      else if (typeof openProfileFromEl === 'function') openProfileFromEl(tap);
    }
  };
  vp.onpointerup = endDrag;
  vp.onpointercancel = () => { drag = null; };
  if (vp._wheelFn) vp.removeEventListener('wheel', vp._wheelFn);
  vp._wheelFn = (e) => {
    e.preventDefault();
    e.stopPropagation();
    zoomWarMap(e.deltaY < 0 ? 0.1 : -0.1);
  };
  vp.addEventListener('wheel', vp._wheelFn, { passive: false });
}

var _warGrainTile = null;
function getWarGrainPattern(ctx, dark) {
  const key = dark ? 'd' : 'l';
  if (!_warGrainTile || _warGrainTile.key !== key) {
    const t = document.createElement('canvas');
    t.width = 128; t.height = 128;
    const tc = t.getContext('2d');
    if (tc) {
      let s = 9001;
      const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 950; i++) {
        const x = r() * 128, y = r() * 128, sz = 0.8 + r() * 1.4;
        const light = r() > 0.5;
        tc.fillStyle = dark
          ? (light ? 'rgba(255,245,230,0.032)' : 'rgba(0,0,0,0.14)')
          : (light ? 'rgba(255,250,240,0.14)' : 'rgba(92,72,44,0.075)');
        tc.fillRect(x, y, sz, sz);
      }
    }
    _warGrainTile = { key, canvas: t };
  }
  return ctx.createPattern(_warGrainTile.canvas, 'repeat');
}

var _warTerrainCache = { key: '', canvas: null };
function _valNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (ix, iy) => {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function _fbm(x, y, seed) {
  return 0.52 * _valNoise(x, y, seed)
    + 0.26 * _valNoise(x * 2.1, y * 2.1, seed + 17)
    + 0.14 * _valNoise(x * 4.3, y * 4.3, seed + 53)
    + 0.08 * _valNoise(x * 8.7, y * 8.7, seed + 97);
}
function _ridged(x, y, seed) {
  let sum = 0, amp = 0.55, freq = 1, w = 1;
  for (let o = 0; o < 4; o++) {
    let n = 1 - Math.abs(_valNoise(x * freq, y * freq, seed + o * 31) * 2 - 1);
    n = n * n * w;
    w = Math.max(0.25, Math.min(1, n * 1.65));
    sum += n * amp;
    freq *= 2.15;
    amp *= 0.48;
  }
  return sum;
}

var _warTerrainJobs = {};
function _warTerrainHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
function _warTerrainLoadSaved(key, W, H, dpr) {
  return new Promise(res => {
    let u = null;
    try { u = typeof localStorage !== 'undefined' ? localStorage.getItem('warTerrain:' + key) : null; } catch (e) {}
    if (!u || typeof Image === 'undefined') return res(null);
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c);
      } catch (e) { res(null); }
    };
    im.onerror = () => res(null);
    im.src = u;
  });
}
function _warTerrainSave(key, c) {
  try {
    if (typeof localStorage === 'undefined' || !c.toDataURL) return;
    const idx = JSON.parse(localStorage.getItem('warTerrainIdx') || '[]').filter(k => k !== key);
    idx.unshift(key);
    idx.slice(3).forEach(k => localStorage.removeItem('warTerrain:' + k));
    localStorage.setItem('warTerrain:' + key, c.toDataURL('image/jpeg', 0.86));
    localStorage.setItem('warTerrainIdx', JSON.stringify(idx.slice(0, 3)));
  } catch (e) {}
}

async function _warTerrainBuild(W, H, pts, dark, dpr) {
  let last = performance.now();
  const tick = async () => {
    if (performance.now() - last > 10) { await new Promise(r => setTimeout(r, 0)); last = performance.now(); }
  };
  // Palette (sampled from the reference): sand tones only
  const HEX = ['#7b6149', '#987d5c', '#a98c67', '#c3a57a', '#d7b98c', '#e2c498', '#f3d6a9', '#fde5b9'];
  const PAL = HEX.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const lo = dark ? 0 : 2, hi = dark ? 4.2 : 7;
  const ramp = t => {
    const f = lo + Math.max(0, Math.min(1, t)) * (hi - lo);
    const i = Math.min(PAL.length - 2, Math.floor(f)), u = f - i;
    return [0, 1, 2].map(k => PAL[i][k] + (PAL[i + 1][k] - PAL[i][k]) * u);
  };
  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;

  const sc = 4, gw = Math.ceil(W / sc), gh = Math.ceil(H / sc);
  const elev = new Float32Array(gw * gh);
  const nSeed = 42;

  // 1. Soft rolling heightfield, domain-warped so nothing looks gridded, with a dry wash and flat clearings
  for (let gy = 0; gy < gh; gy++) {
    await tick();
    const y = gy * sc, ny = (y / H) * 2 - 1;
    for (let gx = 0; gx < gw; gx++) {
      const x = gx * sc, nx = (x / W) * 2 - 1;
      const wx = x + (_valNoise(x * 0.0042, y * 0.0042, nSeed + 5) - 0.5) * 150;
      const wy = y + (_valNoise(x * 0.0042 + 9.1, y * 0.0042 + 3.7, nSeed + 9) - 0.5) * 150;
      let z = _fbm(wx * 0.0036, wy * 0.0036, nSeed);
      z = z * 0.8 + _valNoise(wx * 0.012, wy * 0.012, nSeed + 31) * 0.2;
      z = 0.5 + (z - 0.5) * 2.1;
      const rivX = 0.1 * Math.sin(ny * 3.2 + 0.4);
      z -= Math.exp(-Math.pow((nx - rivX) / 0.07, 2)) * 0.12;
      for (let i = 0; i < pts.length; i++) {
        const dBase = Math.hypot(x - pts[i][0], y - (pts[i][1] + 10));
        if (dBase < 66) {
          const w = Math.pow(1 - dBase / 66, 1.3) * 0.85;
          z = z * (1 - w) + 0.5 * w;
        }
      }
      elev[gy * gw + gx] = z;
    }
  }

  // 2. Hillshade mapped through the palette ramp (no hard lines or hatching)
  const off = document.createElement('canvas');
  off.width = gw; off.height = gh;
  const ctx = off.getContext('2d');
  const img = ctx.createImageData(gw, gh);
  const px = img.data;
  for (let gy = 0; gy < gh; gy++) {
    await tick();
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      const xl = gx > 0 ? idx - 1 : idx, xr = gx < gw - 1 ? idx + 1 : idx;
      const yu = gy > 0 ? idx - gw : idx, yd = gy < gh - 1 ? idx + gw : idx;
      const dzx = elev[xr] - elev[xl], dzy = elev[yd] - elev[yu];
      const nx3 = -dzx * 2.6, ny3 = -dzy * 2.6;
      const lam = (nx3 * -0.6 + ny3 * -0.6 + 0.53) / Math.hypot(nx3, ny3, 1);
      const shade = lam - 0.53;
      const x = gx * sc, y = gy * sc;
      const mottle = (_valNoise(x * 0.021, y * 0.021, nSeed + 211) - 0.5) * 0.16;
      const t = (dark ? 0.36 : 0.5) + (elev[idx] - 0.5) * 0.4 + shade * 1.4 + mottle;
      const c = ramp(t), p = idx * 4;
      px[p] = c[0]; px[p + 1] = c[1]; px[p + 2] = c[2]; px[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const hi2 = document.createElement('canvas');
  hi2.width = Math.round(W * dpr); hi2.height = Math.round(H * dpr);
  const hctx = hi2.getContext('2d');
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  hctx.imageSmoothingEnabled = true;
  hctx.imageSmoothingQuality = 'high';
  hctx.drawImage(off, 0, 0, W, H);

  const gt = document.createElement('canvas'); gt.width = 96; gt.height = 96;
  const gtc = gt.getContext('2d');
  let gs = 7;
  for (let i = 0; i < 520; i++) {
    gs = (gs * 1664525 + 1013904223) >>> 0; const gx0 = gs / 4294967296 * 96;
    gs = (gs * 1664525 + 1013904223) >>> 0; const gy0 = gs / 4294967296 * 96;
    gtc.fillStyle = i % 2 ? 'rgba(253,229,185,0.07)' : 'rgba(123,97,73,0.06)';
    gtc.fillRect(gx0, gy0, 1.6, 1.6);
  }
  hctx.fillStyle = hctx.createPattern(gt, 'repeat');
  hctx.fillRect(0, 0, W, H);

  // 3. Worn clearing under each base
  const nearBase = (x, y, r) => pts.some(([bx, by]) => Math.hypot(bx - x, (by + 10 - y) * 1.2) < r);
  pts.forEach(([bx, by]) => {
    const cy = by + 12;
    const g = hctx.createRadialGradient(bx, cy, 6, bx, cy, 58);
    g.addColorStop(0, rgba(dark ? '#d7b98c' : '#fde5b9', dark ? 0.26 : 0.4));
    g.addColorStop(0.6, rgba(dark ? '#d7b98c' : '#fde5b9', dark ? 0.1 : 0.15));
    g.addColorStop(1, rgba('#fde5b9', 0));
    hctx.fillStyle = g;
    hctx.beginPath(); hctx.ellipse(bx, cy, 58, 44, 0, 0, Math.PI * 2); hctx.fill();
  });

  // 3b. Mountain shade down both sides (intensity drifts along the edge so it reads as slopes)
  [0, 1].forEach(sd0 => {
    const x0 = sd0 ? W : 0, dir = sd0 ? -1 : 1;
    const g = hctx.createLinearGradient(x0, 0, x0 + dir * 170, 0);
    g.addColorStop(0, rgba('#7b6149', dark ? 0.7 : 0.55));
    g.addColorStop(0.4, rgba('#7b6149', dark ? 0.3 : 0.22));
    g.addColorStop(1, rgba('#7b6149', 0));
    hctx.fillStyle = g;
    for (let y = 0; y < H; y += 4) {
      hctx.globalAlpha = 0.35 + _fbm(y * 0.012, sd0 * 7.3, nSeed + 301) * 1.1;
      hctx.fillRect(sd0 ? W - 170 : 0, y, 170, 4);
    }
    hctx.globalAlpha = 1;
  });

  // 3c. A dirt road down the middle of each side, with a short spur to every base
  let ps = 91;
  const prnd = () => { ps = (ps * 1664525 + 1013904223) >>> 0; return ps / 4294967296; };
  const stone = (x, y, r, tone) => {
    hctx.fillStyle = rgba('#7b6149', 0.3);
    hctx.beginPath(); hctx.ellipse(x + r * 0.35, y + r * 0.45, r * 1.05, r * 0.6, 0, 0, Math.PI * 2); hctx.fill();
    hctx.fillStyle = tone;
    hctx.beginPath();
    const n = 5 + Math.floor(prnd() * 2), rot = prnd() * 6.28;
    for (let k = 0; k < n; k++) {
      const a0 = rot + (k / n) * 6.283, rr = r * (0.74 + prnd() * 0.36);
      const px0 = x + Math.cos(a0) * rr, py0 = y + Math.sin(a0) * rr * 0.78;
      if (k) hctx.lineTo(px0, py0); else hctx.moveTo(px0, py0);
    }
    hctx.closePath(); hctx.fill();
    hctx.fillStyle = rgba('#fde5b9', 0.42);
    hctx.beginPath(); hctx.ellipse(x - r * 0.3, y - r * 0.32, r * 0.36, r * 0.24, 0, 0, Math.PI * 2); hctx.fill();
  };
  const TONES = ['#7b6149', '#987d5c', '#a98c67', '#c3a57a'];
  const sampleQuad = (A, C, B, out) => {
    const n = Math.max(6, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / 5));
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      out.push([u * u * A[0] + 2 * u * t * C[0] + t * t * B[0], u * u * A[1] + 2 * u * t * C[1] + t * t * B[1]]);
    }
    return out;
  };
  const toTrail = (dense, baseW, varW, seed) => dense.map((q, k) => {
    const p0 = dense[Math.max(0, k - 1)], p1 = dense[Math.min(dense.length - 1, k + 1)];
    let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const taper = Math.min(1, k / 8, (dense.length - 1 - k) / 8);
    return { x: q[0], y: q[1], nx: -ty, ny: tx, w: (baseW + _valNoise(k * 0.05, seed, nSeed + 73) * varW) * (0.3 + 0.7 * taper) };
  });
  const paintTrail = (path, stoneAmt) => {
    const pass = (add, style, scale) => {
      hctx.strokeStyle = style; hctx.lineCap = 'round'; hctx.lineJoin = 'round';
      for (let k = 0; k + 1 < path.length; k++) {
        hctx.lineWidth = Math.max(0.8, path[k].w * (scale || 1) + add);
        hctx.beginPath(); hctx.moveTo(path[k].x, path[k].y); hctx.lineTo(path[k + 1].x, path[k + 1].y); hctx.stroke();
      }
    };
    // soft shoulder, packed bed, lighter worn centre
    pass(18, rgba('#7b6149', dark ? 0.05 : 0.04));
    pass(12, rgba('#7b6149', dark ? 0.07 : 0.06));
    pass(6, rgba('#7b6149', dark ? 0.12 : 0.1));
    pass(0, rgba(dark ? '#c3a57a' : '#f3d6a9', dark ? 0.82 : 0.92));
    pass(0, rgba('#fde5b9', dark ? 0.2 : 0.38), 0.5);
    // wheel ruts
    [-1, 1].forEach(sg => {
      hctx.strokeStyle = rgba('#a98c67', dark ? 0.3 : 0.28); hctx.lineWidth = 1.1; hctx.lineCap = 'round';
      hctx.beginPath();
      path.forEach((q, k) => { const ox = q.x + q.nx * sg * q.w * 0.22, oy = q.y + q.ny * sg * q.w * 0.22; if (k) hctx.lineTo(ox, oy); else hctx.moveTo(ox, oy); });
      hctx.stroke();
    });
    path.forEach((q, k) => {
      if (nearBase(q.x, q.y, 40)) return;
      // worn patches and fine grit
      if (prnd() < 0.45) {
        const o = (prnd() - 0.5) * q.w * 0.8;
        hctx.fillStyle = rgba(prnd() < 0.8 ? TONES[1 + Math.floor(prnd() * 3)] : '#fde5b9', 0.1 + prnd() * 0.1);
        hctx.beginPath(); hctx.ellipse(q.x + q.nx * o, q.y + q.ny * o, 2.5 + prnd() * 6, 1.2 + prnd() * 2, Math.atan2(-q.nx, q.ny), 0, Math.PI * 2); hctx.fill();
      }
      for (let n = 0; n < 2; n++) {
        const o = (prnd() - 0.5) * q.w * 1.1;
        hctx.fillStyle = prnd() < 0.5 ? rgba('#7b6149', 0.34) : rgba('#fde5b9', 0.45);
        hctx.beginPath(); hctx.arc(q.x + q.nx * o, q.y + q.ny * o, 0.5 + prnd() * 0.8, 0, 6.283); hctx.fill();
      }
      // stones come in clumps along the verge
      const dens = (0.08 + 0.85 * Math.pow(_valNoise(k * 0.07, 5.5, nSeed + 83), 2)) * stoneAmt;
      if (prnd() < dens) {
        const sg = prnd() < 0.5 ? 1 : -1, dist = sg * (q.w * 0.5 + 0.5 + prnd() * 5);
        const sx = q.x + q.nx * dist, sy = q.y + q.ny * dist;
        const r = 1.1 + Math.pow(prnd(), 2.4) * 3;
        stone(sx, sy, r, TONES[Math.min(3, Math.floor(prnd() * (r > 2.4 ? 3 : 4)))]);
        if (r > 2.5 && prnd() < 0.5) { stone(sx + 3.5, sy + 1.5, r * 0.5, TONES[1]); stone(sx - 3, sy + 2.5, r * 0.42, TONES[2]); }
      }
    });
  };
  const roadFns = [];
  [0, 1].forEach(sideIdx => {
    const p = pts.filter((_, k) => k % 2 === sideIdx);
    if (!p.length) return;
    const xMid = p.reduce((s, q) => s + q[0], 0) / p.length;
    const ph = sideIdx * 2.1 + 0.6;
    const roadX = y => xMid + 26 * Math.sin(y * 0.0105 + ph) + 9 * Math.sin(y * 0.029 + ph * 2.3) + (_valNoise(y * 0.012, 3 + sideIdx, nSeed + 61) - 0.5) * 30;
    roadFns.push(roadX);
    const road = [];
    for (let y = -12; y <= H + 12; y += 6) road.push([roadX(y), y]);
    // spurs first so the road sits on top of each junction
    p.forEach(([bx, by], i) => {
      const sy = by + 78 + (_valNoise(i * 1.7, 9, nSeed + 89) - 0.5) * 30;
      const S = [roadX(sy), sy], T = [bx + (bx < xMid ? 22 : -22), by + 30];
      if (Math.abs(S[0] - T[0]) < 24) return;
      const C = [S[0] + (T[0] - S[0]) * 0.12, T[1] + 4];
      paintTrail(toTrail(sampleQuad(S, C, T, []), 6, 3.5, 11 + i), 0.6);
    });
    paintTrail(toTrail(road, 13, 12, 2.2 + sideIdx), 1.7);
  });

  // 4. Pine stands: clustered by a density field, packed into dense forest along both edges
  let sd = 1492;
  const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const trees = [];
  const tries = Math.round((W * H) / 200);
  for (let i = 0; i < tries; i++) {
    const tx = 12 + rnd() * (W - 24), ty = 30 + rnd() * (H - 40);
    const fd = _fbm(tx * 0.0065 + 50, ty * 0.0065 + 20, nSeed + 400);
    const edge = Math.max(0, 1 - Math.min(tx, W - tx) / 95);
    const dens = Math.min(1, Math.max(0, Math.min(1, (fd - 0.47) / 0.1)) + edge * 1.1);
    if (rnd() > dens * 0.9) continue;
    const gx = Math.min(gw - 1, Math.floor(tx / sc)), gy = Math.min(gh - 1, Math.floor(ty / sc));
    if (elev[gy * gw + gx] > 0.68 && edge < 0.3) continue;
    if (nearBase(tx, ty, 60)) continue;
    if (roadFns.some(f => Math.abs(tx - f(ty)) < 22)) continue;
    trees.push({ x: tx, y: ty, s: (0.8 + rnd() * 0.55) * (1 + edge * 0.25) });
  }
  trees.sort((a, b) => a.y - b.y);
  trees.forEach(t => {
    const s = t.s, h = 17 * s, w = 6.2 * s;
    hctx.fillStyle = rgba('#7b6149', dark ? 0.34 : 0.26);
    hctx.beginPath(); hctx.ellipse(t.x + 3 * s, t.y + 1.5 * s, 6 * s, 2.2 * s, 0, 0, Math.PI * 2); hctx.fill();
    hctx.fillStyle = '#7b6149';
    hctx.fillRect(t.x - 0.7 * s, t.y - 2 * s, 1.4 * s, 2.6 * s);
    [0, 1, 2].forEach(tier => {
      const by = t.y - (1.6 + tier * 4.6) * s, tw = w * (1 - tier * 0.22), th = h * (0.52 - tier * 0.04);
      hctx.fillStyle = '#7b6149';
      hctx.beginPath(); hctx.moveTo(t.x, by - th); hctx.lineTo(t.x + tw, by); hctx.lineTo(t.x, by + 1.2 * s); hctx.closePath(); hctx.fill();
      hctx.fillStyle = dark ? '#987d5c' : '#a98c67';
      hctx.beginPath(); hctx.moveTo(t.x, by - th); hctx.lineTo(t.x - tw, by); hctx.lineTo(t.x, by + 1.2 * s); hctx.closePath(); hctx.fill();
    });
  });

  const vig = hctx.createRadialGradient(W / 2, H / 2, W * 0.38, W / 2, H / 2, Math.max(W, H) * 0.74);
  vig.addColorStop(0, rgba('#7b6149', 0));
  vig.addColorStop(1, rgba('#7b6149', dark ? 0.42 : 0.3));
  hctx.fillStyle = vig; hctx.fillRect(0, 0, W, H);
  return hi2;
}

function drawWarTerrainDots() {
  const cv = document.getElementById('warTerrainCanvas');
  if (!cv) return;
  const W = Number(cv.dataset.w) || 820, H = Number(cv.dataset.h) || 760;
  const ptsStr = cv.dataset.pts || '';
  let pts = [];
  try { pts = JSON.parse(ptsStr || '[]'); } catch (e) {}
  const dark = typeof isDarkMode === 'function' && isDarkMode();
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const dpr = coarse ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
  const key = `v8|${W}|${H}|${dark ? 1 : 0}|${dpr}|${_warTerrainHash(ptsStr)}`;

  // Move a finished bitmap into the page in place of the placeholder canvas
  const place = (c, fade) => {
    const cur = document.getElementById('warTerrainCanvas');
    if (!cur || cur === c || cur.dataset.pts !== ptsStr) return;
    if ((typeof isDarkMode === 'function' && isDarkMode()) !== dark) return;
    c.id = cur.id; c.className = cur.className;
    if (c.style && cur.style) { c.style.cssText = cur.style.cssText; c.style.background = ''; }
    if (c.dataset) Object.assign(c.dataset, cur.dataset);
    if (fade && c.style) { c.style.opacity = '0'; c.style.transition = 'opacity .4s ease'; }
    cur.replaceWith(c);
    if (fade && c.style) requestAnimationFrame(() => requestAnimationFrame(() => { c.style.opacity = '1'; }));
  };

  if (_warTerrainCache.key === key && _warTerrainCache.canvas) { place(_warTerrainCache.canvas, false); return; }

  // Not ready yet: show a flat sand colour right away and build the terrain in small slices
  if (cv.style) cv.style.background = dark ? '#a08565' : '#d7b98c';
  if (!_warTerrainJobs[key]) {
    _warTerrainJobs[key] = _warTerrainLoadSaved(key, W, H, dpr)
      .then(saved => saved || _warTerrainBuild(W, H, pts, dark, dpr).then(c => { _warTerrainSave(key, c); return c; }))
      .then(c => { _warTerrainCache = { key, canvas: c }; return c; })
      .finally(() => { delete _warTerrainJobs[key]; });
  }
  _warTerrainJobs[key].then(c => place(c, true)).catch(() => {});
}

function renderWarBattlefield(d, all, list, isPrep, wt, lim) {
  if (!all.length) {
    return '<div class="py-12 text-center text-xs text-muted">No active war.</div>';
  }
  const matchSet = new Set(list.map(x => x.pos));
  const W = 880, topPad = 104, rowH = 96;
  // Each side winds down in a 2-wide zigzag; the enemy side is its mirror image
  const colA = 120, colB = 300;
  const ptsOur = all.map((_, i) => [Math.round((i % 2 ? colB : colA) + Math.sin(i * 0.55) * 16), Math.round(topPad + i * rowH + Math.cos(i * 2.3) * 6)]);
  const ptsOpp = all.map((_, i) => [W - ptsOur[i][0] + Math.round(Math.sin(i * 1.3) * 5), ptsOur[i][1] + Math.round(Math.sin(i * 1.7) * 5)]);
  const coords = [];
  all.forEach((_, i) => { coords.push(ptsOur[i], ptsOpp[i]); });
  const H = Math.max(560, topPad + Math.max(0, all.length - 1) * rowH + 150);
  warMapState.w = W; warMapState.h = H;

  const ourStars = (d.war?.clan?.stars ?? 0), oppStars = (d.war?.opp?.stars ?? 0);
  const totalHits = all.reduce((s, m) => s + (m.attacks || []).length, 0);
  const ourLogo = d.badge || d.badgeUrls?.small || '';
  const oppLogo = d.warBoard?.oppBadge || d.war?.opp?.badge || d.war?.opp?.badgeUrls?.small || '';
  const shieldSvg = '<svg class="w-4 h-4 shrink-0 opacity-80" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l7 3v6c0 5-3.5 9.4-7 11-3.5-1.6-7-6-7-11V5l7-3z"/></svg>';

  let nodes = '';
  all.forEach((m, i) => { [true, false].forEach(isOurSide => {
    const [x, y] = isOurSide ? ptsOur[i] : ptsOpp[i];
    const dim = clanboardSearch && !matchSet.has(m.pos);
    const mt = m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0;
    const oppT = String(m.oppTag || '').trim().toUpperCase();
    const oppNm = m.oppName || (oppT ? window.cocPlayerDetailsCache?.[oppT]?.data?.name : '') || `Enemy #${m.pos}`;
    const th = isOurSide ? mt : (m.oppTh || 0);
    const name = isOurSide ? m.name : oppNm;
    const tag = isOurSide ? m.tag : oppT;
    const rv = tag ? window.warRushCache[String(tag).toUpperCase()] : undefined;
    const rTxt = rv !== undefined ? (rv === 0 ? ' • Max' : ` • ${rv}%`) : '';
    const bestS = !isPrep ? Math.max(0, ...all.flatMap(o => (o.attacks || []).filter(at => at.defPos === m.pos).map(at => at.stars || 0))) : 0;
    const hStr = isOurSide && !isPrep ? `${(m.attacks || []).length}/${lim} hits` : '';
    const u = `https://assets.clashk.ing/buildings/home-village/town_hall/level_${th}.webp`;
    const flipCls = !isOurSide ? '-scale-x-100 ' : '';
    const ic = th > 0
      ? `<img src="${u}" alt="TH${th}" decoding="async" style="width:64px;height:64px" class="${flipCls}object-contain drop-shadow-[0_5px_8px_rgba(0,0,0,0.42)] pointer-events-none shrink-0" />`
      : '<span style="width:52px;height:52px" class="rounded-full bg-black/30 text-white text-[10px] font-bold flex items-center justify-center shrink-0">TH?</span>';
    const mP = mt > 0 && window.warRushCache[String(m.tag||'').toUpperCase()] !== undefined ? (mt * 100 - window.warRushCache[String(m.tag||'').toUpperCase()] * 1.2) : null;
    const oP = (m.oppTh || 0) > 0 && oppT && window.warRushCache[oppT] !== undefined ? (m.oppTh * 100 - window.warRushCache[oppT] * 1.2) : null;
    const dP = mP !== null && oP !== null ? Math.round(mP - oP) : null;
    const dH = dP !== null ? ` <span class="${dP >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${dP >= 0 ? '+' : ''}${dP}</span>` : '';
    const sub = isOurSide
      ? (hStr || `TH${th || '?'}${rTxt}${dH}`)
      : (bestS > 0 ? `<span class="text-amber-300">${'★'.repeat(bestS)}${'☆'.repeat(3 - bestS)}</span>` : `TH${th || '?'}${rTxt}${dH}`);
    const isSel = selectedWarPos === m.pos;
    const tAttr = `data-war-pos="${m.pos}" ` + (tag ? `data-ptag="${escapeHtml(tag)}" data-pname="${escapeHtml(name)}"` : '');

    nodes += `<div ${tAttr} style="left:${x}px;top:${y}px;transform:translate(-50%,-50%)" ` +
      `class="war-base-node absolute w-[132px] flex flex-col items-center cursor-pointer select-none ${dim ? 'opacity-25' : ''}">` +
      `<div class="text-[11px] font-extrabold war-land-label truncate max-w-full px-1">${m.pos}. ${escapeHtml(name)}</div>` +
      `<div style="width:64px;height:64px" class="relative flex items-center justify-center shrink-0">${isSel ? '<span class="war-base-ring"></span>' : ''}${ic}</div>` +
      `<div class="text-[9.5px] font-mono font-bold war-land-label leading-tight">${sub}</div></div>`;
  }); });

  const ptsJson = escapeHtml(JSON.stringify(coords));
  const stage = `<div id="warBattleStage" style="width:${W}px;height:${H}px;transform-origin:0 0;will-change:transform" class="relative">` +
    `<canvas id="warTerrainCanvas" data-side="our" data-w="${W}" data-h="${H}" data-pts="${ptsJson}" style="width:${W}px;height:${H}px" class="absolute inset-0 pointer-events-none"></canvas>` +
    `${nodes}</div>`;

  const oIc = ourLogo ? `<img src="${escapeHtml(ourLogo)}" alt="" class="w-5 h-5 object-contain shrink-0" />` : shieldSvg;
  const eIc = oppLogo ? `<img src="${escapeHtml(oppLogo)}" alt="" class="w-5 h-5 object-contain shrink-0" />` : shieldSvg;
  let prepCd = isPrep && d.warBoard?.startTime ? fmtIsoCd(d.warBoard.startTime) : '';
  if (prepCd === 'Ended') {
    prepCd = 'Updating…';
    if (Date.now() - (window._cbStaleAt || 0) > 60000 && typeof loadClanHomeInfo === 'function') {
      window._cbStaleAt = Date.now(); loadClanHomeInfo(true);
    }
  }
  const midSub = isPrep
    ? (prepCd ? `Prep • ${prepCd}` : 'Prep Day')
    : `${totalHits}/${all.length * lim} hits`;

  const vsHdr = `<div data-map-hud="1" class="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 text-[11px] whitespace-nowrap">` +
    `<div class="inline-flex items-center gap-1.5 war-land-label font-black">${oIc}<span class="truncate max-w-[85px] sm:max-w-[125px]">${escapeHtml(d.name || 'Us')}</span>${!isPrep ? `<span class="font-mono text-amber-300">${ourStars}★</span>` : ''}</div>` +
    `<div class="text-center leading-tight war-land-label"><div class="text-[9.5px] font-black uppercase tracking-wider text-amber-300">VS</div><div class="text-[9px] font-mono text-white/90">${midSub}</div></div>` +
    `<div class="inline-flex items-center gap-1.5 war-land-label font-black">${!isPrep ? `<span class="font-mono text-amber-300">${oppStars}★</span>` : ''}<span class="truncate max-w-[85px] sm:max-w-[125px]">${escapeHtml(d.warBoard?.oppName || 'Enemy')}</span>${eIc}</div></div>`;


  return `<div id="warBattleViewport" data-map-w="${W}" data-map-h="${H}" data-map-key="${all.length}|${isPrep ? 1 : 0}" style="touch-action:none" class="relative h-[460px] lg:h-[calc(100vh-8.5rem)] w-full war-map-surface overflow-hidden select-none cursor-grab active:cursor-grabbing">${vsHdr}${stage}</div>`;
}

function renderWarBoard(d, canCopy) {
  const wb = d.warBoard || {}, w = d.war || {}, all = [...(wb.members || [])].sort((a, b) => a.pos - b.pos);
  const isPrep = wb.state === 'preparation', wt = wb.warType || 'regular', lim = wb.attacksPerMember || (wt === 'cwl' ? 1 : 2);
  if (all.length) { if (isPrep) ensureWarRushData(all); ensureWarOppDetails(all); }
  const st = wb.state === 'inWar' ? 'Battle Day' : (isPrep ? 'Prep Day' : (wb.state === 'warEnded' ? 'War Ended' : 'Not in War'));
  const wtMeta = wt === 'cwl' ? ['CWL', 'bg-amber-500/15 text-amber-700 dark:text-amber-300'] : (wt === 'friendly' ? ['Friendly', 'bg-blue-500/10 text-blue-700 dark:text-sky-300'] : ['Regular', 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300']);
  const maxOrd = m => Math.max(0, ...(m.attacks || []).map(a => a.order || 0));
  const curFilter = isPrep && ['hits','nohits','recent'].includes(clanboardFilter) ? 'all' : clanboardFilter;
  let list = all.filter(m =>
    (!clanboardSearch || m.name.toLowerCase().includes(clanboardSearch) || m.tag.toLowerCase().includes(clanboardSearch)) &&
    (curFilter !== 'hits' && curFilter !== 'recent' || (m.attacks || []).length) &&
    (curFilter !== 'nohits' || !(m.attacks || []).length)
  );
  if (curFilter === 'recent') list = [...list].sort((a, b) => maxOrd(b) - maxOrd(a) || a.pos - b.pos);

  const totalHits = all.reduce((sum, m) => sum + (m.attacks || []).length, 0);
  const thList = all.map(m => m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0).filter(Boolean);
  const avgTh = thList.length ? (thList.reduce((a, b) => a + b, 0) / thList.length).toFixed(1) : '—';
  const stats = isPrep
    ? [['War Size', `${wb.teamSize || all.length}v${wb.teamSize || all.length}`, 'text-ink dark:text-zinc-100'], ['Battle Starts', wb.startTime ? fmtIsoCd(wb.startTime) : 'Soon', 'text-ink dark:text-zinc-100'], ['Avg TH', avgTh === '—' ? '—' : `TH${avgTh}`, 'text-ink dark:text-zinc-100']]
    : [['Clan Stars', `${w.clan?.stars ?? 0} ★`, 'text-emerald-600 dark:text-emerald-400'], ['Hits Used', `${totalHits}/${(wb.teamSize || all.length) * lim}`, 'text-ink dark:text-zinc-100'], ['Destruction', `${w.clan?.dest ?? 0}%`, 'text-ink dark:text-zinc-100']];

  const showMark = canCopy && !isPrep && curFilter === 'recent' && list.length > 0;
  const savedMark = showMark ? getWarMarkerOrder(wb) : null;
  const effMark = showMark ? (savedMark !== null ? savedMark : maxOrd(list[0])) : null;
  const markRow = '<tr id="cbWarMarkerRow" class="select-none"><td colspan="4" class="p-0"><div class="flex items-center px-4 py-1.5 bg-rose-500/5 dark:bg-rose-500/10"><div class="h-[2px] flex-1 bg-rose-500 rounded-full"></div><button type="button" id="cbWarMarkerHandle" style="touch-action:none" class="ml-2 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-grab shrink-0"><span>Last Checked</span></button></div></td></tr>';
  let markPlaced = false;

  const trs = list.length ? list.map(m => {
    const mTh = m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0;
    const thImg = mTh > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${mTh}.webp" alt="" class="w-6 h-6 object-contain shrink-0 hidden sm:block" />` : '';
    const posBadge = `<span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-600 dark:text-zinc-300">${m.pos}</span>`;

    if (isPrep) {
      const rv = window.warRushCache[String(m.tag || '').toUpperCase()];
      const orv = m.oppTag ? window.warRushCache[String(m.oppTag).toUpperCase()] : undefined;
      const mPwr = mTh > 0 && rv !== undefined ? (mTh * 100 - rv * 1.2) : null;
      const oPwr = m.oppTh > 0 && orv !== undefined ? (m.oppTh * 100 - orv * 1.2) : null;
      const pwrDiff = mPwr !== null && oPwr !== null ? Math.round(mPwr - oPwr) : null;
      const pwrPill = pwrDiff !== null
        ? `<span class="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold ${pwrDiff >= 0 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'}">${pwrDiff >= 0 ? '+' : ''}${pwrDiff}</span>`
        : '';
      const oppT = String(m.oppTag || '').trim().toUpperCase();
      const oppPd = oppT ? window.cocPlayerDetailsCache?.[oppT]?.data : null;
      const oppNm = m.oppName || oppPd?.name || '';
      const oppThImg = m.oppTh > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${m.oppTh}.webp" alt="" class="w-5 h-5 object-contain shrink-0 hidden sm:inline-block" />` : '';
      const oppInner = m.oppTh
        ? `<div class="inline-flex items-center gap-1.5 justify-end">${oppThImg}<div class="text-right min-w-0">${oppNm ? `<div class="text-[11px] font-bold text-ink dark:text-zinc-200 truncate max-w-[110px] sm:max-w-[140px]">${escapeHtml(oppNm)}</div>` : ''}<div class="inline-flex items-center gap-1 justify-end"><span class="font-mono text-[10.5px] font-bold text-zinc-500 dark:text-zinc-400">TH${m.oppTh}</span>${orv !== undefined ? `<span class="text-[10px] font-mono ${rushToneCls(orv)}">${orv}%</span>` : ''}${pwrPill}</div></div></div>`
        : `<span class="text-xs font-mono text-zinc-400">#${m.pos}</span>`;
      const oppCol = oppT
        ? `<button type="button" data-ptag="${escapeHtml(oppT)}" data-pname="${escapeHtml(oppNm || oppT)}" onclick="openProfileFromEl(this)" class="inline-flex items-center justify-end text-right hover:opacity-75 active:scale-95 transition-opacity">${oppInner}</button>`
        : oppInner;

      return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45 transition-colors">` +
        `<td class="py-1.5 pl-3.5 pr-1 w-9">${posBadge}</td>` +
        `<td class="py-1.5 px-2"><button type="button" data-ptag="${escapeHtml(m.tag)}" data-pname="${escapeHtml(m.name)}" onclick="openProfileFromEl(this)" class="flex items-center gap-2.5 text-left w-full hover:opacity-80">${thImg}<div class="min-w-0"><div class="flex items-center min-w-0"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate max-w-[140px] sm:max-w-none">${escapeHtml(m.name)}</span>${cbVerifiedBadge(m.tag)}</div><div class="text-[10px] font-mono text-zinc-400 mt-0.5">TH${mTh || '—'}${rv !== undefined ? ` • <span class="${rushToneCls(rv)}">${rv === 0 ? 'Maxed' : rv + '% rushed'}</span>` : ''}</div></div></button></td>` +
        `<td class="py-1.5 pl-2 pr-3.5 text-right whitespace-nowrap">${oppCol}</td></tr>`;
    }

    const c = calcWarMemberPts(m, all), z = wt === 'regular' ? c.validStars <= 0 : c.rawStars <= 0;
    const oh = curFilter === 'recent' ? [...c.hits].sort((a, b) => (b.order || 0) - (a.order || 0)) : c.hits;
    const hitsHtml = oh.length
      ? oh.map(h => `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold ${wt !== 'regular' || h.mult === 1 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'}">${curFilter === 'recent' && h.order ? `#${h.order} ` : ''}#${h.defPos} • ${h.stars}★${curFilter === 'recent' && h.dest ? ` ${Math.round(h.dest)}%` : ''}</span>`).join(' ')
      : `<span class="text-[11px] font-mono text-zinc-400">0/${lim} hits${wt === 'regular' ? ` • target ≤#${c.maxAllowed}` : ''}</span>`;

    const copyCol = wt !== 'regular'
      ? `<span class="font-mono text-xs sm:text-sm font-bold ${z ? 'text-zinc-400' : 'text-ink dark:text-zinc-100'}">${c.rawStars}★</span>`
      : (z ? `<span class="font-mono text-xs font-semibold text-zinc-400">0★</span>`
        : (canCopy
          ? `<button type="button" onclick="copyText('${c.validStars}', 'Copied ${c.validStars} stars')" class="px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 active:scale-95">${c.validStars}${CB_COPY_SVG}</button>`
          : `<span class="px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-bold text-ink dark:text-zinc-100">${c.validStars}★</span>`));

    const subCol = wt === 'regular'
      ? `<div class="text-[10px] font-mono mt-0.5 ${z ? 'text-zinc-400' : 'text-emerald-600 dark:text-emerald-400 font-semibold'}">+${c.pts} pts</div>`
      : `<div class="text-[10px] font-mono text-zinc-400 mt-0.5">${(m.attacks || []).length}/${lim} hits</div>`;

    const ordVal = maxOrd(m); let pre = '';
    if (showMark && !markPlaced && ordVal <= effMark) { pre = markRow; markPlaced = true; }

    return `${pre}<tr data-war-ord="${ordVal}" class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45 transition-colors">` +
      `<td class="py-1.5 pl-3.5 pr-1 w-9">${posBadge}</td>` +
      `<td class="py-1.5 px-2"><button type="button" data-ptag="${escapeHtml(m.tag)}" data-pname="${escapeHtml(m.name)}" onclick="openProfileFromEl(this)" class="flex items-center gap-2.5 text-left w-full hover:opacity-80">${thImg}<div class="min-w-0"><div class="flex items-center min-w-0"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate max-w-[140px] sm:max-w-none">${escapeHtml(m.name)}</span>${cbVerifiedBadge(m.tag)}</div><div class="flex flex-wrap gap-1 mt-1">${hitsHtml}</div></div></button></td>` +
      `<td class="py-1.5 pl-2 pr-3.5 text-right whitespace-nowrap">${copyCol}${subCol}</td></tr>`;
  }).join('') + (showMark && !markPlaced ? markRow : '') : `<tr><td colspan="3" class="py-12 text-center text-xs text-muted dark:text-zinc-400">${all.length ? 'No matching war members.' : 'No active war right now.'}</td></tr>`;

  const fBtns = isPrep ? '' : `<div class="inline-flex flex-wrap gap-1">${[['all','All'],['recent','Recent'],['hits','With Hits'],['nohits','No Hits']].map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${curFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div>`;
  const vCls = m => `px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${warViewMode===m?'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs':'text-zinc-500 dark:text-zinc-400'}`;
  const viewSwitch = `<div class="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 shrink-0"><button type="button" onclick="setWarViewMode('map')" class="${vCls('map')}">Map</button><button type="button" onclick="setWarViewMode('table')" class="${vCls('table')}">Table</button></div>`;
  const bar = `<div class="space-y-2 text-xs"><div class="flex flex-wrap items-center justify-between gap-1.5"><span class="font-bold text-ink dark:text-zinc-100">${wb.oppName ? 'vs ' + escapeHtml(wb.oppName) : 'No Active War'}</span><div class="flex items-center gap-1.5">${wb.state && wb.state !== 'notInWar' ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${wtMeta[1]}">${wtMeta[0]}</span>` : ''}<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${wb.state==='inWar'?'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${st}${wb.endTime && !isPrep ? ' • ' + fmtIsoCd(wb.endTime) : ''}</span></div></div><div class="flex flex-wrap items-center justify-between gap-2">${fBtns || "<span></span>"}${viewSwitch}</div></div>`;

  const tbl = `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-3.5 pr-1 w-9">#</th><th class="py-2 px-2">${isPrep ? 'Player' : 'Player &amp; Hits'}</th><th class="py-2 pl-2 pr-3.5 text-right">${isPrep ? 'Matchup' : 'War ★'}</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`;

  let extraStatHtml = '';
  if (isPrep && all.length) {
    let ourSum = 0, oppSum = 0, rushReady = 0;
    all.forEach(m => {
      const mt = m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0, ot = m.oppTh || 0;
      const rv = window.warRushCache[String(m.tag || '').toUpperCase()];
      const orv = m.oppTag ? window.warRushCache[String(m.oppTag).toUpperCase()] : undefined;
      if (mt > 0) ourSum += Math.max(0, mt * 100 - (rv ?? 0) * 1.2);
      if (ot > 0) oppSum += Math.max(0, ot * 100 - (orv ?? 0) * 1.2);
      if (rv !== undefined && (!m.oppTag || orv !== undefined)) rushReady++;
    });
    const totP = ourSum + oppSum, ourPct = totP > 0 ? (ourSum / totP) * 100 : 50, oppPct = 100 - ourPct;
    const edge = Number((ourPct - oppPct).toFixed(1));
    const edgeTxt = rushReady < all.length ? `Scouting ${rushReady}/${all.length}` : (Math.abs(edge) < 0.2 ? 'Even' : (edge > 0 ? `+${edge.toFixed(1)}% Edge` : `${edge.toFixed(1)}%`));
    const edgeCls = rushReady < all.length ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500' : (edge > 0.2 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : (edge < -0.2 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'));
    extraStatHtml = `<div class="col-span-3 rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 px-3.5 py-3 shadow-apple space-y-2"><div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Roster Power</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${edgeCls}">${edgeTxt}</span></div><div class="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex"><div class="h-full bg-blue-600 dark:bg-zinc-100" style="width:${ourPct.toFixed(1)}%"></div><div class="h-full bg-rose-500/80" style="width:${oppPct.toFixed(1)}%"></div></div><div class="flex items-center justify-between text-[10px] font-mono text-zinc-500 dark:text-zinc-400"><span>Us: ${ourPct.toFixed(1)}% (${Math.round(ourSum/all.length)})</span><span>Opp: ${oppPct.toFixed(1)}% (${Math.round(oppSum/all.length)})</span></div></div>`;
  }
  let body = tbl; if (warViewMode === 'map') { try { body = renderWarBattlefield(d, all, list, isPrep, wt, lim); } catch (e) { console.warn(e); body = tbl; } }
  return { title: 'War Board', bar, tbl: body, stats, extraStatHtml, footer: `Showing ${list.length} of ${all.length} war members` };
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
  const month = getClanboardMonth(), mNode = String(month || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const histMap = (window.raidHistoryCache && window.raidHistoryCache[mNode]) || {};
  const d = window.clanInfoCache || {}, { rows } = getSheetMapForBoard(), base = histMap._baseline || {};
  document.getElementById('cbSnapSyncBtn')?.classList.toggle('hidden', !canCopyClanboard());
  const nameMap = new Map();
  (d.memberList || []).forEach(m => nameMap.set(cbFbK(m.tag), { name: m.name, tag: m.tag }));
  rows.forEach(r => nameMap.set(cbFbK(r.tag), { name: r.name, tag: r.tag }));

  const snaps = [];
  if (base.settled?.sheet) snaps.push({ id: 'settled', label: `Settled (${base.settled.wk || 'Sheet'})`, at: base.settled.capturedAt, items: Object.entries(base.settled.sheet).map(([k, g]) => ({ ...(nameMap.get(k) || { name: '#' + k, tag: '#' + k }), gold: Number(g) || 0, sub: 'Season Sheet' })) });
  Object.entries(base.weekends || {}).sort((a, b) => b[0].localeCompare(a[0])).forEach(([wk, w]) => { if (w?.sheet) snaps.push({ id: `wk-${wk}`, label: `Pre-${wk}`, at: w.capturedAt, items: Object.entries(w.sheet).map(([k, g]) => ({ ...(nameMap.get(k) || { name: '#' + k, tag: '#' + k }), gold: Number(g) || 0, sub: w.derivedFromSettled ? 'Derived Prev' : 'Pre-Wknd' })) }); });
  Object.entries(histMap).filter(([k, v]) => k !== '_baseline' && v?.members?.length).sort((a, b) => b[0].localeCompare(a[0])).forEach(([wk, rs]) => { snaps.push({ id: `api-${wk}`, label: `Raid ${wk}`, at: rs.endTime ? Date.parse(rs.endTime) : 0, items: (rs.members || []).map(m => ({ name: m.name, tag: m.tag, gold: Number(m.loot) || 0, sub: `${m.attacks || 0}/${m.limit || 6} hits` })) }); });

  const tabsEl = document.getElementById('cbSnapTabs'), gridEl = document.getElementById('cbSnapGrid'), subEl = document.getElementById('cbSnapSubtitle');
  if (!snaps.length) { if (subEl) subEl.textContent = `${month} • No snapshots`; if (tabsEl) tabsEl.innerHTML = ''; if (gridEl) gridEl.innerHTML = '<div class="py-10 text-center text-xs text-muted">No snapshots saved yet.</div>'; return; }
  if (!snaps.some(s => s.id === cbSnapTab)) cbSnapTab = snaps[0].id;
  const cur = snaps.find(s => s.id === cbSnapTab) || snaps[0];
  const sorted = [...cur.items].filter(x => x.gold > 0).sort((a, b) => b.gold - a.gold || a.name.localeCompare(b.name));
  if (subEl) subEl.textContent = `${month} • ${sorted.length} players • ${(sorted.reduce((s, x) => s + x.gold, 0) / 1000).toFixed(0)}k gold`;
  if (tabsEl) tabsEl.innerHTML = snaps.map(s => `<button type="button" onclick="setRaidSnapTab('${escapeHtml(s.id)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${s.id === cur.id ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-line/60 dark:border-zinc-700'}">${escapeHtml(s.label)}</button>`).join('');
  if (gridEl) gridEl.innerHTML = sorted.length ? `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${sorted.map((x, i) => `<button type="button" data-ptag="${escapeHtml(x.tag)}" data-pname="${escapeHtml(x.name)}" onclick="closeModal('cbSnapshotsModal'); openProfileFromEl(this)" class="w-full text-left rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-2.5"><div class="flex items-center justify-between gap-1 text-[10px]"><span class="font-bold text-ink dark:text-zinc-100 truncate">${i + 1}. ${escapeHtml(x.name)}</span><span class="font-mono text-zinc-400">${(x.gold / 1250).toFixed(1)}</span></div><div class="mt-1 flex items-baseline justify-between gap-1"><span class="font-mono text-xs font-extrabold text-amber-700 dark:text-amber-300">${x.gold.toLocaleString()}</span><span class="text-[9.5px] font-mono text-zinc-400 truncate">${escapeHtml(x.sub)}</span></div></button>`).join('')}</div>` : '<div class="py-10 text-center text-xs text-muted">No gold recorded.</div>';
}

function renderRaidBoard(d, month, sheetRows, sheetMap, canCopy) {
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
    const goldEl = z ? `<span class="font-mono text-xs text-zinc-400">0</span>` : (canCopy ? `<button type="button" onclick="copyText('${recGold}', 'Copied ${recGold.toLocaleString()}')" class="px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 active:scale-95 tabular-nums">${recGold.toLocaleString()}${CB_COPY_SVG}</button>` : `<span class="font-mono text-xs sm:text-sm font-extrabold text-ink dark:text-zinc-100 tabular-nums">${recGold.toLocaleString()}</span>`);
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
  const bar = `<div class="space-y-2 text-xs"><div class="flex items-center justify-between gap-2"><div class="flex items-center gap-1.5 min-w-0"><span class="font-bold text-ink dark:text-zinc-100">${monthSeasons.length} Weekend${monthSeasons.length===1?'':'s'}</span><span id="cbRaidStatusPill">${getRaidStatusHtml()}</span></div><button type="button" onclick="openRaidSnapshotsModal()" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">Snapshots</button></div><div class="inline-flex flex-wrap gap-1">${rTabs.map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${curFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div></div>`;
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

function renderCgBoard(month, sheetRows, canCopy) {
  const gate = isCgBoardActive(month, sheetRows);
  if (!gate.active) {
    const bar = `<div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Upcoming</span>${gate.startAt ? `<span class="font-mono text-[11px] text-zinc-500">Starts ${escapeHtml(gate.startAt)}</span>` : ''}</div>`;
    const tbl = `<div class="px-6 py-12 text-center space-y-1.5"><div class="text-sm font-extrabold text-ink dark:text-zinc-100">Clan Games Coming Soon</div><p class="text-xs text-muted dark:text-zinc-400">${gate.prepAt ? `Prep opens ${escapeHtml(gate.prepAt)}` : 'Clan Games opens on the 22nd.'}</p></div>`;
    return { title: 'CG Board', bar, tbl, stats: [['Status', 'Soon', 'text-ink dark:text-zinc-100'], ['Roster', String(sheetRows.length), 'text-ink dark:text-zinc-100'], ['Min / Max', '4k / 10k', 'text-emerald-600 dark:text-emerald-400']], footer: 'Clan Games opens on the 22nd' };
  }
  const drafts = getCgDrafts(), list = sheetRows.filter(p => !clanboardSearch || p.name.toLowerCase().includes(clanboardSearch) || p.tag.toLowerCase().includes(clanboardSearch));
  const stats = [['4k+ Min', String(sheetRows.filter(p => p.cgRaw >= 4000).length), 'text-ink dark:text-zinc-100'], ['Maxed 10k', String(sheetRows.filter(p => p.cgRaw >= 10000).length), 'text-emerald-600 dark:text-emerald-400'], ['Total CG', `${(sheetRows.reduce((s, p) => s + p.cgRaw, 0) / 1000).toFixed(0)}k`, 'text-ink dark:text-zinc-100']];
  const trs = list.length ? list.map((p, idx) => {
    const k = p.tag.toUpperCase(), dv = drafts[k] !== undefined ? drafts[k] : '', val = dv !== '' ? Math.min(10000, Math.max(0, parseInt(dv, 10) || 0)) : p.cgRaw;
    const pct = Math.min(100, Math.round((val / 4000) * 100));
    const right = canCopy
      ? `<div class="flex items-center justify-end gap-2"><input type="number" min="0" max="10000" step="50" value="${escapeHtml(dv)}" placeholder="${p.cgRaw}" oninput="onCgDraftInput(this, '${escapeHtml(k)}', ${p.cgRaw})" class="w-20 px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs text-ink dark:text-zinc-100 focus:outline-none" /><button type="button" data-copy-val="${val}" onclick="copyText(this.dataset.copyVal, 'Copied CG score')" class="${val <= 0 ? 'hidden ' : ''}px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 active:scale-95 whitespace-nowrap">${val.toLocaleString()} (${(val / 100).toFixed(2)})${CB_COPY_SVG}</button></div>`
      : `<div class="text-right"><span class="font-mono text-xs sm:text-sm font-bold ${p.cgRaw <= 0 ? 'text-zinc-400' : 'text-ink dark:text-zinc-100'}">${p.cgRaw.toLocaleString()}</span><div class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">${p.cgPts.toFixed(2)} pts</div></div>`;
    return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/45 transition-colors">` +
      `<td class="py-1.5 pl-3.5 pr-1 w-9"><span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-zinc-500">${idx + 1}</span></td>` +
      `<td class="py-1.5 px-2"><button type="button" data-ptag="${escapeHtml(p.tag)}" data-pname="${escapeHtml(p.name)}" onclick="openProfileFromEl(this)" class="text-left w-full hover:opacity-80"><div class="flex items-center min-w-0"><span class="font-bold text-xs text-ink dark:text-zinc-100 truncate max-w-[140px] sm:max-w-none">${escapeHtml(p.name)}</span>${cbVerifiedBadge(p.tag)}</div><div class="mt-1 flex items-center gap-2"><div class="w-20 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${val >= 4000 ? 'bg-emerald-500' : 'bg-blue-500'}" style="width:${pct}%"></div></div><span class="text-[10px] font-mono text-zinc-400">Sheet ${p.cgRaw.toLocaleString()}</span></div></button></td>` +
      `<td class="py-1.5 pl-2 pr-3.5 text-right whitespace-nowrap">${right}</td></tr>`;
  }).join('') : `<tr><td colspan="3" class="py-12 text-center text-xs text-muted">No sheet members loaded.</td></tr>`;

  const bar = `<div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Clan Games Scores</span>${canCopy ? `<button type="button" onclick="localStorage.removeItem('${CG_DRAFTS_KEY}'); renderClanboard(); showToast('Cleared CG drafts');" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">Clear Drafts</button>` : ''}</div>`;
  const tbl = `<table class="w-full text-left border-collapse"><thead class="sticky top-0 z-10"><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-800/70 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"><th class="py-2 pl-3.5 pr-1 w-9">#</th><th class="py-2 px-2">Player</th><th class="py-2 pl-2 pr-3.5 text-right">${canCopy ? 'Calc / Copy' : 'Score / Pts'}</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table>`;
  return { title: 'CG Board', bar, tbl, stats, footer: `Showing ${list.length} of ${sheetRows.length} members` };
}

function buildWarInspectorHtml(d, all, list, isPrep, wt, lim) {
  const isOurSide = warSide !== 'opp';
  const vCls = m => `px-2 py-0.5 rounded-lg text-[10.5px] font-semibold ${warViewMode===m?'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs':'text-zinc-500 dark:text-zinc-400'}`;
  const sCls = s => `flex-1 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${warSide===s?'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs':'text-zinc-500 dark:text-zinc-400'}`;
  const sel = selectedWarPos ? all.find(x => x.pos === selectedWarPos) : null;

  if (sel) {
    const mt = sel.th || (d.memberList || []).find(x => x.tag === sel.tag)?.th || 0;
    const oppT = String(sel.oppTag || '').trim().toUpperCase();
    const oppNm = sel.oppName || (oppT ? window.cocPlayerDetailsCache?.[oppT]?.data?.name : '') || `Enemy #${sel.pos}`;
    const rv = window.warRushCache[String(sel.tag || '').toUpperCase()];
    const orv = oppT ? window.warRushCache[oppT] : undefined;
    const mP = mt > 0 && rv !== undefined ? (mt * 100 - rv * 1.2) : null;
    const oP = (sel.oppTh || 0) > 0 && orv !== undefined ? (sel.oppTh * 100 - orv * 1.2) : null;
    const diff = mP !== null && oP !== null ? Math.round(mP - oP) : null;
    const c = calcWarMemberPts(sel, all);
    const prevPos = sel.pos > 1 ? sel.pos - 1 : all.length;
    const nextPos = sel.pos < all.length ? sel.pos + 1 : 1;

    const pCard = (lbl, nm, tg, th, r, accent) => {
      const thImg = th > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${th}.webp" alt="" class="w-10 h-10 object-contain shrink-0" />` : '';
      return `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3 flex items-center justify-between gap-2">` +
        `<div class="flex items-center gap-2.5 min-w-0">${thImg}<div class="min-w-0">` +
        `<div class="text-[9.5px] font-bold uppercase tracking-wider ${accent}">${lbl}</div>` +
        `<div class="text-xs sm:text-sm font-extrabold text-ink dark:text-zinc-100 truncate">${escapeHtml(nm)}</div>` +
        `<div class="text-[10.5px] font-mono text-zinc-500">TH${th || '?'}${r !== undefined ? (r === 0 ? ' • Maxed' : ` • ${r}% rushed`) : ''}</div></div></div>` +
        `${tg ? `<button type="button" data-ptag="${escapeHtml(tg)}" data-pname="${escapeHtml(nm)}" onclick="openProfileFromEl(this)" aria-label="Open profile" class="px-2 py-1 text-2xl leading-none font-semibold text-zinc-400 dark:text-zinc-500 hover:text-ink dark:hover:text-zinc-100 shrink-0 active:scale-90">›</button>` : ''}</div>`;
    };

    return `<div class="p-4 sm:p-5 space-y-3.5">` +
      `<div class="flex items-center justify-between gap-2"><button type="button" onclick="selectWarBase(0)" class="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-white hover:underline">‹ All Bases</button>` +
      `<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">Base #${sel.pos}${diff !== null ? ` • ${diff >= 0 ? '+' : ''}${diff} pwr` : ''}</span></div>` +
      pCard(d.name || 'Your Clan', sel.name, sel.tag, mt, rv, 'text-emerald-600 dark:text-emerald-400') +
      pCard(d.warBoard?.oppName || 'Opponent', oppNm, oppT, sel.oppTh || 0, orv, 'text-rose-600 dark:text-rose-400') +
      (!isPrep ? `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3 text-xs space-y-1"><div class="font-bold text-ink dark:text-zinc-100">War Attacks (${c.hits.length}/${lim})</div>` +
        `<div class="flex flex-wrap gap-1.5">${c.hits.length ? c.hits.map(h => `<span class="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono text-[10.5px] font-bold">#${h.defPos} • ${h.stars}★ (${Math.round(h.dest || 0)}%)</span>`).join('') : '<span class="text-[11px] text-zinc-400">No attacks used yet</span>'}</div></div>` : '') +
      `<div class="flex items-center justify-between gap-2 pt-1">` +
      `<button type="button" onclick="selectWarBase(${prevPos})" class="flex-1 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">‹ Base #${prevPos}</button>` +
      `<button type="button" onclick="selectWarBase(${nextPos})" class="flex-1 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">Base #${nextPos} ›</button></div></div>`;
  }

  const dirRows = list.map(m => {
    const oppT = String(m.oppTag || '').trim().toUpperCase();
    const oppNm = m.oppName || (oppT ? window.cocPlayerDetailsCache?.[oppT]?.data?.name : '') || `Enemy #${m.pos}`;
    const showNm = isOurSide ? m.name : oppNm;
    const th = isOurSide ? (m.th || (d.memberList || []).find(x => x.tag === m.tag)?.th || 0) : (m.oppTh || 0);
    return `<button type="button" onclick="selectWarBase(${m.pos})" class="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors">` +
      `<span class="flex items-center gap-2 min-w-0"><span class="w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">${m.pos}</span><span class="text-xs font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(showNm)}</span></span>` +
      `<span class="text-[10.5px] font-mono text-zinc-400 shrink-0">TH${th || '?'} ›</span></button>`;
  }).join('');

  return `<div class="p-4 sm:p-5 space-y-3">` +
    `<div class="flex items-center justify-between gap-2"><div><div class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">War Atlas</div><h2 class="text-base font-extrabold text-ink dark:text-zinc-100">${escapeHtml(d.warBoard?.oppName ? 'vs ' + d.warBoard.oppName : 'War Board')}</h2></div>` +
    `<div class="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 shrink-0"><button type="button" onclick="setWarViewMode('map')" class="${vCls('map')}">Map</button><button type="button" onclick="setWarViewMode('table')" class="${vCls('table')}">Table</button></div></div>` +
    `<div class="inline-flex p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800 w-full"><button type="button" onclick="switchWarSide('our')" class="${sCls('our')}">${escapeHtml(d.name || 'Ally')}</button><button type="button" onclick="switchWarSide('opp')" class="${sCls('opp')}">${escapeHtml(d.warBoard?.oppName || 'Enemy')}</button></div>` +
    `<div class="relative"><input id="cbSearchInput" type="text" value="${escapeHtml(clanboardSearch)}" oninput="onClanboardSearch(this.value)" placeholder="Find base or player..." class="w-full pl-3.5 pr-8 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 text-xs text-ink dark:text-zinc-100 focus:outline-none" /><button id="cbSearchClearBtn" type="button" onclick="clearClanboardSearch()" class="${clanboardSearch ? '' : 'hidden '}absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-bold">✕</button></div>` +
    `<div class="grid grid-cols-3 gap-1.5 text-center"><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 py-1.5 px-2"><div class="text-[9.5px] text-zinc-400">Size</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${all.length}v${all.length}</div></div><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 py-1.5 px-2"><div class="text-[9.5px] text-zinc-400">Phase</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${isPrep ? "Prep" : "Battle"}</div></div><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 py-1.5 px-2"><div class="text-[9.5px] text-zinc-400">Hits</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${all.reduce((s,x)=>s+(x.attacks||[]).length,0)}/${all.length*lim}</div></div></div>` + 
  `<div class="rounded-2xl border border-line dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800/80 max-h-[260px] lg:max-h-[calc(100vh-25rem)] overflow-y-auto">${dirRows || '<div class="py-6 text-center text-xs text-muted">No matching bases</div>'}</div></div>`;
}

function renderClanboard(opts = {}) {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  if (typeof revealSiteFooter === 'function') revealSiteFooter();

  if (clanboardTab === 'war' && warViewMode === 'map') {
    const isM = typeof isSelectedClanMeteors === 'function' ? isSelectedClanMeteors() : true;
    const actT = typeof getActiveClanTag === 'function' ? getActiveClanTag() : '#88Q2PUGL';
    const d = (!isM && window.viewedClanCache?.[actT]) ? window.viewedClanCache[actT] : (window.clanInfoCache || {});
    const wb = d.warBoard || {}, all = [...(wb.members || [])].sort((a, b) => a.pos - b.pos);
    const isPrep = wb.state === 'preparation', wt = wb.warType || 'regular', lim = wb.attacksPerMember || (wt === 'cwl' ? 1 : 2);
    if (all.length) { if (isPrep) ensureWarRushData(all); ensureWarOppDetails(all); }
    const list = all.filter(m => !clanboardSearch || m.name.toLowerCase().includes(clanboardSearch) || m.tag.toLowerCase().includes(clanboardSearch));

    let mapBox = document.getElementById('warAtlasMapSlot'), inspBox = document.getElementById('warAtlasInspSlot');
    if (!mapBox || !inspBox) {
      el.innerHTML = `<div class="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-4 lg:items-start">` +
        `<div id="warAtlasMapSlot" class="lg:col-span-8 rounded-3xl border-2 border-[#7a2e22]/55 dark:border-zinc-700 shadow-apple overflow-hidden"></div>` +
        `<div id="warAtlasInspSlot" class="lg:col-span-4 rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden"></div></div>`;
      mapBox = document.getElementById('warAtlasMapSlot'); inspBox = document.getElementById('warAtlasInspSlot');
    }
    mapBox.innerHTML = renderWarBattlefield(d, all, list, isPrep, wt, lim);
    const focused = document.activeElement?.id === 'cbSearchInput';
    if (!focused) inspBox.innerHTML = buildWarInspectorHtml(d, all, list, isPrep, wt, lim);
    drawWarTerrainDots();
    initWarMapInteractions();
    return;
  }
  const isMeteors = typeof isSelectedClanMeteors === 'function' ? isSelectedClanMeteors() : true;
  const actTag = typeof getActiveClanTag === 'function' ? getActiveClanTag() : '#88Q2PUGL';
  const d = (!isMeteors && window.viewedClanCache?.[actTag]) ? window.viewedClanCache[actTag] : (window.clanInfoCache || {});
  if (!isMeteors && clanboardTab === 'cg') clanboardTab = 'war';
  const { month, rows: rawRows, map } = isMeteors ? getSheetMapForBoard() : { month: d.name || actTag, rows: [], map: new Map() };
  const rows = rawRows, canCopy = canCopyClanboard();
  const view = clanboardTab === 'war' ? renderWarBoard(d, canCopy) : (clanboardTab === 'raid' ? renderRaidBoard(d, month, rows, map, canCopy) : renderCgBoard(month, rows, canCopy));
  const mTabCls = id => `flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors ${clanboardTab === id ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500 dark:text-zinc-400'}`;

  let barEl = document.getElementById('cbSubBar'), bodyEl = document.getElementById('cbBodyWrap'), titleEl = document.getElementById('cbBoardTitle'), monthEl = document.getElementById('cbMonthPill'), statsEl = document.getElementById('cbStatsGrid'), footEl = document.getElementById('cbFooterText');
  if (!barEl || !bodyEl || !monthEl || !statsEl || !titleEl) {
    el.innerHTML = `<div class="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
      <div class="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
        <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3.5 sm:p-4 shadow-apple space-y-2.5">
          <div class="flex items-center justify-between gap-2"><h2 id="cbBoardTitle" class="text-lg font-extrabold tracking-tight text-ink dark:text-zinc-100">War Board</h2><span id="cbMonthPill" class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"></span></div>
          <div id="cbMobileTabs" class="lg:hidden inline-flex p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800 w-full"><button type="button" data-cb-tab="war" onclick="setClanboardTab('war')" class="${mTabCls('war')}">War</button><button type="button" data-cb-tab="raid" onclick="setClanboardTab('raid')" class="${mTabCls('raid')}">Raid</button>${isMeteors ? `<button type="button" data-cb-tab="cg" onclick="setClanboardTab('cg')" class="${mTabCls('cg')}">CG</button>` : ''}</div>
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
  monthEl.textContent = month || 'Sheet';
  barEl.innerHTML = view.bar;
  bodyEl.innerHTML = view.tbl;
  initWarMarkerDrag();
  if (clanboardTab === 'war' && warViewMode === 'map') { drawWarTerrainDots(); initWarMapInteractions(); }
  statsEl.innerHTML = (view.stats || []).map(([lbl, val, cls]) => `<div class="rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 px-3 py-2 shadow-apple"><div class="text-[10px] font-medium text-muted dark:text-zinc-400 truncate">${lbl}</div><div class="font-mono text-sm font-extrabold mt-0.5 tabular-nums ${cls}">${val}</div></div>`).join('') + (view.extraStatHtml || '');
  if (footEl) footEl.textContent = view.footer || '';
  if (opts.animateTab && bodyEl.animate) {
    try { bodyEl.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 180, easing: 'ease-out' }); } catch (e) {}
  }
}

window._cbRaidTimer = window._cbRaidTimer || setInterval(() => {
  if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && clanboardTab === 'raid') {
    const el = document.getElementById('cbRaidStatusPill');
    if (el && window._cbRaidStatusFn) el.innerHTML = window._cbRaidStatusFn();
  }
}, 30000);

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
  ['renderWarBattlefield', '_warTerrainBuild', 'renderClanboard', 'renderClanHomeHub', 'initClanboardView', 'loadClanHomeInfo'].forEach(wrap);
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
