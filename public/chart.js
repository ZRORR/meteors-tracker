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
  if (sub) sub.textContent = mode === 'estimate' ? 'Projected mountain & potential target' : 'Clan activity curve & average pace';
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
    const ca = chart.chartArea, yScale = chart.scales?.y, xScale = chart.scales?.x;
    if (!ca || !yScale || !xScale) return;
    const ctx = chart.ctx, dark = isDarkMode();

    const aIdx = chart.data.datasets.findIndex(d => d.isAvg);
    if (aIdx !== -1) {
      const avgYVal = chart.data.datasets[aIdx]?.data?.[0]?.y;
      if (typeof avgYVal === 'number') {
        const ay = yScale.getPixelForValue(avgYVal);
        if (!isNaN(ay) && ay >= ca.top && ay <= ca.bottom) {
          ctx.save(); ctx.strokeStyle = dark ? '#84CC16' : '#65A30D';
          ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.moveTo(ca.left, ay); ctx.lineTo(ca.right, ay); ctx.stroke();
          ctx.restore();
        }
      }
    }

    const pIdx = chart.data.datasets.findIndex(d => d.isPotential);
    if (pIdx !== -1) {
      const potPt = chart.getDatasetMeta(pIdx)?.data?.[0], raw = chart.data.datasets[pIdx]?.data?.[0];
      if (potPt && raw && !isNaN(potPt.x) && !isNaN(potPt.y)) {
        const red = dark ? '#F87171' : '#DC2626', glow = dark ? 'rgba(248, 113, 113, 0.24)' : 'rgba(220, 38, 38, 0.16)';
        const fromY = typeof raw.fromY === 'number' ? Math.min(ca.bottom, yScale.getPixelForValue(raw.fromY)) : ca.bottom;
        ctx.save();
        ctx.strokeStyle = glow; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(ca.left, potPt.y); ctx.lineTo(ca.right, potPt.y); ctx.stroke();
        ctx.strokeStyle = glow; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(potPt.x, fromY); ctx.lineTo(potPt.x, potPt.y); ctx.stroke();
        ctx.strokeStyle = red; ctx.lineWidth = 1.8; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(potPt.x, fromY); ctx.lineTo(potPt.x, potPt.y); ctx.stroke();
        ctx.restore();
      }
    }
  },
  afterDatasetsDraw(chart) {
    const ca = chart.chartArea, yScale = chart.scales?.y; if (!ca || !yScale) return;
    const ctx = chart.ctx, dark = isDarkMode();

    const aIdx = chart.data.datasets.findIndex(d => d.isAvg);
    if (aIdx !== -1) {
      const avgVal = chart.data.datasets[aIdx]?.data?.[0]?.y;
      if (typeof avgVal === 'number') {
        const ay = yScale.getPixelForValue(avgVal);
        if (!isNaN(ay)) {
          const lbl = `${chart.data.datasets[aIdx].avgShort || 'Avg'} ${avgVal.toFixed(1)}`;
          ctx.save(); ctx.font = '700 9.5px Inter, sans-serif';
          const tw = ctx.measureText(lbl).width + 10, th = 14;
          const tx = ca.left + 4, ty = Math.max(ca.top + 2, Math.min(ca.bottom - th - 2, ay - th - 4));
          ctx.fillStyle = dark ? 'rgba(132, 204, 22, 0.18)' : 'rgba(101, 163, 13, 0.14)';
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(tx, ty, tw, th, 5); else ctx.rect(tx, ty, tw, th);
          ctx.fill();
          ctx.fillStyle = dark ? '#A3E635' : '#4D7C0F';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(lbl, tx + tw / 2, ty + th / 2 + 0.5);
          ctx.restore();
        }
      }
    }

    const tIdx = chart.data.datasets.findIndex(d => d.isTowers);
    if (tIdx !== -1) {
      const ds = chart.data.datasets[tIdx], youIdx = ds.data.findIndex(d => d.showYouBadge);
      if (youIdx !== -1) {
        const pt = chart.getDatasetMeta(tIdx)?.data?.[youIdx];
        if (pt && !isNaN(pt.x) && !isNaN(pt.y)) {
          ctx.save();
          ctx.fillStyle = dark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(37, 99, 235, 0.16)';
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.font = '700 10.5px Inter, sans-serif';
          const pw = ctx.measureText('You!').width + 11, ph = 17;
          const px = Math.max(ca.left + 2, Math.min(ca.right - pw - 2, pt.x - pw / 2));
          const py = pt.y + ph + 11 <= ca.bottom ? pt.y + 9 : Math.max(ca.top + 2, pt.y - ph - 9);
          ctx.fillStyle = dark ? '#38BDF8' : '#2563EB';
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 6); else ctx.rect(px, py, pw, ph);
          ctx.fill();
          ctx.fillStyle = dark ? '#09090B' : '#FFFFFF';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('You!', px + pw / 2, py + ph / 2 + 0.5);
          ctx.restore();
        }
      }
    }

    const pIdx = chart.data.datasets.findIndex(d => d.isPotential);
    if (pIdx !== -1) {
      const potPt = chart.getDatasetMeta(pIdx)?.data?.[0];
      if (potPt && !isNaN(potPt.x) && !isNaN(potPt.y)) {
        const red = dark ? '#F87171' : '#DC2626';
        const px = potPt.x, py = Math.max(ca.top + 13, potPt.y), dir = px > ca.right - 20 ? -1 : 1;
        ctx.save(); ctx.strokeStyle = red; ctx.fillStyle = red; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px, py + 5); ctx.lineTo(px, py - 11); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, py - 11); ctx.lineTo(px + dir * 13, py - 8); ctx.lineTo(px + dir * 10, py - 5); ctx.lineTo(px + dir * 13, py - 2); ctx.lineTo(px, py - 2); ctx.closePath(); ctx.fill();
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
  const dark = isDarkMode(), pal = getChartMatchPalette(dark);
  activityChartInstance.data.datasets.forEach(ds => {
    if (ds.isTowers) {
      ds.borderColor = dark ? '#38BDF8' : '#2563EB';
      const cols = ds.data.map(pt => pt.isMatch ? pal[(pt.matchIndex || 0) % pal.length]
        : (pt.isPinned ? (dark ? '#38BDF8' : '#2563EB') : (pt.isLeader ? (dark ? '#F59E0B' : '#D97706')
        : (dark ? '#38BDF8' : '#2563EB'))));
      ds.pointBackgroundColor = cols; ds.pointBorderColor = cols;
    } else if (ds.isPotential) { const red = dark ? '#F87171' : '#DC2626'; ds.borderColor = red; ds.backgroundColor = red; ds.pointBackgroundColor = red; }
    else if (ds.isAvg) { const lime = dark ? '#84CC16' : '#65A30D'; ds.borderColor = lime; ds.backgroundColor = lime; }
  });
  const opts = activityChartInstance.options;
  opts.plugins.tooltip.backgroundColor = dark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(24, 24, 27, 0.90)';
  opts.plugins.tooltip.borderColor = dark ? 'rgba(63, 63, 70, 0.9)' : 'transparent';
  opts.plugins.tooltip.borderWidth = dark ? 1 : 0;
  opts.scales.y.ticks.color = dark ? '#A1A1AA' : '#71717A';
  opts.scales.y.grid.color = dark ? 'rgba(63, 63, 70, 0.45)' : 'rgba(228, 228, 231, 0.65)';
  activityChartInstance.update('none');
}
let _chartAnimRaf = 0;

