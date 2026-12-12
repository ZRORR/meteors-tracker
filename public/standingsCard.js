/* --- START OF FILE standingsCard.js --- */

function drawRoundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateCanvasText(ctx, text, maxWidth) {
  let str = String(text || '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  while (str.length > 1 && ctx.measureText(str + '…').width > maxWidth) {
    str = str.slice(0, -1);
  }
  return str + '…';
}

function renderStandingsCardCanvas() {
  const canvas = document.getElementById('standingsCardCanvas');
  if (!canvas) return;

  const eligible = [...currentRows]
    .filter(p => !p.isAlt)
    .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));
  const top5 = eligible.slice(0, 5);

  const pinned = getPinnedPlayer();
  const pinnedFound = pinned ? currentRows.find(p => isSamePlayer(p, pinned)) : null;
  const includeToggle = document.getElementById('standingsIncludePinnedToggle');
  const includePinned = Boolean(includeToggle && includeToggle.checked && pinnedFound);
  const pinnedInTop5 = Boolean(pinnedFound && top5.some(p => isSamePlayer(p, pinnedFound)));
  const showExtraPinnedStrip = includePinned && pinnedFound && !pinnedInTop5;

  const W = 1080;
  const H = showExtraPinnedStrip ? 1420 : 1280;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  const dark = isDarkMode();
  const ended = typeof isMonthEnded === 'function' && isMonthEnded(currentTab);

  const palette = dark
    ? {
        bg: '#09090B',
        card: '#18181B',
        border: '#27272A',
        subCard: '#222226',
        ink: '#F4F4F5',
        muted: '#A1A1AA',
        subtle: '#71717A',
        goldBg: 'rgba(245, 158, 11, 0.14)',
        goldBorder: 'rgba(245, 158, 11, 0.35)',
        goldText: '#FCD34D',
        silverBg: '#27272A',
        silverText: '#E4E4E7',
        bronzeBg: 'rgba(249, 115, 22, 0.14)',
        bronzeText: '#FDBA74',
        pinBg: 'rgba(244, 244, 245, 0.10)',
        pinBorder: 'rgba(212, 212, 216, 0.38)',
        pinText: '#F4F4F5',
        badgeBg: '#27272A',
        badgeText: '#D4D4D8'
      }
    : {
        bg: '#FAFAFA',
        card: '#FFFFFF',
        border: '#E4E4E7',
        subCard: '#F4F4F5',
        ink: '#18181B',
        muted: '#71717A',
        subtle: '#A1A1AA',
        goldBg: '#FEF3C7',
        goldBorder: '#FDE68A',
        goldText: '#92400E',
        silverBg: '#E4E4E7',
        silverText: '#27272A',
        bronzeBg: '#FFEDD5',
        bronzeText: '#9A3412',
        pinBg: '#EFF6FF',
        pinBorder: '#93C5FD',
        pinText: '#1D4ED8',
        badgeBg: '#F4F4F5',
        badgeText: '#52525B'
      };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);

  const pad = 44;
  drawRoundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 36);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  const innerX = pad + 44;
  const innerW = W - (pad + 44) * 2;
  let y = pad + 56;

  // Header
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.ink;
  ctx.font = '800 42px Inter, -apple-system, sans-serif';
  ctx.fillText('mEtEorsClashed5', innerX, y);

  // Clan tag pill
  const titleWidth = ctx.measureText('mEtEorsClashed5').width;
  const tagText = '#88Q2PUGL';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  const tagW = ctx.measureText(tagText).width + 24;
  drawRoundRectPath(ctx, innerX + titleWidth + 16, y + 8, tagW, 32, 16);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.fillStyle = palette.badgeText;
  ctx.fillText(tagText, innerX + titleWidth + 28, y + 14);

  // Month Status pill on top right
  const statusLabel = ended ? 'FINAL STANDINGS' : 'LIVE STANDINGS';
  ctx.font = '700 16px Inter, sans-serif';
  const statusW = ctx.measureText(statusLabel).width + 28;
  drawRoundRectPath(ctx, innerX + innerW - statusW, y + 6, statusW, 34, 17);
  ctx.fillStyle = ended ? palette.goldBg : palette.badgeBg;
  ctx.fill();
  ctx.fillStyle = ended ? palette.goldText : palette.badgeText;
  ctx.fillText(statusLabel, innerX + innerW - statusW + 14, y + 14);

  y += 54;
  ctx.fillStyle = palette.muted;
  ctx.font = '500 22px Inter, sans-serif';
  ctx.fillText(`${currentTab} • Monthly Gold Pass Activity`, innerX, y);

  y += 46;
  ctx.fillStyle = palette.border;
  ctx.fillRect(innerX, y, innerW, 2);
  y += 28;

  // Top 5 eligible players
  if (top5.length === 0) {
    drawRoundRectPath(ctx, innerX, y, innerW, 120, 24);
    ctx.fillStyle = palette.subCard;
    ctx.fill();
    ctx.fillStyle = palette.muted;
    ctx.font = '600 24px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Awaiting monthly points for this tab', innerX + innerW / 2, y + 46);
    ctx.textAlign = 'left';
    y += 580;
  } else {
    const rowH = 104;
    const rowGap = 14;

    top5.forEach((p, idx) => {
      const rank = idx + 1;
      const is1 = rank === 1 && p.totalPts > 0;
      const is2 = rank === 2 && p.totalPts > 0;
      const is3 = rank === 3 && p.totalPts > 0;
      const isPinnedRow = includePinned && pinnedFound && isSamePlayer(p, pinnedFound);

      drawRoundRectPath(ctx, innerX, y, innerW, rowH, 24);
      ctx.fillStyle = is1 ? palette.goldBg : (isPinnedRow ? palette.pinBg : palette.subCard);
      ctx.fill();
      if (is1 || isPinnedRow) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = is1 ? palette.goldBorder : palette.pinBorder;
        ctx.stroke();
      }

      // Rank Circle
      const circleX = innerX + 26;
      const circleY = y + rowH / 2 - 22;
      drawRoundRectPath(ctx, circleX, circleY, 44, 44, 22);
      ctx.fillStyle = is1
        ? (dark ? 'rgba(245, 158, 11, 0.25)' : '#FDE68A')
        : is2
          ? palette.silverBg
          : is3
            ? palette.bronzeBg
            : (dark ? '#27272A' : '#E4E4E7');
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = is1
        ? palette.goldText
        : is2
          ? palette.silverText
          : is3
            ? palette.bronzeText
            : palette.muted;
      ctx.font = '800 22px Inter, sans-serif';
      ctx.fillText(String(rank), circleX + 22, circleY + 11);

      // Total Points Pill on right
      ctx.textAlign = 'right';
      const ptsStr = `${p.totalPts.toFixed(2)} pts`;
      ctx.font = '800 28px "JetBrains Mono", monospace';
      const ptsW = ctx.measureText(ptsStr).width + 36;
      const pillX = innerX + innerW - 22 - ptsW;
      const pillY = y + rowH / 2 - 24;
      drawRoundRectPath(ctx, pillX, pillY, ptsW, 48, 16);
      ctx.fillStyle = is1
        ? (dark ? 'rgba(245, 158, 11, 0.22)' : '#FDE68A')
        : palette.card;
      ctx.fill();

      ctx.fillStyle = is1 ? palette.goldText : palette.ink;
      ctx.fillText(ptsStr, innerX + innerW - 40, pillY + 10);

      // Player Name & Details
      ctx.textAlign = 'left';
      const textStartX = circleX + 62;
      const maxNameW = Math.max(160, pillX - textStartX - 24);
      ctx.font = '700 27px Inter, sans-serif';
      ctx.fillStyle = palette.ink;
      ctx.fillText(truncateCanvasText(ctx, p.name, maxNameW), textStartX, y + 20);

      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillStyle = palette.muted;
      const detailText = `${p.tag}  •  War ${p.warPts.toFixed(1)}  •  CG ${p.cgPts.toFixed(1)}  •  Raid ${p.raidPts.toFixed(1)}`;
      ctx.fillText(truncateCanvasText(ctx, detailText, maxNameW), textStartX, y + 58);

      y += rowH + rowGap;
    });

    if (top5.length < 5) {
      y += (5 - top5.length) * (rowH + rowGap);
    }
  }

  // Optional Pinned Account Strip below Top 5
  if (showExtraPinnedStrip) {
    const pinnedRankIdx = eligible.findIndex(p => isSamePlayer(p, pinnedFound));
    const pinnedRankStr = pinnedFound.isAlt ? 'Alt' : `#${pinnedRankIdx + 1}`;
    const stripH = 122;

    y += 4;
    drawRoundRectPath(ctx, innerX, y, innerW, stripH, 24);
    ctx.fillStyle = palette.pinBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.pinBorder;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.pinText;
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillText('MY PINNED ACCOUNT', innerX + 24, y + 14);

    // Rank badge
    const badgeX = innerX + 24;
    const badgeY = y + 40;
    drawRoundRectPath(ctx, badgeX, badgeY, 64, 58, 16);
    ctx.fillStyle = dark ? 'rgba(244, 244, 245, 0.18)' : '#DBEAFE';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.pinText;
    ctx.font = '800 22px Inter, sans-serif';
    ctx.fillText(pinnedRankStr, badgeX + 32, badgeY + 17);

    // Points Pill
    ctx.textAlign = 'right';
    const pPtsStr = `${pinnedFound.totalPts.toFixed(2)} pts`;
    ctx.font = '800 26px "JetBrains Mono", monospace';
    const pPtsW = ctx.measureText(pPtsStr).width + 34;
    const pPillX = innerX + innerW - 22 - pPtsW;
    const pPillY = y + 44;
    drawRoundRectPath(ctx, pPillX, pPillY, pPtsW, 48, 16);
    ctx.fillStyle = palette.card;
    ctx.fill();

    ctx.fillStyle = palette.ink;
    ctx.fillText(pPtsStr, innerX + innerW - 39, pPillY + 11);

    // Name & Details
    ctx.textAlign = 'left';
    const pTextX = badgeX + 80;
    const pMaxW = Math.max(160, pPillX - pTextX - 24);
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillStyle = palette.ink;
    ctx.fillText(truncateCanvasText(ctx, pinnedFound.name, pMaxW), pTextX, y + 40);

    ctx.font = '500 17px "JetBrains Mono", monospace';
    ctx.fillStyle = palette.muted;
    const pDetail = `${pinnedFound.tag}  •  War ${pinnedFound.warPts.toFixed(1)}  •  CG ${pinnedFound.cgPts.toFixed(1)}  •  Raid ${pinnedFound.raidPts.toFixed(1)}`;
    ctx.fillText(truncateCanvasText(ctx, pDetail, pMaxW), pTextX, y + 76);

    y += stripH + 14;
  }

  y += 14;

  // Clan Summary Strip (3 boxes)
  const active = currentRows.filter(p => p.totalPts > 0);
  const avg = active.length > 0
    ? (active.reduce((sum, p) => sum + p.totalPts, 0) / active.length).toFixed(2)
    : '0.00';

  const statGap = 16;
  const statW = (innerW - statGap * 2) / 3;
  const stats = [
    { label: 'ACTIVE MEMBERS', value: `${active.length} / ${currentRows.length}` },
    { label: 'ELIGIBLE CONTENDERS', value: String(eligible.length) },
    { label: 'CLAN AVERAGE', value: `${avg} pts` }
  ];

  stats.forEach((st, i) => {
    const sx = innerX + i * (statW + statGap);
    drawRoundRectPath(ctx, sx, y, statW, 88, 20);
    ctx.fillStyle = palette.subCard;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.muted;
    ctx.font = '700 14px Inter, sans-serif';
    ctx.fillText(st.label, sx + 20, y + 18);

    ctx.fillStyle = palette.ink;
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.fillText(st.value, sx + 20, y + 44);
  });

  y += 116;
  ctx.fillStyle = palette.border;
  ctx.fillRect(innerX, y, innerW, 2);
  y += 28;

  // Footer with Website URL, Time Remaining & Scannable QR Code
  const qrBoxSize = 156;
  const qrX = innerX + innerW - qrBoxSize;
  const qrY = y - 4;

  ctx.textAlign = 'left';
  ctx.fillStyle = palette.ink;
  ctx.font = '700 24px Inter, sans-serif';
  ctx.fillText('Live Leaderboard & Breakdowns', innerX, y + 12);

  ctx.fillStyle = palette.muted;
  ctx.font = '500 19px Inter, sans-serif';
  ctx.fillText('Scan the QR code or visit the tracker:', innerX, y + 48);

  ctx.fillStyle = dark ? '#38BDF8' : '#2563EB';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(SITE_URL, innerX, y + 82);

  const stamp = new Date().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  const remainingStr = typeof getMonthRemainingShort === 'function' ? getMonthRemainingShort(currentTab) : '';
  const metaLine = remainingStr
    ? `Generated ${stamp} • ${remainingStr} • CWL excluded`
    : `Generated ${stamp} • CWL stars excluded`;
  ctx.fillStyle = palette.subtle;
  ctx.font = '500 16px Inter, sans-serif';
  ctx.fillText(truncateCanvasText(ctx, metaLine, innerW - qrBoxSize - 24), innerX, y + 118);

  // White QR container for guaranteed scannability in both themes
  drawRoundRectPath(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  if (typeof qrcode === 'function') {
    const qr = qrcode(0, 'M');
    qr.addData(SITE_URL);
    qr.make();
    const count = qr.getModuleCount();
    const qrPad = 14;
    const cell = (qrBoxSize - qrPad * 2) / count;
    ctx.fillStyle = '#18181B';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(
            Math.round(qrX + qrPad + c * cell),
            Math.round(qrY + qrPad + r * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#18181B';
    ctx.font = '700 18px Inter, sans-serif';
    ctx.fillText('QR', qrX + qrBoxSize / 2, qrY + qrBoxSize / 2 - 10);
  }
}

function openStandingsCardModal() {
  if (currentTab === 'Overview') return;
  const sub = document.getElementById('standingsCardSubtitle');
  if (sub) {
    const ended = typeof isMonthEnded === 'function' && isMonthEnded(currentTab);
    sub.textContent = `${currentTab} • ${ended ? 'Final Standings' : 'Live Preview'} • ${isDarkMode() ? 'Dark' : 'Light'} Theme`;
  }

  const pinnedWrap = document.getElementById('standingsIncludePinnedWrap');
  const pinnedDesc = document.getElementById('standingsIncludePinnedDesc');
  const pinned = getPinnedPlayer();
  const pinnedFound = pinned ? currentRows.find(p => isSamePlayer(p, pinned)) : null;

  if (pinnedWrap) {
    if (pinnedFound) {
      const eligible = [...currentRows]
        .filter(p => !p.isAlt)
        .sort((a, b) => b.totalPts - a.totalPts || b.warPts - a.warPts || a.name.localeCompare(b.name));
      const rankIdx = eligible.findIndex(p => isSamePlayer(p, pinnedFound));
      const rankLabel = pinnedFound.isAlt ? 'Alt' : `#${rankIdx + 1}`;
      pinnedWrap.classList.remove('hidden');
      if (pinnedDesc) {
        pinnedDesc.textContent = `${pinnedFound.name} (${rankLabel} • ${pinnedFound.totalPts.toFixed(2)} pts)`;
      }
    } else {
      pinnedWrap.classList.add('hidden');
    }
  }

  renderStandingsCardCanvas();
  openModalEl('standingsCardModal');
}

function downloadStandingsCardPng() {
  const canvas = document.getElementById('standingsCardCanvas');
  if (!canvas) return;
  const link = document.createElement('a');
  const slug = currentTab.replace(/\s+/g, '-');
  link.download = `mEtEorsClashed5-${slug}-Standings.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Downloaded Standings PNG!');
}

function copyStandingsCardPng() {
  const canvas = document.getElementById('standingsCardCanvas');
  if (!canvas) return;
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    showToast('Use Download PNG on this browser');
    return;
  }
  canvas.toBlob(async (blob) => {
    if (!blob) {
      showToast('Unable to generate image');
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('Copied Standings PNG!');
    } catch (e) {
      showToast('Clipboard blocked — use Download PNG');
    }
  }, 'image/png');
}