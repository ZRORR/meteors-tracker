/* --- START OF FILE chart.js --- */

const CHART_MODE_STORAGE_KEY = 'meteors_chart_mode';
let chartEstCache = { key: '', map: new Map() };
function getChartMode() { try { return localStorage.getItem(CHART_MODE_STORAGE_KEY) === 'estimate' ? 'estimate' : 'actual'; } catch (e) { return 'actual'; } }
function updateChartModeButtons() {
  const mode = getChartMode(), a = document.getElementById('chartModeActualBtn'), e = document.getElementById('chartModeEstBtn'), r = document.getElementById('chartRerollBtn'), sub = document.getElementById('chartSubtitle');
  if (!a || !e) return;
  const on = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs transition-colors duration-150 active:scale-95';
  const off = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200 transition-colors duration-150 active:scale-95';
  a.className = mode === 'actual' ? on : off; e.className = mode === 'estimate' ? on : off;
  if (r) r.classList.toggle('hidden', mode !== 'estimate');
  if (sub) sub.textContent = mode === 'estimate' ? 'Projected month-end trajectory (striped = estimated)' : 'Cumulative points across Wars, CG & Raids';
}
function getChartFilteredSrc() {
  const q = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
  return { chartSource: document.getElementById('hideAltsToggle')?.checked ? currentRows.filter(p => !p.isAlt) : currentRows, searchQuery: q };
}
function setChartMode(mode) {
  const prev = getChartMode(), next = mode === 'estimate' ? 'estimate' : 'actual';
  try { localStorage.setItem(CHART_MODE_STORAGE_KEY, next); } catch (e) {}
  if (next === 'estimate' && prev === 'estimate') chartEstCache = { key: '', map: new Map() };
  updateChartModeButtons();
  if (currentTab !== 'Overview') { const s = getChartFilteredSrc(); renderActivityChart(s.chartSource, s.searchQuery, { animate: true }); }
}
function rerollChartEstimate() {
  chartEstCache = { key: '', map: new Map() };
  if (currentTab !== 'Overview') { const s = getChartFilteredSrc(); renderActivityChart(s.chartSource, s.searchQuery, { animate: true }); }
}
function getEstimateMap(players) {
  const key = `${currentTab}|${players.length}|${players.reduce((s, p) => s + p.totalPts, 0).toFixed(2)}`;
  if (chartEstCache.key === key && chartEstCache.map.size > 0) return chartEstCache.map;
  const sc = typeof getMonthScheduleInfo === 'function' ? getMonthScheduleInfo(currentTab, players) : null;
  const day = typeof getClanNowParts === 'function' ? getClanNowParts().day : 15;
  const past = sc?.status === 'past', ew = Math.max(0, sc?.elapsedRegularWars || 0), rw = past ? 0 : Math.max(0, sc?.remainingRegularWars ?? 4);
  const er = Math.max(0, sc?.elapsedRaidWeekends || 0), rr = past ? 0 : Math.max(0, sc?.remainingRaidWeekends ?? 2), cgOk = !past && day <= 28;
  const maxP = Math.max(1, ...players.map(p => p.totalPts)), map = new Map();
  players.forEach(p => {
    const pk = `${p.tag}|${p.name}`, p0 = Number(p.totalPts.toFixed(2));
    if (past) { map.set(pk, [p0, p0, p0, p0]); return; }
    const perf = Math.min(1, p.totalPts / maxP), alt = p.isAlt ? 0.78 : 1;
    let wRate = ew > 0 ? p.warPts / ew : (p.totalPts > 0 ? 4 + perf * 5 : 0);
    if (p.warPts === 0 && p.totalPts > 0 && Math.random() < 0.45 + perf * 0.35) wRate = 2 + Math.random() * (4 + perf * 3);
    const remW = rw > 0 ? Math.min(rw * 12, Math.min(12, Math.max(0, wRate)) * rw * (0.68 + Math.random() * 0.56 + perf * 0.08) * alt) : 0;
    let rRate = er > 0 ? p.raidPts / er : (p.totalPts > 0 ? 10 + perf * 8 : 0);
    if (p.raidPts === 0 && p.totalPts > 0 && Math.random() < 0.4 + perf * 0.35) rRate = 6 + Math.random() * 10;
    const remR = rr > 0 ? Math.min(32, Math.max(0, rRate)) * rr * (0.72 + Math.random() * 0.52 + perf * 0.05) * alt : 0;
    let remC = 0;
    if (cgOk && p.cgPts === 0) {
      if (p.totalPts > 0) { const c = (12 + perf * 22 + (Math.random() * 16 - 4)) * alt; remC = c >= 37.5 ? 40 : Math.max(0, Math.min(40, c)); }
      else if (Math.random() < 0.18) remC = 4 + Math.random() * 18;
    }
    const wr = remW + remR, w1 = 0.22 + Math.random() * 0.26, w2 = 0.28 + Math.random() * 0.26;
    const p1 = Number((p0 + wr * w1).toFixed(2)), p2 = Number(Math.max(p1, p0 + wr * (w1 + w2) + remC * (0.35 + Math.random() * 0.55)).toFixed(2));
    map.set(pk, [p0, p1, p2, Number(Math.max(p2, p0 + wr + remC).toFixed(2))]);
  });
  chartEstCache = { key, map }; return map;
}
const pinnedYouPlugin = {
  id: 'pinnedYouLabel',
  afterDatasetsDraw(chart) {
    const ca = chart.chartArea; if (!ca) return;
    const idx = chart.data.datasets.findIndex(ds => ds.isPinned && ds.showYouBadge && !ds.isExiting);
    if (idx === -1) return;
    const ds = chart.data.datasets[idx];
    if (ds._retractP !== undefined && ds._retractP !== null && ds._retractP < 0.92) return;
    const pt = chart.getDatasetMeta(idx)?.data?.[ds.data.length - 1];
    if (!pt || isNaN(pt.x) || isNaN(pt.y)) return;
    const dark = isDarkMode(), ctx = chart.ctx;
    ctx.save(); ctx.font = '700 11px Inter, sans-serif';
    const pw = ctx.measureText('You!').width + 12, ph = 18;
    const px = Math.max(ca.left + 4, Math.min(ca.right - pw - 4, pt.x - pw - 6)), py = Math.max(ca.top + 4, Math.min(ca.bottom - ph - 4, pt.y - ph / 2));
    ctx.fillStyle = dark ? '#38BDF8' : '#2563EB';
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 6); else ctx.rect(px, py, pw, ph); ctx.fill();
    ctx.fillStyle = dark ? '#09090B' : '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('You!', px + pw / 2, py + ph / 2 + 0.5); ctx.restore();
  }
};
let chartRenderRaf = null;
let chartScopeCleanupTimer = null;
let chartEnterRaf = null;
let chartRetractRaf = null;
let chartScopeRaf = null;

