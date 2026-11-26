# 100 Baggers Daily

Every morning at 9:00 you get a notification: Claude has researched one small company that could become a
**100-bagger** for your 10-stock portfolio. It explains the company in plain language, backs it with real numbers
(each one has an ⓘ explainer), and lets you **add it**, **keep researching it** (Claude digs into a new angle the next
day instead of picking a new stock), **watchlist** it, or **pass**.

## What's inside

```
packages/shared     Domain types shared by server and app (Report, Metric, Settings…)
apps/server         Node + TypeScript (Hono)
  research/         Claude prompts, web-search calls, JSON validation (zod), report assembly
  data/             Fundamentals provider interface + Financial Modeling Prep adapter, metric math + grading
  jobs/             Daily scheduler: research at 08:00, push at 09:00 (Asia/Jerusalem, configurable)
  push/             Web Push (VAPID)
  portfolio/        Add / swap / keep-researching / watchlist / pass rules
  store/            Store interface + JSON-file implementation (swap for Postgres by implementing Store)
  http/             REST API (/api/*) and static hosting of the PWA
apps/web            React 19 + TypeScript + Vite PWA
  app/              Hash router with View Transitions, app shell, tab bar
  api/              Typed client, demo backend (fictional company) used when no server answers
  charts/           Hand-built SVG charts with touch scrubbing + share-as-image
  features/         today · report (story / numbers / risks / deep dives) · decide · portfolio · simulate · history · setup
  lib/              glossary (ⓘ texts), simulation model, copy-overview builder, push helpers, formatting
  sw.ts             Service worker: offline shell, cached reports, push + notification click
```

## Features

- **Daily pick or deep dive** — if you chose *Keep researching*, the next morning Claude writes a new chapter on the same
  stock (management, moat, bear case, unit economics, valuation, latest filings) and adjusts the fit score.
- **Plain language everywhere**, professional numbers underneath: sales growth, free cash flow, return on capital,
  gross margin, cash minus debt, dilution, insider ownership, size, P/FCF, P/E — grouped as five questions
  (Is it growing? Does it make real money? Can it survive bad times? Is the price fair? Do the bosses have skin in the game?).
  Tap any number for what it means, what good looks like, why it matters for a 100-bagger, and what it means *for this company*.
- **Copy overview** — one tap copies a full Markdown brief (data, reasoning, risks, sources, and a prompt) to paste into another AI agent.
- **Share any chart** as a PNG via the native share sheet.
- **Simulator** — worst / mediocre / best case for the whole portfolio at 10 and 20 years. You set the starting amount,
  monthly additions, index-fund comparison and, per scenario, how many of the 10 stocks end up wiped out, flat, 5×, 20× or 100×.
- **PWA** — installable, works offline for reports already loaded, 9:00 push notification.

## Run locally

```bash
npm install
cp apps/server/.env.example apps/server/.env   # add ANTHROPIC_API_KEY (+ FMP_API_KEY recommended)
npm run vapid                                   # paste the two keys into .env
npm run dev                                     # server :8787, app :5173 (proxied /api)
npm run research:now -w @hb/server              # produce today's report immediately
```

With no server running, the app shows demo data for a fictional company so you can click through everything.

## Deploy (Railway, one service)

1. Create a service from this repo. Build: `npm install && npm run build`. Start: `npm start`.
2. Add a **volume** mounted at `/data` and set `DATA_DIR=/data`.
3. Set env vars from `apps/server/.env.example` (`ANTHROPIC_API_KEY`, `VAPID_*`, optional `FMP_API_KEY`, `APP_TOKEN`).
4. Open the URL on your phone → **Add to Home Screen** → open it → **Setup** → turn on the 9:00 notification.
   (On iPhone, web push only works from the home-screen app, iOS 16.4+.)

The server hosts the PWA itself, so the service worker and push share one origin.

## Notes

- Numbers come from Financial Modeling Prep when `FMP_API_KEY` is set; otherwise Claude gathers them with web search and
  each metric is labelled "web research — double-check".
- Model: `CLAUDE_MODEL` (default `claude-opus-5-5`). One report ≈ 2 Claude calls with up to 12 web searches each.
- Research, not financial advice. The app tracks decisions; it never places trades.
