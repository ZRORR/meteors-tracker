/* --- START OF FILE leaderboard.js --- */

let searchDebounceTimer = null;
let filtersInitialized = false;

function restoreFilterPrefsToUI() {
  if (typeof getFilterPrefs !== 'function') return;
  const prefs = getFilterPrefs();
  const hideAltsEl = document.getElementById('hideAltsToggle');
  const activityEl = document.getElementById('activityFilterSelect');
  const sortEl = document.getElementById('sortSelect');

  if (hideAltsEl) hideAltsEl.checked = prefs.hideAlts;
  if (activityEl) activityEl.value = prefs.activityFilter;
  if (sortEl) sortEl.value = prefs.sortBy;
  filtersInitialized = true;
}

function persistFilterPrefsFromUI() {
  if (!filtersInitialized || typeof saveFilterPrefs !== 'function') return;
  const hideAltsEl = document.getElementById('hideAltsToggle');
  const activityEl = document.getElementById('activityFilterSelect');
  const sortEl = document.getElementById('sortSelect');
  saveFilterPrefs({
    hideAlts: hideAltsEl ? hideAltsEl.checked : false,
    activityFilter: activityEl ? activityEl.value : 'all',
    sortBy: sortEl ? sortEl.value : 'total'
  });
}

function getDiffHtml(playerKey) {
  const diff = currentDiffs[playerKey];
  if (!diff) return { rankHtml: '', ptsHtml: '' };

  let rankHtml = '';
  if (diff.rankDelta > 0) {
    rankHtml = `<span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] leading-none font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" title="Up ${diff.rankDelta} rank today">▲${diff.rankDelta}</span>`;
  } else if (diff.rankDelta < 0) {
    rankHtml = `<span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] leading-none font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400" title="Down ${Math.abs(diff.rankDelta)} rank today">▼${Math.abs(diff.rankDelta)}</span>`;
  }

  let ptsHtml = '';
  if (diff.ptsDelta > 0) {
    ptsHtml = `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[9px] leading-none font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" title="Points gained today">+${diff.ptsDelta.toFixed(2)}</span>`;
  } else if (diff.ptsDelta < 0) {
    ptsHtml = `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[9px] leading-none font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400" title="Points changed today">${diff.ptsDelta.toFixed(2)}</span>`;
  }

  return { rankHtml, ptsHtml };
}

function getTableRowClass(podium, isPinned) {
  if (podium === 1) return 'animate-row bg-amber-50/70 dark:bg-amber-500/10 hover:bg-amber-50 dark:hover:bg-amber-500/15 cursor-pointer';
  if (podium === 2) return 'animate-row bg-zinc-100/75 dark:bg-zinc-800/45 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 cursor-pointer';
  if (podium === 3) return 'animate-row bg-orange-50/55 dark:bg-orange-500/10 hover:bg-orange-50/80 dark:hover:bg-orange-500/15 cursor-pointer';
  if (isPinned) return 'animate-row bg-blue-50/90 dark:bg-zinc-100/10 hover:bg-blue-100/75 dark:hover:bg-zinc-100/15 cursor-pointer';
  return 'animate-row hover:bg-zinc-50/90 dark:hover:bg-zinc-800/50 cursor-pointer';
}

function getGridCardClass(podium, isPinned) {
  if (podium === 1) return 'animate-row rounded-2xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 hover:bg-amber-50 dark:hover:bg-amber-500/15 p-3.5 cursor-pointer flex flex-col justify-between gap-2.5';
  if (podium === 2) return 'animate-row rounded-2xl border border-zinc-300/80 dark:border-zinc-700 bg-zinc-100/90 dark:bg-zinc-800/65 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 p-3.5 cursor-pointer flex flex-col justify-between gap-2.5';
  if (podium === 3) return 'animate-row rounded-2xl border border-orange-300/70 dark:border-orange-500/30 bg-orange-50/70 dark:bg-orange-500/10 hover:bg-orange-50 dark:hover:bg-orange-500/15 p-3.5 cursor-pointer flex flex-col justify-between gap-2.5';
  if (isPinned) return 'animate-row rounded-2xl border border-blue-300/80 dark:border-zinc-300/40 bg-blue-50/85 dark:bg-zinc-100/10 hover:bg-blue-100/70 dark:hover:bg-zinc-100/15 p-3.5 cursor-pointer flex flex-col justify-between gap-2.5';
  return 'animate-row rounded-2xl border border-line/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/75 p-3.5 cursor-pointer flex flex-col justify-between gap-2.5';
}

