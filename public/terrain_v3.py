#!/usr/bin/env python3
"""War map terrain v3 (sand palette) + removes clan underline and arrow circle.
Works on the original clanboard.js or the one from my first patch.
Usage: python3 terrain_v3.py path/to/clanboard.js"""
import sys, re

path = sys.argv[1] if len(sys.argv) > 1 else "clanboard.js"
src = open(path, encoding="utf-8").read()
if "v3|${W}|" in src:
    print("Already on terrain v3, nothing to do."); sys.exit(0)

TERRAIN = r"""function drawWarTerrainDots() {
  const cv = document.getElementById('warTerrainCanvas');
  if (!cv) return;
  const W = Number(cv.dataset.w) || 820, H = Number(cv.dataset.h) || 760;
  const side = cv.dataset.side === 'opp' ? 'opp' : 'our';
  let pts = [];
  try { pts = JSON.parse(cv.dataset.pts || '[]'); } catch (e) {}
  const dark = typeof isDarkMode === 'function' && isDarkMode();
  const cKey = `v3|${W}|${H}|${dark ? 1 : 0}|${side}|${cv.dataset.pts || ''}`;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  const outCtx = cv.getContext('2d');
  if (!outCtx) return;

  if (_warTerrainCache.key === cKey && _warTerrainCache.canvas) {
    outCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    outCtx.drawImage(_warTerrainCache.canvas, 0, 0, W, H);
    return;
  }

  // Palette (sampled from the reference): sand tones only
  const HEX = ['#7b6149', '#987d5c', '#a98c67', '#c3a57a', '#d7b98c', '#e2c498', '#f3d6a9', '#fde5b9'];
  const PAL = HEX.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const lo = dark ? 0 : 2, hi = dark ? 4.2 : 7;
  const ramp = t => {
    const f = lo + Math.max(0, Math.min(1, t)) * (hi - lo);
    const i = Math.min(PAL.length - 2, Math.floor(f)), u = f - i;
    return [0, 1, 2].map(k => PAL[i][k] + (PAL[i + 1][k] - PAL[i][k]) * u);
  };
  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;

  const sc = 2, gw = Math.ceil(W / sc), gh = Math.ceil(H / sc);
  const elev = new Float32Array(gw * gh);
  const isOpp = side === 'opp';
  const nSeed = isOpp ? 137 : 42;

  // 1. Soft rolling heightfield, domain-warped so nothing looks gridded, with a dry wash and flat clearings
  for (let gy = 0; gy < gh; gy++) {
    const y = gy * sc, ny = (y / H) * 2 - 1;
    for (let gx = 0; gx < gw; gx++) {
      const x = gx * sc, nx = (x / W) * 2 - 1;
      const wx = x + (_fbm(x * 0.0042, y * 0.0042, nSeed + 5) - 0.5) * 150;
      const wy = y + (_fbm(x * 0.0042 + 9.1, y * 0.0042 + 3.7, nSeed + 9) - 0.5) * 150;
      let z = _fbm(wx * 0.0036, wy * 0.0036, nSeed);
      z = z * 0.8 + _valNoise(wx * 0.012, wy * 0.012, nSeed + 31) * 0.2;
      z = 0.5 + (z - 0.5) * 2.1;
      const rivX = isOpp
        ? (0.28 * Math.sin(ny * 2.6 + 0.5) - 0.12)
        : (-0.28 * Math.sin(ny * 2.6 + 0.2) + 0.14);
      z -= Math.exp(-Math.pow((nx - rivX) / 0.07, 2)) * 0.12;
      for (let i = 0; i < pts.length; i++) {
        const dBase = Math.hypot(x - pts[i][0], y - (pts[i][1] + 10));
        if (dBase < 66) {
          const w = Math.pow(1 - dBase / 66, 1.3) * 0.85;
          z = z * (1 - w) + 0.5 * w;
        }
      }
      elev[gy * gw + gx] = z;
    }
  }

  // 2. Hillshade mapped through the palette ramp (no hard lines or hatching)
  const off = document.createElement('canvas');
  off.width = gw; off.height = gh;
  const ctx = off.getContext('2d');
  const img = ctx.createImageData(gw, gh);
  const px = img.data;
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      const xl = gx > 0 ? idx - 1 : idx, xr = gx < gw - 1 ? idx + 1 : idx;
      const yu = gy > 0 ? idx - gw : idx, yd = gy < gh - 1 ? idx + gw : idx;
      const dzx = elev[xr] - elev[xl], dzy = elev[yd] - elev[yu];
      const nx3 = -dzx * 5, ny3 = -dzy * 5;
      const lam = (nx3 * -0.6 + ny3 * -0.6 + 0.53) / Math.hypot(nx3, ny3, 1);
      const shade = lam - 0.53;
      const x = gx * sc, y = gy * sc;
      const mottle = (_fbm(x * 0.021, y * 0.021, nSeed + 211) - 0.5) * 0.16;
      const grain = (((Math.imul(gx * 73856093 ^ gy * 19349663, 83492791) >>> 24) / 255) - 0.5) * 0.045;
      const t = (dark ? 0.36 : 0.5) + (elev[idx] - 0.5) * 0.4 + shade * 1.7 + mottle + grain;
      const c = ramp(t), p = idx * 4;
      px[p] = c[0]; px[p + 1] = c[1]; px[p + 2] = c[2]; px[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const hi2 = document.createElement('canvas');
  hi2.width = Math.round(W * dpr); hi2.height = Math.round(H * dpr);
  const hctx = hi2.getContext('2d');
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  hctx.imageSmoothingEnabled = true;
  hctx.imageSmoothingQuality = 'high';
  hctx.drawImage(off, 0, 0, W, H);

  // 3. Worn clearing under each base and a trodden trail between them
  pts.forEach(([bx, by]) => {
    const cy = by + 12;
    const g = hctx.createRadialGradient(bx, cy, 6, bx, cy, 58);
    g.addColorStop(0, rgba(dark ? '#d7b98c' : '#fde5b9', dark ? 0.26 : 0.4));
    g.addColorStop(0.6, rgba(dark ? '#d7b98c' : '#fde5b9', dark ? 0.1 : 0.15));
    g.addColorStop(1, rgba('#fde5b9', 0));
    hctx.fillStyle = g;
    hctx.beginPath(); hctx.ellipse(bx, cy, 58, 44, 0, 0, Math.PI * 2); hctx.fill();
  });
  if (pts.length > 2) {
    hctx.save();
    hctx.lineCap = 'round'; hctx.lineJoin = 'round';
    const trail = () => {
      hctx.beginPath();
      hctx.moveTo(pts[0][0], pts[0][1] + 10);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2 + 10;
        hctx.quadraticCurveTo(pts[i][0], pts[i][1] + 10, mx, my);
      }
      hctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1] + 10);
      hctx.stroke();
    };
    hctx.strokeStyle = rgba('#7b6149', 0.1); hctx.lineWidth = 6; trail();
    hctx.strokeStyle = rgba(dark ? '#d7b98c' : '#fde5b9', dark ? 0.22 : 0.34); hctx.lineWidth = 3.5; trail();
    hctx.restore();
  }

  hctx.save();
  hctx.font = 'italic 700 18px Georgia, serif';
  hctx.textAlign = 'center';
  hctx.fillStyle = dark ? rgba('#fde5b9', 0.14) : rgba('#7b6149', 0.3);
  hctx.fillText(isOpp ? 'Enemy Vanguard' : 'Ally Vanguard', W * 0.5, 118);
  if (H > 460) hctx.fillText('Core Line', W * 0.5, H * 0.54);
  if (H > 680) hctx.fillText('Lower Flank', W * 0.5, H - 140);
  hctx.restore();

  // 4. Pine stands: clustered by a density field, thick in the lowlands, bare on the ridges
  let sd = isOpp ? 3141 : 1492;
  const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const trees = [];
  const tries = Math.round((W * H) / 240);
  for (let i = 0; i < tries; i++) {
    const tx = 20 + rnd() * (W - 40), ty = 40 + rnd() * (H - 60);
    const fd = _fbm(tx * 0.0065 + 50, ty * 0.0065 + 20, nSeed + 400);
    const dens = Math.max(0, Math.min(1, (fd - 0.47) / 0.1));
    if (rnd() > dens * 0.9) continue;
    const gx = Math.min(gw - 1, Math.floor(tx / sc)), gy = Math.min(gh - 1, Math.floor(ty / sc));
    if (elev[gy * gw + gx] > 0.68) continue;
    if (pts.some(([bx, by]) => Math.hypot(bx - tx, (by + 10 - ty) * 1.25) < 60)) continue;
    trees.push({ x: tx, y: ty, s: 0.8 + rnd() * 0.55 });
  }
  trees.sort((a, b) => a.y - b.y);
  trees.forEach(t => {
    const s = t.s, h = 17 * s, w = 6.2 * s;
    hctx.fillStyle = rgba('#7b6149', dark ? 0.34 : 0.26);
    hctx.beginPath(); hctx.ellipse(t.x + 3 * s, t.y + 1.5 * s, 6 * s, 2.2 * s, 0, 0, Math.PI * 2); hctx.fill();
    hctx.fillStyle = '#7b6149';
    hctx.fillRect(t.x - 0.7 * s, t.y - 2 * s, 1.4 * s, 2.6 * s);
    [0, 1, 2].forEach(tier => {
      const by = t.y - (1.6 + tier * 4.6) * s, tw = w * (1 - tier * 0.22), th = h * (0.52 - tier * 0.04);
      hctx.fillStyle = '#7b6149';
      hctx.beginPath(); hctx.moveTo(t.x, by - th); hctx.lineTo(t.x + tw, by); hctx.lineTo(t.x, by + 1.2 * s); hctx.closePath(); hctx.fill();
      hctx.fillStyle = dark ? '#987d5c' : '#a98c67';
      hctx.beginPath(); hctx.moveTo(t.x, by - th); hctx.lineTo(t.x - tw, by); hctx.lineTo(t.x, by + 1.2 * s); hctx.closePath(); hctx.fill();
    });
  });

  const vig = hctx.createRadialGradient(W / 2, H / 2, W * 0.38, W / 2, H / 2, Math.max(W, H) * 0.74);
  vig.addColorStop(0, rgba('#7b6149', 0));
  vig.addColorStop(1, rgba('#7b6149', dark ? 0.42 : 0.3));
  hctx.fillStyle = vig; hctx.fillRect(0, 0, W, H);

  _warTerrainCache = { key: cKey, canvas: hi2 };
  outCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  outCtx.drawImage(hi2, 0, 0, W, H);
}
"""

