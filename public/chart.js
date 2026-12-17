const CHART_MODE_STORAGE_KEY = 'meteors_chart_mode';
const CHART_POTENTIAL_STORAGE_KEY = 'meteors_chart_potential';
let chartEstCache = { key: '', map: new Map() };
function getChartMode() { try { return localStorage.getItem(CHART_MODE_STORAGE_KEY) === 'estimate' ? 'estimate' : 'actual'; } catch (e) { return 'actual'; } }
function isPotentialEnabled() { try { return localStorage.getItem(CHART_POTENTIAL_STORAGE_KEY) !== 'false'; } catch (e) { return true; } }

function updatePotentialToggleUi(show) {
  const wrap = document.getElementById('chartPotentialToggleWrap'), btn = document.getElementById('chartPotentialToggleBtn'), knob = document.getElementById('chartPotentialKnob');
  if (wrap) {
    wrap.style.gridTemplateColumns = show ? '1fr' : '0fr'; wrap.style.opacity = show ? '1' : '0';
    wrap.style.marginLeft = show ? '6px' : '0px'; wrap.style.marginRight = show ? '4px' : '0px';
    wrap.style.pointerEvents = show ? 'auto' : 'none';
  }
  const on = isPotentialEnabled();
  if (btn) {
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    btn.className = on ? 'relative inline-flex items-center w-8 h-[18px] rounded-full bg-red-600 dark:bg-red-400 transition-colors duration-200 ease-out active:scale-95 shrink-0' : 'relative inline-flex items-center w-8 h-[18px] rounded-full bg-zinc-300 dark:bg-zinc-700 transition-colors duration-200 ease-out active:scale-95 shrink-0';
  }
  if (knob) knob.className = on ? 'inline-block w-3.5 h-3.5 rounded-full bg-white dark:bg-zinc-950 shadow-xs transition-transform duration-200 ease-out translate-x-[16px]' : 'inline-block w-3.5 h-3.5 rounded-full bg-white dark:bg-zinc-200 shadow-xs transition-transform duration-200 ease-out translate-x-[2px]';
  const flag = document.getElementById('chartPotentialFlag');
  if (flag) flag.className = on ? 'w-3 h-3 shrink-0 text-red-600 dark:text-red-400 transition-colors duration-200' : 'w-3 h-3 shrink-0 text-zinc-400 dark:text-zinc-500 transition-colors duration-200';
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
  const wrap = document.getElementById('chartModeWrap'), a = document.getElementById('chartModeActualBtn'), e = document.getElementById('chartModeEstBtn'), sub = document.getElementById('chartSubtitle');
  if (wrap) wrap.classList.toggle('hidden', !canEst);
  if (!a || !e) return;
  const mode = canEst ? getChartMode() : 'actual';
  const on = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs transition-colors duration-150 active:scale-95';
  const off = 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200 transition-colors duration-150 active:scale-95';
  a.className = mode === 'actual' ? on : off; e.className = mode === 'estimate' ? on : off;
  if (sub) sub.textContent = mode === 'estimate' ? 'Projected pace & potential target' : 'Interactive clan activity & pace';
}