function getTotalBadgeToneClass(podium, isPinned, isGrid) {
  if (podium === 1) return 'bg-amber-200/75 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300';
  if (podium === 2) return 'bg-zinc-200/90 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100';
  if (podium === 3) return 'bg-orange-200/70 dark:bg-orange-500/20 text-orange-950 dark:text-orange-300';
  if (isPinned) return 'bg-blue-100/90 dark:bg-zinc-800/90 text-blue-900 dark:text-zinc-100';
  return isGrid ? 'bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100' : 'bg-zinc-100 dark:bg-zinc-800 text-ink dark:text-zinc-100';
}

function getRowPinBadgeHtml(isPinned, safePlayerJson, playerTag) {
  const locked = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  const verified = typeof isTagVerified === 'function' ? isTagVerified(playerTag) : (isPinned && locked);
  const badge = verified ? '<svg class="w-3.5 h-3.5 sm:w-4 sm:h-4 ml-1 shrink-0 inline-block" viewBox="0 0 24 24" aria-label="Verified CoC Account" title="Verified CoC Account"><path class="text-blue-600 dark:text-zinc-100" fill="currentColor" d="M19.95 8.71 Q23.4 12 19.95 15.29 Q20.06 20.06 15.29 19.95 Q12 23.4 8.71 19.95 Q3.94 20.06 4.05 15.29 Q0.6 12 4.05 8.71 Q3.94 3.94 8.71 4.05 Q12 0.6 15.29 4.05 Q20.06 3.94 19.95 8.71 Z"/><path d="M8.8 12.2l2.1 2.1 4.4-4.6" fill="none" stroke="currentColor" class="text-white dark:text-zinc-900" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '';
  const star = (locked || verified) ? '' : `<button type="button" onclick='event.stopPropagation(); togglePinPlayer(${safePlayerJson})' title="${isPinned ? 'Unpin your account' : 'Pin your account'}" aria-label="${isPinned ? 'Unpin your account' : 'Pin your account'}" class="pin-star-btn ${isPinned ? 'is-pinned' : ''} text-[11px] sm:text-xs text-zinc-400 dark:text-zinc-500 active:scale-90">★</button>`;
  return badge + star;
}

function syncPinnedStatesInDom() {
  const isGrid = typeof isBoardGridActive === 'function' && isBoardGridActive();
  const container = isGrid ? document.getElementById('leaderboardGrid') : document.getElementById('leaderboardBody');
  if (!container) return false;
  const items = container.querySelectorAll('[data-player-key]');
  if (!items.length) return false;
  const locked = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  if (container.dataset.locked !== (locked ? '1' : '0')) return false;
  container.classList.add('no-row-anim');
  const pinned = getPinnedPlayer();
  const pinnedRow = pinned ? currentRows.find(p => isSamePlayer(p, pinned)) : null;
  const pinnedKey = pinnedRow ? `${pinnedRow.tag}|${pinnedRow.name}` : '';
  container.classList.toggle('has-pinned-player', Boolean(pinnedKey));
  if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('pin-star-btn')) document.activeElement.blur();
  items.forEach(item => {
    const isPinned = Boolean(pinnedKey && item.dataset.playerKey === pinnedKey);
    const podium = parseInt(item.dataset.podium || '0', 10) || 0;
    item.className = isGrid ? getGridCardClass(podium, isPinned) : getTableRowClass(podium, isPinned);
    const sb = item.querySelector('.pin-star-btn');
    if (sb) {
      sb.classList.toggle('is-pinned', isPinned);
      sb.title = isPinned ? 'Unpin my account' : 'Pin my account';
      sb.setAttribute('aria-label', sb.title);
    }
    if (item.dataset.hasMatch !== '1') {
      const b = item.querySelector('[data-total-badge]');
      if (b) {
        const t = getTotalBadgeToneClass(podium, isPinned, isGrid);
        b.className = isGrid
          ? `px-2 py-0.5 rounded-lg font-mono text-xs font-extrabold ${t} shrink-0`
          : `inline-block px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg sm:rounded-xl font-mono text-xs sm:text-sm font-extrabold ${t}`;
      }
    }
  });
  return true;
}

