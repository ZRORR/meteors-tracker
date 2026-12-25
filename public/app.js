function getActiveClanTag() {
  if (typeof window.viewedClanTag === 'string' && window.viewedClanTag && window.viewedClanTag.toUpperCase() !== '#88Q2PUGL') {
    return window.viewedClanTag.toUpperCase();
  }
  const cur = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const curT = cur?.tag ? String(cur.tag).toUpperCase() : '';
  const pdClan = curT ? window.cocPlayerDetailsCache?.[curT]?.data?.clan?.tag : '';
  if (pdClan) return String(pdClan).toUpperCase();
  return '#88Q2PUGL';
}
function isSelectedClanMeteors() {
  return getActiveClanTag() === '#88Q2PUGL';
}

function buildApiProgressHtml(pd, heroCard, isOther) {
  const pasteBanner = isOther ? '' : (
    '<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple flex flex-col sm:flex-row sm:items-center justify-between gap-3">' +
    '<div class="min-w-0"><div class="text-xs font-bold text-ink dark:text-zinc-100">Add buildings, traps &amp; walls</div>' +
    '<div class="text-[11px] text-muted dark:text-zinc-400 mt-0.5">Optional: Paste your CoC Data Export JSON for structures and upgrade timers.</div></div>' +
    '<button type="button" onclick="openSideDrawer(); setDrawerPage(\'account\');" class="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold shrink-0 active:scale-95">Paste Village JSON</button></div>'
  );
  if (!pd) return `${heroCard}${pasteBanner}`;
  const SUP = new Set(['Super Barbarian','Super Archer','Super Giant','Sneaky Goblin','Super Wall Breaker','Rocket Balloon','Super Wizard','Super Dragon','Inferno Dragon','Super Minion','Super Valkyrie','Super Witch','Ice Hound','Super Bowler','Super Miner','Super Hog Rider','Super Yeti']);
  const raw = [];
  const pushArr = (arr, defGrp) => (arr || []).forEach(x => {
    if (!x || !x.name || !x.maxLevel) return;
    if (SUP.has(x.name) && !x.superTroopIsActive) return;
    const g = x.village === 'builderBase' ? (defGrp === 'Hero' ? 'BB Hero' : 'BB Troop') : defGrp;
    const inf = typeof _lookupAsset === 'function' ? _lookupAsset(0, x.name, g, Math.max(1, x.level || 1)) : { name: x.name, grp: g, icon: '', iconFallbacks: [] };
    const grp = x.village === 'builderBase' ? g : (inf.grp && inf.grp !== 'Core' ? inf.grp : g);
    const thCap = typeof window.getApiItemThCap === 'function' ? window.getApiItemThCap(x, pd.townHallLevel, pd.builderHallLevel, g) : (x.maxLevel || 0);
    raw.push({ name: x.name, grp, lvl: x.level || 0, max: thCap, icon: inf.icon || '', iconFallbacks: inf.iconFallbacks || [] });
  });
  pushArr((pd.heroes || []).filter(x => x.village === 'home'), 'Hero');
  pushArr(pd.heroEquipment, 'Equipment');
  pushArr((pd.troops || []).filter(x => x.village === 'home'), 'Troop');
  pushArr((pd.spells || []).filter(x => x.village === 'home'), 'Spell');
  pushArr((pd.heroes || []).filter(x => x.village === 'builderBase'), 'Hero');
  pushArr((pd.troops || []).filter(x => x.village === 'builderBase'), 'Troop');
  const SECS = [
    ['Heroes', ['Hero']], ['Hero Equipment', ['Equipment']], ['Pets', ['Pet']],
    ['Troops & Sieges', ['Troop', 'Siege']], ['Spells', ['Spell']],
    ['Builder Base', ['BB Hero', 'BB Troop']]
  ];
  const fbFn = "var f=this.dataset.fb?this.dataset.fb.split('|'):[];if(f.length){var n=f.shift();this.dataset.fb=f.join('|');this.src=n;}else{this.classList.add('hidden');if(this.nextElementSibling)this.nextElementSibling.classList.remove('hidden');}";
  const secsHtml = SECS.map(([title, grps]) => {
    const items = raw.filter(x => grps.includes(x.grp));
    if (!items.length) return '';
    const maxd = items.filter(x => x.lvl >= x.max).length;
    const pctAll = Math.round((items.reduce((s, x) => s + Math.min(x.lvl, x.max), 0) / items.reduce((s, x) => s + x.max, 0)) * 100);
    const tiles = items.map(it => {
      const maxed = it.lvl >= it.max, pct = Math.min(100, Math.round((it.lvl / it.max) * 100));
      const fbAttr = it.iconFallbacks?.length ? ` data-fb="${escapeHtml(it.iconFallbacks.join('|'))}"` : '';
      const noIc = `<span class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center text-[9px] font-bold text-zinc-400 shrink-0 ${it.icon ? 'hidden' : ''}">${escapeHtml(it.name.slice(0,2))}</span>`;
      const ic = it.icon ? `<img src="${escapeHtml(it.icon)}"${fbAttr} alt="" onerror="${fbFn}" class="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0" />${noIc}` : noIc;
      const lvlH = maxed ? `<span class="text-emerald-600 dark:text-emerald-400">${it.lvl}/${it.max}</span>` : `<span class="text-ink dark:text-zinc-100">${it.lvl}</span><span class="text-zinc-400 dark:text-zinc-500">/${it.max}</span>`;
      return `<div title="${escapeHtml(it.name)}" class="px-0.5 py-1 flex flex-col items-center gap-0.5 min-w-0">${ic}<div class="w-full truncate text-[9px] font-medium text-zinc-500 dark:text-zinc-400 text-center leading-tight">${escapeHtml(it.name)}</div><div class="font-mono text-[9.5px] font-extrabold leading-none tabular-nums">${lvlH}</div><div class="mt-0.5 h-[3px] w-4/5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${maxed ? 'bg-emerald-500' : 'bg-amber-500'}" style="width:${pct}%"></div></div></div>`;
    }).join('');
    return `<div class="space-y-0.5"><div class="px-0.5 pb-1 flex items-center justify-between gap-2 border-b border-line/70 dark:border-zinc-800 text-[10.5px] font-bold"><span class="text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">${title}</span><span class="font-mono ${pctAll>=100?'text-emerald-600 dark:text-emerald-400':'text-zinc-400 dark:text-zinc-500'}">${maxd}/${items.length} • ${pctAll}%</span></div><div class="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-8 gap-x-1.5 gap-y-2.5 pt-2">${tiles}</div></div>`;
  }).join('');
  const sumCur = raw.reduce((s, x) => s + Math.min(x.lvl, x.max), 0), sumMax = raw.reduce((s, x) => s + x.max, 0), sumMaxd = raw.filter(x => x.lvl >= x.max).length;
  const sumPct = sumMax > 0 ? Math.round((sumCur / sumMax) * 100) : 0, prog = typeof calcPlayerProgress === 'function' ? calcPlayerProgress(pd) : null;
  const summaryCard = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple space-y-2"><div class="flex items-center justify-between text-xs font-semibold"><span class="text-ink dark:text-zinc-100">Town Hall ${pd.townHallLevel || '—'} • Progress</span><span class="font-mono font-extrabold ${sumPct>=100?'text-emerald-600 dark:text-emerald-400':'text-blue-600 dark:text-white'}">${sumPct}%</span></div><div class="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${sumPct>=100?'bg-emerald-500':'bg-blue-600 dark:bg-white'}" style="width:${sumPct}%"></div></div><div class="flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-muted dark:text-zinc-400"><span>${sumMaxd} of ${raw.length} maxed for TH${pd.townHallLevel || ''}</span>${prog ? `<span class="font-mono">Rush ${prog.rushPct}% • Lab ${prog.labRem} • Equip ${prog.eqRem}</span>` : ''}</div></div>`;
  return `${summaryCard}<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple space-y-5">${secsHtml}</div>${pasteBanner}`;
}