function setPotBadgeVisible(show, potInfo, estTot) {
  const pb = document.getElementById('chartPotentialBadge');
  if (!pb) return false;
  if (pb._targetShown === undefined) pb._targetShown = !pb.classList.contains('hidden');
  const chg = show !== pb._targetShown;
  if (chg && pb._badgeAnim) { try { pb._badgeAnim.cancel(); } catch (e) {} pb._badgeAnim = null; pb.style.overflow = ''; }
  if (show) {
    pb.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:bg-red-400/15 dark:hover:bg-red-400/25 dark:text-red-400 active:scale-95 transition-colors duration-150 cursor-pointer';
    const pt = document.getElementById('chartPotentialBadgeText');
    if (pt && potInfo) pt.textContent = `Potential #${potInfo.rank} (${potInfo.points[3].toFixed(2)} pts)`;
    if (potInfo) renderPotentialPlan(potInfo, estTot);
    pb.classList.remove('hidden');
    if (chg) {
      pb._targetShown = true; pb.style.overflow = 'hidden';
      const cs = getComputedStyle(pb), w = pb.offsetWidth, pl = cs.paddingLeft, pr = cs.paddingRight;
      const anim = pb.animate([{ opacity: 0, transform: 'scale(0.86) translateX(-6px)', maxWidth: '0px', paddingLeft: '0px', paddingRight: '0px' }, { opacity: 1, transform: 'scale(1) translateX(0)', maxWidth: (w + 8) + 'px', paddingLeft: pl, paddingRight: pr }], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      pb._badgeAnim = anim; anim.onfinish = () => { if (pb._badgeAnim === anim) { pb._badgeAnim = null; pb.style.overflow = ''; } };
    }
    return chg;
  }
  setPotentialPlanOpen(false);
  if (pb._targetShown && !pb.classList.contains('hidden')) {
    pb._targetShown = false; pb.style.overflow = 'hidden';
    const cs = getComputedStyle(pb), w = pb.offsetWidth, pl = cs.paddingLeft, pr = cs.paddingRight;
    const anim = pb.animate([{ opacity: 1, transform: 'scale(1) translateX(0)', maxWidth: (w + 8) + 'px', paddingLeft: pl, paddingRight: pr }, { opacity: 0, transform: 'scale(0.86) translateX(-6px)', maxWidth: '0px', paddingLeft: '0px', paddingRight: '0px' }], { duration: 210, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' });
    pb._badgeAnim = anim; anim.onfinish = () => { if (pb._badgeAnim === anim) { pb._badgeAnim = null; pb.classList.add('hidden'); pb.style.overflow = ''; anim.cancel(); } };
    return true;
  }
  return false;
}

function setChartMode(mode) {
  const next = mode === 'estimate' ? 'estimate' : 'actual';
  if (next === getChartMode()) return;
  try { localStorage.setItem(CHART_MODE_STORAGE_KEY, next); } catch (e) {}
  if (next === 'actual') {
    setPotBadgeVisible(false);
    if (document.getElementById('chartPotentialToggleWrap')?.style.opacity === '1') updatePotentialToggleUi(false);
  }
  if (currentTab !== 'Overview') {
    const q = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';
    const src = document.getElementById('hideAltsToggle')?.checked ? currentRows.filter(p => !p.isAlt) : currentRows;
    renderActivityChart(src, q, { animate: true });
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
  const anyGain = Object.values(currentRaidWeekendDeltas || {}).some(v => v > 0), elig = players.filter(x => !x.isAlt);
  const warRates = ew > 0 ? players.filter(x => x.warPts > 0).map(x => Math.min(12, x.warPts / ew)).sort((a, b) => b - a) : [];
  const avgWar = warRates.length ? warRates.reduce((a, b) => a + b, 0) / warRates.length : 7;
  const topWar = warRates.length ? Math.min(12, Math.max(6, warRates.slice(0, 5).reduce((a, b) => a + b, 0) / Math.min(5, warRates.length))) : 9;
  const warPart = elig.length ? Math.min(0.95, Math.max(0.55, elig.filter(x => x.warPts > 0).length / elig.length)) : 0.65;
  const raidRates = er > 0 ? players.filter(x => x.raidPts > 0).map(x => Math.min(40, x.raidPts / er)).sort((a, b) => b - a) : [];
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
  const curW = b.ew > 0 ? Math.min(12, warA / b.ew) : 0, starEff = (p.warStars > 0) ? Math.min(2, Math.max(1, warA / p.warStars)) : 1.75;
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

function _hashKey(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function _getTowerPositions(players) {
  const arr = players.map(p => { const key = `${p.tag}|${p.name}`; return { key, h: _hashKey(key) }; }).sort((a, b) => a.h - b.h || a.key.localeCompare(b.key));
  const n = Math.max(1, arr.length), map = new Map();
  arr.forEach((item, idx) => { map.set(item.key, Number((6 + ((idx + ((item.h % 440) / 1000) + 0.28) / n) * 88).toFixed(2))); });
  return map;
}

const towerAndFlagPlugin = {
  id: 'towerAndFlag',
  beforeDatasetsDraw(chart) {
    const ca = chart.chartArea, yScale = chart.scales?.y;
    if (!ca || !yScale) return;
    const ctx = chart.ctx, dark = isDarkMode(), cfg = chart.$skylineMeta;
    if (!cfg) return;

    if (cfg.hoverIdx >= 0 && typeof cfg.crossX === 'number') {
      const hBar = chart.getDatasetMeta(0)?.data?.[cfg.hoverIdx];
      if (hBar) {
        const bw = Math.max(6, (hBar.width || 8) + 4);
        ctx.save();
        ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.045)';
        ctx.fillRect(cfg.crossX - bw / 2, ca.top + 32, bw, ca.bottom - ca.top - 32);
        ctx.strokeStyle = dark ? 'rgba(228, 228, 231, 0.45)' : 'rgba(63, 63, 70, 0.35)';
        ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(cfg.crossX, ca.top + 32); ctx.lineTo(cfg.crossX, ca.bottom); ctx.stroke();
        ctx.restore();
      }
    }

    if (cfg.youIdx >= 0) {
      const bar = chart.getDatasetMeta(0)?.data?.[cfg.youIdx];
      if (bar && !isNaN(bar.x)) {
        const bw = Math.max(4, bar.width || 8), topY = Math.max(ca.top, yScale.getPixelForValue(cfg.youTotal));
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.85)' : 'rgba(37, 99, 235, 0.85)';
        ctx.lineWidth = 1.6;
        const rx = bar.x - bw / 2 - 2, rw = bw + 4, rh = ca.bottom - topY + 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(rx, topY - 2, rw, rh, 5); else ctx.rect(rx, topY - 2, rw, rh);
        ctx.stroke();
        ctx.restore();
      }
    }
  },
  afterDatasetsDraw(chart) {
    const ca = chart.chartArea, yScale = chart.scales?.y; if (!ca || !yScale) return;
    const ctx = chart.ctx, dark = isDarkMode(), cfg = chart.$skylineMeta || {};

    // Top-right TradingView / Vercel inline HUD readout
    ctx.save();
    const hIt = (cfg.hoverIdx >= 0 && cfg.shown?.[cfg.hoverIdx]) ? cfg.shown[cfg.hoverIdx] : null;
    if (hIt) {
      const isYou = cfg.hoverIdx === cfg.youIdx;
      const line1 = `#${cfg.hoverIdx + 1} ${hIt.pl.name}${isYou ? ' (You)' : ''}  •  ${hIt.total.toFixed(2)} pts`;
      const estTxt = cfg.isEst ? `  (Act ${hIt.actual.toFixed(1)})` : '';
      const potTxt = (isYou && cfg.potShown) ? `  •  Pot ${cfg.potY.toFixed(1)}` : '';
      const line2 = `W ${hIt.warA.toFixed(1)}  •  CG ${hIt.cgA.toFixed(1)}  •  R ${hIt.raidA.toFixed(1)}${estTxt}${potTxt}`;
      ctx.font = '700 10.5px Inter, sans-serif';
      const w1 = ctx.measureText(line1).width;
      ctx.font = '600 9.5px ui-monospace, monospace';
      const w2 = ctx.measureText(line2).width;
      const bw = Math.min(ca.right - ca.left - 4, Math.max(w1, w2) + 16), bh = 30;
      const bx = ca.right - bw, by = ca.top;
      ctx.fillStyle = dark ? 'rgba(24, 24, 27, 0.88)' : 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = dark ? 'rgba(63, 63, 70, 0.8)' : 'rgba(228, 228, 231, 0.95)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8); else ctx.rect(bx, by, bw, bh);
      ctx.fill(); ctx.stroke();
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.font = '700 10.5px Inter, sans-serif';
      ctx.fillStyle = isYou ? (dark ? '#38BDF8' : '#2563EB') : (dark ? '#F4F4F5' : '#18181B');
      ctx.fillText(line1, ca.right - 8, by + 10);
      ctx.font = '600 9.5px ui-monospace, monospace';
      ctx.fillStyle = dark ? '#A1A1AA' : '#52525B';
      ctx.fillText(line2, ca.right - 8, by + 21.5);
    } else {
      ctx.font = '500 9.5px Inter, sans-serif';
      ctx.fillStyle = dark ? 'rgba(161, 161, 170, 0.7)' : 'rgba(113, 113, 122, 0.75)';
      ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillText('Tap or slide to inspect', ca.right - 2, ca.top + 2);
    }
    ctx.restore();

    if (typeof cfg.avgVal === 'number') {
      const ay = yScale.getPixelForValue(cfg.avgVal);
      if (!isNaN(ay) && ay >= ca.top && ay <= ca.bottom) {
        ctx.save(); ctx.strokeStyle = dark ? '#84CC16' : '#65A30D';
        ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(ca.left, ay); ctx.lineTo(ca.right, ay); ctx.stroke();
        ctx.setLineDash([]); ctx.font = '700 9.5px Inter, sans-serif';
        const lbl = `${cfg.avgShort || 'Avg'} ${cfg.avgVal.toFixed(1)}`, tw = ctx.measureText(lbl).width + 10, th = 14;
        const tx = ca.right - tw - 2, ty = Math.max(ca.top + 34, Math.min(ca.bottom - th - 2, ay - th - 4));
        ctx.fillStyle = dark ? 'rgba(132, 204, 22, 0.20)' : 'rgba(101, 163, 13, 0.14)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(tx, ty, tw, th, 5); else ctx.rect(tx, ty, tw, th);
        ctx.fill();
        ctx.fillStyle = dark ? '#A3E635' : '#4D7C0F'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(lbl, tx + tw / 2, ty + th / 2 + 0.5);
        ctx.restore();
      }
    }

    if (cfg.leaderTotal > 0) {
      const lBar = chart.getDatasetMeta(0)?.data?.[0];
      if (lBar && !isNaN(lBar.x)) {
        const ly = Math.max(ca.top + 5, yScale.getPixelForValue(cfg.leaderTotal) - 6);
        ctx.save(); ctx.fillStyle = dark ? '#F59E0B' : '#D97706';
        ctx.beginPath(); ctx.arc(lBar.x, ly, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    let hasFlag = false;
    if (cfg.youIdx >= 0) {
      const yBar = chart.getDatasetMeta(0)?.data?.[cfg.youIdx];
      if (yBar && !isNaN(yBar.x)) {
        const barTop = yScale.getPixelForValue(cfg.youTotal);
        if (cfg.potShown && cfg.potY > cfg.youTotal) {
          hasFlag = true;
          const potPxY = Math.max(ca.top + 14, yScale.getPixelForValue(cfg.potY)), red = dark ? '#F87171' : '#DC2626';
          const glow = dark ? 'rgba(248, 113, 113, 0.24)' : 'rgba(220, 38, 38, 0.16)';
          ctx.save();
          ctx.strokeStyle = glow; ctx.lineWidth = 1.1; ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(ca.left, potPxY); ctx.lineTo(ca.right, potPxY); ctx.stroke();
          ctx.strokeStyle = red; ctx.lineWidth = 1.8; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(yBar.x, barTop); ctx.lineTo(yBar.x, potPxY); ctx.stroke();
          ctx.setLineDash([]); ctx.fillStyle = red; ctx.lineWidth = 2; ctx.lineCap = 'round';
          const dir = yBar.x > ca.right - 20 ? -1 : 1;
          ctx.beginPath(); ctx.moveTo(yBar.x, potPxY + 4); ctx.lineTo(yBar.x, potPxY - 11); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(yBar.x, potPxY - 11); ctx.lineTo(yBar.x + dir * 13, potPxY - 8); ctx.lineTo(yBar.x + dir * 10, potPxY - 5); ctx.lineTo(yBar.x + dir * 13, potPxY - 2); ctx.lineTo(yBar.x, potPxY - 2); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.save(); ctx.font = '700 10px Inter, sans-serif';
        const pw = ctx.measureText('You!').width + 10, ph = 16;
        const px = Math.max(ca.left + 2, Math.min(ca.right - pw - 2, yBar.x - pw / 2));
        const py = hasFlag ? Math.min(ca.bottom - ph - 3, Math.max(ca.top + 20, barTop + 5)) : Math.max(ca.top + 2, barTop - ph - 5);
        ctx.fillStyle = dark ? '#38BDF8' : '#2563EB';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 5.5); else ctx.rect(px, py, pw, ph);
        ctx.fill();
        ctx.fillStyle = dark ? '#09090B' : '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('You!', px + pw / 2, py + ph / 2 + 0.5);
        ctx.restore();
      }
    }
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
  const box = document.getElementById('chartPotentialPlan')?.querySelector('.rounded-xl');
  if (box) box.className = 'mt-3 rounded-xl bg-red-500/10 border border-red-500/20 dark:bg-red-400/10 dark:border-red-400/20 p-2.5 sm:p-3 space-y-2';
  const ttl = document.getElementById('chartPotentialPlanTitle'), sub = document.getElementById('chartPotentialPlanSub');
  if (ttl) { ttl.className = 'text-[11px] font-bold text-red-700 dark:text-red-400'; ttl.textContent = `Target for Potential #${potInfo.rank} (${potInfo.points[3].toFixed(2)} pts)`; }
  const diff = Number((potInfo.points[3] - estTot).toFixed(2));
  if (sub) { sub.className = 'text-[10px] font-mono text-red-600/80 dark:text-red-400/80'; sub.textContent = diff > 0 ? `+${diff.toFixed(2)} vs Est.` : ''; }
  const items = [['Regular Wars', `${pl.wTot} pts`, pl.remWars > 0 && pl.wTot > pl.warA ? `+${pl.wTot - pl.warA} (~${pl.tgtW}/war)` : 'Current pace'], ['Clan Games', `${Number(pl.cgTot.toFixed(2))} pts`, pl.cgTot > pl.cgA ? `${Math.round(pl.cgTot * 100).toLocaleString()} CG` : 'Done'], ['Capital Raids', `${pl.rTot.toFixed(2)} pts`, pl.remWknds > 0 && pl.goldPerWknd > 0 ? `~${pl.goldPerWknd.toLocaleString()}/wknd` : 'Current pace']];
  g.innerHTML = items.map(([k, v, u]) => `<div class="rounded-lg bg-white/80 dark:bg-zinc-900/75 px-2 py-1.5"><div class="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">${k}</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100">${v}</div><div class="text-[10px] font-mono text-red-600 dark:text-red-400 truncate">${u}</div></div>`).join('');
}
function updateChartTheme() {
  if (!activityChartInstance) return;
  const dark = isDarkMode(), cfg = activityChartInstance.$skylineMeta;
  if (cfg) {
    const cols = _skylineBarColors(cfg.shown, cfg.matchMap, dark, cfg.youIdx);
    activityChartInstance.data.datasets[0].backgroundColor = cols.solid;
    if (activityChartInstance.data.datasets[1]) {
      activityChartInstance.data.datasets[1].backgroundColor = cols.estBg;
      activityChartInstance.data.datasets[1].borderColor = cols.estBd;
    }
  }
  const opts = activityChartInstance.options;
  opts.scales.y.ticks.color = dark ? '#A1A1AA' : '#71717A';
  opts.scales.y.grid.color = dark ? 'rgba(63, 63, 70, 0.45)' : 'rgba(228, 228, 231, 0.65)';
  activityChartInstance.update('none');
}
let _chartAnimRaf = 0;
let _crossRaf = 0;

function _niceSkylineScale(v) {
  const raw = Math.max(10, Number(v || 0) * 1.16);
  const steps = [10, 20, 25, 40, 50, 100];
  const step = steps.find(s => raw / s <= 5) || Math.ceil(raw / 5 / 50) * 50;
  return { max: Math.ceil(raw / step) * step, step };
}

function _skylineBarColors(shown, matchMap, dark, youIdx) {
  const pal = getChartMatchPalette(dark), hasSearch = matchMap.size > 0;
  const solid = [], estBg = [], estBd = [];
  shown.forEach((it, i) => {
    const m = matchMap.get(it.key), isYou = i === youIdx, isTop = i === 0;
    const dim = hasSearch && !m;
    if (m) {
      const c = pal[(m.index || 0) % pal.length];
      solid.push(c); estBg.push(hexToRgba(c, 0.30)); estBd.push(c);
    } else if (isYou) {
      const c = dark ? '#38BDF8' : '#2563EB';
      solid.push(dim ? hexToRgba(c, 0.25) : c);
      estBg.push(hexToRgba(c, dim ? 0.08 : 0.28)); estBd.push(c);
    } else if (isTop) {
      const c = dark ? '#F59E0B' : '#D97706';
      solid.push(dim ? hexToRgba(c, 0.25) : c);
      estBg.push(hexToRgba(c, dim ? 0.08 : 0.28)); estBd.push(c);
    } else {
      solid.push(dark ? `rgba(148, 163, 184, ${dim ? 0.10 : 0.32})` : `rgba(59, 130, 246, ${dim ? 0.08 : 0.25})`);
      estBg.push(dark ? `rgba(56, 189, 248, ${dim ? 0.05 : 0.16})` : `rgba(37, 99, 235, ${dim ? 0.04 : 0.12})`);
      estBd.push(dark ? 'rgba(56, 189, 248, 0.55)' : 'rgba(37, 99, 235, 0.45)');
    }
  });
  return { solid, estBg, estBd };
}

function _buildTowerChartData(players, searchQuery, dark, canEst, isEst, scope) {
  const estMap = canEst ? getEstimateMap(players) : new Map();
  const matchMap = typeof getSearchMatchColorMap === 'function' ? getSearchMatchColorMap(players, searchQuery, dark) : new Map();
  const pinned = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;

  const ranked = players.map(pl => {
    const key = `${pl.tag}|${pl.name}`, est = estMap.get(key);
    const warA = Number(pl.warPts || 0), cgA = Number(pl.cgPts || 0), raidA = Number(pl.raidPts || 0), actual = Number(pl.totalPts || 0);
    const estTot = isEst && est ? est[3] : actual;
    const estGain = isEst ? Math.max(0, Number((estTot - actual).toFixed(2))) : 0;
    const total = Number((actual + estGain).toFixed(2));
    return { pl, key, warA, cgA, raidA, estGain, actual, total };
  }).filter(it => it.total > 0).sort((a, b) => b.total - a.total || b.warA - a.warA || a.pl.name.localeCompare(b.pl.name));
  if (!ranked.length) return null;

  const shown = scope === 'top10' ? ranked.slice(0, 10) : ranked;
  const youIdx = shown.findIndex(it => Boolean(pinned && typeof isSamePlayer === 'function' && isSamePlayer(it.pl, pinned)));
  const cols = _skylineBarColors(shown, matchMap, dark, youIdx);
  const rad = shown.length <= 14 ? 5 : 3;

  const datasets = [
    { label: 'Actual', data: shown.map(it => it.actual), backgroundColor: cols.solid, borderRadius: isEst ? 0 : { topLeft: rad, topRight: rad }, borderSkipped: 'bottom', stack: 's' },
    { label: 'Est. Gain', data: shown.map(it => it.estGain), backgroundColor: cols.estBg, borderColor: cols.estBd, borderWidth: isEst ? 1.2 : 0, borderRadius: { topLeft: rad, topRight: rad }, borderSkipped: 'bottom', stack: 's' }
  ];

  const youItem = youIdx >= 0 ? shown[youIdx] : null;
  const potInfo = (isEst && youItem) ? getPinnedPotential(youItem.pl, players, estMap) : null;
  const hasPot = Boolean(potInfo && potInfo.points[3] > youItem.total);
  updatePotentialToggleUi(hasPot);
  const potShown = hasPot && isPotentialEnabled();
  if (potShown) setPotBadgeVisible(true, potInfo, youItem.total);
  else setPotBadgeVisible(false);

  const avgVal = Number((shown.reduce((s, it) => s + it.total, 0) / shown.length).toFixed(2));
  const maxVal = Math.max(avgVal, ...shown.map(it => it.total), potShown ? potInfo.points[3] : 0);
  const scale = _niceSkylineScale(maxVal);

  const meta = {
    shown, ranked, matchMap, isEst, avgVal, avgShort: scope === 'top10' ? 'Top 10 Avg' : 'Avg',
    youIdx, youTotal: youItem ? youItem.total : 0, leaderTotal: shown[0].total,
    potShown, potY: potShown ? potInfo.points[3] : 0, potInfo, hoverIdx: -1, crossX: null
  };
  return { labels: shown.map(it => it.key), datasets, yMax: scale.max, yStep: scale.step, meta };
}
function _glideCrosshair(chart, idx) {
  const cfg = chart.$skylineMeta;
  if (!cfg) return;
  if (_crossRaf) { cancelAnimationFrame(_crossRaf); _crossRaf = 0; }
  cfg.hoverIdx = idx;
  if (idx < 0) { cfg.crossX = null; chart.draw(); return; }
  const bar = chart.getDatasetMeta(0)?.data?.[idx];
  if (!bar || isNaN(bar.x)) return;
  if (typeof cfg.crossX !== 'number') { cfg.crossX = bar.x; chart.draw(); return; }
  const step = () => {
    if (activityChartInstance !== chart || cfg.hoverIdx !== idx) return;
    const tx = chart.getDatasetMeta(0)?.data?.[idx]?.x;
    if (typeof tx !== 'number') return;
    const dx = tx - cfg.crossX;
    if (Math.abs(dx) < 0.4) { cfg.crossX = tx; _crossRaf = 0; chart.draw(); return; }
    cfg.crossX += dx * 0.34;
    chart.draw();
    _crossRaf = requestAnimationFrame(step);
  };
  _crossRaf = requestAnimationFrame(step);
}

function renderActivityChart(players, searchQuery, opts = {}) {
  const card = document.getElementById('activityChartCard'), canvas = document.getElementById('activityLineChart');
  if (!card || !canvas) return;
  if (_chartAnimRaf) { cancelAnimationFrame(_chartAnimRaf); _chartAnimRaf = 0; }
  if (_crossRaf) { cancelAnimationFrame(_crossRaf); _crossRaf = 0; }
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
    if (built.meta.matchMap.size > 0) { hb.textContent = `${built.meta.matchMap.size} Match${built.meta.matchMap.size > 1 ? 'es' : ''}`; hb.classList.remove('hidden'); }
    else if (built.meta.ranked[0]) { hb.textContent = `Leading: ${built.meta.ranked[0].pl.name}`; hb.classList.remove('hidden'); }
    else hb.classList.add('hidden');
  }

  const shouldAnim = Boolean(opts && (opts.animate || opts.animateScope));
  const wasExisting = Boolean(activityChartInstance);
  let oldStacks = new Map(), oldAvg = 0, oldPotY = 0, oldYMax = built.yMax;

  if (wasExisting) {
    const ch = activityChartInstance;
    (ch.data.labels || []).forEach((k, i) => oldStacks.set(k, [0, 1].map(d => ch.data.datasets[d]?.data?.[i] ?? 0)));
    oldAvg = ch.$skylineMeta?.avgVal ?? built.meta.avgVal;
    oldPotY = ch.$skylineMeta?.potShown ? ch.$skylineMeta.potY : (ch.$skylineMeta?.youTotal ?? 0);
    oldYMax = ch.scales?.y?.max || built.yMax;
  } else {
    activityChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'bar', data: { labels: built.labels, datasets: built.datasets }, plugins: [towerAndFlagPlugin],
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 0 },
        barPercentage: 0.80, categoryPercentage: 0.88,
        events: ['mousemove', 'mouseout', 'click', 'touchstart', 'touchmove'],
        interaction: { mode: 'index', intersect: false },
        onHover(evt, _els, chart) {
          if (evt.type === 'mouseout') { _glideCrosshair(chart, -1); return; }
          const pts = chart.getElementsAtEventForMode(evt, 'index', { intersect: false }, false);
          const nextIdx = pts.length ? pts[0].index : -1;
          if (chart.$skylineMeta && chart.$skylineMeta.hoverIdx !== nextIdx) _glideCrosshair(chart, nextIdx);
        },
        scales: {
          x: { stacked: true, display: false },
          y: { stacked: true, beginAtZero: true, min: 0, max: built.yMax, border: { display: false },
            afterFit(axis) { axis.width = Math.max(axis.width, 34); },
            grid: { color: dark ? 'rgba(63, 63, 70, 0.45)' : 'rgba(228, 228, 231, 0.65)' },
            ticks: { stepSize: built.yStep, precision: 0, includeBounds: false, color: dark ? '#A1A1AA' : '#71717A', font: { size: 10 }, callback: v => Number.isInteger(v) ? v : '' } }
        },
        plugins: { legend: { display: false }, tooltip: { enabled: false } }
      }
    });
  }

  const ch = activityChartInstance;
  const targets = built.datasets.map(d => [...d.data]);
  ch.data.labels = built.labels;
  ch.data.datasets = built.datasets;
  ch.options.scales.y.ticks.stepSize = built.yStep;
  ch.$skylineMeta = { ...built.meta };

  if (!shouldAnim) { ch.options.scales.y.max = built.yMax; ch.update('none'); return; }

  const n = built.labels.length;
  const timings = built.labels.map((k, i) => ({
    s: oldStacks.get(k) || [0, 0],
    dly: n <= 1 ? 0 : Math.round((i / (n - 1)) * 180), span: 360
  }));

  if (!wasExisting) {
    [0, 1].forEach(d => ch.data.datasets[d].data.fill(0));
    ch.$skylineMeta.avgVal = 0; ch.$skylineMeta.youTotal = 0; ch.$skylineMeta.leaderTotal = 0; ch.$skylineMeta.potY = 0;
    ch.update('none');
  }

  const ease = x => 1 - Math.pow(1 - x, 3);
  let t0 = 0;
  const dur = 560;
  const step = (now) => {
    if (activityChartInstance !== ch) return;
    if (!t0) t0 = now;
    const elapsed = now - t0, p = Math.min(1, elapsed / dur), e = ease(p);
    for (let i = 0; i < n; i++) {
      const tm = timings[i], tp = Math.max(0, Math.min(1, (elapsed - tm.dly) / tm.span)), te = ease(tp);
      for (let d = 0; d < 2; d++) ch.data.datasets[d].data[i] = tm.s[d] + (targets[d][i] - tm.s[d]) * te;
    }
    const m = ch.$skylineMeta, tm0 = built.meta;
    m.avgVal = oldAvg + (tm0.avgVal - oldAvg) * e;
    const l0 = timings[0] ? (timings[0].s[0] + timings[0].s[1]) : 0;
    m.leaderTotal = l0 + (tm0.leaderTotal - l0) * e;
    if (m.youIdx >= 0) m.youTotal = ch.data.datasets[0].data[m.youIdx] + ch.data.datasets[1].data[m.youIdx];
    if (m.potShown) m.potY = (wasExisting ? oldPotY : 0) + (tm0.potY - (wasExisting ? oldPotY : 0)) * e;
    ch.options.scales.y.max = Math.max(10, oldYMax + (built.yMax - oldYMax) * e);
    ch.update('none');
    if (p < 1) _chartAnimRaf = requestAnimationFrame(step);
    else { _chartAnimRaf = 0; ch.$skylineMeta = { ...tm0 }; ch.options.scales.y.max = built.yMax; ch.update('none'); }
  };
  _chartAnimRaf = requestAnimationFrame(step);
}
