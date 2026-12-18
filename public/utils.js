/* --- START OF FILE utils.js --- */

const SHEET_ID = '1wGDqr7uU9iHdJ6wxHOqm9Dud6UtLA1l4SPd8Bfpnvq0';
const SHEET_META_WEBAPP_URL = ''; // Optional: paste your Apps Script Web App URL here
const FIREBASE_RTDB_URL = 'https://activity-tracker-481ed-default-rtdb.asia-southeast1.firebasedatabase.app';
const SITE_URL = 'https://activity-tracker-481ed.web.app/';
const MONTH_REGEX = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/i;
const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december'
];
const MAX_VISIBLE_MONTHS = 3;
const PIN_STORAGE_KEY = 'meteors_pinned_player';
const COC_VERIFY_URL = 'https://steep-scene-8840.mastersfs95.workers.dev';
const VERIFIED_COC_KEY = 'meteors_coc_verified_v1';
function getVerifiedCocAccount() { try { return JSON.parse(localStorage.getItem(VERIFIED_COC_KEY) || 'null'); } catch (e) { return null; } }
function isCocAccountLocked() { return Boolean(getVerifiedCocAccount()?.tag); }
const THEME_STORAGE_KEY = 'meteors_theme';
const SPLIT_STORAGE_KEY = 'meteors_split_view';
const BOARD_MODE_STORAGE_KEY = 'meteors_board_mode';
const CHART_SCOPE_STORAGE_KEY = 'meteors_chart_scope';
const SNAPSHOT_STORAGE_KEY = 'meteors_diff_snapshots_v1';
const FILTER_PREFS_STORAGE_KEY = 'meteors_filter_prefs_v1';

let trackedMonths = [];
let overviewSummaries = [];
let currentTab = 'Overview';
let sheetCache = {};
let sharedSnapshotCache = {};
let currentRows = [];
let currentDiffs = {};
let currentRaidWeekendDeltas = {};
let currentLeader = null;
let currentRunnerUp = null;
let modalCurrentTag = '';
let modalCurrentPlayer = null;
let modalCurrentRank = 0;
let activityChartInstance = null;
let toastTimeout = null;
let activeThemeTransition = null;

function isDarkMode() {
  return document.documentElement.classList.contains('dark');
}

function getSystemPrefersDark() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function updateBrowserThemeColor(dark) {
  let meta = document.getElementById('themeColorMeta') || document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.id = 'themeColorMeta';
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', dark ? '#18181B' : '#FFFFFF');
}

function getChartMatchPalette(dark) {
  return dark
    ? ['#38BDF8', '#2DD4BF', '#A78BFA', '#FB923C', '#F472B6', '#818CF8', '#34D399', '#FACC15']
    : ['#2563EB', '#0D9488', '#7C3AED', '#EA580C', '#0284C7', '#DB2777', '#4F46E5', '#059669'];
}

function hexToRgba(hex, alpha) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getSearchMatchColorMap(players, searchQuery, dark) {
  const map = new Map();
  const q = String(searchQuery || '').trim().toLowerCase();
  if (!q || !players || players.length === 0) return map;

  const palette = getChartMatchPalette(dark);
  const matches = players
    .filter(p => p.totalPts > 0 && (
      p.name.toLowerCase().includes(q) ||
      p.tag.toLowerCase().includes(q)
    ))
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));

  matches.forEach((p, idx) => {
    map.set(`${p.tag}|${p.name}`, {
      color: palette[idx % palette.length],
      index: idx
    });
  });

  return map;
}

function updateSearchBadgeThemes(dark) {
  const badges = document.querySelectorAll('[data-match-index]');
  if (!badges.length) return;
  const palette = getChartMatchPalette(dark);
  badges.forEach(el => {
    const idx = parseInt(el.dataset.matchIndex || '0', 10) || 0;
    const color = palette[idx % palette.length];
    el.style.backgroundColor = hexToRgba(color, dark ? 0.20 : 0.14);
    el.style.color = color;
    el.style.boxShadow = `inset 0 0 0 1px ${hexToRgba(color, dark ? 0.45 : 0.30)}`;
  });
}

