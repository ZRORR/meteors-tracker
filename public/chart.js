const CHART_MODE_STORAGE_KEY = 'meteors_chart_mode';
const CHART_POTENTIAL_STORAGE_KEY = 'meteors_chart_potential';
let chartEstCache = { key: '', map: new Map() };

function getChartMode() {
  try {
    return localStorage.getItem(CHART_MODE_STORAGE_KEY) === 'estimate' ? 'estimate' : 'actual';
  } catch (e) { return 'actual'; }
}
function isPotentialEnabled() {
  try { return localStorage.getItem(CHART_POTENTIAL_STORAGE_KEY) !== 'false'; }
  catch (e) { return true; }
}

function ensureChartCardLayout() {
  const card = document.getElementById('activityChartCard');
  if (!card || card.dataset.chartRedesigned === '1') return;
  card.dataset.chartRedesigned = '1';
  card.className = 'rounded-3xl bg-white dark:bg-zinc-900 border border-line ' +
    'dark:border-zinc-800 p-3.5 sm:p-4 shadow-apple space-y-2.5';
  card.innerHTML = [
    '<div class="flex items-center justify-between gap-2">',
    '  <div class="min-w-0">',
    '    <div class="flex items-center gap-2 min-w-0">',
    '      <h3 class="text-sm font-extrabold text-ink dark:text-zinc-100 truncate">Activity Curve</h3>',
    '      <span id="chartHighlightBadge" class="hidden px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 truncate max-w-[130px]"></span>',
    '    </div>',
    '    <p id="chartSubtitle" class="text-[11px] text-muted dark:text-zinc-400 truncate mt-0.5">Season progression vs clan average</p>',
    '  </div>',
    '  <div id="chartModeWrap" class="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 shrink-0">',
    '    <button id="chartModeActualBtn" type="button" onclick="setChartMode(\'actual\')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold">Actual</button>',
    '    <button id="chartModeEstBtn" type="button" onclick="setChartMode(\'estimate\')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold">Forecast</button>',
    '  </div>',
    '</div>',
    '<div class="flex flex-wrap items-center justify-between gap-2">',
    '  <div class="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 shrink-0">',
    '    <button id="chartScopeAllBtn" type="button" onclick="setChartScope(\'all\')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold">All</button>',
    '    <button id="chartScopeTop10Btn" type="button" onclick="setChartScope(\'top10\')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold">Top 10</button>',
    '  </div>',
    '  <div class="flex items-center justify-end gap-1.5 ml-auto min-w-0">',
    '    <button id="chartPotentialBadge" type="button" onclick="togglePotentialPlan()" aria-expanded="false" class="hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-rose-500/10 text-rose-600 dark:text-rose-400">',
    '      <span id="chartPotentialBadgeText">Potential</span>',
    '      <svg id="chartPotentialBadgeChevron" class="w-3 h-3 transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>',
    '    </button>',
    '    <div id="chartPotentialToggleWrap" class="grid items-center transition-all duration-200 overflow-hidden shrink-0" style="grid-template-columns:0fr;opacity:0;pointer-events:none;">',
    '      <div class="min-w-0 flex items-center gap-1.5 pl-1">',
    '        <svg id="chartPotentialFlag" class="w-3 h-3 shrink-0 text-rose-600 dark:text-rose-400" fill="currentColor" viewBox="0 0 24 24"><path d="M5 3v18M5 4h11l-2 4 2 4H5"/></svg>',
    '        <button id="chartPotentialToggleBtn" type="button" role="switch" aria-checked="true" onclick="toggleShowPotential()" class="relative inline-flex items-center w-8 h-[18px] rounded-full bg-rose-600 shrink-0">',
    '          <span id="chartPotentialKnob" class="inline-block w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform translate-x-[16px]"></span>',
    '        </button>',
    '      </div>',
    '    </div>',
    '  </div>',
    '</div>',
    '<div id="chartPotentialPlan" class="accordion-panel"><div class="accordion-inner">',
    '  <div class="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-3 space-y-2">',
    '    <div class="flex items-center justify-between gap-2">',
    '      <span id="chartPotentialPlanTitle" class="text-[11px] font-bold text-rose-700 dark:text-rose-400">Target</span>',
    '      <span id="chartPotentialPlanSub" class="text-[10px] font-mono text-rose-600/80 dark:text-rose-400/80"></span>',
    '    </div>',
    '    <div id="chartPotentialPlanGrid" class="grid grid-cols-3 gap-2"></div>',
    '  </div>',
    '</div></div>',
    '<div id="chartLegendStrip" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted dark:text-zinc-400"></div>',
    '<div class="relative h-44 sm:h-48 w-full"><canvas id="activityLineChart"></canvas></div>'
  ].join('');
  if (typeof updateChartScopeButtons === 'function') updateChartScopeButtons();
}