function _niceMountainScale(v) {
  const raw = Math.max(10, Number(v || 0) * 1.14);
  const steps = [10, 20, 25, 40, 50, 100];
  const step = steps.find(s => raw / s <= 5) || Math.ceil(raw / 5 / 50) * 50;
  return { max: Math.ceil(raw / step) * step, step };
}

function _buildTowerChartData(players, searchQuery, dark, canEst, isEst, scope) {
  const estMap = canEst ? getEstimateMap(players) : new Map();
  const matchMap = typeof getSearchMatchColorMap === 'function' ? getSearchMatchColorMap(players, searchQuery, dark) : new Map();
  const pal = getChartMatchPalette(dark), pinned = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;

  const ranked = players.map(pl => {
    const key = `${pl.tag}|${pl.name}`, est = estMap.get(key);
    const warPts = isEst && est ? est[1] : Number(pl.warPts || 0);
    const cgPts = isEst && est ? Number((est[2] - est[1]).toFixed(2)) : Number(pl.cgPts || 0);
    const raidPts = isEst && est ? Number((est[3] - est[2]).toFixed(2)) : Number(pl.raidPts || 0);
    const y = isEst && est ? est[3] : Number(pl.totalPts || 0);
    return { pl, key, warPts, cgPts, raidPts, y, actualTotal: Number(pl.totalPts || 0) };
  }).filter(it => it.y > 0).sort((a, b) => b.y - a.y || b.warPts - a.warPts || a.pl.name.localeCompare(b.pl.name));
  if (!ranked.length) return null;

  const leaderKey = ranked[0].key;
  const shown = scope === 'top10' ? ranked.slice(0, 10) : ranked;
  const ascending = [...shown].reverse();
  const n = ascending.length;

  const wavePts = ascending.map((it, i) => {
    const rank = shown.length - i, m = matchMap.get(it.key);
    const isPinned = Boolean(pinned && typeof isSamePlayer === 'function' && isSamePlayer(it.pl, pinned));
    const x = n === 1 ? 50 : Number((4 + (i / (n - 1)) * 92).toFixed(2));
    return {
      x, y: it.y, name: it.pl.name, tag: it.pl.tag, rank,
      warPts: it.warPts, cgPts: it.cgPts, raidPts: it.raidPts, actualTotal: it.actualTotal,
      isMatch: Boolean(m), matchIndex: m ? m.index : 0, isPinned, isLeader: it.key === leaderKey, showYouBadge: isPinned
    };
  });

  const accent = dark ? '#38BDF8' : '#2563EB';
  const ptCols = wavePts.map(pt => pt.isMatch ? pal[(pt.matchIndex || 0) % pal.length]
    : (pt.isPinned ? accent : (pt.isLeader ? (dark ? '#F59E0B' : '#D97706') : accent)));
  const avgVal = Number((wavePts.reduce((s, pt) => s + pt.y, 0) / n).toFixed(2));
  const lime = dark ? '#84CC16' : '#65A30D';

  const datasets = [
    {
      type: 'line', label: isEst ? 'Est. Total' : 'Total Points', isTowers: true, isEst, data: wavePts,
      borderColor: accent, borderWidth: 2.2, tension: 0.36, fill: true,
      backgroundColor: (ctx) => {
        const { chart } = ctx, ca = chart.chartArea;
        if (!ca) return 'transparent';
        const d = isDarkMode(), g = chart.ctx.createLinearGradient(0, ca.top, 0, ca.bottom);
        g.addColorStop(0, d ? 'rgba(56, 189, 248, 0.28)' : 'rgba(37, 99, 235, 0.22)');
        g.addColorStop(1, d ? 'rgba(56, 189, 248, 0.01)' : 'rgba(37, 99, 235, 0.01)');
        return g;
      },
      pointBackgroundColor: ptCols, pointBorderColor: ptCols,
      pointRadius: wavePts.map(pt => (pt.isMatch || pt.isPinned || pt.isLeader) ? 5.2 : 0),
      pointHoverRadius: 5.5, pointHitRadius: 14, order: 2
    },
    {
      type: 'scatter', label: scope === 'top10' ? 'Top 10 Avg' : 'Clan Avg',
      avgShort: scope === 'top10' ? 'Top 10 Avg' : 'Avg', isAvg: true,
      data: [{ x: 50, y: avgVal }], borderColor: lime, backgroundColor: lime,
      pointRadius: 0, pointHoverRadius: 0, pointHitRadius: 0, order: 1
    }
  ];

  const youPt = wavePts.find(pt => pt.isPinned);
  const youItem = youPt ? shown.find(it => it.key === `${youPt.tag}|${youPt.name}`) : null;
  const potInfo = (isEst && youItem) ? getPinnedPotential(youItem.pl, players, estMap) : null;
  const hasPot = Boolean(potInfo && potInfo.points[3] > youPt.y);
  updatePotentialToggleUi(hasPot);
  const potShown = hasPot && isPotentialEnabled();
  if (potShown) {
    const red = dark ? '#F87171' : '#DC2626';
    datasets.push({
      type: 'scatter', label: 'Potential', isPotential: true,
      data: [{ x: youPt.x, y: potInfo.points[3], fromY: youPt.y, potInfo }],
      borderColor: red, backgroundColor: red, pointBackgroundColor: red, pointBorderColor: red,
      pointRadius: 0, pointHoverRadius: 5, pointHitRadius: 14, order: 0
    });
    setPotBadgeVisible(true, potInfo, youPt.y);
  } else setPotBadgeVisible(false);

  const scale = _niceMountainScale(Math.max(avgVal, ...wavePts.map(pt => pt.y), potShown ? potInfo.points[3] : 0));
  return { datasets, ranked, matchMap, yMax: scale.max, yStep: scale.step };
}
function renderActivityChart(players, searchQuery, opts = {}) {
  const card = document.getElementById('activityChartCard'), canvas = document.getElementById('activityLineChart');
  if (!card || !canvas) return;
  if (_chartAnimRaf) { cancelAnimationFrame(_chartAnimRaf); _chartAnimRaf = 0; }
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

  const shouldAnim = Boolean(opts && (opts.animate || opts.animateScope));
  const wasExisting = Boolean(activityChartInstance);
  let oldMap = new Map(), oldAvg = 0, oldPot = null, oldYMax = built.yMax;

  if (wasExisting) {
    const ch = activityChartInstance;
    oldMap = new Map((ch.data.datasets.find(d => d.isTowers)?.data || []).map(pt => [`${pt.tag}|${pt.name}`, { x: pt.x, y: pt.y }]));
    oldAvg = ch.data.datasets.find(d => d.isAvg)?.data?.[0]?.y ?? built.datasets[1].data[0].y;
    oldPot = ch.data.datasets.find(d => d.isPotential)?.data?.[0] || null;
    oldYMax = ch.scales?.y?.max || built.yMax;
  } else {
    activityChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'line', data: { datasets: built.datasets }, plugins: [towerAndFlagPlugin],
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'nearest', intersect: false },
        scales: {
          x: { type: 'linear', min: 0, max: 100, display: false },
          y: { type: 'linear', min: 0, max: built.yMax, border: { display: false },
            afterFit(axis) { axis.width = Math.max(axis.width, 34); },
            grid: { color: dark ? 'rgba(63, 63, 70, 0.45)' : 'rgba(228, 228, 231, 0.65)' },
            ticks: { stepSize: built.yStep, precision: 0, includeBounds: false, color: dark ? '#A1A1AA' : '#71717A', font: { size: 10 }, callback: v => Number.isInteger(v) ? v : '' } }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            animation: { duration: 170, easing: 'easeOutQuart' },
            backgroundColor: dark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(24, 24, 27, 0.90)',
            borderColor: dark ? 'rgba(63, 63, 70, 0.9)' : 'transparent', borderWidth: dark ? 1 : 0,
            padding: 10, caretPadding: 8, displayColors: true, usePointStyle: true, boxWidth: 8, boxHeight: 8,
            callbacks: {
              title(items) {
                const it = items[0]; if (!it) return '';
                const ds = it.dataset, raw = it.raw;
                if (ds.isPotential) return `Potential Target (#${raw.potInfo.rank})`;
                return `#${raw.rank} ${raw.name}${raw.isPinned ? ' (You)' : ''}${ds.isEst ? ' • Est.' : ''}`;
              },
              label(it) {
                const ds = it.dataset, raw = it.raw;
                if (ds.isPotential) return [`Target: ${raw.y.toFixed(2)} pts`, `+${(raw.y - raw.fromY).toFixed(2)} vs Est. (${raw.fromY.toFixed(2)})`];
                const lines = [`Total: ${raw.y.toFixed(2)} pts${ds.isEst ? ` (Actual: ${raw.actualTotal.toFixed(2)})` : ''}`];
                lines.push(`Wars: ${raw.warPts.toFixed(2)} • CG: ${raw.cgPts.toFixed(2)} • Raids: ${raw.raidPts.toFixed(2)}`);
                return lines;
              }
            }
          }
        }
      }
    });
  }

  const ch = activityChartInstance;
  const targets = built.datasets[0].data.map(pt => ({ ...pt }));
  const targetAvgY = built.datasets[1].data[0].y;
  const targetPot = built.datasets[2]?.data?.[0] ? { ...built.datasets[2].data[0] } : null;

  ch.data.datasets = built.datasets;
  ch.options.scales.y.ticks.stepSize = built.yStep;
  if (!shouldAnim) { ch.options.scales.y.max = built.yMax; ch.update('none'); return; }

  const n = targets.length;
  const timings = targets.map((pt, i) => {
    const prev = wasExisting ? oldMap.get(`${pt.tag}|${pt.name}`) : null;
    const dly = n <= 1 ? 0 : Math.round((i / (n - 1)) * 160);
    return { sx: prev ? prev.x : pt.x, sy: prev ? prev.y : 0, dly, span: 380 };
  });

  if (!wasExisting) {
    ch.data.datasets[0].data.forEach((pt, i) => { pt.x = timings[i].sx; pt.y = 0; });
    ch.data.datasets[1].data[0].y = 0;
    if (ch.data.datasets[2]?.data?.[0]) { ch.data.datasets[2].data[0].y = 0; ch.data.datasets[2].data[0].fromY = 0; }
    ch.update('none');
  }

  const ease = x => 1 - Math.pow(1 - x, 3);
  let t0 = 0;
  const dur = 560;
  const step = (now) => {
    if (activityChartInstance !== ch) return;
    if (!t0) t0 = now;
    const elapsed = now - t0, p = Math.min(1, elapsed / dur), e = ease(p);
    const tDs = ch.data.datasets[0];
    tDs.data.forEach((pt, i) => {
      const tm = timings[i], tp = Math.max(0, Math.min(1, (elapsed - tm.dly) / tm.span)), te = ease(tp);
      pt.x = tm.sx + (targets[i].x - tm.sx) * te;
      pt.y = tm.sy + (targets[i].y - tm.sy) * te;
    });
    ch.data.datasets[1].data[0].y = oldAvg + (targetAvgY - oldAvg) * e;
    if (targetPot && ch.data.datasets[2]?.data?.[0]) {
      const youLive = tDs.data.find(pt => pt.isPinned);
      const sy = oldPot ? oldPot.y : (wasExisting ? targetPot.fromY : 0);
      ch.data.datasets[2].data[0].y = sy + (targetPot.y - sy) * e;
      ch.data.datasets[2].data[0].fromY = youLive ? youLive.y : targetPot.fromY;
      ch.data.datasets[2].data[0].x = youLive ? youLive.x : targetPot.x;
    }
    ch.options.scales.y.max = Math.max(10, oldYMax + (built.yMax - oldYMax) * e);
    ch.update('none');
    if (p < 1) _chartAnimRaf = requestAnimationFrame(step);
    else { _chartAnimRaf = 0; ch.options.scales.y.max = built.yMax; ch.update('none'); }
  };
  _chartAnimRaf = requestAnimationFrame(step);
}