function applyThemeState(nextDark, options = {}) {
  document.documentElement.classList.toggle('dark', nextDark);
  updateBrowserThemeColor(nextDark);

  try {
    if (options.fromSystem) {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else if (options.persist !== false) {
      if (nextDark === getSystemPrefersDark()) {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
      }
    }
  } catch (e) {}

  if (typeof updateActiveTabStyles === 'function') {
    updateActiveTabStyles();
  }
  if (typeof syncDrawerControls === 'function') syncDrawerControls();

  if (currentTab !== 'Overview' && currentRows.length > 0) {
    if (typeof updateChartTheme === 'function' && activityChartInstance) {
      updateChartTheme();
    }
    updateSearchBadgeThemes(nextDark);
  }
}

async function runCircularThemeTransition(nextDark, originEl = null, options = {}) {
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (
    typeof document.startViewTransition !== 'function' ||
    prefersReduced ||
    document.visibilityState === 'hidden'
  ) {
    applyThemeState(nextDark, options);
    return;
  }

  if (activeThemeTransition) {
    try {
      activeThemeTransition.skipTransition();
    } catch (e) {}
    activeThemeTransition = null;
  }

  const rect = originEl ? originEl.getBoundingClientRect() : null;
  const hasR = rect && rect.width > 0 && rect.height > 0;
  const x = hasR ? rect.left + rect.width / 2 : window.innerWidth - 36;
  const y = hasR ? rect.top + rect.height / 2 : 32;
  const vw = Math.max(window.innerWidth, document.documentElement.clientWidth);
  const vh = Math.max(window.innerHeight, document.documentElement.clientHeight);
  const endRadius = Math.ceil(Math.hypot(
    Math.max(x, vw - x),
    Math.max(y, vh - y)
  ) * 1.2) + 80;

  document.documentElement.classList.add('theme-transitioning');

  const transition = document.startViewTransition(() => {
    applyThemeState(nextDark, options);
  });
  activeThemeTransition = transition;

  try {
    await transition.ready;
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${endRadius}px at ${x}px ${y}px)`
        ]
      },
      {
        duration: 450,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'both',
        pseudoElement: '::view-transition-new(root)'
      }
    );
  } catch (e) {
    // Fallback if transition was skipped or interrupted
  } finally {
    transition.finished.finally(() => {
      document.documentElement.classList.remove('theme-transitioning');
      if (activeThemeTransition === transition) {
        activeThemeTransition = null;
      }
    });
  }
}

function toggleTheme(originEl) {
  const nextDark = !isDarkMode();
  const btn = originEl || document.getElementById('themeToggleBtn');
  runCircularThemeTransition(nextDark, btn, { persist: true });
}

if (window.matchMedia) {
  const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemThemeChange = (e) => {
    if (isDarkMode() !== e.matches) {
      runCircularThemeTransition(e.matches, null, { fromSystem: true });
    } else {
      try {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } catch (err) {}
    }
  };
  if (typeof colorSchemeQuery.addEventListener === 'function') {
    colorSchemeQuery.addEventListener('change', onSystemThemeChange);
  } else if (typeof colorSchemeQuery.addListener === 'function') {
    colorSchemeQuery.addListener(onSystemThemeChange);
  }
}

function getFilterPrefs() {
  const defaults = { hideAlts: false, activityFilter: 'all', sortBy: 'total' };
  try {
    const raw = JSON.parse(localStorage.getItem(FILTER_PREFS_STORAGE_KEY) || '{}') || {};
    const validActivity = ['all', 'active', 'inactive'].includes(raw.activityFilter) ? raw.activityFilter : 'all';
    const validSort = ['total', 'war', 'cg', 'raid', 'name'].includes(raw.sortBy) ? raw.sortBy : 'total';
    return {
      hideAlts: Boolean(raw.hideAlts),
      activityFilter: validActivity,
      sortBy: validSort
    };
  } catch (e) {
    return defaults;
  }
}

function saveFilterPrefs(prefs) {
  try {
    localStorage.setItem(FILTER_PREFS_STORAGE_KEY, JSON.stringify({
      hideAlts: Boolean(prefs.hideAlts),
      activityFilter: prefs.activityFilter || 'all',
      sortBy: prefs.sortBy || 'total'
    }));
  } catch (e) {}
}

function getClashPlayerProfileUrl(tag) {
  const clean = String(tag || '').replace(/^#/, '').trim().toUpperCase();
  if (!clean || clean === '—' || !/^[0-9A-Z]{4,}$/.test(clean)) return '';
  return `https://link.clashofclans.com/en?action=OpenPlayerProfile&tag=${encodeURIComponent(clean)}`;
}

function compareByWar(a, b) {
  return (b.warStars - a.warStars) ||
    (b.warPts - a.warPts) ||
    (b.totalPts - a.totalPts) ||
    a.name.localeCompare(b.name);
}

function compareByRaid(a, b) {
  return (b.raidRaw - a.raidRaw) ||
    (b.raidPts - a.raidPts) ||
    (b.totalPts - a.totalPts) ||
    a.name.localeCompare(b.name);
}

function getChartScope() {
  try {
    const saved = localStorage.getItem(CHART_SCOPE_STORAGE_KEY);
    return saved === 'top10' ? 'top10' : 'all';
  } catch (e) {
    return 'all';
  }
}

function updateChartScopeButtons() {
  const scope = getChartScope();
  const top10Btn = document.getElementById('chartScopeTop10Btn');
  const allBtn = document.getElementById('chartScopeAllBtn');
  if (!top10Btn || !allBtn) return;

  const activeCls = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs transition-colors duration-150 active:scale-95';
  const idleCls = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200 transition-colors duration-150 active:scale-95';

  top10Btn.className = scope === 'top10' ? activeCls : idleCls;
  allBtn.className = scope === 'all' ? activeCls : idleCls;
}

function setChartScope(scope) {
  const nextScope = scope === 'top10' ? 'top10' : 'all';
  try {
    localStorage.setItem(CHART_SCOPE_STORAGE_KEY, nextScope);
  } catch (e) {}
  updateChartScopeButtons();

  if (currentTab !== 'Overview' && typeof renderActivityChart === 'function') {
    const searchInput = document.getElementById('searchInput');
    const hideAltsToggle = document.getElementById('hideAltsToggle');
    const searchQuery = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const hideAlts = hideAltsToggle ? hideAltsToggle.checked : false;
    const chartSource = hideAlts ? currentRows.filter(p => !p.isAlt) : currentRows;
    renderActivityChart(chartSource, searchQuery, { animate: false, animateScope: true });
  }
}

function getLocalDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getClanDateKey() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch (e) {
    return getLocalDateKey();
  }
}

function getClanNowParts() {
  const dateKey = getClanDateKey();
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = parseInt(yStr, 10);
  const monthIndex = parseInt(mStr, 10) - 1;
  const day = parseInt(dStr, 10);
  const weekday = new Date(Date.UTC(year, monthIndex, day)).getUTCDay();
  return { year, monthIndex, day, weekday, dateKey };
}