function updatePotentialToggleUi(show) {
  const wrap = document.getElementById('chartPotentialToggleWrap');
  const btn = document.getElementById('chartPotentialToggleBtn');
  const knob = document.getElementById('chartPotentialKnob');
  if (wrap) {
    wrap.style.gridTemplateColumns = show ? '1fr' : '0fr';
    wrap.style.opacity = show ? '1' : '0';
    wrap.style.pointerEvents = show ? 'auto' : 'none';
  }
  const on = isPotentialEnabled();
  if (btn) {
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    btn.className = 'relative inline-flex items-center w-8 h-[18px] rounded-full transition-colors shrink-0 ' +
      (on ? 'bg-rose-600 dark:bg-rose-400' : 'bg-zinc-300 dark:bg-zinc-700');
  }
  if (knob) {
    knob.className = 'inline-block w-3.5 h-3.5 rounded-full shadow-xs transition-transform ' +
      (on ? 'bg-white dark:bg-zinc-950 translate-x-[16px]' : 'bg-white dark:bg-zinc-200 translate-x-[2px]');
  }
}

function toggleShowPotential() {
  try { localStorage.setItem(CHART_POTENTIAL_STORAGE_KEY, String(!isPotentialEnabled())); } catch (e) {}
  updatePotentialToggleUi(true);
  if (currentTab !== 'Overview') {
    const q = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
    const src = document.getElementById('hideAltsToggle')?.checked ? currentRows.filter(p => !p.isAlt) : currentRows;
    renderActivityChart(src, q, { animate: true });
  }
}

function updateChartModeButtons(canEst) {
  const wrap = document.getElementById('chartModeWrap');
  const a = document.getElementById('chartModeActualBtn');
  const e = document.getElementById('chartModeEstBtn');
  const sub = document.getElementById('chartSubtitle');
  if (wrap) wrap.classList.toggle('hidden', !canEst);
  if (!a || !e) return;
  const mode = canEst ? getChartMode() : 'actual';
  const on = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs';
  const off = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-500 dark:text-zinc-400';
  a.className = mode === 'actual' ? on : off;
  e.className = mode === 'estimate' ? on : off;
  if (sub) sub.textContent = mode === 'estimate' ? 'Projected month-end pace & target' : 'Season progression vs clan average';
}

function setPotBadgeVisible(show, potInfo, estTot) {
  const pb = document.getElementById('chartPotentialBadge');
  if (!pb) return;
  if (show && potInfo) {
    const pt = document.getElementById('chartPotentialBadgeText');
    if (pt) pt.textContent = `Potential #${potInfo.rank} (${potInfo.points[3].toFixed(1)})`;
    renderPotentialPlan(potInfo, estTot);
    pb.classList.remove('hidden');
  } else {
    setPotentialPlanOpen(false);
    pb.classList.add('hidden');
  }
}

function setChartMode(mode) {
  const next = mode === 'estimate' ? 'estimate' : 'actual';
  if (next === getChartMode()) return;
  try { localStorage.setItem(CHART_MODE_STORAGE_KEY, next); } catch (e) {}
  if (next === 'actual') { setPotBadgeVisible(false); updatePotentialToggleUi(false); }
  if (currentTab !== 'Overview') {
    const q = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
    const src = document.getElementById('hideAltsToggle')?.checked ? currentRows.filter(p => !p.isAlt) : currentRows;
    renderActivityChart(src, q, { animate: true });
  }
}

function _cgClock() {
  const day = typeof getClanNowParts === 'function' ? getClanNowParts().day : new Date().getDate();
  let hr = new Date().getHours();
  try {
    hr = parseInt(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Manila', hour: '2-digit', hour12: false
    }).format(new Date()), 10) || 0;
  } catch (e) {}
  const cgLive = ((day === 22 && hr >= 16) || day > 22) && !(day > 28 || (day === 28 && hr >= 16));
  return { day, hr, cgLive, cgEnded: day > 28 || (day === 28 && hr >= 16) };
}

