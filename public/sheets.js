async function fetchGoogleSheetTab(tabName) {
  const encodedSheet = encodeURIComponent(tabName);
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=0&sheet=${encodedSheet}&_=${Date.now()}`;

  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching sheet tab "${tabName}"`);
  }

  const rawText = await response.text();
  const jsonStart = rawText.indexOf('{');
  const jsonEnd = rawText.lastIndexOf('}');
  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error('Unexpected response format from Google Sheets');
  }

  const parsed = JSON.parse(rawText.slice(jsonStart, jsonEnd + 1));
  if (parsed.status === 'error') {
    throw new Error(parsed.errors?.[0]?.detailed_message || 'Sheet query error');
  }

  return parsed.table;
}

async function fetchSheetLastModified() {
  if (!SHEET_META_WEBAPP_URL) return null;
  try {
    const res = await fetch(`${SHEET_META_WEBAPP_URL}?_=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.modifiedTime) return null;

    const dt = new Date(data.modifiedTime);
    if (isNaN(dt.getTime())) return null;

    return dt.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return null;
  }
}

function parseOverviewStandings(table) {
  if (!table || !table.rows) return [];
  const summaries = [];
  const seen = new Set();

  for (const row of table.rows) {
    const cells = (row.c || []).map(c =>
      c && (c.f || c.v) !== undefined && (c.f || c.v) !== null
        ? String(c.f || c.v).trim()
        : ''
    );

    let detectedMonth = '';
    for (const cell of cells) {
      const m = cell.match(MONTH_REGEX);
      if (m) {
        detectedMonth = m[0];
        break;
      }
    }

    if (detectedMonth && !seen.has(detectedMonth.toLowerCase())) {
      seen.add(detectedMonth.toLowerCase());
      const nonEmpty = cells.filter(Boolean);
      const topSpot = nonEmpty[1] && nonEmpty[1] !== '—' ? nonEmpty[1] : '—';
      const pointsVal = nonEmpty.find(c => /^\d+(\.\d+)?$/.test(c));
      summaries.push({
        month: detectedMonth,
        topSpot,
        points: pointsVal ? toNum(pointsVal) : 0
      });
    }
  }
  return summaries;
}

function parseLeaderboardTable(table) {
  if (!table || !table.rows || table.rows.length === 0) return [];

  const rawMatrix = table.rows.map(r =>
    (r.c || []).map(cell => {
      if (!cell) return { v: null, f: '' };
      return {
        v: cell.v !== undefined ? cell.v : null,
        f: cell.f !== undefined ? String(cell.f).trim() : (cell.v !== null ? String(cell.v).trim() : '')
      };
    })
  );

  let headers = [];
  let startRowIdx = 0;

  const isHeaderRow = (arr) => {
    const joined = arr.join(' ');
    const hasIdentity = arr.some(h =>
      h.includes('name') || h.includes('player') || h.includes('tag') || h.includes('member')
    );
    const hasMetrics =
      joined.includes('war') ||
      joined.includes('star') ||
      joined.includes('clan games') ||
      joined.includes('cg') ||
      joined.includes('raid') ||
      joined.includes('capital') ||
      joined.includes('total') ||
      joined.includes('eligib') ||
      joined.includes('point') ||
      joined.includes('pts');
    return hasIdentity && hasMetrics;
  };

  const colLabels = (table.cols || []).map(c => (c && c.label ? String(c.label).trim().toLowerCase() : ''));
  if (isHeaderRow(colLabels)) {
    headers = colLabels;
    startRowIdx = 0;
  } else {
    for (let r = 0; r < Math.min(rawMatrix.length, 20); r++) {
      const candidate = rawMatrix[r].map(c => c.f.toLowerCase());
      if (isHeaderRow(candidate)) {
        headers = candidate;
        startRowIdx = r + 1;
        break;
      }
    }
  }

  const findCol = (keywords, excludeKeywords = []) =>
    headers.findIndex(h =>
      keywords.some(k => h.includes(k)) &&
      !excludeKeywords.some(ex => h.includes(ex))
    );

  const idxTag = findCol(['player tag', 'tag']);
  const idxName = findCol(['member name', 'player name', 'member', 'player'], ['tag', 'clan']);
  const idxElig = findCol(['alt / eligib', 'eligib', 'status']);
  const idxWarStars = findCol(['total war star', 'valid star', 'war star']);
  const idxWarPts = findCol(['war pts', 'war pt', 'war point']);
  const idxCgRaw = findCol(['cg score', 'cg point', 'clan games'], ['pts', 'pt']);
  const idxCgPts = findCol(['cg pts', 'cg pt', 'clan games pt']);
  const idxRaidRaw = findCol(['total raid gold', 'capital gold', 'raid gold'], ['pts', 'pt']);
  const idxRaidPts = findCol(['raid pts', 'raid pt', 'capital pt']);
  const idxTotal = findCol(['total points', 'total pts', 'total'], ['war', 'raid', 'cg']);
  const idxNotes = findCol(['note', 'comment', 'remark']);

  const players = [];

  for (let i = startRowIdx; i < rawMatrix.length; i++) {
    const row = rawMatrix[i];
    const getCell = (idx) => (idx >= 0 && idx < row.length) ? row[idx] : { v: null, f: '' };

    let name = idxName >= 0 ? getCell(idxName).f : '';
    let tag = idxTag >= 0 ? getCell(idxTag).f : '';

    const hashIdx = row.findIndex(c => /^#[0-9A-Z]{4,}$/i.test(c.f.replace(/\s+/g, '')));
    if ((!tag || !name) && hashIdx >= 0) {
      tag = row[hashIdx].f.replace(/\s+/g, '');
      if (!name && row[hashIdx + 1]) name = row[hashIdx + 1].f;
      if (!name && hashIdx > 0 && row[hashIdx - 1]) name = row[hashIdx - 1].f;
    }

    const lowerName = name.toLowerCase();
    if (
      !name ||
      lowerName === 'member name' ||
      lowerName === 'player name' ||
      lowerName === 'player' ||
      lowerName === 'member' ||
      lowerName.startsWith('total') ||
      lowerName.startsWith('average') ||
      lowerName.startsWith('note:') ||
      lowerName.startsWith('formula')
    ) {
      continue;
    }

    if (tag && !tag.startsWith('#')) {
      tag = '#' + tag;
    }

    const effEligIdx = idxElig >= 0 ? idxElig : (hashIdx >= 0 ? hashIdx + 2 : -1);
    const effWarStarsIdx = idxWarStars >= 0 ? idxWarStars : (hashIdx >= 0 ? hashIdx + 3 : -1);
    const effCgRawIdx = idxCgRaw >= 0 ? idxCgRaw : (hashIdx >= 0 ? hashIdx + 4 : -1);
    const effRaidRawIdx = idxRaidRaw >= 0 ? idxRaidRaw : (hashIdx >= 0 ? hashIdx + 5 : -1);

    const rawElig = effEligIdx >= 0 ? getCell(effEligIdx).f : '';
    const lowerElig = rawElig.toLowerCase();
    const isExcluded =
      lowerElig.startsWith('no') ||
      lowerElig.includes('excluded') ||
      lowerElig.includes('ineligible');

    const eligibleLabel = rawElig || (isExcluded ? 'No (Alt)' : 'Eligible');

    let warStars = effWarStarsIdx >= 0 ? toNum(getCell(effWarStarsIdx).v ?? getCell(effWarStarsIdx).f) : 0;
    let warPts = idxWarPts >= 0 ? toNum(getCell(idxWarPts).v ?? getCell(idxWarPts).f) : 0;

    if (warStars > 0 && warPts === 0) {
      warPts = warStars * 2;
    } else if (warPts > 0 && warStars === 0) {
      warStars = Number((warPts / 2).toFixed(2));
    }

    let cgRaw = effCgRawIdx >= 0 ? toNum(getCell(effCgRawIdx).v ?? getCell(effCgRawIdx).f) : 0;
    let cgPts = idxCgPts >= 0 ? toNum(getCell(idxCgPts).v ?? getCell(idxCgPts).f) : 0;
    if (cgRaw > 0 && cgPts === 0) {
      if (cgRaw > 40) {
        cgPts = cgRaw / 100;
      } else {
        cgPts = cgRaw;
        cgRaw = Math.round(cgPts * 100);
      }
    } else if (cgPts > 0 && cgRaw === 0) {
      cgRaw = Math.round(cgPts * 100);
    }

    let raidRaw = effRaidRawIdx >= 0 ? toNum(getCell(effRaidRawIdx).v ?? getCell(effRaidRawIdx).f) : 0;
    let raidPts = idxRaidPts >= 0 ? toNum(getCell(idxRaidPts).v ?? getCell(idxRaidPts).f) : 0;
    if (raidRaw > 0 && raidPts === 0) {
      if (raidRaw > 150) {
        raidPts = raidRaw / 1250;
      } else {
        raidPts = raidRaw;
        raidRaw = Math.round(raidPts * 1250);
      }
    } else if (raidPts > 0 && raidRaw === 0) {
      raidRaw = Math.round(raidPts * 1250);
    }

    let totalPts = idxTotal >= 0 ? toNum(getCell(idxTotal).v ?? getCell(idxTotal).f) : 0;
    const computedTotal = Number((warPts + cgPts + raidPts).toFixed(2));
    if (idxTotal < 0 || (totalPts === 0 && computedTotal > 0)) {
      totalPts = computedTotal;
    }

    const notes = idxNotes >= 0 ? getCell(idxNotes).f : '';

    players.push({
      tag: tag || '#—',
      name,
      eligible: eligibleLabel,
      isAlt: isExcluded,
      warStars,
      warPts: Number(warPts.toFixed(2)),
      cgRaw,
      cgPts: Number(cgPts.toFixed(2)),
      raidRaw,
      raidPts: Number(raidPts.toFixed(2)),
      totalPts: Number(totalPts.toFixed(2)),
      notes
    });
  }

  return players;
}