function getCurrentRaidWeekendId() {
  const { year, monthIndex, day, weekday } = getClanNowParts();
  // Friday (5) -> 0, Sat (6) -> 1, Sun (0) -> 2, Mon (1) -> 3, Tue -> 4, Wed -> 5, Thu -> 6
  const daysSinceFriday = (weekday + 2) % 7;
  const fridayUtc = new Date(Date.UTC(year, monthIndex, day - daysSinceFriday));
  const y = fridayUtc.getUTCFullYear();
  const m = String(fridayUtc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(fridayUtc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonthScheduleInfo(monthStr, players = currentRows) {
  const parts = String(monthStr || '').trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const monthIndex = MONTH_NAMES.indexOf(parts[0].toLowerCase());
  const year = parseInt(parts[1], 10);
  if (monthIndex === -1 || isNaN(year)) return null;

  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const fridays = [];
  for (let d = 1; d <= daysInMonth; d++) {
    if (new Date(Date.UTC(year, monthIndex, d)).getUTCDay() === 5) {
      fridays.push(d);
    }
  }

  const totalRaidWeekends = fridays.length;
  // Regular wars run after CWL (Days 1-8); each war takes ~2 days (prep + battle) from Day 9 onward
  const totalRegularWars = Math.max(1, Math.floor((daysInMonth - 10) / 2));

  const now = getClanNowParts();
  const targetVal = year * 12 + monthIndex;
  const nowVal = now.year * 12 + now.monthIndex;

  if (targetVal < nowVal) {
    return {
      status: 'past',
      monthStr,
      daysInMonth,
      fridays,
      totalRaidWeekends,
      elapsedRaidWeekends: totalRaidWeekends,
      remainingRaidWeekends: 0,
      isRaidWeekendLive: false,
      totalRegularWars,
      elapsedRegularWars: totalRegularWars,
      remainingRegularWars: 0,
      inCwlWindow: false
    };
  }

  if (targetVal > nowVal) {
    return {
      status: 'future',
      monthStr,
      daysInMonth,
      fridays,
      totalRaidWeekends,
      elapsedRaidWeekends: 0,
      remainingRaidWeekends: totalRaidWeekends,
      isRaidWeekendLive: false,
      totalRegularWars,
      elapsedRegularWars: 0,
      remainingRegularWars: totalRegularWars,
      inCwlWindow: false
    };
  }

  const startedFridays = fridays.filter(f => f <= now.day).length;
  const isRaidWeekendLive = fridays.some(f => now.day >= f && now.day - f <= 3);
  const remainingRaidWeekends = Math.max(0, totalRaidWeekends - startedFridays);

  // Use both 2-day post-CWL schedule and max clan war stars (6 stars max per regular war)
  const maxClanStars = Array.isArray(players)
    ? players.reduce((max, p) => Math.max(max, p.warStars || 0), 0)
    : 0;
  const minWarsFromStars = maxClanStars > 0 ? Math.ceil(maxClanStars / 6) : 0;
  const elapsedByCalendar = now.day <= 8 ? 0 : Math.floor((now.day - 9) / 2);
  const elapsedRegularWars = Math.min(
    totalRegularWars,
    Math.max(elapsedByCalendar, minWarsFromStars)
  );
  const remainingRegularWars = Math.max(0, totalRegularWars - elapsedRegularWars);
  const inCwlWindow = now.day <= 8 && minWarsFromStars === 0;

  return {
    status: 'current',
    monthStr,
    daysInMonth,
    fridays,
    totalRaidWeekends,
    elapsedRaidWeekends: startedFridays,
    remainingRaidWeekends,
    isRaidWeekendLive,
    totalRegularWars,
    elapsedRegularWars,
    remainingRegularWars,
    inCwlWindow
  };
}

function toFirebaseKey(tag, name) {
  return encodeURIComponent(`${tag}|${name}`)
    .replace(/\./g, '%2E')
    .replace(/#/g, '%23')
    .replace(/\$/g, '%24')
    .replace(/\[/g, '%5B')
    .replace(/\]/g, '%5D')
    .replace(/\//g, '%2F');
}

function buildPlayerSnapshotMap(players, useFirebaseKeys = false) {
  const eligibleSorted = [...players]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));

  const rankMap = new Map();
  eligibleSorted.forEach((p, idx) => rankMap.set(`${p.tag}|${p.name}`, idx + 1));

  const snapMap = {};
  players.forEach(p => {
    const rawKey = `${p.tag}|${p.name}`;
    const mapKey = useFirebaseKeys ? toFirebaseKey(p.tag, p.name) : rawKey;
    snapMap[mapKey] = {
      pts: Number(p.totalPts.toFixed(2)),
      rank: p.isAlt ? null : (rankMap.get(rawKey) || null),
      raidRaw: Math.round(p.raidRaw || 0),
      warStars: Number((p.warStars || 0).toFixed(2))
    };
  });
  return snapMap;
}

function computeDeltasFromBaseline(players, baseline, useFirebaseKeys = false) {
  if (!players || !baseline) return {};
  const currMap = buildPlayerSnapshotMap(players, false);
  const baselineHadPoints = Object.values(baseline).some(v => v && v.pts > 0);
  const deltas = {};

  players.forEach(p => {
    const rawKey = `${p.tag}|${p.name}`;
    const lookupKey = useFirebaseKeys ? toFirebaseKey(p.tag, p.name) : rawKey;
    const curr = currMap[rawKey];
    const prev = baseline[lookupKey];
    if (!curr || !prev) return;

    const ptsDelta = Number((curr.pts - prev.pts).toFixed(2));
    let rankDelta = 0;
    if (
      baselineHadPoints &&
      prev.rank &&
      curr.rank &&
      (prev.pts > 0 || curr.pts > 0)
    ) {
      rankDelta = prev.rank - curr.rank;
    }

    if (Math.abs(ptsDelta) >= 0.01 || rankDelta !== 0) {
      deltas[rawKey] = { ptsDelta, rankDelta };
    }
  });

  return deltas;
}

function computeRaidWeekendDeltas(players, weekendBaseline, useFirebaseKeys = false) {
  if (!players || !weekendBaseline) return {};
  const deltas = {};
  players.forEach(p => {
    const rawKey = `${p.tag}|${p.name}`;
    const lookupKey = useFirebaseKeys ? toFirebaseKey(p.tag, p.name) : rawKey;
    const prev = weekendBaseline[lookupKey];
    if (!prev || typeof prev.raidRaw !== 'number') return;
    const gain = Math.round((p.raidRaw || 0) - prev.raidRaw);
    if (gain > 0) {
      deltas[rawKey] = gain;
    }
  });
  return deltas;
}

function computeDailyDeltas(monthName, players) {
  if (!monthName || monthName === 'Overview' || !players || players.length === 0) {
    return { dailyDiffs: {}, raidWeekendDeltas: {} };
  }

  const currMap = buildPlayerSnapshotMap(players, false);
  const today = getClanDateKey();
  const weekendId = getCurrentRaidWeekendId();
  let store = {};
  try {
    store = JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY) || '{}') || {};
  } catch (e) {
    store = {};
  }

  const entry = store[monthName];
  if (!entry || !entry.baseline) {
    store[monthName] = {
      date: today,
      baseline: currMap,
      latest: currMap,
      weekendId,
      weekendBaseline: currMap
    };
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
    return { dailyDiffs: {}, raidWeekendDeltas: {} };
  }

  if (entry.date !== today) {
    entry.baseline = entry.latest || currMap;
    entry.date = today;
  }

  if (!entry.weekendBaseline || entry.weekendId !== weekendId) {
    const prevLatestHasRaid = entry.latest && Object.values(entry.latest).some(v => v && typeof v.raidRaw === 'number');
    entry.weekendBaseline = (entry.weekendId && entry.weekendId < weekendId && prevLatestHasRaid)
      ? entry.latest
      : currMap;
    entry.weekendId = weekendId;
  }

  entry.latest = currMap;
  store[monthName] = entry;

  try {
    localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(store));
  } catch (e) {}

  return {
    dailyDiffs: computeDeltasFromBaseline(players, entry.baseline || {}, false),
    raidWeekendDeltas: computeRaidWeekendDeltas(players, entry.weekendBaseline || {}, false)
  };
}

