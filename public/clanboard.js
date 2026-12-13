let clanboardTab = 'war', clanboardFilter = 'all', clanboardSearch = '';
const CG_DRAFTS_KEY = 'meteors_cg_drafts_v1';
function getCgDrafts() { try { return JSON.parse(localStorage.getItem(CG_DRAFTS_KEY) || '{}') || {}; } catch (e) { return {}; } }
function setCgDraft(tag, val) {
  const d = getCgDrafts();
  if (val === '' || val === null) delete d[tag]; else d[tag] = val;
  try { localStorage.setItem(CG_DRAFTS_KEY, JSON.stringify(d)); } catch (e) {}
}
function getClanboardMonth() {
  return (currentTab && currentTab !== 'Overview') ? currentTab : (typeof getDefaultMonth === 'function' ? getDefaultMonth() : '');
}
function getSheetMapForBoard() {
  const m = getClanboardMonth(), rows = sheetCache[m]?.players || currentRows || [], map = new Map();
  rows.forEach(p => map.set(p.tag.toUpperCase(), p));
  return { month: m, rows, map };
}
function calcWarMemberPts(m, all) {
  let maxAllowed = m.pos <= 5 ? 5 : m.pos;
  all.forEach(o => { if (o.tag !== m.tag && (o.attacks || []).some(a => a.defPos === m.pos) && o.pos > maxAllowed) maxAllowed = o.pos; });
  let pts = 0, rawStars = 0;
  const hits = (m.attacks || []).map(a => {
    const rate = (a.defPos > 0 && a.defPos <= maxAllowed) ? 2 : 1, aPts = (a.stars || 0) * rate;
    pts += aPts; rawStars += (a.stars || 0);
    return { ...a, rate, pts: aPts };
  });
  return { maxAllowed, pts, rawStars, validStars: Number((pts / 2).toFixed(2)), hits };
}
function sameMonthIso(iso, monthStr) {
  if (!iso || !monthStr) return false;
  try { return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'long', year: 'numeric' }).format(new Date(iso)).toLowerCase() === monthStr.toLowerCase(); } catch (e) { return false; }
}
async function initClanboardView(force = false) {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  if (!el.innerHTML.trim()) el.innerHTML = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-8 text-center text-xs text-muted dark:text-zinc-400">Loading Clanboard...</div>`;
  if (force || !window.clanInfoCache) await loadClanHomeInfo();
  const m = getClanboardMonth();
  if (m && m !== 'Overview' && (force || !sheetCache[m])) {
    try { const players = parseLeaderboardTable(await fetchGoogleSheetTab(m)); sheetCache[m] = { type: 'leaderboard', players, isLive: true, emptySheet: !players.length }; } catch (e) {}
  }
  renderClanboard();
}
function setClanboardTab(t) { clanboardTab = t; clanboardFilter = 'all'; renderClanboard(); }
function setClanboardFilter(f) { clanboardFilter = f; renderClanboard(); }
function onClanboardSearch(v) { clanboardSearch = v.trim().toLowerCase(); renderClanboard(); }
function renderWarBoard(d, sheetMap) {
  const wb = d.warBoard || {}, all = [...(wb.members || [])].sort((a, b) => a.pos - b.pos);
  const st = wb.state === 'inWar' ? 'Battle Day' : (wb.state === 'preparation' ? 'Prep Day' : (wb.state === 'warEnded' ? 'War Ended' : 'Not in War'));
  const list = all.filter(m => (!clanboardSearch || m.name.toLowerCase().includes(clanboardSearch) || m.tag.toLowerCase().includes(clanboardSearch)) && (clanboardFilter !== 'hits' || (m.attacks || []).length) && (clanboardFilter !== 'nohits' || !(m.attacks || []).length));
  const rows = list.length ? list.map(m => {
    const c = calcWarMemberPts(m, all), sh = sheetMap.get(m.tag.toUpperCase()), curSt = sh ? sh.warStars : 0, nextSt = Number((curSt + c.validStars).toFixed(2));
    const hits = c.hits.length ? c.hits.map(h => `<span class="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold ${h.rate === 2 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'}">#${h.defPos} ${h.stars}★ (${h.rate}x)</span>`).join(' ') : `<span class="text-[11px] text-zinc-400">0/2 hits (2x ≤ #${c.maxAllowed})</span>`;
    return `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/55 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div class="min-w-0 space-y-1"><div class="flex items-center gap-2"><span class="w-6 h-6 rounded-lg bg-zinc-200 dark:bg-zinc-700 text-[11px] font-bold flex items-center justify-center shrink-0">${m.pos}</span><span class="font-bold text-sm text-ink dark:text-zinc-100 truncate">${escapeHtml(m.name)}</span><span class="font-mono text-[10px] text-zinc-400">${escapeHtml(m.tag)}</span></div><div class="flex flex-wrap items-center gap-1.5">${hits}</div></div>
      <div class="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-200/60 dark:border-zinc-700/60 shrink-0 text-right">
        <div><div class="text-[10px] text-muted dark:text-zinc-400">Sheet: ${curSt} ★</div><div class="font-mono text-xs font-bold text-ink dark:text-zinc-100">+${c.validStars} ★ <span class="text-rose-600 dark:text-rose-400">(+${c.pts} pts)</span></div></div>
        <button type="button" onclick="copyText('${nextSt}', 'Copied ${nextSt} stars')" class="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 active:scale-95">New: ${nextSt} ❐</button>
      </div></div>`;
  }).join('') : `<div class="py-8 text-center text-xs text-muted dark:text-zinc-400">${all.length ? 'No matching war members.' : 'No active regular war right now.'}</div>`;
  return `<div class="flex flex-wrap items-center justify-between gap-2 text-xs"><div class="flex items-center gap-2"><span class="font-bold text-ink dark:text-zinc-100">${wb.oppName ? 'vs ' + escapeHtml(wb.oppName) : 'War Board'}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400">${st}${wb.endTime ? ' • ' + fmtIsoCd(wb.endTime) : ''}</span></div><div class="inline-flex gap-1">${[['all','All'],['hits','With Hits'],['nohits','No Hits']].map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${clanboardFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div></div><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 px-3 py-2 text-[11px] text-muted dark:text-zinc-400">Auto-applies Mirror/Higher (2x), Top 5 (2x), Safety Net (2x), and Drop (1x). Sheet uses valid ★ (pts ÷ 2).</div><div class="space-y-2">${rows}</div>`;
}
function renderRaidBoard(d, month, sheetRows, sheetMap) {
  const seasons = d.raidSeasons || [], monthSeasons = seasons.filter(s => sameMonthIso(s.startTime, month) || sameMonthIso(s.endTime, month));
  const curS = seasons[0] || {}, curMap = new Map((curS.members || []).map(m => [m.tag.toUpperCase(), m])), monthTotals = new Map();
  monthSeasons.forEach(s => (s.members || []).forEach(m => monthTotals.set(m.tag.toUpperCase(), (monthTotals.get(m.tag.toUpperCase()) || 0) + (m.loot || 0))));
  const roster = new Map();
  (d.memberList || []).forEach(m => roster.set(m.tag.toUpperCase(), { tag: m.tag, name: m.name }));
  (curS.members || []).forEach(m => roster.set(m.tag.toUpperCase(), { tag: m.tag, name: m.name }));
  sheetRows.forEach(r => { if (!roster.has(r.tag.toUpperCase())) roster.set(r.tag.toUpperCase(), { tag: r.tag, name: r.name }); });
  const list = Array.from(roster.values()).map(p => {
    const k = p.tag.toUpperCase(), cm = curMap.get(k), sh = sheetMap.get(k);
    return { ...p, hits: cm ? cm.attacks : 0, limit: cm ? cm.limit : 6, wkndGold: cm ? cm.loot : 0, apiMonthGold: monthTotals.get(k) || 0, sheetGold: sh ? sh.raidRaw : 0 };
  }).filter(p => (!clanboardSearch || p.name.toLowerCase().includes(clanboardSearch) || p.tag.toLowerCase().includes(clanboardSearch)) && (clanboardFilter !== 'todo' || p.hits < p.limit || !p.hits) && (clanboardFilter !== 'diff' || p.apiMonthGold > p.sheetGold)).sort((a, b) => b.apiMonthGold - a.apiMonthGold || b.wkndGold - a.wkndGold || a.name.localeCompare(b.name));
  const rows = list.length ? list.map(p => {
    const recGold = Math.max(p.apiMonthGold, p.sheetGold), diff = p.apiMonthGold - p.sheetGold;
    return `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/55 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div class="min-w-0"><div class="flex items-center gap-2"><span class="font-bold text-sm text-ink dark:text-zinc-100 truncate">${escapeHtml(p.name)}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${p.hits >= 6 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'}">${p.hits}/${p.limit} hits</span></div><div class="text-[11px] font-mono text-muted dark:text-zinc-400 mt-0.5">Wknd: ${p.wkndGold.toLocaleString()} • Sheet: ${p.sheetGold.toLocaleString()}${diff > 0 ? ` <span class="text-emerald-600 dark:text-emerald-400 font-bold">(+${diff.toLocaleString()})</span>` : ''}</div></div>
      <div class="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-200/60 dark:border-zinc-700/60 shrink-0 text-right">
        <div><div class="text-[10px] text-muted dark:text-zinc-400">API (${monthSeasons.length} wknd)</div><div class="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">${(recGold / 1250).toFixed(2)} pts</div></div>
        <button type="button" onclick="copyText('${recGold}', 'Copied ${recGold.toLocaleString()} Gold')" class="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 active:scale-95">${recGold.toLocaleString()} ❐</button>
      </div></div>`;
  }).join('') : `<div class="py-8 text-center text-xs text-muted dark:text-zinc-400">No raid data found.</div>`;
  return `<div class="flex flex-wrap items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Raid Board (${monthSeasons.length} wknd in ${escapeHtml(month)})</span><div class="inline-flex gap-1">${[['all','All'],['todo','Needs Hits'],['diff','Sheet Diff']].map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${clanboardFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div></div><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 px-3 py-2 text-[11px] text-muted dark:text-zinc-400">Pre-populates roster before raid starts (0/6). Sums weekends in ${escapeHtml(month)} ÷ 1,250.</div><div class="space-y-2">${rows}</div>`;
}
function renderCgBoard(month, sheetRows) {
  const drafts = getCgDrafts(), list = sheetRows.filter(p => !clanboardSearch || p.name.toLowerCase().includes(clanboardSearch) || p.tag.toLowerCase().includes(clanboardSearch));
  const rows = list.length ? list.map(p => {
    const k = p.tag.toUpperCase(), dv = drafts[k] !== undefined ? drafts[k] : '', val = dv !== '' ? Math.min(4000, Math.max(0, parseInt(dv, 10) || 0)) : p.cgRaw;
    return `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/55 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div class="min-w-0"><div class="font-bold text-sm text-ink dark:text-zinc-100 truncate">${escapeHtml(p.name)}</div><div class="text-[11px] font-mono text-muted dark:text-zinc-400">Sheet: ${p.cgRaw.toLocaleString()} (${p.cgPts.toFixed(2)} pts)</div></div>
      <div class="flex items-center gap-2 shrink-0"><input type="number" min="0" max="4000" step="50" value="${escapeHtml(dv)}" placeholder="${p.cgRaw}" oninput="setCgDraft('${escapeHtml(k)}', this.value); const o=this.nextElementSibling, n=this.value!==''?Math.min(4000,Math.max(0,parseInt(this.value,10)||0)):${p.cgRaw}; o.textContent=n+' ('+(n/100).toFixed(2)+') ❐'; o.dataset.copyVal=n;" class="w-24 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-xs text-ink dark:text-zinc-100 focus:outline-none focus:border-blue-500" /><button type="button" data-copy-val="${val}" onclick="copyText(this.dataset.copyVal, 'Copied CG score')" class="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-xs font-extrabold text-ink dark:text-zinc-100 active:scale-95">${val} (${(val / 100).toFixed(2)}) ❐</button></div>
    </div>`;
  }).join('') : `<div class="py-8 text-center text-xs text-muted dark:text-zinc-400">No sheet members loaded for ${escapeHtml(month)}.</div>`;
  return `<div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">CG Board • ${escapeHtml(month)}</span><button type="button" onclick="localStorage.removeItem('${CG_DRAFTS_KEY}'); renderClanboard(); showToast('Cleared CG drafts');" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">Clear Drafts</button></div><div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 px-3 py-2 text-[11px] text-muted dark:text-zinc-400">No CoC API endpoint for CG—enter scores here (max 4,000 = 40.00 pts) to calculate &amp; copy.</div><div class="space-y-2">${rows}</div>`;
}
function renderClanboard() {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  if (typeof revealSiteFooter === 'function') revealSiteFooter();
  const d = window.clanInfoCache || {}, { month, rows, map } = getSheetMapForBoard();
  const tabBtn = (id, lbl) => `<button type="button" onclick="setClanboardTab('${id}')" class="flex-1 py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${clanboardTab === id ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs' : 'text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200'}">${lbl}</button>`;
  const body = clanboardTab === 'war' ? renderWarBoard(d, map) : (clanboardTab === 'raid' ? renderRaidBoard(d, month, rows, map) : renderCgBoard(month, rows));
  el.innerHTML = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 sm:p-5 shadow-apple space-y-4"><div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="text-lg sm:text-xl font-extrabold tracking-tight text-ink dark:text-zinc-100">Clanboard Guide</h2><p class="text-xs text-muted dark:text-zinc-400">Live API + ${escapeHtml(month || 'Sheet')} spreadsheet calculator</p></div><button type="button" onclick="initClanboardView(true); showToast('Clanboard refreshed');" class="px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">Sync Live</button></div><div class="inline-flex p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800 w-full">${tabBtn('war', 'War Board')}${tabBtn('raid', 'Raid Board')}${tabBtn('cg', 'CG Board')}</div><input type="text" value="${escapeHtml(clanboardSearch)}" oninput="onClanboardSearch(this.value)" placeholder="Filter player name or #Tag..." class="w-full px-3.5 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 text-xs text-ink dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none" />${body}</div>`;
}