function hasLinkedCoc() { return typeof isCocAccountLocked === 'function' && isCocAccountLocked(); }
function isAuthGateActive() {
  const hasCoc = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  const hasDis = typeof getDiscordUser === 'function' && Boolean(getDiscordUser()?.id);
  return !(hasCoc || hasDis);
}
function isCocVerificationPending() {
  const hasCoc = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  const hasDis = typeof getDiscordUser === 'function' && Boolean(getDiscordUser()?.id);
  return hasDis && !hasCoc;
}
function guestBackToLogin() {
  if (typeof getDiscordUser === 'function' && getDiscordUser()?.id) { window.viewedClanTag = ''; window.viewedClanName = ''; window.viewedProfileTag = ''; window.viewedProfileName = ''; homeSubTab = 'home'; renderClanHomeHub(null, true); window.scrollTo(0, 0); return; }
  window._guestAllowOwnClan = false; window.viewedClanTag = '#88Q2PUGL'; window.viewedClanName = '';
  window.viewedProfileTag = ''; window.viewedProfileName = ''; homeSubTab = 'home';
  if (typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'login' });
  renderGuestHomeHub(true); window.scrollTo(0, 0);
}
async function submitGuestClanSearch(e) {
  e.preventDefault();
  const inp = document.getElementById('guestClanInput'), btn = e.target?.querySelector('button[type="submit"]');
  const raw = inp?.value.trim() || '', m = raw.match(/tag=([0-9A-Z]+)/i);
  const tag = '#' + String(m ? m[1] : raw).replace(/^#+/, '').replace(/[^0-9A-Z]/gi, '').toUpperCase();
  if (tag.length < 4) { if (typeof showToast === 'function') showToast('Enter a valid Clan or Player #Tag'); return; }
  if (btn) { btn.disabled = true; btn.textContent = '...'; }
  try {
    if (/OpenPlayerProfile/i.test(raw) && typeof fetchCocPlayerDetails === 'function') {
      const pd = await fetchCocPlayerDetails(tag);
      if (pd?.tag) { viewPlayerInProfile(pd.tag, pd.name || pd.tag); return; }
    }
    const r = await fetch(`${COC_VERIFY_URL}?clanTag=${encodeURIComponent(tag)}`, { cache: 'no-store' });
    const d = r.ok ? await r.json().catch(() => null) : null;
    if (d?.name) {
      if (tag === '#88Q2PUGL') { window.clanInfoCache = d; window._guestAllowOwnClan = true; } else window.viewedClanCache[tag] = d;
      if (typeof saveRecentClan === 'function') saveRecentClan(d);
      viewClanInHome(tag, { subTab: 'clan' }); return;
    }
    if (typeof fetchCocPlayerDetails === 'function') {
      const pd = await fetchCocPlayerDetails(tag);
      if (pd?.tag) { viewPlayerInProfile(pd.tag, pd.name || pd.tag); return; }
    }
    if (typeof showToast === 'function') showToast(`No clan or player found for ${tag}`);
  } catch (err) { if (typeof showToast === 'function') showToast('Could not search right now'); }
  finally { if (btn) { btn.disabled = false; btn.textContent = 'View'; } }
}
function toggleGuestClanSearchPanel() {
  const p = document.getElementById('gateClanSearchPanel');
  if (!p) return;
  const open = p.classList.contains('hidden');
  p.classList.toggle('hidden', !open);
  if (open) setTimeout(() => document.getElementById('guestClanInput')?.focus(), 60);
}
async function submitGateCocSignup(e) {
  e.preventDefault();
  const errEl = document.getElementById('gateCocError'), btn = document.getElementById('gateCocSubmitBtn');
  const raw = document.getElementById('gateCocInput')?.value.trim() || '';
  const apiTok = document.getElementById('gateCocApiToken')?.value.trim() || '';
  const showErr = msg => { if (errEl) { errEl.textContent = msg; errEl.classList.remove('hidden'); } };
  if (errEl) errEl.classList.add('hidden');
  const norm = '#' + raw.replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4 || !apiTok) { showErr('Enter your Player Tag and in-game API Token.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
  try {
    const res = await fetch(COC_VERIFY_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag: norm, token: apiTok })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) { showErr(data.error || 'Invalid Player Tag or API Token'); return; }
    const acc = { tag: data.tag || norm, name: data.name || norm, xp: data.expLevel || 0, th: data.townHallLevel || 0 };
    if (typeof applyVerifiedCocAccount === 'function') applyVerifiedCocAccount(acc);
    else {
      localStorage.setItem(VERIFIED_COC_KEY, JSON.stringify({ ...acc, verifiedAt: Date.now() }));
      localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(acc));
    }
    syncAuthGateUI();
  } catch (err) {
    showErr('Could not reach verification server');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Verify & Link Account'; }
  }
}
function syncAppNavigation() {
  document.body?.classList.toggle('no-pin-access', !hasLinkedCoc());
  const locked = isAuthGateActive();
  const deskSide = !locked || currentMainView === 'calc';
  document.documentElement.classList.toggle('has-desktop-sidebar', deskSide);
  const hdr = document.getElementById('headerInner');
  const headerEl = hdr?.closest('header');
  if (headerEl && headerEl.classList.contains('fixed')) {
    headerEl.classList.toggle('lg:left-[288px]', deskSide);
  }
  const menuBtn = document.querySelector('header button[onclick*="openSideDrawer"]');
  if (menuBtn) menuBtn.classList.toggle('lg:hidden', deskSide);

  document.getElementById('mobileBottomNav')?.remove();

  const isMeteors = isSelectedClanMeteors();
  const isHome = currentMainView === 'home', isBoard = currentMainView === 'clanboard', isCalc = currentMainView === 'calc', isTrk = currentMainView === 'tracker';
  const hasCoc = hasLinkedCoc();
  if (hdr) {
    let nav = document.getElementById('topCenterNav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'topCenterNav';
      const rightTarget = document.getElementById('syncStatusBadge')?.parentElement || hdr.lastElementChild;
      hdr.insertBefore(nav, rightTarget);
    }
    const key = `${currentMainView}|${isMeteors ? 1 : 0}|${locked ? 1 : 0}`;
    nav.className = 'hidden md:inline-flex lg:hidden items-center p-1 rounded-2xl bg-zinc-100/90 dark:bg-zinc-800/80 border border-line/60 dark:border-zinc-700/60 gap-0.5 shrink-0';
    if (nav.dataset.key !== key) {
      nav.dataset.key = key;
      const cls = on => on
        ? 'px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-zinc-900 text-ink dark:text-zinc-100 shadow-xs'
        : 'px-3.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-500 dark:text-zinc-400';
      nav.innerHTML =
        `<button type="button" onclick="switchMainView('home')" class="${cls(isHome)}">Home</button>` +
        (hasCoc ? `<button type="button" onclick="switchMainView('clanboard')" class="${cls(isBoard)}">Clanboard</button>` : '') +
        ((hasCoc && isMeteors) ? `<button type="button" onclick="switchMainView('tracker')" class="${cls(isTrk)}">Giveaway</button>` : '') +
        `<button type="button" onclick="switchMainView('calc')" class="${cls(isCalc)}">Breaker</button>`;
    }
  }
  if (deskSide && typeof initDesktopSidebar === 'function') initDesktopSidebar();
  else if (window.innerWidth >= 1024) { const sd = document.getElementById('sideDrawer'); if (sd) { sd.classList.remove('is-open'); sd.classList.add('hidden'); } }
}
function buildAboutClashFlareHtml() {
  const cds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
  const fCd = ms => typeof fmtCdAt === 'function' ? fmtCdAt(ms, 1) : '—';
  const feats = [
    ['M3 6l9-4 9 4v6c0 5-3.8 9.4-9 10-5.2-.6-9-5-9-10V6z', 'War & CWL Scouting', 'Prep day rush %, roster power comparison, hit order, and missing attack tracking.'],
    ['M13 10V3L4 14h7v7l9-11h-7z', 'Capital & Clan Games', 'Weekend raid gold snapshots, 6/6 completion, and monthly activity curves.'],
    ['M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', 'Village Upgrade Timers', 'Import CoC Data Export JSON to monitor free builders, lab, pets, and TH progress.'],
    ['M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z', 'Discord Companion', 'Sync accounts across devices and run /profile, /war, /raid, /clan, and /alerts.']
  ];
  const ev = cds ? `<div class="grid grid-cols-3 gap-2 text-center"><div class="rounded-2xl bg-zinc-50/90 dark:bg-zinc-800/45 border border-line/60 dark:border-zinc-800 p-2.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Raid Wknd</div><div class="font-mono text-xs font-bold mt-0.5 ${cds.raidStarted?.live?'text-emerald-600 dark:text-emerald-400':'text-ink dark:text-zinc-100'}">${cds.raidStarted?.live?'Live':fCd(cds.raidStarted.ms)}</div></div><div class="rounded-2xl bg-zinc-50/90 dark:bg-zinc-800/45 border border-line/60 dark:border-zinc-800 p-2.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Clan Games</div><div class="font-mono text-xs font-bold mt-0.5 ${cds.cgStarted?.live?'text-emerald-600 dark:text-emerald-400':'text-ink dark:text-zinc-100'}">${cds.cgStarted?.live?'Live':fCd(cds.cgStarted.ms)}</div></div><div class="rounded-2xl bg-zinc-50/90 dark:bg-zinc-800/45 border border-line/60 dark:border-zinc-800 p-2.5"><div class="text-[10px] font-medium text-muted dark:text-zinc-400">Season End</div><div class="font-mono text-xs font-bold mt-0.5 text-ink dark:text-zinc-100">${fCd(cds.finalDay.ms)}</div></div></div>` : '';
  const leftCol = `<div class="space-y-3">` +
    `<div class="space-y-1.5"><div class="flex flex-wrap items-center justify-between gap-2"><span class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Clash of Clans Companion</span><span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">Zero Cookies</span></div><h4 class="text-base sm:text-lg font-extrabold tracking-tight text-ink dark:text-zinc-100">Everything your clan needs, in one place.</h4><p class="text-xs text-muted dark:text-zinc-400 leading-relaxed">Live war scouting, raid snapshots, village timers, and seamless Discord sync — lightweight, fast, and clutter-free.</p></div>` +
    ev +
    `<div class="rounded-2xl bg-zinc-50/90 dark:bg-zinc-800/45 border border-line/60 dark:border-zinc-800 p-3.5 space-y-1"><div class="flex flex-wrap items-center justify-between gap-2"><span class="text-xs font-bold text-ink dark:text-zinc-100">Built by Fcciphee</span><span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300">mEtEorsClashed5 • #88Q2PUGL</span></div><p class="text-[11px] text-muted dark:text-zinc-400 leading-relaxed">Independently built for mEtEorsClashed5 and the Clash of Clans community using live Supercell API data and Discord integration, with zero ads or tracking cookies.</p></div>` +
    `</div>`;
  const rightCol = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${feats.map(([d,t,sub])=>`<div class="rounded-2xl bg-zinc-50/90 dark:bg-zinc-800/45 border border-line/60 dark:border-zinc-800 p-3 flex items-start gap-2.5"><svg class="w-4 h-4 text-blue-600 dark:text-white shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg><div class="min-w-0 space-y-0.5"><div class="text-xs font-bold text-ink dark:text-zinc-100">${t}</div><div class="text-[11px] text-muted dark:text-zinc-400 leading-relaxed">${sub}</div></div></div>`).join('')}</div>`;
  const footRow = `<div class="about-landscape-span pt-3 border-t border-line/70 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-[11px] font-semibold"><div class="flex flex-wrap items-center gap-3.5"><a href="https://discord.com/oauth2/authorize?client_id=1582732508900892806&scope=bot%20applications.commands" target="_blank" rel="noopener noreferrer" class="text-ink dark:text-zinc-100 hover:underline">Add Discord Bot ↗</a><a href="https://discord.gg/hSu7ugN65J" target="_blank" rel="noopener noreferrer" class="text-muted dark:text-zinc-400 hover:underline">Support Server ↗</a></div><button type="button" onclick="if(typeof closeModal==='function')closeModal('aboutModal'); if(typeof openRulesModal==='function')openRulesModal();" class="text-blue-600 dark:text-white hover:underline">Scoring Rules ›</button></div>`;
  return `<div class="about-landscape-grid space-y-3.5">${leftCol}${rightCol}${footRow}</div>`;
}
function openAboutModal() {
  let modal = document.getElementById('aboutModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'aboutModal';
    modal.className = 'modal-root fixed inset-0 z-50 hidden flex items-center justify-center p-4';
    modal.innerHTML =
      `<div class="modal-backdrop fixed inset-0 bg-zinc-900/45 dark:bg-black/70 backdrop-blur-sm" onclick="if(typeof closeModal==='function')closeModal('aboutModal');else this.parentElement.classList.add('hidden');"></div>` +
      `<div class="relative z-10 w-full max-w-lg max-h-[88dvh] flex flex-col rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-2xl overflow-hidden animate-modal-pop">` +
      `<div class="about-modal-hdr px-5 py-4 border-b border-line dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">` +
      `<h3 class="text-sm sm:text-base font-extrabold text-ink dark:text-zinc-100">About Us</h3>` +
      `<button type="button" onclick="if(typeof closeModal==='function')closeModal('aboutModal');else document.getElementById('aboutModal').classList.add('hidden');" aria-label="Close About Us" class="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 text-xs font-bold inline-flex items-center justify-center active:scale-90">✕</button>` +
      `</div>` +
      `<div id="aboutModalBody" class="p-5 overflow-y-auto overscroll-contain"></div>` +
      `</div>`;
    (document.getElementById('modalsContainer') || document.body).appendChild(modal);
  }
  const body = document.getElementById('aboutModalBody');
  if (body) body.innerHTML = buildAboutClashFlareHtml();
  if (typeof openModalEl === 'function') openModalEl('aboutModal');
  else modal.classList.remove('hidden');
}
function renderGuestHomeHub(animateBody = false) {
  const hub = document.getElementById('homeLiveHub'), fb = document.getElementById('homeEmptyFallback');
  if (!hub) return;
  if (typeof setHomeLoadingState === 'function') setHomeLoadingState(false, false);
  if (fb) fb.classList.add('hidden');
  revealSiteFooter(); hub.classList.remove('hidden');
  const extTag = window.viewedClanTag || '';
  const extClan = extTag === '#88Q2PUGL' ? (window.viewedClanCache?.['#88Q2PUGL'] || (window._guestAllowOwnClan ? window.clanInfoCache : null)) : (extTag ? window.viewedClanCache?.[extTag] : null);
  if (extClan || window.viewedProfileTag) { renderClanHomeHub(extClan || { name: 'ClashFlare', tag: '#88Q2PUGL', memberList: [] }, animateBody); return; }
  if (typeof getDiscordUser === 'function' && getDiscordUser()?.id) { renderClanHomeHub(null, animateBody); return; }
  if (!/[?&](clan|profile)=/i.test(window.location.search) && typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'login', replace: true });

  const du = typeof getDiscordUser === 'function' ? getDiscordUser() : null;
  const stepTwo = Boolean(du?.id);
  const dIco = '<svg class="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path fill-rule="evenodd" clip-rule="evenodd" d="M20.32 4.37a19.8 19.8 0 00-4.89-1.52.08.08 0 00-.08.04c-.21.38-.44.86-.61 1.25a18.3 18.3 0 00-5.48 0 12.6 12.6 0 00-.62-1.25.08.08 0 00-.08-.04A19.7 19.7 0 003.68 4.37a.07.07 0 00-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 00.03.06 19.9 19.9 0 005.99 3.03.08.08 0 00.08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 00-.04-.1 13.1 13.1 0 01-1.87-.89.08.08 0 01-.01-.13l.37-.29a.08.08 0 01.08-.01c3.93 1.79 8.18 1.79 12.06 0a.08.08 0 01.08.01l.37.29a.08.08 0 010 .13c-.6.35-1.22.65-1.87.89a.08.08 0 00-.04.1c.36.7.77 1.37 1.23 2a.08.08 0 00.08.03 19.8 19.8 0 006-3.03.08.08 0 00.03-.05c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 00-.03-.03zM8.42 10.7a2.12 2.35 0 100 4.7 2.12 2.35 0 100-4.7zm7.16 0a2.12 2.35 0 100 4.7 2.12 2.35 0 100-4.7z"/></svg>';

  hub.innerHTML =
    `<div class="relative min-h-[72dvh] w-full flex flex-col items-center justify-center py-6 overflow-hidden">` +
    `<img src="https://assets.clashk.ing/spells/lightning_spell.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:6%;left:calc(50% - 260px);width:4.2rem;transform:rotate(-14deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_19.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:22%;left:calc(50% - 345px);width:5.2rem;transform:rotate(-8deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/heroes/barbarian_king/icon.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:45%;left:calc(50% - 365px);width:4.6rem;transform:rotate(10deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/equipment/fireball.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="bottom:21%;left:calc(50% - 325px);width:4.4rem;transform:rotate(-12deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/buildings/home-village/monolith/level_5.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="bottom:5%;left:calc(50% - 250px);width:4.5rem;transform:rotate(14deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/equipment/giant_arrow.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:2%;left:calc(50% - 145px);width:3.3rem;transform:rotate(-20deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/equipment/spiky_ball.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:2%;left:calc(50% + 95px);width:3.5rem;transform:rotate(16deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/heroes/archer_queen/icon.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:8%;left:calc(50% + 200px);width:4.6rem;transform:rotate(12deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/buildings/home-village/scattershot/level_7.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:26%;left:calc(50% + 265px);width:5rem;transform:rotate(8deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/heroes/royal_champion/icon.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="top:47%;left:calc(50% + 285px);width:4.6rem;transform:rotate(-10deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/equipment/rocket_backpack.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="bottom:19%;left:calc(50% + 250px);width:4.4rem;transform:rotate(12deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" /><img src="https://assets.clashk.ing/spells/earthquake_spell.webp" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" class="pointer-events-none select-none absolute z-0 object-contain opacity-30 sm:opacity-85 dark:opacity-25 sm:dark:opacity-90" style="bottom:5%;left:calc(50% + 185px);width:4.3rem;transform:rotate(-14deg);filter:drop-shadow(0 10px 20px rgba(0,0,0,0.28));" />` +
    `<div class="relative z-10 w-full max-w-sm min-w-0 rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 sm:p-6 auth-gate-card space-y-4">` +
    `<div class="text-center space-y-1.5">` +
    `<span role="img" aria-label="ClashFlare" style="background-image:url('/icon-192.png?v=2');" class="w-12 h-12 mx-auto rounded-2xl border border-black/5 dark:border-white/10 shadow-xs bg-cover bg-center block"></span>` +
    `<h2 class="text-xl font-extrabold tracking-tight text-ink dark:text-zinc-100 pt-1">${stepTwo ? 'Link your CoC account' : 'Welcome to ClashFlare'}</h2>` +
    `<p class="text-xs text-muted dark:text-zinc-400">${stepTwo ? `Discord linked as <strong>@${escapeHtml(du.username || 'User')}</strong>. Verify your Player Tag.` : 'Sign in with Discord or link a Clash of Clans tag.'}</p>` +
    `</div>` +
    (stepTwo
      ? `<div class="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 flex items-center justify-between text-xs"><span class="font-semibold text-emerald-700 dark:text-emerald-300">Discord: @${escapeHtml(du.username || 'Linked')}</span><button type="button" onclick="disconnectDiscord(); renderGuestHomeHub(true);" class="text-[11px] text-zinc-500 hover:text-rose-500">Unlink</button></div>`
      : `<button type="button" onclick="startDiscordOAuth()" class="w-full py-2.5 px-4 rounded-2xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.985]">${dIco}<span>Continue with Discord</span></button>` +
        `<div class="relative flex items-center"><div class="flex-grow border-t border-line dark:border-zinc-800"></div><span class="shrink mx-3 text-[10.5px] font-medium text-zinc-400">or link with CoC</span><div class="flex-grow border-t border-line dark:border-zinc-800"></div></div>`
    ) +
    `<form id="gateCocForm" onsubmit="submitGateCocSignup(event)" class="relative z-10 space-y-2">` +
    `<input id="gateCocInput" type="text" placeholder="Player #Tag (e.g. #2PU...)" autocomplete="off" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-xs font-mono text-ink dark:text-zinc-100 placeholder:font-sans focus:outline-none focus:border-blue-500" />` +
    `<input id="gateCocApiToken" type="text" placeholder="In-game API Token" autocomplete="off" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-xs font-mono text-ink dark:text-zinc-100 placeholder:font-sans focus:outline-none focus:border-blue-500" />` +
    `<div class="flex flex-wrap items-center justify-between gap-1 px-0.5 text-[10px] text-zinc-400"><span>More Settings → API Token</span><button type="button" onclick="startNotifCocVerify('gateCocInput', 'gateCocError')" class="font-semibold text-blue-600 dark:text-white hover:underline shrink-0">Via Notif ›</button></div>` +
    `<div id="gateCocError" class="hidden text-[11px] font-medium text-rose-600 dark:text-rose-400 px-0.5"></div>` +
    `<button id="gateCocSubmitBtn" type="submit" class="w-full py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-[0.985]">Verify &amp; Link Account</button>` + `<button type="button" onclick="if(typeof addUnverifiedCocAccount==='function') addUnverifiedCocAccount('gateCocInput', 'gateCocError')" class="w-full py-2 rounded-xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold active:scale-[0.985]">Add #Tag Only (Verify Later)</button>` +
    `</form>` +
    `<div class="pt-1 text-center space-y-2">` +
    `<button type="button" onclick="toggleGuestClanSearchPanel()" class="text-[11px] text-muted dark:text-zinc-400 hover:text-ink dark:hover:text-white">Just browsing? <span class="font-semibold underline">Search any clan #Tag</span></button>` +
    `<div id="gateClanSearchPanel" class="hidden"><form onsubmit="submitGuestClanSearch(event)" class="flex gap-2 min-w-0">` +
    `<input id="guestClanInput" type="text" placeholder="Clan or Player #Tag" autocomplete="off" class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-line dark:border-zinc-700 text-xs font-mono text-ink dark:text-zinc-100 focus:outline-none" />` +
    `<button type="submit" class="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold shrink-0">View</button>` +
    `</form></div></div></div></div>`;
}
function isDirectTrackerRoute() { return window.location.pathname.indexOf('/giveaway-tracker') === 0 || /[?&](month|player)=/i.test(window.location.search); }
function syncAuthGateUI() {
  if (currentMainView === 'tracker' || currentMainView === 'calc' || isDirectTrackerRoute()) return;
  const locked = isAuthGateActive(), hasCoc = hasLinkedCoc();
  const td = document.getElementById('headerTagDesktop'), sb = document.getElementById('syncStatusBadge');
  if (td) { td.classList.add('hidden'); td.classList.toggle('sm:inline-flex', !locked); }
  if (sb) sb.className = 'hidden';
  document.getElementById('headerTagMobile')?.classList.toggle('hidden', locked || currentMainView !== 'tracker');
  document.getElementById('footerClanLink')?.classList.toggle('hidden', locked);
  document.getElementById('footerClanDot')?.classList.toggle('hidden', locked);
  const hb = document.getElementById('headerBrandText'), hbi = document.getElementById('headerBrandLink')?.querySelector('svg');
  const browsingGuest = locked && Boolean(window.viewedProfileTag || window.viewedClanCache?.[window.viewedClanTag] || window._guestAllowOwnClan);
  if (hb) hb.textContent = (locked && !browsingGuest) ? 'Sign in to ClashFlare' : 'ClashFlare';
  if (hbi) hbi.classList.toggle('hidden', locked);
  const hs = document.getElementById('headerSubtitle'), fc = document.getElementById('footerClanName');
  if (hs) hs.textContent = (!locked && currentMainView === 'tracker') ? 'Monthly Gold Pass Tracker' : 'Clash of Clans Companion';
  if (fc && fc.closest('footer')) fc.textContent = 'ClashFlare';
  syncAppNavigation();
  if (locked) {
    currentMainView = 'home';
    ['trackerControlsRow','overviewSection','leaderboardSection','clanboardSection','calcSection'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    document.getElementById('homeSection')?.classList.remove('hidden');
    renderGuestHomeHub(false); setSyncStatus('live', 'Ready');
    const ms = document.getElementById('mobileSyncText'), lu = document.getElementById('lastUpdatedLabel');
    if (ms) ms.textContent = 'Ready to Link';
    if (lu) lu.textContent = 'Link Discord or CoC account';
  } else {
    if (hasCoc) {
      if (window.clanInfoCache) { if (currentMainView === 'home') renderClanHomeHub(window.clanInfoCache); }
      else loadClanHomeInfo();
      if (typeof loadVerifiedAccounts === 'function') loadVerifiedAccounts();
    } else if (currentMainView === 'home') {
      const ext = window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' ? window.viewedClanCache?.[window.viewedClanTag] : null;
      renderClanHomeHub(ext || null, false);
    }
    if (typeof trackedMonths !== 'undefined' && trackedMonths.length === 0 && typeof fetchGoogleSheetTab === 'function') {
      fetchGoogleSheetTab('Overview').then(tbl => {
        const summaries = parseOverviewStandings(tbl);
        overviewSummaries = summaries;
        sheetCache['Overview'] = { type: 'overview', table: tbl, summaries, isLive: true };
        if (summaries.length > 0) {
          trackedMonths = summaries.map(s => s.month);
          renderTabBar(summaries);
          if (currentMainView === 'home' && window.clanInfoCache) renderClanHomeHub(window.clanInfoCache, false);
        }
      }).catch(() => {});
    }
  }
  if (typeof syncDrawerControls === 'function') syncDrawerControls();
}
const UNREAD_SEEN_KEY = 'meteors_unread_seen_v1';
const NOTIF_SEEN_ACCT_KEY = 'meteors_notif_seen_acct_v1';
window._trackerPushUpdatedAt = 0;
window.notifHistoryCache = { rtdb: {}, sw: [], fetchedAt: 0 };

function _readSeenMap() { try { return JSON.parse(localStorage.getItem(UNREAD_SEEN_KEY) || '{}') || {}; } catch (e) { return {}; } }
function _writeSeenMap(m) { try { localStorage.setItem(UNREAD_SEEN_KEY, JSON.stringify(m)); } catch (e) {} }
function getNotifSeenMap() { try { return JSON.parse(localStorage.getItem(NOTIF_SEEN_ACCT_KEY) || '{}') || {}; } catch (e) { return {}; } }
function getActiveWatchTag() {
  const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  const p = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
  return String(v?.tag || p?.tag || '').trim().toUpperCase();
}
function isAcctInClan(tag) {
  const t = String(tag || '').trim().toUpperCase(), ml = window.clanInfoCache?.memberList;
  if (!t || !Array.isArray(ml) || !ml.length) return true;
  return ml.some(m => String(m?.tag || '').toUpperCase() === t);
}
function markAccountNotifsSeen(tag, includeClan = true) {
  const m = getNotifSeenMap(), now = Date.now();
  if (tag) m[String(tag).toUpperCase()] = now;
  if (includeClan) m._CLAN = now;
  try { localStorage.setItem(NOTIF_SEEN_ACCT_KEY, JSON.stringify(m)); } catch (e) {}
  markViewSeen('settings');
}
async function loadNotifHistory(force = false) {
  const now = Date.now();
  if (!force && window.notifHistoryCache.fetchedAt && (now - window.notifHistoryCache.fetchedAt < 45000)) return window.notifHistoryCache;
  if (window._notifHistoryInFlight) return window._notifHistoryInFlight;
  window._notifHistoryInFlight = (async () => {
    const tasks = [];
    if ('caches' in window) {
      tasks.push(caches.open('meteors-notifs').then(c => c.match('/__notif_log')).then(r => r ? r.json() : []).then(a => { window.notifHistoryCache.sw = Array.isArray(a) ? a : []; }).catch(() => {}));
    }
    const base = typeof FIREBASE_RTDB_URL === 'string' ? FIREBASE_RTDB_URL.trim().replace(/\/+$/, '') : '';
    if (base) {
      const fbK = s => String(s || '').replace(/^#+/, '').toUpperCase().replace(/[^0-9A-Za-z_-]/g, '_');
      const accts = typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : [];
      const keys = new Set(['_CLAN']);
      accts.forEach(a => { if (a?.tag) keys.add(fbK(a.tag)); });
      const wt = getActiveWatchTag();
      if (wt) keys.add(fbK(wt));
      const nextRtdb = { ...(window.notifHistoryCache.rtdb || {}) };
      Array.from(keys).forEach(k => {
        tasks.push(
          fetch(`${base}/notifHistory/${encodeURIComponent(k)}.json`, { cache: 'no-store' })
            .then(r => r.ok ? r.json() : null)
            .then(d => { if (d !== null && d !== undefined) nextRtdb[k] = d; })
            .catch(() => {})
        );
      });
      await Promise.all(tasks);
      window.notifHistoryCache.rtdb = nextRtdb;
    } else {
      await Promise.all(tasks);
    }
    window.notifHistoryCache.fetchedAt = Date.now();
    syncUnreadIndicators();
    return window.notifHistoryCache;
  })().finally(() => { window._notifHistoryInFlight = null; });
  return window._notifHistoryInFlight;
}
function getAlertsForAccount(tag, opts = {}) {
  const t = String(tag || '').trim().toUpperCase();
  const includeClan = opts.includeClan !== false && (!t || isAcctInClan(t));
  const now = Date.now(), cutoff = now - 7 * 86400000;
  const fbK = s => String(s || '').replace(/^#+/, '').toUpperCase().replace(/[^0-9A-Za-z_-]/g, '_');
  const map = new Map();
  const pushIt = (it, isClan) => {
    if (!it || !it.ts || it.ts < cutoff) return;
    const k = (it.tag || it.id || (it.title + '|' + Math.floor(it.ts / 60000))) + '|' + (it.acctTag || (isClan ? '_CLAN' : t));
    if (!map.has(k)) map.set(k, { ...it, isClan });
  };
  const rtdb = window.notifHistoryCache?.rtdb || {};
  if (t && Array.isArray(rtdb[fbK(t)])) rtdb[fbK(t)].forEach(x => pushIt({ ...x, acctTag: t }, false));
  if (includeClan && Array.isArray(rtdb._CLAN)) rtdb._CLAN.forEach(x => pushIt({ ...x, acctTag: '_CLAN' }, true));
  (window.notifHistoryCache?.sw || []).forEach(x => {
    const xt = String(x.acctTag || '').toUpperCase();
    if (t && xt === t) pushIt(x, false);
    else if (includeClan && (!xt || xt === '_CLAN')) pushIt(x, true);
  });
  if (t && typeof getVillageStore === 'function') {
    const vd = getVillageStore()[t];
    (vd?.timers || []).forEach(tm => {
      if (tm && tm.endMs <= now && now - tm.endMs < 48 * 3600000) {
        const lbl = typeof fmtTimerLabel === 'function' ? fmtTimerLabel(tm.label) : tm.label;
        const bTag = 'bld-' + tm.endMs + '-' + String(tm.label || '').replace(/[^a-zA-Z0-9]/g, '');
        pushIt({ id: bTag, tag: bTag, title: (tm.cat || 'Builder') + ' Ready!', body: lbl + ' finished on ' + (vd.name || t) + '.', url: './', acctTag: t, ts: tm.endMs }, false);
      }
    });
  }
  return Array.from(map.values()).sort((a, b) => b.ts - a.ts);
}
function getUnreadCountForAccount(tag, includeClan = false) {
  const t = String(tag || '').trim().toUpperCase(), seen = getNotifSeenMap();
  const aS = Number(seen[t] || 0), cS = Number(seen._CLAN || 0);
  return getAlertsForAccount(t, { includeClan }).filter(it => it.ts > (it.isClan ? cS : aS)).length;
}
function getAnyOtherAccountUnread(activeTag) {
  const cur = String(activeTag || '').trim().toUpperCase();
  const list = typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : [];
  return list.some(a => { const t = String(a?.tag || '').toUpperCase(); return t && t !== cur && getUnreadCountForAccount(t, false) > 0; });
}
function getClanboardBoardSigs() {
  const d = window.clanInfoCache; if (!d) return { war: '', raid: '', cg: '' };
  const w = d.war || {}, wb = d.warBoard || {}, r = d.raid || {};
  const wbHits = (wb.members || []).reduce((n, m) => n + (m.attacks || []).length, 0);
  const war = [wb.state || w.state, wb.oppName || w.opp?.name || '', wb.startTime || '', w.clan?.stars || 0, w.opp?.stars || 0, wbHits].join(':');
  const raid = [r.state || '', r.loot || 0, r.raids || 0].join(':');
  const m = typeof getClanboardMonth === 'function' ? getClanboardMonth() : '';
  const cgNode = String(m || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const cgLive = (cgNode && window.cgHistoryCache?.[cgNode]?.live) || {};
  const cgSum = Object.values(cgLive).reduce((n, x) => n + (Number(x?.gain) || 0), 0);
  const cg = cgSum > 0 ? String(cgSum) : '';
  return { war, raid, cg };
}
function getClanboardSig() {
  const b = getClanboardBoardSigs();
  return b.war || b.raid ? `${b.war}:${b.raid}` : '';
}
function getTrackerSig() {
  const ov = (overviewSummaries || []).map(s => s.month + ':' + s.topSpot + ':' + s.points).join('|');
  if (!ov) return '';
  const pushTs = window._trackerPushUpdatedAt || 0;
  const defM = typeof getDefaultMonth === 'function' ? getDefaultMonth() : '';
  const defPlayers = defM && defM !== 'Overview' ? (sheetCache[defM]?.players || []) : [];
  const defSum = defPlayers.length ? defPlayers.reduce((s, p) => s + (p.totalPts || 0), 0).toFixed(2) : '';
  return [ov, pushTs, defSum].filter(Boolean).join('#');
}
function getMissedNotifSig() {
  const curTag = getActiveWatchTag(), inClan = !curTag || isAcctInClan(curTag);
  const seen = getNotifSeenMap(), aS = curTag ? Number(seen[curTag] || 0) : 0, cS = Number(seen._CLAN || 0);
  const sigs = getAlertsForAccount(curTag, { includeClan: inClan }).filter(it => it.ts > (it.isClan ? cS : aS)).slice(0, 15).map(it => (it.tag || it.id || it.ts) + ':' + it.ts);
  const prefs = typeof getNotifPrefs === 'function' ? getNotifPrefs() : { enabled: false };
  const pushOn = Boolean(prefs.enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted');
  if (!pushOn && inClan) {
    const wb = window.clanInfoCache?.warBoard || {}, cds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null;
    if (wb.state === 'preparation' || wb.state === 'inWar') sigs.push('war:' + wb.state + ':' + (wb.startTime || wb.oppName || ''));
    if (cds?.raidStarted?.live) sigs.push('raid:' + cds.raidStarted.at);
    if (cds?.cgStarted?.live) sigs.push('cg:' + cds.cgStarted.at);
    if (cds?.rankedStarted?.live) sigs.push('ranked:' + cds.rankedStarted.at);
    if (cds?.finalDay?.live) sigs.push('final:' + cds.finalDay.at);
  }
  return sigs.join('|');
}
function markViewSeen(kind) {
  const s = _readSeenMap();
  if (kind === 'clanboard') {
    const b = getClanboardBoardSigs(), curT = typeof clanboardTab !== 'undefined' ? clanboardTab : 'war';
    if (curT === 'war' && b.war) s.cbWarSig = b.war;
    if (curT === 'raid' && b.raid) s.cbRaidSig = b.raid;
    if (curT === 'cg' && b.cg) s.cbCgSig = b.cg;
    const sig = getClanboardSig(); if (sig) s.cbSig = sig;
  }
  if (kind === 'tracker') { const sig = getTrackerSig(); if (sig) s.trkSig = sig; }
  if (kind === 'settings') { s.notifSig = getMissedNotifSig(); }
  _writeSeenMap(s); syncUnreadIndicators();
}
function syncUnreadIndicators() {
  const isGuest = typeof isAuthGateActive === 'function' && isAuthGateActive();
  const s = _readSeenMap(), cbSigs = isGuest ? { war: '', raid: '', cg: '' } : getClanboardBoardSigs(), cbSig = isGuest ? '' : getClanboardSig(), trkSig = isGuest ? '' : getTrackerSig(), notifSig = isGuest ? '' : getMissedNotifSig();
  if (cbSig && s.cbSig === undefined) s.cbSig = cbSig;
  if (cbSigs.war && s.cbWarSig === undefined) s.cbWarSig = cbSigs.war;
  if (cbSigs.raid && s.cbRaidSig === undefined) s.cbRaidSig = cbSigs.raid;
  if (cbSigs.cg && s.cbCgSig === undefined) s.cbCgSig = cbSigs.cg;
  if (trkSig && (s.trkSig === undefined || (!String(s.trkSig).includes('#') && trkSig.includes('#') && currentMainView !== 'tracker'))) s.trkSig = trkSig;
  const curCbT = typeof clanboardTab !== 'undefined' ? clanboardTab : 'war';
  if (currentMainView === 'clanboard') {
    if (curCbT === 'war' && cbSigs.war) s.cbWarSig = cbSigs.war;
    if (curCbT === 'raid' && cbSigs.raid) s.cbRaidSig = cbSigs.raid;
    if (curCbT === 'cg' && cbSigs.cg) s.cbCgSig = cbSigs.cg;
    if (cbSig) s.cbSig = cbSig;
  }
  if (currentMainView === 'tracker' && trkSig) s.trkSig = trkSig;
  _writeSeenMap(s);
  const cbBoardNew = {
    war: Boolean(cbSigs.war && s.cbWarSig && cbSigs.war !== s.cbWarSig && !(currentMainView === 'clanboard' && curCbT === 'war')),
    raid: Boolean(cbSigs.raid && s.cbRaidSig && cbSigs.raid !== s.cbRaidSig && !(currentMainView === 'clanboard' && curCbT === 'raid')),
    cg: Boolean(cbSigs.cg && s.cbCgSig && cbSigs.cg !== s.cbCgSig && !(currentMainView === 'clanboard' && curCbT === 'cg'))
  };
  const cbNew = cbBoardNew.war || cbBoardNew.raid || cbBoardNew.cg;
  ['war', 'raid', 'cg'].forEach(k => {
    document.querySelector(`#drawerClanboardSub [data-cb-nav="${k}"] .cb-sub-new`)?.classList.toggle('hidden', !cbBoardNew[k]);
    document.querySelector(`#cbMobileTabs [data-cb-tab="${k}"] .cb-tab-dot`)?.classList.toggle('hidden', !cbBoardNew[k]);
  });
  const trkNew = Boolean(trkSig && s.trkSig && trkSig !== s.trkSig && currentMainView !== 'tracker');
  const setNew = Boolean(notifSig && notifSig !== (s.notifSig || ''));
  const curTag = getActiveWatchTag(), curInClan = !curTag || isAcctInClan(curTag);
  const accts = typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : [];
  const tags = [...new Set(accts.map(a => String(a?.tag || '').toUpperCase()).filter(Boolean))];
  if (!tags.length && curTag) tags.push(curTag);
  const seenMap = typeof getNotifSeenMap === 'function' ? getNotifSeenMap() : {};
  const unreadByTag = new Map();
  let totalUnread = 0;
  tags.forEach(t => {
    const aS = Number(seenMap[t] || 0);
    const cnt = getAlertsForAccount(t, { includeClan: false }).filter(it => it.ts > aS).length;
    unreadByTag.set(t, cnt);
    totalUnread += cnt;
  });
  let clanUnread = 0;
  if (curInClan) {
    const cS = Number(seenMap._CLAN || 0);
    clanUnread = getAlertsForAccount('', { includeClan: true }).filter(it => it.isClan && it.ts > cS).length;
    totalUnread += clanUnread;
  }
  const curUnread = curTag ? ((unreadByTag.get(curTag) || 0) + (curInClan ? clanUnread : 0)) > 0 : setNew;
  document.getElementById('drawerClanboardUnread')?.classList.toggle('hidden', !cbNew);
  document.getElementById('drawerTrackerUnread')?.classList.toggle('hidden', !trkNew);
  document.getElementById('drawerSettingsUnread')?.classList.toggle('hidden', !setNew);
  document.getElementById('settingsRecentDot')?.classList.toggle('hidden', !curUnread);
  const otherCnt = tags.filter(t => t !== curTag).reduce((sum, t) => sum + (unreadByTag.get(t) || 0), 0);
  const ad = document.getElementById('drawerAcctUnreadDot');
  if (ad) {
    ad.className = 'min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold leading-none inline-flex items-center justify-center shrink-0 tabular-nums';
    ad.textContent = otherCnt > 99 ? '99+' : String(otherCnt);
    ad.classList.toggle('hidden', otherCnt <= 0);
  }
  const md = document.getElementById('menuUnreadDot');
  if (md) {
    const hasAny = totalUnread > 0 || cbNew || trkNew || setNew;
    const lbl = totalUnread > 99 ? '99+' : (totalUnread > 0 ? String(totalUnread) : '');
    const prev = md.dataset.cnt || '';
    md.className = totalUnread > 0
      ? 'absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold leading-none flex items-center justify-center ring-2 ring-white dark:ring-zinc-900 pointer-events-none'
      : 'absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-zinc-900 pointer-events-none';
    md.textContent = lbl;
    md.classList.toggle('hidden', !hasAny);
    md.dataset.cnt = lbl;
    if (totalUnread > 0 && prev !== lbl && md.animate) {
      md.animate([{ transform: 'scale(0.35)', opacity: 0.4 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.65 }, { transform: 'scale(1)', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(0.22,1,0.36,1)' });
    }
  }
}
async function checkTrackerPushTimestamp() {
  const base = typeof FIREBASE_RTDB_URL === 'string' ? FIREBASE_RTDB_URL.trim().replace(/\/+$/, '') : '';
  const m = typeof getDefaultMonth === 'function' ? getDefaultMonth() : '';
  if (!base || !m || m === 'Overview') return;
  try { const r = await fetch(base + '/pushState/' + encodeURIComponent(m.replace(/[^a-zA-Z0-9_-]/g, '_')) + '/updatedAt.json', { cache: 'no-store' }); if (r.ok) { const ts = await r.json(); if (typeof ts === 'number') { window._trackerPushUpdatedAt = ts; syncUnreadIndicators(); } } } catch (e) {}
}

/* --- START OF FILE app.js --- */

let isPinnedExpanded = false;
let pendingUrlPlayer = '';
let jumpHighlightTimer = null;
let activeFetchSeq = 0;
let lastSyncedAtMs = 0;
let lastHiddenAtMs = 0;
let hasConnectionError = false;
let connBannerDismissed = false;
let connHideTimer = null;

function renderTabBar(summaries) {
  const tabBar = document.getElementById('tabBar');
  const archiveBadge = document.getElementById('archiveBadge');
  if (!tabBar) return;

  const { visible, archived } = getMonthWindow(summaries);
  const visibleMonths = visible.map(v => v.month);

  tabBar.classList.add('relative');
  const monthButtons = visibleMonths.map(month => `
    <button type="button" onclick="switchTab('${escapeHtml(month)}')" data-tab="${escapeHtml(month)}"
      class="tab-btn relative z-10 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 active:scale-[0.97]">
      <span class="sm:hidden">${escapeHtml(formatShortMonth(month))}</span>
      <span class="hidden sm:inline">${escapeHtml(month)}</span>
    </button>
  `).join('');

  tabBar.innerHTML = `
    <span id="trackerTabPill" aria-hidden="true" class="tab-slide-pill absolute top-1 bottom-1 left-0 rounded-xl bg-white dark:bg-zinc-900 shadow-xs pointer-events-none"></span>
    <button type="button" onclick="switchTab('Overview')" data-tab="Overview"
      class="tab-btn relative z-10 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 active:scale-[0.97]">
      Overview
    </button>
    ${monthButtons}
  `;

  if (archiveBadge) {
    if (archived.length > 0) {
      archiveBadge.textContent = archived.length;
      archiveBadge.classList.remove('hidden');
    } else {
      archiveBadge.classList.add('hidden');
    }
  }

  updateActiveTabStyles();
}

function syncTrackerTabPill(instant = false) {
  const bar = document.getElementById('tabBar'), pill = document.getElementById('trackerTabPill');
  const active = bar?.querySelector('.tab-btn[aria-selected="true"]');
  if (!bar || !pill || !active) return;
  if (instant || !pill.style.width) pill.style.transition = 'none';
  pill.style.width = `${active.offsetWidth}px`;
  pill.style.transform = `translateX(${active.offsetLeft}px)`;
  if (instant || pill.style.transition === 'none') { void pill.offsetWidth; pill.style.transition = ''; }
  active.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', inline: 'nearest', block: 'nearest' });
}
function updateActiveTabStyles(instant = false) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const isActive = btn.dataset.tab === currentTab;
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    btn.className = isActive
      ? 'tab-btn relative z-10 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-ink dark:text-zinc-100 whitespace-nowrap transition-colors duration-200 active:scale-[0.97]'
      : 'tab-btn relative z-10 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-100 whitespace-nowrap transition-colors duration-200 active:scale-[0.97]';
  });
  requestAnimationFrame(() => syncTrackerTabPill(instant));
}
window.addEventListener('resize', () => { if (currentMainView === 'tracker') syncTrackerTabPill(true); });

function getDefaultMonth() {
  if (trackedMonths.length === 0) return 'Overview';
  const now = new Date();
  const nowVal = now.getFullYear() * 12 + now.getMonth();
  const upcoming = trackedMonths.find(m => {
    const val = parseMonthValue(m);
    return val !== null && val >= nowVal;
  });
  return upcoming || trackedMonths[trackedMonths.length - 1];
}

function openDefaultMonth() {
  switchTab(getDefaultMonth());
}

function openArchiveModal() {
  const list = document.getElementById('archiveModalList');
  const { visible } = getMonthWindow(overviewSummaries);
  const visibleSet = new Set(visible.map(v => v.month.toLowerCase()));

  const now = new Date();
  const nowVal = now.getFullYear() * 12 + now.getMonth();

  if (overviewSummaries.length === 0) {
    list.innerHTML = `<p class="text-xs text-muted dark:text-zinc-400">No months recorded yet.</p>`;
  } else {
    const ordered = [...overviewSummaries].reverse();

    list.innerHTML = ordered.map(item => {
      const hasLeader = item.topSpot && item.topSpot !== '—' && item.points > 0;
      const monthVal = parseMonthValue(item.month);
      const isFutureEmpty = !hasLeader && monthVal !== null && monthVal > nowVal;
      const isVisibleTab = visibleSet.has(item.month.toLowerCase());

      let badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300">Archived</span>`;
      if (isFutureEmpty) {
        badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">Upcoming</span>`;
      } else if (isVisibleTab) {
        badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">Active</span>`;
      }

      return `
        <button type="button" onclick="closeModal('archiveModal'); switchTab('${escapeHtml(item.month)}')"
          class="w-full text-left rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 p-3.5 flex items-center justify-between gap-3 active:scale-[0.985] transition-transform duration-150">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-ink dark:text-zinc-100">${escapeHtml(item.month)}</span>
              ${badge}
            </div>
            <div class="text-xs ${hasLeader ? 'text-zinc-700 dark:text-zinc-200 font-semibold' : 'text-zinc-400 dark:text-zinc-500'} truncate mt-1">
              ${escapeHtml(hasLeader ? `Winner / #1: ${item.topSpot}` : 'Awaiting Points')}
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-xs font-mono font-bold ${hasLeader ? 'text-amber-700 dark:text-amber-400' : 'text-zinc-400 dark:text-zinc-500'}">
              ${item.points.toFixed(2)} pts
            </div>
            <div class="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">Open →</div>
          </div>
        </button>
      `;
    }).join('');
  }

  openModalEl('archiveModal');
}

function showLeaderboardSkeleton() {
  const tbody = document.getElementById('leaderboardBody');
  const tableWrap = document.getElementById('leaderboardTableWrap');
  const gridEl = document.getElementById('leaderboardGrid');
  const emptyState = document.getElementById('emptyState');
  if (emptyState) emptyState.classList.add('hidden');

  if (typeof isBoardGridActive === 'function' && isBoardGridActive() && gridEl && tableWrap) {
    tableWrap.classList.add('hidden');
    gridEl.classList.remove('hidden');
    gridEl.innerHTML = Array.from({ length: 9 }).map(() => `
      <div class="rounded-2xl border border-line dark:border-zinc-800 p-3.5 space-y-3">
        <div class="flex items-center justify-between">
          <div class="w-7 h-7 rounded-full skeleton-shimmer"></div>
          <div class="h-6 w-14 rounded-xl skeleton-shimmer"></div>
        </div>
        <div class="space-y-1.5">
          <div class="h-4 w-24 rounded-lg skeleton-shimmer"></div>
          <div class="h-3 w-16 rounded-md skeleton-shimmer"></div>
        </div>
        <div class="grid grid-cols-3 gap-1.5 pt-1">
          <div class="h-9 rounded-lg skeleton-shimmer"></div>
          <div class="h-9 rounded-lg skeleton-shimmer"></div>
          <div class="h-9 rounded-lg skeleton-shimmer"></div>
        </div>
      </div>
    `).join('');
    return;
  }

  if (tableWrap) tableWrap.classList.remove('hidden');
  if (gridEl) gridEl.classList.add('hidden');
  if (!tbody) return;

  tbody.innerHTML = Array.from({ length: 6 }).map(() => `
    <tr>
      <td class="py-2.5 sm:py-3.5 pl-2.5 sm:pl-6 pr-1 sm:pr-2"><div class="w-6 h-6 sm:w-7 sm:h-7 rounded-full skeleton-shimmer"></div></td>
      <td class="py-2.5 sm:py-3.5 px-1.5 sm:px-3"><div class="h-4 w-20 sm:w-28 rounded-lg skeleton-shimmer"></div><div class="h-3 w-14 sm:w-20 rounded-md skeleton-shimmer mt-1.5"></div></td>
      <td class="py-3.5 px-3 hidden sm:table-cell"><div class="h-5 w-14 rounded-full skeleton-shimmer"></div></td>
      <td class="py-2.5 sm:py-3.5 px-1 sm:px-3 text-right"><div class="h-4 w-9 sm:w-12 rounded-md skeleton-shimmer ml-auto"></div></td>
      <td class="py-2.5 sm:py-3.5 px-1 sm:px-3 text-right"><div class="h-4 w-9 sm:w-12 rounded-md skeleton-shimmer ml-auto"></div></td>
      <td class="py-2.5 sm:py-3.5 px-1 sm:px-3 text-right"><div class="h-4 w-9 sm:w-12 rounded-md skeleton-shimmer ml-auto"></div></td>
      <td class="py-2.5 sm:py-3.5 pl-1 sm:pl-3 pr-2.5 sm:pr-6 text-right"><div class="h-6 sm:h-7 w-11 sm:w-16 rounded-lg sm:rounded-xl skeleton-shimmer ml-auto"></div></td>
    </tr>
  `).join('');
}

function setPinnedExpanded(open) {
  isPinnedExpanded = open;
  const panel = document.getElementById('pinnedAccordion');
  const chevron = document.getElementById('pinnedExpandChevron');
  const label = document.getElementById('pinnedExpandLabel');
  const btn = document.getElementById('pinnedExpandBtn');
  if (panel) panel.classList.toggle('is-open', open);
  if (chevron) chevron.classList.toggle('rotate-180', open);
  if (label) label.textContent = open ? 'Hide' : 'Breakdown';
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function togglePinnedExpand() {
  setPinnedExpanded(!isPinnedExpanded);
}

function openPinnedPerformance(section) {
  const pinned = getPinnedPlayer();
  if (!pinned || currentRows.length === 0) return;
  const found = currentRows.find(p => isSamePlayer(p, pinned));
  if (!found) return;

  const eligibleRanking = [...currentRows]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));
  const rankIdx = eligibleRanking.findIndex(p => isSamePlayer(p, found));
  const eligibleRank = rankIdx >= 0 ? rankIdx + 1 : 0;
  openPlayerModal(found, eligibleRank, section);
}

function animateHidePinnedCard() {
  const card = document.getElementById('pinnedPlayerCard');
  if (!card || card.classList.contains('hidden')) return;
  if (card._pinAnim) { try { card._pinAnim.cancel(); } catch (e) {} }
  const h = card.offsetHeight;
  card.style.overflow = 'hidden';
  card.style.transformOrigin = 'top center';
  const anim = card.animate([
    { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0px)', maxHeight: h + 'px', paddingTop: '', paddingBottom: '', marginTop: '', marginBottom: '', borderTopWidth: '', borderBottomWidth: '' },
    { opacity: 0, transform: 'translateY(-8px) scale(0.95)', filter: 'blur(1.5px)', maxHeight: Math.round(h * 0.45) + 'px', offset: 0.6 },
    { opacity: 0, transform: 'translateY(-12px) scale(0.93)', filter: 'blur(2px)', maxHeight: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', borderTopWidth: '0px', borderBottomWidth: '0px' }
  ], { duration: 320, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' });
  card._pinAnim = anim;
  anim.onfinish = () => {
    if (card._pinAnim !== anim) return;
    card._pinAnim = null;
    if (!getPinnedPlayer()) card.classList.add('hidden');
    card.style.overflow = '';
    card.style.transformOrigin = '';
    anim.cancel();
  };
}

function refreshPinnedUiOnly() {
  if (typeof syncPinnedStatesInDom === 'function' && syncPinnedStatesInDom()) {
    const si = document.getElementById('searchInput');
    const ha = document.getElementById('hideAltsToggle');
    const q = si ? si.value.trim().toLowerCase() : '';
    const src = (ha && ha.checked) ? currentRows.filter(p => !p.isAlt) : currentRows;
    if (typeof renderActivityChart === 'function') renderActivityChart(src, q, { animate: false, animateScope: true });
  } else {
    renderLeaderboard({ animateRows: false, animateChart: false });
  }
}

function togglePinPlayer(player) {
  if (!player) return;
  if (!hasLinkedCoc()) { showToast('Link a Clash of Clans account to pin'); return; }
  if (typeof isCocAccountLocked === 'function' && isCocAccountLocked()) { showToast(`Locked to ${getVerifiedCocAccount().name} — Sign out in menu to switch`); return; }
  const prev = getPinnedPlayer();
  const isUnpin = prev && isSamePlayer(prev, player);
  if (!isUnpin && typeof isTagVerified === 'function' && isTagVerified(player.tag)) {
    showToast(`${player.name} is verified — link in menu to access`);
    return;
  }
  if (isUnpin) {
    localStorage.removeItem(PIN_STORAGE_KEY);
    setPinnedExpanded(false);
    showToast(`Unpinned ${player.name}`);
    animateHidePinnedCard();
  } else {
    localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify({ tag: player.tag, name: player.name }));
    showToast(`Pinned ${player.name}`);
    updatePinnedPlayerCard(true);
  }
  updateModalPinButton();
  refreshPinnedUiOnly();
  if (typeof syncPushSubscription === 'function') syncPushSubscription(false);
}

function unpinPlayer() {
  if (!hasLinkedCoc()) return;
  if (typeof isCocAccountLocked === 'function' && isCocAccountLocked()) { showToast(`Locked to ${getVerifiedCocAccount().name} — Sign out in menu to switch`); return; }
  const cur = getPinnedPlayer();
  localStorage.removeItem(PIN_STORAGE_KEY);
  setPinnedExpanded(false);
  showToast(cur ? `Unpinned ${cur.name}` : 'Unpinned account');
  animateHidePinnedCard();
  updateModalPinButton();
  refreshPinnedUiOnly();
  if (typeof syncPushSubscription === 'function') syncPushSubscription(false);
}

function jumpToPinnedPlayer() {
  const pinned = getPinnedPlayer();
  if (!pinned || currentRows.length === 0) return;

  const found = currentRows.find(p => isSamePlayer(p, pinned));
  if (!found) return;

  const searchInput = document.getElementById('searchInput');
  const hideAltsToggle = document.getElementById('hideAltsToggle');
  const activitySelect = document.getElementById('activityFilterSelect');
  let needsRerender = false;

  if (searchInput && searchInput.value.trim().length > 0) {
    const q = searchInput.value.trim().toLowerCase();
    if (!found.name.toLowerCase().includes(q) && !found.tag.toLowerCase().includes(q)) {
      searchInput.value = '';
      needsRerender = true;
    }
  }
  if (found.isAlt && hideAltsToggle && hideAltsToggle.checked) {
    hideAltsToggle.checked = false;
    needsRerender = true;
  }
  if (activitySelect) {
    if ((activitySelect.value === 'active' && found.totalPts <= 0) ||
        (activitySelect.value === 'inactive' && found.totalPts > 0)) {
      activitySelect.value = 'all';
      needsRerender = true;
    }
  }

  if (needsRerender) {
    renderLeaderboard({ animateRows: false, animateChart: false });
  }

  const targetKey = `${found.tag}|${found.name}`;
  const container = (typeof isBoardGridActive === 'function' && isBoardGridActive())
    ? document.getElementById('leaderboardGrid')
    : document.getElementById('leaderboardBody');

  if (!container) return;

  const targetEl = Array.from(container.querySelectorAll('[data-player-key]'))
    .find(el => el.dataset.playerKey === targetKey);

  if (!targetEl) return;

  container.querySelectorAll('.jump-highlight').forEach(el => el.classList.remove('jump-highlight'));
  clearTimeout(jumpHighlightTimer);

  const scrollBox = document.getElementById('leaderboardTableScroll');
  const hasInnerScroll = scrollBox &&
    scrollBox.scrollHeight > scrollBox.clientHeight + 4 &&
    getComputedStyle(scrollBox).overflowY !== 'visible';

  if (hasInnerScroll) {
    const boxRect = scrollBox.getBoundingClientRect();
    const elRect = targetEl.getBoundingClientRect();
    const offsetTop = elRect.top - boxRect.top + scrollBox.scrollTop;
    const centerTop = Math.max(0, offsetTop - (scrollBox.clientHeight / 2) + (targetEl.offsetHeight / 2));
    scrollBox.scrollTo({ top: centerTop, behavior: 'smooth' });
  } else {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      targetEl.classList.add('jump-highlight');
    });
  });

  jumpHighlightTimer = setTimeout(() => {
    targetEl.classList.remove('jump-highlight');
  }, 1800);
}

function updatePinnedPlayerCard(animateIn = false) {
  const card = document.getElementById('pinnedPlayerCard');
  if (!card) return;
  const wasHidden = card.classList.contains('hidden');
  if (card._pinAnim) { try { card._pinAnim.cancel(); } catch (e) {} card._pinAnim = null; card.style.overflow = ''; }

  const pinned = getPinnedPlayer();
  if (!pinned || currentRows.length === 0) {
    card.classList.add('hidden');
    setPinnedExpanded(false);
    return;
  }

  const found = currentRows.find(p => isSamePlayer(p, pinned));
  if (!found) {
    card.classList.add('hidden');
    setPinnedExpanded(false);
    return;
  }

  const eligibleRanking = [...currentRows]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));
  const rankIdx = eligibleRanking.findIndex(p => isSamePlayer(p, found));
  const eligibleRank = rankIdx >= 0 ? rankIdx + 1 : 0;

  card.classList.remove('hidden');
  card.classList.add('rounded-3xl', 'border');
  if (animateIn && wasHidden) {
    const h = card.offsetHeight;
    card.style.overflow = 'hidden';
    card.style.transformOrigin = 'top center';
    const anim = card.animate([
      { opacity: 0, transform: 'translateY(-10px) scale(0.94)', maxHeight: '0px', paddingTop: '0px', paddingBottom: '0px' },
      { opacity: 1, transform: 'translateY(1px) scale(1.012)', maxHeight: h + 'px', paddingTop: '', paddingBottom: '', offset: 0.72 },
      { opacity: 1, transform: 'translateY(0) scale(1)', maxHeight: h + 'px', paddingTop: '', paddingBottom: '' }
    ], { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    card._pinAnim = anim;
    anim.onfinish = () => { if (card._pinAnim === anim) { card._pinAnim = null; card.style.overflow = ''; } };
  }
  const _lk = typeof isCocAccountLocked === 'function' && isCocAccountLocked();
  ['pinnedUnpinMobile','pinnedUnpinDesktop'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = _lk ? 'none' : ''; });
  const _lbl = document.getElementById('pinnedCardLabel');
  if (_lbl) _lbl.textContent = _lk ? 'Your CoC Account' : '★ Your Pinned Account';
  document.getElementById('pinnedVerifiedIcon')?.classList.toggle('hidden', !_lk);
  document.getElementById('pinnedRankBadge').textContent = found.isAlt ? 'Alt' : (eligibleRank > 0 ? `#${eligibleRank}` : '—');
  document.getElementById('pinnedNameText').textContent = found.name;
  document.getElementById('pinnedTagText').textContent = found.tag;
  animateNumber(document.getElementById('pinnedTotalPts'), found.totalPts, 2, 420, v => `${v.toFixed(2)} pts`);

  const gapEl = document.getElementById('pinnedGapText');
  const gapTasksEl = document.getElementById('pinnedGapTasks');

  if (currentLeader && currentLeader.totalPts > 0) {
    if (!found.isAlt && eligibleRank === 1) {
      const leadMargin = currentRunnerUp ? Number((found.totalPts - currentRunnerUp.totalPts).toFixed(2)) : 0;
      gapEl.textContent = currentRunnerUp
        ? `Leading #1 (+${leadMargin.toFixed(2)} pts over ${currentRunnerUp.name})`
        : 'Currently in #1 Gold Pass spot!';
      if (gapTasksEl) {
        gapTasksEl.innerHTML = currentRunnerUp
          ? `<div>Current #1 Gold Pass spot — leading <strong>${escapeHtml(currentRunnerUp.name)}</strong> by +${leadMargin.toFixed(2)} pts.</div>`
          : '<div>Currently holding the #1 Gold Pass spot.</div>';
      }
    } else {
      const gap = Number((currentLeader.totalPts - found.totalPts).toFixed(2));
      let primaryLine = '';
      if (gap > 0) {
        const starsNeeded = Math.ceil(gap / 2);
        const cgNeeded = Math.ceil(gap * 100);
        const raidGoldNeeded = Math.ceil(gap * 1250);
        gapEl.textContent = `${gap.toFixed(2)} pts behind #1 (${currentLeader.name})`;
        primaryLine = `<div>To catch #1: ≈ ${starsNeeded} War ★ / ${cgNeeded.toLocaleString()} CG pts / ${raidGoldNeeded.toLocaleString()} Capital Gold</div>`;
      } else if (gap === 0) {
        gapEl.textContent = `Tied with #1 (${currentLeader.name})!`;
        primaryLine = '<div>Tied on points with #1 — tiebreaker favors War Pts, then name.</div>';
      } else {
        gapEl.textContent = `${Math.abs(gap).toFixed(2)} pts ahead of #1 (Excluded Alt)`;
        primaryLine = '<div>Marked as Excluded Alt (not eligible for Gold Pass).</div>';
      }

      let secondaryLine = '';
      if (!found.isAlt && eligibleRank === 2) {
        secondaryLine = `<div class="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">Currently holding the Rollover #2 backup spot.</div>`;
      } else if (currentRunnerUp && currentRunnerUp.totalPts > 0) {
        const gapTo2 = Number((currentRunnerUp.totalPts - found.totalPts).toFixed(2));
        if (gapTo2 > 0) {
          const stars2 = Math.ceil(gapTo2 / 2);
          const cg2 = Math.ceil(gapTo2 * 100);
          const gold2 = Math.ceil(gapTo2 * 1250);
          secondaryLine = `<div class="text-[11px] text-zinc-500 dark:text-zinc-400">Rollover #2 (${escapeHtml(currentRunnerUp.name)}): <strong>${gapTo2.toFixed(2)} pts</strong> behind (≈ ${stars2} ★ / ${cg2.toLocaleString()} CG / ${gold2.toLocaleString()} Gold)</div>`;
        } else if (gapTo2 === 0) {
          secondaryLine = `<div class="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">Tied with Rollover #2 (${escapeHtml(currentRunnerUp.name)})!</div>`;
        } else {
          secondaryLine = `<div class="text-[11px] text-zinc-500 dark:text-zinc-400">${Math.abs(gapTo2).toFixed(2)} pts ahead of #2 (${escapeHtml(currentRunnerUp.name)})</div>`;
        }
      }

      if (gapTasksEl) {
        gapTasksEl.innerHTML = primaryLine + secondaryLine;
      }
    }
  } else {
    gapEl.textContent = 'Awaiting monthly points';
    if (gapTasksEl) gapTasksEl.innerHTML = '<div>Awaiting points for this month.</div>';
  }

  const barWrap = document.getElementById('pinnedBarWrap');
  if (barWrap) {
    if (found.totalPts > 0) {
      barWrap.classList.remove('hidden');
      document.getElementById('pinnedBarWar').style.width = `${((found.warPts / found.totalPts) * 100).toFixed(1)}%`;
      document.getElementById('pinnedBarCg').style.width = `${((found.cgPts / found.totalPts) * 100).toFixed(1)}%`;
      document.getElementById('pinnedBarRaid').style.width = `${((found.raidPts / found.totalPts) * 100).toFixed(1)}%`;
    } else {
      barWrap.classList.add('hidden');
    }
  }

  document.getElementById('pinnedWarFormula').textContent =
    found.warPts === Number((found.warStars * 2).toFixed(2))
      ? `${found.warStars} stars × 2`
      : `${found.warStars} ★ (2x / 1x rules)`;
  document.getElementById('pinnedWarPts').textContent = `${found.warPts.toFixed(2)} pts`;
  document.getElementById('pinnedCgFormula').textContent = `${found.cgRaw.toLocaleString()} ÷ 100`;
  document.getElementById('pinnedCgPts').textContent = `${found.cgPts.toFixed(2)} pts`;
  document.getElementById('pinnedRaidFormula').textContent = `${found.raidRaw.toLocaleString()} ÷ 1,250`;
  document.getElementById('pinnedRaidPts').textContent = `${found.raidPts.toFixed(2)} pts`;

  const notesWrap = document.getElementById('pinnedNotesWrap');
  if (notesWrap) {
    if (found.notes) {
      document.getElementById('pinnedNotesText').textContent = found.notes;
      notesWrap.classList.remove('hidden');
    } else {
      notesWrap.classList.add('hidden');
    }
  }
}

function setSyncStatus(state, text) {
  const dot = document.getElementById('syncStatusDot');
  const label = document.getElementById('syncStatusText');
  const mobileLabel = document.getElementById('mobileSyncText');
  const badge = document.getElementById('syncStatusBadge');
  const dDot = document.getElementById('drawerSyncDot');
  const vis = 'hidden';

  label.textContent = text;
  mobileLabel.textContent = text;

  if (state === 'live') {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
    badge.className = `${vis} items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300`;
  } else if (state === 'loading') {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
    badge.className = `${vis} items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300`;
    if (typeof setConnectionBanner === 'function') setConnectionBanner(true, hasConnectionError ? 'Reconnecting...' : (text || 'Syncing...'), 'syncing');
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-rose-500';
    badge.className = `${vis} items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-700 dark:text-rose-300`;
  }
  if (dDot) dDot.className = dot.className;
}

const SVG_SYNC = '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path data-shield-loop="1" stroke-linecap="round" stroke-linejoin="round" d="M12 2.8c-2.55 1.75-5.4 2.7-8.25 3v5.45c0 4.95 3.45 9.2 8.25 10.25 4.8-1.05 8.25-5.3 8.25-10.25V5.8c-2.85-.3-5.7-1.25-8.25-3z"/></svg>';
const SVG_SHIELD = '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path data-draw="1" stroke-linecap="round" stroke-linejoin="round" d="M12 2.8c-2.55 1.75-5.4 2.7-8.25 3v5.45c0 4.95 3.45 9.2 8.25 10.25 4.8-1.05 8.25-5.3 8.25-10.25V5.8c-2.85-.3-5.7-1.25-8.25-3z"/><path data-draw="2" stroke-linecap="round" stroke-linejoin="round" d="M9 12.4l2 2 4-4.2"/></svg>';
const SVG_OFFLINE = '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z"/><path data-draw="1" stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18"/></svg>';
const SVG_UNSLASH = '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z"/><path data-unslash="1" stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18"/></svg>';
const SVG_WARN = '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path data-draw="1" stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126z"/><path data-draw="2" stroke-linecap="round" stroke-linejoin="round" d="M12 15.75h.008v.008H12v-.008z"/></svg>';

let curConnKind = '';
function renderConnSvg(el, kind, animateIt = true) {
  if (!el) return;
  el.innerHTML = kind === 'syncing' ? SVG_SYNC : (kind === 'offline' ? SVG_OFFLINE : (kind === 'online' ? SVG_UNSLASH : (kind === 'warn' ? SVG_WARN : SVG_SHIELD)));
  if (kind === 'syncing') {
    const lp = el.querySelector('[data-shield-loop]');
    if (lp && lp.animate) {
      const len = Math.ceil(lp.getTotalLength?.() || 56);
      lp.style.strokeDasharray = String(len);
      lp.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0, offset: 0.65 }, { strokeDashoffset: -len }], { duration: 1050, iterations: Infinity, easing: 'cubic-bezier(0.45,0,0.55,1)' });
    }
    return;
  }
  if (!animateIt || !el.animate) return;
  if (kind === 'online') {
    const slash = el.querySelector('[data-unslash]');
    if (slash && slash.animate) {
      slash.style.strokeDasharray = '30';
      slash.animate([{ strokeDashoffset: 0, opacity: 1 }, { strokeDashoffset: -30, opacity: 0 }], { duration: 360, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'forwards' });
    }
    el.animate([{ transform: 'scale(0.85)' }, { transform: 'scale(1.12)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(0.22,1,0.36,1)' });
    return;
  }
  el.animate([{ transform: 'scale(0.8)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(0.22,1,0.36,1)' });
  el.querySelectorAll('[data-draw]').forEach((path, idx) => {
    const len = typeof path.getTotalLength === 'function' ? Math.ceil(path.getTotalLength()) || 48 : 48;
    path.style.strokeDasharray = String(len);
    path.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: idx === 0 ? 340 : 240, delay: idx * 140, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'both' });
  });
}
function syncDrawerStatusIcon(animateIt = true) {
  const ds = document.getElementById('drawerStatusIcon');
  if (!ds) return;
  const kind = curConnKind || 'shield';
  const col = kind === 'offline' ? 'text-rose-600 dark:text-rose-400' : (kind === 'warn' ? 'text-orange-500 dark:text-orange-400' : (kind === 'syncing' ? (hasConnectionError ? 'text-amber-500 dark:text-amber-400' : 'text-blue-600 dark:text-white') : 'text-emerald-600 dark:text-emerald-400'));
  ds.className = `w-[18px] h-[18px] flex items-center justify-center shrink-0 transition-colors duration-200 ${col}`;
  renderConnSvg(ds, kind, animateIt);
}
function setConnectionBanner(show, message, variant = 'error') {
  const pill = document.getElementById('connStatusPill'), icon = document.getElementById('connStatusIcon');
  if (!pill || !icon) return;
  clearTimeout(connHideTimer);
  const nextKind = show ? (variant === 'syncing' ? 'syncing' : (variant === 'online' ? 'online' : (!navigator.onLine ? 'offline' : 'warn'))) : 'shield';
  const msg = message || (nextKind === 'shield' ? 'Connected & Live' : (nextKind === 'online' ? 'Back online' : (nextKind === 'offline' ? 'No internet connection' : 'Connection error')));
  pill.dataset.msg = msg; pill.title = msg; pill.setAttribute('aria-label', msg);
  pill.dataset.active = show && variant !== 'online' && variant !== 'syncing' ? 'true' : 'false';
  const tone = nextKind === 'offline' ? 'text-rose-600 dark:text-rose-400' : (nextKind === 'warn' ? 'text-orange-500 dark:text-orange-400' : (nextKind === 'syncing' ? (hasConnectionError ? 'text-amber-500 dark:text-amber-400' : 'text-blue-600 dark:text-white') : 'text-emerald-600 dark:text-emerald-400'));
  pill.className = `inline-flex items-center justify-center w-9 h-9 rounded-xl ${tone} [@media(hover:hover)]:hover:bg-zinc-100/80 [@media(hover:hover)]:dark:hover:bg-zinc-800/80 active:scale-[0.94] transition-colors duration-200 shrink-0`;
  const changed = curConnKind !== nextKind;
  curConnKind = nextKind;
  if (changed) {
    renderConnSvg(icon, nextKind, true);
    syncDrawerStatusIcon(true);
  }
  if (nextKind === 'online') {
    connHideTimer = setTimeout(() => setConnectionBanner(false, 'Connected & Live', 'ok'), 1200);
  }
}
function syncOfflineBanner() {
  setSyncStatus('template', !navigator.onLine ? 'Offline' : 'Connection Error');
  const mSync = document.getElementById('mobileSyncText');
  if (mSync) mSync.textContent = !navigator.onLine ? 'Offline' : 'Connection Error';
  setConnectionBanner(true, !navigator.onLine ? 'No internet connection' : 'Connection error', 'error');
}

function replaySectionAnimation(el) {
  if (!el) return;
  el.classList.remove('animate-fade-up');
  void el.offsetWidth;
  el.classList.add('animate-fade-up');
}

function openPendingUrlPlayer() {
  if (!pendingUrlPlayer || currentRows.length === 0) return;

  const query = pendingUrlPlayer.trim().toLowerCase();
  const normalizedTag = query.startsWith('#') ? query : `#${query}`;

  const matched = currentRows.find(p =>
    p.tag.toLowerCase() === normalizedTag ||
    p.tag.toLowerCase() === query ||
    p.name.toLowerCase() === query
  );

  pendingUrlPlayer = '';
  if (!matched) return;

  const eligibleRanking = [...currentRows]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));
  const rankIdx = eligibleRanking.findIndex(p => isSamePlayer(p, matched));
  const eligibleRank = rankIdx >= 0 ? rankIdx + 1 : 0;

  openPlayerModal(matched, eligibleRank);
}

var currentMainView = 'home';
  const _hs = document.getElementById('headerSubtitle'); if (_hs) _hs.textContent = 'Clash of Clans Companion';
  document.getElementById('headerTagMobile')?.classList.add('hidden');
window.clanInfoCache = null;
function fmtIsoCd(isoStr) {
  if (!isoStr) return '';
  const ms = new Date(isoStr).getTime() - Date.now();
  if (isNaN(ms) || ms <= 0) return 'Ended';
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mn = m % 60;
  return d > 0 ? `${d}d ${h}h` : (h > 0 ? `${h}h ${mn}m` : `${mn}m`);
}
window.viewedClanTag = '#88Q2PUGL';
window.viewedClanName = '';
window.viewedClanCache = window.viewedClanCache || {};
function openClanboardTab(tab, opts = {}) {
  if (typeof clanboardTab !== 'undefined' && ['war','raid','cg'].includes(tab)) {
    clanboardTab = tab; clanboardFilter = 'all';
    try { localStorage.setItem(CB_TAB_KEY, tab); } catch (e) {}
  }
  switchMainView('clanboard', opts);
}
async function viewClanInHome(tag, opts = {}) {
  const norm = '#' + String(tag || '').replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4) { if (isAuthGateActive()) guestBackToLogin(); return; }
  const isGuest = isAuthGateActive() || isCocVerificationPending();
  homeSubTab = opts.subTab || (isGuest || norm !== '#88Q2PUGL' ? 'clan' : 'home');
  window.viewedProfileTag = ''; window.viewedProfileName = '';
  window.viewedClanTag = norm;
  if (currentMainView !== 'home' && !isGuest) switchMainView('home', { skipHistory: true });
  const cached = (norm === '#88Q2PUGL' && window.clanInfoCache?.name) ? window.clanInfoCache : (window.viewedClanCache?.[norm] || null);
  if (cached) {
    window.viewedClanName = cached.name || norm;
    renderClanHomeHub(cached, true);
    if (typeof syncUnreadIndicators === 'function') syncUnreadIndicators();
    if (!opts.skipHistory && typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'home', clanTag: norm, homeTab: homeSubTab, replace: Boolean(opts.replaceHistory) });
    if (typeof syncDrawerControls === 'function') syncDrawerControls();
    window.scrollTo(0, 0); return;
  }
  if (typeof showToast === 'function') showToast(`Loading ${norm}...`);
  try {
    const r = await fetch(`${COC_VERIFY_URL}?clanTag=${encodeURIComponent(norm)}`, { cache: 'no-store' });
    const d = await r.json();
    if (!r.ok || !d?.name) { if (typeof showToast === 'function') showToast('Could not load clan'); return; }
    window.viewedClanCache[norm] = d;
    if (norm === '#88Q2PUGL') window.clanInfoCache = d;
    window.viewedClanName = d.name;
    if (typeof saveRecentClan === 'function') saveRecentClan(d);
    renderClanHomeHub(d, true);
    if (!opts.skipHistory && typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'home', clanTag: norm, homeTab: homeSubTab, replace: Boolean(opts.replaceHistory) });
    if (typeof syncDrawerControls === 'function') syncDrawerControls();
    window.scrollTo(0, 0);
  } catch (e) { if (typeof showToast === 'function') showToast('Could not load clan'); }
}
window.viewedProfileTag = ''; window.viewedProfileName = '';
function openProfileFromEl(el) {
  if (!el) return;
  viewPlayerInProfile(el.dataset.ptag || '', el.dataset.pname || '');
}
function viewPlayerInProfile(tag, name = '') {
  const norm = '#' + String(tag || '').replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (norm.length < 4) return;
  const ownTag = typeof getActiveWatchTag === 'function' ? getActiveWatchTag() : '';
  if (ownTag && norm === ownTag) { window.viewedProfileTag = ''; window.viewedProfileName = ''; }
  else { window.viewedProfileTag = norm; window.viewedProfileName = name || norm; }
  homeSubTab = 'profile';
  if (currentMainView !== 'home' && !isAuthGateActive()) switchMainView('home');
  else {
    if (typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'home', homeTab: 'profile', profileTag: window.viewedProfileTag || '' });
    if (isAuthGateActive()) renderGuestHomeHub(true);
    else {
      const d = (window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanCache?.[window.viewedClanTag])
        ? window.viewedClanCache[window.viewedClanTag]
        : (window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] });
      renderClanHomeHub(d, true);
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function clearViewedProfile() {
  window.viewedProfileTag = ''; window.viewedProfileName = '';
  if (typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'home', homeTab: 'profile', profileTag: '' });
  const d = window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanCache?.[window.viewedClanTag] ? window.viewedClanCache[window.viewedClanTag] : window.clanInfoCache;
  if (d) renderClanHomeHub(d, true);
}
let homeSubTab = 'home';
function setHomeSubTab(tab, opts = {}) {
  const nextTab = ['home', 'profile', 'clan', 'events'].includes(tab) ? tab : 'home'; if (nextTab === homeSubTab && !opts.force) return; homeSubTab = nextTab;
  window.scrollTo(0, 0);
  if (!opts.skipHistory && typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'home', homeTab: homeSubTab, profileTag: window.viewedProfileTag || '' });
  if (isAuthGateActive()) renderGuestHomeHub(true);
  else { const d = (window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanCache?.[window.viewedClanTag]) ? window.viewedClanCache[window.viewedClanTag] : (hasLinkedCoc() ? window.clanInfoCache : null); renderClanHomeHub(d || null, true); }
}
function switchHomeProfileAccount(tag) {
  window.scrollTo(0, 0);
  if (typeof setActiveCocAccount === 'function') setActiveCocAccount(tag);
  if (window.clanInfoCache) renderClanHomeHub(window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] }, false);
}
function buildClansSidePanelHtml(currentD) {
  const clans = typeof getDrawerClansList === 'function' ? getDrawerClansList() : [];
  const activeTag = typeof getActiveClanTag === 'function' ? getActiveClanTag() : '#88Q2PUGL';

  const tableRows = clans.map(c => {
    const act = c.tag === activeTag;
    const ic = c.badge
      ? `<img src="${escapeHtml(c.badge)}" alt="" class="w-6 h-6 object-contain shrink-0" />`
      : `<span class="w-7 h-7 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-[11px] font-bold flex items-center justify-center shrink-0">C</span>`;
    const sub = c.accts?.length ? c.accts.join(', ') : c.tag;
    return `<div class="flex items-center justify-between gap-2 py-2.5 px-1 transition-colors">` +
      `<button type="button" onclick="viewClanInHome('${escapeHtml(c.tag)}', { subTab: homeSubTab === 'clan' ? 'clan' : 'home' })" class="flex-1 min-w-0 flex items-center gap-2.5 text-left hover:opacity-80">` +
      `${ic}<div class="min-w-0 flex-1">` +
      `<div class="flex items-center gap-1.5"><span class="text-xs font-bold truncate ${act ? 'text-blue-600 dark:text-white' : 'text-ink dark:text-zinc-100'}">${escapeHtml(c.name)}</span>` +
      `${act ? '<span class="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-zinc-100 shrink-0"></span>' : ''}</div>` +
      `<div class="text-[10.5px] text-muted dark:text-zinc-400 truncate">${escapeHtml(sub)}</div></div>` +
      `<span class="font-mono text-[10px] text-zinc-400 shrink-0">${escapeHtml(c.tag)}</span></button>` +
      `${c.saved && !c.accts?.length ? `<button type="button" onclick="toggleSaveClan({tag:'${escapeHtml(c.tag)}',name:'${escapeHtml(c.name)}'})" title="Remove" class="w-5 h-5 rounded-full text-[10px] text-zinc-400 hover:text-rose-500 shrink-0">✕</button>` : ''}` +
      `</div>`;
  }).join('');

  const bodyArea = clans.length
    ? `<div class="divide-y divide-zinc-200/70 dark:divide-zinc-800">${tableRows}</div>`
    : `<div class="flex-1 flex flex-col items-center justify-center text-center py-8 px-3">` +
      `<div class="text-xs font-bold text-ink dark:text-zinc-100">Add Clans</div>` +
      `<p class="text-[11px] text-muted dark:text-zinc-400 mt-1">Search any clan #Tag below to view or pin it.</p></div>`;

  return `<aside class="lg:col-span-5 rounded-3xl bg-zinc-100 dark:bg-zinc-900/90 border border-line dark:border-zinc-800 p-4 sm:p-5 flex flex-col gap-3">` +
    `<div class="flex items-center justify-between gap-2">` +
    `<span class="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Your Clans</span>` +
    `<span class="text-[11px] font-mono font-bold text-zinc-400">${clans.length}</span></div>` +
    `<div class="flex-1 flex flex-col">${bodyArea}</div>` +
    `<form onsubmit="submitGuestClanSearch(event)" class="pt-2.5 border-t border-zinc-200/70 dark:border-zinc-800 flex gap-2">` +
    `<input id="guestClanInput" type="text" placeholder="Add or view #ClanTag..." autocomplete="off" class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-zinc-200/60 dark:bg-zinc-800/80 border border-transparent focus:border-blue-500 text-xs font-mono text-ink dark:text-zinc-100 placeholder:font-sans focus:outline-none" />` +
    `<button type="submit" class="px-3 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold shrink-0 active:scale-95">Go</button>` +
    `</form></aside>`;
}

