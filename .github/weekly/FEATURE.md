# Week of 2026-12-04 — feature plan

## Current feature: The 100-bagger course

### Problem & job to be done
*"When I open a company's research and see 'return on capital 27%' or 'two engines', I want to understand the
handful of ideas the whole method rests on, so I can judge a pick myself instead of trusting a score."*

### Evidence from the current app
- Everything a beginner can learn is **reference** material: the 4-page intro tour (once), ⓘ sheets, and a 27-word
  glossary ("Investing words"). Nothing teaches the ideas *in order*, and nothing checks that they landed.
- The glossary is reachable only from Setup and from ⓘ sheets — a beginner has no "start here".
- The research leans on ideas (small size, compounding, the two engines, return on capital, free cash flow, owners,
  price, holding through drops) that each need a few minutes of context before the numbers mean anything.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **The 100-bagger course** — short lessons + one check question each, linked to real screens | 10 | 2 | 0.8 | 3 | **5.3** |
| "Thinking of selling?" guided flow in a holding (panic-drop help) | 5 | 2 | 0.7 | 2 | 3.5 |
| Portfolio performance in money (buy price, gain vs index) | 6 | 2 | 0.4 | 4 | 1.2 — no live price feed yet |
| Weekly recap notification ("what changed in your 10") | 6 | 1 | 0.5 | 3 | 1.0 — needs pipeline changes |

### The experience
1. **Learn** (from Setup → "Learn: a short course & investing words"; later also from Today) opens with the course
   card: *Start here / Keep going / Course complete*, `done/total`, a progress bar, and the lessons with their state
   (done ✓ · Next · minutes).
2. A **lesson** is full-screen (no tab bar — one job at a time): a segmented progress bar, 3 short pages (title,
   a number "figure" like `$100 → $10,000` or `40× × 2.5× = 100×`, a few plain sentences, optional checklist,
   "More about <word>" into Investing words).
3. **Quick check**: one question, 3 answers. A wrong answer explains why and asks for another try (no penalty,
   no scores shown); the right answer explains why it's right. "Finish lesson" unlocks only after the right answer.
4. **Done**: what to remember (one sentence), "Try it on a real stock" (deep link into the app), and the next lesson.
- States: unknown lesson link → friendly "couldn't find that lesson" with a way back; progress survives reload;
  retakes keep the first finish date. Works the same in demo mode.

### Success signal
- ≥ 40% of new users finish lesson 1 in their first week; ≥ 25% finish the whole course.
- First-try right answers ≥ 60% per lesson (lower = the lesson needs rewriting).
- Users who finished the course open "Full research" more often than those who didn't.

### Milestones (one run each)
- [x] M1 — Lesson engine + player screen, course card on Learn, lessons 1–3 (what a 100-bagger is, the two engines,
      does it make real money), progress saved on the device, tests, smoke test.
- [x] M2 — Lessons 4–6 (bosses with skin in the game & surviving bad times; the price you pay; holding through the
      drops & when to actually sell). "Try it" opens the exact place (today's report → Numbers / Story tab).
- [x] M3 — Bring it to people: a "Next lesson · 2 min" card on Today for people who haven't finished; progress saved
      to the account (`users/{uid}/…`, already allowed by the rules) so it follows them across devices.
- [x] M4 — Polish: copy review against the research guide, a11y pass (screen reader, keyboard, 200% zoom),
      motion, empty/complete states, final screenshots.

### Non-goals
Streaks, points, leaderboards or anything that rewards time-in-app; advice on what to buy; video.

### References
Mobbin was unavailable on every run so far (the account needs a paid plan). Patterns drawn from well-known apps instead:
Duolingo (one idea per page, segmented progress, instant right/wrong feedback, "continue" as the single primary
action), Robinhood Learn & Public's "Learn" (short finance lessons in plain words), Coinbase Learn (a check question
after each lesson). Adapted to the app's dark, calm style — no confetti, no gamified scores.

## Log
- 2026-12-04 — M1: course engine, lesson player, course card on Learn, lessons 1–3, tests + smoke. Next: M2 lessons 4–6 and precise "try it" links.
- 2026-12-05 — M2: lessons 4–6 (owners who last, the price you pay, holding through the drops); every "Try it" now opens the exact spot (today's pick → Numbers/Story with the numbers pointed out, or Simulate → bumpy road) via `#/report/<id>/<tab>/<focus>` and `#/simulate/road`; routes split into a pure, tested `routes.ts`. Next: M3 "Next lesson" card on Today + progress saved to the account.
- 2026-12-06 — M3: "Next lesson" card on Today (Start here → Keep learning · n of 6, one primary action, "Not now" hides it 3 days, gone once the course is done); progress now syncs to the account at `users/{uid}/learn/course` (merge-only, earliest finish wins; a different account on the same device starts from its own progress; works offline) — no rules change needed. Tests for merge/sync/snooze + smoke steps. Next: M4 polish (copy review, a11y at 200% zoom/screen reader, final shots).
- 2026-12-06 — M4 (feature complete): a real "course complete" moment — the last lesson's done page says so and shows the whole course in 6 lines, and the finished course card keeps it as "All 6 ideas on one page"; after a lesson, "Next lesson" skips ones already done; screen readers hear figures as sentences ("26% growth a year for 20 years becomes ≈100× bigger") and the lesson count as words; no sideways scrolling at 320px / 200% zoom (smoke-checked on every page of every lesson), smaller figures on narrow screens; copy fix (the compounding figure no longer reads as a multiplication); readable answers after a right pick, hover states, a quick check-mark pop and feedback fade (off with reduced motion); fixed a console error when tapping between screens quickly (skipped view transitions). Next: pick the week's next feature.
