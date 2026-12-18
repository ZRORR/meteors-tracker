#!/usr/bin/env python3
"""Polish the war map in clanboard.js. Usage: python3 polish_warmap.py path/to/clanboard.js"""
import sys, re

path = sys.argv[1] if len(sys.argv) > 1 else "clanboard.js"
src = open(path, encoding="utf-8").read()
if "ensureWarMapStyles" in src:
    print("Already patched, nothing to do."); sys.exit(0)

def sub(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit(f"PATCH FAILED: expected {count} match(es), found {n} for:\n{old[:90]}...")
    src = src.replace(old, new)

# 1. Bust the cached terrain bitmap so the new look renders
sub("const cKey = `${W}|", "const cKey = `v2|${W}|")

# 2. Calmer terrain: softer grain, relief and hachures so bases stand out
sub("* (dark ? 16 : 20);", "* (dark ? 8 : 11);")
sub("const sFac = shade * (dark ? 115 : 165);", "const sFac = shade * (dark ? 92 : 135);")
sub("if (dark) { r -= 24 * hInk; g -= 21 * hInk; b -= 18 * hInk; }\n              else { r -= 58 * hInk; g -= 50 * hInk; b -= 38 * hInk; }",
    "if (dark) { r -= 10 * hInk; g -= 9 * hInk; b -= 8 * hInk; }\n              else { r -= 28 * hInk; g -= 24 * hInk; b -= 18 * hInk; }")

# 3. Clearing plate under each base + smooth path instead of jagged dashed line
old_path = src[src.index("  if (pts.length > 1) {\n    hctx.save();\n    hctx.strokeStyle = dark ? 'rgba(240,224,192,0.28)'"):]
old_path = old_path[:old_path.index("  }\n", old_path.index("hctx.stroke();")) + 4]
new_path = """  pts.forEach(([px0, py0]) => {
    const cy0 = py0 + 12;
    const g = hctx.createRadialGradient(px0, cy0, 4, px0, cy0, 52);
    g.addColorStop(0, dark ? 'rgba(255,238,205,0.20)' : 'rgba(255,250,235,0.45)');
    g.addColorStop(0.65, dark ? 'rgba(255,238,205,0.07)' : 'rgba(255,250,235,0.16)');
    g.addColorStop(1, 'rgba(255,238,205,0)');
    hctx.fillStyle = g;
    hctx.beginPath(); hctx.ellipse(px0, cy0, 52, 40, 0, 0, Math.PI * 2); hctx.fill();
    hctx.strokeStyle = dark ? 'rgba(255,238,205,0.13)' : 'rgba(84,60,34,0.18)';
    hctx.lineWidth = 1;
    hctx.beginPath(); hctx.ellipse(px0, cy0, 40, 28, 0, 0, Math.PI * 2); hctx.stroke();
  });
  if (pts.length > 2) {
    hctx.save();
    hctx.strokeStyle = dark ? 'rgba(240,224,192,0.20)' : 'rgba(84,60,34,0.30)';
    hctx.lineWidth = 1.4; hctx.setLineDash([3, 7]); hctx.lineCap = 'round';
    hctx.beginPath();
    hctx.moveTo(pts[0][0], pts[0][1] + 8);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2 + 8;
      hctx.quadraticCurveTo(pts[i][0], pts[i][1] + 8, mx, my);
    }
    hctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1] + 8);
    hctx.stroke();
    hctx.restore();
  }
"""
sub(old_path, new_path)

# 4. Readable labels: chips behind the name and the stat line
sub('class="text-[11px] font-extrabold war-land-label truncate max-w-full px-1">',
    'class="war-name-chip text-[11px] font-extrabold truncate max-w-full">')
sub('class="text-[9.5px] font-mono font-bold war-land-label leading-tight">${sub}',
    'class="war-sub-chip text-[10px] font-mono font-bold leading-tight">${sub}')

# 5. Glass header + round nav buttons
sub('z-20 flex items-center gap-2.5 text-[11px] whitespace-nowrap">',
    'z-20 flex items-center gap-2.5 text-[11px] whitespace-nowrap war-hud-glass">')
sub("p-2 war-land-label opacity-85 hover:opacity-100 hover:scale-125 active:scale-95 transition-all",
    "war-nav-btn active:scale-95 transition-colors", count=2)

# 6. Styles injected from JS so no CSS file needs touching
styles = r'''function ensureWarMapStyles() {
  if (document.getElementById('warMapPolishCss')) return;
  const st = document.createElement('style');
  st.id = 'warMapPolishCss';
  st.textContent = `
.war-name-chip{padding:1px 8px;border-radius:999px;background:rgba(10,12,14,.64);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.09);color:#f4f1ea;line-height:1.55;text-shadow:none}
.war-sub-chip{margin-top:3px;padding:0 6px;border-radius:6px;background:rgba(10,12,14,.5);color:#e9e5db;text-shadow:none}
.war-base-node{transition:filter .15s ease}
.war-base-node:hover{filter:brightness(1.12)}
.war-base-node:hover .war-name-chip{background:rgba(10,12,14,.85);border-color:rgba(255,255,255,.24)}
.war-base-node .war-base-ring{position:absolute;inset:-5px;border-radius:50%;border:2px solid #fbbf24;box-shadow:0 0 0 4px rgba(251,191,36,.16),0 0 18px rgba(251,191,36,.45);pointer-events:none}
.war-hud-glass{padding:6px 16px;border-radius:999px;background:rgba(10,12,14,.6);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.1);box-shadow:0 4px 18px rgba(0,0,0,.35)}
.war-nav-btn{width:38px;height:38px;padding:0!important;border-radius:999px;display:flex;align-items:center;justify-content:center;background:rgba(10,12,14,.55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.12);color:#fff}
.war-nav-btn:hover{background:rgba(10,12,14,.82)}
.war-nav-btn svg{width:18px;height:18px}
.war-nav-btn:focus-visible,.war-hud-glass button:focus-visible{outline:2px solid #fbbf24;outline-offset:2px}
`;
  document.head.appendChild(st);
}

'''
sub("function renderWarBattlefield(d, all, list, isPrep, wt, lim) {\n",
    styles + "function renderWarBattlefield(d, all, list, isPrep, wt, lim) {\n  ensureWarMapStyles();\n")

open(path, "w", encoding="utf-8").write(src)
print("Patched", path)