async function syncSharedDailyDeltas(monthName, players, forceRefresh = false) {
  if (!monthName || monthName === 'Overview' || !players || players.length === 0) {
    return { dailyDiffs: {}, raidWeekendDeltas: {} };
  }

  const baseUrl = String(FIREBASE_RTDB_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return computeDailyDeltas(monthName, players);
  }

  const monthNode = monthName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const url = `${baseUrl}/snapshots/${encodeURIComponent(monthNode)}.json`;
  const today = getClanDateKey();
  const weekendId = getCurrentRaidWeekendId();
  const currMap = buildPlayerSnapshotMap(players, true);

  try {
    let remote = (
      !forceRefresh &&
      sharedSnapshotCache[monthNode]?.date === today &&
      sharedSnapshotCache[monthNode]?.weekendId === weekendId &&
      sharedSnapshotCache[monthNode]?.weekendBaseline
    )
      ? sharedSnapshotCache[monthNode]
      : null;

    if (!remote) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`RTDB HTTP ${res.status}`);
      remote = await res.json();
    }

    if (!remote || !remote.baseline || !remote.date) {
      const payload = {
        date: today,
        baseline: currMap,
        latest: currMap,
        weekendId,
        weekendBaseline: currMap
      };
      sharedSnapshotCache[monthNode] = payload;
      fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => {});
      return { dailyDiffs: {}, raidWeekendDeltas: {} };
    }

    let nextWeekendId = remote.weekendId || '';
    let nextWeekendBaseline = remote.weekendBaseline || null;
    const prevLatestHasRaid = remote.latest && Object.values(remote.latest).some(v => v && typeof v.raidRaw === 'number');

    if (!nextWeekendBaseline || nextWeekendId !== weekendId) {
      nextWeekendBaseline = (nextWeekendId && nextWeekendId < weekendId && prevLatestHasRaid)
        ? remote.latest
        : currMap;
      nextWeekendId = weekendId;
    }

    if (remote.date < today) {
      const nextBaseline = remote.latest || currMap;
      const payload = {
        date: today,
        baseline: nextBaseline,
        latest: currMap,
        weekendId: nextWeekendId,
        weekendBaseline: nextWeekendBaseline
      };
      sharedSnapshotCache[monthNode] = payload;
      fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => {});
      return {
        dailyDiffs: computeDeltasFromBaseline(players, nextBaseline, true),
        raidWeekendDeltas: computeRaidWeekendDeltas(players, nextWeekendBaseline, true)
      };
    }

    const patchBody = {};
    if (JSON.stringify(remote.latest || {}) !== JSON.stringify(currMap)) {
      remote.latest = currMap;
      patchBody.latest = currMap;
    }
    if (remote.weekendId !== nextWeekendId || !remote.weekendBaseline) {
      remote.weekendId = nextWeekendId;
      remote.weekendBaseline = nextWeekendBaseline;
      patchBody.weekendId = nextWeekendId;
      patchBody.weekendBaseline = nextWeekendBaseline;
    }

    if (Object.keys(patchBody).length > 0) {
      fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchBody)
      }).catch(() => {});
    }

    sharedSnapshotCache[monthNode] = remote;
    return {
      dailyDiffs: computeDeltasFromBaseline(players, remote.baseline, true),
      raidWeekendDeltas: computeRaidWeekendDeltas(players, remote.weekendBaseline || {}, true)
    };
  } catch (err) {
    console.warn('Shared snapshot fallback to localStorage:', err);
    return computeDailyDeltas(monthName, players);
  }
}

function getUrlParamsState() {
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      month: (params.get('month') || '').trim(),
      player: (params.get('player') || '').trim()
    };
  } catch (e) {
    return { month: '', player: '' };
  }
}

