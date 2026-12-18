/* --- START OF FILE modals.js --- */

(function mountTemplates() {
  const overviewEl = document.getElementById('overviewSection');
  if (overviewEl) {
    overviewEl.innerHTML = `
      <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-6 sm:p-8 shadow-apple">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-line dark:border-zinc-800">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 mb-3">Monthly Clan Reward Program</span>
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink dark:text-zinc-100">How the Gold Pass Giveaway Works</h2>
            <p class="mt-1.5 text-sm text-muted dark:text-zinc-400 max-w-2xl">Every month, active members earn cumulative points across Regular Wars, Clan Games, and Capital Raids. The #1 eligible player at month-end wins a free Clash of Clans Gold Pass.</p>
          </div>
          <button type="button" onclick="openDefaultMonth()" class="self-start md:self-center inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.97] transition-transform duration-150 shadow-xs shrink-0">
            <span>View Live Standings</span>
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
          <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2 mb-3">
                <h3 class="text-base font-bold text-ink dark:text-zinc-100">Regular Clan Wars</h3>
                <span class="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-200">2 or 1 pt / ★</span>
              </div>
              <p class="text-xs text-muted dark:text-zinc-400 leading-relaxed">Earn <strong>2 pts/star</strong> on your mirror or higher (e.g., #23 hits #23 or #1–#22). <strong>Top 5</strong> earn 2 pts/star anywhere in enemy Top 5 (#6–#50 = 1 pt/star). <strong>Safety Net:</strong> If a teammate hit your mirror (e.g., #30 hit your #23), #30–#1 earn 2 pts/star. Hitting below your allowed target (e.g., #24–#50, or #31–#50 with safety net) earns <strong>1 pt/star</strong>.</p>
            </div>
            <div class="mt-4 pt-3 border-t border-zinc-200/70 dark:border-zinc-700/70 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">CWL stars are excluded for roster fairness.</div>
          </div>
          <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2 mb-3">
                <h3 class="text-base font-bold text-ink dark:text-zinc-100">Clan Games</h3>
                <span class="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-200">Points ÷ 100</span>
              </div>
              <p class="text-xs text-muted dark:text-zinc-400 leading-relaxed">Your total Clan Games score divided by <strong>100</strong>. Maxing out at 4,000 points awards a clean <strong>40.00 activity points</strong> toward the monthly leaderboard.</p>
            </div>
            <div class="mt-4 pt-3 border-t border-zinc-200/70 dark:border-zinc-700/70 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Example: 4,000 CG pts = 40.00 pts</div>
          </div>
          <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-5 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2 mb-3">
                <h3 class="text-base font-bold text-ink dark:text-zinc-100">Raid Weekends</h3>
                <span class="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-200">Gold ÷ 1,250</span>
              </div>
              <p class="text-xs text-muted dark:text-zinc-400 leading-relaxed">Total Capital Gold looted across weekend raids divided by <strong>1,250</strong>. Consistent 6/6 raid hits every weekend steadily stack up major points.</p>
            </div>
            <div class="mt-4 pt-3 border-t border-zinc-200/70 dark:border-zinc-700/70 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Example: 25,000 Capital Gold = 20.00 pts</div>
          </div>
        </div>
      </div>

      <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-6 shadow-apple">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="text-base font-bold text-ink dark:text-zinc-100">Monthly Standings Summary</h3>
            <p class="text-xs text-muted dark:text-zinc-400">Top standings across active &amp; recent months</p>
          </div>
          <button type="button" onclick="openArchiveModal()" class="text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-ink dark:hover:text-white active:scale-95 transition-transform duration-150">View All →</button>
        </div>
        <div id="overviewStandingsGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"></div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-6 shadow-apple">
          <h3 class="text-base font-bold text-ink dark:text-zinc-100 flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>Eligibility &amp; Clan Activity Rules</h3>
          <ul class="mt-4 space-y-3 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
            <li class="flex items-start gap-2.5"><span class="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">✓</span><span><strong>Auto-Tracked via ClashPerk:</strong> No manual screenshot submissions needed—war stars, CG, and raid loot are synced directly.</span></li>
            <li class="flex items-start gap-2.5"><span class="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">✓</span><span><strong>Alt Eligibility Rules:</strong> Specific alt accounts marked <code class="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-mono text-xs">No (Alt)</code> are excluded from winning, while other approved alt accounts remain eligible.</span></li>
            <li class="flex items-start gap-2.5"><span class="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">✓</span><span><strong>Leaving Pauses Progress:</strong> Leaving the clan pauses point accumulation; members must remain active in <strong>mEtEorsClashed5</strong>.</span></li>
          </ul>
        </div>
        <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-6 shadow-apple">
          <h3 class="text-base font-bold text-ink dark:text-zinc-100 flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-amber-500"></span>Winner Verification &amp; Prize Delivery</h3>
          <ul class="mt-4 space-y-3 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
            <li class="flex items-start gap-2.5"><span class="text-amber-600 dark:text-amber-400 font-bold mt-0.5">•</span><span><strong>7-Day Claim Window:</strong> If you finish in <strong>#1</strong>, you must still be in the clan, respond online to confirm presence, and claim within <strong>7 days</strong> before the pass rolls over to <strong>#2</strong>.</span></li>
            <li class="flex items-start gap-2.5"><span class="text-amber-600 dark:text-amber-400 font-bold mt-0.5">•</span><span><strong>Global &amp; Regional Delivery:</strong> Delivered via direct Player Tag top-up (SEAGM Global) or country-matched Google Play / Apple gift cards for international winners.</span></li>
          </ul>
        </div>
      </div>
    `;
  }

  const modalsEl = document.getElementById('modalsContainer');
  if (modalsEl) {
    modalsEl.innerHTML = `
      <!-- Player Breakdown Detail Modal -->
      <div id="playerModal" role="dialog" aria-modal="true" aria-labelledby="modalPlayerName" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'playerModal')">
        <div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('playerModal')"></div>
        <div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-md w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-line dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900">
            <div>
              <div class="flex items-center gap-2"><span id="modalRankBadge" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200">#1</span><span id="modalEligibilityBadge" class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">Eligible</span></div>
              <h3 id="modalPlayerName" class="text-xl font-extrabold text-ink dark:text-zinc-100 mt-2">Player Name</h3>
              <div class="mt-1.5 flex flex-wrap items-center gap-2">
                <button id="modalCopyTagBtn" type="button" onclick="copyModalTag()" aria-label="Copy player tag" class="inline-flex items-center gap-1.5 text-xs font-mono text-muted dark:text-zinc-400 hover:text-ink dark:hover:text-white active:scale-95 transition-transform duration-150"><span id="modalPlayerTag">#TAG</span><span class="underline">Copy tag</span></button>
                <button id="modalPinBtn" type="button" onclick="togglePinFromModal()" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 active:scale-95 transition-transform duration-150">☆ Pin My Account</button>
                <a id="modalOpenCocBtn" href="#" target="_blank" rel="noopener noreferrer" title="Open player profile in Clash of Clans" aria-label="Open player profile in Clash of Clans"
                  class="hidden inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 active:scale-95 transition-transform duration-150">
                  <span>Open in CoC</span>
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                </a>
                <button id="modalShareBtn" type="button" onclick="copyPlayerShareLink()" title="Copy direct link to this player" aria-label="Copy direct link to this player" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 active:scale-95 transition-transform duration-150">
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                  <span>Share Link</span>
                </button>
              </div>
            </div>
            <button type="button" onclick="closeModal('playerModal')" aria-label="Close player breakdown" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90 transition-transform duration-150">✕</button>
          </div>
          <div class="px-6 py-4 space-y-3 overflow-y-auto overscroll-contain flex-1">
            <div id="modalGapBox" class="hidden rounded-2xl p-3.5 text-xs">
              <div id="modalGapHeadline" class="font-bold"></div>
              <div id="modalGapTasks" class="mt-1 text-[11px] opacity-85"></div>
            </div>

            <div id="modalBreakdownBarWrap" class="hidden rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3">
              <div class="flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-2">
                <span>Score Breakdown</span>
                <div class="flex items-center gap-2.5 text-[10px]">
                  <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-rose-500"></span>Wars</span>
                  <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-zinc-500 dark:bg-zinc-400"></span>CG</span>
                  <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-amber-500"></span>Raids</span>
                </div>
              </div>
              <div class="h-2.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden flex">
                <div id="modalBarWar" class="h-full bg-rose-500 transition-[width] duration-500 ease-out" style="width: 0%"></div>
                <div id="modalBarCg" class="h-full bg-zinc-500 dark:bg-zinc-400 transition-[width] duration-500 ease-out" style="width: 0%"></div>
                <div id="modalBarRaid" class="h-full bg-amber-500 transition-[width] duration-500 ease-out" style="width: 0%"></div>
              </div>
            </div>

            <!-- Regular Clan Wars (Clickable for Automatic Pace & Projection) -->
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 overflow-hidden">
              <button id="modalWarCardBtn" type="button" onclick="toggleModalPerfSection('war')" aria-expanded="false"
                class="w-full text-left p-3.5 flex items-center justify-between gap-3 hover:bg-zinc-100/70 dark:hover:bg-zinc-800 active:scale-[0.99] transition-transform duration-150">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-bold text-ink dark:text-zinc-100">Regular Clan Wars</span>
                    <span class="text-[10px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded-full">Pace &amp; Est.</span>
                  </div>
                  <div id="modalWarFormula" class="text-[11px] font-mono text-muted dark:text-zinc-400 mt-0.5">0 valid stars × 2</div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <div id="modalWarPts" class="text-base font-bold font-mono text-ink dark:text-zinc-100">0.00 pts</div>
                  <svg id="modalWarChevron" class="w-4 h-4 text-zinc-400 transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
                </div>
              </button>
              <div id="modalWarPerfAccordion" class="accordion-panel">
                <div class="accordion-inner">
                  <div class="px-3.5 pb-3.5 pt-2.5 border-t border-zinc-200/70 dark:border-zinc-700/70 space-y-2 text-xs">
                    <div class="grid grid-cols-2 gap-2">
                      <div class="rounded-xl bg-white dark:bg-zinc-900 p-2.5">
                        <div class="text-[10px] text-muted dark:text-zinc-400">Regular Wars (2d/war)</div>
                        <div id="modalWarScheduleText" class="font-mono font-bold text-ink dark:text-zinc-100 mt-0.5">—</div>
                      </div>
                      <div class="rounded-xl bg-white dark:bg-zinc-900 p-2.5">
                        <div class="text-[10px] text-muted dark:text-zinc-400">Your Pace</div>
                        <div id="modalWarPaceText" class="font-mono font-bold text-ink dark:text-zinc-100 mt-0.5">—</div>
                      </div>
                    </div>
                    <div id="modalWarEstRow" class="rounded-xl bg-white dark:bg-zinc-900 p-2.5 flex items-center justify-between gap-2">
                      <span id="modalWarEstLabel" class="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">Projected War Finish</span>
                      <span id="modalWarProjectedText" class="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">0.00 pts</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Clan Games -->
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5 flex items-center justify-between"><div><div class="text-xs font-bold text-ink dark:text-zinc-100">Clan Games</div><div id="modalCgFormula" class="text-[11px] font-mono text-muted dark:text-zinc-400 mt-0.5">0 CG points ÷ 100</div></div><div id="modalCgPts" class="text-base font-bold font-mono text-ink dark:text-zinc-100">0.00 pts</div></div>

            <!-- Capital Raids (Clickable for Automatic Pace, Weekend Gain & Projection) -->
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 overflow-hidden">
              <button id="modalRaidCardBtn" type="button" onclick="toggleModalPerfSection('raid')" aria-expanded="false"
                class="w-full text-left p-3.5 flex items-center justify-between gap-3 hover:bg-zinc-100/70 dark:hover:bg-zinc-800 active:scale-[0.99] transition-transform duration-150">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs font-bold text-ink dark:text-zinc-100">Capital Raids</span>
                    <span class="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded-full">Pace &amp; Est.</span>
                    <span id="modalRaidWeekendPill" class="hidden text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 px-1.5 py-0.5 rounded-full">+0 Wknd</span>
                  </div>
                  <div id="modalRaidFormula" class="text-[11px] font-mono text-muted dark:text-zinc-400 mt-0.5">0 Capital Gold ÷ 1,250</div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <div id="modalRaidPts" class="text-base font-bold font-mono text-ink dark:text-zinc-100">0.00 pts</div>
                  <svg id="modalRaidChevron" class="w-4 h-4 text-zinc-400 transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
                </div>
              </button>
              <div id="modalRaidPerfAccordion" class="accordion-panel">
                <div class="accordion-inner">
                  <div class="px-3.5 pb-3.5 pt-2.5 border-t border-zinc-200/70 dark:border-zinc-700/70 space-y-2 text-xs">
                    <div class="grid grid-cols-2 gap-2">
                      <div class="rounded-xl bg-white dark:bg-zinc-900 p-2.5">
                        <div class="text-[10px] text-muted dark:text-zinc-400">Raid Weekends</div>
                        <div id="modalRaidScheduleText" class="font-mono font-bold text-ink dark:text-zinc-100 mt-0.5">—</div>
                      </div>
                      <div class="rounded-xl bg-white dark:bg-zinc-900 p-2.5">
                        <div class="text-[10px] text-muted dark:text-zinc-400">Avg / Weekend</div>
                        <div id="modalRaidPaceText" class="font-mono font-bold text-ink dark:text-zinc-100 mt-0.5">—</div>
                      </div>
                    </div>
                    <div class="rounded-xl bg-white dark:bg-zinc-900 p-2.5 flex items-center justify-between gap-2">
                      <span class="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">This Weekend's Loot</span>
                      <span id="modalRaidWeekendGain" class="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">Tracking starts next sync</span>
                    </div>
                    <div id="modalRaidEstRow" class="rounded-xl bg-white dark:bg-zinc-900 p-2.5 flex items-center justify-between gap-2">
                      <span id="modalRaidEstLabel" class="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">Projected Raid Finish</span>
                      <span id="modalRaidProjectedText" class="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">0.00 pts</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div id="modalNotesWrap" class="hidden rounded-2xl bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200"><span class="font-semibold">Sheet Note:</span> <span id="modalNotesText"></span></div>
          </div>
          <div class="px-6 py-4 border-t border-line dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wider text-muted dark:text-zinc-400">Total Monthly Score</span>
              <span id="modalTotalPts" class="text-2xl font-extrabold font-mono text-ink dark:text-zinc-100">0.00 pts</span>
            </div>
            <div id="modalProjectedTotalRow" class="accordion-panel">
              <div class="accordion-inner">
                <div class="mt-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                  <span class="font-semibold text-zinc-600 dark:text-zinc-400">Est. Finish <span class="text-[10px] font-normal">(at current pace)</span></span>
                  <span id="modalProjectedTotalVal" class="font-mono font-extrabold text-blue-600 dark:text-white text-right">0.00 pts</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Top 10 Contributors Modal (Capital Raiders & War Stars) -->
      <div id="topContributorsModal" role="dialog" aria-modal="true" aria-labelledby="topContribTitle" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'topContributorsModal')">
        <div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('topContributorsModal')"></div>
        <div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-md w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()">
          <div class="px-6 pt-5 pb-3 border-b border-line dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h3 id="topContribTitle" class="text-lg font-extrabold text-ink dark:text-zinc-100">Top 10 Capital Raiders</h3>
                <p id="topContribSubtitle" class="text-xs text-muted dark:text-zinc-400 mt-0.5">—</p>
              </div>
              <button type="button" onclick="closeModal('topContributorsModal')" aria-label="Close top contributors modal" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90 transition-transform duration-150">✕</button>
            </div>
            <div class="inline-flex p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800 w-full">
              <button id="topTabRaidBtn" type="button" onclick="switchTopContributorsMode('raid')" class="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold transition-colors">Top 10 Raiders</button>
              <button id="topTabWarBtn" type="button" onclick="switchTopContributorsMode('war')" class="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold transition-colors">Top 10 War Stars</button>
            </div>
          </div>
          <div id="topContribSummaryStrip" class="px-6 py-3 bg-zinc-50/70 dark:bg-zinc-800/40 border-b border-line dark:border-zinc-800 grid grid-cols-3 gap-2 text-center shrink-0"></div>
          <div id="topContribList" class="px-6 py-4 space-y-2 overflow-y-auto overscroll-contain flex-1"></div>
          <div id="topContribFooterNote" class="px-6 py-3 border-t border-line dark:border-zinc-800 text-[11px] text-muted dark:text-zinc-400 shrink-0 bg-white dark:bg-zinc-900">
            Tap any player to view their monthly pace &amp; projection.
          </div>
        </div>
      </div>

      <!-- Rules & Point Formulas Modal -->
      <div id="rulesModal" role="dialog" aria-modal="true" aria-labelledby="rulesModalTitle" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'rulesModal')">
        <div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('rulesModal')"></div>
        <div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-lg w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between px-6 pt-5 pb-2 shrink-0 bg-white dark:bg-zinc-900">
            <div><h3 id="rulesModalTitle" class="text-lg font-extrabold text-ink dark:text-zinc-100">Giveaway Rules &amp; Point Formulas</h3><p class="text-xs text-muted dark:text-zinc-400">mEtEorsClashed5 Monthly Gold Pass System</p></div>
            <button type="button" onclick="closeModal('rulesModal')" aria-label="Close rules modal" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90 transition-transform duration-150">✕</button>
          </div>
          <div class="px-6 py-4 space-y-4 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 overflow-y-auto overscroll-contain flex-1">
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-4 space-y-2">
              <div class="font-bold text-ink dark:text-zinc-100 flex items-center justify-between">
                <span>Regular Wars</span>
                <span class="font-mono text-xs px-2 py-0.5 rounded bg-white dark:bg-zinc-900">2 or 1 pt / ★</span>
              </div>
              <ul class="text-xs leading-relaxed space-y-1.5 list-disc pl-4">
                <li><strong>Mirror or Higher (2 pts/star):</strong> Hit your mirror number or higher (e.g., #23 hits #23 or #1–#22).</li>
                <li><strong>Top 5 Rule (2 pts/star):</strong> Top 5 players may hit anywhere inside the enemy Top 5. Hitting #6–#50 earns <strong>1 pt/star</strong>.</li>
                <li><strong>Mirror Safety Net (2 pts/star):</strong> If another clan member attacked your mirror, you may also attack their mirror and above (e.g., if #30 attacked your mirror #23, you get 2 pts/star on #30–#1; hitting #31–#50 earns <strong>1 pt/star</strong>).</li>
                <li><strong>Dropping Lower (1 pt/star):</strong> Attacking below your mirror/allowed safety net (e.g., #23 hitting #24–#50) earns <strong>1 point per star</strong> instead of 2.</li>
                <li><strong>CWL stars are excluded</strong> so non-rostered members aren't disadvantaged.</li>
              </ul>
            </div>
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-4 space-y-2"><div class="font-bold text-ink dark:text-zinc-100 flex items-center justify-between"><span>Clan Games</span><span class="font-mono text-xs px-2 py-0.5 rounded bg-white dark:bg-zinc-900">CG Points ÷ 100</span></div><p class="text-xs leading-relaxed">Every 100 Clan Games points earns 1.00 leaderboard point (4,000 max score = 40.00 pts).</p></div>
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-4 space-y-2"><div class="font-bold text-ink dark:text-zinc-100 flex items-center justify-between"><span>Capital Raids</span><span class="font-mono text-xs px-2 py-0.5 rounded bg-white dark:bg-zinc-900">Capital Gold ÷ 1,250</span></div><p class="text-xs leading-relaxed">Total Capital Gold looted during Raid Weekends divided by 1,250 (e.g., 25,000 looted = 20.00 pts).</p></div>
            <div class="rounded-2xl bg-amber-500/10 p-4 space-y-2 text-amber-900 dark:text-amber-200"><div class="font-bold">Claiming &amp; Delivery Rules</div><ul class="text-xs space-y-1.5 list-disc pl-4"><li>Leaving the clan pauses your point progress.</li><li>The #1 eligible finisher must still be in <strong>mEtEorsClashed5</strong>, respond online to confirm presence, and claim within <strong>7 days</strong> before the reward passes to #2.</li><li>International winners receive their Gold Pass via direct Player Tag top-up (SEAGM Global) or country-matched Google Play / Apple gift cards.</li></ul></div>
            <div class="hidden lg:block rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-4 space-y-2">
              <div class="font-bold text-ink dark:text-zinc-100">Desktop Keyboard Shortcuts</div>
              <div class="grid grid-cols-2 gap-2 text-xs">
                <div><kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-[11px]">/</kbd> Focus Search</div>
                <div><kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-[11px]">Esc</kbd> Clear / Close</div>
                <div><kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-[11px]">T</kbd> Toggle Theme</div>
                <div><kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-[11px]">R</kbd> Refresh Sheet</div>
                <div><kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-[11px]">S</kbd> Split View</div>
                <div><kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 font-mono text-[11px]">G</kbd> 3-Col Grid Mode</div>
              </div>
            </div>
          </div>
          <div class="px-6 py-3.5 border-t border-line dark:border-zinc-800 flex justify-end shrink-0 bg-white dark:bg-zinc-900">
            <button type="button" onclick="closeModal('rulesModal')" class="px-5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.97] transition-transform duration-150">Got It</button>
          </div>
        </div>
      </div>

      <!-- Standings PNG Card Preview Modal -->
      <div id="standingsCardModal" role="dialog" aria-modal="true" aria-labelledby="standingsCardTitle" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'standingsCardModal')">
        <div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('standingsCardModal')"></div>
        <div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between px-6 pt-5 pb-4 border-b border-line dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900">
            <div>
              <h3 id="standingsCardTitle" class="text-lg font-extrabold text-ink dark:text-zinc-100">Standings Card Preview</h3>
              <p id="standingsCardSubtitle" class="text-xs text-muted dark:text-zinc-400">Theme-matched PNG with QR &amp; tracker link</p>
            </div>
            <button type="button" onclick="closeModal('standingsCardModal')" aria-label="Close standings card preview" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90 transition-transform duration-150">✕</button>
          </div>
          <div class="px-6 py-4 overflow-y-auto overscroll-contain flex-1 flex flex-col items-center gap-3">
            <div id="standingsIncludePinnedWrap" class="hidden w-full flex items-center justify-between rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5">
              <div>
                <div class="text-xs font-bold text-ink dark:text-zinc-100">Include My Pinned Rank</div>
                <div id="standingsIncludePinnedDesc" class="text-[11px] text-muted dark:text-zinc-400">Highlight or add your rank below Top 5</div>
              </div>
              <label class="inline-flex items-center cursor-pointer select-none">
                <input id="standingsIncludePinnedToggle" type="checkbox" aria-label="Include my pinned rank in standings card" onchange="renderStandingsCardCanvas()" class="sr-only peer" />
                <div class="w-9 h-5 bg-zinc-300 dark:bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-4 after:w-4 after:transition-transform after:duration-200 after:ease-out relative"></div>
              </label>
            </div>
            <div class="w-full rounded-2xl overflow-hidden border border-line dark:border-zinc-800 shadow-apple bg-zinc-100 dark:bg-zinc-950">
              <canvas id="standingsCardCanvas" class="w-full h-auto block"></canvas>
            </div>
          </div>
          <div class="px-6 py-4 border-t border-line dark:border-zinc-800 flex items-center justify-between gap-2.5 shrink-0 bg-white dark:bg-zinc-900">
            <span class="text-[11px] text-muted dark:text-zinc-400 hidden sm:inline">Matches your current theme</span>
            <div class="flex items-center justify-end gap-2 w-full sm:w-auto">
              <button type="button" onclick="copyStandingsCardPng()"
                class="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-[0.97] transition-transform duration-150 whitespace-nowrap">
                Copy Image
              </button>
              <button type="button" onclick="downloadStandingsCardPng()"
                class="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-xs font-semibold text-white dark:text-zinc-900 active:scale-[0.97] transition-transform duration-150 whitespace-nowrap">
                Download PNG
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Privacy & Info Modal -->
      <div id="privacyModal" role="dialog" aria-modal="true" aria-labelledby="privacyModalTitle" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'privacyModal')">
        <div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('privacyModal')"></div>
        <div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-md w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between px-6 pt-5 pb-4 border-b border-line dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900">
            <div><h3 id="privacyModalTitle" class="text-lg font-extrabold text-ink dark:text-zinc-100">Privacy &amp; Info</h3><p class="text-xs text-muted dark:text-zinc-400">Cookies, local data &amp; fan content notice</p></div>
            <button type="button" onclick="closeModal('privacyModal')" aria-label="Close privacy modal" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90 transition-transform duration-150">✕</button>
          </div>
          <div class="px-6 py-4 space-y-3 text-xs text-zinc-600 dark:text-zinc-300 overflow-y-auto overscroll-contain flex-1">
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5 space-y-1"><div class="font-bold text-ink dark:text-zinc-100">No Tracking Cookies</div><p class="leading-relaxed">This tracker has no login, ads, or analytics cookies and does not collect personal information.</p></div>
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5 space-y-1"><div class="font-bold text-ink dark:text-zinc-100">Local Device Storage</div><p class="leading-relaxed">Only your theme, pinned account, layout, and filter preferences are saved locally in your browser (<code class="font-mono text-[11px]">localStorage</code>).</p></div>
            <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5 space-y-1.5"><div class="font-bold text-ink dark:text-zinc-100">Supercell Fan Content Policy</div><p class="leading-relaxed">This content is not affiliated with, endorsed, sponsored, or specifically approved by Supercell and Supercell is not responsible for it. For more information see <a href="https://supercell.com/en/fan-content-policy/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-600 dark:text-white underline">Supercell's Fan Content Policy</a>.</p></div>
          </div>
          <div class="px-6 py-3.5 border-t border-line dark:border-zinc-800 flex items-center justify-between text-[11px] text-muted dark:text-zinc-400 shrink-0 bg-white dark:bg-zinc-900">
            <span>By Fcciphee • Nov 30, 2026</span>
            <button type="button" onclick="closeModal('privacyModal')" class="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.97] transition-transform duration-150">Close</button>
          </div>
        </div>
      </div>

      <!-- Season Archive Modal -->
      <div id="archiveModal" role="dialog" aria-modal="true" aria-labelledby="archiveModalTitle" class="modal-root fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4" onclick="closeModalOnBackdrop(event, 'archiveModal')">
        <div class="modal-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeModal('archiveModal')"></div>
        <div class="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl border border-line dark:border-zinc-800 max-w-md w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl animate-modal-pop" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between px-6 pt-5 pb-4 border-b border-line dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900">
            <div><h3 id="archiveModalTitle" class="text-lg font-extrabold text-ink dark:text-zinc-100">Season Archive</h3><p class="text-xs text-muted dark:text-zinc-400">Completed &amp; tracked months • Tap any month to inspect</p></div>
            <button type="button" onclick="closeModal('archiveModal')" aria-label="Close season archive" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90 transition-transform duration-150">✕</button>
          </div>
          <div id="archiveModalList" class="px-6 py-4 space-y-2.5 overflow-y-auto overscroll-contain flex-1"></div>
        </div>
      </div>
      <!-- Slide-Over Side Drawer -->
      <div id="sideDrawer" role="dialog" aria-modal="true" aria-label="Menu & Settings" class="fixed inset-0 z-50 hidden">
        <div class="drawer-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeSideDrawer()"></div>
        <aside id="sideDrawerPanel" class="drawer-panel fixed top-0 right-0 bottom-0 w-[88vw] max-w-[350px] sm:max-w-[390px] lg:max-w-[440px] bg-white dark:bg-zinc-900 shadow-2xl flex flex-col">
          <div class="px-5 h-16 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
            <div id="drawerMainHeader" class="min-w-0 flex-1 flex items-center"></div>
            <div id="drawerSubHeader" class="hidden flex items-center gap-2 min-w-0">
              <button type="button" onclick="onDrawerSubBack()" aria-label="Back" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-ink dark:text-zinc-100 active:scale-90 transition-transform">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </button>
              <span id="drawerSubTitle" class="text-sm font-extrabold text-ink dark:text-zinc-100 truncate">Settings</span>
            </div>
            <button type="button" onclick="closeSideDrawer()" aria-label="Close menu" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90">✕</button>
          </div>

          <div class="flex-1 overflow-hidden relative">
            <div id="drawerTrack" class="flex w-[200%] h-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
              <div class="w-1/2 h-full overflow-y-auto overscroll-contain px-4 pt-2.5 pb-4 space-y-3 text-xs">
                <div id="drawerSyncCard" class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-3 flex items-center justify-between gap-2.5">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span id="drawerStatusIcon" class="w-[18px] h-[18px] flex items-center justify-center shrink-0 text-amber-500"></span>
                    <div class="min-w-0">
                      <div id="mobileSyncText" class="font-semibold text-ink dark:text-zinc-100 truncate">Syncing sheet...</div>
                      <div id="lastUpdatedLabel" class="text-[11px] text-zinc-400 dark:text-zinc-500 truncate">Checking Google Sheet</div>
                    </div>
                  </div>
                  <button type="button" onclick="refreshCurrentSheet(true)" class="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shrink-0 active:scale-95">Sync</button>
                </div>

                <div id="drawerSearchWrap" class="space-y-1.5">
                  <form onsubmit="submitDrawerClanSearch(event)" class="relative">
                    <input id="drawerClanSearchInput" type="text" placeholder="Search Clan #Tag or link..." autocomplete="off" class="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-transparent focus:border-blue-500 text-xs font-mono text-ink dark:text-zinc-100 placeholder:font-sans placeholder:text-zinc-400 focus:outline-none" />
                    <button type="submit" aria-label="Search clan" class="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-xl text-zinc-500 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70 flex items-center justify-center active:scale-90 transition-transform"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg></button>
                  </form>
                  <div id="drawerRecentClans" class="hidden space-y-1"></div>
                  <button id="drawerRecentClearBtn" type="button" onclick="clearRecentClanSearches()" class="hidden w-full text-center text-[10px] font-semibold text-zinc-400 hover:text-ink dark:hover:text-white pt-0.5">Clear recent</button>
                </div>
                <div id="drawerSearchModePanel" class="hidden space-y-3"></div>
                <div id="drawerMainSections" class="space-y-4">
                <div class="space-y-2">
                  <div class="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Accounts</div>
                  <div id="drawerAcctCard" class="rounded-2xl bg-zinc-100/80 dark:bg-zinc-800/70 px-3.5 py-3">
                    <div id="drawerAcctSignedOut" class="space-y-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0"><div class="font-bold text-ink dark:text-zinc-100">Link Account</div><div class="text-[11px] text-muted dark:text-zinc-400">Player tag only</div></div>
                        <button id="drawerAcctToggleBtn" type="button" onclick="toggleDrawerSignupForm()" class="px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-semibold shrink-0 active:scale-95">Sign Up</button>
                      </div>
                      <form id="drawerAcctForm" onsubmit="submitDrawerCocSignup(event)" class="hidden space-y-2 pt-1">
                        <input id="drawerCocInput" type="text" oninput="onDrawerCocInput(this.value)" placeholder="Player Tag" autocomplete="off"
                          class="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-xs text-ink dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-blue-500" />
                        <div id="drawerCocSuggestions" class="hidden space-y-1 max-h-28 overflow-y-auto"></div>
                        <input id="drawerCocApiToken" type="text" placeholder="In-game API Token" autocomplete="off"
                          class="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-xs font-mono text-ink dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-blue-500" />
                        <div class="px-0.5 text-[10px] text-muted dark:text-zinc-400">Settings → More Settings → API Token</div>
                        <div id="drawerCocError" class="hidden text-[11px] font-medium text-rose-600 dark:text-rose-400"></div>
                        <button id="drawerCocSubmitBtn" type="submit" class="w-full py-2 rounded-xl bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-[0.98]">Verify &amp; Link Account</button>
                        <button type="button" onclick="startNotifCocVerify()" class="w-full py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold active:scale-[0.98]">Open CoC &amp; Verify via Notification</button>
                      </form>
                    </div>
                    <button id="drawerAcctSignedIn" type="button" onclick="setDrawerPage('account')" class="hidden w-full text-left flex items-center justify-between gap-2 group active:scale-[0.99] transition-transform">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span id="drawerAcctBadge" class="w-10 h-10 rounded-xl bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-extrabold flex items-center justify-center shrink-0">CoC</span>
                        <div class="min-w-0"><div class="flex items-center gap-1 min-w-0"><span id="drawerAcctName" class="font-bold text-ink dark:text-zinc-100 truncate">Player</span><svg id="drawerAcctVerifiedIcon" class="hidden w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-label="Verified CoC Account" title="Verified CoC Account"><path class="text-blue-600 dark:text-zinc-100" fill="currentColor" d="M19.95 8.71 Q23.4 12 19.95 15.29 Q20.06 20.06 15.29 19.95 Q12 23.4 8.71 19.95 Q3.94 20.06 4.05 15.29 Q0.6 12 4.05 8.71 Q3.94 3.94 8.71 4.05 Q12 0.6 15.29 4.05 Q20.06 3.94 19.95 8.71 Z"/><path d="M8.8 12.2l2.1 2.1 4.4-4.6" fill="none" stroke="currentColor" class="text-white dark:text-zinc-900" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div id="drawerAcctTag" class="text-[11px] font-mono text-muted dark:text-zinc-400 truncate">#TAG</div><div id="drawerAcctRoleWrap" class="hidden flex flex-wrap items-center gap-1 mt-0.5"></div></div>
                      </div>
                      <span class="flex items-center gap-1.5 shrink-0"><span id="drawerAcctUnreadDot" class="hidden w-2 h-2 rounded-full bg-rose-500 shrink-0"></span><span id="drawerAcctCountPill" class="hidden px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">+1</span><span class="text-zinc-400 text-base leading-none">›</span></span>
                    </button>
                  </div>
                </div>

                                <div id="drawerMenuSection" class="space-y-2">
                  <div class="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Menu</div>
                  <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60 overflow-hidden">
                    <button id="drawerNavHome" type="button" onclick="switchMainView('home'); closeSideDrawer();" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                      <span class="flex items-center gap-2.5"><svg class="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" /></svg><span>Home</span></span>
                      <span id="drawerNavHomeDot" class="hidden w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100"></span>
                    </button>
                    <button id="drawerNavTracker" type="button" onclick="switchMainView('tracker'); closeSideDrawer();" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                      <span class="flex items-center gap-2.5"><svg class="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M21 11.25v8.25a1.5 1.5 0 01-1.5 1.5H5.25a1.5 1.5 0 01-1.5-1.5v-8.25M12 4.875A2.625 2.625 0 109.375 7.5H12m0-2.625V7.5m0-2.625A2.625 2.625 0 1114.625 7.5H12m0 0V21m-8.625-9.75h18c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125h-18c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg><span>Giveaway Tracker</span></span>
                      <span class="flex items-center gap-2"><span id="drawerTrackerUnread" class="unread-pill hidden inline-flex items-center text-[10px] font-semibold text-rose-500"><span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span><span class="unread-label">New</span></span><span id="drawerNavTrackerDot" class="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100"></span></span>
                    </button>
                    <div id="drawerClanboardWrap">
                      <button id="drawerNavClanboard" type="button" onclick="toggleDrawerClanboardMenu()" aria-expanded="false" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                        <span class="flex items-center gap-2.5"><svg class="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg><span>Clanboard</span></span>
                        <span class="flex items-center gap-2"><span id="drawerClanboardUnread" class="unread-pill hidden inline-flex items-center text-[10px] font-semibold text-rose-500"><span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span><span class="unread-label">New</span></span><svg id="drawerClanboardChevron" class="w-3.5 h-3.5 text-zinc-400 transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg></span>
                      </button>
                      <div id="drawerClanboardSub" class="accordion-panel">
                        <div class="accordion-inner">
                          <div class="pl-8 pr-2 pb-1.5 space-y-0.5">
                            <button type="button" data-cb-nav="war" onclick="openClanboardTab('war'); closeSideDrawer();" class="w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left text-[11.5px] font-semibold transition-colors"><span>War Board</span><span class="cb-sub-dot hidden w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100"></span></button>
                            <button type="button" data-cb-nav="raid" onclick="openClanboardTab('raid'); closeSideDrawer();" class="w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left text-[11.5px] font-semibold transition-colors"><span>Raid Board</span><span class="cb-sub-dot hidden w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100"></span></button>
                            <button type="button" data-cb-nav="cg" onclick="openClanboardTab('cg'); closeSideDrawer();" class="w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left text-[11.5px] font-semibold transition-colors"><span>CG Board</span><span class="cb-sub-dot hidden w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100"></span></button>
                          </div>
                        </div>
                      </div>
                    </div>
                    <button id="drawerNavSettings" type="button" onclick="setDrawerPage('settings')" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                      <span class="flex items-center gap-2.5"><svg class="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" /><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg><span>Settings</span></span>
                      <span class="flex items-center gap-2"><span id="drawerSettingsUnread" class="unread-pill hidden inline-flex items-center text-[10px] font-semibold text-rose-500"><span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span><span class="unread-label">New</span></span><span id="notifStatusBadge" class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300">Off</span><span class="text-zinc-400">›</span></span>
                    </button>
                  </div>
                </div>


                <div id="drawerClansSection" class="space-y-2">
                  <div class="px-1 flex items-center justify-between">
                    <span class="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Clans</span>
                    <button type="button" onclick="openClanSearchInDrawer()" class="text-[11px] font-semibold text-blue-600 dark:text-white hover:underline">+ Add</button>
                  </div>
                  <div id="drawerClansList" class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60 overflow-hidden"></div>
                </div>

                <div class="space-y-2">
                  <div class="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Tools &amp; Info</div>
                  <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60 overflow-hidden">
                    <button id="drawerStandingsBtn" type="button" onclick="closeSideDrawer(); setTimeout(openStandingsCardModal, 140);" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"><span>Standings PNG Card</span><span class="text-zinc-400">›</span></button>
                    <button type="button" onclick="closeSideDrawer(); setTimeout(openRulesModal, 140);" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"><span>Rules &amp; Formulas</span><span class="text-zinc-400">›</span></button>
                    <button id="drawerArchiveBtn" type="button" onclick="closeSideDrawer(); setTimeout(openArchiveModal, 140);" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"><span>Season Archive</span><span class="text-zinc-400">›</span></button>
                    <a id="drawerSheetLink" href="https://docs.google.com/spreadsheets/d/1wGDqr7uU9iHdJ6wxHOqm9Dud6UtLA1l4SPd8Bfpnvq0/edit" target="_blank" rel="noopener noreferrer" class="w-full px-3.5 py-3 flex items-center justify-between font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"><span>Open Google Sheet</span><span class="text-zinc-400">↗</span></a>
                    <a href="https://discord.com/oauth2/authorize?client_id=1582732508900892806&scope=bot%20applications.commands" target="_blank" rel="noopener noreferrer" class="w-full px-3.5 py-3 flex items-center justify-between font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"><span>Add App to Discord</span><span class="text-zinc-400">↗</span></a>
                    <a href="https://discord.gg/hSu7ugN65J" target="_blank" rel="noopener noreferrer" class="w-full px-3.5 py-3 flex items-center justify-between font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"><span>Join Discord</span><span class="text-zinc-400">↗</span></a>
                    <button type="button" onclick="closeSideDrawer(); setTimeout(() => openModalEl('privacyModal'), 140);" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"><span>Privacy &amp; Policy</span><span class="text-zinc-400">›</span></button>
                  </div>
                </div>
                </div>
              </div>

              <div class="w-1/2 h-full overflow-y-auto overscroll-contain px-5 pt-3 pb-4 text-xs">
                <div id="drawerSettingsPane" class="space-y-5">
                <div class="space-y-2">
                  <div class="px-1 flex items-center justify-between"><span class="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Notifications</span><button type="button" onclick="openRecentNotifsPane('settings')" class="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-white hover:underline active:scale-95"><span id="settingsRecentDot" class="hidden w-1.5 h-1.5 rounded-full bg-rose-500"></span><span>Recent ›</span></button></div>
                  <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60">
                    <label class="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                      <div><div class="font-bold text-ink dark:text-zinc-100">Push Alerts</div><div class="text-[11px] text-muted dark:text-zinc-400">Pin an account for rank alerts</div></div>
                      <input id="notifMasterToggle" type="checkbox" onchange="onNotifMasterToggle(this.checked)" class="sr-only peer" />
                      <div class="w-9 h-5 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-4 after:w-4 after:transition-transform after:duration-200 relative shrink-0"></div>
                    </label>
                    <div id="notifSubGroup" class="divide-y divide-line/60 dark:divide-zinc-700/60 transition-opacity"><div class="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40">Giveaway Rank</div><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Reached 1st Place (Pinned)</span><input type="checkbox" data-notif-key="pinnedFirst" onchange="onNotifSubChange('pinnedFirst', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Rank Ascended (Pinned)</span><input type="checkbox" data-notif-key="pinnedRise" onchange="onNotifSubChange('pinnedRise', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Dropped Rank (Pinned)</span><input type="checkbox" data-notif-key="pinnedDrop" onchange="onNotifSubChange('pinnedDrop', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><div class="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40">Clan Wars</div><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">War Starting Soon</span><input type="checkbox" data-notif-key="warSoon" onchange="onNotifSubChange('warSoon', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">War Has Started</span><input type="checkbox" data-notif-key="warStarted" onchange="onNotifSubChange('warStarted', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">War Base Attacked</span><input type="checkbox" data-notif-key="warAttacked" onchange="onNotifSubChange('warAttacked', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><div class="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40">Raid Weekend</div><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Raid Starting Soon</span><input type="checkbox" data-notif-key="raidSoon" onchange="onNotifSubChange('raidSoon', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Raid Has Started</span><input type="checkbox" data-notif-key="raidStarted" onchange="onNotifSubChange('raidStarted', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><div class="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40">Clan Games &amp; Season</div><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Clan Games Starting Soon</span><input type="checkbox" data-notif-key="cgSoon" onchange="onNotifSubChange('cgSoon', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Clan Games Has Started</span><input type="checkbox" data-notif-key="cgStarted" onchange="onNotifSubChange('cgStarted', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Final Day Reminder</span><input type="checkbox" data-notif-key="finalDay" onchange="onNotifSubChange('finalDay', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><div class="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40">Ranked Battles</div><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Ranked Week Started</span><input type="checkbox" data-notif-key="rankedStarted" onchange="onNotifSubChange('rankedStarted', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label><div class="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40">Village Timers</div><label class="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"><span class="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">Builder / Upgrade Ready</span><input type="checkbox" data-notif-key="builderReady" onchange="onNotifSubChange('builderReady', this.checked)" class="sr-only peer" /><div class="w-8 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-200 relative shrink-0" style="height:1.125rem;"></div></label></div>
                  </div>
                </div>
                <div class="space-y-2">
                  <div class="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Preferences</div>
                  <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60">
                    <label class="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                      <span class="font-bold text-ink dark:text-zinc-100">Dark Mode</span>
                      <input id="drawerThemeToggle" type="checkbox" onchange="toggleTheme(document.getElementById('drawerThemeSwitchWrap'))" class="sr-only peer" />
                      <div id="drawerThemeSwitchWrap" class="w-9 h-5 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-4 after:w-4 after:transition-transform after:duration-200 relative shrink-0"></div>
                    </label>
                    <button id="drawerResetFiltersBtn" type="button" onclick="resetFilters(); closeSideDrawer(); showToast('Filters reset');" class="w-full px-3.5 py-3 flex items-center justify-between text-left font-semibold text-ink dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-b-2xl">
                      <span>Reset Search &amp; Filters</span><span class="text-zinc-400">↺</span>
                    </button>
                  </div>
                </div>
                <div id="drawerLayoutSection" class="hidden lg:block space-y-2">
                  <div class="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Desktop Layout</div>
                  <div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 divide-y divide-line/60 dark:divide-zinc-700/60">
                    <label class="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                      <span class="font-bold text-ink dark:text-zinc-100">Split View</span>
                      <input id="drawerSplitToggle" type="checkbox" onchange="toggleSplitView()" class="sr-only peer" />
                      <div class="w-9 h-5 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-4 after:w-4 after:transition-transform after:duration-200 relative shrink-0"></div>
                    </label>
                    <label id="drawerGridRow" class="p-3.5 flex items-center justify-between gap-3 cursor-pointer transition-opacity">
                      <span class="font-medium text-zinc-700 dark:text-zinc-200">3-Column Grid View</span>
                      <input id="drawerGridToggle" type="checkbox" onchange="toggleBoardMode()" class="sr-only peer" />
                      <div class="w-9 h-5 bg-zinc-300 dark:bg-zinc-700 rounded-full peer peer-checked:bg-blue-500 dark:peer-checked:bg-zinc-100 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white dark:after:bg-zinc-200 peer-checked:after:bg-white dark:peer-checked:after:bg-zinc-900 after:rounded-full after:h-4 after:w-4 after:transition-transform after:duration-200 relative shrink-0"></div>
                    </label>
                  </div>
                </div>
                </div>
              </div>
            </div>
          </div>

          <div class="px-5 py-3 border-t border-line dark:border-zinc-800 text-[11px] text-center text-muted dark:text-zinc-400 shrink-0 flex items-center justify-center gap-1.5">
            <span role="img" aria-hidden="true" style="background-image: url('/icon-192.png?v=2');" class="w-4 h-4 rounded-md shadow-xs border border-black/5 dark:border-white/10 bg-cover bg-center shrink-0 inline-block"></span>
            <span>Created by Fcciphee • Nov 30, 2026</span>
          </div>
        </aside>
      </div>

      <!-- Slide-Up Sheet for Accounts & Alerts -->
      <div id="upDrawer" role="dialog" aria-modal="true" aria-label="Account Details" class="fixed inset-0 z-[60] hidden">
        <div class="up-backdrop fixed -inset-24 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-[2px]" onclick="closeUpDrawer()"></div>
        <div id="upDrawerPanel" class="up-panel fixed inset-x-0 bottom-0 sm:inset-auto sm:bottom-6 sm:left-1/2 w-full sm:max-w-lg max-h-[88dvh] bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-line dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
          <div class="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0"><span class="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700"></span></div>
          <div class="px-5 py-3.5 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
            <div class="flex items-center gap-2 min-w-0">
              <button id="upDrawerBackBtn" type="button" onclick="onUpDrawerBack()" aria-label="Back" class="hidden w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-ink dark:text-zinc-100 active:scale-90">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
              </button>
              <span id="upDrawerTitle" class="text-base font-extrabold text-ink dark:text-zinc-100 truncate">Accounts</span>
            </div>
            <button type="button" onclick="closeUpDrawer()" aria-label="Close" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 font-bold text-sm shrink-0 active:scale-90">✕</button>
          </div>
          <div id="upDrawerBody" class="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 text-xs space-y-4">
            <div id="drawerAccountPane" class="hidden space-y-4"></div>
            <div id="drawerNotifPane" class="hidden space-y-3"></div>
          </div>
        </div>
      </div>
    `;
  }
})();