function _clanBenchmarks(players, sc) {
  const tw = Math.max(1, sc?.totalRegularWars || 10), ew = Math.max(0, sc?.elapsedRegularWars || 0);
  const rw = Math.max(0, sc?.remainingRegularWars || 0), twk = Math.max(1, sc?.totalRaidWeekends || 4);
  const er = Math.max(0, sc?.elapsedRaidWeekends || 0), rr = Math.max(0, sc?.remainingRaidWeekends || 0);
  const anyGain = Object.values(currentRaidWeekendDeltas || {}).some(v => v > 0);
  const elig = players.filter(x => !x.isAlt);
  const wR = ew > 0 ? players.filter(x => x.warPts > 0).map(x => Math.min(12, x.warPts / ew)).sort((a, b) => b - a) : [];
  const avgWar = wR.length ? wR.reduce((a, b) => a + b, 0) / wR.length : 7;
  const topWar = wR.length ? Math.min(12, Math.max(6, wR.slice(0, 5).reduce((a, b) => a + b, 0) / Math.min(5, wR.length))) : 9;
  const warPart = elig.length ? Math.min(0.95, Math.max(0.55, elig.filter(x => x.warPts > 0).length / elig.length)) : 0.65;
  const rR = er > 0 ? players.filter(x => x.raidPts > 0).map(x => Math.min(40, x.raidPts / er)).sort((a, b) => b - a) : [];
  const avgRaid = rR.length ? Math.min(32, Math.max(10, rR.reduce((a, b) => a + b, 0) / rR.length)) : 16;
  const topRaid = rR.length ? Math.min(34, Math.max(16, rR.slice(0, 5).reduce((a, b) => a + b, 0) / Math.min(5, rR.length))) : 22;
  return { tw, ew, rw, twk, er, rr, anyGain, avgWar, topWar, warPart, avgRaid, topRaid };
}

function getEstimateMap(players) {
  const wk = Object.keys(currentRaidWeekendDeltas || {}).length;
  const key = `${currentTab}|${players.length}|${wk}|${players.reduce((a, b) => a + b.totalPts, 0).toFixed(2)}`;
  if (chartEstCache.key === key && chartEstCache.map.size > 0) return chartEstCache.map;
  const sc = typeof getMonthScheduleInfo === 'function' ? getMonthScheduleInfo(currentTab, players) : null;
  const b = _clanBenchmarks(players, sc), { day, hr, cgLive } = _cgClock(), map = new Map();
  const rel = Math.min(0.95, (0.55 + 0.40 * (b.ew / b.tw)) * 0.7 + b.warPart * 0.3);
  players.forEach(p => {
    const warA = Math.round(p.warPts || 0), cgA = Number((p.cgPts || 0).toFixed(2)), raidA = Number((p.raidPts || 0).toFixed(2));
    if (sc?.status === 'past') {
      const wc = Number((warA + cgA).toFixed(2));
      map.set(`${p.tag}|${p.name}`, [0, warA, wc, Number((wc + raidA).toFixed(2))]);
      return;
    }
    const wRate = b.ew > 0 ? Math.min(12, warA / b.ew) : 0;
    const wTot = (b.rw > 0 && warA > 0) ? Math.min(Math.max(warA, b.tw * 12), warA + Math.max(0, Math.round(wRate * b.rw * rel))) : warA;
    const cgCap = Math.max(100, cgA), cgDays = Math.min(6, Math.max(0.25, (day - 22) + ((hr - 16) / 24)));
    const cgTot = (sc?.status === 'current' && cgLive && cgA > 0 && cgA < cgCap)
      ? Number(Math.min(cgCap, Math.max(cgA, cgA * (6 / cgDays))).toFixed(2)) : cgA;
    const gain = (currentRaidWeekendDeltas && currentRaidWeekendDeltas[`${p.tag}|${p.name}`]) || 0;
    const doneLive = !sc?.isRaidWeekendLive || !b.anyGain || gain > 0 || raidA > 28 * Math.max(0, b.er - 1);
    const effEr = doneLive ? b.er : Math.max(0, b.er - 1), effRr = doneLive ? b.rr : (b.rr + (b.er > 0 ? 1 : 0));
    const rRate = (effEr > 0 && raidA > 0) ? Math.min(40, raidA / effEr) * (effEr === 1 ? 0.95 : 1) : 0;
    const rTot = (effRr > 0 && rRate > 0) ? Number(Math.min(Math.max(raidA, b.twk * 40), raidA + rRate * effRr).toFixed(2)) : raidA;
    const wcTot = Number((wTot + cgTot).toFixed(2));
    map.set(`${p.tag}|${p.name}`, [0, wTot, wcTot, Number((wcTot + rTot).toFixed(2))]);
  });
  chartEstCache = { key, map };
  return map;
}