function toMonthSlug(tab) {
  return String(tab || 'Overview').trim().toLowerCase().replace(/\s+/g, '-');
}
function cbTabToSlug(t) { return t === 'raid' ? 'raidboard' : (t === 'cg' ? 'cgboard' : 'warboard'); }
function slugToCbTab(s) {
  const x = String(s || '').toLowerCase();
  if (x === 'raidboard' || x === 'raid') return 'raid';
  if (x === 'cgboard' || x === 'cg') return 'cg';
  if (x === 'warboard' || x === 'war') return 'war';
  return '';
}
function getRouteState() {
  const u = getUrlParamsState();
  const params = new URLSearchParams(window.location.search);
  const clan = (params.get('clan') || '').trim();
  const homeTab = (params.get('htab') || '').trim().toLowerCase();
  const profile = (params.get('profile') || '').trim().toUpperCase();
  const parts = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  let view = 'home', monthSlug = '', cbTab = '';
  if (parts[0] === 'clanboard') {
    view = 'clanboard';
    cbTab = slugToCbTab(parts[1] || params.get('tab') || '');
  } else if (parts[0] === 'giveaway-tracker') {
    view = 'tracker';
    monthSlug = (parts[1] || '').toLowerCase();
  } else if (u.month || u.player) {
    view = 'tracker';
    monthSlug = u.month.toLowerCase().replace(/\s+/g, '-');
  }
  return { view, monthSlug, player: u.player, cbTab, clan, homeTab, profile };
}
function updateUrlMonth(monthName, opts = {}) {
  try {
    const view = opts.view || (typeof currentMainView !== 'undefined' ? currentMainView : 'tracker');
    let path = '/';
    if (view === 'home') {
      const sp = new URLSearchParams();
      const ct = opts.clanTag !== undefined ? opts.clanTag : (typeof window.viewedClanTag === 'string' ? window.viewedClanTag : '');
      const ht = opts.homeTab !== undefined ? opts.homeTab : (typeof homeSubTab === 'string' ? homeSubTab : 'home');
      const pt = opts.profileTag !== undefined ? opts.profileTag : (typeof window.viewedProfileTag === 'string' ? window.viewedProfileTag : '');
      if (ct && ct.toUpperCase() !== '#88Q2PUGL') sp.set('clan', ct.toUpperCase());
      if (ht && ht !== 'home') sp.set('htab', ht);
      if (ht === 'profile' && pt) sp.set('profile', pt.toUpperCase());
      const qs = sp.toString();
      path = qs ? `/?${qs}` : '/';
    } else if (view === 'clanboard') {
      const t = opts.cbTab || (typeof clanboardTab !== 'undefined' ? clanboardTab : 'war');
      path = `/clanboard/${cbTabToSlug(t)}`;
    } else {
      path = `/giveaway-tracker/${toMonthSlug(monthName || 'Overview')}`;
    }
    if (window.location.pathname + window.location.search === path) return;
    if (opts.replace) window.history.replaceState({ view, tab: monthName }, '', path);
    else window.history.pushState({ view, tab: monthName }, '', path);
  } catch (e) {}
}
function buildPlayerShareUrl(monthName, player) {
  const base = SITE_URL.replace(/\/+$/, '');
  const url = new URL(`${base}/giveaway-tracker/${toMonthSlug(monthName)}`);
  if (player) {
    const identifier = player.tag && player.tag !== '#—' ? player.tag : player.name;
    if (identifier) url.searchParams.set('player', identifier);
  }
  return url.toString();
}
function isSplitViewEnabled() {
  try {
    const saved = localStorage.getItem(SPLIT_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  } catch (e) {
    return true;
  }
}

function getBoardMode() {
  try {
    const saved = localStorage.getItem(BOARD_MODE_STORAGE_KEY);
    return saved === 'grid' ? 'grid' : 'rows';
  } catch (e) {
    return 'rows';
  }
}

function isBoardGridActive() {
  return (
    currentTab !== 'Overview' &&
    isSplitViewEnabled() &&
    getBoardMode() === 'grid' &&
    window.innerWidth >= 1024
  );
}

function updateBoardModeButton(showBtn) {
  const btn = document.getElementById('boardModeBtn');
  const rowsIcon = document.getElementById('boardModeRowsIcon');
  const gridIcon = document.getElementById('boardModeGridIcon');
  if (!btn) return;

  if (!showBtn) {
    btn.className = 'hidden';
    return;
  }

  const isGrid = getBoardMode() === 'grid';
  btn.className = isGrid
    ? 'hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-blue-50 dark:bg-zinc-800 text-blue-600 dark:text-zinc-100 border border-blue-200 dark:border-zinc-700 active:scale-[0.96] transition-transform duration-150 shadow-xs shrink-0'
    : 'hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-line dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.96] transition-transform duration-150 shadow-xs shrink-0';

  const label = isGrid ? 'Switch to Table Rows View (G)' : 'Switch to 3-Column Grid View (G)';
  btn.title = label;
  btn.setAttribute('aria-label', label);

  if (rowsIcon && gridIcon) {
    rowsIcon.classList.toggle('hidden', isGrid);
    gridIcon.classList.toggle('hidden', !isGrid);
  }
}

function toggleBoardMode() {
  if (!isSplitViewEnabled() || currentTab === 'Overview') return;
  const nextMode = getBoardMode() === 'grid' ? 'rows' : 'grid';
  try {
    localStorage.setItem(BOARD_MODE_STORAGE_KEY, nextMode);
  } catch (e) {}

  updateBoardModeButton(true);
  if (typeof renderLeaderboard === 'function') {
    renderLeaderboard({ animateRows: false, animateChart: false });
  }
}

function applySplitView(enabled) {
  const isOverview = currentTab === 'Overview';
  const activeSplit = enabled && !isOverview;

  const headerInner = document.getElementById('headerInner');
  const mainContainer = document.getElementById('mainContainer');
  const footerInner = document.getElementById('footerInner');
  const splitContainer = document.getElementById('splitLayoutContainer');
  const splitLeft = document.getElementById('splitLeftCol');
  const splitRight = document.getElementById('splitRightCol');
  const tableScroll = document.getElementById('leaderboardTableScroll');
  const leaderboardTable = document.getElementById('leaderboardTable');
  const leaderboardToolbar = document.getElementById('leaderboardToolbar');
  const searchWrap = document.getElementById('searchWrap');
  const toolbarControls = document.getElementById('toolbarControls');
  const kpiGrid = document.getElementById('kpiGrid');
  const spotlightInner = document.getElementById('leaderSpotlightInner');
  const pinnedInner = document.getElementById('pinnedCardInner');
  const pinnedUnpinMobile = document.getElementById('pinnedUnpinMobile');
  const pinnedUnpinDesktop = document.getElementById('pinnedUnpinDesktop');
  const pinnedActionsWrap = document.getElementById('pinnedActionsWrap');
  const splitBtn = document.getElementById('splitViewBtn');

  const maxWClass = 'max-w-6xl';

  if (headerInner) {
    headerInner.className = `${maxWClass} mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2.5 sm:gap-3 transition-[max-width] duration-300 ease-out`;
  }
  if (mainContainer) {
    mainContainer.className = `flex-1 ${maxWClass} w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-24 md:pb-8 sm:pt-4 transition-[max-width] duration-300 ease-out`;
  }
  if (footerInner) {
    footerInner.className = `${maxWClass} mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted dark:text-zinc-400 transition-[max-width] duration-300 ease-out`;
  }

  if (splitContainer) {
    splitContainer.className = activeSplit
      ? 'space-y-5 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start'
      : 'space-y-5 sm:space-y-6';
  }
  if (splitLeft) {
    splitLeft.className = activeSplit
      ? 'space-y-5 lg:col-span-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1'
      : 'space-y-5 sm:space-y-6';
  }
  if (splitRight) {
    splitRight.className = activeSplit
      ? 'space-y-5 lg:col-span-7'
      : 'space-y-5 sm:space-y-6';
  }
  if (leaderboardToolbar) {
    leaderboardToolbar.className = activeSplit
      ? 'rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3.5 sm:p-4 shadow-apple flex flex-col gap-3'
      : 'rounded-2xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3.5 sm:p-4 shadow-apple flex flex-col lg:flex-row lg:items-center justify-between gap-3';
  }
  if (searchWrap) {
    searchWrap.className = activeSplit
      ? 'relative w-full'
      : 'relative flex-1 min-w-[220px]';
  }
  if (toolbarControls) {
    toolbarControls.className = activeSplit
      ? 'flex flex-wrap items-center justify-between gap-2 sm:gap-2.5'
      : 'flex flex-wrap items-center justify-between lg:justify-end gap-2 sm:gap-2.5 shrink-0';
  }
  if (tableScroll) {
    tableScroll.className = activeSplit
      ? 'overflow-x-auto lg:max-h-[calc(100vh-16.5rem)] lg:overflow-y-auto'
      : 'overflow-x-auto';
  }
  if (leaderboardTable) {
    leaderboardTable.className = activeSplit
      ? 'w-full text-left border-collapse split-compact-table'
      : 'w-full text-left border-collapse';
  }
  if (kpiGrid) {
    kpiGrid.className = activeSplit
      ? 'grid grid-cols-2 gap-3 sm:gap-4'
      : 'grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4';
  }
  if (spotlightInner) {
    spotlightInner.className = activeSplit
      ? 'flex flex-col gap-4'
      : 'flex flex-col lg:flex-row lg:items-center justify-between gap-4';
  }

  if (pinnedInner) {
    pinnedInner.className = activeSplit
      ? 'flex flex-col gap-3'
      : 'flex flex-col sm:flex-row sm:items-center justify-between gap-3';
  }
  if (pinnedUnpinMobile) {
    pinnedUnpinMobile.className = activeSplit
      ? 'sm:hidden lg:inline-flex w-7 h-7 rounded-lg bg-white/80 dark:bg-zinc-800 hover:bg-white dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-white text-xs font-bold inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform duration-150'
      : 'sm:hidden w-7 h-7 rounded-lg bg-white/80 dark:bg-zinc-800 hover:bg-white dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-white text-xs font-bold inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform duration-150';
  }
  if (pinnedUnpinDesktop) {
    pinnedUnpinDesktop.className = activeSplit
      ? 'hidden sm:inline-flex lg:hidden w-8 h-8 rounded-xl bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-white text-xs font-bold items-center justify-center shrink-0 active:scale-90 transition-transform duration-150'
      : 'hidden sm:inline-flex w-8 h-8 rounded-xl bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-white text-xs font-bold items-center justify-center shrink-0 active:scale-90 transition-transform duration-150';
  }
  if (pinnedActionsWrap) {
    pinnedActionsWrap.className = activeSplit
      ? 'flex items-center justify-between gap-2 pt-2.5 border-t border-blue-200/60 dark:border-zinc-800 shrink-0'
      : 'flex items-center justify-between sm:justify-end gap-2 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-blue-200/60 dark:border-zinc-800 shrink-0';
  }

  if (splitBtn) {
    if (isOverview) {
      splitBtn.className = 'hidden';
    } else {
      splitBtn.className = enabled
        ? 'hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-blue-50 dark:bg-zinc-800 text-blue-600 dark:text-zinc-100 border border-blue-200 dark:border-zinc-700 active:scale-[0.96] transition-transform duration-150 shadow-xs shrink-0'
        : 'hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-line dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.96] transition-transform duration-150 shadow-xs shrink-0';
    }
  }

  updateBoardModeButton(activeSplit);
  if (typeof syncDrawerControls === 'function') syncDrawerControls();

  setTimeout(() => {
    if (activityChartInstance) {
      activityChartInstance.resize();
    }
  }, 60);
}

function toggleSplitView() {
  const next = !isSplitViewEnabled();
  try {
    localStorage.setItem(SPLIT_STORAGE_KEY, String(next));
  } catch (e) {}
  applySplitView(next);
  if (currentTab !== 'Overview' && typeof renderLeaderboard === 'function') {
    renderLeaderboard({ animateRows: false, animateChart: false });
  }
}

function toNum(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function animateNumber(el, target, decimals = 0, duration = 420, formatter = null) {
  const fmt = typeof formatter === 'function' ? formatter : (v => decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString());
  if (!el) return;
  if (el._animFrame) {
    cancelAnimationFrame(el._animFrame);
  }
  const startVal = parseFloat(el.dataset.animVal || '0') || 0;
  const startTime = performance.now();

  if (Math.abs(target - startVal) < 0.001) {
    el.textContent = fmt(target);
    el.dataset.animVal = String(target);
    return;
  }

  const tick = (now) => {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = startVal + (target - startVal) * eased;

    el.textContent = fmt(current);

    if (progress < 1) {
      el._animFrame = requestAnimationFrame(tick);
    } else {
      el.textContent = fmt(target);
      el.dataset.animVal = String(target);
      el._animFrame = null;
    }
  };

  el._animFrame = requestAnimationFrame(tick);
}

function formatShortMonth(monthStr) {
  const parts = monthStr.trim().split(/\s+/);
  if (parts.length !== 2) return monthStr;
  return `${parts[0].slice(0, 3)} '${parts[1].slice(-2)}`;
}

function parseMonthValue(monthStr) {
  const parts = monthStr.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const mIdx = MONTH_NAMES.indexOf(parts[0].toLowerCase());
  const yr = parseInt(parts[1], 10);
  if (mIdx === -1 || isNaN(yr)) return null;
  return yr * 12 + mIdx;
}

function isMonthEnded(monthStr) {
  const val = parseMonthValue(monthStr);
  if (val === null) return false;
  const now = new Date();
  const nowVal = now.getFullYear() * 12 + now.getMonth();
  return val < nowVal;
}

function getMonthRemainingShort(monthStr) {
  const parts = String(monthStr || '').trim().split(/\s+/);
  if (parts.length !== 2) return '';
  const mIdx = MONTH_NAMES.indexOf(parts[0].toLowerCase());
  const yr = parseInt(parts[1], 10);
  if (mIdx === -1 || isNaN(yr)) return '';

  const now = new Date();
  const targetVal = yr * 12 + mIdx;
  const nowVal = now.getFullYear() * 12 + now.getMonth();

  if (targetVal < nowVal) return 'Season Ended';
  if (targetVal > nowVal) return 'Upcoming';

  const endOfMonth = new Date(yr, mIdx + 1, 1, 0, 0, 0);
  const diffMs = Math.max(0, endOfMonth.getTime() - now.getTime());
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  if (mins > 0) return `${mins}m left`;
  return 'Final moments';
}

function updateCountdownPill(monthStr) {
  const pill = document.getElementById('spotlightCountdownPill');
  if (!pill) return;

  const parts = String(monthStr || '').trim().split(/\s+/);
  if (parts.length !== 2) {
    pill.classList.add('hidden');
    return;
  }

  const mIdx = MONTH_NAMES.indexOf(parts[0].toLowerCase());
  const yr = parseInt(parts[1], 10);
  if (mIdx === -1 || isNaN(yr)) {
    pill.classList.add('hidden');
    return;
  }

  const now = new Date();
  const targetVal = yr * 12 + mIdx;
  const nowVal = now.getFullYear() * 12 + now.getMonth();

  pill.classList.remove('hidden');
  if (targetVal === nowVal) {
    const endOfMonth = new Date(yr, mIdx + 1, 1, 0, 0, 0);
    const diffMs = Math.max(0, endOfMonth.getTime() - now.getTime());
    const totalMins = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMins / (60 * 24));
    const hours = Math.floor((totalMins % (60 * 24)) / 60);
    const mins = totalMins % 60;

    if (days > 0) {
      pill.textContent = `${days}d ${hours}h ${mins}m left`;
    } else if (hours > 0) {
      pill.textContent = `${hours}h ${mins}m left`;
    } else if (mins > 0) {
      pill.textContent = `${mins}m left`;
    } else {
      pill.textContent = 'Final moments!';
    }

    pill.className = days <= 2
      ? 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300'
      : 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200';
  } else if (targetVal < nowVal) {
    pill.textContent = 'Ended';
    pill.className = 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400';
  } else {
    pill.textContent = 'Upcoming';
    pill.className = 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300';
  }
}

function getMonthWindow(summaries) {
  if (!summaries || summaries.length === 0) {
    return { visible: [], archived: [] };
  }

  const now = new Date();
  const nowVal = now.getFullYear() * 12 + now.getMonth();

  let eligible = summaries.filter(s => {
    const val = parseMonthValue(s.month);
    return s.points > 0 || (val !== null && val <= nowVal);
  });

  if (eligible.length === 0) {
    eligible = summaries.slice(0, 1);
  }

  let activeIdx = eligible.findIndex(s => {
    const val = parseMonthValue(s.month);
    return val !== null && val >= nowVal;
  });

  let startIdx = 0;
  if (activeIdx === -1) {
    startIdx = Math.max(0, eligible.length - MAX_VISIBLE_MONTHS);
  } else {
    startIdx = Math.max(0, activeIdx - 1);
    if (eligible.length - startIdx < MAX_VISIBLE_MONTHS) {
      startIdx = Math.max(0, eligible.length - MAX_VISIBLE_MONTHS);
    }
  }

  const visible = eligible.slice(startIdx, startIdx + MAX_VISIBLE_MONTHS);
  const visibleSet = new Set(visible.map(v => v.month.toLowerCase()));
  const archived = eligible.filter(s => !visibleSet.has(s.month.toLowerCase()));

  return { visible, archived };
}

function getPinnedPlayer() {
  try {
    return JSON.parse(localStorage.getItem(PIN_STORAGE_KEY) || 'null');
  } catch (e) {
    return null;
  }
}

function isSamePlayer(a, b) {
  if (!a || !b) return false;
  if (a.tag && a.tag !== '#—' && b.tag && b.tag !== '#—') {
    return a.tag.toUpperCase() === b.tag.toUpperCase();
  }
  return a.name === b.name;
}

function syncBodyModalLock() {
  const anyOpen = document.querySelectorAll('.modal-root.flex:not(.is-closing)').length > 0;
  document.documentElement.classList.toggle('modal-open', anyOpen);
  document.body.classList.toggle('modal-open', anyOpen);
}

function openModalEl(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (modal._closeTimer) {
    clearTimeout(modal._closeTimer);
    modal._closeTimer = null;
  }
  modal.classList.remove('is-closing', 'hidden');
  modal.classList.add('flex');
  syncBodyModalLock();
}

function openRulesModal() {
  openModalEl('rulesModal');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal || modal.classList.contains('hidden')) return;
  if (modal._closeTimer) {
    clearTimeout(modal._closeTimer);
  }
  modal.classList.add('is-closing');
  syncBodyModalLock();

  modal._closeTimer = setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('flex', 'is-closing');
    modal._closeTimer = null;
    syncBodyModalLock();
  }, 160);
}

