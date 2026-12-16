/* --- START OF FILE playerModal.js --- */

let modalScheduleInfo = null;
let modalWarOpen = false;
let modalRaidOpen = false;
let topContributorsMode = 'raid';

function updateModalPinButton() {
  const btn = document.getElementById('modalPinBtn');
  if (!btn || !modalCurrentPlayer) return;
  const pinned = getPinnedPlayer();
  const isPinned = pinned && isSamePlayer(pinned, modalCurrentPlayer);

  const isVer = typeof isTagVerified === 'function' && isTagVerified(modalCurrentPlayer.tag);
  const isLocked = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  if ((isLocked && isPinned) || isVer) {
    btn.textContent = '✓ Verified';
    btn.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 dark:bg-zinc-100/15 text-blue-700 dark:text-zinc-100';
  } else if (isLocked) {
    btn.className = 'hidden';
  } else if (isPinned) {
    btn.textContent = '★ Pinned Account';
    btn.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 active:scale-95 transition-transform duration-150';
  } else {
    btn.textContent = '☆ Pin My Account';
    btn.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 active:scale-95 transition-transform duration-150';
  }
}

function togglePinFromModal() {
  if (modalCurrentPlayer) {
    togglePinPlayer(modalCurrentPlayer);
  }
}

function copyPlayerShareLink() {
  if (!modalCurrentPlayer || typeof buildPlayerShareUrl !== 'function') return;
  const url = buildPlayerShareUrl(currentTab, modalCurrentPlayer);
  copyText(url, `Copied link for ${modalCurrentPlayer.name}!`);
}

function updateProjectedFooterVisibility() {
  const row = document.getElementById('modalProjectedTotalRow');
  if (!row) return;
  const hasRemaining = Boolean(
    modalScheduleInfo &&
    (modalScheduleInfo.remainingRegularWars > 0 || modalScheduleInfo.remainingRaidWeekends > 0)
  );
  row.classList.toggle('is-open', Boolean(hasRemaining && (modalWarOpen || modalRaidOpen)));
}

