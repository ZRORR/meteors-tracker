/* --- START OF FILE chart.js --- */

const CHART_MODE_STORAGE_KEY = 'meteors_chart_mode';
const CHART_POTENTIAL_STORAGE_KEY = 'meteors_chart_potential';
let chartEstCache = { key: '', map: new Map() };
function getChartMode() { try { return localStorage.getItem(CHART_MODE_STORAGE_KEY) === 'estimate' ? 'estimate' : 'actual'; } catch (e) { return 'actual'; } }
function isPotentialEnabled() { try { return localStorage.getItem(CHART_POTENTIAL_STORAGE_KEY) !== 'false'; } catch (e) { return true; } }
function updatePotentialToggleUi(show) {
  const wrap = document.getElementById('chartPotentialToggleWrap');
  const btn = document.getElementById('chartPotentialToggleBtn');
  const knob = document.getElementById('chartPotentialKnob');
  if (wrap) {
    wrap.style.gridTemplateColumns = show ? '1fr' : '0fr';
    wrap.style.opacity = show ? '1' : '0';
    wrap.style.marginLeft = show ? '6px' : '0px';
    wrap.style.marginRight = show ? '4px' : '0px';
    wrap.style.pointerEvents = show ? 'auto' : 'none';
  }
  const on = isPotentialEnabled();
  if (btn) {
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    btn.className = on
      ? 'relative inline-flex items-center w-8 h-[18px] rounded-full bg-blue-500 dark:bg-zinc-100 transition-colors duration-200 ease-out active:scale-95 shrink-0'
      : 'relative inline-flex items-center w-8 h-[18px] rounded-full bg-zinc-300 dark:bg-zinc-700 transition-colors duration-200 ease-out active:scale-95 shrink-0';
  }
  if (knob) {
    knob.className = on
      ? 'inline-block w-3.5 h-3.5 rounded-full bg-white dark:bg-zinc-900 shadow-xs transition-transform duration-200 ease-out translate-x-[16px]'
      : 'inline-block w-3.5 h-3.5 rounded-full bg-white dark:bg-zinc-200 shadow-xs transition-transform duration-200 ease-out translate-x-[2px]';
  }
  const flag = document.getElementById('chartPotentialFlag');
  if (flag) {
    flag.className = on
      ? 'w-3 h-3 shrink-0 text-blue-600 dark:text-zinc-100 transition-colors duration-200'
      : 'w-3 h-3 shrink-0 text-zinc-400 dark:text-zinc-500 transition-colors duration-200';
  }
}
function toggleShowPotential() {
  try { localStorage.setItem(CHART_POTENTIAL_STORAGE_KEY, String(!isPotentialEnabled())); } catch (e) {}
  updatePotentialToggleUi(true);
  if (currentTab !== 'Overview') {
    const q = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
    const src = document.getElementById('hideAltsToggle')?.checked ? currentRows.filter(p => !p.isAlt) : currentRows;
    renderActivityChart(src, q, { animate: false, animateScope: true });
  }
}
function updateChartModeButtons(canEst) {
  const wrap = document.getElementById('chartModeWrap'), a = document.getElementById('chartModeActualBtn'), e = document.getElementById('chartModeEstBtn'), sub = document.getElementById('chartSubtitle');
  if (wrap) wrap.classList.toggle('hidden', !canEst);
  if (!a || !e) return;
  const mode = canEst ? getChartMode() : 'actual';
  const on = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs transition-colors duration-150 active:scale-95';
  const off = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200 transition-colors duration-150 active:scale-95';
  a.className = mode === 'actual' ? on : off; e.className = mode === 'estimate' ? on : off;
  if (sub) sub.textContent = mode === 'estimate' ? 'Projected month-end pace (striped = estimated)' : 'Cumulative points across Wars, CG & Raids';
}
let chartModeSeq = 0, pendingChartMode = null;
function retractPotentialBeforeSwitch(dur = 220, onDone) {
  const ds = activityChartInstance?.data?.datasets?.find(d => d.isPotential && !d.isExiting);
  if (!ds) return false;
  ds.isExiting = true;
  ds._origRadii = ds._origRadii || [...(ds.pointRadius || [0, 3, 3, 4])];
  const sp = (ds._retractP !== undefined && ds._retractP !== null) ? ds._retractP : 1;
  const t0 = performance.now();
  if (chartRetractRaf) { cancelAnimationFrame(chartRetractRaf); chartRetractRaf = null; }
  const step = (now) => {
    if (!activityChartInstance) return;
    const raw = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - raw, 3);
    ds._potAlpha = Math.max(0, 1 - raw * 1.4);
    ds._retractP = sp * (1 - e);
    applyRetractRadii(ds, ds._retractP);
    activityChartInstance.update('none');
    if (raw < 1) chartRetractRaf = requestAnimationFrame(step);
    else {
      chartRetractRaf = null;
      activityChartInstance.data.datasets = activityChartInstance.data.datasets.filter(d => d !== ds);
      activityChartInstance.update('none');
      if (onDone) onDone();
    }
  };
  chartRetractRaf = requestAnimationFrame(step);
  return true;
}
function setPotBadgeVisible(show, potInfo, estTot) {
  const pb = document.getElementById('chartPotentialBadge');
  if (!pb) return false;
  if (pb._targetShown === undefined) pb._targetShown = !pb.classList.contains('hidden');
  const chg = show !== pb._targetShown;
  if (chg && pb._badgeAnim) { try { pb._badgeAnim.cancel(); } catch (e) {} pb._badgeAnim = null; pb.style.overflow = ''; }
  if (show) {
    const pt = document.getElementById('chartPotentialBadgeText');
    if (pt && potInfo) pt.textContent = `Potential #${potInfo.rank} (${potInfo.points[3].toFixed(2)} pts)`;
    if (potInfo) renderPotentialPlan(potInfo, estTot);
    pb.classList.remove('hidden');
    if (chg) {
      pb._targetShown = true; pb.style.overflow = 'hidden';
      const cs = getComputedStyle(pb), w = pb.offsetWidth, pl = cs.paddingLeft, pr = cs.paddingRight;
      const anim = pb.animate([{ opacity: 0, transform: 'scale(0.86) translateX(-6px)', maxWidth: '0px', paddingLeft: '0px', paddingRight: '0px' }, { opacity: 1, transform: 'scale(1) translateX(0)', maxWidth: (w + 8) + 'px', paddingLeft: pl, paddingRight: pr }], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      pb._badgeAnim = anim;
      anim.onfinish = () => { if (pb._badgeAnim === anim) { pb._badgeAnim = null; pb.style.overflow = ''; } };
    }
    return chg;
  }
  setPotentialPlanOpen(false);
  if (pb._targetShown && !pb.classList.contains('hidden')) {
    pb._targetShown = false; pb.style.overflow = 'hidden';
    const cs = getComputedStyle(pb), w = pb.offsetWidth, pl = cs.paddingLeft, pr = cs.paddingRight;
    const anim = pb.animate([{ opacity: 1, transform: 'scale(1) translateX(0)', maxWidth: (w + 8) + 'px', paddingLeft: pl, paddingRight: pr }, { opacity: 0, transform: 'scale(0.86) translateX(-6px)', maxWidth: '0px', paddingLeft: '0px', paddingRight: '0px' }], { duration: 210, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' });
    pb._badgeAnim = anim;
    anim.onfinish = () => { if (pb._badgeAnim === anim) { pb._badgeAnim = null; pb.classList.add('hidden'); pb.style.overflow = ''; anim.cancel(); } };
    return true;
  }
  return false;
}
function setChartMode(mode) {
  const next = mode === 'estimate' ? 'estimate' : 'actual';
  if (next === (pendingChartMode || getChartMode())) return;
  const seq = ++chartModeSeq; pendingChartMode = next;
  const q = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
  const src = document.getElementById('hideAltsToggle')?.checked ? currentRows.filter(p => !p.isAlt) : currentRows;
  const commit = () => {
    if (seq !== chartModeSeq) return;
    pendingChartMode = null;
    try { localStorage.setItem(CHART_MODE_STORAGE_KEY, next); } catch (e) {}
    if (currentTab === 'Overview') return;
    const sc = typeof getMonthScheduleInfo === 'function' ? getMonthScheduleInfo(currentTab, src) : null;
    const canEst = Boolean(sc?.status !== 'past' && src.some(p => p.totalPts > 0));
    updateChartModeButtons(canEst);
    if (next === 'estimate') {
      const pinned = getPinnedPlayer();
      const pinnedObj = pinned ? src.find(p => isSamePlayer(p, pinned)) : null;
      const showPotToggle = Boolean(canEst && pinnedObj && !q);
      updatePotentialToggleUi(showPotToggle);
      const estMap = getEstimateMap(src);
      const active = src.filter(p => (estMap.get(`${p.tag}|${p.name}`)?.[3] || 0) > 0);
      const potInfo = (showPotToggle && isPotentialEnabled()) ? getPinnedPotential(pinnedObj, active, estMap) : null;
      const scVal = pinnedObj ? (estMap.get(`${pinnedObj.tag}|${pinnedObj.name}`)?.[3] || 0) : 0;
      setPotBadgeVisible(Boolean(potInfo && potInfo.points[3] > scVal && !pinnedObj.isAlt), potInfo, scVal);
    }
  };
  if (currentTab === 'Overview') { commit(); return; }
  if (next === 'actual') {
    setPotBadgeVisible(false);
    if (document.getElementById('chartPotentialToggleWrap')?.style.opacity === '1') updatePotentialToggleUi(false);
    renderActivityChart(src, q, { animate: false, animateScope: true, previewMode: 'actual', onDone: commit });
  } else {
    renderActivityChart(src, q, { animate: false, animateScope: true, previewMode: 'estimate', includePotentialInPreview: true, onDone: commit });
  }
}
function _cgClock() {
  const day = typeof getClanNowParts === 'function' ? getClanNowParts().day : new Date().getDate();
  let hr = new Date().getHours();
  try { hr = parseInt(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', hour12: false }).format(new Date()), 10) || 0; } catch (e) {}
  return { day, hr, cgLive: ((day === 22 && hr >= 16) || day > 22) && !(day > 28 || (day === 28 && hr >= 16)), cgEnded: day > 28 || (day === 28 && hr >= 16) };
}
function _clanBenchmarks(players, sc) {
  const tw = Math.max(1, sc?.totalRegularWars || 10), ew = Math.max(0, sc?.elapsedRegularWars || 0), rw = Math.max(0, sc?.remainingRegularWars || 0);
  const twk = Math.max(1, sc?.totalRaidWeekends || 4), er = Math.max(0, sc?.elapsedRaidWeekends || 0), rr = Math.max(0, sc?.remainingRaidWeekends || 0);
  const anyGain = Object.values(currentRaidWeekendDeltas || {}).some(v => v > 0);
  const elig = players.filter(x => !x.isAlt);
  const warActive = players.filter(x => x.warPts > 0);
  const warRates = ew > 0 ? warActive.map(x => Math.min(12, x.warPts / ew)).sort((a, b) => b - a) : [];
  const avgWar = warRates.length ? warRates.reduce((a, b) => a + b, 0) / warRates.length : 7;
  const topWar = warRates.length ? Math.min(12, Math.max(6, warRates.slice(0, 5).reduce((a, b) => a + b, 0) / Math.min(5, warRates.length))) : 9;
  const warPart = elig.length ? Math.min(0.95, Math.max(0.55, elig.filter(x => x.warPts > 0).length / elig.length)) : 0.65;
  const raidActive = players.filter(x => x.raidPts > 0);
  const raidRates = er > 0 ? raidActive.map(x => Math.min(40, x.raidPts / er)).sort((a, b) => b - a) : [];
  const avgRaid = raidRates.length ? Math.min(32, Math.max(10, raidRates.reduce((a, b) => a + b, 0) / raidRates.length)) : 16;
  const topRaid = raidRates.length ? Math.min(34, Math.max(16, raidRates.slice(0, 5).reduce((a, b) => a + b, 0) / Math.min(5, raidRates.length))) : 22;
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
    if (sc?.status === 'past') { const wc = Number((warA + cgA).toFixed(2)); map.set(`${p.tag}|${p.name}`, [0, warA, wc, Number((wc + raidA).toFixed(2))]); return; }
    const wRate = b.ew > 0 ? Math.min(12, warA / b.ew) : 0;
    const wTot = (b.rw > 0 && warA > 0) ? Math.min(Math.max(warA, b.tw * 12), warA + Math.max(0, Math.round(wRate * b.rw * rel))) : warA;
    const cgCap = Math.max(100, cgA), cgDays = Math.min(6, Math.max(0.25, (day - 22) + ((hr - 16) / 24)));
    const cgTot = (sc?.status === 'current' && cgLive && cgA > 0 && cgA < cgCap) ? Number(Math.min(cgCap, Math.max(cgA, cgA * (6 / cgDays))).toFixed(2)) : cgA;
    const gain = (currentRaidWeekendDeltas && currentRaidWeekendDeltas[`${p.tag}|${p.name}`]) || 0;
    const doneLive = !sc?.isRaidWeekendLive || !b.anyGain || gain > 0 || raidA > 28 * Math.max(0, b.er - 1);
    const effEr = doneLive ? b.er : Math.max(0, b.er - 1), effRr = doneLive ? b.rr : (b.rr + (b.er > 0 ? 1 : 0));
    const rRate = (effEr > 0 && raidA > 0) ? Math.min(40, raidA / effEr) * (effEr === 1 ? 0.95 : 1) : 0;
    const rTot = (effRr > 0 && rRate > 0) ? Number(Math.min(Math.max(raidA, b.twk * 40), raidA + rRate * effRr).toFixed(2)) : raidA;
    const wcTot = Number((wTot + cgTot).toFixed(2));
    map.set(`${p.tag}|${p.name}`, [0, wTot, wcTot, Number((wcTot + rTot).toFixed(2))]);
  });
  chartEstCache = { key, map }; return map;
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
  const { cgEnded } = _cgClock(), cgTot = Number(Math.max(est[2] - est[1], cgEnded ? cgA : Math.max(100, cgA)).toFixed(2));
  const gain = (currentRaidWeekendDeltas && currentRaidWeekendDeltas[`${p.tag}|${p.name}`]) || 0;
  const doneLive = !sc?.isRaidWeekendLive || !b.anyGain || gain > 0 || raidA > 28 * Math.max(0, b.er - 1);
  const effEr = doneLive ? b.er : Math.max(0, b.er - 1), effRr = doneLive ? b.rr : (b.rr + (b.er > 0 ? 1 : 0));
  const rRate = (raidA > 0 && effEr > 0) ? Math.min(40, raidA / effEr) : 0;
  const potRRate = rRate > 0 ? Math.min(Math.max(36, rRate), Math.max(rRate * 1.18, rRate + Math.max(0, b.topRaid - rRate) * 0.65, Math.min(b.topRaid, rRate + 3.5))) : Math.min(32, Math.max(14, b.avgRaid));
  const estR = Number((est[3] - est[2]).toFixed(2));
  const rTot = effRr > 0 ? Number(Math.min(Math.max(raidA, b.twk * 40), Math.max(estR, raidA + potRRate * effRr)).toFixed(2)) : Math.max(estR, raidA);
  const wcTot = Number((wTot + cgTot).toFixed(2)), allTot = Number((wcTot + rTot).toFixed(2));
  const better = players.filter(x => !x.isAlt && !isSamePlayer(x, p) && (estMap.get(`${x.tag}|${x.name}`)?.[3] || 0) > allTot).length;
  return { points: [0, wTot, wcTot, allTot], rank: p.isAlt ? 0 : better + 1, plan: { warA, wTot, tgtW, remWars: b.rw, cgA, cgTot, raidA, rTot, remWknds: effRr, goldPerWknd: effRr > 0 && rTot > raidA ? Math.round(((rTot - raidA) / effRr) * 1250) : 0 } };
}
const pinnedYouPlugin = {
  id: 'pinnedYouLabel',
  afterDatasetsDraw(chart) {
    const ca = chart.chartArea; if (!ca) return;
    const drawPill = (idx, text, bg, fg, dy = 0, alpha = 1) => {
      if (idx === -1 || alpha <= 0.02) return null;
      const ds = chart.data.datasets[idx];
      if (ds._retractP !== undefined && ds._retractP !== null && ds._retractP < 0.92) return null;
      const pt = chart.getDatasetMeta(idx)?.data?.[ds.data.length - 1];
      if (!pt || isNaN(pt.x) || isNaN(pt.y)) return null;
      const ctx = chart.ctx;
      ctx.save(); ctx.globalAlpha = alpha; ctx.font = '700 10.5px Inter, sans-serif';
      const pw = ctx.measureText(text).width + 11, ph = 17;
      const px = Math.max(ca.left + 4, Math.min(ca.right - pw - 4, pt.x - pw - 6));
      const py = Math.max(ca.top + 3, Math.min(ca.bottom - ph - 3, pt.y - ph / 2 + dy));
      ctx.fillStyle = bg; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 6); else ctx.rect(px, py, pw, ph);
      ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, px + pw / 2, py + ph / 2 + 0.5); ctx.restore();
      return py;
    };
    const dark = isDarkMode();
    const youIdx = chart.data.datasets.findIndex(ds => !ds.isExiting && ((ds.isPinned && ds.showYouBadge) || (ds._youOpacity > 0.02)));
    const potIdx = chart.data.datasets.findIndex(ds => ds.isPotential);
    const youAlpha = youIdx !== -1 ? (chart.data.datasets[youIdx]._youOpacity ?? 1) : 1;
    const youY = drawPill(youIdx, 'You!', dark ? '#38BDF8' : '#2563EB', dark ? '#09090B' : '#FFFFFF', 0, youAlpha);
    if (potIdx !== -1) {
      const ds = chart.data.datasets[potIdx];
      const potAlpha = ds.isExiting
        ? (ds._potAlpha ?? 0)
        : (ds.isEntering ? Math.max(0, Math.min(1, ((ds._retractP ?? 1) - 0.72) / 0.28)) : 1);
      if (potAlpha > 0.02) {
        const pt = chart.getDatasetMeta(potIdx)?.data?.[ds.data.length - 1];
        if (pt && !isNaN(pt.x) && !isNaN(pt.y)) {
          const dy = (youY !== null && Math.abs((pt.y - 8.5) - youY) < 19) ? -19 : 0;
          const pw = 22, ph = 17;
          const px = Math.max(ca.left + 4, Math.min(ca.right - pw - 4, pt.x - pw - 6));
          const py = Math.max(ca.top + 3, Math.min(ca.bottom - ph - 3, pt.y - ph / 2 + dy));
          const cx = px + pw / 2, cy = py + ph / 2, ctx = chart.ctx;
          ctx.save();
          ctx.globalAlpha = potAlpha;
          ctx.fillStyle = dark ? '#10B981' : '#059669';
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 6); else ctx.rect(px, py, pw, ph);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cx - 3.5, cy + 4.5); ctx.lineTo(cx - 3.5, cy - 4.5); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - 3.5, cy - 4.5);
          ctx.lineTo(cx + 4.2, cy - 3.2);
          ctx.lineTo(cx + 2.4, cy - 1.2);
          ctx.lineTo(cx + 4.2, cy + 0.8);
          ctx.lineTo(cx - 3.5, cy + 0.8);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    }
  }
};
let chartRenderRaf = null;
let chartScopeCleanupTimer = null;
let chartEnterRaf = null;
let chartRetractRaf = null;
let chartScopeRaf = null;