function closeModalOnBackdrop(event, id) {
  if (event.target.id === id) {
    closeModal(id);
  }
}

document.addEventListener('keydown', (e) => {
  const openModals = document.querySelectorAll('.modal-root.flex:not(.is-closing)');

  if (e.key === 'Escape') {
    const ud = document.getElementById('upDrawer');
    if (ud && ud.classList.contains('is-open') && typeof closeUpDrawer === 'function') { closeUpDrawer(); return; }
    const sd = document.getElementById('sideDrawer');
    if (sd && sd.classList.contains('is-open') && typeof closeSideDrawer === 'function') { closeSideDrawer(); return; }
    if (openModals.length > 0) {
      openModals.forEach(m => {
        if (m.id) closeModal(m.id);
      });
      return;
    }
    const searchInput = document.getElementById('searchInput');
    if (searchInput && searchInput.value.trim().length > 0 && typeof clearSearch === 'function') {
      clearSearch();
      searchInput.blur();
    }
    return;
  }

  if (openModals.length > 0 || e.ctrlKey || e.metaKey || e.altKey) return;

  const active = document.activeElement;
  const isTyping = active && (
    active.tagName === 'INPUT' ||
    active.tagName === 'TEXTAREA' ||
    active.tagName === 'SELECT' ||
    active.isContentEditable
  );
  if (isTyping) return;

  if (e.key === '/') {
    e.preventDefault();
    const focusSearch = () => {
      const input = document.getElementById('searchInput');
      if (input) {
        input.focus();
        input.select();
      }
    };
    if (currentTab === 'Overview' && typeof openDefaultMonth === 'function') {
      openDefaultMonth();
      setTimeout(focusSearch, 80);
    } else {
      focusSearch();
    }
    return;
  }

  const key = e.key.toLowerCase();
  if (key === 't') {
    toggleTheme();
  } else if (key === 'r' && typeof refreshCurrentSheet === 'function') {
    refreshCurrentSheet(true);
  } else if (key === 's' && window.innerWidth >= 1024 && currentTab !== 'Overview') {
    toggleSplitView();
  } else if (key === 'g' && window.innerWidth >= 1024 && currentTab !== 'Overview' && isSplitViewEnabled()) {
    toggleBoardMode();
  }
});