function setModalPerfSectionState(section, open) {
  if (section === 'war') {
    modalWarOpen = open;
    const panel = document.getElementById('modalWarPerfAccordion');
    const chevron = document.getElementById('modalWarChevron');
    const btn = document.getElementById('modalWarCardBtn');
    if (panel) panel.classList.toggle('is-open', open);
    if (chevron) chevron.classList.toggle('rotate-180', open);
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  } else if (section === 'raid') {
    modalRaidOpen = open;
    const panel = document.getElementById('modalRaidPerfAccordion');
    const chevron = document.getElementById('modalRaidChevron');
    const btn = document.getElementById('modalRaidCardBtn');
    if (panel) panel.classList.toggle('is-open', open);
    if (chevron) chevron.classList.toggle('rotate-180', open);
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  updateProjectedFooterVisibility();
}

function toggleModalPerfSection(section) {
  if (section === 'war') {
    setModalPerfSectionState('war', !modalWarOpen);
  } else if (section === 'raid') {
    setModalPerfSectionState('raid', !modalRaidOpen);
  }
}

function populateModalPerformancePanels(player) {
  modalScheduleInfo = typeof getMonthScheduleInfo === 'function'
    ? getMonthScheduleInfo(currentTab, currentRows)
    : null;

  const sched = modalScheduleInfo || {
    status: 'current',
    totalRaidWeekends: 4,
    elapsedRaidWeekends: 1,
    remainingRaidWeekends: 3,
    isRaidWeekendLive: false,
    totalRegularWars: 11,
    elapsedRegularWars: 1,
    remainingRegularWars: 10,
    inCwlWindow: false
  };

  // --- Regular Clan Wars (automatic month-end expected points) ---
  const activeElapsedWars = Math.max(1, sched.elapsedRegularWars);
  const avgStarsPerWar = player.warStars > 0 && sched.elapsedRegularWars > 0
    ? player.warStars / activeElapsedWars
    : (player.warStars > 0 ? player.warStars : 0);
  const avgWarPtsPerWar = player.warPts > 0
    ? player.warPts / activeElapsedWars
    : 0;
  const estPts = typeof getEstimateMap === 'function' ? getEstimateMap(currentRows).get(`${player.tag}|${player.name}`) : null;
  const projWarTotal = estPts ? Math.round(estPts[1]) : Math.round(player.warPts);
  const estRemWarPts = Math.max(0, projWarTotal - Math.round(player.warPts));

  const warSchedEl = document.getElementById('modalWarScheduleText');
  const warPaceEl = document.getElementById('modalWarPaceText');
  const warEstLabelEl = document.getElementById('modalWarEstLabel');
  const warProjEl = document.getElementById('modalWarProjectedText');

  if (warSchedEl) {
    if (sched.status === 'past') {
      warSchedEl.textContent = 'Season Ended';
    } else if (sched.inCwlWindow) {
      warSchedEl.textContent = `CWL Week • ~${sched.totalRegularWars} left`;
    } else {
      warSchedEl.textContent = `~${sched.remainingRegularWars} war${sched.remainingRegularWars === 1 ? '' : 's'} left`;
    }
  }
  if (warPaceEl) {
    warPaceEl.textContent = player.warPts > 0
      ? `${avgStarsPerWar.toFixed(1)} ★/war (${avgWarPtsPerWar.toFixed(1)} pt)`
      : '0.0 ★/war';
  }
  if (warEstLabelEl && warProjEl) {
    if (sched.remainingRegularWars > 0) {
      warEstLabelEl.textContent = `Est. Month-End (+${sched.remainingRegularWars} left)`;
      warProjEl.textContent = `${projWarTotal} pts (+${estRemWarPts})`;
    } else {
      warEstLabelEl.textContent = 'Final War Score';
      warProjEl.textContent = `${Math.round(player.warPts)} pts`;
    }
  }

  // --- Capital Raids (automatic pace projection + weekend loot) ---
  const avgGoldPerWknd = sched.elapsedRaidWeekends > 0
    ? Math.round(player.raidRaw / sched.elapsedRaidWeekends)
    : player.raidRaw;
  const projRaidTotal = estPts ? Number((estPts[3] - estPts[2]).toFixed(2)) : player.raidPts;
  const estRemRaidPts = Math.max(0, Number((projRaidTotal - player.raidPts).toFixed(2)));

  const raidSchedEl = document.getElementById('modalRaidScheduleText');
  const raidPaceEl = document.getElementById('modalRaidPaceText');
  const raidGainEl = document.getElementById('modalRaidWeekendGain');
  const raidPillEl = document.getElementById('modalRaidWeekendPill');
  const raidEstLabelEl = document.getElementById('modalRaidEstLabel');
  const raidProjEl = document.getElementById('modalRaidProjectedText');

  if (raidSchedEl) {
    if (sched.status === 'past') {
      raidSchedEl.textContent = `${sched.totalRaidWeekends} / ${sched.totalRaidWeekends} (Ended)`;
    } else {
      const liveTag = sched.isRaidWeekendLive ? ' (Live)' : '';
      raidSchedEl.textContent = `${sched.elapsedRaidWeekends} / ${sched.totalRaidWeekends}${liveTag} • ${sched.remainingRaidWeekends} left`;
    }
  }
  if (raidPaceEl) {
    raidPaceEl.textContent = `${avgGoldPerWknd.toLocaleString()} Gold/wknd`;
  }

  const key = `${player.tag}|${player.name}`;
  const wkndGain = currentRaidWeekendDeltas[key] || 0;
  if (raidPillEl) {
    if (wkndGain > 0) {
      raidPillEl.textContent = `+${wkndGain.toLocaleString()} Wknd`;
      raidPillEl.classList.remove('hidden');
    } else {
      raidPillEl.classList.add('hidden');
    }
  }
  if (raidGainEl) {
    if (wkndGain > 0) {
      raidGainEl.textContent = `+${wkndGain.toLocaleString()} Gold (+${(wkndGain / 1250).toFixed(2)} pts)`;
      raidGainEl.className = 'font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400';
    } else if (sched.status === 'past') {
      raidGainEl.textContent = 'Season ended';
      raidGainEl.className = 'font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400';
    } else if (sched.elapsedRaidWeekends === 0) {
      raidGainEl.textContent = 'Awaiting Raid Weekend';
      raidGainEl.className = 'font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400';
    } else {
      raidGainEl.textContent = '0 gained since pre-wknd sync';
      raidGainEl.className = 'font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400';
    }
  }

  if (raidEstLabelEl && raidProjEl) {
    if (sched.remainingRaidWeekends > 0) {
      raidEstLabelEl.textContent = `Est. Month-End (+${sched.remainingRaidWeekends} left)`;
      raidProjEl.textContent = `${projRaidTotal.toFixed(2)} pts (+${estRemRaidPts.toFixed(1)})`;
    } else {
      raidEstLabelEl.textContent = 'Final Raid Score';
      raidProjEl.textContent = `${player.raidPts.toFixed(2)} pts`;
    }
  }

  // --- Combined Month-End Projection with clear War + Raid breakdown ---
  const totalProjEl = document.getElementById('modalProjectedTotalVal');
  if (totalProjEl) {
    const projCgTotal = estPts ? Number((estPts[2] - estPts[1]).toFixed(2)) : Math.min(100, player.cgPts);
    const projTotal = projWarTotal + projCgTotal + projRaidTotal;
    totalProjEl.textContent = `${projTotal.toFixed(2)} pts (+${estRemWarPts} War • +${estRemRaidPts.toFixed(1)} Raid)`;
  }
}

function openPlayerModal(player, eligibleRank, initialPerfSection = '') {
  modalCurrentTag = player.tag;
  modalCurrentPlayer = player;
  modalCurrentRank = eligibleRank;

  document.getElementById('modalPlayerName').textContent = player.name;
  document.getElementById('modalPlayerTag').textContent = player.tag;

  const openCocBtn = document.getElementById('modalOpenCocBtn');
  if (openCocBtn) {
    const cocUrl = typeof getClashPlayerProfileUrl === 'function' ? getClashPlayerProfileUrl(player.tag) : '';
    if (cocUrl) { openCocBtn.href = cocUrl; openCocBtn.classList.remove('hidden'); }
    else { openCocBtn.removeAttribute('href'); openCocBtn.classList.add('hidden'); }
    let profBtn = document.getElementById('modalProfileBtn');
    if (!profBtn && openCocBtn.parentElement) {
      profBtn = document.createElement('button');
      profBtn.id = 'modalProfileBtn'; profBtn.type = 'button';
      profBtn.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-sky-300 active:scale-95 transition-transform duration-150';
      profBtn.textContent = 'Profile';
      openCocBtn.parentElement.insertBefore(profBtn, openCocBtn);
    }
    if (profBtn) {
      if (cocUrl) { profBtn.classList.remove('hidden'); profBtn.onclick = () => { closeModal('playerModal'); if (typeof viewPlayerInProfile === 'function') viewPlayerInProfile(player.tag, player.name); }; }
      else profBtn.classList.add('hidden');
    }
  }

  const rankBadge = document.getElementById('modalRankBadge');
  rankBadge.textContent = player.isAlt ? 'Excluded Alt' : `Rank #${eligibleRank}`;
  rankBadge.className = eligibleRank === 1 && !player.isAlt
    ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300'
    : 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200';

  const eligBadge = document.getElementById('modalEligibilityBadge');
  eligBadge.textContent = player.eligible;
  eligBadge.className = player.isAlt
    ? 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
    : 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';

  updateModalPinButton();

  const gapBox = document.getElementById('modalGapBox');
  const gapHeadline = document.getElementById('modalGapHeadline');
  const gapTasks = document.getElementById('modalGapTasks');

  if (currentLeader && currentLeader.totalPts > 0) {
    gapBox.classList.remove('hidden');
    if (!player.isAlt && eligibleRank === 1) {
      gapBox.className = 'rounded-2xl p-3.5 text-xs bg-amber-500/10 text-amber-900 dark:text-amber-200';
      gapHeadline.textContent = 'Current #1 Gold Pass Leader!';
      if (currentRunnerUp && currentRunnerUp.totalPts > 0) {
        const margin = (player.totalPts - currentRunnerUp.totalPts).toFixed(2);
        gapTasks.textContent = `Leading #2 (${currentRunnerUp.name}) by +${margin} pts.`;
      } else {
        gapTasks.textContent = 'Currently holding the #1 eligible spot.';
      }
    } else {
      const gap = Number((currentLeader.totalPts - player.totalPts).toFixed(2));
      if (gap > 0) {
        const starsNeeded = Math.ceil(gap / 2);
        const cgNeeded = Math.ceil(gap * 100);
        const raidGoldNeeded = Math.ceil(gap * 1250);
        gapBox.className = 'rounded-2xl p-3.5 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200';
        gapHeadline.textContent = `${gap.toFixed(2)} pts behind #1 (${currentLeader.name})${player.isAlt ? ' / Excluded Alt' : ''}`;
        gapTasks.textContent = `≈ ${starsNeeded} War ★ / ${cgNeeded.toLocaleString()} CG pts / ${raidGoldNeeded.toLocaleString()} Capital Gold`;
      } else if (gap === 0) {
        gapBox.className = 'rounded-2xl p-3.5 text-xs bg-emerald-500/10 text-emerald-800 dark:text-emerald-200';
        gapHeadline.textContent = `Tied on points with #1 (${currentLeader.name})!`;
        gapTasks.textContent = 'Tiebreaker favors War Pts, then alphabetical name.';
      } else {
        gapBox.className = 'rounded-2xl p-3.5 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300';
        gapHeadline.textContent = `${Math.abs(gap).toFixed(2)} pts ahead of eligible #1 (${currentLeader.name})`;
        gapTasks.textContent = 'Account is marked as Excluded Alt (ineligible for Gold Pass).';
      }
    }
  } else {
    gapBox.classList.add('hidden');
  }

  document.getElementById('modalWarFormula').textContent =
    player.warPts === Number((player.warStars * 2).toFixed(2))
      ? `${player.warStars} valid stars × 2`
      : `${player.warStars} ★ (2x / 1x rules)`;
  document.getElementById('modalWarPts').textContent = `${player.warPts.toFixed(2)} pts`;

  document.getElementById('modalCgFormula').textContent = `${player.cgRaw.toLocaleString()} CG points ÷ 100`;
  document.getElementById('modalCgPts').textContent = `${player.cgPts.toFixed(2)} pts`;

  document.getElementById('modalRaidFormula').textContent = `${player.raidRaw.toLocaleString()} Capital Gold ÷ 1,250`;
  document.getElementById('modalRaidPts').textContent = `${player.raidPts.toFixed(2)} pts`;

  document.getElementById('modalTotalPts').textContent = `${player.totalPts.toFixed(2)} pts`;

  const notesWrap = document.getElementById('modalNotesWrap');
  if (player.notes) {
    document.getElementById('modalNotesText').textContent = player.notes;
    notesWrap.classList.remove('hidden');
  } else {
    notesWrap.classList.add('hidden');
  }

  const barWrap = document.getElementById('modalBreakdownBarWrap');
  const barWar = document.getElementById('modalBarWar');
  const barCg = document.getElementById('modalBarCg');
  const barRaid = document.getElementById('modalBarRaid');

  if (player.totalPts > 0) {
    barWrap.classList.remove('hidden');
    barWar.style.width = '0%';
    barCg.style.width = '0%';
    barRaid.style.width = '0%';
  } else {
    barWrap.classList.add('hidden');
  }

  populateModalPerformancePanels(player);
  setModalPerfSectionState('war', initialPerfSection === 'war');
  setModalPerfSectionState('raid', initialPerfSection === 'raid');

  openModalEl('playerModal');

  if (player.totalPts > 0) {
    const warPct = (player.warPts / player.totalPts) * 100;
    const cgPct = (player.cgPts / player.totalPts) * 100;
    const raidPct = (player.raidPts / player.totalPts) * 100;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        barWar.style.width = `${warPct.toFixed(1)}%`;
        barCg.style.width = `${cgPct.toFixed(1)}%`;
        barRaid.style.width = `${raidPct.toFixed(1)}%`;
      });
    });
  }
}