function renderClanHomeHub(d, animateBody = false) {
  const hub = document.getElementById('homeLiveHub'), fb = document.getElementById('homeEmptyFallback');
  if (!hub) return;
  const hasClan = Boolean(d && d.name);
  if (!hasClan) d = { name: '', tag: '', memberList: [] };
  const isOwn = !hasClan || !d.tag || d.tag.toUpperCase() === '#88Q2PUGL', isGuest = isAuthGateActive(), showOwnTools = hasClan && isOwn && hasLinkedCoc() && !isGuest;
  if (!hasClan) { window.viewedClanTag = ''; window.viewedClanName = ''; }
  else if (isOwn) { window.viewedClanTag = '#88Q2PUGL'; window.viewedClanName = ''; }
  else { window.viewedClanTag = d.tag.toUpperCase(); window.viewedClanName = d.name; }
  setHomeLoadingState(false, false); if (fb) fb.classList.add('hidden'); revealSiteFooter(); hub.classList.remove('hidden');
  const w = d.war || {}, inWar = w.state && w.state !== 'notInWar', wLabel = w.state === 'inWar' ? 'Battle Day' : (w.state === 'preparation' ? 'Prep Day' : 'War Ended');
  const cds = typeof getNotifCountdowns === 'function' ? getNotifCountdowns() : null, fCd = ms => typeof fmtCdAt === 'function' ? fmtCdAt(ms, 1) : '—';
  const ownClan = isOwn ? (window.clanInfoCache || d) : d, ow = ownClan.war || {}, owIn = ow.state && ow.state !== 'notInWar', owLbl = ow.state === 'inWar' ? 'Battle Day' : (ow.state === 'preparation' ? 'Prep Day' : 'Idle');
  const curAcc = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null, me = curAcc || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null), meTag = me?.tag ? me.tag.toUpperCase() : '';
  const meRow = meTag && currentRows.length ? currentRows.find(r => r.tag.toUpperCase() === meTag) : null;
  const meRank = meRow && !meRow.isAlt ? [...currentRows].filter(r => !r.isAlt).sort((a,b)=>b.totalPts-a.totalPts||b.warPts-a.warPts||a.name.localeCompare(b.name)).findIndex(r=>r.tag.toUpperCase()===meTag)+1 : 0;
  const vStat = meTag && typeof getVillageSummaryStatus === 'function' ? getVillageSummaryStatus((typeof getVillageStore === 'function' ? getVillageStore() : {})[meTag]) : null;
  const vLowest = vStat?.active?.length ? [...vStat.active].sort((a,b)=>a.endMs-b.endMs)[0] : null;
  const meWb = meTag ? (ownClan.warBoard?.members || []).find(x => x.tag.toUpperCase() === meTag) : null, meLim = ownClan.warBoard?.attacksPerMember || (ownClan.warBoard?.warType === 'cwl' ? 1 : 2);
  const ovTop = (overviewSummaries || []).find(s => s.month === (typeof getDefaultMonth === 'function' ? getDefaultMonth() : '')) || overviewSummaries?.[overviewSummaries.length - 1];
  const meStrip = me ? `<button type="button" onclick="openSideDrawer(); ${curAcc ? "setDrawerPage('account');" : ''}" class="w-full text-left rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs active:scale-[0.99]"><div class="min-w-0"><div class="font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(me.name || meTag)}${meRow ? ` <span class="font-mono text-amber-600 dark:text-amber-400">${meRow.isAlt ? 'Alt' : `#${meRank}`} (${meRow.totalPts.toFixed(1)})</span>` : ''}</div><div class="text-[11px] text-muted dark:text-zinc-400 truncate mt-0.5">${[meWb ? `War #${meWb.pos} (${(meWb.attacks||[]).length}/${meLim})` : '', vLowest ? `Next: ${typeof fmtTimerLabel==='function'?fmtTimerLabel(vLowest.label):vLowest.label} (${typeof fmtRem==='function'?fmtRem(vLowest.endMs-Date.now()):''})` : ''].filter(Boolean).join('  ') || escapeHtml(meTag)}</div></div><span class="text-zinc-400 shrink-0">›</span></button>` : `<button type="button" onclick="openSideDrawer(); toggleDrawerSignupForm(true);" class="w-full text-left rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 px-3.5 py-2.5 flex items-center justify-between text-xs"><span class="font-semibold text-zinc-600 dark:text-zinc-300">Link your Clash of Clans account</span><span class="font-bold text-blue-600 dark:text-white">Sign Up ›</span></button>`;
  const noClanCard = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 sm:p-6 shadow-apple space-y-4"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div class="space-y-1"><h2 class="text-lg sm:text-xl font-extrabold tracking-tight text-ink dark:text-zinc-100">No Clan Profile Linked</h2><p class="text-xs text-muted dark:text-zinc-400">Link your Clash of Clans account or search any clan #Tag to explore.</p></div><div class="flex flex-wrap gap-2 shrink-0"><button type="button" onclick="openClanSearchInDrawer()" class="px-3.5 py-2 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">Search Clan</button><button type="button" onclick="openSideDrawer(); toggleDrawerSignupForm(true);" class="px-4 py-2 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">Link Account</button></div></div>${meStrip.replace('Link your Clash of Clans account', 'No account profile linked')}</div>`;
  const homeBody = (!hasClan || !hasLinkedCoc()) ? `${noClanCard}${buildAboutClashFlareHtml()}` : `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 sm:p-6 shadow-apple space-y-4"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div class="flex items-center gap-3.5 min-w-0">${ownClan.badge ? `<span role="img" aria-label="Clan badge" style="background-image: url('${escapeHtml(ownClan.badge)}');" class="w-12 h-12 shrink-0 bg-contain bg-center bg-no-repeat block pointer-events-none select-none"></span>` : ''}<div class="min-w-0"><div class="flex items-center gap-2"><h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-ink dark:text-zinc-100 truncate">${escapeHtml(ownClan.name)}</h2><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300">Lvl ${ownClan.level || 1}</span></div><div class="text-xs text-muted dark:text-zinc-400 mt-0.5">${ownClan.members || 0}/50 Members  ${escapeHtml(ownClan.warLeague || '')}</div></div></div><div class="flex flex-wrap gap-2 shrink-0">${(hasLinkedCoc() && isOwn) ? `<button type="button" onclick="switchMainView('tracker')" class="px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">Giveaway Tracker →</button>` : ''}${hasLinkedCoc() ? `<button type="button" onclick="switchMainView('clanboard')" class="px-3.5 py-2.5 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">Clanboard</button>` : ''}</div></div>${meStrip}</div><div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">${isOwn ? `<button type="button" onclick="switchMainView('tracker')" class="text-left rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple active:scale-[0.98]"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">Gold Pass #1</div><div class="mt-1 text-sm sm:text-base font-extrabold text-ink dark:text-zinc-100 truncate">${escapeHtml(ovTop?.topSpot && ovTop.topSpot !== '—' ? ovTop.topSpot : 'Awaiting')}</div><div class="mt-0.5 font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">${ovTop ? `${ovTop.points.toFixed(2)} pts` : 'Live'}</div></button>` : `<button type="button" onclick="setHomeSubTab('clan')" class="text-left rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple active:scale-[0.98]"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">War League</div><div class="mt-1 text-sm sm:text-base font-extrabold text-ink dark:text-zinc-100 truncate">${escapeHtml(ownClan.warLeague || 'Unranked')}</div><div class="mt-0.5 font-mono text-[11px] font-bold text-zinc-500">${ownClan.warWins || 0} Wins</div></button>`}<button type="button" onclick="openClanboardTab('war')" class="text-left rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple active:scale-[0.98]"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">War (${owIn ? owLbl : 'Record'})</div><div class="mt-1 text-sm sm:text-base font-extrabold text-ink dark:text-zinc-100 truncate">${owIn ? `vs ${escapeHtml(ow.opp?.name || 'Opp')}` : `${ownClan.warWins || 0}W / ${ownClan.warWinStreak || 0}S`}</div><div class="mt-0.5 font-mono text-[11px] font-bold ${ow.state==='inWar'?'text-emerald-600 dark:text-emerald-400':'text-zinc-500 dark:text-zinc-400'}">${owIn ? `${ow.clan?.stars||0}★ vs ${ow.opp?.stars||0}★ ${ow.endTime?fmtIsoCd(ow.endTime):''}` : 'War Board'}</div></button><button type="button" onclick="openClanboardTab('raid')" class="text-left rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple active:scale-[0.98]"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">Raid Weekend</div><div class="mt-1 text-sm sm:text-base font-extrabold text-ink dark:text-zinc-100">${cds?.raidStarted?.live ? 'Live Now' : (cds ? fCd(cds.raidStarted.ms) : '—')}</div><div class="mt-0.5 font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">Last ${((ownClan.raid?.loot||0)/1000).toFixed(0)}k</div></button><button type="button" onclick="openClanboardTab('cg')" class="text-left rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple active:scale-[0.98]"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">Clan Games</div><div class="mt-1 text-sm sm:text-base font-extrabold text-ink dark:text-zinc-100">${cds?.cgStarted?.live ? 'Live Now' : (cds ? fCd(cds.cgStarted.ms) : '—')}</div><div class="mt-0.5 font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400">4k / 10k</div></button></div>`;
  const oppClickable = Boolean(w.opp?.tag);
  const showBoardTools = hasClan && hasLinkedCoc() && !isGuest;
  const warArrow = showBoardTools ? `<button type="button" onclick="openClanboardTab('war')" class="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-white hover:underline whitespace-nowrap shrink-0"><span>War Board</span><span>›</span></button>` : '';
  const warBlock = inWar ? `<div class="flex items-center justify-between gap-2 mb-3"><div class="flex items-center gap-2 min-w-0"><span class="text-xs font-bold text-ink dark:text-zinc-100 truncate">Clan War (${w.teamSize || 0}v${w.teamSize || 0})</span>${warArrow}</div><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">${wLabel}${w.endTime ? '  ' + fmtIsoCd(w.endTime) : ''}</span></div><div class="grid grid-cols-2 gap-2.5 text-xs"><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3"><div class="font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(d.name)}</div><div class="mt-1 font-mono text-base font-extrabold text-ink dark:text-zinc-100">${w.clan?.stars || 0} ★</div><div class="text-[11px] font-mono text-muted dark:text-zinc-400">${w.clan?.dest || 0}%  ${w.clan?.attacks || 0} hits</div></div>${oppClickable ? `<button type="button" onclick="viewClanInHome('${escapeHtml(w.opp.tag)}')" class="text-left rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 p-3 active:scale-[0.98]"><div class="flex items-center justify-between gap-1 font-bold text-ink dark:text-zinc-100"><span class="truncate">${escapeHtml(w.opp?.name || 'Opponent')}</span><span class="text-zinc-400 shrink-0">›</span></div><div class="mt-1 font-mono text-base font-extrabold text-ink dark:text-zinc-100">${w.opp?.stars || 0} ★</div><div class="text-[11px] font-mono text-muted dark:text-zinc-400">${w.opp?.dest || 0}%  View clan</div></button>` : `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3"><div class="font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(w.opp?.name || 'Opponent')}</div><div class="mt-1 font-mono text-base font-extrabold text-ink dark:text-zinc-100">${w.opp?.stars || 0} ★</div><div class="text-[11px] font-mono text-muted dark:text-zinc-400">${w.opp?.dest || 0}%</div></div>`}</div>` : `<div class="flex items-center justify-between gap-2 mb-3"><div class="flex items-center gap-2"><span class="text-xs font-bold text-ink dark:text-zinc-100">War Record</span>${warArrow}</div><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">${d.warWinStreak || 0} Streak</span></div><div class="grid grid-cols-3 gap-2 text-center"><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3"><div class="text-[10px] text-muted dark:text-zinc-400">Wins</div><div class="font-mono text-base font-extrabold text-emerald-600 dark:text-emerald-400">${d.warWins || 0}</div></div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3"><div class="text-[10px] text-muted dark:text-zinc-400">Ties</div><div class="font-mono text-base font-extrabold text-ink dark:text-zinc-100">${d.warTies || 0}</div></div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3"><div class="text-[10px] text-muted dark:text-zinc-400">Losses</div><div class="font-mono text-base font-extrabold text-rose-600 dark:text-rose-400">${d.warLosses || 0}</div></div></div>`;
  const thCounts = {}; (d.memberList || []).forEach(m => { thCounts[m.th] = (thCounts[m.th] || 0) + 1; });
  const thPills = Object.keys(thCounts).sort((a,b) => b - a).slice(0, 6).map(th => `<span class="px-2.5 py-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[11px] font-mono font-semibold text-ink dark:text-zinc-200">TH${th} ×${thCounts[th]}</span>`).join('');
  const topDon = [...(d.memberList || [])].sort((a,b) => (b.don || 0) - (a.don || 0)).slice(0, 3);
  const rMap = { leader: ['Leader','bg-amber-500/15 text-amber-800 dark:text-amber-300'], coLeader: ['Co-Lead','bg-blue-500/10 text-blue-700 dark:bg-sky-500/15 dark:text-sky-300'], admin: ['Elder','bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'], member: ['Member','bg-zinc-200/60 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'] };
  const rosterSorted = [...(d.memberList || [])].sort((a, b) => (b.trophies || 0) - (a.trophies || 0));
  const membersRows = rosterSorted.map((m, i) => {
    const ri = rMap[m.role] || rMap.member, vb = (isOwn && typeof isTagVerified === 'function' && isTagVerified(m.tag)) ? '<svg class="w-3.5 h-3.5 shrink-0 inline-block ml-1" viewBox="0 0 24 24"><path class="text-blue-600 dark:text-zinc-100" fill="currentColor" d="M19.95 8.71 Q23.4 12 19.95 15.29 Q20.06 20.06 15.29 19.95 Q12 23.4 8.71 19.95 Q3.94 20.06 4.05 15.29 Q0.6 12 4.05 8.71 Q3.94 3.94 8.71 4.05 Q12 0.6 15.29 4.05 Q20.06 3.94 19.95 8.71 Z"/><path d="M8.8 12.2l2.1 2.1 4.4-4.6" fill="none" stroke="currentColor" class="text-white dark:text-zinc-900" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '';
    return `<button type="button" data-ptag="${escapeHtml(m.tag)}" data-pname="${escapeHtml(m.name)}" onclick="openProfileFromEl(this)" class="w-full text-left px-3 py-1.5 md:rounded-xl md:bg-zinc-50/80 md:dark:bg-zinc-800/45 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 md:border md:border-line/50 md:dark:border-zinc-800 flex items-center justify-between gap-2 text-xs active:scale-[0.99] transition-transform"><div class="flex items-center gap-2.5 min-w-0"><span class="w-5 text-[11px] font-mono font-bold text-zinc-400 shrink-0">${i + 1}</span><div class="min-w-0"><div class="flex items-center min-w-0"><span class="font-bold text-ink dark:text-zinc-100 truncate">${escapeHtml(m.name)}</span>${vb}</div><div class="flex items-center gap-1.5 mt-0.5"><span class="px-1.5 py-[1px] rounded text-[9px] font-semibold whitespace-nowrap shrink-0 ${ri[1]}">${ri[0]}</span><span class="font-mono text-[10px] text-zinc-400 whitespace-nowrap">TH${m.th}  ${(m.don || 0).toLocaleString()} / ${(m.rec || 0).toLocaleString()}</span></div></div></div><span class="inline-flex items-center gap-1.5 shrink-0 tabular-nums">${m.leagueIcon ? `<img src="${escapeHtml(m.leagueIcon)}" alt="" class="w-4 h-4 object-contain shrink-0" />` : ''}<span class="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">${(m.trophies || 0).toLocaleString()}</span></span></button>`;
  }).join('');
  const ctaBtn = showOwnTools ? `<div class="flex flex-wrap gap-2 self-start sm:self-center shrink-0"><button type="button" onclick="openClanSearchInDrawer()" class="px-3.5 py-2.5 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">Search Clan</button><button type="button" onclick="switchMainView('tracker')" class="px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">Giveaway Tracker →</button></div>` : `<div class="flex flex-wrap gap-2 self-start sm:self-center shrink-0"><button type="button" onclick="openClanSearchInDrawer()" class="px-3.5 py-2 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">Search</button>${!(isAuthGateActive() || isCocVerificationPending()) ? `<button type="button" onclick="viewClanInHome('#88Q2PUGL')" class="px-4 py-2 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">← mEtEorsClashed5</button>` : `<button type="button" onclick="guestBackToLogin()" class="px-4 py-2 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">← Sign In</button>`}</div>`;
  const evBox = (t, v, c, tab) => (showBoardTools && (tab !== 'cg' || isOwn)) ? `<button type="button" onclick="openClanboardTab('${tab}')" class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 p-2.5 active:scale-95"><div class="text-[10px] text-muted dark:text-zinc-400 inline-flex items-center justify-center gap-0.5 whitespace-nowrap"><span>${t}</span><span>›</span></div><div class="font-mono font-bold mt-0.5 ${c}">${v}</div></button>` : `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-2.5"><div class="text-[10px] text-muted dark:text-zinc-400 whitespace-nowrap">${t}</div><div class="font-mono font-bold mt-0.5 ${c}">${v}</div></div>`;
  const clanBody = !hasClan ? `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-8 shadow-apple text-center space-y-3"><div class="text-base font-extrabold text-ink dark:text-zinc-100">No Clan Profile Linked</div><p class="text-xs text-muted dark:text-zinc-400 max-w-sm mx-auto">Link a Clash of Clans account or search any clan #Tag to view its war record and members.</p><div class="flex justify-center gap-2"><button type="button" onclick="openClanSearchInDrawer()" class="px-3.5 py-2 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100">Search Clan</button><button type="button" onclick="openSideDrawer(); toggleDrawerSignupForm(true);" class="px-4 py-2 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold">Link Account</button></div></div>` : `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 sm:p-6 shadow-apple space-y-4"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div class="flex items-center gap-3.5 min-w-0">${d.badge ? `<span role="img" aria-label="Clan badge" style="background-image: url('${escapeHtml(d.badge)}');" class="w-12 h-12 sm:w-14 sm:h-14 shrink-0 bg-contain bg-center bg-no-repeat block pointer-events-none select-none"></span>` : ''}<div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><h2 class="text-lg sm:text-xl font-extrabold tracking-tight text-ink dark:text-zinc-100">${escapeHtml(d.name)}</h2><span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300">Lvl ${d.level || 1}</span></div><div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted dark:text-zinc-400"><button type="button" onclick="copyText('${escapeHtml(d.tag)}')" class="font-mono hover:text-ink dark:hover:text-white">${escapeHtml(d.tag)}</button><span>${d.members || 0}/50 Members</span><span>${escapeHtml(d.warLeague || '')}</span></div></div></div>${ctaBtn}</div>${d.description ? `<p class="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">${escapeHtml(d.description)}</p>` : ''}</div><div class="grid grid-cols-1 xl:grid-cols-2 gap-3.5"><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple">${warBlock}</div><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple space-y-3"><div class="flex items-center justify-between gap-2"><span class="text-xs font-bold text-ink dark:text-zinc-100">Capital &amp; Events</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0">CH ${d.capitalHall || 0}  ${escapeHtml(d.capitalLeague || '')}</span></div><div class="grid grid-cols-3 gap-2 text-center text-xs">${evBox('Raid Wknd', cds ? fCd(cds.raidStarted.ms) : '—', cds?.raidStarted?.live ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-100', 'raid')}${evBox('Clan Games', cds ? fCd(cds.cgStarted.ms) : '—', cds?.cgStarted?.live ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-100', 'cg')}${evBox('Last Raid', `${((d.raid?.loot || 0) / 1000).toFixed(0)}k`, 'text-amber-700 dark:text-amber-400', 'raid')}</div></div></div><div class="grid grid-cols-1 xl:grid-cols-2 gap-3.5"><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple space-y-3"><div class="text-xs font-bold text-ink dark:text-zinc-100">Town Hall Roster (${d.members || 0}/50)</div><div class="flex flex-wrap gap-1.5">${thPills || '<span class="text-xs text-muted">No roster data</span>'}</div></div><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple space-y-2.5"><div class="text-xs font-bold text-ink dark:text-zinc-100">Top Season Donators</div><div class="space-y-1.5">${topDon.map((m, i) => `<button type="button" data-ptag="${escapeHtml(m.tag)}" data-pname="${escapeHtml(m.name)}" onclick="openProfileFromEl(this)" class="w-full text-left flex items-center justify-between text-xs rounded-xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3 py-2 active:scale-[0.99] transition-transform"><span class="font-semibold text-ink dark:text-zinc-100 truncate">${i + 1}. ${escapeHtml(m.name)} <span class="text-[10px] text-zinc-400">TH${m.th}</span></span><span class="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">${(m.don || 0).toLocaleString()}</span></button>`).join('')}</div></div></div><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden"><div class="px-5 py-3.5 border-b border-line dark:border-zinc-800 flex items-center justify-between text-xs"><span class="font-bold text-ink dark:text-zinc-100">Clan Members (${rosterSorted.length})</span><span class="text-[11px] text-muted dark:text-zinc-400">Donated / Received  Trophies</span></div><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 divide-zinc-100 dark:divide-zinc-800/80 md:gap-2 md:p-3">${membersRows || '<div class="p-6 text-center text-xs text-muted col-span-full">No members</div>'}</div></div>`;
  const fmtAt = ts => ts ? new Date(ts).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
  const evCards = [['Clan War', owIn ? `${owLbl}  ${fmtIsoCd(ow.endTime)}` : 'No active war', ow.endTime ? fmtAt(Date.parse(ow.endTime)) : '24/7 wars', ow.state === 'inWar'], ['Ranked Battles', cds?.rankedStarted?.live ? `Live  ${fCd(cds.rankedStarted.ms)}` : (cds ? `In ${fCd(cds.rankedStarted.ms)}` : '—'), cds ? fmtAt(cds.rankedStarted.at) : 'Tue 1 AM PHT', Boolean(cds?.rankedStarted?.live)], ['Raid Weekend', cds?.raidStarted?.live ? `Live  ${fCd(cds.raidStarted.ms)}` : (cds ? `In ${fCd(cds.raidStarted.ms)}` : '—'), cds ? fmtAt(cds.raidStarted.at) : 'Fridays 3 PM PHT', Boolean(cds?.raidStarted?.live)], ['Clan Games', cds?.cgStarted?.live ? `Live  ${fCd(cds.cgStarted.ms)}` : (cds ? `In ${fCd(cds.cgStarted.ms)}` : '—'), cds ? fmtAt(cds.cgStarted.at) : '22nd monthly', Boolean(cds?.cgStarted?.live)], ['Season Reset', cds?.finalDay?.live ? `Final Day  ${fCd(cds.finalDay.ms)}` : (cds ? `In ${fCd(cds.finalDay.ms)}` : '—'), cds ? fmtAt(cds.finalDay.at) : 'Month-end', Boolean(cds?.finalDay?.live)]];
  const eventsBody = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">${evCards.map(([t, v, sub, live]) => `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple"><div class="flex items-center justify-between text-xs"><span class="font-bold text-ink dark:text-zinc-100">${t}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${live ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'}">${live ? 'Live' : 'Upcoming'}</span></div><div class="mt-2 font-mono text-lg font-extrabold text-ink dark:text-zinc-100">${v}</div><div class="mt-1 text-[11px] text-muted dark:text-zinc-400">${sub}</div></div>`).join('')}</div><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple space-y-3"><div class="flex items-center justify-between"><span class="text-xs font-bold text-ink dark:text-zinc-100">Gold Pass Scoring Guide</span><button type="button" onclick="openRulesModal()" class="text-xs font-semibold text-blue-600 dark:text-white hover:underline">Full Rules ›</button></div><div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs"><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5"><div class="font-bold text-ink dark:text-zinc-100">Regular Wars</div><div class="font-mono text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">2 or 1 pt / ★</div><p class="text-[11px] text-muted dark:text-zinc-400 mt-1">Mirror/above = 2 pts/★. CWL excluded.</p></div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5"><div class="font-bold text-ink dark:text-zinc-100">Clan Games</div><div class="font-mono text-[11px] text-ink dark:text-zinc-200 mt-0.5">Score ÷ 100</div><p class="text-[11px] text-muted dark:text-zinc-400 mt-1">4,000 pts = 40.00 leaderboard pts.</p></div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5"><div class="font-bold text-ink dark:text-zinc-100">Capital Raids</div><div class="font-mono text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">Gold ÷ 1,250</div><p class="text-[11px] text-muted dark:text-zinc-400 mt-1">25,000 looted = 20.00 pts.</p></div></div></div>`;
  let profileBody = '';
  const ownMe = curAcc || (typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null), ownTag = ownMe?.tag ? String(ownMe.tag).toUpperCase() : '';
  const viewTag = window.viewedProfileTag ? String(window.viewedProfileTag).toUpperCase() : '', isOtherProf = Boolean(viewTag && viewTag !== ownTag);
  const targetProfTag = isOtherProf ? viewTag : ownTag, targetProfPd = targetProfTag ? (window.cocPlayerDetailsCache?.[targetProfTag]?.data || null) : null;
  const profTabLabel = isOtherProf ? ('Profile / ' + escapeHtml(targetProfPd?.name || window.viewedProfileName || targetProfTag)) : 'Profile';

  if (homeSubTab === 'profile') { try {
    const pList = typeof getVerifiedAccountsList === 'function' ? getVerifiedAccountsList() : [];
    if (!targetProfTag) {
      profileBody = `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-8 shadow-apple text-center space-y-3"><div class="text-base font-extrabold text-ink dark:text-zinc-100">No Account Profile Linked</div><p class="text-xs text-muted dark:text-zinc-400 max-w-sm mx-auto">Verify your account or tap any player in the Clan roster to view their profile.</p><button type="button" onclick="openSideDrawer(); toggleDrawerSignupForm(true);" class="px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">Link CoC Account</button></div>`;
    } else {
      const pTag = targetProfTag, pmOwn = (ownClan.memberList || []).find(x => String(x?.tag || '').toUpperCase() === pTag), pmView = (d.memberList || []).find(x => String(x?.tag || '').toUpperCase() === pTag), pm = pmOwn || pmView, pd = targetProfPd;
      if (!pd && typeof fetchCocPlayerDetails === 'function') fetchCocPlayerDetails(pTag).then(res => { if (res && currentMainView === 'home' && homeSubTab === 'profile' && ((window.viewedProfileTag ? String(window.viewedProfileTag).toUpperCase() : ownTag) === pTag)) renderClanHomeHub(d, false); });
      const pRow = currentRows.length ? currentRows.find(r => String(r?.tag || '').toUpperCase() === pTag) : null;
      const pRank = pRow && !pRow.isAlt ? [...currentRows].filter(r => !r.isAlt).sort((a,b)=>b.totalPts-a.totalPts||b.warPts-a.warPts||a.name.localeCompare(b.name)).findIndex(r=>String(r?.tag || '').toUpperCase()===pTag)+1 : 0;
      const pProg = pd && typeof calcPlayerProgress === 'function' ? calcPlayerProgress(pd) : null;
      const pXp = pd?.expLevel || pm?.xp || (!isOtherProf ? ownMe?.xp : 0) || 0, pTh = pd?.townHallLevel || pm?.th || (!isOtherProf ? ownMe?.th : 0) || 0;
      const pName = pd?.name || pm?.name || (isOtherProf ? window.viewedProfileName : ownMe?.name) || pTag;
      const pLeague = pd?.leagueTier?.name || pd?.league?.name || pm?.leagueName || '', pLeagueIcon = pd?.leagueTier?.iconUrls?.large || pd?.leagueTier?.iconUrls?.small || pd?.league?.iconUrls?.small || pm?.leagueIcon || '';
      const pTroph = pd?.trophies ?? pm?.trophies ?? 0, pDon = pd?.donations ?? pm?.don ?? 0, pRec = pd?.donationsReceived ?? pm?.rec ?? 0, pRole = pm?.role ? (rMap[pm.role] || null) : null;
      const pWb = (ownClan.warBoard?.members || []).find(x => String(x?.tag || '').toUpperCase() === pTag), pRb = (ownClan.raidSeasons?.[0]?.members || []).find(x => String(x?.tag || '').toUpperCase() === pTag);
      const pV = !isOtherProf && typeof getVillageStore === 'function' ? getVillageStore()[pTag] : null, pVSum = pV && typeof getVillageSummaryStatus === 'function' ? getVillageSummaryStatus(pV, Date.now()) : null;
      const pUrl = typeof getClashPlayerProfileUrl === 'function' ? getClashPlayerProfileUrl(pTag) : '', pIsVer = isOtherProf ? (typeof isTagVerified === 'function' && isTagVerified(pTag)) : (curAcc?.verified !== false && typeof isTagVerified === 'function' && isTagVerified(pTag));
      const pUnverPill = (!isOtherProf && curAcc?.verified === false) ? `<button type="button" onclick="openSideDrawer(); setDrawerPage('account'); setTimeout(()=>{document.getElementById('addAcctForm')?.classList.remove('hidden');const inp=document.getElementById('addCocInput');if(inp)inp.value='${escapeHtml(pTag)}';document.getElementById('addCocApiToken')?.focus();},120);" class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">Unverified • Verify ›</button>` : '';
      const pChips = !isOtherProf && pList.length > 1 ? `<div id="homeProfChips" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">${pList.map(a => { const aT = String(a.tag || '').toUpperCase(), act = aT === pTag; return `<button type="button" onclick="switchHomeProfileAccount('${escapeHtml(aT)}')" class="px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${act ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'} active:scale-95">${escapeHtml(a.name || aT)}</button>`; }).join('')}</div>` : '';
      const pSub = window._profSubTab === 'progress' ? 'progress' : 'overview';
      const subBar = `<div class="flex items-center gap-4 px-1 border-b border-line/70 dark:border-zinc-800">${[['overview','Overview'],['progress','Progress']].map(([k,l])=>`<button type="button" onclick="window._profSubTab='${k}'; window.scrollTo(0, 0); renderClanHomeHub(window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] }, false);" class="pb-2 text-xs font-semibold border-b-2 transition-colors ${pSub===k?'border-ink dark:border-zinc-100 text-ink dark:text-zinc-100':'border-transparent text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300'}">${l}</button>`).join('')}</div>`;
      const pTimersHtml = pVSum ? `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple space-y-3"><div class="flex items-center justify-between text-xs"><span class="font-bold text-ink dark:text-zinc-100">Village Timers</span><button type="button" onclick="openSideDrawer(); setDrawerPage('account');" class="font-semibold text-blue-600 dark:text-white hover:underline">Manage ›</button></div><div class="grid grid-cols-3 gap-2 text-center text-xs"><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-2.5"><div class="text-[10px] text-muted dark:text-zinc-400">Builders</div><div class="font-mono font-bold mt-0.5 ${pVSum.bFree > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-100'}">${pVSum.bTxt}</div></div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-2.5"><div class="text-[10px] text-muted dark:text-zinc-400">Lab</div><div class="font-mono font-bold mt-0.5 ${pVSum.lTxt === 'Free' ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-100'}">${pVSum.lTxt || '—'}</div></div><div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 p-2.5"><div class="text-[10px] text-muted dark:text-zinc-400">Pet House</div><div class="font-mono font-bold mt-0.5 ${pVSum.pTxt === 'Free' ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-100'}">${pVSum.pTxt || '—'}</div></div></div>${pVSum.active.length ? `<div class="space-y-1.5">${pVSum.active.slice(0, 8).map(t => `<div class="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"><span class="inline-flex items-center gap-2 min-w-0 font-medium text-ink dark:text-zinc-200">${(() => { const ic = typeof window.getTimerIcon === 'function' ? window.getTimerIcon(t) : ''; return ic ? `<img src="${escapeHtml(ic)}" alt="" onerror="this.style.display='none'" class="w-5 h-5 rounded object-contain shrink-0" />` : ''; })()}<span class="truncate">${escapeHtml(typeof fmtTimerLabel === 'function' ? fmtTimerLabel(t.label) : t.label)}</span></span><span class="font-mono font-bold text-blue-600 dark:text-white shrink-0">${typeof fmtRem === 'function' ? fmtRem(t.endMs - Date.now()) : ''}</span></div>`).join('')}</div>` : '<div class="text-xs font-semibold text-emerald-600 dark:text-emerald-400">All upgrades finished!</div>'}</div>` : '';
      const pHeroCard = !pd ? `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple flex items-center justify-between text-xs text-muted dark:text-zinc-400"><span>Loading Clash of Clans profile stats...</span><button type="button" onclick="fetchCocPlayerDetails('${escapeHtml(pTag)}', true).then(()=>renderClanHomeHub(window.clanInfoCache||{name:'mEtEorsClashed5',tag:'#88Q2PUGL',memberList:[]},false))" class="font-semibold text-blue-600 dark:text-white hover:underline">Retry</button></div>` : (pProg ? `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-3.5 shadow-apple space-y-2"><div class="flex items-center justify-between gap-2 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Hero Rush</span><div class="flex items-center gap-2 shrink-0"><span class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${pProg.rushPct > 15 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : (pProg.rushPct > 0 ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500')}">${pProg.rushPct}% Rush</span><span class="font-mono text-[10.5px] text-zinc-400">${pProg.heroRem} left</span></div></div><div class="hero-rush-grid">${pProg.heroChips.map(h => { const pct = h.cap > 0 ? Math.min(100, Math.round((h.lvl / h.cap) * 100)) : 0, maxd = h.lvl >= h.cap; return `<div title="${escapeHtml(h.name || h.abbr)}" class="px-0.5 py-0.5 flex flex-col items-center gap-1 min-w-0">${h.icon ? `<img src="${escapeHtml(h.icon)}" alt="${escapeHtml(h.abbr)}" onerror="this.classList.add('hidden');this.nextElementSibling.classList.remove('hidden')" class="w-7 h-7 object-contain shrink-0" /><span class="hidden text-[10px] font-bold text-zinc-400">${h.abbr}</span>` : `<span class="text-[10px] font-bold text-zinc-400">${h.abbr}</span>`}<div class="font-mono text-[9.5px] font-extrabold leading-none tabular-nums ${maxd ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink dark:text-zinc-100'}">${h.lvl}<span class="text-zinc-400 font-medium">/${h.cap}</span></div><div class="h-[3px] w-4/5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden"><div class="h-full rounded-full ${maxd ? 'bg-emerald-500' : 'bg-amber-500'}" style="width:${pct}%"></div></div></div>`; }).join('')}</div><div class="flex items-center justify-between text-[10.5px] font-mono text-zinc-500 dark:text-zinc-400 pt-2 border-t border-line/60 dark:border-zinc-800"><span>Lab ${pProg.labMaxed}/${pProg.labTotal} • ${pProg.labRem} left</span><span>Equip • ${pProg.eqRem} left</span></div></div>` : '');
      const pLabelsHtml = pd?.labels?.length ? `<div class="flex flex-wrap gap-1.5">${pd.labels.map(lb => `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-ink dark:text-zinc-200">${lb.iconUrls?.small ? `<img src="${escapeHtml(lb.iconUrls.small)}" alt="" class="w-4 h-4 object-contain" />` : ''}<span>${escapeHtml(lb.name)}</span></span>`).join('')}</div>` : '';
      const ACH_KEYS = [['Friend in Need','Troops donated'],['Sharing is caring','Spells donated'],['Siege Sharer','Sieges donated'],['War Hero','War stars'],['War League Legend','CWL stars'],['Conqueror','Attack wins'],['Unbreakable','Defense wins'],['Games Champion','Clan games'],['Gold Grab','Gold looted'],['Elixir Escapade','Elixir looted'],['Heroic Heist','Dark elixir'],['Well Seasoned','Season points']];
      const achMap = new Map((pd?.achievements || []).map(a => [a.name, a]));
      const fmtAch = n => n >= 1e9 ? (n/1e9).toFixed(1)+'B' : (n >= 1e6 ? (n/1e6).toFixed(1)+'M' : Number(n||0).toLocaleString());
      const achCard = pd?.achievements?.length ? `<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-5 shadow-apple space-y-3"><div class="flex items-center justify-between text-xs"><span class="font-bold text-ink dark:text-zinc-100">Lifetime</span><span class="text-[11px] text-muted dark:text-zinc-400">From achievements</span></div><div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${ACH_KEYS.map(([k, lbl]) => { const a = achMap.get(k); if (!a) return ''; const st = '★'.repeat(a.stars||0) + '☆'.repeat(Math.max(0, 3-(a.stars||0))); return `<div class="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2"><div class="text-[10px] text-muted dark:text-zinc-400 truncate">${lbl}</div><div class="font-mono text-xs font-extrabold text-ink dark:text-zinc-100 mt-0.5">${fmtAch(a.value)}</div><div class="text-[9.5px] text-amber-500 mt-0.5">${st}</div></div>`; }).join('')}</div></div>` : '';
      const pClanBadge = pmOwn ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">In Clan</span>' : (pd?.clan?.tag ? `<button type="button" onclick="viewClanInHome('${escapeHtml(pd.clan.tag)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 active:scale-95 transition-transform">${pd.clan.badgeUrls?.small ? `<img src="${escapeHtml(pd.clan.badgeUrls.small)}" alt="" class="w-3 h-3 object-contain shrink-0" />` : ''}<span>${escapeHtml(pd.clan.name || pd.clan.tag)}</span><span class="text-zinc-400">›</span></button>` : '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-500">No Clan</span>');
      const pThIcon = pTh > 0 ? `<img src="https://assets.clashk.ing/buildings/home-village/town_hall/level_${pTh}.webp" alt="TH${pTh}" class="w-12 h-12 object-contain shrink-0" />` : `<div class="w-12 h-12 rounded-2xl bg-blue-600 dark:bg-zinc-100 text-white dark:text-zinc-900 flex flex-col items-center justify-center shrink-0"><span class="text-[9px] font-bold uppercase opacity-75 leading-none">XP</span><span class="text-sm font-extrabold leading-tight">${pXp || '—'}</span></div>`;
      const pExtLink = pUrl ? `<a href="${pUrl}" target="_blank" rel="noopener noreferrer" title="Open in Clash of Clans" aria-label="Open in Clash of Clans" class="inline-flex items-center justify-center w-6 h-6 rounded-lg text-zinc-400 hover:text-amber-600 dark:hover:text-amber-300 active:scale-90 shrink-0 transition-colors"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg></a>` : '';
      const profHdr = `<div class="relative overflow-hidden rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 sm:p-5 shadow-apple">${pLeagueIcon ? `<img src="${escapeHtml(pLeagueIcon)}" alt="" aria-hidden="true" class="pointer-events-none select-none object-contain absolute" style="width:9.5rem;height:9.5rem;right:-1.25rem;top:-2.25rem;opacity:0.12;" />` : ''}<div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div class="flex items-center gap-3.5 min-w-0">${pThIcon}<div class="min-w-0"><div class="flex items-center gap-1 min-w-0"><h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-ink dark:text-zinc-100 truncate">${escapeHtml(pName)}</h2>${pIsVer ? '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24"><path class="text-blue-600 dark:text-zinc-100" fill="currentColor" d="M19.95 8.71 Q23.4 12 19.95 15.29 Q20.06 20.06 15.29 19.95 Q12 23.4 8.71 19.95 Q3.94 20.06 4.05 15.29 Q0.6 12 4.05 8.71 Q3.94 3.94 8.71 4.05 Q12 0.6 15.29 4.05 Q20.06 3.94 19.95 8.71 Z"/><path d="M8.8 12.2l2.1 2.1 4.4-4.6" fill="none" stroke="currentColor" class="text-white dark:text-zinc-900" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}${pExtLink}</div><div class="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-muted dark:text-zinc-400"><button type="button" onclick="copyText('${escapeHtml(pTag)}')" class="font-mono hover:text-ink dark:hover:text-white">${escapeHtml(pTag)}</button>${pXp > 0 ? `<span class="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-ink dark:text-zinc-100" title="XP Level ${pXp}"><img src="https://assets.clashk.ing/bot/icons/xp.png" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='https://assets.clashk.ing/icons/Icon_HV_XP.png';}" alt="XP" class="w-4 h-4 object-contain shrink-0" />${pXp}</span>` : ''}${pClanBadge}${pRole ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${pRole[1]}">${pRole[0]}</span>` : ''}${pUnverPill}</div></div></div><div class="flex items-center justify-between sm:justify-end gap-2 shrink-0">${pLeagueIcon ? `<div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/70 text-xs font-bold text-ink dark:text-zinc-100"><img src="${escapeHtml(pLeagueIcon)}" alt="" class="w-5 h-5 object-contain" /><span>${escapeHtml(pLeague || 'League')}</span></div>` : ''}${isOtherProf ? (ownTag ? `<button type="button" onclick="clearViewedProfile()" class="px-3.5 py-2 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">← My Profile</button>` : `<button type="button" onclick="guestBackToLogin()" class="px-3.5 py-2 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold active:scale-95">← Sign In</button>`) : `<button type="button" onclick="openSideDrawer(); openRecentNotifsPane('account', '${escapeHtml(pTag)}');" class="px-3.5 py-1.5 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-ink dark:text-zinc-100 active:scale-95">Inbox</button>`}</div></div></div>`;
      const ovBody = `<div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 tabular-nums"><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">TH • War Stars</div><div class="mt-1 font-mono text-base font-extrabold text-ink dark:text-zinc-100">${pTh ? `TH${pTh}` : '—'} <span class="text-amber-600 dark:text-amber-400">${pd?.warStars !== undefined ? `• ${pd.warStars}★` : ''}</span></div><div class="mt-0.5 text-[11px] font-mono text-muted dark:text-zinc-400">BH${pd?.builderHallLevel ?? '—'} • ${(pd?.builderBaseTrophies ?? 0).toLocaleString()}</div></div><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">Trophies</div><div class="mt-1 font-mono text-base font-extrabold text-ink dark:text-zinc-100">${pTroph.toLocaleString()}</div><div class="mt-0.5 text-[11px] font-mono text-muted dark:text-zinc-400">${pd?.bestTrophies ? `Best ${pd.bestTrophies.toLocaleString()}` : escapeHtml(pLeague || 'Ranked')}</div></div><button type="button" onclick="openGiveawayFromAccount('${escapeHtml(pTag)}')" class="text-left rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple active:scale-[0.98]"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">Giveaway Rank ›</div><div class="mt-1 font-mono text-base font-extrabold text-amber-600 dark:text-amber-400">${pRow ? (pRow.isAlt ? 'Alt' : `#${pRank}`) : '—'}</div><div class="mt-0.5 text-[11px] font-mono text-muted dark:text-zinc-400">${pRow ? `${pRow.totalPts.toFixed(2)} pts` : (pmOwn ? 'Not tracked' : 'External')}</div></button><div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 p-4 shadow-apple"><div class="text-[11px] font-semibold text-muted dark:text-zinc-400">Clan Activity</div><div class="mt-1 font-mono text-sm sm:text-base font-extrabold text-ink dark:text-zinc-100 whitespace-nowrap">${pWb ? `${(pWb.attacks||[]).length}/${meLim} War` : (pd ? `${pd.attackWins ?? 0} Atk` : '—')} • ${pRb ? `${pRb.attacks ?? 0}/${pRb.limit ?? 6} Raid` : (pd ? `${pd.defenseWins ?? 0} Def` : '—')}</div><div class="mt-0.5 text-[11px] font-mono text-muted dark:text-zinc-400">${pDon.toLocaleString()} / ${pRec.toLocaleString()} Don • ${(pd?.clanCapitalContributions ?? 0).toLocaleString()} CG</div></div></div>${pLabelsHtml}${pHeroCard}${achCard}`;
      const progBody = (!isOtherProf && pV?.items?.length && typeof window.getVillageDetailsHtml === 'function')
        ? `<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 lg:items-start"><div class="order-2 lg:order-1 lg:col-span-8 space-y-4"><div class="space-y-3"><div class="flex items-center justify-between px-1 text-xs"><span class="font-bold text-ink dark:text-zinc-100">Village Progression (${pV.items.length})</span><div class="flex items-center gap-2"><span class="font-mono text-[10px] text-zinc-400">TH${pV.th || '—'} • BH${pV.bh || '—'}</span><button type="button" onclick="if(typeof refreshProgressIcons==='function')refreshProgressIcons()" title="Reload icons & TH data" aria-label="Reload icons" class="w-6 h-6 rounded-full bg-white dark:bg-zinc-900 border border-line/80 dark:border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-ink dark:hover:text-white active:scale-90"><svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg></button></div></div>${window.getVillageDetailsHtml(pV, 'setHomeProfileVdCat', true, pd)}</div></div><div class="order-1 lg:order-2 lg:col-span-4 lg:sticky lg:top-20 space-y-4">${pTimersHtml}</div></div>`
        : buildApiProgressHtml(pd, pHeroCard, isOtherProf);
      profileBody = `${pChips}${profHdr}${subBar}${pSub === 'progress' ? progBody : ovBody}`;
    }
  } catch (err) { profileBody = `<div class="rounded-3xl bg-rose-500/10 p-5 text-xs font-mono text-rose-500">Profile error: ${escapeHtml(err?.message || String(err))}</div>`; }
  }
  const tabCls = t => `px-0.5 py-0.5 text-xs transition-colors duration-150 ${homeSubTab === t ? 'font-bold text-ink dark:text-zinc-100' : 'font-medium text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300'}`;
  const splitIdx = homeSubTab === 'clan' ? clanBody.indexOf('<div class="rounded-3xl bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 shadow-apple overflow-hidden"><div class="px-5 py-3.5 border-b border-line dark:border-zinc-800 flex items-center justify-between text-xs"><span class="font-bold text-ink dark:text-zinc-100">Clan Members') : -1;
  const clanTop = splitIdx > 0 ? clanBody.slice(0, splitIdx) : clanBody;
  const clanMem = splitIdx > 0 ? clanBody.slice(splitIdx) : '';
  const rawBody = homeSubTab === 'profile' ? profileBody : (homeSubTab === 'clan' ? clanTop : (homeSubTab === 'events' ? eventsBody : homeBody));
  const showClansSide = (homeSubTab === 'home' || homeSubTab === 'clan') && !isAuthGateActive();
  const bodyHtml = showClansSide
    ? `<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start"><div class="lg:col-span-7 space-y-4 sm:space-y-5">${rawBody}</div>${buildClansSidePanelHtml(d)}</div>${clanMem}`
    : (rawBody + (homeSubTab === 'clan' ? clanMem : ''));
  const _pChipScr = document.getElementById('homeProfChips')?.scrollLeft || 0;
  const topTabsHtml = isGuest ? `<button type="button" onclick="guestBackToLogin()" class="px-0.5 py-0.5 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline">Sign In</button>${(d?.name && (d.tag !== '#88Q2PUGL' || window.viewedClanCache?.['#88Q2PUGL'] || window._guestAllowOwnClan)) ? `<span class="text-xs text-zinc-300 dark:text-zinc-700">/</span><button type="button" onclick="setHomeSubTab('clan')" class="${tabCls('clan')}">${escapeHtml(d.name)}</button>` : ''}${window.viewedProfileTag ? `<span class="text-xs text-zinc-300 dark:text-zinc-700">/</span><button type="button" onclick="setHomeSubTab('profile')" class="${tabCls('profile')}">${escapeHtml(targetProfPd?.name || window.viewedProfileName || targetProfTag)}</button>` : ''}` : `<button type="button" onclick="setHomeSubTab('home')" class="${tabCls('home')}">Home</button><button type="button" onclick="setHomeSubTab('profile')" class="${tabCls('profile')}">${profTabLabel}</button><button type="button" onclick="setHomeSubTab('clan')" class="${tabCls('clan')}">${hasClan ? (isOwn ? 'Clan' : escapeHtml(d.name)) : 'Clan'}</button><button type="button" onclick="setHomeSubTab('events')" class="${tabCls('events')}">Events</button>`;
  if (isGuest) { const hb = document.getElementById('headerBrandText'); if (hb) hb.textContent = 'ClashFlare'; }
  hub.innerHTML = `<div class="flex items-center ${isGuest ? 'gap-2' : 'gap-4'} px-1">${topTabsHtml}</div><div id="homeTabBody" class="space-y-4 sm:space-y-5">${bodyHtml}</div>`;
  const _hpc = document.getElementById('homeProfChips'); if (_hpc && _pChipScr > 0) _hpc.scrollLeft = _pChipScr;
  if (animateBody) { const el = document.getElementById('homeTabBody'); if (el?.animate) try { el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 200, easing: 'cubic-bezier(0.22,1,0.36,1)' }); } catch (e) {} }
}
window.verifiedTagsSet = new Set();
function isTagVerified(tag) {
  const t = String(tag || '').trim().toUpperCase();
  if (!t || t === '#—') return false;
  if (window.verifiedTagsSet.has(t)) return true;
  const v = typeof getVerifiedCocAccount === 'function' ? getVerifiedCocAccount() : null;
  return Boolean(v?.tag && v.tag.toUpperCase() === t);
}
async function loadVerifiedAccounts() {
  const base = typeof FIREBASE_RTDB_URL === 'string' ? FIREBASE_RTDB_URL.trim().replace(/\/+$/, '') : '';
  if (!base) return;
  try {
    const r = await fetch(`${base}/verifiedAccounts.json`, { cache: 'no-store' });
    if (!r.ok) return;
    const d = await r.json();
    const s = new Set();
    if (d && typeof d === 'object') Object.values(d).forEach(v => { if (v?.tag) s.add(String(v.tag).toUpperCase()); });
    window.verifiedTagsSet = s;
    const curPin = typeof getPinnedPlayer === 'function' ? getPinnedPlayer() : null;
    if (curPin?.tag && !(typeof isCocAccountLocked === 'function' && isCocAccountLocked()) && s.has(curPin.tag.toUpperCase())) {
      localStorage.removeItem(PIN_STORAGE_KEY);
      if (typeof updatePinnedPlayerCard === 'function') updatePinnedPlayerCard();
      if (typeof syncDrawerControls === 'function') syncDrawerControls();
    }
    if (currentTab !== 'Overview' && currentRows.length > 0) renderLeaderboard({ animateRows: false, animateChart: false });
    if (typeof currentMainView !== 'undefined' && currentMainView === 'clanboard' && typeof renderClanboard === 'function') renderClanboard();
    if (typeof currentMainView !== 'undefined' && currentMainView === 'home') { const hd = window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' ? window.viewedClanCache?.[window.viewedClanTag] : (hasLinkedCoc() ? window.clanInfoCache : null); if (hd) renderClanHomeHub(hd, false); }
  } catch (e) {}
}
function syncFooterOnScroll() {}
function revealSiteFooter() {
  const f = document.getElementById('siteFooter');
  if (!f || f.dataset.shown === '1') return;
  f.dataset.shown = '1';
  f.classList.remove('hidden', 'opacity-0', 'translate-y-3', 'pointer-events-none');
}
function setHomeLoadingState(loading, failed = false) {
  const lw = document.getElementById('homeLoaderWrap'), sp = document.getElementById('homeSpinnerSvg'), arc = document.getElementById('homeSpinnerArc');
  const fa = document.getElementById('homeFailActions'), t = document.getElementById('homeLoadTitle');
  if (lw) lw.classList.toggle('hidden', !loading);
  if (sp) sp.classList.toggle('loader-ring', loading);
  if (arc) arc.classList.toggle('loader-arc', loading);
  if (fa) fa.classList.toggle('hidden', !failed);
  if (failed) revealSiteFooter();
  if (t) t.textContent = failed ? 'Could not load Clan Hub' : 'Loading';
}
function retryClanHomeInfo() { setHomeLoadingState(true, false); loadClanHomeInfo(); }
async function loadClanHomeInfo(force = false) {
  const base = typeof FIREBASE_RTDB_URL === 'string' ? FIREBASE_RTDB_URL.trim().replace(/\/+$/, '') : '';
  const urls = [typeof COC_VERIFY_URL === 'string' ? (force ? `${COC_VERIFY_URL}?fresh=1` : COC_VERIFY_URL) : '', base ? `${base}/clanInfo.json` : ''].filter(Boolean);
  for (const url of urls) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) continue;
      const d = await r.json();
      if (d && d.name) {
        window.clanInfoCache = d;
        const allowShow = (hasLinkedCoc() && getActiveClanTag() === '#88Q2PUGL') || window._guestAllowOwnClan;
        if (allowShow && currentMainView === 'home') renderClanHomeHub(d);
        if (typeof syncDrawerControls === 'function') syncDrawerControls();
        if (hasLinkedCoc() && currentMainView === 'clanboard' && typeof renderClanboard === 'function') renderClanboard();
        return;
      }
    } catch (e) {}
  }
  setHomeLoadingState(false, true);
}
async function switchMainView(view, opts = {}) {
  if ((isAuthGateActive() || !hasLinkedCoc()) && view !== 'home' && view !== 'calc' && !(view === 'tracker' && (opts.allowDirect || isDirectTrackerRoute()))) { syncAuthGateUI(); return; }
  currentMainView = view === 'home' ? 'home' : (view === 'clanboard' ? 'clanboard' : (view === 'calc' ? 'calc' : 'tracker'));
  if (!opts.skipHistory) window.scrollTo(0, 0);
  const _hs = document.getElementById('headerSubtitle'); if (_hs) _hs.textContent = currentMainView === 'tracker' ? 'Monthly Gold Pass Tracker' : 'Clash of Clans Companion';
  document.getElementById('headerTagMobile')?.classList.toggle('hidden', currentMainView !== 'tracker');
  const isHome = currentMainView === 'home', isBoard = currentMainView === 'clanboard', isCalc = currentMainView === 'calc';
  const homeEl = document.getElementById('homeSection'), boardEl = document.getElementById('clanboardSection'), calcEl = document.getElementById('calcSection');
  const wasHomeHidden = homeEl ? homeEl.classList.contains('hidden') : true, wasBoardHidden = boardEl ? boardEl.classList.contains('hidden') : true, wasCalcHidden = calcEl ? calcEl.classList.contains('hidden') : true;
  homeEl?.classList.toggle('hidden', !isHome); boardEl?.classList.toggle('hidden', !isBoard); calcEl?.classList.toggle('hidden', !isCalc);
  document.getElementById('trackerControlsRow')?.classList.toggle('hidden', isHome || isBoard || isCalc);
  if (isHome || isBoard || isCalc) {
    document.getElementById('overviewSection')?.classList.add('hidden');
    document.getElementById('leaderboardSection')?.classList.add('hidden');
    document.getElementById('demoNoticeBanner')?.classList.add('hidden');
    if (!opts.skipHistory) {
      if (isCalc) { try { history[opts.replaceHistory ? 'replaceState' : 'pushState'](null, '', '/?view=calc'); } catch (e) {} }
      else if (typeof updateUrlMonth === 'function') updateUrlMonth('', { view: currentMainView, replace: Boolean(opts.replaceHistory) });
    }
    if (isHome) { if (isAuthGateActive()) { syncAuthGateUI(); if (typeof applySplitView === 'function') applySplitView(false); if (wasHomeHidden) replaySectionAnimation(homeEl); return; } const homeHubEl = document.getElementById('homeLiveHub'); if (wasHomeHidden || opts.force || !homeHubEl || !homeHubEl.children.length) { if (window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL' && window.viewedClanCache?.[window.viewedClanTag]) renderClanHomeHub(window.viewedClanCache[window.viewedClanTag]); else if (hasLinkedCoc() && window.clanInfoCache) renderClanHomeHub(window.clanInfoCache); else renderClanHomeHub(null); } if (wasHomeHidden) replaySectionAnimation(homeEl); }
    if (isBoard) { if (!isSelectedClanMeteors() && typeof clanboardTab !== 'undefined' && clanboardTab === 'cg') clanboardTab = 'war'; markViewSeen('clanboard'); if (typeof initClanboardView === 'function') initClanboardView(); if (wasBoardHidden) replaySectionAnimation(boardEl); }
    if (isCalc) { const _hb = document.getElementById('headerBrandText'); if (_hb) _hb.textContent = 'ClashFlare'; if (typeof renderBreakCalcPage === 'function') renderBreakCalcPage(true); revealSiteFooter(); if (wasCalcHidden) replaySectionAnimation(calcEl); }
    if (typeof applySplitView === 'function') applySplitView(false);
    if (typeof updateMobileBackToTop === 'function') updateMobileBackToTop();
    if (typeof syncAppNavigation === 'function') syncAppNavigation();
    if (typeof syncDrawerControls === 'function') syncDrawerControls();
  } else {
    if (trackedMonths.length === 0 && window._overviewPreload) await window._overviewPreload;
    if (!hasResolvedDefaultTab) { currentTab = getDefaultMonth(); hasResolvedDefaultTab = true; }
    switchTab(currentTab || getDefaultMonth(), opts);
  }
}
async function switchTab(tabName, opts = {}) {
  if ((isAuthGateActive() || !hasLinkedCoc()) && !(opts.allowDirect || currentMainView === 'tracker' || isDirectTrackerRoute())) { syncAuthGateUI(); return; }
  hasResolvedDefaultTab = true;
  currentMainView = 'tracker';
  if (!opts.skipHistory) window.scrollTo(0, 0);
  const _hs = document.getElementById('headerSubtitle'); if (_hs) _hs.textContent = 'Monthly Gold Pass Tracker';
  document.getElementById('headerTagMobile')?.classList.remove('hidden');
  document.getElementById('homeSection')?.classList.add('hidden');
  document.getElementById('clanboardSection')?.classList.add('hidden');
  document.getElementById('calcSection')?.classList.add('hidden');
  document.getElementById('trackerControlsRow')?.classList.remove('hidden');
  const prevTab = currentTab;
  currentTab = tabName;
  updateActiveTabStyles();
  if (!pendingUrlPlayer && !opts.skipHistory && typeof updateUrlMonth === 'function') {
    updateUrlMonth(tabName, { view: 'tracker', replace: Boolean(opts.replaceHistory) });
  }

  const overviewSection = document.getElementById('overviewSection');
  const leaderboardSection = document.getElementById('leaderboardSection');

  if (tabName === 'Overview') {
    overviewSection.classList.remove('hidden');
    leaderboardSection.classList.add('hidden');
    replaySectionAnimation(overviewSection);
  } else {
    overviewSection.classList.add('hidden');
    leaderboardSection.classList.remove('hidden');
    if (prevTab !== tabName) replaySectionAnimation(leaderboardSection);
    document.getElementById('spotlightMonthPill').textContent = tabName;
    updateCountdownPill(tabName);
  }

  applySplitView(isSplitViewEnabled());
  if (typeof syncAppNavigation === 'function') syncAppNavigation();
  if (typeof updateMobileBackToTop === 'function') {
    updateMobileBackToTop();
  }
  await refreshCurrentSheet({ forceRefresh: false, expectedTab: tabName });
}

async function onHeaderRefresh() {
  if (typeof getDiscordUser === 'function' && getDiscordUser()?.id && typeof syncWithDiscord === 'function') syncWithDiscord({ merge: false, silent: true });
  const ico = document.getElementById('refreshIcon');
  if (currentMainView === 'calc' && typeof renderBreakCalcPage === 'function') {
    setConnectionBanner(true, 'Refreshing...', 'syncing');
    try {
      const { tag } = typeof _getCalcAcctPd === 'function' ? _getCalcAcctPd() : { tag: '' };
      if (tag && typeof fetchCocPlayerDetails === 'function') {
        const pd = await fetchCocPlayerDetails(tag, true);
        if (pd && typeof _initCalcStateFromPd === 'function') _initCalcStateFromPd(pd, true);
      }
      renderBreakCalcPage(false);
      setConnectionBanner(false, 'Connected & Live', 'ok');
      if (typeof showToast === 'function') showToast('Refreshed levels');
    } catch (e) { setConnectionBanner(true, 'Connection error', 'error'); }
    return;
  }
  if (currentMainView === 'clanboard' && typeof initClanboardView === 'function') {
    if (ico) ico.classList.add('animate-spin');
    setConnectionBanner(true, 'Refreshing Clanboard...', 'syncing');
    try { await initClanboardView(true); loadVerifiedAccounts(); setConnectionBanner(false, 'Connected & Live', 'ok'); showToast('Clanboard refreshed'); }
    catch (e) { setConnectionBanner(true, 'Connection error', 'error'); }
    finally { if (ico) ico.classList.remove('animate-spin'); }
    return;
  }
  if (currentMainView === 'home') {
    if (ico) ico.classList.add('animate-spin');
    setConnectionBanner(true, 'Refreshing...', 'syncing');
    try {
      if (window.viewedProfileTag && typeof fetchCocPlayerDetails === 'function') {
        await fetchCocPlayerDetails(window.viewedProfileTag, true);
        if (isAuthGateActive()) renderGuestHomeHub(false);
        else renderClanHomeHub(window.viewedClanCache?.[window.viewedClanTag] || (hasLinkedCoc() ? window.clanInfoCache : null), false);
      } else if (window.viewedClanTag && window.viewedClanTag !== '#88Q2PUGL') {
        delete window.viewedClanCache[window.viewedClanTag];
        await viewClanInHome(window.viewedClanTag, { skipHistory: true });
      } else if (hasLinkedCoc() || window._guestAllowOwnClan) {
        await loadClanHomeInfo(true);
        if (hasLinkedCoc()) loadVerifiedAccounts();
      } else if (isAuthGateActive()) {
        renderGuestHomeHub(false);
      } else {
        renderClanHomeHub(null, false);
      }
      setConnectionBanner(false, 'Connected & Live', 'ok');
    } catch (e) { setConnectionBanner(true, 'Connection error', 'error'); }
    finally { if (ico) ico.classList.remove('animate-spin'); }
    return;
  }
  return refreshCurrentSheet(true);
}
async function refreshCurrentSheet(forceOrOptions = false, expectedTabArg = currentTab) {
  const opts = typeof forceOrOptions === 'object' && forceOrOptions !== null
    ? forceOrOptions
    : { forceRefresh: Boolean(forceOrOptions), expectedTab: expectedTabArg, silent: false };

  const forceRefresh = Boolean(opts.forceRefresh);
  const silent = Boolean(opts.silent);
  const targetTab = opts.expectedTab || currentTab;
  const needsFetch = (targetTab === 'Overview') || forceRefresh || !sheetCache[targetTab] || (hasConnectionError && navigator.onLine);
  if (forceRefresh) connBannerDismissed = false;
  const reqId = ++activeFetchSeq;

  const refreshIcon = document.getElementById('refreshIcon');
  if (refreshIcon) refreshIcon.classList.add('animate-spin');
  setSyncStatus('loading', 'Syncing Google Sheet...');

  if (targetTab !== 'Overview' && !silent && (!sheetCache[targetTab] || forceRefresh)) {
    showLeaderboardSkeleton();
  }

  try {
    if (needsFetch && !navigator.onLine) throw new Error('Offline');
    if (targetTab === 'Overview' || forceRefresh) {
      const overviewTable = await fetchGoogleSheetTab('Overview');
      if (reqId !== activeFetchSeq || targetTab !== currentTab) return;

      const summaries = parseOverviewStandings(overviewTable);
      overviewSummaries = summaries;
      sheetCache['Overview'] = {
        type: 'overview',
        table: overviewTable,
        summaries,
        isLive: true
      };

      if (summaries.length > 0) {
        trackedMonths = summaries.map(s => s.month);
        renderTabBar(summaries);
        if (currentMainView === 'home' && window.clanInfoCache) renderClanHomeHub(window.clanInfoCache);
        if (typeof checkTrackerPushTimestamp === 'function') checkTrackerPushTimestamp();
        if (typeof syncUnreadIndicators === 'function') syncUnreadIndicators();
      }
    }

    if (targetTab !== 'Overview' && (!sheetCache[targetTab] || forceRefresh)) {
      const table = await fetchGoogleSheetTab(targetTab);
      if (reqId !== activeFetchSeq || targetTab !== currentTab) return;

      const parsedPlayers = parseLeaderboardTable(table);
      sheetCache[targetTab] = {
        type: 'leaderboard',
        players: parsedPlayers,
        isLive: true,
        emptySheet: parsedPlayers.length === 0
      };
    }

    const result = sheetCache[targetTab];
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    let sheetEditedStr = null;
    if (needsFetch) {
      sheetEditedStr = await fetchSheetLastModified();
      if (reqId !== activeFetchSeq || targetTab !== currentTab) return;

      const wasErrored = hasConnectionError;
      hasConnectionError = false;
      connBannerDismissed = false;
      lastSyncedAtMs = Date.now();
      const pillEl = document.getElementById('connStatusPill');
      if (wasErrored && pillEl && pillEl.dataset.active === 'true') {
        setConnectionBanner(true, 'Back online', 'online');
      } else {
        setConnectionBanner(false);
      }
      document.getElementById('lastUpdatedLabel').textContent = sheetEditedStr
        ? `Synced ${nowStr} (Sheet edited ${sheetEditedStr})`
        : `Synced ${nowStr}`;
    } else if (hasConnectionError || !navigator.onLine) {
      hasConnectionError = true;
      syncOfflineBanner();
    } else {
      setConnectionBanner(false);
    }

    if (hasConnectionError || !navigator.onLine) {
      syncOfflineBanner();
      document.getElementById('demoNoticeBanner').classList.add('hidden');
    } else if (result.isLive && !result.emptySheet) {
      setSyncStatus('live', 'Live Sheet Synced');
      document.getElementById('mobileSyncText').textContent = 'Live Sheet Synced';
      document.getElementById('demoNoticeBanner').classList.add('hidden');
    } else if (result.isLive && result.emptySheet) {
      setSyncStatus('live', 'Live Sheet (Empty Tab)');
      document.getElementById('mobileSyncText').textContent = 'Live Sheet (Empty Tab)';
      const banner = document.getElementById('demoNoticeBanner');
      banner.classList.remove('hidden');
      document.getElementById('demoNoticeText').innerHTML =
        `Connected to <strong>${escapeHtml(targetTab)}</strong> in your Google Sheet — no players have been added to this month's tab yet.`;
    }

    if (targetTab === 'Overview') {
      renderOverviewStandingsGrid(result.summaries || []);
    } else {
      currentRows = result.players;
      const deltaResult = typeof syncSharedDailyDeltas === 'function'
        ? await syncSharedDailyDeltas(targetTab, currentRows, forceRefresh)
        : (typeof computeDailyDeltas === 'function'
          ? computeDailyDeltas(targetTab, currentRows)
          : { dailyDiffs: {}, raidWeekendDeltas: {} });
      if (reqId !== activeFetchSeq || targetTab !== currentTab) return;

      currentDiffs = deltaResult?.dailyDiffs || {};
      currentRaidWeekendDeltas = deltaResult?.raidWeekendDeltas || {};
      updateKPIsAndSpotlight(currentRows);
      updatePinnedPlayerCard();
      markViewSeen('tracker');
      renderLeaderboard({ animateRows: !silent, animateChart: !silent });
      openPendingUrlPlayer();
    }

    if (forceRefresh && !silent) {
      showToast(`Synced "${targetTab}" from Google Sheets`);
    }
  } catch (err) {
    if (reqId !== activeFetchSeq || targetTab !== currentTab) return;

    console.warn('Google Sheet fetch error:', err);
    hasConnectionError = true;
    if (targetTab !== 'Overview') {
      const cached = sheetCache[targetTab];
      if (cached && cached.type === 'leaderboard' && cached.players.length > 0) {
        currentRows = cached.players;
        updateKPIsAndSpotlight(currentRows);
        updatePinnedPlayerCard();
        renderLeaderboard({ animateRows: false, animateChart: false });
      } else {
        currentRows = [];
        currentDiffs = {};
        currentRaidWeekendDeltas = {};
        updateKPIsAndSpotlight(currentRows);
        updatePinnedPlayerCard();
        renderLeaderboard({ animateRows: false, animateChart: false });
      }

      document.getElementById('demoNoticeBanner')?.classList.add('hidden');
    }
    syncOfflineBanner();
  } finally {
    if (reqId === activeFetchSeq) {
      if (refreshIcon) refreshIcon.classList.remove('animate-spin');
      revealSiteFooter();
    }
  }
}

function renderOverviewStandingsGrid(summaries) {
  const grid = document.getElementById('overviewStandingsGrid');
  const { visible } = getMonthWindow(summaries);

  if (!visible || visible.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-xs text-muted dark:text-zinc-400">No tracked months found in the Overview tab yet.</div>`;
    return;
  }

  grid.innerHTML = visible.map(item => {
    const hasLeader = item.topSpot && item.topSpot !== '—' && item.points > 0;
    return `
      <button type="button" onclick="switchTab('${escapeHtml(item.month)}')"
        class="text-left rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-zinc-100 dark:hover:bg-zinc-800 p-4 active:scale-[0.98] transition-transform duration-150">
        <div class="text-xs font-semibold text-muted dark:text-zinc-400">${escapeHtml(item.month)}</div>
        <div class="mt-1.5 text-sm font-bold ${hasLeader ? 'text-ink dark:text-zinc-100' : 'text-zinc-500 dark:text-zinc-400'} truncate">
          ${escapeHtml(hasLeader ? item.topSpot : 'Awaiting Points')}
        </div>
        <div class="mt-1 text-xs font-mono font-semibold ${hasLeader ? 'text-amber-700 dark:text-amber-400' : 'text-zinc-400 dark:text-zinc-500'}">
          ${item.points.toFixed(2)} pts
        </div>
      </button>
    `;
  }).join('');
}

function updateKPIsAndSpotlight(players) {
  const eligibleSorted = [...players]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));

  const leader = eligibleSorted[0] || null;
  const runnerUp = eligibleSorted[1] || null;
  currentLeader = leader;
  currentRunnerUp = runnerUp;

  const spotlightCard = document.getElementById('leaderSpotlightCard');
  const runnerUpPill = document.getElementById('runnerUpPill');
  const hasAnyPoints = players.some(p => p.totalPts > 0);

  if (leader && hasAnyPoints && leader.totalPts > 0) {
    spotlightCard.classList.remove('hidden');
    document.getElementById('leaderName').textContent = leader.name;
    document.getElementById('leaderTag').textContent = leader.tag;
    animateNumber(document.getElementById('leaderWarPts'), leader.warPts, 2);
    animateNumber(document.getElementById('leaderCgPts'), leader.cgPts, 2);
    animateNumber(document.getElementById('leaderRaidPts'), leader.raidPts, 2);
    animateNumber(document.getElementById('leaderTotalPts'), leader.totalPts, 2);

    if (runnerUp && runnerUp.totalPts > 0) {
      runnerUpPill.textContent = `#2: ${runnerUp.name} (${runnerUp.totalPts.toFixed(2)} pts)`;
      runnerUpPill.classList.remove('hidden');
    } else {
      runnerUpPill.classList.add('hidden');
    }
  } else {
    spotlightCard.classList.add('hidden');
  }

  animateNumber(document.getElementById('kpiTotalMembers'), players.length, 0);
  animateNumber(document.getElementById('kpiEligibleCount'), eligibleSorted.length, 0);

  const topWar = [...players].sort(compareByWar)[0];
  if (topWar && topWar.warStars > 0) {
    document.getElementById('kpiTopWarPlayer').textContent = topWar.name;
    animateNumber(document.getElementById('kpiTopWarVal'), topWar.warStars, 0, 420, v => { const s = Math.round(v), pt = topWar.warStars > 0 ? (s === topWar.warStars ? topWar.warPts : topWar.warPts * (s / topWar.warStars)) : 0; return `${s} ★ (${Number(pt.toFixed(2))} pts)`; });
  } else {
    document.getElementById('kpiTopWarPlayer').textContent = 'Awaiting War';
    document.getElementById('kpiTopWarVal').textContent = '0 ★';
  }

  const topRaid = [...players].sort(compareByRaid)[0];
  if (topRaid && topRaid.raidRaw > 0) {
    document.getElementById('kpiTopRaidPlayer').textContent = topRaid.name;
    animateNumber(document.getElementById('kpiTopRaidVal'), topRaid.raidRaw, 0, 420, v => `${Math.round(v).toLocaleString()} Gold`);
  } else {
    document.getElementById('kpiTopRaidPlayer').textContent = 'Awaiting Raids';
    document.getElementById('kpiTopRaidVal').textContent = '0 Gold';
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    lastHiddenAtMs = Date.now();
    return;
  }

  if (document.visibilityState === 'visible') {
    if (!navigator.onLine) {
      if (!hasConnectionError) connBannerDismissed = false;
      hasConnectionError = true;
      syncOfflineBanner();
      return;
    }
    if (hasConnectionError && typeof refreshCurrentSheet === 'function') {
      refreshCurrentSheet({ forceRefresh: true, silent: true, expectedTab: currentTab });
      return;
    }
    if (currentTab && currentTab !== 'Overview') {
      updateCountdownPill(currentTab);
    }

    const now = Date.now();
    const awayLongEnough = lastHiddenAtMs > 0 && (now - lastHiddenAtMs >= 180000);
    const staleEnough = lastSyncedAtMs > 0 && (now - lastSyncedAtMs >= 180000);
    if ((awayLongEnough || staleEnough) && typeof refreshCurrentSheet === 'function') {
      refreshCurrentSheet({ forceRefresh: true, silent: true, expectedTab: currentTab });
    }
  }
});