const segmentRetractPlugin = {
  id: 'segmentRetract',
  beforeDatasetDraw(chart, args) {
    const ds = args.meta?._dataset || chart.data.datasets[args.index];
    if (!ds || ds._retractP === undefined || ds._retractP === null || ds._retractP >= 0.999) return;
    const xScale = chart.scales.x;
    const ca = chart.chartArea;
    if (!xScale || !ca) return;
    const ctx = chart.ctx;
    ctx.save();
    ds._didClip = true;
    ctx.beginPath();
    if (ds._retractP <= 0.001) {
      ctx.rect(0, 0, 0, 0);
    } else {
      const x0 = xScale.getPixelForValue(0);
      const x3 = xScale.getPixelForValue(chart.data.labels.length - 1);
      const startEdge = x0 - 14;
      const clipX = ds._retractP > 0.94
        ? x3 + 14
        : x0 + (x3 - x0) * Math.max(0, Math.min(1, ds._retractP / 0.94));
      ctx.rect(startEdge, ca.top - 14, Math.max(0, clipX - startEdge), (ca.bottom - ca.top) + 28);
    }
    ctx.clip();
  },
  afterDatasetDraw(chart, args) {
    const ds = args.meta?._dataset || chart.data.datasets[args.index];
    if (ds && ds._didClip) {
      ds._didClip = false;
      chart.ctx.restore();
    }
  }
};