function scrollToTopSmooth() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateMobileBackToTop() {
  const btn = document.getElementById('mobileBackToTopBtn');
  if (!btn) return;
  const shouldShow = window.scrollY > 420;
  const footer = document.querySelector('footer');
  const hasMob = window.innerWidth < 768 && typeof isAuthGateActive === 'function' && !isAuthGateActive();
  let bottomPx = hasMob ? 78 : 20;
  if (footer) {
    const probe = document.getElementById('fixedBottomProbe');
    const vpBottom = probe ? probe.getBoundingClientRect().bottom : window.innerHeight;
    const overlap = vpBottom - footer.getBoundingClientRect().top;
    if (overlap > 0) bottomPx = overlap + 16;
  }
  btn.style.bottom = `${bottomPx}px`;
  btn.classList.toggle('opacity-100', shouldShow);
  btn.classList.toggle('translate-y-0', shouldShow);
  btn.classList.toggle('pointer-events-auto', shouldShow);
  btn.classList.toggle('opacity-0', !shouldShow);
  btn.classList.toggle('translate-y-3', !shouldShow);
  btn.classList.toggle('pointer-events-none', !shouldShow);
}

window.addEventListener('scroll', updateMobileBackToTop, { passive: true });
window.addEventListener('resize', updateMobileBackToTop, { passive: true });
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', updateMobileBackToTop, { passive: true });
  window.visualViewport.addEventListener('scroll', updateMobileBackToTop, { passive: true });
}