const fluidGridPlugin = {
  id: 'fluidGrid',
  beforeDatasetsDraw(chart) {
    const a = chart._yAnim, ys = chart.scales?.y, ca = chart.chartArea;
    if (!a || !ys || !ca) return;
    const n = Math.min(a.fromTicks.length, a.toTicks.length);
    const out = a.fromTicks.length > a.toTicks.length;
    const extras = out ? a.fromTicks.slice(n) : a.toTicks.slice(n);
    if (!extras.length) return;
    const sp = out ? Math.max(0, 1 - Math.min(1, a.p / 0.72)) : Math.min(1, a.p / 0.85);
    if (sp <= 0.01) return;
    const ctx = chart.ctx, base = out ? a.fromMax : a.toMax;
    const col = a.dark ? `rgba(63,63,70,${(0.55*sp).toFixed(3)})` : `rgba(228,228,231,${(0.7*sp).toFixed(3)})`;
    const lbl = a.dark ? `rgba(161,161,170,${sp.toFixed(3)})` : `rgba(113,113,122,${sp.toFixed(3)})`;
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = lbl; ctx.lineWidth = 1;
    ctx.font = '11px Inter, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    extras.forEach(val => {
      const py = ys.getPixelForValue(val * (ys.max / Math.max(1, base)));
      if (py < ca.top - 2 || py > ca.bottom + 2) return;
      ctx.beginPath(); ctx.moveTo(ca.left, py); ctx.lineTo(ca.left + (ca.right - ca.left) * sp, py); ctx.stroke();
      ctx.fillText(String(Math.round(val)), ca.left - 8, py);
    });
    ctx.restore();
  }
};
function buildLineShards(chart, dsIdx, ds) {
  const pts = chart.getDatasetMeta(dsIdx)?.data || [], shards = [];
  const sampleSeg = (p0, p1) => {
    const bez = ds.tension > 0 && p0.cp2x !== undefined && p1.cp1x !== undefined;
    let lx = p0.x, ly = p0.y;
    for (let k = 1; k <= 7; k++) {
      const t = k / 7, u = 1 - t;
      const nx = bez ? (u*u*u*p0.x + 3*u*u*t*p0.cp2x + 3*u*t*t*p1.cp1x + t*t*t*p1.x) : (p0.x + (p1.x - p0.x) * t);
      const ny = bez ? (u*u*u*p0.y + 3*u*u*t*p0.cp2y + 3*u*t*t*p1.cp1y + t*t*t*p1.y) : (p0.y + (p1.y - p0.y) * t);
      if (Math.hypot(nx - lx, ny - ly) > 0.6) {
        shards.push({ x1: lx, y1: ly, x2: nx, y2: ny, vx: (Math.random()-0.5)*52, vy: 18+Math.random()*58, g: 240+Math.random()*140, va: (Math.random()-0.5)*4.8, d: Math.random()*0.12 });
      }
      lx = nx; ly = ny;
    }
  };
  for (let i = 0; i < pts.length - 1; i++) sampleSeg(pts[i], pts[i+1]);
  pts.forEach((pt, i) => {
    const r = ds._origRadii?.[i] || 0;
    if (r > 0) shards.push({ dot: true, x1: pt.x, y1: pt.y, r, vx: (Math.random()-0.5)*48, vy: 12+Math.random()*52, g: 240+Math.random()*130, va: 0, d: Math.random()*0.12 });
  });
  return shards;
}
const scatterExitPlugin = {
  id: 'scatterExit',
  afterDatasetsDraw(chart) {
    const ca = chart.chartArea; if (!ca) return;
    const ctx = chart.ctx;
    chart.data.datasets.forEach(ds => {
      if (!ds.isExiting || !ds._shattered || !ds._shards) return;
      const p = ds._scatterP || 0, tBase = (ds._scatterDur || 460) / 1000;
      ctx.save(); ctx.beginPath(); ctx.rect(ca.left - 10, ca.top - 10, ca.width + 20, ca.height + 24); ctx.clip();
      ctx.lineCap = 'round'; ctx.lineWidth = (ds._origWidth || 1.75) + 0.4;
      ds._shards.forEach(sh => {
        const localP = Math.max(0, Math.min(1, (p - sh.d) / (1 - sh.d)));
        if (localP >= 0.99) return;
        const ts = localP * tBase, alpha = Math.max(0, 1 - Math.pow(localP, 1.35));
        const dx = sh.vx * ts, dy = sh.vy * ts + 0.5 * sh.g * ts * ts;
        ctx.strokeStyle = `rgba(244, 63, 94, ${(0.95 * alpha).toFixed(3)})`;
        ctx.fillStyle = `rgba(244, 63, 94, ${(0.95 * alpha).toFixed(3)})`;
        if (sh.dot) {
          ctx.beginPath(); ctx.arc(sh.x1 + dx, sh.y1 + dy, sh.r, 0, Math.PI * 2); ctx.fill();
        } else {
          const mx = (sh.x1 + sh.x2) / 2, my = (sh.y1 + sh.y2) / 2, rot = sh.va * ts;
          ctx.save(); ctx.translate(mx + dx, my + dy); ctx.rotate(rot);
          ctx.beginPath(); ctx.moveTo(sh.x1 - mx, sh.y1 - my); ctx.lineTo(sh.x2 - mx, sh.y2 - my); ctx.stroke();
          ctx.restore();
        }
      });
      ctx.restore();
    });
  }
};
const segmentRetractPlugin = {
  id: 'segmentRetract',
  beforeDatasetDraw(chart, args) {
    const ds = args.meta?._dataset || chart.data.datasets[args.index];
    if (!ds) return;
    if (ds._shattered) { chart.ctx.save(); ds._didClip = true; chart.ctx.beginPath(); chart.ctx.rect(0, 0, 0, 0); chart.ctx.clip(); return; }
    if (ds._retractP === undefined || ds._retractP === null || ds._retractP >= 0.999) return;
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
  document.getElementById('chartPotentialPlanTitle').textContent = `Target for Potential #${potInfo.rank} (${potInfo.points[3].toFixed(2)} pts)`;
  const diff = Number((potInfo.points[3] - estTot).toFixed(2));
  document.getElementById('chartPotentialPlanSub').textContent = diff > 0 ? `+${diff.toFixed(2)} vs Est.` : '';
  const items = [
    ['Regular Wars', `${pl.wTot} pts`, pl.remWars > 0 && pl.wTot > pl.warA ? `+${pl.wTot - pl.warA} (~${pl.tgtW}/war)` : 'Current pace'],
    ['Clan Games', `${Number(pl.cgTot.toFixed(2))} pts`, pl.cgTot > pl.cgA ? `${Math.round(pl.cgTot * 100).toLocaleString()} CG` : 'Done'],
    ['Capital Raids', `${pl.rTot.toFixed(2)} pts`, pl.remWknds > 0 && pl.goldPerWknd > 0 ? `~${pl.goldPerWknd.toLocaleString()}/wknd` : 'Current pace']
  ];
  g.innerHTML = items.map(([k, v, u]) => `<div class="rounded-lg bg-white/80 dark:bg-zinc-900/75 px-2 py-1.5"><div class="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">${k}</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${v}</div><div class="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 truncate">${u}</div></div>`).join('');
}
function updateChartTheme() {
  if (!activityChartInstance) return;
  const dark = isDarkMode();
  const matchPalette = getChartMatchPalette(dark);

  activityChartInstance.data.datasets.forEach(ds => {
    let color;
    if (ds.isMatch) {
      color = matchPalette[(ds.matchIndex || 0) % matchPalette.length];
    } else if (ds.isPotential) {
      color = dark ? '#10B981' : '#059669';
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
  const sc = typeof getMonthScheduleInfo === 'function' ? getMonthScheduleInfo(currentTab, players) : null;
  const canEst = Boolean(sc?.status !== 'past' && players.some(p => p.totalPts > 0));
  updateChartModeButtons(canEst);
  const mode = options.previewMode || getChartMode();
  const isEst = canEst && mode === 'estimate', estMap = isEst ? getEstimateMap(players) : null;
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
  if (canvas.parentElement) canvas.parentElement.style.height = '';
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
      order = isEst ? 0 : 2;
      borderWidth = 2.75;
    } else if (isLeader) {
      color = dark ? '#F59E0B' : '#D97706';
      order = (isEst && pinnedObj) ? 1 : 0;
      borderWidth = 3;
    } else {
      color = dark ? 'rgba(161, 161, 170, 0.28)' : 'rgba(113, 113, 122, 0.40)';
    }

    const points = isEst ? estMap.get(key) : [0, p.warPts, Number((p.warPts + p.cgPts).toFixed(2)), p.totalPts];
    const altSuffix = p.isAlt ? ' [Alt]' : '', dispName = (isEst && isPinnedRaw) ? `You! — ${p.name}` : p.name;

    const pointRadius = points.map(v => {
      if (isLeader || isPinned) return 4.5;
      if (isMatch) return v > 0 ? 4.5 : 0;
      return v > 0 ? 2.5 : 0;
    });

    const pointHoverRadius = points.map(v => {
      if (isLeader || isPinned) return 6;
      if (isMatch) return v > 0 ? 6 : 0;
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
  const showPotToggle = Boolean(isEst && pinnedObj && !hasSearch);
  if (!options.previewMode) updatePotentialToggleUi(showPotToggle);
  const potInfo = ((showPotToggle && (!options.previewMode || options.includePotentialInPreview)) && isPotentialEnabled()) ? getPinnedPotential(pinnedObj, activePlayers, estMap) : null;
  if (potInfo && potInfo.points[3] > getScore(pinnedObj)) {
    const potColor = dark ? '#10B981' : '#059669';
    const potText = pinnedObj.isAlt ? 'Pot. Alt' : (potInfo.rank < pinnedEstRank ? `Potential to be #${potInfo.rank}` : `Potential #${potInfo.rank}`);
    datasets.push({
      label: `${potText} — ${pinnedObj.name}`, data: potInfo.points,
      borderColor: potColor, backgroundColor: potColor, borderWidth: 2.25, borderDash: [6, 4],
      pointRadius: [0, 3, 3, 4], pointHoverRadius: 5.5, tension: 0.35, cubicInterpolationMode: 'monotone', order: 2,
      isLeader: false, isMatch: false, isPinned: false, isPotential: true,
      potBadgeText: pinnedObj.isAlt ? 'Pot.' : `Pot. #${potInfo.rank}`,
      isAvg: false, dsKey: '__POTENTIAL__', totalVal: potInfo.points[3]
    });
  }
  const avgSource = isTop10Scope ? top10List : activePlayers;
  const avgCount = avgSource.length;
  const avgTotal = Number((avgSource.reduce((sum, p) => sum + getScore(p), 0) / avgCount).toFixed(2));
  const avgWar = Number((avgSource.reduce((sum, p) => sum + (isEst ? (estMap.get(`${p.tag}|${p.name}`)?.[1] || 0) : p.warPts), 0) / avgCount).toFixed(2));
  const avgCg = Number((avgSource.reduce((sum, p) => {
    if (!isEst) return sum + p.cgPts;
    const e = estMap.get(`${p.tag}|${p.name}`);
    return sum + (e ? Math.max(0, e[2] - e[1]) : p.cgPts);
  }, 0) / avgCount).toFixed(2));
  const avgRaid = Number((avgSource.reduce((sum, p) => {
    if (!isEst) return sum + p.raidPts;
    const e = estMap.get(`${p.tag}|${p.name}`);
    return sum + (e ? Math.max(0, e[3] - e[2]) : p.raidPts);
  }, 0) / avgCount).toFixed(2));
  const avgPoints = [avgTotal, avgWar, avgCg, avgRaid];
  const avgColor = dark ? '#84CC16' : '#65A30D';
  const avgScopeName = isTop10Scope ? 'Top 10' : 'Clan';
  const avgSeriesLabel = isTop10Scope
    ? `Top 10 Avg (${avgTotal.toFixed(2)} pts)`
    : `Clan Avg (${avgCount} active)`;

  if (avgLabelEl) {
    avgLabelEl.textContent = isTop10Scope ? 'Lime = Top 10 Avg' : 'Lime = Clan Avg';
  }

  datasets.push({
    label: avgSeriesLabel,
    avgScopeName,
    avgRaid,
    data: avgPoints,
    borderColor: avgColor,
    backgroundColor: avgColor,
    borderWidth: 2.5,
    borderDash: [6, 4],
    pointRadius: [3.5, 3.5, 3.5, 3.5],
    pointHoverRadius: 5.5,
    pointHitRadius: 10,
    tension: 0.35,
    cubicInterpolationMode: 'monotone',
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
    badge.className = 'px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-blue-500/10 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300';
    badge.classList.remove('hidden');
  } else if (isEst && pinnedObj) {
    badge.textContent = `You! Est. ${pinnedObj.isAlt ? 'Alt' : '#' + pinnedEstRank} (${getScore(pinnedObj).toFixed(2)})`;
    badge.className = 'px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-blue-500/10 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300';
    badge.classList.remove('hidden');
  } else if (!hasSearch && leaderObj && getScore(leaderObj) > 0) {
    badge.textContent = isEst ? `Est. #1: ${leaderObj.name}` : `Leading: ${leaderObj.name}`;
    badge.className = 'px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-amber-500/10 text-amber-700 dark:text-amber-300';
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  if (!options.previewMode) setPotBadgeVisible(Boolean(potInfo && potInfo.points[3] > getScore(pinnedObj) && !pinnedObj.isAlt), potInfo, pinnedObj ? getScore(pinnedObj) : 0);
  const xLabels = isEst ? ['Start', '+ Est. Wars', '+ Est. CG', 'Est. Total'] : ['Start', '+ Wars', '+ Clan Games', 'Total (+ Raids)'];
  const shouldAnimate = options.animate !== false;

  if (!shouldAnimate && activityChartInstance && activityChartInstance.canvas === canvas && activityChartInstance.width > 0) {
    activityChartInstance.data.labels = xLabels;
    if (!options.animateScope) {
      activityChartInstance.data.datasets = datasets;
      updateChartTheme();
      return;
    }

    const parseRgba = (c) => {
      if (!c) return [113, 113, 122, 0.4];
      if (c.startsWith('#')) {
        const h = c.slice(1);
        return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16), 1];
      }
      const m = c.match(/[\d.]+/g);
      return m ? [Number(m[0]), Number(m[1]), Number(m[2]), m[3] !== undefined ? Number(m[3]) : 1] : [113, 113, 122, 0.4];
    };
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

    let maxDur = 0;
    const flashDur = 150, scatterDur = 460, enterDur = 380, morphDur = 360;

    exiting.forEach((oldDs, idx) => {
      const delay = oldDs.isPotential ? 0 : Math.min(idx * 8, 220), fd = flashDur;
      maxDur = Math.max(maxDur, delay + fd + scatterDur);
      oldDs.isExiting = true;
      oldDs.isEntering = false;
      oldDs._origRadii = oldDs._origRadii || [...(oldDs.pointRadius || [0, 2.5, 2.5, 2.5])];
      oldDs._origColor = oldDs.borderColor || 'rgba(113, 113, 122, 0.40)';
      oldDs._origRgba = parseRgba(oldDs._origColor);
      oldDs._origWidth = oldDs.borderWidth || 1.75;
      oldDs._startP = (oldDs._retractP !== undefined && oldDs._retractP !== null) ? oldDs._retractP : 1.0;
      oldDs._retractP = oldDs._startP;
      oldDs._delay = delay;
      oldDs._flashDur = fd;
      oldDs._scatterDur = scatterDur; oldDs._shattered = false; oldDs._shards = null; oldDs._scatterP = 0;
      oldDs.pointHoverRadius = 0;
    });

    let avgDs = null, prevAvgArr = [...avgPoints];
    const persisting = [], entering = [], morphing = [];

    datasets.forEach(targetDs => {
      const prev = existingMap.get(targetDs.dsKey);
      if (prev) {
        if (targetDs.dsKey === '__AVG__') prevAvgArr = [...(prev.data || avgPoints)];
        const startP = (prev._retractP !== undefined && prev._retractP !== null) ? prev._retractP : 1.0;
        const oldColor = prev.borderColor, oldWidth = prev.borderWidth || 1.75;
        const oldRadii = [...(prev.pointRadius || targetDs.pointRadius)];
        const oldData = [...(prev.data || targetDs.data)];
        const oldYouOp = (prev.isPinned && prev.showYouBadge) ? 1 : (prev._youOpacity ?? 0);
        const newYouOp = (targetDs.isPinned && targetDs.showYouBadge) ? 1 : 0;
        const targetRadii = [...targetDs.pointRadius];

        prev.isExiting = false;
        prev.isEntering = startP < 0.999;
        Object.assign(prev, targetDs);
        prev._origRadii = targetRadii;

        if (targetDs.dsKey === '__AVG__') {
          prev._retractP = null;
          avgDs = prev;
        } else {
          const dataChg = oldData.length === targetDs.data.length && oldData.some((v, i) => Math.abs(v - targetDs.data[i]) > 0.001);
          if (oldColor !== targetDs.borderColor || oldWidth !== targetDs.borderWidth || oldYouOp !== newYouOp || dataChg) {
            if (dataChg) { prev._fromData = oldData; prev._toData = [...targetDs.data]; }
            prev._fromRgba = parseRgba(oldColor);
            prev._toRgba = parseRgba(targetDs.borderColor);
            prev._fromWidth = oldWidth;
            prev._toWidth = targetDs.borderWidth;
            prev._fromRadii = oldRadii;
            prev._toRadii = targetRadii;
            prev._fromYouOp = oldYouOp;
            prev._toYouOp = newYouOp;
            prev._youOpacity = oldYouOp;
            prev.borderColor = oldColor;
            prev.backgroundColor = oldColor;
            prev.borderWidth = oldWidth;
            morphing.push(prev);
            maxDur = Math.max(maxDur, morphDur);
          } else {
            prev._youOpacity = newYouOp;
          }
          if (startP < 0.999) {
            prev._startP = startP;
            prev._retractP = startP;
            prev._delay = 0;
            maxDur = Math.max(maxDur, enterDur);
            applyRetractRadii(prev, startP);
            entering.push(prev);
          } else {
            prev._retractP = null;
          }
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
      const delay = ds.isPotential ? 0 : Math.min(idx * 8, 220);
      ds._delay = delay;
      ds._origRgba = parseRgba(ds.borderColor);
      maxDur = Math.max(maxDur, delay + enterDur);
    });

    const prevYMax = activityChartInstance.scales?.y?.max || null;
    const fromTicks = (activityChartInstance.scales?.y?.ticks || []).map(t => Math.round(t.value));
    activityChartInstance._yAnim = null;
    activityChartInstance.data.datasets = [...persisting, ...freshEntering];
    activityChartInstance.options.scales.y.max = undefined;
    activityChartInstance.update('none');
    const nextYMax = activityChartInstance.scales?.y?.max || prevYMax;
    const toTicks = (activityChartInstance.scales?.y?.ticks || []).map(t => Math.round(t.value));
    if (avgDs) avgDs.data = [...prevAvgArr];
    morphing.forEach(d => { if (d._fromData) d.data = [...d._fromData]; });
    const avgChg = Boolean(avgDs && prevAvgArr.some((v, i) => Math.abs(v - avgPoints[i]) > 0.001));
    if (avgChg) maxDur = Math.max(maxDur, 380);
    const animateY = Boolean(prevYMax && nextYMax && Math.abs(prevYMax - nextYMax) > 1);
    const shrinkingY = animateY && nextYMax < prevYMax;
    const yDelay = shrinkingY ? maxDur : 0, yDur = shrinkingY ? 260 : 360;
    if (animateY) { maxDur = Math.max(maxDur, yDelay + yDur); activityChartInstance.options.scales.y.max = prevYMax; }
    activityChartInstance.data.datasets = [...persisting, ...exiting, ...freshEntering];
    activityChartInstance.update('none');

    if (exiting.length > 0 || entering.length > 0 || morphing.length > 0 || avgChg || animateY) {
      const startTime = performance.now();
      const step = (now) => {
        if (!activityChartInstance) return;
        const elapsed = now - startTime;

        if (animateY) {
          const yp = Math.min(1, Math.max(0, (elapsed - yDelay) / yDur));
          const ye = 1 - Math.pow(1 - yp, 3);
          activityChartInstance.options.scales.y.max = prevYMax + (nextYMax - prevYMax) * ye;
          activityChartInstance._yAnim = { fromMax: prevYMax, toMax: nextYMax, fromTicks, toTicks, p: ye, dark: isDarkMode() };
        }
        if (avgDs) {
          const ap = Math.min(1, elapsed / 380);
          const ae = 1 - Math.pow(1 - ap, 4);
          avgDs.data = avgPoints.map((nv, i) => Number((prevAvgArr[i] + (nv - prevAvgArr[i]) * ae).toFixed(2)));
        }

        morphing.forEach(ds => {
          const p = Math.min(1, elapsed / morphDur);
          const e = 1 - Math.pow(1 - p, 3);
          const f = ds._fromRgba, t = ds._toRgba;
          const col = `rgba(${Math.round(f[0]+(t[0]-f[0])*e)}, ${Math.round(f[1]+(t[1]-f[1])*e)}, ${Math.round(f[2]+(t[2]-f[2])*e)}, ${(f[3]+(t[3]-f[3])*e).toFixed(3)})`;
          ds.borderColor = col;
          ds.backgroundColor = col;
          ds.borderWidth = ds._fromWidth + (ds._toWidth - ds._fromWidth) * e;
          ds._youOpacity = ds._fromYouOp + (ds._toYouOp - ds._fromYouOp) * e;
          if (!ds.isEntering) {
            ds.pointRadius = ds._toRadii.map((tr, i) => Number(((ds._fromRadii[i] ?? 0) + (tr - (ds._fromRadii[i] ?? 0)) * e).toFixed(2)));
          }
          if (ds._fromData && ds._toData) ds.data = ds._toData.map((tv, i) => Number((ds._fromData[i] + (tv - ds._fromData[i]) * e).toFixed(2)));
        });

        exiting.forEach(ds => {
          const local = elapsed - (ds._delay || 0);
          ds._potAlpha = Math.max(0, 1 - Math.max(0, local) / 220);
          if (local <= 0) {
            ds._retractP = ds._startP ?? 1.0;
            ds.borderColor = ds._origColor;
            ds.backgroundColor = ds._origColor;
            ds.borderWidth = ds._origWidth;
          } else if (local < ds._flashDur) {
            const f = local / ds._flashDur, fe = 1 - Math.pow(1 - f, 2), g = ds._origRgba;
            const flashCol = `rgba(${Math.round(g[0]+(rRgb[0]-g[0])*fe)}, ${Math.round(g[1]+(rRgb[1]-g[1])*fe)}, ${Math.round(g[2]+(rRgb[2]-g[2])*fe)}, ${(g[3]+(0.92-g[3])*fe).toFixed(3)})`;
            ds._retractP = ds._startP ?? 1.0;
            ds.borderColor = flashCol;
            ds.backgroundColor = flashCol;
            ds.borderWidth = ds._origWidth + 0.6 * fe;
          } else {
            if (!ds._shattered) {
              ds._shattered = true;
              ds._shards = buildLineShards(activityChartInstance, activityChartInstance.data.datasets.indexOf(ds), ds);
            }
            ds._scatterP = Math.min(1, (local - ds._flashDur) / ds._scatterDur);
            ds._potAlpha = Math.max(0, 1 - ds._scatterP * 1.8);
          }
          applyRetractRadii(ds, ds._retractP);
        });

        entering.forEach(ds => {
          const local = Math.max(0, Math.min(1, (elapsed - (ds._delay || 0)) / enterDur));
          const eased = 1 - Math.pow(1 - local, 3);
          const startP = ds._startP ?? 0.0;
          ds._retractP = startP + (1.0 - startP) * eased;
          if (ds._origRgba) {
            const g = ds._origRgba, ea = Math.min(1, local / 0.55);
            const fc = `rgba(${g[0]}, ${g[1]}, ${g[2]}, ${(g[3] * ea).toFixed(3)})`;
            ds.borderColor = fc; ds.backgroundColor = fc;
          }
          applyRetractRadii(ds, ds._retractP);
        });

        activityChartInstance.update('none');

        if (elapsed < maxDur) {
          chartRetractRaf = requestAnimationFrame(step);
        } else {
          chartRetractRaf = null;
          if (avgDs) avgDs.data = [...avgPoints];
          activityChartInstance.data.datasets = activityChartInstance.data.datasets.filter(ds => !ds.isExiting);
          activityChartInstance.data.datasets.forEach(ds => {
            if (ds._origRadii) ds.pointRadius = [...ds._origRadii];
            ds.isEntering = false;
            ds._retractP = null;
            if (ds._toData) ds.data = [...ds._toData];
            if (ds._toRgba) {
              const t = ds._toRgba;
              const finalCol = `rgba(${t[0]}, ${t[1]}, ${t[2]}, ${t[3]})`;
              ds.borderColor = finalCol;
              ds.backgroundColor = finalCol;
              ds.borderWidth = ds._toWidth;
              ds._youOpacity = ds._toYouOp;
            }
            ['_origRadii','_origColor','_origRgba','_origWidth','_startP','_delay','_flashDur','_retractDur','_fromRgba','_toRgba','_fromWidth','_toWidth','_fromRadii','_toRadii','_fromYouOp','_toYouOp','_potAlpha','_fromData','_toData','_shattered','_shards','_scatterP','_scatterDur'].forEach(k => delete ds[k]);
          });
          activityChartInstance._yAnim = null;
          activityChartInstance.options.scales.y.max = undefined;
          updateChartTheme();
          if (typeof options.onDone === 'function') options.onDone();
        }
      };
      chartRetractRaf = requestAnimationFrame(step);
    } else if (typeof options.onDone === 'function') {
      options.onDone();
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
      plugins: [fluidGridPlugin, segmentRetractPlugin, scatterExitPlugin, pinnedYouPlugin],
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
            properties: ['borderWidth', 'radius'],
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
                return tooltipItems[0].dataIndex === 0 ? (isEst ? 'Est. Overall' : 'Overall') : tooltipItems[0].label;
              },
              label: (context) => {
                const ds = context.dataset;
                if (ds.isAvg) {
                  const parts = ['Overall Avg', 'War Avg', 'CG Avg', 'Raid Avg'];
                  return `${ds.avgScopeName || 'Clan'} ${parts[context.dataIndex] || 'Avg'}: ${context.parsed.y.toFixed(2)} pts`;
                }
                if (context.dataIndex === 0) {
                  return `${ds.label}: ${(ds.totalVal ?? 0).toFixed(2)} pts`;
                }
                if (context.parsed.y === 0) {
                  return `${ds.label}`;
                }
                if (context.dataIndex === 1 && !ds.isAvg && Number.isInteger(context.parsed.y)) {
                  return `${ds.label}: ${context.parsed.y} pts`;
                }
                return `${ds.label}: ${context.parsed.y.toFixed(2)} pts`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { maxRotation: 0, minRotation: 0, font: { size: 11 }, color: dark ? '#A1A1AA' : '#71717A' }
          },
          y: {
            beginAtZero: true,
            afterFit: (scale) => { scale.width = Math.max(scale.width, 42); },
            afterBuildTicks: (axis) => {
              const a = axis.chart._yAnim; if (!a) return;
              const n = Math.min(a.fromTicks.length, a.toTicks.length);
              axis.ticks = Array.from({ length: n }, (_, i) => ({ value: a.fromTicks[i] + (a.toTicks[i] - a.fromTicks[i]) * a.p }));
            },
            grid: { color: dark ? 'rgba(63, 63, 70, 0.55)' : 'rgba(228, 228, 231, 0.7)' },
            ticks: {
              precision: 0,
              callback: (v) => activityChartInstance?._yAnim ? Math.round(v) : (Number.isInteger(v) ? v : null),
              font: { size: 11 },
              color: dark ? '#A1A1AA' : '#71717A'
            }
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