function getPinnedPotential(p, players, estMap) {
  if (!p) return null;
  const sc = typeof getMonthScheduleInfo === 'function' ? getMonthScheduleInfo(currentTab, players) : null;
  if (sc?.status === 'past') return null;
  const b = _clanBenchmarks(players, sc), est = estMap.get(`${p.tag}|${p.name}`) || [0, Math.round(p.warPts || 0), 0, p.totalPts || 0];
  const warA = Math.round(p.warPts || 0), cgA = Number((p.cgPts || 0).toFixed(2)), raidA = Number((p.raidPts || 0).toFixed(2));
  const curW = b.ew > 0 ? Math.min(12, warA / b.ew) : 0;
  const starEff = (p.warStars > 0) ? Math.min(2, Math.max(1, warA / p.warStars)) : 1.75;
  const ceilingW = Math.min(12, Math.max(b.topWar, curW, Math.round(6 * starEff)));
  const tgtW = warA > 0 ? Math.min(12, Math.max(Math.ceil(curW), Math.round(curW + Math.max(0, ceilingW - curW) * 0.65))) : Math.min(10, Math.max(6, Math.round(b.avgWar)));
  const wTot = b.rw > 0 ? Math.min(Math.max(warA, b.tw * 12), Math.max(est[1], warA + tgtW * b.rw)) : Math.max(est[1], warA);
  const { cgEnded } = _cgClock();
  const cgTot = Number(Math.max(est[2] - est[1], cgEnded ? cgA : Math.max(100, cgA)).toFixed(2));
  const gain = (currentRaidWeekendDeltas && currentRaidWeekendDeltas[`${p.tag}|${p.name}`]) || 0;
  const doneLive = !sc?.isRaidWeekendLive || !b.anyGain || gain > 0 || raidA > 28 * Math.max(0, b.er - 1);
  const effEr = doneLive ? b.er : Math.max(0, b.er - 1), effRr = doneLive ? b.rr : (b.rr + (b.er > 0 ? 1 : 0));
  const rRate = (raidA > 0 && effEr > 0) ? Math.min(40, raidA / effEr) : 0;
  const potRRate = rRate > 0 ? Math.min(Math.max(36, rRate), Math.max(rRate * 1.18, rRate + Math.max(0, b.topRaid - rRate) * 0.65, Math.min(b.topRaid, rRate + 3.5))) : Math.min(32, Math.max(14, b.avgRaid));
  const estR = Number((est[3] - est[2]).toFixed(2));
  const rTot = effRr > 0 ? Number(Math.min(Math.max(raidA, b.twk * 40), Math.max(estR, raidA + potRRate * effRr)).toFixed(2)) : Math.max(estR, raidA);
  const wcTot = Number((wTot + cgTot).toFixed(2)), allTot = Number((wcTot + rTot).toFixed(2));
  const better = players.filter(x => !x.isAlt && !isSamePlayer(x, p) && (estMap.get(`${x.tag}|${x.name}`)?.[3] || 0) > allTot).length;
  return {
    points: [0, wTot, wcTot, allTot],
    rank: p.isAlt ? 0 : better + 1,
    plan: {
      warA, wTot, tgtW, remWars: b.rw, cgA, cgTot, raidA, rTot, remWknds: effRr,
      goldPerWknd: effRr > 0 && rTot > raidA ? Math.round(((rTot - raidA) / effRr) * 1250) : 0
    }
  };
}

const trajectoryGuidePlugin = {
  id: 'trajectoryGuide',
  afterDatasetsDraw(chart) {
    const ca = chart.chartArea, cfg = chart.$timeMeta;
    if (!ca || !cfg || !cfg.isEst) return;
    const pt = chart.getDatasetMeta(0)?.data?.[cfg.todayIdx];
    if (!pt || isNaN(pt.x) || pt.x <= ca.left + 4 || pt.x >= ca.right - 4) return;
    const ctx = chart.ctx, dark = isDarkMode();
    ctx.save();
    ctx.strokeStyle = dark ? 'rgba(161,161,170,0.35)' : 'rgba(113,113,122,0.32)';
    ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(pt.x, ca.top); ctx.lineTo(pt.x, ca.bottom); ctx.stroke();
    ctx.setLineDash([]); ctx.font = '600 9.5px Inter, sans-serif';
    ctx.fillStyle = dark ? '#A1A1AA' : '#71717A'; ctx.textAlign = 'center';
    ctx.fillText('Today', pt.x, ca.top + 9);
    ctx.restore();
  }
};

let isPotentialPlanOpen = false;
function setPotentialPlanOpen(o) {
  isPotentialPlanOpen = Boolean(o);
  document.getElementById('chartPotentialPlan')?.classList.toggle('is-open', isPotentialPlanOpen);
  document.getElementById('chartPotentialBadgeChevron')?.classList.toggle('rotate-180', isPotentialPlanOpen);
  document.getElementById('chartPotentialBadge')?.setAttribute('aria-expanded', isPotentialPlanOpen ? 'true' : 'false');
}
function togglePotentialPlan() { setPotentialPlanOpen(!isPotentialPlanOpen); }