// live-network-listeners
window.addEventListener('offline', () => {
  if (!hasConnectionError) connBannerDismissed = false;
  hasConnectionError = true;
  syncOfflineBanner();
});

window.addEventListener('online', () => {
  if (hasConnectionError && typeof refreshCurrentSheet === 'function') {
    refreshCurrentSheet({ forceRefresh: true, silent: true, expectedTab: currentTab });
  }
});

let hasResolvedDefaultTab = false;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('DOMContentLoaded', async () => {
  window.scrollTo(0, 0);
  const _logo = document.getElementById('headerLogoLink');
  if (_logo) {
    _logo.style.overflow = 'hidden'; _logo.style.maxWidth = (_logo.offsetWidth || 36) + 'px';
    setTimeout(() => {
      _logo.style.transition = 'max-width 0.38s cubic-bezier(0.22,1,0.36,1), margin-right 0.38s cubic-bezier(0.22,1,0.36,1), opacity 0.28s ease, transform 0.38s cubic-bezier(0.22,1,0.36,1)';
      _logo.style.maxWidth = '0px'; _logo.style.marginRight = '0px'; _logo.style.opacity = '0'; _logo.style.transform = 'translateX(-14px) scale(0.85)';
      setTimeout(() => _logo.classList.add('hidden'), 400);
    }, 650);
  }
  restoreFilterPrefsToUI();
  window.setHomeProfileVdCat = (c) => { if (typeof setVillageDetailCat === 'function') setVillageDetailCat(c); if (window.clanInfoCache) renderClanHomeHub(window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] }, false); };
  window.setHomeProfileVdLay = (l) => { if (typeof setVillageDetailLayout === 'function') setVillageDetailLayout(l); if (window.clanInfoCache) renderClanHomeHub(window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] }, false); };
  if (typeof loadStaticCocData === 'function') loadStaticCocData().then(() => { if (currentMainView === 'home' && homeSubTab === 'profile' && window.clanInfoCache) renderClanHomeHub(window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] }, false); });
  if (typeof handleDiscordOAuthCallback === 'function') await handleDiscordOAuthCallback();
  if (typeof getDiscordUser === 'function' && getDiscordUser()?.id && typeof syncWithDiscord === 'function') syncWithDiscord({ merge: false, silent: true });

  const route = new URLSearchParams(window.location.search).get('view') === 'calc' ? { view: 'calc', monthSlug: '', player: '' } : (typeof getRouteState === 'function' ? getRouteState() : { view: 'home', monthSlug: '', player: '' });
  pendingUrlPlayer = route.player || '';
  if (!navigator.onLine) {
    hasConnectionError = true;
    syncOfflineBanner();
  } else {
    setConnectionBanner(false, 'Connected & Live', 'ok');
  }

  if (route.view !== 'tracker') {
    if (route.view === 'clanboard' && route.cbTab && typeof clanboardTab !== 'undefined') clanboardTab = route.cbTab;
    if (route.view === 'home') { if (route.profile) { window.viewedProfileTag = route.profile; window.viewedProfileName = route.profile; } const initSub = ['home','profile','clan','events'].includes(route.homeTab) ? route.homeTab : (route.clan ? 'clan' : 'home'); if (route.clan) viewClanInHome(route.clan, { replaceHistory: true, subTab: initSub }); else { homeSubTab = initSub; switchMainView('home', { replaceHistory: true }); }
    if (!isAuthGateActive() && window.location.pathname === '/login' && typeof updateUrlMonth === 'function') updateUrlMonth('', { view: 'home', replace: true }); }
    else switchMainView(route.view === 'clanboard' ? 'clanboard' : (route.view === 'calc' ? 'calc' : 'home'), { replaceHistory: true });
  }

  const isDirectTrk = route.view === 'tracker';
  loadVerifiedAccounts();
  if (!isDirectTrk && route.view !== 'calc' && (isAuthGateActive() || !hasLinkedCoc())) { syncAuthGateUI(); }
  else if (hasLinkedCoc()) { loadClanHomeInfo(); }
  if (hasLinkedCoc() && typeof loadNotifHistory === 'function') loadNotifHistory();
  window._overviewPreload = (!hasLinkedCoc() && !isDirectTrk) ? Promise.resolve() : (async () => {
    try {
      const overviewTable = await fetchGoogleSheetTab('Overview');
      const summaries = parseOverviewStandings(overviewTable);
      overviewSummaries = summaries;
      sheetCache['Overview'] = { type: 'overview', table: overviewTable, summaries, isLive: true };
      if (summaries.length > 0) {
        trackedMonths = summaries.map(s => s.month);
        renderTabBar(summaries);
      }
    } catch (e) {
      console.warn('Could not preload Overview months:', e);
    }
  })();
  await window._overviewPreload;

  const resolveTab = (slug) => {
    if (!slug) return getDefaultMonth();
    if (slug === 'overview') return 'Overview';
    return trackedMonths.find(m => toMonthSlug(m) === slug) || getDefaultMonth();
  };

  if (route.view === 'tracker') {
    hasResolvedDefaultTab = true;
    switchTab(resolveTab(route.monthSlug), { replaceHistory: true, allowDirect: true });
  } else {
    if (!hasResolvedDefaultTab) {
      currentTab = getDefaultMonth();
      hasResolvedDefaultTab = true;
    }
    const defM = !hasLinkedCoc() ? '' : getDefaultMonth();
    if (defM && defM !== 'Overview' && !sheetCache[defM]) {
      fetchGoogleSheetTab(defM).then(tbl => {
        const pl = parseLeaderboardTable(tbl);
        sheetCache[defM] = { type: 'leaderboard', players: pl, isLive: true, emptySheet: pl.length === 0 };
        if (!currentRows.length) currentRows = pl;
        if (currentMainView === 'home' && window.clanInfoCache) renderClanHomeHub(window.clanInfoCache || { name: 'mEtEorsClashed5', tag: '#88Q2PUGL', memberList: [] }, false);
      }).catch(() => {});
    }
    if (!hasConnectionError && navigator.onLine) {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setSyncStatus('live', 'Live Sheet Synced');
      document.getElementById('mobileSyncText').textContent = 'Live Sheet Synced';
      document.getElementById('lastUpdatedLabel').textContent = `Synced ${nowStr}`;
    }
  }

  window.addEventListener('popstate', () => {
    if (new URLSearchParams(window.location.search).get('view') === 'calc') { switchMainView('calc', { skipHistory: true }); return; }
    const r = getRouteState();
    if (r.view === 'clanboard') { if (r.cbTab && typeof clanboardTab !== 'undefined') clanboardTab = r.cbTab; switchMainView('clanboard', { skipHistory: true }); } else if (r.view === 'home') { window.viewedProfileTag = r.profile || ''; window.viewedProfileName = r.profile || ''; const tgtSub = ['home','profile','clan','events'].includes(r.homeTab) ? r.homeTab : (r.clan ? 'clan' : 'home'); if (r.clan) viewClanInHome(r.clan, { skipHistory: true, subTab: tgtSub }); else viewClanInHome('#88Q2PUGL', { skipHistory: true, subTab: tgtSub }); }
    else switchTab(resolveTab(r.monthSlug), { skipHistory: true });
  });

  setInterval(() => {
    if (currentTab && currentTab !== 'Overview') {
      updateCountdownPill(currentTab);
    }
    if (!navigator.onLine) {
      if (!hasConnectionError) {
        connBannerDismissed = false;
        hasConnectionError = true;
        syncOfflineBanner();
      }
    } else if (hasConnectionError && typeof refreshCurrentSheet === 'function') {
      refreshCurrentSheet({ forceRefresh: true, silent: true, expectedTab: currentTab });
    }
  }, 10000);
});
function onConnShieldClick(btn) {
  if (btn?.dataset?.msg && typeof showToast === 'function') showToast(btn.dataset.msg);
  if (typeof refreshProgressIcons === 'function' && currentMainView === 'home' && homeSubTab === 'profile') {
    const ic = document.getElementById('connStatusIcon');
    if (ic?.animate) ic.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 450, easing: 'ease-out' });
    refreshProgressIcons();
  }
}
let _hdrBlurRaf = 0, _hdrBlurOn = null;
window.addEventListener('scroll', () => {
  if (_hdrBlurRaf) return;
  _hdrBlurRaf = requestAnimationFrame(() => {
    _hdrBlurRaf = 0;
    const f = document.getElementById('headerBlurFade');
    if (!f) return;
    const on = window.scrollY > 8;
    if (on === _hdrBlurOn) return;
    _hdrBlurOn = on;
    f.classList.toggle('opacity-100', on);
    f.classList.toggle('opacity-0', !on);
  });
}, { passive: true });
