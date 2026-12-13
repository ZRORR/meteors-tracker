const CB_TAB_KEY = 'meteors_clanboard_tab_v1', CG_DRAFTS_KEY = 'meteors_cg_drafts_v1';
let clanboardTab = (() => { try { const v = localStorage.getItem(CB_TAB_KEY); return ['war','raid','cg'].includes(v) ? v : 'war'; } catch (e) { return 'war'; } })();
let clanboardFilter = 'all', clanboardSearch = '';
function getCgDrafts() { try { return JSON.parse(localStorage.getItem(CG_DRAFTS_KEY) || '{}') || {}; } catch (e) { return {}; } }
function setCgDraft(tag, val) { const d = getCgDrafts(); if (val === '' || val === null) delete d[tag]; else d[tag] = val; try { localStorage.setItem(CG_DRAFTS_KEY, JSON.stringify(d)); } catch (e) {} }
function getClanboardMonth() {
  const m = (currentTab && currentTab !== 'Overview') ? currentTab : (typeof getDefaultMonth === 'function' ? getDefaultMonth() : '');
  if (m && m !== 'Overview') return m;
  try { return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'long', year: 'numeric' }).format(new Date()); } catch (e) { return ''; }
}
function getSheetMapForBoard() {
  const m = getClanboardMonth(), rows = sheetCache[m]?.players || currentRows || [], map = new Map();
  rows.forEach(p => map.set(p.tag.toUpperCase(), p));
  return { month: m, rows, map };
}
function canCopyClanboard() {
  if (typeof isCocAccountLocked !== 'function' || !isCocAccountLocked()) return false;
  const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  if (!v?.tag) return false;
  const m = (window.clanInfoCache?.memberList || []).find(x => x.tag.toUpperCase() === v.tag.toUpperCase());
  return Boolean(m && (m.role === 'coLeader' || m.role === 'leader'));
}
function calcWarMemberPts(m, all) {
  let maxAllowed = m.pos <= 5 ? 5 : m.pos;
  all.forEach(o => { if (o.tag !== m.tag && (o.attacks || []).some(a => a.defPos === m.pos) && o.pos > maxAllowed) maxAllowed = o.pos; });
  let pts = 0, rawStars = 0;
  const hits = (m.attacks || []).map(a => { const mult = (a.defPos > 0 && a.defPos <= maxAllowed) ? 1 : 0.5, aPts = (a.stars || 0) * mult * 2; pts += aPts; rawStars += (a.stars || 0); return { ...a, mult, pts: aPts }; });
  return { maxAllowed, pts, rawStars, validStars: Number((pts / 2).toFixed(2)), hits };
}
function sameMonthIso(iso, monthStr) {
  if (!iso || !monthStr) return false;
  try { return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'long', year: 'numeric' }).format(new Date(iso)).toLowerCase() === monthStr.toLowerCase(); } catch (e) { return false; }
}
async function initClanboardView(force = false) {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  if (typeof trackedMonths !== 'undefined' && !trackedMonths.length && window._overviewPreload) await window._overviewPreload;
  const m = getClanboardMonth(), needApi = force || !window.clanInfoCache || !window.clanInfoCache.raidSeasons;
  if (needApi || (m && !sheetCache[m])) {
    el.innerHTML = `<div class="min-h-[72vh] flex flex-col items-center justify-center text-center gap-3 px-6"><svg class="w-10 h-10 text-blue-600 dark:text-zinc-100 loader-ring" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="20" fill="none" stroke="currentColor" stroke-width="4" class="opacity-15"></circle><circle cx="25" cy="25" r="20" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" class="loader-arc"></circle></svg><span class="text-xs font-semibold text-muted dark:text-zinc-400">Loading</span></div>`;
  }
  if (needApi) await loadClanHomeInfo(force);
  if (m && (force || !sheetCache[m])) {
    try { const players = parseLeaderboardTable(await fetchGoogleSheetTab(m)); sheetCache[m] = { type: 'leaderboard', players, isLive: true, emptySheet: !players.length }; } catch (e) {}
  }
  renderClanboard();
}
const cbPrevNums = new Map();
let prevCbTab = clanboardTab;
function setClanboardTab(t) {
  prevCbTab = clanboardTab; clanboardTab = t; clanboardFilter = 'all';
  for (const k of [...cbPrevNums.keys()]) if (k.startsWith(t + '|')) cbPrevNums.delete(k);
  try { localStorage.setItem(CB_TAB_KEY, t); } catch (e) {}
  renderClanboard({ animateNums: true, animateTab: true });
}
function setClanboardFilter(f) { clanboardFilter = f; renderClanboard({ animateNums: false }); }
function onClanboardSearch(v) { clanboardSearch = v.trim().toLowerCase(); renderClanboard({ animateNums: false }); }
function cbTweenAttr(key, val, dec = 0, prefix = '', suffix = '', comma = false, fixed = false) {
  return `data-cb-tween="${escapeHtml(key)}" data-cb-val="${val}" data-cb-dec="${dec}" data-cb-prefix="${escapeHtml(prefix)}" data-cb-suffix="${escapeHtml(suffix)}" data-cb-comma="${comma ? '1' : '0'}" data-cb-fixed="${fixed ? '1' : '0'}"`;
}
function applyClanboardTweens(root, animateNums) {
  if (!root || typeof animateNumber !== 'function') return;
  const jobs = [];
  root.querySelectorAll('[data-cb-tween]').forEach(el => {
    const key = el.dataset.cbTween, target = parseFloat(el.dataset.cbVal || '0') || 0, dec = parseInt(el.dataset.cbDec || '0', 10) || 0;
    const prefix = el.dataset.cbPrefix || '', suffix = el.dataset.cbSuffix || '', comma = el.dataset.cbComma === '1', fixed = el.dataset.cbFixed === '1';
    const fmt = v => `${prefix}${comma ? Math.round(v).toLocaleString() : (dec > 0 ? (fixed ? v.toFixed(dec) : String(Number(v.toFixed(dec)))) : String(Math.round(v)))}${suffix}`;
    el.classList.add('tabular-nums');
    const prev = cbPrevNums.has(key) ? cbPrevNums.get(key) : 0;
    el.dataset.animVal = String(animateNums ? prev : target);
    el.textContent = fmt(animateNums ? prev : target);
    if (animateNums && Math.abs(target - prev) > 0.001) jobs.push([el, target, dec, fmt]);
    cbPrevNums.set(key, target);
  });
  if (jobs.length) requestAnimationFrame(() => requestAnimationFrame(() => jobs.forEach(([el, t, d, f]) => animateNumber(el, t, d, 650, f))));
}
function onCgDraftInput(inp, tag, fallbackVal) {
  setCgDraft(tag, inp.value);
  const btn = inp.nextElementSibling; if (!btn) return;
  const n = inp.value !== '' ? Math.min(4000, Math.max(0, parseInt(inp.value, 10) || 0)) : fallbackVal;
  btn.dataset.copyVal = n; btn.classList.toggle('hidden', n <= 0);
  const key = `cg|${tag}|btn`, prev = cbPrevNums.has(key) ? cbPrevNums.get(key) : fallbackVal; cbPrevNums.set(key, n);
  const fmt = v => `${Math.round(v)} (${(Math.round(v) / 100).toFixed(2)}) ❐`;
  if (typeof animateNumber === 'function' && Math.abs(n - prev) > 0.001) { btn.dataset.animVal = String(prev); animateNumber(btn, n, 0, 260, fmt); }
  else { btn.dataset.animVal = String(n); btn.textContent = fmt(n); }
}
function cbVerifiedBadge(tag) {
  if (typeof isTagVerified !== 'function' || !isTagVerified(tag)) return '';
  return '<svg class="w-3.5 h-3.5 shrink-0 inline-block ml-1" viewBox="0 0 24 24" aria-label="Verified CoC Account" title="Verified CoC Account"><path class="text-blue-600 dark:text-zinc-100" fill="currentColor" d="M19.95 8.71 Q23.4 12 19.95 15.29 Q20.06 20.06 15.29 19.95 Q12 23.4 8.71 19.95 Q3.94 20.06 4.05 15.29 Q0.6 12 4.05 8.71 Q3.94 3.94 8.71 4.05 Q12 0.6 15.29 4.05 Q20.06 3.94 19.95 8.71 Z"/><path d="M8.8 12.2l2.1 2.1 4.4-4.6" fill="none" stroke="currentColor" class="text-white dark:text-zinc-900" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function renderWarBoard(d, canCopy) {
  const wb = d.warBoard || {}, all = [...(wb.members || [])].sort((a, b) => a.pos - b.pos);
  const st = wb.state === 'inWar' ? 'Battle Day' : (wb.state === 'preparation' ? 'Prep Day' : (wb.state === 'warEnded' ? 'War Ended' : 'Not in War'));
  const maxOrd = m => Math.max(0, ...(m.attacks || []).map(a => a.order || 0));
  let list = all.filter(m => (!clanboardSearch || m.name.toLowerCase().includes(clanboardSearch) || m.tag.toLowerCase().includes(clanboardSearch)) && (clanboardFilter !== 'hits' && clanboardFilter !== 'recent' || (m.attacks || []).length) && (clanboardFilter !== 'nohits' || !(m.attacks || []).length));
  if (clanboardFilter === 'recent') list = [...list].sort((a, b) => maxOrd(b) - maxOrd(a) || a.pos - b.pos);
  const trs = list.length ? list.map(m => {
    const c = calcWarMemberPts(m, all), z = c.validStars <= 0;
    const oh = clanboardFilter === 'recent' ? [...c.hits].sort((a, b) => (b.order || 0) - (a.order || 0)) : c.hits;
    const hits = oh.length ? oh.map(h => `<span class="font-mono text-[10px] font-semibold ${h.mult === 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'}">${clanboardFilter === 'recent' && h.order ? `<span class="text-zinc-400 dark:text-zinc-500">#${h.order}</span> ` : ''}#${h.defPos}:${h.stars}★(${h.mult}x)${clanboardFilter === 'recent' && h.dest ? ` ${Math.round(h.dest)}%` : ''}</span>`).join(' ') : `<span class="text-[10px] text-zinc-400">0/2 (≤#${c.maxAllowed})</span>`;
    const starTa = cbTweenAttr(`war|${m.tag}|stars`, c.validStars, 2, '', canCopy ? ' ❐' : '★');
    const copyCol = z ? `<span class="font-mono text-xs sm:text-sm font-semibold text-zinc-400 dark:text-zinc-500">0★</span>` : (canCopy ? `<button type="button" onclick="copyText('${c.validStars}', 'Copied ${c.validStars} stars')" ${starTa} class="font-mono text-xs sm:text-sm font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 dark:hover:text-sky-400 active:scale-95">${c.validStars} ❐</button>` : `<span ${starTa} class="font-mono text-xs sm:text-sm font-bold text-ink dark:text-zinc-100">${c.validStars}★</span>`);
    const ptsCls = z ? 'text-zinc-400 dark:text-zinc-500' : 'text-ink dark:text-white';
    const ptsTa = z ? '' : cbTweenAttr(`war|${m.tag}|pts`, c.pts, 2, '+', ' pts');
    return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/50"><td class="py-2.5 pl-3 sm:pl-5 pr-1 text-[11px] font-bold text-zinc-500 dark:text-zinc-400 w-8">${m.pos}</td><td class="py-2.5 px-1.5"><div class="flex items-center min-w-0"><span class="font-bold text-xs sm:text-sm text-ink dark:text-zinc-100 truncate max-w-[165px] sm:max-w-none">${escapeHtml(m.name)}</span>${cbVerifiedBadge(m.tag)}</div><div class="flex flex-wrap gap-1.5 mt-0.5">${hits}</div></td><td class="py-2.5 pl-1.5 pr-3 sm:pr-5 text-right whitespace-nowrap">${copyCol}<div ${ptsTa} class="text-[10px] font-mono ${ptsCls}">+${c.pts} pts</div></td></tr>`;
  }).join('') : `<tr><td colspan="3" class="py-8 text-center text-xs text-muted dark:text-zinc-400">${all.length ? 'No matching war members.' : 'No active regular war right now.'}</td></tr>`;
  const bar = `<div class="flex flex-wrap items-center justify-between gap-2 text-xs"><div class="flex items-center gap-2"><span class="font-bold text-ink dark:text-zinc-100">${wb.oppName ? 'vs ' + escapeHtml(wb.oppName) : 'War Board'}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400">${st}${wb.endTime ? ' • ' + fmtIsoCd(wb.endTime) : ''}</span></div><div class="inline-flex flex-wrap gap-1">${[['all','All'],['recent','Recent'],['hits','With Hits'],['nohits','No Hits']].map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${clanboardFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div></div>`;
  const tbl = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden"><table class="w-full text-left border-collapse"><thead><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800 text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400"><th class="py-2.5 pl-3 sm:pl-5 pr-1">#</th><th class="py-2.5 px-1.5">Player / Hits</th><th class="py-2.5 pl-1.5 pr-3 sm:pr-5 text-right">War ★</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table></div>`;
  return { bar, tbl };
}
function renderRaidBoard(d, month, sheetRows, sheetMap, canCopy) {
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
  const trs = list.length ? list.map(p => {
    const recGold = Math.max(p.apiMonthGold, p.sheetGold), diff = p.apiMonthGold - p.sheetGold, z = recGold <= 0, pts = Number((recGold / 1250).toFixed(2));
    const goldTa = cbTweenAttr(`raid|${p.tag}|gold`, recGold, 0, '', canCopy ? ' ❐' : '', true);
    const ptsTa = z ? '' : cbTweenAttr(`raid|${p.tag}|pts`, pts, 2, '', '', false, true);
    const copyCol = z ? `<span class="font-mono text-xs sm:text-sm font-semibold text-zinc-400 dark:text-zinc-500">0</span>` : (canCopy ? `<button type="button" onclick="copyText('${recGold}', 'Copied ${recGold.toLocaleString()}')" ${goldTa} class="font-mono text-xs sm:text-sm font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 dark:hover:text-sky-400 active:scale-95">${recGold.toLocaleString()} ❐</button>` : `<span ${goldTa} class="font-mono text-xs sm:text-sm font-bold text-ink dark:text-zinc-100">${recGold.toLocaleString()}</span>`);
    return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/50"><td class="py-2.5 pl-3 sm:pl-5 pr-1.5"><div class="flex items-center min-w-0"><span class="font-bold text-xs sm:text-sm text-ink dark:text-zinc-100 truncate max-w-[145px] sm:max-w-none">${escapeHtml(p.name)}</span>${cbVerifiedBadge(p.tag)}</div><div class="text-[10px] font-mono ${p.hits >= 6 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'}">${p.hits}/${p.limit} hits • Wknd ${p.wkndGold.toLocaleString()}</div></td><td class="py-2.5 px-1.5 text-right font-mono whitespace-nowrap"><div ${ptsTa} class="text-xs font-bold ${z ? 'text-zinc-400 dark:text-zinc-500' : 'text-ink dark:text-zinc-100'}">${pts.toFixed(2)}</div><div class="text-[10px] text-zinc-400">${diff > 0 ? `<span class="text-emerald-600 dark:text-emerald-400">+${diff.toLocaleString()}</span>` : 'pts'}</div></td><td class="py-2.5 pl-1.5 pr-3 sm:pr-5 text-right whitespace-nowrap">${copyCol}<div class="text-[10px] font-mono text-zinc-400">Sheet: ${p.sheetGold.toLocaleString()}</div></td></tr>`;
  }).join('') : `<tr><td colspan="3" class="py-8 text-center text-xs text-muted dark:text-zinc-400">No raid data found.</td></tr>`;
  const bar = `<div class="flex flex-wrap items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Raid Board (${monthSeasons.length} wknd)</span><div class="inline-flex gap-1">${[['all','All'],['todo','Needs Hits'],['diff','Sheet Diff']].map(([k,l])=>`<button type="button" onclick="setClanboardFilter('${k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${clanboardFilter===k?'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900':'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}">${l}</button>`).join('')}</div></div>`;
  const tbl = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden"><table class="w-full text-left border-collapse"><thead><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800 text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400"><th class="py-2.5 pl-3 sm:pl-5 pr-1.5">Player</th><th class="py-2.5 px-1.5 text-right">Pts</th><th class="py-2.5 pl-1.5 pr-3 sm:pr-5 text-right">Total Gold</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table></div>`;
  return { bar, tbl };
}
function isCgBoardActive(monthStr, sheetRows) {
  if (sheetRows && sheetRows.some(p => p.cgRaw > 0)) return { active: true };
  const p = typeof getClanNowParts === 'function' ? getClanNowParts() : null, mv = typeof parseMonthValue === 'function' ? parseMonthValue(monthStr) : null;
  if (!p || mv === null) return { active: true };
  const nowV = p.year * 12 + p.monthIndex;
  if (mv < nowV) return { active: true };
  if (mv > nowV) return { active: false, startAt: '', prepAt: '' };
  let hr = 0;
  try { hr = parseInt(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', hour12: false }).format(new Date()), 10) || 0; } catch (e) {}
  if (p.day > 22 || (p.day === 22 && hr >= 8)) return { active: true };
  const cds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
  const fmt = ts => ts ? new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '';
  return { active: false, startAt: fmt(cds?.cgStarted?.at), prepAt: fmt(cds?.cgSoon?.at) };
}
function renderCgBoard(month, sheetRows, canCopy) {
  const gate = isCgBoardActive(month, sheetRows);
  if (!gate.active) {
    const bar = `<div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">CG Board</span>${gate.startAt ? `<span class="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">Starts ${escapeHtml(gate.startAt)}</span>` : ''}</div>`;
    const tbl = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple px-6 py-12 text-center space-y-1.5"><div class="text-sm font-extrabold text-ink dark:text-zinc-100">Clan Games Coming Soon</div><p class="text-xs text-muted dark:text-zinc-400">${gate.prepAt ? `Preparing at <span class="font-mono font-semibold text-ink dark:text-zinc-200">${escapeHtml(gate.prepAt)}</span>` : 'Preparing for the Clan Games.'}</p></div>`;
    return { bar, tbl };
  }
  const drafts = getCgDrafts(), list = sheetRows.filter(p => !clanboardSearch || p.name.toLowerCase().includes(clanboardSearch) || p.tag.toLowerCase().includes(clanboardSearch));
  const trs = list.length ? list.map(p => {
    const k = p.tag.toUpperCase(), dv = drafts[k] !== undefined ? drafts[k] : '', val = dv !== '' ? Math.min(4000, Math.max(0, parseInt(dv, 10) || 0)) : p.cgRaw;
    if (canCopy) cbPrevNums.set(`cg|${k}|btn`, val);
    const cgTa = (!canCopy && p.cgRaw > 0) ? cbTweenAttr(`cg|${p.tag}|raw`, p.cgRaw, 0, '', ` (${p.cgPts.toFixed(2)})`, true) : '';
    const right = canCopy ? `<div class="flex items-center justify-end gap-2"><input type="number" min="0" max="4000" step="50" value="${escapeHtml(dv)}" placeholder="${p.cgRaw}" oninput="onCgDraftInput(this, '${escapeHtml(k)}', ${p.cgRaw})" class="w-20 px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-mono text-xs text-ink dark:text-zinc-100 focus:outline-none" /><button type="button" data-copy-val="${val}" onclick="copyText(this.dataset.copyVal, 'Copied CG score')" class="${val <= 0 ? 'hidden ' : ''}font-mono text-xs font-extrabold text-ink dark:text-zinc-100 hover:text-blue-600 dark:hover:text-sky-400 active:scale-95 whitespace-nowrap">${val} (${(val / 100).toFixed(2)}) ❐</button></div>` : `<span ${cgTa} class="font-mono text-xs font-bold ${p.cgRaw <= 0 ? 'text-zinc-400 dark:text-zinc-500' : 'text-ink dark:text-zinc-100'}">${p.cgRaw.toLocaleString()} (${p.cgPts.toFixed(2)})</span>`;
    return `<tr class="hover:bg-zinc-50/90 dark:hover:bg-zinc-800/50"><td class="py-2.5 pl-3 sm:pl-5 pr-1.5"><div class="flex items-center min-w-0"><span class="font-bold text-xs sm:text-sm text-ink dark:text-zinc-100 truncate max-w-[140px] sm:max-w-none">${escapeHtml(p.name)}</span>${cbVerifiedBadge(p.tag)}</div><div class="text-[10px] font-mono text-zinc-400">Sheet: ${p.cgRaw.toLocaleString()}</div></td><td class="py-2.5 pl-1.5 pr-3 sm:pr-5 text-right">${right}</td></tr>`;
  }).join('') : `<tr><td colspan="2" class="py-8 text-center text-xs text-muted dark:text-zinc-400">No sheet members loaded.</td></tr>`;
  const bar = `<div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">CG Board</span>${canCopy ? `<button type="button" onclick="localStorage.removeItem('${CG_DRAFTS_KEY}'); renderClanboard(); showToast('Cleared CG drafts');" class="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">Clear Drafts</button>` : ''}</div>`;
  const tbl = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden"><table class="w-full text-left border-collapse"><thead><tr class="border-b border-line dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800 text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400"><th class="py-2.5 pl-3 sm:pl-5 pr-1.5">Player</th><th class="py-2.5 pl-1.5 pr-3 sm:pr-5 text-right">${canCopy ? 'Calc / Copy' : 'CG (Pts)'}</th></tr></thead><tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">${trs}</tbody></table></div>`;
  return { bar, tbl };
}
function syncCbTabPill(instant = false) {
  const bar = document.getElementById('cbTabBar'), pill = document.getElementById('cbTabPill');
  const active = bar?.querySelector(`[data-cb-tab="${clanboardTab}"]`);
  if (!bar || !pill || !active) return;
  if (instant) pill.style.transition = 'none';
  pill.style.width = `${active.offsetWidth}px`;
  pill.style.transform = `translateX(${active.offsetLeft}px)`;
  if (instant) { void pill.offsetWidth; pill.style.transition = ''; }
}
function renderClanboard(opts = {}) {
  const el = document.getElementById('clanboardSection');
  if (!el) return;
  if (typeof revealSiteFooter === 'function') revealSiteFooter();
  const animateNums = opts.animateNums !== false;
  const d = window.clanInfoCache || {}, { month, rows, map } = getSheetMapForBoard(), canCopy = canCopyClanboard();
  const view = clanboardTab === 'war' ? renderWarBoard(d, canCopy) : (clanboardTab === 'raid' ? renderRaidBoard(d, month, rows, map, canCopy) : renderCgBoard(month, rows, canCopy));
  const tabCls = id => `relative z-10 flex-1 py-2 px-3 rounded-xl text-xs font-semibold transition-colors duration-200 ${clanboardTab === id ? 'text-ink dark:text-zinc-100' : 'text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200'}`;
  let barEl = document.getElementById('cbSubBar'), bodyEl = document.getElementById('cbBodyWrap'), monthEl = document.getElementById('cbMonthPill'), first = false;
  if (!barEl || !bodyEl || !monthEl) {
    first = true;
    el.innerHTML = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple space-y-3"><div class="flex items-center justify-between gap-2"><h2 class="text-lg font-extrabold tracking-tight text-ink dark:text-zinc-100">Clanboard</h2><span id="cbMonthPill" class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"></span></div><div id="cbTabBar" class="relative inline-flex p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800 w-full"><span id="cbTabPill" aria-hidden="true" class="tab-slide-pill absolute top-1 bottom-1 left-0 rounded-xl bg-white dark:bg-zinc-900 shadow-xs pointer-events-none"></span><button type="button" data-cb-tab="war" onclick="setClanboardTab('war')" class="${tabCls('war')}">War Board</button><button type="button" data-cb-tab="raid" onclick="setClanboardTab('raid')" class="${tabCls('raid')}">Raid Board</button><button type="button" data-cb-tab="cg" onclick="setClanboardTab('cg')" class="${tabCls('cg')}">CG Board</button></div><input id="cbSearchInput" type="text" value="${escapeHtml(clanboardSearch)}" oninput="onClanboardSearch(this.value)" placeholder="Filter player name or #Tag..." class="w-full px-3.5 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 text-xs text-ink dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none" /><div id="cbSubBar"></div></div><div id="cbBodyWrap"></div>`;
    barEl = document.getElementById('cbSubBar'); bodyEl = document.getElementById('cbBodyWrap'); monthEl = document.getElementById('cbMonthPill');
  } else {
    el.querySelectorAll('[data-cb-tab]').forEach(b => { b.className = tabCls(b.dataset.cbTab); });
  }
  monthEl.textContent = month || 'Sheet';
  barEl.innerHTML = view.bar;
  bodyEl.innerHTML = view.tbl;
  syncCbTabPill(first);
  if (opts.animateTab && bodyEl.animate) {
    const order = ['war', 'raid', 'cg'], dx = order.indexOf(clanboardTab) >= order.indexOf(prevCbTab) ? 14 : -14;
    bodyEl.animate([{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'translateX(0)' }], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
  applyClanboardTweens(bodyEl, animateNums);
}
window.addEventListener('resize', () => { if (currentMainView === 'clanboard') syncCbTabPill(true); });