function renderPotentialPlan(potInfo, estTot) {
  const g = document.getElementById('chartPotentialPlanGrid'), pl = potInfo?.plan;
  if (!g || !pl) return;
  const ttl = document.getElementById('chartPotentialPlanTitle'), sub = document.getElementById('chartPotentialPlanSub');
  if (ttl) ttl.textContent = `Target for Potential #${potInfo.rank} (${potInfo.points[3].toFixed(2)} pts)`;
  const diff = Number((potInfo.points[3] - estTot).toFixed(2));
  if (sub) sub.textContent = diff > 0 ? `+${diff.toFixed(2)} vs Forecast` : '';
  const items = [
    ['Regular Wars', `${pl.wTot} pts`, pl.remWars > 0 && pl.wTot > pl.warA ? `+${pl.wTot - pl.warA} (~${pl.tgtW}/war)` : 'Current pace'],
    ['Clan Games', `${Number(pl.cgTot.toFixed(2))} pts`, pl.cgTot > pl.cgA ? `${Math.round(pl.cgTot * 100).toLocaleString()} CG` : 'Done'],
    ['Capital Raids', `${pl.rTot.toFixed(2)} pts`, pl.remWknds > 0 && pl.goldPerWknd > 0 ? `~${pl.goldPerWknd.toLocaleString()}/wknd` : 'Current pace']
  ];
  g.innerHTML = items.map(([k, v, u]) =>
    `<div class="rounded-xl bg-white/85 dark:bg-zinc-900/80 px-2.5 py-2">` +
    `<div class="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">${k}</div>` +
    `<div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100 mt-0.5">${v}</div>` +
    `<div class="text-[10px] font-mono text-rose-600 dark:text-rose-400 truncate">${u}</div></div>`
  ).join('');
}

function updateChartTheme() {
  if (!activityChartInstance) return;
  const dark = isDarkMode();
  activityChartInstance.data.datasets.forEach(ds => {
    if (ds.isMain) {
      const b = dark ? '#38BDF8' : '#2563EB';
      ds.borderColor = b; ds.pointBackgroundColor = b;
      ds.backgroundColor = dark ? 'rgba(56,189,248,0.14)' : 'rgba(37,99,235,0.12)';
    } else if (ds.isLeader) { const a = dark ? '#FBBF24' : '#D97706'; ds.borderColor = a; ds.pointBackgroundColor = a; }
    else if (ds.isAvg) { const s = dark ? '#71717A' : '#94A3B8'; ds.borderColor = s; ds.pointBackgroundColor = s; }
    else if (ds.isPotential) { const r = dark ? '#F87171' : '#DC2626'; ds.borderColor = r; ds.pointBackgroundColor = r; }
  });
  const o = activityChartInstance.options;
  o.scales.x.ticks.color = dark ? '#A1A1AA' : '#71717A';
  o.scales.y.ticks.color = dark ? '#A1A1AA' : '#71717A';
  o.scales.y.grid.color = dark ? 'rgba(63,63,70,0.4)' : 'rgba(228,228,231,0.75)';
  activityChartInstance.update('none');
}

let _raidFetchBusy = new Set();
function _ensureRaidHistoryForChart(monthName) {
  const mNode = String(monthName || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!mNode || monthName === 'Overview') return {};
  window.raidHistoryCache = window.raidHistoryCache || {};
  if (window.raidHistoryCache[mNode]) return window.raidHistoryCache[mNode];
  if (!_raidFetchBusy.has(mNode) && typeof COC_VERIFY_URL === 'string' && COC_VERIFY_URL) {
    _raidFetchBusy.add(mNode);
    fetch(`${COC_VERIFY_URL}?raidHistory=${encodeURIComponent(mNode)}`, { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d) window.raidHistoryCache[mNode] = d;
        if (typeof currentTab !== 'undefined' && currentTab === monthName) {
          const q = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
          const s = document.getElementById('hideAltsToggle')?.checked ? currentRows.filter(p => !p.isAlt) : currentRows;
          renderActivityChart(s, q, { animate: false });
        }
      }).catch(() => {}).finally(() => _raidFetchBusy.delete(mNode));
  }
  return {};
}

function _niceLineScale(v) {
  const raw = Math.max(10, Number(v || 0) * 1.12);
  const steps = [5, 10, 20, 25, 50, 75, 100];
  const step = steps.find(s => raw / s <= 5) || Math.ceil(raw / 5 / 50) * 50;
  return { max: Math.ceil(raw / step) * step, step };
}