function onSearchInput() {
  const searchQuery = document.getElementById('searchInput').value.trim();
  const clearBtn = document.getElementById('clearSearchBtn');
  const shortcutHint = document.getElementById('searchShortcutHint');
  if (searchQuery.length > 0) {
    clearBtn.classList.remove('hidden');
    if (shortcutHint) shortcutHint.classList.add('lg:hidden');
  } else {
    clearBtn.classList.add('hidden');
    if (shortcutHint) shortcutHint.classList.remove('lg:hidden');
  }

  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    renderLeaderboard({ animateRows: false, animateChart: false });
  }, 110);
}

function renderLeaderboard(options = {}) {
  const animateRows = options.animateRows !== false;
  const animateChart = options.animateChart !== false;

  persistFilterPrefsFromUI();

  const searchQuery = document.getElementById('searchInput').value.trim().toLowerCase();
  const hideAlts = document.getElementById('hideAltsToggle').checked;
  const activityFilterEl = document.getElementById('activityFilterSelect');
  const activityFilter = activityFilterEl ? activityFilterEl.value : 'all';
  const sortBy = document.getElementById('sortSelect').value;
  const pinned = getPinnedPlayer();
  const hasPinnedInRoster = Boolean(pinned && currentRows.some(p => isSamePlayer(p, pinned)));
  const dark = isDarkMode();

  const clearBtn = document.getElementById('clearSearchBtn');
  const shortcutHint = document.getElementById('searchShortcutHint');
  if (searchQuery.length > 0) {
    clearBtn.classList.remove('hidden');
    if (shortcutHint) shortcutHint.classList.add('lg:hidden');
  } else {
    clearBtn.classList.add('hidden');
    if (shortcutHint) shortcutHint.classList.remove('lg:hidden');
  }

  const chartSource = hideAlts ? currentRows.filter(p => !p.isAlt) : currentRows;
  const matchColorMap = getSearchMatchColorMap(chartSource, searchQuery, dark);

  const eligibleRanking = [...currentRows]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));

  const rankMap = new Map();
  eligibleRanking.forEach((p, idx) => rankMap.set(`${p.tag}|${p.name}`, idx + 1));

  const filtered = currentRows.filter(p => {
    if (hideAlts && p.isAlt) return false;
    if (activityFilter === 'active' && p.totalPts <= 0) return false;
    if (activityFilter === 'inactive' && p.totalPts > 0) return false;
    if (searchQuery) {
      return p.name.toLowerCase().includes(searchQuery) || p.tag.toLowerCase().includes(searchQuery);
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sortBy === 'war') return b.warPts - a.warPts || b.totalPts - a.totalPts;
    if (sortBy === 'cg') return b.cgPts - a.cgPts || b.totalPts - a.totalPts;
    if (sortBy === 'raid') return b.raidPts - a.raidPts || b.totalPts - a.totalPts;
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
    if (a.isAlt !== b.isAlt) return a.isAlt ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  const tbody = document.getElementById('leaderboardBody');
  const tableWrap = document.getElementById('leaderboardTableWrap');
  const gridEl = document.getElementById('leaderboardGrid');
  const emptyState = document.getElementById('emptyState');
  const hasAnyPoints = currentRows.some(p => p.totalPts > 0);
  const gridMode = typeof isBoardGridActive === 'function' && isBoardGridActive();

  const locked = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  if (tbody) { tbody.dataset.locked = locked ? '1' : '0'; tbody.classList.toggle('no-row-anim', !animateRows); tbody.classList.toggle('has-pinned-player', hasPinnedInRoster); }
  if (gridEl) { gridEl.dataset.locked = locked ? '1' : '0'; gridEl.classList.toggle('no-row-anim', !animateRows); gridEl.classList.toggle('has-pinned-player', hasPinnedInRoster); }

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    if (gridEl) {
      gridEl.innerHTML = '';
      gridEl.classList.add('hidden');
    }
    if (tableWrap) tableWrap.classList.add('hidden');
    emptyState.classList.remove('hidden');
  } else {
    emptyState.classList.add('hidden');

    if (gridMode && gridEl && tableWrap) {
      tableWrap.classList.add('hidden');
      gridEl.className = 'p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3';
      tbody.innerHTML = '';

      gridEl.innerHTML = filtered.map((player, idx) => {
        const key = `${player.tag}|${player.name}`;
        const eligibleRank = rankMap.get(key);
        const hasPoints = player.totalPts > 0;
        const isFirst = !player.isAlt && eligibleRank === 1 && hasPoints;
        const isSecond = !player.isAlt && eligibleRank === 2 && hasPoints;
        const isThird = !player.isAlt && eligibleRank === 3 && hasPoints;
        const podium = isFirst ? 1 : (isSecond ? 2 : (isThird ? 3 : 0));
        const isPinned = pinned && isSamePlayer(player, pinned);
        const matchInfo = matchColorMap.get(key);
        const matchColor = matchInfo?.color || '';
        const { rankHtml: rankDiffHtml, ptsHtml: ptsDiffHtml } = getDiffHtml(key);
        const cardClass = getGridCardClass(podium, isPinned);
        let rankHtml = player.isAlt
          ? `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 text-[11px] font-semibold">—</span>`
          : isFirst ? `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-200/90 dark:bg-amber-500/25 text-amber-950 dark:text-amber-300 text-[11px] font-extrabold">1</span>`
          : isSecond ? `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-[11px] font-bold">2</span>`
          : isThird ? `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-orange-200/80 dark:bg-orange-500/25 text-orange-900 dark:text-orange-300 text-[11px] font-bold">3</span>`
          : `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-200/60 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[11px] font-semibold">${hasAnyPoints ? eligibleRank : '—'}</span>`;
        let totalBadgeClass = getTotalBadgeToneClass(podium, isPinned, true);
        let totalBadgeAttrs = '';
        if (matchColor) {
          totalBadgeClass = '';
          totalBadgeAttrs = `data-match-index="${matchInfo.index}" style="background-color: ${hexToRgba(matchColor, dark ? 0.20 : 0.14)}; color: ${matchColor}; box-shadow: inset 0 0 0 1px ${hexToRgba(matchColor, dark ? 0.45 : 0.30)};"`;
        }
        const safePlayerJson = JSON.stringify(player).replace(/'/g, '&#39;');
        const delayMs = animateRows ? Math.min(idx * 14, 240) : 0;
        const starBtnHtml = getRowPinBadgeHtml(isPinned, safePlayerJson, player.tag);
        return `
          <div class="${cardClass}" data-player-key="${escapeHtml(key)}" data-podium="${podium}" data-has-match="${matchColor ? 1 : 0}" style="animation-delay: ${delayMs}ms" onclick='openPlayerModal(${safePlayerJson}, ${eligibleRank || 0})'>
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1 min-w-0">${rankHtml}${rankDiffHtml}${player.isAlt ? '<span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">Alt</span>' : ''}</div>
              <span data-total-badge class="px-2 py-0.5 rounded-lg font-mono text-xs font-extrabold ${totalBadgeClass} shrink-0" ${totalBadgeAttrs}>${player.totalPts.toFixed(2)}</span>
            </div>
            <div class="player-hover-zone min-w-0">
              <div class="flex items-center min-w-0"><span class="font-bold text-sm text-ink dark:text-zinc-100 truncate">${escapeHtml(player.name)}</span>${starBtnHtml}</div>
              <div class="flex items-center justify-between gap-1.5 mt-0.5">
                <button type="button" onclick="event.stopPropagation(); copyText('${escapeHtml(player.tag)}')" class="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 hover:text-ink dark:hover:text-zinc-200 active:scale-95 transition-transform duration-150 truncate" title="Copy Player Tag">${escapeHtml(player.tag)}</button>
                ${ptsDiffHtml}
              </div>
            </div>
            <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-zinc-200/60 dark:border-zinc-700/60 text-center">
              <div class="rounded-lg bg-white/70 dark:bg-zinc-900/60 px-1.5 py-1"><div class="text-[9px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">Wars</div><div class="font-mono text-[11px] font-bold text-ink dark:text-zinc-100">${player.warPts.toFixed(2)}</div></div>
              <div class="rounded-lg bg-white/70 dark:bg-zinc-900/60 px-1.5 py-1"><div class="text-[9px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">CG</div><div class="font-mono text-[11px] font-bold text-ink dark:text-zinc-100">${player.cgPts.toFixed(2)}</div></div>
              <div class="rounded-lg bg-white/70 dark:bg-zinc-900/60 px-1.5 py-1"><div class="text-[9px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">Raids</div><div class="font-mono text-[11px] font-bold text-ink dark:text-zinc-100">${player.raidPts.toFixed(2)}</div></div>
            </div>
          </div>`;
      }).join('');
    } else {
      if (tableWrap) tableWrap.classList.remove('hidden');
      if (gridEl) {
        gridEl.classList.add('hidden');
        gridEl.innerHTML = '';
      }

      tbody.innerHTML = filtered.map((player, idx) => {
        const key = `${player.tag}|${player.name}`;
        const eligibleRank = rankMap.get(key);
        const hasPoints = player.totalPts > 0;
        const isFirst = !player.isAlt && eligibleRank === 1 && hasPoints;
        const isSecond = !player.isAlt && eligibleRank === 2 && hasPoints;
        const isThird = !player.isAlt && eligibleRank === 3 && hasPoints;
        const podium = isFirst ? 1 : (isSecond ? 2 : (isThird ? 3 : 0));
        const isPinned = pinned && isSamePlayer(player, pinned);
        const matchInfo = matchColorMap.get(key);
        const matchColor = matchInfo?.color || '';
        const { rankHtml: rankDiffHtml, ptsHtml: ptsDiffHtml } = getDiffHtml(key);
        const rowClass = getTableRowClass(podium, isPinned);
        let rankHtml = player.isAlt
          ? `<span class="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 text-[11px] sm:text-xs font-semibold">—</span>`
          : isFirst ? `<span class="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-200/85 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300 text-[11px] sm:text-xs font-extrabold">1</span>`
          : isSecond ? `<span class="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-[11px] sm:text-xs font-bold">2</span>`
          : isThird ? `<span class="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-orange-200/75 dark:bg-orange-500/20 text-orange-900 dark:text-orange-300 text-[11px] sm:text-xs font-bold">3</span>`
          : `<span class="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full text-zinc-500 dark:text-zinc-400 text-[11px] sm:text-xs font-semibold">${hasAnyPoints ? eligibleRank : '—'}</span>`;
        const statusPill = player.isAlt
          ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">${escapeHtml(player.eligible)}</span>`
          : `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">${escapeHtml(player.eligible)}</span>`;
        let totalBadgeClass = getTotalBadgeToneClass(podium, isPinned, false);
        let totalBadgeAttrs = '';
        if (matchColor) {
          totalBadgeClass = '';
          totalBadgeAttrs = `data-match-index="${matchInfo.index}" style="background-color: ${hexToRgba(matchColor, dark ? 0.20 : 0.14)}; color: ${matchColor}; box-shadow: inset 0 0 0 1px ${hexToRgba(matchColor, dark ? 0.45 : 0.30)};"`;
        }
        let podiumTag = isFirst ? '<span class="hidden sm:inline-flex shrink-0 ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/75 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300">#1</span>'
          : isSecond ? '<span class="hidden sm:inline-flex shrink-0 ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">#2</span>'
          : isThird ? '<span class="hidden sm:inline-flex shrink-0 ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-200/65 dark:bg-orange-500/20 text-orange-900 dark:text-orange-300">#3</span>' : '';
        const safePlayerJson = JSON.stringify(player).replace(/'/g, '&#39;');
        const delayMs = animateRows ? Math.min(idx * 16, 260) : 0;
        const starBtnHtml = getRowPinBadgeHtml(isPinned, safePlayerJson, player.tag);
        return `
          <tr class="${rowClass}" data-player-key="${escapeHtml(key)}" data-podium="${podium}" data-has-match="${matchColor ? 1 : 0}" style="animation-delay: ${delayMs}ms" onclick='openPlayerModal(${safePlayerJson}, ${eligibleRank || 0})'>
            <td class="py-2.5 sm:py-3.5 pl-2.5 sm:pl-6 pr-1 sm:pr-2 whitespace-nowrap"><div class="flex flex-col items-center justify-center gap-0.5 sm:gap-1 w-6 sm:w-7">${rankHtml}${rankDiffHtml}</div></td>
            <td class="player-hover-zone py-2.5 sm:py-3.5 px-1.5 sm:px-3">
              <div class="player-name-line flex items-center flex-nowrap min-w-0"><span class="font-bold text-xs sm:text-sm text-ink dark:text-zinc-100 truncate">${escapeHtml(player.name)}</span>${podiumTag}${starBtnHtml}</div>
              <div class="flex items-center gap-1.5 sm:gap-2 mt-0.5">
                <button type="button" onclick="event.stopPropagation(); copyText('${escapeHtml(player.tag)}')" class="font-mono text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500 hover:text-ink dark:hover:text-zinc-200 active:scale-95 transition-transform duration-150 whitespace-nowrap" title="Copy Player Tag">${escapeHtml(player.tag)}</button>
                <span class="sm:hidden shrink-0">${player.isAlt ? '<span class="text-[9px] font-semibold text-zinc-400 dark:text-zinc-500">• Alt</span>' : ''}</span>
              </div>
            </td>
            <td class="py-3.5 px-3 hidden sm:table-cell whitespace-nowrap">${statusPill}</td>
            <td class="py-2.5 sm:py-3.5 px-1 sm:px-3 text-right whitespace-nowrap"><div class="font-mono text-[11px] sm:text-sm font-semibold text-ink dark:text-zinc-100">${player.warPts.toFixed(2)}</div><div class="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500">${player.warStars} ★</div></td>
            <td class="py-2.5 sm:py-3.5 px-1 sm:px-3 text-right whitespace-nowrap"><div class="font-mono text-[11px] sm:text-sm font-semibold text-ink dark:text-zinc-100">${player.cgPts.toFixed(2)}</div><div class="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500">${player.cgRaw.toLocaleString()}</div></td>
            <td class="py-2.5 sm:py-3.5 px-1 sm:px-3 text-right whitespace-nowrap"><div class="font-mono text-[11px] sm:text-sm font-semibold text-ink dark:text-zinc-100">${player.raidPts.toFixed(2)}</div><div class="text-[10px] sm:text-[11px] text-zinc-400 dark:text-zinc-500">${player.raidRaw.toLocaleString()}</div></td>
            <td class="py-2.5 sm:py-3.5 pl-1 sm:pl-3 pr-2.5 sm:pr-6 text-right whitespace-nowrap"><div class="flex flex-col items-end gap-0.5 sm:gap-1"><span data-total-badge class="inline-block px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg sm:rounded-xl font-mono text-xs sm:text-sm font-extrabold ${totalBadgeClass}" ${totalBadgeAttrs}>${player.totalPts.toFixed(2)}</span>${ptsDiffHtml}</div></td>
          </tr>`;
      }).join('');
    }
  }

  document.getElementById('tableCountFooter').textContent = `Showing ${filtered.length} of ${currentRows.length} members`;

  renderActivityChart(chartSource, searchQuery, { animate: animateChart });
}

function clearSearch() {
  clearTimeout(searchDebounceTimer);
  document.getElementById('searchInput').value = '';
  renderLeaderboard({ animateRows: false, animateChart: false });
}

function resetFilters() {
  clearTimeout(searchDebounceTimer);
  document.getElementById('searchInput').value = '';
  document.getElementById('hideAltsToggle').checked = false;
  const activitySelect = document.getElementById('activityFilterSelect');
  if (activitySelect) activitySelect.value = 'all';
  document.getElementById('sortSelect').value = 'total';
  renderLeaderboard({ animateRows: false, animateChart: false });
}