function applyRetractRadii(ds, p) {
  const orig = ds._origRadii;
  if (!orig) return;
  const lineP = Math.max(0, Math.min(1, p / 0.94));
  const segCount = Math.max(1, orig.length - 1);
  const progIdx = lineP * segCount;
  ds.pointRadius = orig.map((r, i) => {
    if (!r) return 0;
    if (i === 0) return p > 0.02 ? r : 0;
    if (i === orig.length - 1) {
      if (p <= 0.94) return 0;
      const t = Math.min(1, (p - 0.94) / 0.06);
      return Number((r * t).toFixed(2));
    }
    if (progIdx <= i) return 0;
    if (progIdx >= i + 0.14) return r;
    const t = (progIdx - i) / 0.14;
    return Number((r * t).toFixed(2));
  });
}

function getCtxDs(ctx) {
  return ctx.dataset || ctx.chart?.data?.datasets?.[ctx.datasetIndex];
}

function dsYDelay(ctx) {
  if (ctx.mode === 'none') return 0;
  return getCtxDs(ctx)?._animDelay ?? 0;
}

function dsYDuration(ctx) {
  if (ctx.mode === 'none') return 0;
  return getCtxDs(ctx)?._animDuration ?? 420;
}

function dsFadeDelay(ctx) {
  if (ctx.mode === 'none') return 0;
  const ds = getCtxDs(ctx);
  return ds?._fadeDelay ?? ds?._animDelay ?? 0;
}

function dsFadeDuration(ctx) {
  if (ctx.mode === 'none') return 0;
  const ds = getCtxDs(ctx);
  return ds?._fadeDuration ?? ds?._animDuration ?? 420;
}

function updateChartTheme() {
  if (!activityChartInstance) return;
  const dark = isDarkMode();
  const matchPalette = getChartMatchPalette(dark);

  activityChartInstance.data.datasets.forEach(ds => {
    let color;
    if (ds.isMatch) {
      color = matchPalette[(ds.matchIndex || 0) % matchPalette.length];
    } else if (ds.isPinned) {
      color = dark ? '#38BDF8' : '#2563EB';
    } else if (ds.isLeader) {
      color = dark ? '#F59E0B' : '#D97706';
    } else if (ds.isAvg) {
      color = dark ? '#84CC16' : '#65A30D';
    } else {
      color = dark ? 'rgba(161, 161, 170, 0.28)' : 'rgba(113, 113, 122, 0.40)';
    }
    ds.borderColor = color;
    ds.backgroundColor = color;
  });

  const opts = activityChartInstance.options;
  opts.plugins.tooltip.backgroundColor = dark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(24, 24, 27, 0.90)';
  opts.plugins.tooltip.borderColor = dark ? 'rgba(63, 63, 70, 0.9)' : 'transparent';
  opts.plugins.tooltip.borderWidth = dark ? 1 : 0;
  opts.scales.x.ticks.color = dark ? '#A1A1AA' : '#71717A';
  opts.scales.y.ticks.color = dark ? '#A1A1AA' : '#71717A';
  opts.scales.y.grid.color = dark ? 'rgba(63, 63, 70, 0.55)' : 'rgba(228, 228, 231, 0.7)';

  activityChartInstance.update('none');
}