function _buildTowerChartData(players, searchQuery, dark, canEst, isEst, scope) {
  const estMap = canEst ? getEstimateMap(players) : new Map();
  const matchMap = typeof getSearchMatchColorMap === 'function' ? getSearchMatchColorMap(players, searchQuery, dark) : new Map();
  const pinned = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
  const sc = typeof getMonthScheduleInfo === 'function' ? getMonthScheduleInfo(currentTab, players) : null;
  const dt = new Date(currentTab);
  const yr = isNaN(dt.getFullYear()) ? new Date().getFullYear() : dt.getFullYear();
  const mo = isNaN(dt.getMonth()) ? new Date().getMonth() : dt.getMonth();
  const monShort = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][mo];
  const lastDay = new Date(yr, mo + 1, 0).getDate();
  const fridays = [];
  for (let d = 1; d <= lastDay; d++) {
    if (new Date(yr, mo, d).getDay() === 5) fridays.push(`${yr}-${String(mo + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`);
  }
  const hist = _ensureRaidHistoryForChart(currentTab), base = hist._baseline || {}, settled = base.settled || null;
  const wkApi = new Map();
  Object.entries(hist).forEach(([k, v]) => {
    if (k !== '_baseline' && v?.members?.length) {
      const m = new Map(); v.members.forEach(x => m.set(String(x.tag || '').toUpperCase(), (x.loot || 0) / 1250)); wkApi.set(k, m);
    }
  });
  const ranked = players.map(pl => {
    const key = `${pl.tag}|${pl.name}`, est = estMap.get(key);
    return { pl, key, cur: Number(pl.totalPts || 0), est: est ? est[3] : Number(pl.totalPts || 0) };
  }).filter(it => it.cur > 0 || it.est > 0).sort((a, b) => b.cur - a.cur || a.pl.name.localeCompare(b.pl.name));
  if (!ranked.length) return null;

  const nowParts = typeof getClanNowParts === 'function' ? getClanNowParts() : { day: new Date().getDate() };
  const curDay = sc?.status === 'past' ? lastDay : Math.max(1, nowParts.day || 1);
  const todayIso = `${yr}-${String(mo + 1).padStart(2,'0')}-${String(curDay).padStart(2,'0')}`;
  const settledWk = settled?.wk || '', settledRaidMap = new Map();
  if (settled?.sheet) Object.entries(settled.sheet).forEach(([k, g]) => settledRaidMap.set(k.toUpperCase(), (Number(g) || 0) / 1250));

  const raidAtWk = (pl, upToWk) => {
    const tU = String(pl.tag || '').toUpperCase(), fbK = tU.replace(/^#/, '');
    if (!settledWk || upToWk >= settledWk) {
      let baseR = settledRaidMap.get(fbK) ?? Number(pl.raidPts || 0);
      wkApi.forEach((m, wk) => { if (wk > settledWk && wk <= upToWk) baseR += (m.get(tU) || 0); });
      return Math.min(Number(pl.raidPts || baseR), baseR);
    }
    let earlier = settledRaidMap.get(fbK) ?? Number(pl.raidPts || 0);
    wkApi.forEach((m, wk) => { if (wk > upToWk && wk <= settledWk) earlier = Math.max(0, earlier - (m.get(tU) || 0)); });
    return earlier;
  };

  const pts = [{ day: 1, label: `${monShort} 1`, wk: null, isEstPt: false }];
  fridays.forEach(wk => { const d = parseInt(wk.slice(8, 10), 10); if (d <= curDay) pts.push({ day: d, label: `${monShort} ${d}`, wk, isEstPt: false }); });
  if (pts[pts.length - 1].day < curDay) pts.push({ day: curDay, label: sc?.status === 'past' ? `${monShort} ${lastDay}` : 'Today', wk: todayIso, isEstPt: false });
  const todayIdx = pts.length - 1;
  if (isEst && curDay < lastDay) {
    fridays.forEach(wk => { const d = parseInt(wk.slice(8, 10), 10); if (d > curDay) pts.push({ day: d, label: `${monShort} ${d}`, wk, isEstPt: true }); });
    if (pts[pts.length - 1].day < lastDay) pts.push({ day: lastDay, label: `${monShort} ${lastDay}`, wk: null, isEstPt: true });
  }

  const seriesVal = (it, pt) => {
    if (pt.day === 1) return 0;
    if (!pt.isEstPt) {
      if (pt.day >= curDay) return it.cur;
      const frac = (pt.day - 1) / Math.max(1, curDay - 1);
      const nonRaid = Math.max(0, it.cur - Number(it.pl.raidPts || 0)) * frac;
      const raid = pt.wk ? raidAtWk(it.pl, pt.wk) : Number(it.pl.raidPts || 0) * frac;
      return Number(Math.min(it.cur, nonRaid + raid).toFixed(2));
    }
    const ef = (pt.day - curDay) / Math.max(1, lastDay - curDay);
    return Number((it.cur + (it.est - it.cur) * ef).toFixed(2));
  };

  const youItem = ranked.find(it => Boolean(pinned && typeof isSamePlayer === 'function' && isSamePlayer(it.pl, pinned))) || null;
  const searchItem = matchMap.size > 0 ? ranked.find(it => matchMap.has(it.key)) : null;
  const top10 = ranked.slice(0, 10), leaderItem = ranked[0];
  let mainName = '', mainSeries = [];
  if (searchItem) { mainName = searchItem.pl.name; mainSeries = pts.map(pt => seriesVal(searchItem, pt)); }
  else if (scope === 'top10') { mainName = 'Top 10 Avg'; mainSeries = pts.map(pt => Number((top10.reduce((s, it) => s + seriesVal(it, pt), 0) / top10.length).toFixed(2))); }
  else if (youItem) { mainName = `You (${youItem.pl.name})`; mainSeries = pts.map(pt => seriesVal(youItem, pt)); }
  else { mainName = leaderItem.pl.name; mainSeries = pts.map(pt => seriesVal(leaderItem, pt)); }

  const avgSeries = pts.map(pt => Number((ranked.reduce((s, it) => s + seriesVal(it, pt), 0) / ranked.length).toFixed(2)));
  const blue = dark ? '#38BDF8' : '#2563EB', slate = dark ? '#71717A' : '#94A3B8', amber = dark ? '#FBBF24' : '#D97706';
  const showLeader = Boolean(leaderItem && (searchItem ? searchItem.key !== leaderItem.key : (scope === 'top10' || (youItem && youItem.key !== leaderItem.key))));
  const leaderSeries = showLeader ? pts.map(pt => seriesVal(leaderItem, pt)) : [];

  const datasets = [
    {
      label: mainName, isMain: true, fill: true, data: mainSeries.map((y, i) => ({ x: i, y })),
      borderColor: blue, backgroundColor: dark ? 'rgba(56,189,248,0.14)' : 'rgba(37,99,235,0.12)',
      pointBackgroundColor: blue, borderWidth: 2.4, tension: 0.32,
      pointRadius: pts.map((p, i) => (i === todayIdx || p.day === lastDay) ? 3.5 : 0), pointHoverRadius: 5.5,
      segment: { borderDash: ctx => (pts[ctx.p1DataIndex]?.isEstPt ? [5, 4] : undefined) }, order: 0
    },
    {
      label: 'Clan Avg', isAvg: true, fill: false, data: avgSeries.map((y, i) => ({ x: i, y })),
      borderColor: slate, backgroundColor: slate, pointBackgroundColor: slate,
      borderWidth: 1.6, tension: 0.32, borderDash: [3, 3], pointRadius: 0, pointHoverRadius: 4, order: 3
    }
  ];
  if (showLeader) {
    datasets.push({
      label: `#1 ${leaderItem.pl.name}`, isLeader: true, fill: false, data: leaderSeries.map((y, i) => ({ x: i, y })),
      borderColor: amber, backgroundColor: amber, pointBackgroundColor: amber, borderWidth: 2, tension: 0.32,
      pointRadius: pts.map((p, i) => (i === todayIdx || p.day === lastDay) ? 3 : 0), pointHoverRadius: 5,
      segment: { borderDash: ctx => (pts[ctx.p1DataIndex]?.isEstPt ? [5, 4] : undefined) }, order: 1
    });
  }

  const potInfo = (isEst && youItem && !searchItem && scope !== 'top10') ? getPinnedPotential(youItem.pl, players, estMap) : null;
  const hasPot = Boolean(potInfo && potInfo.points[3] > youItem.est);
  updatePotentialToggleUi(hasPot);
  const potShown = hasPot && isPotentialEnabled();
  if (potShown) {
    const red = dark ? '#F87171' : '#DC2626';
    const potData = pts.map((p, i) => {
      if (i < todayIdx) return { x: i, y: null };
      if (i === todayIdx) return { x: i, y: youItem.cur };
      const ef = (p.day - curDay) / Math.max(1, lastDay - curDay);
      return { x: i, y: Number((youItem.cur + (potInfo.points[3] - youItem.cur) * ef).toFixed(2)) };
    });
    datasets.push({
      label: `Potential (#${potInfo.rank})`, isPotential: true, fill: false, data: potData,
      borderColor: red, backgroundColor: red, pointBackgroundColor: red, borderWidth: 1.8, borderDash: [4, 4],
      tension: 0.32, pointRadius: pts.map((_, i) => i === pts.length - 1 ? 4 : 0), pointHoverRadius: 5.5, order: 2
    });
    setPotBadgeVisible(true, potInfo, youItem.est);
  } else setPotBadgeVisible(false);

  const endIdx = pts.length - 1;
  const legendItems = [
    { label: searchItem ? searchItem.pl.name : (scope === 'top10' ? 'Top 10 Avg' : (youItem ? 'You' : leaderItem.pl.name)), val: mainSeries[endIdx], color: blue },
    ...(showLeader ? [{ label: `#1 ${leaderItem.pl.name}`, val: leaderSeries[endIdx], color: amber }] : []),
    { label: 'Clan Avg', val: avgSeries[endIdx], color: slate },
    ...(potShown ? [{ label: 'Potential', val: potInfo.points[3], color: dark ? '#F87171' : '#DC2626' }] : [])
  ];
  const scale = _niceLineScale(Math.max(...mainSeries, ...avgSeries, ...leaderSeries, potShown ? potInfo.points[3] : 0));
  return {
    labels: pts.map(p => p.label), xMax: Math.max(1, pts.length - 1), datasets, ranked, matchMap,
    legendItems, yMax: scale.max, yStep: scale.step, timeMeta: { isEst, potShown, todayIdx, pts }
  };
}

