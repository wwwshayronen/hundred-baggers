# 100 Baggers Daily — guide for Claude

A PWA where Claude researches small companies that could become 100-baggers. Users are **not** experienced
investors: everything is plain language, with professional numbers underneath and an ⓘ explainer on every number.

## Architecture
- `packages/shared` — types (`Report`, `Metric`, `ResearchSettings`…), metric grading, research draft format + validation. Dependency-free.
- `apps/web` — React 19 + Vite PWA. `src/features/*` screens, `src/charts` (hand-built SVG), `src/ui` primitives,
  `src/lib` (glossary, simulation, overview, push, install), `src/api` (`firestoreApi` + `demoApi` behind one `Api` interface),
  `src/firebase` (runtime config from the server, Google sign-in). Styles: `src/styles/{tokens,base,components}.css`.
- `apps/server` — Hono on Railway: serves the PWA, `/api/public/config`, `/api/public/queue`, ingests `research/*.json`
  into Firestore on boot, fans out each user's daily feed, sends the 9:00 web push.
- Opening the app: every screen except Today is its own file (`src/app/lazyScreen.tsx`), so import screens only through `App.tsx`. The build compresses files and
  gives the service worker its file list (`vite.config.ts`, `src/sw.ts`); `apps/server/src/http/staticFiles.ts` sends them. `tools/opening.ts` checks all of it.
- `research/` — daily drops written by the scheduled research run (see `research/GUIDE.md`). **Never edit existing drops.**
- `firestore.rules` — reports read-only; users own `users/{uid}/**`. If you change data shapes, update the rules and say so
  in the PR (Shay publishes them by hand).

## Product principles
- Plain words for a non-investor; no jargon without an instant explanation. Honest about risk; never hype.
- Dark, calm, fintech look (tokens in `tokens.css`: accent `#2EE59D`, surfaces `#0E1513`/`#141E1B`). Inter, tabular numbers.
- Mobile first (390px). Touch targets ≥ 44px. Respect `prefers-reduced-motion`. Real `<button>`/`<a>`, labels on inputs.
- Every screen must keep working in **demo mode** (`demoApi`) — it is also how changes are checked.
- It's research, not advice: the app never trades.

## How to check a change
`bash tools/verify.sh /tmp/hb-shots` — research tools, typecheck/tests/build when packages can be installed, otherwise
Bun bundles with Firebase stand-ins; then a phone-sized smoke test of every screen in demo mode with screenshots.
It must print `✓ verify passed`. Look at the screenshots of the screens you changed before committing.

## Deploying
Railway doesn't always deploy on push. After merging to `main`, call the Railway connector's `connect-service-source`
(projectId `22a00487-f61a-495e-9b39-3fde2edf9e7e`, serviceId `1f32e0ee-a9ed-4e2b-9cfa-d96c244fb7e2`,
repo `wwwshayronen/hundred-baggers`, branch `main`) and check `list-deployments` shows SUCCESS.
Live app: https://app-production-0cd11627.up.railway.app

Commits: author `Shay Ronen <shayronen138@gmail.com>`.