def sub(old, new, count=1, optional=False):
    global src
    n = src.count(old)
    if n == 0 and optional:
        return
    if n != count:
        sys.exit(f"PATCH FAILED: expected {count} match(es), found {n} for:\n{old[:90]}...")
    src = src.replace(old, new)

# A. Undo my first patch's UI changes if present (labels, glass header, round arrows)
if "ensureWarMapStyles" in src:
    a = src.index("function ensureWarMapStyles() {")
    b = src.index("\n}\n\n", a) + 4
    src = src[:a] + src[b:]
    src = src.replace("  ensureWarMapStyles();\n", "")
sub('class="war-name-chip text-[11px] font-extrabold truncate max-w-full">',
    'class="text-[11px] font-extrabold war-land-label truncate max-w-full px-1">', optional=True)
sub('class="war-sub-chip text-[10px] font-mono font-bold leading-tight">${sub}',
    'class="text-[9.5px] font-mono font-bold war-land-label leading-tight">${sub}', optional=True)
sub(' whitespace-nowrap war-hud-glass">', ' whitespace-nowrap">', optional=True)
sub("war-nav-btn active:scale-95 transition-colors",
    "p-2 war-land-label opacity-85 hover:opacity-100 hover:scale-125 active:scale-95 transition-all", count=2, optional=True)

# B. No underline/border on the active clan name
sub("font-black underline decoration-emerald-400 decoration-2 underline-offset-4", "font-black")
sub("font-black underline decoration-rose-400 decoration-2 underline-offset-4", "font-black")

# C. Swap the terrain renderer
a = src.index("function drawWarTerrainDots() {")
b = src.index("\nfunction ", a + 10)
src = src[:a] + TERRAIN.strip("\n") + "\n" + src[b:]

open(path, "w", encoding="utf-8").write(src)
print("Patched", path)