function renderActivityChart(players, searchQuery, opts = {}) {
  ensureChartCardLayout();
  const card = document.getElementById('activityChartCard'), canvas = document.getElementById('activityLineChart');
  if (!card || !canvas) return;
  if (typeof Chart === 'undefined' || currentTab === 'Overview' || !Array.isArray(players) || !players.length) {
    if (activityChartInstance) { activityChartInstance.destroy(); activityChartInstance = null; }
    card.classList.add('hidden'); return;
  }
  const sc = typeof getMonthScheduleInfo === 'function' ? getMonthScheduleInfo(currentTab, players) : null;
  const canEst = Boolean(sc && sc.status !== 'past');
  updateChartModeButtons(canEst);
  const isEst = canEst && getChartMode() === 'estimate';
  const scope = typeof getChartScope === 'function' ? getChartScope() : 'all';
  if (typeof updateChartScopeButtons === 'function') updateChartScopeButtons();

  const dark = isDarkMode(), built = _buildTowerChartData(players, searchQuery, dark, canEst, isEst, scope);
  if (!built) {
    if (activityChartInstance) { activityChartInstance.destroy(); activityChartInstance = null; }
    card.classList.add('hidden'); return;
  }
  card.classList.remove('hidden');

  const hb = document.getElementById('chartHighlightBadge');
  if (hb) {
    if (built.matchMap.size > 0) { hb.textContent = `${built.matchMap.size} Match${built.matchMap.size > 1 ? 'es' : ''}`; hb.classList.remove('hidden'); }
    else if (built.ranked[0]) { hb.textContent = `Leading: ${built.ranked[0].pl.name}`; hb.classList.remove('hidden'); }
    else hb.classList.add('hidden');
  }
  const leg = document.getElementById('chartLegendStrip');
  if (leg) {
    leg.innerHTML = built.legendItems.map(it =>
      `<span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full shrink-0" style="background:${it.color}"></span>` +
      `<span class="truncate max-w-[100px]">${escapeHtml(it.label)}:</span>` +
      `<span class="font-mono font-bold text-ink dark:text-zinc-200">${Number(it.val || 0).toFixed(1)}</span></span>`
    ).join('');
  }
  if (activityChartInstance && !document.body.contains(activityChartInstance.canvas)) {
    activityChartInstance.destroy(); activityChartInstance = null;
  }
  if (!activityChartInstance) {
    activityChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'line', data: { labels: built.labels, datasets: built.datasets }, plugins: [trajectoryGuidePlugin],
      options: {
        responsive: true, maintainAspectRatio: false, layout: { padding: { right: 8, top: 10 } }, animation: { duration: opts.animate ? 350 : 0 },
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: {
            type: 'linear', min: 0, max: built.xMax, border: { display: false }, grid: { display: false },
            ticks: {
              stepSize: 1, autoSkip: false, color: dark ? '#A1A1AA' : '#71717A', font: { size: 10 }, maxRotation: 0,
              callback(v) { return Number.isInteger(v) ? (this.chart?.data?.labels?.[v] ?? '') : ''; }
            }
          },
          y: {
            beginAtZero: true, min: 0, max: built.yMax, border: { display: false },
            afterFit(axis) { axis.width = Math.max(axis.width, 32); },
            grid: { color: dark ? 'rgba(63,63,70,0.4)' : 'rgba(228,228,231,0.75)' },
            ticks: { stepSize: built.yStep, precision: 0, color: dark ? '#A1A1AA' : '#71717A', font: { size: 10 }, callback: v => Math.round(v) }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: dark ? 'rgba(24,24,27,0.96)' : 'rgba(24,24,27,0.92)', padding: 10, displayColors: true, usePointStyle: true,
            callbacks: {
              title(items) {
                const i = items?.[0]?.parsed?.x; if (!Number.isInteger(i)) return '';
                const l = items[0].chart?.data?.labels?.[i] ?? '';
                return items[0].chart?.$timeMeta?.pts?.[i]?.isEstPt ? `${l} (Forecast)` : l;
              },
              label(it) {
                if (it.parsed.y === null) return null;
                if (it.dataset.isPotential && it.dataIndex < (activityChartInstance?.$timeMeta?.todayIdx ?? 0)) return null;
                return `${it.dataset.label}: ${it.parsed.y.toFixed(2)} pts`;
              }
            }
          }
        }
      }
    });
    activityChartInstance.$timeMeta = built.timeMeta;
    return;
  }
  const ch = activityChartInstance;
  ch.data.labels = built.labels; ch.data.datasets = built.datasets; ch.$timeMeta = built.timeMeta;
  ch.options.scales.x.max = built.xMax; ch.options.scales.y.max = built.yMax;
  ch.options.scales.y.ticks.stepSize = built.yStep; ch.options.animation.duration = opts.animate ? 300 : 0;
  ch.update();
}