function renderActivityChart(players, searchQuery, options = {}) {
  const chartCard = document.getElementById('activityChartCard');
  const canvas = document.getElementById('activityLineChart');
  const badge = document.getElementById('chartHighlightBadge');
  const avgLabelEl = document.getElementById('chartAvgLabel');
  if (!chartCard || !canvas || typeof Chart === 'undefined') return;

  if (chartRenderRaf) {
    cancelAnimationFrame(chartRenderRaf);
    chartRenderRaf = null;
  }
  if (chartEnterRaf) {
    cancelAnimationFrame(chartEnterRaf);
    chartEnterRaf = null;
  }
  if (chartRetractRaf) {
    cancelAnimationFrame(chartRetractRaf);
    chartRetractRaf = null;
  }
  if (chartScopeRaf) {
    cancelAnimationFrame(chartScopeRaf);
    chartScopeRaf = null;
  }
  if (chartScopeCleanupTimer) {
    clearTimeout(chartScopeCleanupTimer);
    chartScopeCleanupTimer = null;
  }

  if (typeof updateChartScopeButtons === 'function') updateChartScopeButtons();
  updateChartModeButtons();
  const isEst = getChartMode() === 'estimate', estMap = isEst ? getEstimateMap(players) : null;
  const activePlayers = isEst ? players.filter(p => (estMap.get(`${p.tag}|${p.name}`)?.[3] || 0) > 0) : players.filter(p => p.totalPts > 0);
  if (activePlayers.length === 0) {
    chartCard.classList.add('hidden');
    if (activityChartInstance) {
      activityChartInstance.destroy();
      activityChartInstance = null;
    }
    return;
  }

  chartCard.classList.remove('hidden');
  const ctx = canvas.getContext('2d');
  const dark = isDarkMode();
  const hasSearch = searchQuery.length > 0;
  const getScore = p => isEst ? (estMap.get(`${p.tag}|${p.name}`)?.[3] || 0) : p.totalPts;
  const sortedByScore = [...activePlayers].sort((a, b) => getScore(b) - getScore(a) || b.warPts - a.warPts || a.name.localeCompare(b.name));
  const leaderObj = isEst ? (sortedByScore.find(p => !p.isAlt) || sortedByScore[0] || null) : currentLeader;
  const leaderKey = leaderObj ? `${leaderObj.tag}|${leaderObj.name}` : '';
  const pinned = getPinnedPlayer(), matchedNames = [], matchColorMap = getSearchMatchColorMap(activePlayers, searchQuery, dark);
  const scope = typeof getChartScope === 'function' ? getChartScope() : 'all', top10List = sortedByScore.slice(0, 10);
  const pinnedObj = pinned ? activePlayers.find(p => isSamePlayer(p, pinned)) : null;
  const pinnedEstRank = pinnedObj ? (sortedByScore.filter(p => !p.isAlt).findIndex(p => isSamePlayer(p, pinnedObj)) + 1) : 0;

  const isTop10Scope = scope === 'top10' && activePlayers.length > 10;
  const top10Keys = isTop10Scope ? new Set(top10List.map(p => `${p.tag}|${p.name}`)) : null;
  const displayedPlayers = isTop10Scope
    ? activePlayers.filter(p => {
        const key = `${p.tag}|${p.name}`;
        if (top10Keys.has(key) || key === leaderKey) return true;
        if (pinned && isSamePlayer(p, pinned)) return true;
        if (matchColorMap.has(key)) return true;
        return false;
      })
    : activePlayers;

  const datasets = displayedPlayers.map(p => {
    const key = `${p.tag}|${p.name}`;
    const matchInfo = matchColorMap.get(key);
    const isMatch = Boolean(matchInfo);
    const isPinnedRaw = Boolean(pinned && isSamePlayer(p, pinned));
    const isLeader = !hasSearch && key === leaderKey && !(isEst && isPinnedRaw);
    const isPinned = !hasSearch && isPinnedRaw && (isEst || !isLeader);

    let color;
    let order = 10;
    let borderWidth = 1.75;
    let dsMatchIndex = 0;

    if (isMatch) {
      matchedNames.push(p.name);
      color = matchInfo.color;
      dsMatchIndex = matchInfo.index;
      order = 1;
      borderWidth = 2.75;
    } else if (isPinned) {
      color = dark ? '#38BDF8' : '#2563EB';
      order = 0;
      borderWidth = 3;
    } else if (isLeader) {
      color = dark ? '#F59E0B' : '#D97706';
      order = 1;
      borderWidth = 3;
    } else {
      color = dark ? 'rgba(161, 161, 170, 0.28)' : 'rgba(113, 113, 122, 0.40)';
    }

    const points = isEst ? estMap.get(key) : [0, p.warPts, Number((p.warPts + p.cgPts).toFixed(2)), p.totalPts];
    const altSuffix = p.isAlt ? ' [Alt]' : '', dispName = (isEst && isPinnedRaw) ? `You! — ${p.name}` : p.name;

    const pointRadius = points.map(v => {
      if (isLeader) return 4.5;
      if (isMatch || isPinned) return v > 0 ? 4.5 : 0;
      return v > 0 ? 2.5 : 0;
    });

    const pointHoverRadius = points.map(v => {
      if (isLeader) return 6;
      if (isMatch || isPinned) return v > 0 ? 6 : 0;
      return v > 0 ? 6 : 0;
    });

    return {
      label: `${dispName} (${p.tag})${altSuffix}`,
      data: points,
      borderColor: color,
      backgroundColor: color,
      borderWidth,
      borderDash: isEst ? [6, 4] : [],
      pointRadius,
      pointHoverRadius,
      tension: 0,
      order,
      isLeader,
      isMatch,
      matchIndex: dsMatchIndex,
      isPinned,
      showYouBadge: isEst && isPinnedRaw,
      isAvg: false,
      dsKey: key,
      totalVal: getScore(p)
    };
  });

  // Lime line: Dynamic benchmark (Top 10 Avg in Top 10 mode, Clan Avg in All mode)
  const avgSource = isTop10Scope ? top10List : activePlayers;
  const avgCount = avgSource.length;
  const avgTotal = Number((avgSource.reduce((sum, p) => sum + getScore(p), 0) / avgCount).toFixed(2));
  const avgColor = dark ? '#84CC16' : '#65A30D';
  const avgSeriesLabel = isTop10Scope
    ? `Top 10 Avg (${avgTotal.toFixed(2)} pts)`
    : `Clan Avg (${avgCount} active)`;

  if (avgLabelEl) {
    avgLabelEl.textContent = isTop10Scope ? 'Lime = Top 10 Avg' : 'Lime = Clan Avg';
  }

  datasets.push({
    label: avgSeriesLabel,
    data: [avgTotal, avgTotal, avgTotal, avgTotal],
    borderColor: avgColor,
    backgroundColor: avgColor,
    borderWidth: 2.5,
    borderDash: [6, 4],
    pointRadius: [0, 0, 0, 3.5],
    pointHoverRadius: 5,
    pointHitRadius: 10,
    tension: 0,
    order: 3,
    isLeader: false,
    isMatch: false,
    isPinned: false,
    isAvg: true,
    dsKey: '__AVG__',
    totalVal: avgTotal
  });

  if (hasSearch && matchedNames.length > 0) {
    const orderedMatchedNames = [...activePlayers]
      .filter(p => matchColorMap.has(`${p.tag}|${p.name}`))
      .sort((a, b) => matchColorMap.get(`${a.tag}|${a.name}`).index - matchColorMap.get(`${b.tag}|${b.name}`).index)
      .map(p => p.name);
    const extra = orderedMatchedNames.length > 2 ? ` +${orderedMatchedNames.length - 2}` : '';
    badge.textContent = `Highlighted: ${orderedMatchedNames.slice(0, 2).join(', ')}${extra}`;
    badge.className = 'px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300';
    badge.classList.remove('hidden');
  } else if (isEst && pinnedObj) {
    badge.textContent = `You! Est. ${pinnedObj.isAlt ? 'Alt' : '#' + pinnedEstRank} (${getScore(pinnedObj).toFixed(2)} pts)`;
    badge.className = 'px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300';
    badge.classList.remove('hidden');
  } else if (!hasSearch && leaderObj && getScore(leaderObj) > 0) {
    badge.textContent = isEst ? `Est. #1: ${leaderObj.name}` : `Leading: ${leaderObj.name}`;
    badge.className = 'px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300';
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  const xLabels = isEst ? ['Now', 'Mid-Pace', '+ CG / Late', 'Month-End Est.'] : ['Start', '+ Wars', '+ Clan Games', 'Total (+ Raids)'];
  const shouldAnimate = options.animate !== false;

  if (!shouldAnimate && activityChartInstance && activityChartInstance.canvas === canvas && activityChartInstance.width > 0) {
    activityChartInstance.data.labels = xLabels;
    if (!options.animateScope) {
      activityChartInstance.data.datasets = datasets;
      updateChartTheme();
      return;
    }

    const normalGrey = dark ? 'rgba(161, 161, 170, 0.28)' : 'rgba(113, 113, 122, 0.40)';
    const baseAlpha = dark ? 0.28 : 0.40;
    const gRgb = dark ? [161, 161, 170] : [113, 113, 122];
    const rRgb = [244, 63, 94];
    const redSolid = 'rgba(244, 63, 94, 0.92)';

    const existingList = activityChartInstance.data.datasets.filter(ds => {
      return !ds.isExiting || (ds._retractP !== undefined && ds._retractP !== null && ds._retractP > 0.005);
    });
    const existingMap = new Map(existingList.map(ds => [ds.dsKey, ds]));
    const nextMap = new Map(datasets.map(ds => [ds.dsKey, ds]));

    const exiting = existingList
      .filter(oldDs => !nextMap.has(oldDs.dsKey))
      .sort((a, b) => (a.totalVal ?? 0) - (b.totalVal ?? 0));

    let maxDur = 460;
    const flashDur = 150;
    const retractDur = 380;
    const enterDur = 400;

    exiting.forEach((oldDs, idx) => {
      const delay = Math.min(idx * 8, 220);
      maxDur = Math.max(maxDur, delay + flashDur + retractDur);
      oldDs.isExiting = true;
      oldDs.isEntering = false;
      oldDs._origRadii = oldDs._origRadii || [...(oldDs.pointRadius || [0, 2.5, 2.5, 2.5])];
      oldDs._origColor = oldDs.borderColor || normalGrey;
      oldDs._origWidth = oldDs.borderWidth || 1.75;
      oldDs._startP = (oldDs._retractP !== undefined && oldDs._retractP !== null) ? oldDs._retractP : 1.0;
      oldDs._retractP = oldDs._startP;
      oldDs._delay = delay;
      oldDs._flashDur = flashDur;
      oldDs._retractDur = retractDur;
      oldDs.pointHoverRadius = 0;
    });

    let avgDs = null;
    let prevAvgVal = avgTotal;
    const persisting = [];
    const entering = [];

    datasets.forEach(targetDs => {
      const prev = existingMap.get(targetDs.dsKey);
      if (prev) {
        if (targetDs.dsKey === '__AVG__') {
          prevAvgVal = prev.data?.[0] ?? avgTotal;
        }
        const startP = (prev._retractP !== undefined && prev._retractP !== null) ? prev._retractP : 1.0;
        const targetRadii = [...targetDs.pointRadius];
        prev.isExiting = false;
        prev.isEntering = startP < 0.999;
        Object.assign(prev, targetDs);
        prev._origRadii = targetRadii;
        if (targetDs.dsKey === '__AVG__') {
          prev.data = [prevAvgVal, prevAvgVal, prevAvgVal, prevAvgVal];
          prev._retractP = null;
          avgDs = prev;
        } else if (startP < 0.999) {
          prev._startP = startP;
          prev._retractP = startP;
          prev._delay = 0;
          maxDur = Math.max(maxDur, enterDur);
          applyRetractRadii(prev, startP);
          entering.push(prev);
        } else {
          prev._retractP = null;
        }
        persisting.push(prev);
      } else {
        targetDs.isEntering = true;
        targetDs._origRadii = [...targetDs.pointRadius];
        targetDs._startP = 0.0;
        targetDs._retractP = 0.0;
        targetDs.pointRadius = targetDs._origRadii.map(() => 0);
        entering.push(targetDs);
      }
    });

    const freshEntering = entering.filter(ds => !persisting.includes(ds));
    freshEntering.sort((a, b) => (a.totalVal ?? 0) - (b.totalVal ?? 0));
    freshEntering.forEach((ds, idx) => {
      const delay = Math.min(idx * 8, 220);
      ds._delay = delay;
      maxDur = Math.max(maxDur, delay + enterDur);
    });

    activityChartInstance.data.datasets = [...persisting, ...exiting, ...freshEntering];
    activityChartInstance.update('none');

    if (exiting.length > 0 || entering.length > 0 || (avgDs && Math.abs(prevAvgVal - avgTotal) > 0.001)) {
      const startTime = performance.now();
      const step = (now) => {
        if (!activityChartInstance) return;
        const elapsed = now - startTime;

        if (avgDs) {
          const ap = Math.min(1, elapsed / 460);
          const ae = 1 - Math.pow(1 - ap, 4);
          const curAvg = Number((prevAvgVal + (avgTotal - prevAvgVal) * ae).toFixed(2));
          avgDs.data = [curAvg, curAvg, curAvg, curAvg];
        }

        exiting.forEach(ds => {
          const local = elapsed - (ds._delay || 0);
          if (local <= 0) {
            ds._retractP = ds._startP ?? 1.0;
            ds.borderColor = ds._origColor;
            ds.backgroundColor = ds._origColor;
            ds.borderWidth = ds._origWidth;
          } else if (local < ds._flashDur) {
            const f = local / ds._flashDur;
            const fe = 1 - Math.pow(1 - f, 2);
            const cr = Math.round(gRgb[0] + (rRgb[0] - gRgb[0]) * fe);
            const cg = Math.round(gRgb[1] + (rRgb[1] - gRgb[1]) * fe);
            const cb = Math.round(gRgb[2] + (rRgb[2] - gRgb[2]) * fe);
            const ca = (baseAlpha + (0.92 - baseAlpha) * fe).toFixed(3);
            const flashCol = `rgba(${cr}, ${cg}, ${cb}, ${ca})`;
            ds._retractP = ds._startP ?? 1.0;
            ds.borderColor = flashCol;
            ds.backgroundColor = flashCol;
            ds.borderWidth = ds._origWidth + 0.6 * fe;
          } else {
            const p = Math.min(1, (local - ds._flashDur) / ds._retractDur);
            const eased = 1 - Math.pow(1 - p, 3);
            ds.borderColor = redSolid;
            ds.backgroundColor = redSolid;
            ds.borderWidth = ds._origWidth + 0.6;
            ds._retractP = (ds._startP ?? 1.0) * (1 - eased);
          }
          applyRetractRadii(ds, ds._retractP);
        });

        entering.forEach(ds => {
          const local = Math.max(0, Math.min(1, (elapsed - (ds._delay || 0)) / enterDur));
          const eased = 1 - Math.pow(1 - local, 3);
          const startP = ds._startP ?? 0.0;
          ds._retractP = startP + (1.0 - startP) * eased;
          applyRetractRadii(ds, ds._retractP);
        });

        activityChartInstance.update('none');

        if (elapsed < maxDur) {
          chartRetractRaf = requestAnimationFrame(step);
        } else {
          chartRetractRaf = null;
          if (avgDs) avgDs.data = [avgTotal, avgTotal, avgTotal, avgTotal];
          activityChartInstance.data.datasets = activityChartInstance.data.datasets.filter(ds => !ds.isExiting);
          activityChartInstance.data.datasets.forEach(ds => {
            if (ds._origRadii) {
              ds.pointRadius = [...ds._origRadii];
            }
            ds.isEntering = false;
            ds._retractP = null;
            delete ds._origRadii;
            delete ds._origColor;
            delete ds._origWidth;
            delete ds._startP;
            delete ds._delay;
            delete ds._flashDur;
            delete ds._retractDur;
          });
          activityChartInstance.update('none');
        }
      };
      chartRetractRaf = requestAnimationFrame(step);
    }
    return;
  }

  const buildFreshChart = () => {
    if (activityChartInstance) {
      activityChartInstance.destroy();
      activityChartInstance = null;
    }

    activityChartInstance = new Chart(ctx, {
      type: 'line',
      plugins: [segmentRetractPlugin, pinnedYouPlugin],
      data: {
        labels: xLabels,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 420,
          easing: 'easeOutQuart'
        },
        animations: {
          x: { duration: 0 },
          y: { delay: dsYDelay, duration: dsYDuration },
          colors: {
            type: 'color',
            properties: ['color', 'borderColor', 'backgroundColor'],
            delay: dsFadeDelay,
            duration: dsFadeDuration
          },
          numbers: {
            properties: ['borderWidth', 'radius', 'tension'],
            delay: dsFadeDelay,
            duration: dsFadeDuration
          }
        },
        interaction: { mode: 'nearest', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: dark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(24, 24, 27, 0.90)',
            borderColor: dark ? 'rgba(63, 63, 70, 0.9)' : 'transparent',
            borderWidth: dark ? 1 : 0,
            filter: (tooltipItem) => {
              const ds = tooltipItem.dataset;
              if (ds.isExiting) return false;
              if (tooltipItem.dataIndex === 0) return true;
              if (tooltipItem.parsed.y === 0) {
                return Boolean(ds.isLeader || ds.isMatch || ds.isAvg);
              }
              return true;
            },
            itemSort: (a, b) => {
              if (a.dataIndex === 0) {
                if (a.dataset.isAvg !== b.dataset.isAvg) {
                  return a.dataset.isAvg ? -1 : 1;
                }
                return (b.dataset.totalVal ?? 0) - (a.dataset.totalVal ?? 0);
              }
              return b.parsed.y - a.parsed.y;
            },
            callbacks: {
              title: (tooltipItems) => {
                if (!tooltipItems.length) return '';
                return (!isEst && tooltipItems[0].dataIndex === 0) ? 'Overall' : tooltipItems[0].label;
              },
              label: (context) => {
                const ds = context.dataset;
                if (!isEst && context.dataIndex === 0) {
                  return `${ds.label}: ${(ds.totalVal ?? 0).toFixed(2)} pts`;
                }
                if (context.parsed.y === 0) {
                  return `${ds.label}`;
                }
                return `${ds.label}: ${context.parsed.y.toFixed(2)} pts`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11 }, color: dark ? '#A1A1AA' : '#71717A' }
          },
          y: {
            beginAtZero: true,
            grid: { color: dark ? 'rgba(63, 63, 70, 0.55)' : 'rgba(228, 228, 231, 0.7)' },
            ticks: { font: { size: 11 }, color: dark ? '#A1A1AA' : '#71717A' }
          }
        }
      }
    });
  };

  chartRenderRaf = requestAnimationFrame(() => {
    chartRenderRaf = null;
    buildFreshChart();
  });
}

let _chartResizeHook = null;
window.addEventListener('resize', () => {
  clearTimeout(_chartResizeHook);
  _chartResizeHook = setTimeout(() => {
    if (activityChartInstance) activityChartInstance.resize();
  }, 120);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && activityChartInstance) {
    requestAnimationFrame(() => activityChartInstance && activityChartInstance.resize());
  }
});