function openTopContributorsModal(mode = 'raid') {
  if (currentTab === 'Overview' || currentRows.length === 0) return;
  topContributorsMode = mode === 'war' ? 'war' : 'raid';
  renderTopContributorsModal();
  openModalEl('topContributorsModal');
}

function switchTopContributorsMode(mode) {
  topContributorsMode = mode === 'war' ? 'war' : 'raid';
  renderTopContributorsModal();
}

function renderTopContributorsModal() {
  const titleEl = document.getElementById('topContribTitle');
  const subEl = document.getElementById('topContribSubtitle');
  const raidBtn = document.getElementById('topTabRaidBtn');
  const warBtn = document.getElementById('topTabWarBtn');
  const summaryEl = document.getElementById('topContribSummaryStrip');
  const listEl = document.getElementById('topContribList');
  const footerEl = document.getElementById('topContribFooterNote');
  if (!listEl || !summaryEl) return;

  const isRaid = topContributorsMode === 'raid';
  const activeTabCls = 'flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs transition-colors';
  const idleTabCls = 'flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200 transition-colors';
  if (raidBtn) raidBtn.className = isRaid ? activeTabCls : idleTabCls;
  if (warBtn) warBtn.className = !isRaid ? activeTabCls : idleTabCls;

  const sched = typeof getMonthScheduleInfo === 'function'
    ? getMonthScheduleInfo(currentTab, currentRows)
    : null;
  const eligibleRanking = [...currentRows]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));
  const rankMap = new Map();
  eligibleRanking.forEach((p, idx) => rankMap.set(`${p.tag}|${p.name}`, idx + 1));

  if (isRaid) {
    const sorted = [...currentRows]
      .filter(p => p.raidRaw > 0)
      .sort(compareByRaid);
    const top10 = sorted.slice(0, 10);
    const clanGold = sorted.reduce((sum, p) => sum + p.raidRaw, 0);
    const totalWkndGain = sorted.reduce((sum, p) => sum + (currentRaidWeekendDeltas[`${p.tag}|${p.name}`] || 0), 0);
    const wkndInfo = sched
      ? `${sched.elapsedRaidWeekends}/${sched.totalRaidWeekends} Raid Weekends${sched.isRaidWeekendLive ? ' (Live)' : ''}`
      : currentTab;

    if (titleEl) titleEl.textContent = 'Top 10 Capital Raiders';
    if (subEl) subEl.textContent = `${currentTab} • ${wkndInfo}`;
    if (footerEl) footerEl.textContent = 'Tap any player for Raid pace & estimation • Weekend loot compares vs pre-weekend snapshot.';

    summaryEl.innerHTML = `
      <div>
        <div class="text-[10px] font-medium text-muted dark:text-zinc-400">Clan Total</div>
        <div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100 mt-0.5">${clanGold.toLocaleString()}</div>
      </div>
      <div>
        <div class="text-[10px] font-medium text-muted dark:text-zinc-400">Top Raider</div>
        <div class="text-xs font-extrabold text-amber-700 dark:text-amber-300 truncate mt-0.5">${top10[0] ? escapeHtml(top10[0].name) : '—'}</div>
      </div>
      <div>
        <div class="text-[10px] font-medium text-muted dark:text-zinc-400">This Weekend</div>
        <div class="font-mono text-xs font-extrabold ${totalWkndGain > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'} mt-0.5">${totalWkndGain > 0 ? `+${totalWkndGain.toLocaleString()}` : 'Pending'}</div>
      </div>
    `;

    if (top10.length === 0) {
      listEl.innerHTML = `<div class="py-8 text-center text-xs text-muted dark:text-zinc-400">No Capital Gold recorded for ${escapeHtml(currentTab)} yet.</div>`;
      return;
    }

    listEl.innerHTML = top10.map((p, idx) => {
      const key = `${p.tag}|${p.name}`;
      const eligibleRank = rankMap.get(key) || 0;
      const sharePct = clanGold > 0 ? ((p.raidRaw / clanGold) * 100).toFixed(1) : '0.0';
      const wkndGain = currentRaidWeekendDeltas[key] || 0;
      const safePlayerJson = JSON.stringify(p).replace(/'/g, '&#39;');
      const is1 = idx === 0;

      return `
        <button type="button" onclick='closeModal("topContributorsModal"); openPlayerModal(${safePlayerJson}, ${eligibleRank}, "raid")'
          class="w-full text-left rounded-2xl ${is1 ? 'bg-amber-500/10 border border-amber-300/60 dark:border-amber-500/30' : 'bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800'} p-3 flex items-center justify-between gap-3 active:scale-[0.985] transition-transform duration-150">
          <div class="flex items-center gap-3 min-w-0">
            <span class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${is1 ? 'bg-amber-200 dark:bg-amber-500/25 text-amber-950 dark:text-amber-300' : 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'}">${idx + 1}</span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-sm font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(p.name)}</span>
                ${p.isAlt ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-zinc-200 dark:bg-zinc-700 text-zinc-500 dark:text-zinc-300">Alt</span>' : ''}
              </div>
              <div class="flex items-center gap-2 text-[11px] text-muted dark:text-zinc-400 mt-0.5">
                <span class="font-mono">${sharePct}% of clan</span>
                ${wkndGain > 0 ? `<span class="font-mono font-bold text-emerald-700 dark:text-emerald-400">+${wkndGain.toLocaleString()} wknd</span>` : ''}
              </div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-mono text-xs sm:text-sm font-extrabold text-ink dark:text-zinc-100">${p.raidRaw.toLocaleString()}</div>
            <div class="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">${p.raidPts.toFixed(2)} pts</div>
          </div>
        </button>
      `;
    }).join('');
  } else {
    const sorted = [...currentRows]
      .filter(p => p.warStars > 0)
      .sort(compareByWar);
    const top10 = sorted.slice(0, 10);
    const clanStars = sorted.reduce((sum, p) => sum + p.warStars, 0);
    const clanWarPts = sorted.reduce((sum, p) => sum + p.warPts, 0);
    const warInfo = sched
      ? (sched.inCwlWindow ? 'CWL Week (Regular Wars Paused)' : `${sched.elapsedRegularWars}/${sched.totalRegularWars} Regular Wars`)
      : currentTab;

    if (titleEl) titleEl.textContent = 'Top 10 War Contributors';
    if (subEl) subEl.textContent = `${currentTab} • ${warInfo}`;
    if (footerEl) footerEl.textContent = 'Tap any player for War projection • Ties broken by total score.';

    summaryEl.innerHTML = `
      <div>
        <div class="text-[10px] font-medium text-muted dark:text-zinc-400">Clan Stars</div>
        <div class="font-mono text-xs font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">${clanStars} ★</div>
      </div>
      <div>
        <div class="text-[10px] font-medium text-muted dark:text-zinc-400">Top Striker</div>
        <div class="text-xs font-extrabold text-ink dark:text-zinc-100 truncate mt-0.5">${top10[0] ? escapeHtml(top10[0].name) : '—'}</div>
      </div>
      <div>
        <div class="text-[10px] font-medium text-muted dark:text-zinc-400">Clan War Pts</div>
        <div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100 mt-0.5">${clanWarPts.toFixed(1)}</div>
      </div>
    `;

    if (top10.length === 0) {
      listEl.innerHTML = `<div class="py-8 text-center text-xs text-muted dark:text-zinc-400">No Regular War stars recorded for ${escapeHtml(currentTab)} yet.</div>`;
      return;
    }

    listEl.innerHTML = top10.map((p, idx) => {
      const key = `${p.tag}|${p.name}`;
      const eligibleRank = rankMap.get(key) || 0;
      const eff = p.warStars > 0 ? (p.warPts / p.warStars).toFixed(2) : '0.00';
      const safePlayerJson = JSON.stringify(p).replace(/'/g, '&#39;');
      const is1 = idx === 0;

      return `
        <button type="button" onclick='closeModal("topContributorsModal"); openPlayerModal(${safePlayerJson}, ${eligibleRank}, "war")'
          class="w-full text-left rounded-2xl ${is1 ? 'bg-rose-500/10 border border-rose-300/60 dark:border-rose-500/30' : 'bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800'} p-3 flex items-center justify-between gap-3 active:scale-[0.985] transition-transform duration-150">
          <div class="flex items-center gap-3 min-w-0">
            <span class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${is1 ? 'bg-rose-200 dark:bg-rose-500/25 text-rose-950 dark:text-rose-300' : 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'}">${idx + 1}</span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-sm font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(p.name)}</span>
                ${p.isAlt ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-zinc-200 dark:bg-zinc-700 text-zinc-500 dark:text-zinc-300">Alt</span>' : ''}
              </div>
              <div class="text-[11px] font-mono text-muted dark:text-zinc-400 mt-0.5">${eff} pts / ★ avg</div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-mono text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400">${p.warStars} ★</div>
            <div class="font-mono text-[11px] font-semibold text-ink dark:text-zinc-200">${p.warPts.toFixed(2)} pts</div>
          </div>
        </button>
      `;
    }).join('');
  }
}