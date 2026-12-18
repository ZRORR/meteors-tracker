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
  if (sub) sub.textContent = mode === 'estimate' ? 'Projected season pace & potential' : 'Season progression vs clan average';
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
  _revealX(chart) {
    const ca = chart.chartArea, cfg = chart.$timeMeta;
    if (!ca || !cfg || typeof cfg.revealProg !== 'number' || cfg.revealProg >= 1) return null;
    const tx = chart.getDatasetMeta(0)?.data?.[cfg.todayIdx]?.x ?? ca.left;
    return tx + (ca.right - tx) * cfg.revealProg;
  },
  beforeDatasetsDraw(chart) {
    const ca = chart.chartArea; if (!ca) return;
    const ctx = chart.ctx, dark = isDarkMode(), ds = chart.data.datasets;
    const metas = ds.map((_, i) => chart.getDatasetMeta(i)?.data || []);
    const rxLim = this._revealX(chart);

    // Subtle gray vertical lines on each date up to the highest curve at that date
    const nPts = chart.data.labels?.length || 0;
    ctx.save();
    ctx.strokeStyle = dark ? 'rgba(113, 113, 122, 0.40)' : 'rgba(161, 161, 170, 0.48)';
    ctx.lineWidth = 1;
    for (let i = 1; i < nPts; i++) {
      const x = metas[0]?.[i]?.x;
      if (typeof x !== 'number' || isNaN(x)) continue;
      if (x < ca.left - 1 || x > ca.right + 1) continue;
                    if (rxLim !== null && x > rxLim + 1) continue;
      let topY = ca.bottom;
      ds.forEach((d, di) => {
        if (d.isPotential) return;
        const p = metas[di]?.[i];
        if (p && !isNaN(p.y) && d.data[i] != null && d.data[i]?.y !== null) topY = Math.min(topY, p.y);
      });
      if (topY < ca.bottom - 1) {
        const endY = Math.max(ca.top, topY - 24);
                        ctx.beginPath(); ctx.moveTo(x, ca.bottom); ctx.lineTo(x, endY); ctx.stroke();
      }
    }
    ctx.strokeStyle = dark ? 'rgba(63, 63, 70, 0.85)' : 'rgba(212, 212, 216, 0.95)';
    ctx.strokeRect(ca.left, ca.top, ca.right - ca.left, ca.bottom - ca.top);
    ctx.restore();
  },
  beforeDatasetDraw(chart, args) {
    const rxLim = this._revealX(chart), ca = chart.chartArea;
            const xMax = chart.options?.scales?.x?.max, maxIdx = (chart.data.labels?.length || 1) - 1;
            const lim = rxLim !== null ? rxLim : (typeof xMax === 'number' && xMax < maxIdx - 0.001 ? ca?.right : null);
            if (lim === null || !ca || args.meta?.dataset?.isPotential) return;
            chart.ctx.save();
            chart.ctx.beginPath();
            chart.ctx.rect(ca.left - 8, ca.top - 10, (lim - ca.left) + 10, ca.height + 20);
    chart.ctx.clip();
    chart.$wasClipped = true;
  },
  afterDatasetDraw(chart) {
    if (chart.$wasClipped) { chart.ctx.restore(); chart.$wasClipped = false; }
  },
  afterDatasetsDraw(chart) {
    const ca = chart.chartArea; if (!ca) return;
    const ctx = chart.ctx, dark = isDarkMode(), cfg = chart.$timeMeta || {};
    const ds = chart.data.datasets, metas = ds.map((_, i) => chart.getDatasetMeta(i)?.data || []);
    const rxLim = this._revealX(chart);
    const boxes = [];

    // Red vertical Potential flagpole + flag just inside right edge (no dot)
    const pIdx = ds.findIndex(x => x.isPotential);
    if (pIdx !== -1) {
      const pMeta = metas[pIdx], potPt = pMeta[pMeta.length - 1];
      if (potPt && !isNaN(potPt.x) && !isNaN(potPt.y)) {
        const px = potPt.x - 10;
        const fp = typeof cfg.flagProg === 'number' ? cfg.flagProg : 1;
                    const prog = (rxLim === null ? 1 : Math.max(0, Math.min(1, (rxLim - (px - 18)) / 24))) * fp;
        if (prog > 0.02 && px >= ca.left && px <= ca.right + 2) {
          const red = dark ? '#F87171' : '#DC2626';
          const topY = ca.bottom - (ca.bottom - Math.max(ca.top + 12, potPt.y)) * prog;
          ctx.save();
          ctx.strokeStyle = red; ctx.fillStyle = red; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(px, ca.bottom); ctx.lineTo(px, topY); ctx.stroke();
          if (prog > 0.65) {
            ctx.globalAlpha = (prog - 0.65) / 0.35;
            ctx.beginPath(); ctx.moveTo(px, topY); ctx.lineTo(px - 11, topY + 2.5); ctx.lineTo(px - 8.5, topY + 5); ctx.lineTo(px - 11, topY + 7.5); ctx.lineTo(px, topY + 7.5); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
      }
    }

    // Crisp rounded pill labels
    const placePill = (dsIdx, text, fg, bg, bd, prefIdx, preferAbove) => {
      if (dsIdx < 0 || !text) return;
      const pts = metas[dsIdx]; if (!pts || !pts.length) return;
      ctx.save(); ctx.font = '700 9.5px Inter, sans-serif';
      const tw = ctx.measureText(text).width + 10, th = 16;
      const order = [];
      for (let off = 0; off < pts.length; off++) {
        if (prefIdx + off < pts.length) order.push(prefIdx + off);
        if (off > 0 && prefIdx - off >= 0) order.push(prefIdx - off);
      }
      let best = null;
      const dirs = preferAbove ? [-16, 16, -26, 26] : [16, -16, 26, -26];
      for (const idx of order) {
        const pt = pts[idx];
        if (!pt || isNaN(pt.x) || isNaN(pt.y) || (rxLim !== null && pt.x > rxLim)) continue;
        for (const dy of dirs) {
          const px = Math.max(ca.left + 4, Math.min(ca.right - tw - 4, pt.x - tw * 0.5));
          const py = Math.max(ca.top + 3, Math.min(ca.bottom - th - 3, pt.y + dy - th / 2));
          const bx = { x1: px - 2, y1: py - 2, x2: px + tw + 2, y2: py + th + 2 };
          let pen = (idx === prefIdx ? 0 : 8) + (dy === dirs[0] ? 0 : 6);
          for (const ob of boxes) if (bx.x1 < ob.x2 && bx.x2 > ob.x1 && bx.y1 < ob.y2 && bx.y2 > ob.y1) pen += 1000;
          metas.forEach((m, mi) => {
            const p2 = m[idx];
            if (p2 && !isNaN(p2.y) && Math.abs((py + th / 2) - p2.y) < 13 && mi !== dsIdx) pen += 160;
          });
          if (!best || pen < best.pen) best = { px, py, bx, pen };
        }
      }
      if (best) {
        boxes.push(best.bx);
        ctx.fillStyle = bg; ctx.strokeStyle = bd; ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(best.px, best.py, tw, th, 6); else ctx.rect(best.px, best.py, tw, th);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, best.px + tw / 2, best.py + th / 2 + 0.5);
      }
      ctx.restore();
    };

    const lIdx = ds.findIndex(x => x.isLeader), mIdx = ds.findIndex(x => x.isMain), aIdx = ds.findIndex(x => x.isAvg);
    const ti = cfg.todayIdx >= 0 ? cfg.todayIdx : 0;
    placePill(lIdx, cfg.leaderLabel, dark ? '#FBBF24' : '#B45309', dark ? '#332717' : '#FEF3C7', dark ? 'rgba(245, 158, 11, 0.55)' : 'rgba(217, 119, 6, 0.45)', ti, true);
    placePill(mIdx, cfg.mainLabel, dark ? '#38BDF8' : '#0369A1', dark ? '#172B36' : '#E0F2FE', dark ? 'rgba(56, 189, 248, 0.55)' : 'rgba(2, 132, 199, 0.42)', ti, false);
    placePill(aIdx, cfg.avgLabel || 'Average', dark ? '#CBD5E1' : '#475569', dark ? '#272A30' : '#F1F5F9', dark ? 'rgba(148, 163, 184, 0.48)' : 'rgba(100, 116, 139, 0.38)', ti, false);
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
  const dark = isDarkMode();
  activityChartInstance.data.datasets.forEach(ds => {
    if (ds.isMain) { const b = dark ? '#38BDF8' : '#0284C7'; ds.borderColor = b; ds.pointBackgroundColor = b; }
    else if (ds.isLeader) { const a = dark ? '#F59E0B' : '#D97706'; ds.borderColor = a; ds.pointBackgroundColor = a; }
    else if (ds.isAvg) { const s = dark ? '#94A3B8' : '#64748B'; ds.borderColor = s; ds.pointBackgroundColor = s; }
    else if (ds.isPotential) { const r = dark ? '#F87171' : '#DC2626'; ds.borderColor = r; ds.backgroundColor = r; ds.pointBackgroundColor = r; }
  });
  const opts = activityChartInstance.options;
  opts.scales.x.ticks.color = dark ? '#A1A1AA' : '#71717A';
  opts.scales.y.ticks.color = dark ? '#A1A1AA' : '#71717A';
  opts.scales.y.grid.color = dark ? 'rgba(63, 63, 70, 0.35)' : 'rgba(228, 228, 231, 0.65)';
  opts.plugins.tooltip.backgroundColor = dark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(24, 24, 27, 0.90)';
  activityChartInstance.update('none');
}

let _chartAnimRaf = 0;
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
        if (typeof currentTab !== 'undefined' && currentTab === monthName && typeof renderActivityChart === 'function') {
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
    const step = steps.find(s => raw / s <= 6) || Math.ceil(raw / 6 / 50) * 50;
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

  const hist = _ensureRaidHistoryForChart(currentTab);
  const base = hist._baseline || {}, settled = base.settled || null;
  const wkApi = new Map();
  Object.entries(hist).forEach(([k, v]) => {
    if (k !== '_baseline' && v?.members?.length) {
      const m = new Map();
      v.members.forEach(x => m.set(String(x.tag || '').toUpperCase(), (x.loot || 0) / 1250));
      wkApi.set(k, m);
    }
  });

  const ranked = players.map(pl => {
    const key = `${pl.tag}|${pl.name}`, est = estMap.get(key);
    return { pl, key, tagU: String(pl.tag || '').toUpperCase(), cur: Number(pl.totalPts || 0), est: est ? est[3] : Number(pl.totalPts || 0) };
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

  let mainName = '', mainLbl = '', mainSeries = [];
  if (searchItem) {
    mainName = searchItem.pl.name; mainLbl = searchItem.pl.name;
    mainSeries = pts.map(pt => seriesVal(searchItem, pt));
  } else if (scope === 'top10') {
    mainName = 'Top 10 Avg'; mainLbl = 'Top 10';
    mainSeries = pts.map(pt => Number((top10.reduce((s, it) => s + seriesVal(it, pt), 0) / top10.length).toFixed(2)));
  } else if (youItem) {
    mainName = youItem.pl.name; mainLbl = 'You';
    mainSeries = pts.map(pt => seriesVal(youItem, pt));
  } else {
    mainName = leaderItem.pl.name; mainLbl = leaderItem.pl.name;
    mainSeries = pts.map(pt => seriesVal(leaderItem, pt));
  }

  const avgSeries = pts.map(pt => Number((ranked.reduce((s, it) => s + seriesVal(it, pt), 0) / ranked.length).toFixed(2)));
  const blue = dark ? '#38BDF8' : '#0284C7', slate = dark ? '#94A3B8' : '#64748B', amber = dark ? '#F59E0B' : '#D97706';
  const showLeader = Boolean(leaderItem && (searchItem ? searchItem.key !== leaderItem.key : (scope === 'top10' || (youItem && youItem.key !== leaderItem.key))));
  const leaderSeries = showLeader ? pts.map(pt => seriesVal(leaderItem, pt)) : [];

  const datasets = [
    {
      label: mainName, isMain: true, data: mainSeries.map((y, i) => ({ x: i, y })), borderColor: blue, backgroundColor: blue, pointBackgroundColor: blue,
      borderWidth: 2.3, tension: 0.25, clip: false, pointRadius: pts.map((p, i) => (i === todayIdx || p.day === lastDay) ? 3.5 : 2), pointHoverRadius: 5.5,
      segment: { borderDash: ctx => (pts[ctx.p1DataIndex]?.isEstPt ? [5, 4] : undefined) }, order: 1
    },
    {
      label: 'Clan Avg', isAvg: true, data: avgSeries.map((y, i) => ({ x: i, y })), borderColor: slate, backgroundColor: slate, pointBackgroundColor: slate,
      borderWidth: 1.8, tension: 0.25, borderDash: [2, 3], pointRadius: 0, pointHoverRadius: 4, order: 3
    }
  ];

  if (showLeader) {
    datasets.push({
      label: `#1 ${leaderItem.pl.name}`, isLeader: true, data: leaderSeries.map((y, i) => ({ x: i, y })), borderColor: amber, backgroundColor: amber, pointBackgroundColor: amber,
      borderWidth: 2, tension: 0.25, clip: false, pointRadius: pts.map((p, i) => (i === todayIdx || p.day === lastDay) ? 3 : 1.5), pointHoverRadius: 5,
      segment: { borderDash: ctx => (pts[ctx.p1DataIndex]?.isEstPt ? [5, 4] : undefined) }, order: 2
    });
  }

  const potInfo = (isEst && youItem && !searchItem && scope !== 'top10') ? getPinnedPotential(youItem.pl, players, estMap) : null;
  const hasPot = Boolean(potInfo && potInfo.points[3] > youItem.est);
  updatePotentialToggleUi(hasPot);
  const potShown = hasPot && isPotentialEnabled();
  if (potShown) {
    const red = dark ? '#F87171' : '#DC2626';
    datasets.push({
      label: `Potential (#${potInfo.rank})`, isPotential: true, showLine: false, clip: false,
      data: pts.map((p, i) => ({ x: i, y: i === pts.length - 1 ? potInfo.points[3] : null })),
      borderColor: red, backgroundColor: red, pointBackgroundColor: red,
      pointRadius: 0, pointHoverRadius: 5.5, pointHitRadius: 14, order: 0
    });
    setPotBadgeVisible(true, potInfo, youItem.est);
  } else setPotBadgeVisible(false);

  const maxY = Math.max(...mainSeries, ...avgSeries, ...leaderSeries, potShown ? potInfo.points[3] : 0);
  const scale = _niceLineScale(maxY);
  return {
    labels: pts.map(p => p.label), xMax: Math.max(1, pts.length - 1), datasets, ranked, matchMap, yMax: scale.max, yStep: scale.step,
    timeMeta: { isEst, potShown, mainLabel: mainLbl, leaderLabel: showLeader ? `#1 ${leaderItem.pl.name}` : '', avgLabel: 'Average', todayIdx, lblIdx: pts.length > todayIdx + 1 ? todayIdx + 1 : todayIdx }
  };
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
  const oldByKey = new Map();
  let oldYMax = built.yMax;
  if (wasExisting) {
    activityChartInstance.data.datasets.forEach(ds => oldByKey.set(ds.isMain ? 'M' : (ds.isLeader ? 'L' : (ds.isAvg ? 'A' : 'P')), ds.data.map(pt => pt && typeof pt === 'object' ? { ...pt } : pt)));
    oldYMax = activityChartInstance.scales?.y?.max || built.yMax;
  } else {
    activityChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'line', data: { labels: built.labels, datasets: built.datasets }, plugins: [towerAndFlagPlugin],
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 0 },
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { type: 'linear', min: 0, max: built.xMax, border: { display: false }, grid: { display: false },
                ticks: { stepSize: 1, autoSkip: false, color: dark ? '#A1A1AA' : '#71717A', font: { size: 10 }, maxRotation: 0, callback(v) { return Number.isInteger(v) ? (this.chart?.data?.labels?.[v] ?? '') : ''; } } },
          y: { beginAtZero: true, min: 0, max: built.yMax, border: { display: false },
            afterFit(axis) { axis.width = Math.max(axis.width, 34); },
            grid: { color: dark ? 'rgba(63, 63, 70, 0.35)' : 'rgba(228, 228, 231, 0.65)' },
            ticks: { stepSize: built.yStep, precision: 0, color: dark ? '#A1A1AA' : '#71717A', font: { size: 10 }, callback: v => Math.round(v) } }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            animation: { duration: 200, easing: 'easeOutCubic' },
            backgroundColor: dark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(24, 24, 27, 0.90)',
            borderColor: dark ? 'rgba(63, 63, 70, 0.9)' : 'transparent', borderWidth: dark ? 1 : 0,
            padding: 10, caretPadding: 8, displayColors: true, usePointStyle: true, boxWidth: 8, boxHeight: 8,
            callbacks: {
                            title(items) { const x = items?.[0]?.parsed?.x; return Number.isInteger(x) ? (items[0].chart?.data?.labels?.[x] ?? '') : ''; },
                            label(it) {
                if (it.parsed.y === null) return null;
                if (it.dataset.isPotential && it.dataIndex <= (activityChartInstance?.$timeMeta?.todayIdx ?? 0)) return null;
                return `${it.dataset.label}: ${it.parsed.y.toFixed(2)} pts`;
              }
            }
          }
        }
      }
    });
  }

  const ch = activityChartInstance;
  const wasEst = Boolean(wasExisting && ch.$timeMeta?.isEst);
    const wasPotShown = Boolean(wasExisting && ch.$timeMeta?.potShown);
    const potShownNow = Boolean(built.timeMeta?.potShown);
  const modeSwap = wasExisting && (wasEst !== isEst) && ch.data.labels?.length && (isEst ? built.labels.length > ch.data.labels.length : ch.data.labels.length > built.labels.length);
    const flagSwap = wasExisting && !modeSwap && isEst && (wasPotShown !== potShownNow);

    const oldXMax = wasExisting ? (ch.options.scales?.x?.max ?? built.xMax) : built.xMax;
    if (modeSwap && shouldAnim) {
        if (isEst) {
            ch.data.labels = built.labels;
            ch.data.datasets = built.datasets;
            ch.$timeMeta = { ...built.timeMeta, revealProg: 1, flagProg: 0 };
            ch.options.scales.x.max = oldXMax;
            ch.options.scales.y.ticks.stepSize = built.yStep;
            const ease = x => 1 - Math.pow(1 - x, 3);
            let t0 = 0; const dur = 460;
            const step = (now) => {
                if (activityChartInstance !== ch) return;
                if (!t0) t0 = now;
                const p = Math.min(1, (now - t0) / dur), e = ease(p);
                ch.options.scales.x.max = oldXMax + (built.xMax - oldXMax) * e;
                ch.$timeMeta.flagProg = Math.max(0, Math.min(1, (p - 0.55) / 0.45));
                ch.options.scales.y.max = Math.max(10, oldYMax + (built.yMax - oldYMax) * e);
                ch.update('none');
                if (p < 1) _chartAnimRaf = requestAnimationFrame(step);
                else { _chartAnimRaf = 0; ch.options.scales.x.max = built.xMax; ch.$timeMeta.flagProg = 1; ch.options.scales.y.max = built.yMax; ch.update('none'); }
            };
            _chartAnimRaf = requestAnimationFrame(step);
            return;
        } else {
            const ease = x => 1 - Math.pow(1 - x, 3);
            let t0 = 0; const dur = 420;
            const step = (now) => {
                if (activityChartInstance !== ch) return;
                if (!t0) t0 = now;
                const p = Math.min(1, (now - t0) / dur), e = ease(p);
                ch.options.scales.x.max = oldXMax + (built.xMax - oldXMax) * e;
                ch.$timeMeta.flagProg = Math.max(0, 1 - p * 2.2);
                ch.options.scales.y.max = Math.max(10, oldYMax + (built.yMax - oldYMax) * e);
                ch.update('none');
                if (p < 1) _chartAnimRaf = requestAnimationFrame(step);
                else {
                    _chartAnimRaf = 0;
                    ch.data.labels = built.labels; ch.data.datasets = built.datasets;
                    ch.$timeMeta = { ...built.timeMeta, revealProg: 1, flagProg: 1 };
                    ch.options.scales.x.max = built.xMax;
                    ch.options.scales.y.ticks.stepSize = built.yStep; ch.options.scales.y.max = built.yMax;
                    ch.update('none');
                }
            };
            _chartAnimRaf = requestAnimationFrame(step);
            return;
        }
    }
    if (flagSwap && shouldAnim) {
        if (potShownNow) {
            ch.data.labels = built.labels;
            ch.data.datasets = built.datasets;
            ch.$timeMeta = { ...built.timeMeta, revealProg: 1, flagProg: 0 };
            ch.options.scales.y.ticks.stepSize = built.yStep;
        } else {
            ch.$timeMeta = { ...(ch.$timeMeta || built.timeMeta), potShown: false, revealProg: 1, flagProg: 1 };
        }
        const ease = x => 1 - Math.pow(1 - x, 3);
        let t0 = 0; const dur = 340;
        const step = (now) => {
            if (activityChartInstance !== ch) return;
            if (!t0) t0 = now;
            const p = Math.min(1, (now - t0) / dur), e = ease(p);
            ch.$timeMeta.flagProg = potShownNow ? e : (1 - e);
            ch.options.scales.y.max = Math.max(10, oldYMax + (built.yMax - oldYMax) * e);
            ch.update('none');
            if (p < 1) _chartAnimRaf = requestAnimationFrame(step);
            else {
                _chartAnimRaf = 0;
                ch.data.labels = built.labels;
                ch.data.datasets = built.datasets;
                ch.$timeMeta = { ...built.timeMeta, revealProg: 1, flagProg: 1 };
                ch.options.scales.y.ticks.stepSize = built.yStep;
                ch.options.scales.y.max = built.yMax;
                ch.update('none');
            }
        };
        _chartAnimRaf = requestAnimationFrame(step);
        return;
    }

    ch.data.labels = built.labels;
    ch.data.datasets = built.datasets;
    ch.$timeMeta = { ...built.timeMeta, revealProg: 1, flagProg: 1 };
  ch.options.scales.x.max = built.xMax;
    ch.options.scales.y.ticks.stepSize = built.yStep;
    if (!shouldAnim) { ch.options.scales.y.max = built.yMax; ch.update('none'); return; }

  const targets = built.datasets.map(ds => [...ds.data]);
  const starts = built.datasets.map((ds, di) => {
    const key = ds.isMain ? 'M' : (ds.isLeader ? 'L' : (ds.isAvg ? 'A' : 'P'));
    const prev = wasExisting && oldByKey.get(key);
    return targets[di].map((pt, k) => pt?.y === null ? { x: pt.x, y: null } : { x: pt.x, y: (prev && typeof prev[k]?.y === 'number' ? prev[k].y : 0) });
    });
    if (!wasExisting) { ch.data.datasets.forEach((ds, di) => ds.data = starts[di].map(pt => ({ ...pt }))); ch.update('none'); }

    const ease = x => 1 - Math.pow(1 - x, 3);
    let t0 = 0; const dur = 480;
    const step = (now) => {
        if (activityChartInstance !== ch) return;
        if (!t0) t0 = now;
        const elapsed = now - t0, p = Math.min(1, elapsed / dur), e = ease(p);
        ch.data.datasets.forEach((ds, di) => {
            ds.data = targets[di].map((pt, k) => pt?.y === null ? { x: pt.x, y: null } : { x: pt.x, y: starts[di][k].y + (pt.y - starts[di][k].y) * e });
        });
    ch.options.scales.y.max = Math.max(10, oldYMax + (built.yMax - oldYMax) * e);
    ch.update('none');
    if (p < 1) _chartAnimRaf = requestAnimationFrame(step);
    else { _chartAnimRaf = 0; ch.data.datasets.forEach((ds, di) => { ds.data = [...targets[di]]; }); ch.options.scales.y.max = built.yMax; ch.update('none'); }
  };
  _chartAnimRaf = requestAnimationFrame(step);
}