function copyText(text, customToast) {
  if (!text || text === '#—') return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(customToast || `Copied ${text}`);
    }).catch(() => {
      fallbackCopyText(text, customToast);
    });
    return;
  }
  fallbackCopyText(text, customToast);
}

function fallbackCopyText(text, customToast) {
  const tempInput = document.createElement('textarea');
  tempInput.value = text;
  tempInput.style.position = 'fixed';
  tempInput.style.opacity = '0';
  document.body.appendChild(tempInput);
  tempInput.select();
  try {
    document.execCommand('copy');
    showToast(customToast || `Copied ${text}`);
  } catch (e) {
    showToast('Unable to copy');
  }
  document.body.removeChild(tempInput);
}

function copyTagFromSpotlight() {
  if (currentLeader && currentLeader.tag) {
    copyText(currentLeader.tag);
  }
}

function copyModalTag() {
  copyText(modalCurrentTag);
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toastMessage').textContent = msg;
  toast.classList.remove('opacity-0', 'translate-y-2');
  toast.classList.add('opacity-100', 'translate-y-0');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('opacity-100', 'translate-y-0');
    toast.classList.add('opacity-0', 'translate-y-2');
  }, 2200);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

let resizeModeTimer = null;
let lastGridActiveState = isBoardGridActive();
window.addEventListener('resize', () => {
  clearTimeout(resizeModeTimer);
  resizeModeTimer = setTimeout(() => {
    const nextGridActive = isBoardGridActive();
    if (nextGridActive !== lastGridActiveState) {
      lastGridActiveState = nextGridActive;
      if (currentTab !== 'Overview' && typeof renderLeaderboard === 'function') {
        renderLeaderboard({ animateRows: false, animateChart: false });
      }
    }
  }, 120);
});

updateBrowserThemeColor(isDarkMode());
applySplitView(isSplitViewEnabled());
updateChartScopeButtons();