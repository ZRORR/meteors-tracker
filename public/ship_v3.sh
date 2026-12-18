#!/usr/bin/env bash
# Usage (from your repo root in Cloud Shell): bash ship.sh
set -euo pipefail
BR="warmap-terrain-$(date +%Y%m%d%H%M)"
MAIN="$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null | sed 's@^origin/@@' || echo main)"

JS="$(git ls-files | grep -E '(^|/)clanboard\.js$' | head -1)"
[ -n "$JS" ] || { echo "clanboard.js not found in repo"; exit 1; }
echo "Using $JS, base branch $MAIN"

git checkout "$MAIN" && git pull --ff-only
git checkout -b "$BR"

python3 terrain_v3.py "$JS"
node --check "$JS"

# Bump cache-busting versions: clanboard.js?v=NN in html/js and -vNN cache names in service workers
bump() { perl -0pi -e "$1" "$2"; }
for f in $(git ls-files | grep -E '\.(html|js)$' | grep -v node_modules); do
  if grep -qE 'clanboard\.js\?v=[0-9]+' "$f"; then
    bump 's/(clanboard\.js\?v=)(\d+)/$1.($2+1)/ge' "$f"; echo "bumped asset version in $f"
  fi
done
for f in $(git ls-files | grep -iE '(sw|service-worker)\.js$'); do
  if grep -qE "v[0-9]+['\"\`]" "$f"; then
    bump "s/(CACHE[A-Z_]*\s*=\s*['\"\`][^'\"\`]*?v)(\d+)/\$1.(\$2+1)/ge" "$f"; echo "bumped SW cache in $f"
  fi
done

git --no-pager diff --stat
read -rp "Looks right? Commit, merge into $MAIN, push and deploy? [y/N] " ok
[ "$ok" = "y" ] || { echo "Stopped. Branch $BR has uncommitted changes."; exit 0; }

git add -A
git commit -m "War map: natural sand terrain, drop clan underline and arrow circle"
git checkout "$MAIN"
git merge --no-ff "$BR" -m "Merge $BR"
git push origin "$MAIN"

if [ -f firebase.json ]; then
  firebase deploy --only hosting
else
  echo "No firebase.json here; deploy step skipped."
fi
echo "Done. Hard refresh the site (Ctrl+Shift+R)."
