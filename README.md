# 100 Baggers Daily

Every morning at 9:00 you get a notification: Claude has researched one small company that could become a
**100-bagger** for your 10-stock portfolio. It explains the company in plain language, backs it with real numbers
(each one has an ⓘ explainer), and lets you **add it**, **keep researching it** (Claude digs into a new angle the next
day instead of picking a new stock), **watchlist** it, or **pass**.

## How it works

```
07:13  Scheduled Claude session  ──  researches (web search), writes research/drafts/<date>.json
                                     node tools/build-research.ts <date>  → research/<date>.json
                                     git push
       Railway redeploys         ──  server loads new research/*.json into Firestore on boot
09:00  Server cron               ──  web push to every signed-in device
       PWA                       ──  Google sign-in, reads reports from Firestore, per-user portfolio
```

No Claude API key: the research is done by a scheduled Claude session (see `research/GUIDE.md`).

```
packages/shared     Types, metric grading, research draft format + validation (dependency-free)
tools/              build-research.ts, research-context.ts — run with plain `node`
research/           GUIDE.md, drafts/, and one JSON drop per day
apps/server         Hono on Railway: serves the PWA, ingests research into Firestore, 9:00 push,
                    public /api/public/queue (stocks users asked to keep researching), auth proxy
apps/web            React 19 + Vite PWA: Firebase Auth (Google), Firestore, charts, simulator
firestore.rules     Reports read-only; each user owns users/{uid}/**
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

## Setup

1. Firebase: enable Google sign-in, create Firestore, publish `firestore.rules`, add the Railway domain to
   Authorized domains, and add `https://<railway-domain>/__/auth/handler` to the OAuth client's redirect URIs.
2. Railway variables: `FIREBASE_SERVICE_ACCOUNT` (service account JSON), `FIREBASE_WEB_CONFIG` (web config JSON),
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
3. Each push to `main` redeploys; new research drops are loaded on boot.

## Notes

- Numbers come from Claude's web research of filings and are marked "double-check before acting".
- Research, not financial advice. The app tracks decisions; it never places trades.
