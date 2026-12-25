#!/usr/bin/env bash
# Checks the whole project and screenshots every screen.
#   bash tools/verify.sh [screenshotDir]
# Uses real `npm install` when the network allows it; otherwise falls back to
# globally installed React + Firebase stand-ins + Bun (cloud sessions without package access).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-/tmp/hb-shots}"
PREVIEW=/tmp/hb-preview
PORT=4199
G="$(npm root -g)"
cd "$ROOT"

step() { printf '\n▶ %s\n' "$1"; }

step "Research tools"
node tools/research-context.ts >/dev/null && echo "✓ research-context runs"

MODE=offline
if timeout 120 npm install --no-package-lock --no-audit --no-fund --loglevel=error >/dev/null 2>&1; then MODE=npm; fi
echo "dependency mode: $MODE"

if [ "$MODE" = npm ]; then
  step "Typecheck (web + server)"
  npm run typecheck
  step "Unit tests"
  npm test
  step "Production build"
  npm run build
  # The smoke test walks demo mode, which the production build doesn't start in: give it its own build.
  step "Demo build for the smoke test"
  rm -rf "$PREVIEW"
  VITE_DEMO=true NODE_ENV=development npm exec -w @hb/web -- vite build --mode development --outDir "$PREVIEW" --emptyOutDir --logLevel error
else
  step "Offline setup (global React, Firebase stand-ins)"
  mkdir -p node_modules/@hb
  ln -sfn "$G/react" node_modules/react
  ln -sfn "$G/react-dom" node_modules/react-dom
  ln -sfn ../../packages/shared node_modules/@hb/shared
  [ -e node_modules/firebase/package.json ] || { rm -rf node_modules/firebase; ln -sfn ../tools/stubs/firebase node_modules/firebase; }

  step "Bundle web app (Bun)"
  rm -rf "$PREVIEW" && mkdir -p "$PREVIEW"
  bun build apps/web/src/main.tsx --outdir "$PREVIEW" --target browser --external '/fonts/*' \
    --define 'import.meta.env.PROD=false' --define 'import.meta.env.VITE_DEMO="true"' >/dev/null
  bun build apps/web/src/sw.ts --outdir "$PREVIEW" --target browser >/dev/null
  cp -r apps/web/public/* "$PREVIEW/"
  cat > "$PREVIEW/index.html" <<'HTML'
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="/main.css"><title>preview</title></head><body><div id="root"></div><script type="module" src="/main.js"></script></body></html>
HTML
  echo "✓ web bundles"

  step "Bundle server (Bun, deps external)"
  bun build apps/server/src/index.ts --target node --outdir /tmp/hb-server-check \
    -e firebase-admin -e 'firebase-admin/*' -e hono -e 'hono/*' -e '@hono/*' -e croner -e web-push >/dev/null
  echo "✓ server bundles"

  step "Simulation tests (Bun)"
  bun test apps/web/src/lib/ 2>&1 | tail -3
fi

step "Smoke test + screenshots"
[ -e node_modules/playwright ] || ln -sfn "$G/playwright" node_modules/playwright
( cd "$PREVIEW" && python3 -m http.server "$PORT" >/dev/null 2>&1 ) &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
sleep 1
if [ "$MODE" = npm ]; then
  step "Opening the built app: speed, offline, new releases"
  node tools/opening.ts apps/web/dist "$OUT"
fi
step "Every screen in demo mode"
node tools/smoke.mjs "http://localhost:$PORT" "$OUT"
echo -e "\n✓ verify passed ($MODE)"
