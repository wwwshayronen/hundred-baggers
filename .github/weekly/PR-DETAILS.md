# Older entries: milestone detail

Moved here from the PR description (GitHub's length limit).

## "Practice with real research" — learn to read the numbers by doing *(new · 4 of 4 milestones — feature complete)*
- [x] M1 — question logic + tests, full-screen practice round, results that open the research, Learn card
- [x] M2 — checklist + two-engine questions, rounds lean on your misses, "Practice what you missed"
- [x] M3 — follows your account (rounds, the skills you miss, what you've practised — merged across devices so nothing played is lost); once you've finished the course, Today offers *Can you read NWND's numbers?* — it says what it will ask about, opens with 2–3 questions on today's pick (tagged *Today's pick*), and the results say how you did on it with a link to its research. Once per pick; *Not now* hides it for that pick
- [x] M4 — polish: each missed question on the results says what you answered (*You said Weak*, *You picked TIDE*, *You picked a reason it could win*) above the rule of thumb; play with the keyboard (A/B/C or 1/2/3, Enter for next; a small hint shows on desktop only); screen readers hear “Question 2 of 5:” and only the verdict is read out; no animation with reduced motion; clearer copy

## "Your money plan" — ready? how much? your rules *(new · 4 of 4 milestones — feature complete)*
- [x] M1 — readiness → amount → your plan & rules, saved on the device; shown on My 10; Setup entry
- [x] M2 — the plan where decisions happen: Add sheet ends with *Your plan: about $500 in NWND* (stock 7 of 10 · what stays set aside; a swap says "move about $500 from X to NWND"; a "not yet" plan gently names the first safety step; no plan → "How much to put in?"); How to buy step 2 becomes *Put in about $500 — your plan*; the Simulator starts from your plan and offers **Use my plan** / shows *From your money plan*; the sell check's "I need the money" shows what you told the plan about your safety cushion
- [x] M3 — follows you: the plan is saved to your account and is the same on every device you sign in to (the copy changed last wins; a different account on the same phone never sees yours). Today shows one next-step card: once you've started (a lesson done or a stock in your 10) and have no plan, *How much should go into each stock?* ("Not now" hides it for good); a "not yet" plan gets *Ready now?* 30 days later with the steps you said came first → **Update my answers** (pre-filled, "Anything changed?") or **Not yet** (asks again in 30 days)
- [x] M4 — polish: copy review (the debt question is now *Are you free of expensive debt?* so "Yes" is never ambiguous; verdicts speak from your own answers instead of telling you what to do); the honest math adds *If it halves · common, even for winners*; amounts too small to split ten ways and unreadable monthly amounts are caught instead of silently becoming $1 / $0; fields announce problems to screen readers; quick amounts read $1K $5K $10K $25K; Enter moves on; checked at 320px. **Feature complete.**

## "Ask Claude" — deep dives that answer *your* question
- [x] M1 — the question sheet (covered angles marked, keyboard radios, sticky action), "Tomorrow's deep dive: …" with **Change** on Your call and on Today; saved on your decision; the research queue now counts questions per stock (counts only — no user ids) and the research guide answers the most-asked one first
- [x] M2 — every deep dive now carries the question it answers and a **short answer** (1–2 sentences, checked by the research build), shown before the detail on the Deep dives tab and on Today; once a dive answers your question it stops counting in the research queue and Your call stops saying "tomorrow: …"; the research context lists which angles each stock hasn't had yet
- [x] M3 — make it yours: once a dive answers you, Your call shows *Your question · answered today* with the short answer, **Read the dive** and **Ask another**, then "Ready to decide?" right above Add / Watchlist / Pass; the dive says **You asked** (Deep dives tab and Today); the Ready-to-decide card shows as soon as your question is answered. Demo: "skip to tomorrow's deep dive" on Today answers NWND's question
- [x] M4 — sharper questions from the stock's own research: the sheet opens with **NWND's plan** — each "must go right" item as *Still on track: Fuel cards reach 20% of sales by 2030?* — then the six general questions under **Any company**. The daily run checks that one item against the latest results and answers on track / behind / too early, with the number. The question is quoted everywhere it shows (Your call, Today, "You asked"); once checked, it says "Checked on Dec 9 — ask again for an update". **Feature complete.**

## The 100-bagger course
- [x] M1 — lesson player, course card with progress, lessons 1–3 (what a 100-bagger is · the two engines · does it make real money)
- [x] M2 — lessons 4–6 (owners who last · the price you pay · holding through the drops) + every "Try it" opens the exact spot: today's pick → Numbers/Story with the numbers the lesson talked about outlined, or Simulate → the bumpy road
- [x] M3 — "Next lesson" card on Today (start here → keep learning, "Not now" hides it for 3 days, disappears once the course is done); progress saved to your account so it follows you across devices
- [x] M4 — polish & accessibility: a real "course complete" moment with the whole course in 6 lines (kept on the course card as a cheat sheet), "Next lesson" skips lessons already done, figures read as sentences by screen readers, no sideways scrolling at 200% zoom / 320px, copy review. **Feature complete.**

## "Thinking of selling?" — a calm check before you sell
- [x] M1 — the full flow (7 reasons, guidance per reason, story check inside, links to the bumpy road / lesson 6 / Numbers / Compare, keep or sell with a "why I sold" note), opened from a holding at `#/sell/<slot>`; tests + smoke incl. 320px
- [x] M2 — remember it: "Sold" on History, the watchlist and the report (when, after how long, why — buy back still one tap); every "kept it" is saved on the holding, listed in its sheet, and the next sell check opens with "You were here on Nov 13 too… and kept it"
- [x] M3 — sharper per reason: "something changed" ticks which of the research's "rethink if" items actually happened (and says plainly when that's the method's own sell signal); "a better idea" picks the other stock and opens Compare with both; "need the money" adds **sell only part — keep it in my 10**. The check also picks up where you left it after a side trip to Compare or a lesson.
- [x] M4 — polish & accessibility: "Your call" opens with a short recap of what you just looked at (your reason · how the method sees it · what you ticked or the stock you'd swap to); the reason and call lists work with arrow keys like real radio buttons; screen readers hear "Step 2 of 3: think it through"; copy no longer overclaims ("many of the biggest winners fell by half", matching lesson 6); checked at 320px with wide text spacing. **Feature complete.**

## "Money words, in plain words" — tap any finance word in the research *(new · 5 of 5 milestones — feature complete)*
**What you get:** Claude's research sentences use words like *backlog*, *free cash flow*, *OTCQX*, *dilution*, *accounting controls* with nothing next to them. Now, in a report, the first time a money word appears in a card it gets a quiet dotted underline (Story, checklist notes, Numbers verdicts, Risks, deep dives). Tap it (or press Enter) for its meaning in everyday words, the exact sentence from this stock's research with the word picked out, why it matters, and **See NWND's number** / **More in Investing words**. ~45 words, picked from what the 17 research drops actually use. No AI at read time, no pipeline or rules change. **Made yours (M2):** every word you open is kept in **Learn → Words you looked up** with the sentence you met it in; **I know this word** stops underlining it (undo right there, or later in Learn); a one-time hint on your first report says dotted words can be tapped. Saved on the device and in your account (`users/{uid}/learn/words` — inside the existing `users/{uid}/**` rule, nothing to publish).

- [x] M1 — shared dictionary + matcher (+10 tests), underlines in the report, the word sheet, smoke
- [x] M2 — *Words you looked up* on Learn (saved to the account), "I know this word", a first-time hint (+7 tests)
- [x] M3 — also in the deep-dive card on Today and every tip answer (Today, tip screen, Your tips); the sheet names where the sentence came from; Escape closes only the sheet and focus returns to the word (+1 test). Kept out on purpose: Today's pick card (it's one big link — the words are one tap away in the report) and Compare (no research sentences; every number has its ⓘ)
- [x] M4 — **Do you remember?** — a quick round on the words you looked up (from Learn → Words you looked up, once you have 3+): each word asked by its meaning or by the very sentence you met it in with the word blanked out; after answering you see the meaning / your sentence and what the word you picked really means; missed words come back first next round; right twice in a row → *I know this word* right there; the Learn card says *Last time: 3 of 4 remembered · 1 to look at again*. Saved with your words in your account (no rules change)
- [x] M5 — polish: every money word checked against every sentence in the 17 research drops — look-alikes no longer light up (*"insiders own about a quarter"* is a fraction, not three months; also *"the outlook for hydrogen"*, *"a proxy for"*, *"acquire new customers"*, *"the stakes are high"*), meanings re-read so nothing reads as advice (+3 tests). Every bottom sheet in the app is now a real modal for keyboards and screen readers (focus moves to its title, Tab stays inside, the page behind is inert, focus returns to the word); sheets slide in faster and calmer (220ms, no bounce; none with reduced motion); a word keeps its own name for screen readers

**M5 — the polished sheet → the same sheet at 200% zoom (320px):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m5-sheet.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m5-zoom.png?raw=true" width="220">

**M4 — the entry on Learn → a question (by meaning, then the sentence you met it in) → results with "I know this word" after 2 in a row:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m4-entry.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m4-question.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m4-results.png?raw=true" width="220">

**M3 — a deep dive on Today → a tip answer with "selling new shares" underlined → its sheet ("In Claude's answer on Zephyr Hydrogen", no number link since there's no research behind it):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m3-dive-today.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m3-tip-answer.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m3-tip-sheet.png?raw=true" width="220">

**M2 — the first-time hint → "I know this word" (undo right there) → Learn's Words you looked up:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m2-hint.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m2-know.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m2-learn.png?raw=true" width="220">

**M1 — underlined words in the story → tap "free cash flow":** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m1-story.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/plain-words/m1-sheet.png?raw=true" width="260">

## Thinking of selling? — more screenshots (moved from the PR description, 25 Dec)

**Recap at your call (M4):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-recap.png?raw=true" width="260">

**Remembering the call (M2):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-kept-sheet.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-why-kept-before.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-history.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-report.png?raw=true" width="260">

**Sharper per reason (M3):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-changed.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-swap.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/sell-check/sell-part.png?raw=true" width="260">

## "Listen to the research" (moved from the PR description, 26 Dec)
- [x] M1 — shared `listen` script (parts, plain-spoken numbers, sentence split, minutes) + 13 tests; one sentence per utterance so long text never cuts out; report button + docked player; smoke with a stand-in voice (parts, caption, pause/resume, next, speed, end, error, 320px, stops on leave)
- [x] M2 — **Listen** under Today's pick too; **Listen to this dive** on every deep dive (Deep dives tab and Today's dive cards: the question, the short answer, what Claude looked at and found, how it moved the fit — *About 2 min*); **Carry on listening** *From The 100× fit · about 2 min left* + *Start over*, kept on this device (Today's pick and its report share one place; finishing forgets it); one voice at a time — starting another player stops the first and keeps its place. +6 tests, smoke
- [x] M3 — **Show me** in the report's player points out the exact line being read (the story, each graded question on Numbers, each risk / must-go-right / sell-signal on Risks, the latest dive), switching tab while the voice keeps reading, and lands it above the player; **Voice** → *Choose a voice* (your phone's usual voice, then its English voices with plain accents — *Daniel · British English*; picking one while reading restarts the sentence in it; kept on this device); the lock screen shows *TIDE · What could go wrong* with play/pause/skip where the browser supports it. +10 tests, smoke
- [x] M4 — Polish: **read-along caption** — the sentence being read is never cut off with "…" any more (1 in 4 real sentences were): words already said in white, the one being said in green, a long sentence scrolls inside the caption to keep the voice in view; **spoken numbers checked against every real report** — money ranges say the currency once (*22 to 24 million pounds*, was *22 pounds to 24 million*), *130+* → *130 or more*, slashes read as words, names keep their capitals in lists (*Third, Houston…*); **200% zoom** — nothing spills out of the player, every button 44px; **Stop** puts focus back on the button that started it. +7 tests, smoke

**M1 — the start button → the player reading → when the phone's voice won't start:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-start.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-player.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-error.png?raw=true" width="220">

**M2 — Carry on listening on Today (with Start over) → a deep dive read on its own:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-carry-on.png?raw=true" width="240"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-dive.png?raw=true" width="240">

**M3 — Show me (switches to Risks and lights the line being read) → choosing a voice → 320px:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-show.png?raw=true" width="240"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-voices.png?raw=true" width="240"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-show-320.png?raw=true" width="200">

**M4 — before: long sentences cut off with "…" → after: the caption reads along → 200% zoom:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-caption-before.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-readalong.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/listen/listen-zoom.png?raw=true" width="200">

*Also this run:* fixed a timing race in the smoke test's course-card check (it sometimes failed before the card had drawn).

## "Find by what matters to you" (moved from the PR description, 26 Dec)
- [x] M1 — shared `findTraits` + 10 tests, the `#/find` screen (starting points, chips with counts, live results + near misses, explainer, loading / error / empty, sticky *See the 2 companies* while results are out of sight), History entry, smoke
- [x] M2 — on every report, under the checklist: **What you look for** (*Has 1 of the 3 things you look for*, ✓ / ? / ✕ per trait, from your last picks on Find) and **Companies like this** (the researched companies sharing most of its traits, *Find more like this*); *Use what you learned* when you finish the course; shared helpers + 5 tests, smoke
- [x] M3 — **What you look for**, saved on purpose: Find's results ask *Look for these on every report?* → **Save** (→ *Saved as what you look for* · *Stop using*; another set asks *Make these what you look for? Instead of …*), so exploring never changes it; **Yours** on Find's start; saved to your account (newest wins across devices); **Today's pick** now says *Has all 3 things you look for* with ✓ / ? / ✕ marks. Shared `lookFor` + sync, 7 tests, smoke. Writes `users/{uid}/find/lookFor` — inside the existing `users/{uid}/**` rule, nothing to publish
- [x] M4 — polish: a starting point with no match says *None yet*; counts read as sentences; only the results headline is announced on each tap (not the whole list); **Reading the marks** (✓ / ? / ✕) in *What these mean*; *Easy to buy* says it's about buying, not quality; saved bar's *Stop using* moved under its text; calm row fade (off with reduced motion); 200% zoom; 2 tests + smoke

**M1 — the entry on History → starting points and trait chips → a starting point's results (matches, then close ones) → what each trait means:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-history-entry.png?raw=true" width="200"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-start.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-results.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-help.png?raw=true" width="220">

**M4 — polish: *None yet* on an empty starting point → Reading the marks → the saved bar:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m4-start.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m4-legend.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m4-saved.png?raw=true" width="220">

**M3 — the save offer on Find's results → Yours on Find's start → Today's pick says how it matches:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m3-save.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m3-yours.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m3-today.png?raw=true" width="200">

**M2 — on a report: all of what you look for + companies like this → a partial match (TIDE) → finishing the course leads to Find:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/find-report-like.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/find-report-partial.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/find-course-entry.png?raw=true" width="200">

## "What does 7.8 mean?" (moved from the PR description, 27 Dec)
- [x] M1 — shared `fitExplain` logic + 16 tests, the ring button and sheet on the report, smoke
- [x] M2 — the same wherever the score shows: Today's pick, Compare (why one fits better), My 10's average, History; an Investing words entry
- [x] M3 — what would change it (must-go-right / rethink-if as "could go up if… / down if…"), a practice question on reading the score
- [x] M4 — polish (copy, a11y, motion, 200% zoom, final shots)

## "Practice with real research" — learn to read the numbers by doing *(new · 4 of 4 milestones — feature complete)* — more screenshots
**Practice on today's pick (M3):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/practice-today-card.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/practice-today-question.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/practice-today-results.png?raw=true" width="260">

**Smarter rounds (M2):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/m2-checklist.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/m2-engines.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/m2-results-misses.png?raw=true" width="260">

**First rounds (M1):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/practice-answer.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/practice-pair.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/practice-results.png?raw=true" width="260">

## "Your money plan" — ready? how much? your rules *(new · 4 of 4 milestones — feature complete)* — more screenshots
**Polish (M4):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/plan-amount.png?raw=true" width="260">

**Follows you, checks in (M3):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/today-plan-invite.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/today-plan-recheck.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/plan-recheck-questions.png?raw=true" width="260">

**Where you decide (M2):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/plan-add.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/plan-howtobuy.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/plan-simulate.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/money-plan/plan-sell-cushion.png?raw=true" width="260">

## "Ask Claude" — deep dives that answer *your* question — more screenshots
**Still on track? (M4):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/ask-claude/dig-plan-questions.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/ask-claude/dig-goal-answered.png?raw=true" width="260">

**Your question, answered (M3):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/ask-claude/dig-answered-call.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/ask-claude/dig-answered-today.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/ask-claude/dig-answered-dive.png?raw=true" width="260">

## The 100-bagger course — more screenshots
**Lessons 4–6:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/lesson5-figure.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/lesson-try-numbers.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/lesson-try-road.png?raw=true" width="260">

**On Today:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/today-next-lesson.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/today-next-lesson-progress.png?raw=true" width="260">

**Finishing the course (M4):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/course-complete.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/course-cheatsheet.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/course/lesson-320.png?raw=true" width="200">

## "One next step" — Today stops being a pile of cards
- [x] M1 — shared, tested `todayFocus` order; Today's For you (lead card + *Also for you* rows); old `NextStepCard` retired; smoke covers one-full-card, row order and moving up after "Not now"
- [x] M2 — no double billing with *Since your last visit*; "Not now" from a row's ⋯ (44px, Esc, focus kept); a faint "Up first · why" line
- [x] M3 — polish: 180ms slide-up for the next one (none with reduced motion), focus + "Up next" announcement when the lead goes, rows as a real list, 320px reflow checked, calmer "Up first" copy

**Before → after → after "Not now" (the next one moves up):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/one-next-step/before-today.png?raw=true" width="200"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/one-next-step/after-for-you.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/one-next-step/after-moves-up.png?raw=true" width="260">

**M2 — the strip lists the tip answer and look-back once → For you leads with the plan, "Up first" says why, a row's ⋯ → Not now:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/one-next-step/m2-strip-once.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/one-next-step/m2-row-not-now.png?raw=true" width="260">

**M3 — For you with the calmer "Up first" line and a row's ⋯ open → the plan invite's "Not now": the lesson slides up and takes focus:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/one-next-step/m3-for-you.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/one-next-step/m3-moved-up.png?raw=true" width="260">


## "What does 7.8 mean?" — full entry (moved from the PR description, 28 Dec)

**What you get:** the big 100× fit ring on every report was the one number in the app with nothing behind it. Now it's a button (*ⓘ What it means*) that opens **TIDE's 100× fit**: the score with its band (*A rare fit* 8+ · *A good fit* 7+ · *A partial fit* 5+ · *A weak fit*), what the score is and isn't (Claude's judgement of how closely it looks like the biggest winners did *before* they grew — not a forecast, not a price target), a 0–10 scale with every other researched company as a faint dot (*The highest of the 7 companies Claude has researched*), **What lifts it** / **What holds it back** in the research's own words — checklist lines and section grades, most serious first, each opening its spot in the report — **How it moved** after deep dives, and a footnote that a high score isn't a reason to buy on its own. **Everywhere the score shows (M2):** Today's pick ring opens the same sheet; Compare gets **Why one fits better** — only the checklist lines and grades where the two differ, with an honest line when they lean the other way (*3 lines read better for NWND and 1 for TIDE — Claude weighs some lines more than others*); My 10's *Avg 100× fit* opens **Your 10's 100× fit** (*3 of your 6 are a good fit or better*, each stock lowest first → its report with the fit sheet open); History uses the same band words (*Rare / Good / Partial / Weak fit* — was *Strong / Okay fit*) and **What's the 100× fit?** shows how many researched companies sit in each band. **What would change it (M3):** the sheet ends with *Could go up if…* (checklist lines not proven yet — *Claude finds proof for “Long runway to grow”* — then the research's *What must go right*) and *Could go down if…* (the research's sell signals), each row opening its exact line in the checklist or the Risks tab; practice gains **Reading the 100× fit** (*what does 8.2 tell you?* — a profile match, not where the price goes — and *which of these holds it back?*), and rounds now rotate so every kind comes round. **Polish (M4):** the sheet says how fresh the score is (*Last updated by a deep dive on Dec 19, 2026 · yesterday*; after 90 days without a look it warns the score may be out of date), the scale lights up the score's own band, the unproven-line note reads *Not proven yet. The checklist says: “…”*, counts read as words to screen readers, a calm marker slide and row fade (off with reduced motion), and the score row wraps cleanly at 200% zoom. Reads only the research — no new data, no rules change.

Finished. Milestone detail: `.github/weekly/PR-DETAILS.md`.

**M4 — freshness line + its own band lit → clearer “not proven yet” note → 200% zoom:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/m4-fit-sheet.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/m4-holds-change.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/m4-zoom.png?raw=true" width="150">

**M3 — what would change it → practice on reading the score:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-change.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-practice-answer.png?raw=true" width="260">

**M1 — tap the ring → the sheet (band, what it is, where it sits) → what lifts it / holds it back and how it moved:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-sheet.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-sheet-drivers.png?raw=true" width="260">

**M2 — Today's ring → Compare's "Why one fits better" → My 10's average → History's bands:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-today.png?raw=true" width="200"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-compare.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-my10.png?raw=true" width="200"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/fit-explained/fit-history-guide.png?raw=true" width="200">

## Today tells the truth about the day *(23 Dec)* — full entry (moved from the PR description, 29 Dec)

**What was weak:** on a day with only a deep dive, Today said *Your first research arrives at 9:00*, as if your account were new. If nothing new had come, an older pick still sat under *Today’s pick*. **What's better now:** the heading names what you're looking at (*Today’s deep dive*, *Yesterday’s pick*, *Pick from Dec 4*), and one line says why there's no new pick or when the next research comes, in your own time zone. On deep-dive days the dive and *Your call* sit together, and the dive stays there after you decide. An app left open overnight looks for new research by itself.

**A deep-dive day after you decide, before → after:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/today-truth/dive-day-before-after.png?raw=true" width="400">

**No new research yet, before → after:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/today-truth/no-research-before-after.png?raw=true" width="400">

**The deep dive with your call under it:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/today-truth/dive-day-card.png?raw=true" width="220">

**Worth a look when reviewing:** this changes how Today reads your account data (`firestoreApi.ts`, read-only). It was checked in demo mode, not against the real database, and the full typecheck couldn't run here (no package access). No `firestore.rules` change.

## "Mornings about you" — a 9:00 note that leads with what's yours *(new · 5 of 5 milestones — feature complete)*
- [x] M1 — shared `morningNote` (order, *Also:* line, deep links, short bodies, never advice) + tests; the 9:00 job reads each person's dives, questions and unread tip answers; one person's error no longer stops everyone's push; Setup preview from the same function
- [x] M2 — choices: what to hear about (everything / only what's mine), saved to your account and used at 9:00
- [x] M3 — **Once a week**: a Sunday 9:00 note that sums up your week — answers to your questions, tips Claude looked into, calls ready to look back on, new deep dives, the week's picks — most personal first, one short note; Setup previews your own week and says *Sundays at 9:00*
- [x] M4 — **Since your last visit** on top of Today, where a tap on the note lands: your answered questions and tip answers first, then calls ready to look back on, new deep dives and earlier picks — each row opens the exact place; hidden on a first visit or when nothing's new; *Show n more*, *Mark as seen*
- [x] M5 — polish: Setup's card now reads in the order you act — the preview, then whether it's on (and how to fix it when blocked), then the choice, with the "what comes first" explainer folded under *What it leads with* (its summary says this morning's lead); screen readers hear *Since your last visit: 4 new*; copy re-checked so nothing reads as advice

## "Look back on your calls" — would you make the same call today? *(new · 4 of 4 milestones — feature complete)*
- [x] M1 — look-back logic + tests, the full-screen look-back (intro → one call per screen → summary → next round), saved to your account, History entry
- [x] M2 — a card on Today (only when calls are ready, rests 2 weeks after a look-back or *Not now*), a line on My 10's check-up, *Looked back · still holds* on History rows and your note on the report
- [x] M3 — your notes, used: *Your rules from experience* on Learn (every note for future you + patterns in your own reasons, e.g. *Most of your passes come down to debt*), and *You told future you* at the next decision of the same kind (Add, Watchlist / Pass, the sell check)
- [x] M4 — polish: following a next step (sell check / research / story check) now saves your answer first instead of losing it; Esc in the note field keeps your note; copy checked so nothing reads as advice or a price call; calmer summary without repeated answers; gentle fade-ins (off with reduced motion)

## "Heard about a stock?" — check a tip before you trust it *(new · 4 of 4 milestones — feature complete)*
- [x] M1 — tip check flow, entries on Today and History, tests + smoke
- [x] M2 — *Ask Claude to research it*: request saved to your account; queue `tips[]`, GUIDE step 5 + draft `tipAnswers`, validator, ingest sends answers back (repeat questions within 30 days answered automatically)
- [x] M3 — *Your tips*: `#/tips` list (new answers · waiting, honest about the queue · answered) and `#/tips/<key>` full answer; opening it marks it read (`seenAt`, existing rules); Today card for unread answers; links from the tip check and History (a search finds tips you asked about); demo seeds + *skip to tomorrow*
- [x] M4 — polish: every answer says when it was researched (*Research from Nov 2 · 41 days ago*), and an answer older than a month offers **Ask Claude for an update**; a name Claude couldn't find suggests trying the ticker right under the field; the check no longer hangs if research can't load; screen readers hear only the match count while typing; the no-warnings headline is now *No warning signs in this tip* (never praise for the company); notes fade in a beat apart (off with reduced motion). **Feature complete.**

## "Mornings about you" more screenshots
**Since your last visit (M4):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-about-you/since-visit.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-about-you/since-visit-seen.png?raw=true" width="260">

**Once a week (M3):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-about-you/notify-weekly.png?raw=true" width="260">

**Before → after (M1):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-about-you/notify-before.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-about-you/notify-after.png?raw=true" width="260">

**M2 — choosing what it tells you about (Everything → Only what's mine):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-about-you/m2-choice-everything.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-about-you/m2-choice-mine.png?raw=true" width="260">

## "Look back on your calls" more screenshots
**Your notes, used (M3):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/m3-learn-rules.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/m3-pass-notes.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/m3-sell-notes.png?raw=true" width="260">

**The look-back (M1):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/lookback-intro.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/lookback-call.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/lookback-done.png?raw=true" width="260">

**Bringing it to people (M2):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/m2-today-card.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/m2-my10-line.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/m2-history-row.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/look-back/m2-report-note.png?raw=true" width="260">

## "Heard about a stock?" more screenshots
**Your tips (M3):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/m3-today.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/m3-list.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/m3-answer.png?raw=true" width="260">

**Ask Claude (M2):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/m2-ask.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/m2-asked.png?raw=true" width="260">

**The check (M1):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/tip-which-known.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/tip-check.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/tip-check/tip-history-offer.png?raw=true" width="260">

## "Listen to the research": full description
**What you get:** under every report's one-liner, **Listen to the research** (*About 4 min · the story, the fit, the risks*). Tap it and the phone's own voice reads the report in parts — *In short* · *The story* · *The 100× fit* (score in words, band, the five big questions) · *Why it could work* · *What could go wrong* (risks, what must go right, when Claude would rethink) · *Latest deep dive* · a closing *not financial advice*. Numbers are spoken as words (£344M → "344 million pounds", 12× → "12 times", 8–10% → "8 to 10 percent", ROIC → "return on capital"). A player docks above the tab bar: where you are (*2 of 6 · The story*, minutes left), a progress bar per part, the sentence being read as a caption, previous/next part, play/pause, speed (0.85× / 1× / 1.25×) and stop. If the phone's voice doesn't start, it says so with *Try again*; leaving the report stops the voice; phones with no voice don't see the button. Uses the browser's built-in voice — no new service, no cost, nothing leaves the phone, no rules change.


## A bad connection never looks like an empty account *(22 Dec)* — full entry (moved from the PR description, 31 Dec)
**What was weak:** if the app couldn't load, it told you things that weren't true: *Your first research arrives at 9:00*, *0/10* with ten empty slots, *No research yet*. Offline, a save could spin forever. **What's better now:** each main screen says what couldn't load and that your things are safe, with *Try again*, and it loads by itself once you're connected. A small label says when you're offline. Offline saves say *this isn't saved*, and *Add to my 10* won't choose a slot until it can check your 10. If the server is restarting when you open the app, it says so instead of *Sign-in is being set up*.

**My 10 and Today when loading fails, before → after:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/bad-connection/my10-before-after.png?raw=true" width="400"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/bad-connection/today-before-after.png?raw=true" width="400">

**Saving while offline:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/bad-connection/offline-save.png?raw=true" width="220">

**Worth a look when reviewing:** this touches app start and sign-in (`firebase/client.ts`, `firebase/auth.ts`) and the account data code (`firestoreApi.ts`). It was checked in demo mode with made-up failures, not against the real database, and the full typecheck couldn't run here (no package access). No `firestore.rules` change.

**Also this run:** every feature scored, with a prioritised to-do list, in `.github/weekly/IMPROVE.md`. Next: Today on days without a new pick.

## "Talk it over" — send both sides to someone you trust, and keep their answer *(finished 22 Dec)*
**What was weak:** you could send a balanced take from a report, but the answer had nowhere to go, so it couldn't help you decide. **What's better now:**
- **Note what they said**: who, how they felt (*Liked it* · *Saw both sides* · *Had doubts*) and their words. Works if you asked in person too. You can edit or delete it.
- **It's there when you decide**: in *Your call*, and on the Add / Watchlist / Pass sheets. When you're adding, a doubt is shown first: *Can you answer that? If not, waiting costs nothing.* It's also in *Your file*.
- **Today** has *Talk it over with someone first* under your choices, and asks for the answer from the next day, for two weeks. *No answer* stops it.
- The take itself: your line, the same number of reasons for and against, the research date, not advice. **Share** or **Copy text**.

Left out on purpose: the planned image card (text already works in every chat app). Answers are saved privately at `users/{uid}/talks`; **no firestore.rules change**.

**Add sheet, before → after:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/talk-it-over/add-before-after.png?raw=true" width="460">

**Noting an answer → next to your call → the take that's sent:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/talk-it-over/talk-note.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/talk-it-over/talk-opinions.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/talk-it-over/talk-preview.png?raw=true" width="220">

(Full entry, moved from the PR description, 31 Dec)

## "Your file on a stock" — your calls and Claude's research in one timeline *(new · 3 of 3 milestones — feature complete)*
**What you get:** on the report of any stock you've bought, watched, passed on, sold or asked a tip about, a new **Your file on TIDE** card: the 100× fit score *when you made your call* → *now* (read from the research as it stood that day; *Case stronger / weaker / About the same*), then everything between you and the stock, newest first — Claude's first look, each deep dive (with *Read this dive*), the tip you asked, your call **in your own words**, story check-ups, times you nearly sold and kept it, and your look-back. 4 shown + *Show all*. Clearly labelled as Claude's research score, not the share price. Nothing on stocks you haven't touched. Reads only what's already saved — no new data, no rules change. **Reach it (M2):** *Your file on TIDE · 6 moments · fit 7.8 → 8.2 since you bought it* in My 10's holding sheet; the sell check's first step now opens with how the research moved since you bought (*Case stronger … the research, not the price*) and a link to the file; look-back summary rows open the file; History rows say *6 moments in your file*. A stock you asked Claude to keep researching gets a file too: your question quoted, and the deep dive you're waiting on shown as *Coming up*.
- [x] M1 — shared `stockFile` logic + 14 tests, the card on the report, smoke
- [x] M2 — links from My 10's holding sheet, the sell check and look-backs; *N moments* on History; your question + the dive you're waiting on (+5 tests)
- [x] M3 — polish: each row reads as one sentence to a screen reader; every deep dive shows how it moved the score (*fit +0.6 / fit −0.2*) so then → now adds up; long answers clamp to 3 lines; calm *Show all* reveal (none with reduced motion); footnote says the score is *not a signal to buy or sell on its own*; older calls keep the year (+4 tests incl. a never-advice copy check)

**M1 — TIDE (in your 10, all moments shown) → NWND right after passing with a reason:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/file-report.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/file-pass.png?raw=true" width="260">

**M2 — holding sheet entry → sell check's first step → researching NWND (your question + the dive coming up) → History row:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/file-sheet.png?raw=true" width="200"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/file-sell.png?raw=true" width="200"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/file-waiting.png?raw=true" width="230"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/file-history.png?raw=true" width="230">

**M3 — all moments with fit chips on dive rows (390px) → same at 320px:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/m3-timeline.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/your-file/m3-320.png?raw=true" width="230">

(Full entry, moved from the PR description, 31 Dec)

## "Heard about a stock?" — full description (moved 31 Dec)
**What you get:** a 1-minute check for the moment beginners most often lose money — acting on a tip. Type the company (if Claude already researched it, it shows right away with *open the research*), say how you heard about it and what caught your eye, and get a plain check of the **tip**, not the company: warning signs first (paid promotion / pump-and-dump, social hype, "don't miss out" urgency), then things to keep in mind (a price that already jumped, a "cheap" share price, an exciting product, a friend's reasons), then good signs — each with a lesson or glossary link — plus the four questions Claude asks of every company. Entries on Today and History (a search with no match offers *Check the tip* with the name filled in). Then **Ask Claude to research it**: the next daily run answers — full research if it could be a 100-bagger, or a short plain "why not" with reasons and sources. Answers land in **Your tips** (new / waiting / answered, with the full answer, its sources and how the tip reached you) and on Today as *Claude answered your tip on …*. Never advice.

## "Mornings about you" — a 9:00 note that leads with what's yours *(new · 5 of 5 milestones — feature complete)*
**What you get:** the morning notification is no longer always *Today's pick*. When Claude answered the question you asked, it says *Claude answered your question on NWND* with the short answer; when a tip you asked about is answered, *Claude looked into Zephyr Hydrogen for you* (a tip answer alone now sends a note — before, it sent nothing); then a new deep dive, then the pick. Anything else ready rides along on one *Also:* line — still one notification a day — and tapping opens that exact answer. Setup's preview shows your own note and the order it follows. New: **What should it tell you about?** — *Everything* or *Only what's mine* (no buzz on a morning with only a new pick), saved to your account and used by the 9:00 job; Today's "turn on notifications" card offers *Only what's mine* as the quieter choice.

Milestone detail: `.github/weekly/PR-DETAILS.md`.

**Polish (M5) — before → after (folded) → after (opened):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-polish/before.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-polish/after-folded.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/mornings-polish/after-open.png?raw=true" width="220">

## Keep researching: say how long it lasts *(24 Dec)*
**What was weak:** *Not sure yet — keep researching* spoke only of tomorrow, but new picks stay paused every day until you decide. If you were researching two stocks, passing on one still promised *a new one tomorrow*, which wasn't true. **What's better now:** the sheet says it before you ask. While it runs, your call says new picks are paused and how to end it: add, watch or pass. Today, the watch and pass sheets and the messages after them also know about other stocks you're still researching.

**Before you ask, before → after:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/keep-researching/sheet-before-after.png?raw=true" width="400"> **While it runs:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/keep-researching/your-call-before-after.png?raw=true" width="400"> **Passing while another stock is being researched:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/keep-researching/second-stock-before-after.png?raw=true" width="400">

**Worth a look when reviewing:** only the words changed; picks pause exactly as before. Whether new picks should keep coming meanwhile is your call. No saved data or `firestore.rules` change. Checked in demo mode, not against the real database. Nothing to do by hand.

**The full typecheck now ran for this whole PR** (packages could be installed today), which entries below say wasn't possible. It found type errors in test files and one shared helper, none affecting how the app runs; all are fixed. The production build passes. `tools/verify.sh` also gained a demo build, because its screen test couldn't start when packages were installed.

(moved from the PR description, 1 Jan)

## "Find by what matters to you" — pick the traits, see which companies have them *(new · done, 4 of 4 milestones)*
**What you get:** the course teaches what 100-baggers had in common — room to grow, high returns, founders who own a lot — but until now you could only check that one report at a time. History now opens **Find by what matters to you**: four starting points (*What the course says matters most* · *Steady through bad times* · *Good business, sensible price* · *Simple to buy*, each with how many companies it finds), or pick your own from 10 traits in 4 groups (*The business today* · *Its future* · *Owners and price* · *Buying it*), each chip showing how many researched companies have it. Results update as you tap: **2 of 21 companies have all 3**, best fit first, every row marking each trait ✓ has it · ? *Not proven yet* / *Only okay* · ✕ *No* / *Harder to buy* — then **Close — missing one**. *What these mean* explains each trait and where in the report it's read from. Your picks stay in the address, so Back from a report lands on the same list. Footnote: traits come from the research, not live data — worth a closer look, not a reason to buy. Reads only the research already loaded for History — no new reads, no pipeline or rules change.

Milestone detail and more screenshots: `.github/weekly/PR-DETAILS.md`.

**M1 — the entry on History → starting points and trait chips → a starting point's results (matches, then close ones) → what each trait means:** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-history-entry.png?raw=true" width="200"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-start.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-results.png?raw=true" width="220"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/find-by-traits/m1-help.png?raw=true" width="220">

(moved from the PR description, 1 Jan)

(moved from the PR description, 1 Jan, night)

### "Practice with real research" — learn to read the numbers by doing *(new · 4 of 4 milestones — feature complete)*
**What you get:** a Practice card on Learn → quick 5-question rounds built from the reports Claude actually wrote for you: *is this number strong, okay or weak?* (answered with the report's own "How it measures up" ruler), *which of two of your companies looks better on this number?* (teaches that lower P/E, fewer new shares and smaller size are better), *which line is a reason it could fail?*, *does it pass this line of the 100-bagger checklist?*, and the two engines (*how much bigger do profits get when growth compounds?*, *does the price investors pay help or hurt?*). Rounds lean on what you've missed, and after a round you can *Practice what you missed*. At the end, every question in one line that opens the exact spot in the research. No streaks or points — just practice.
Finished. Milestone detail and more screenshots: `.github/weekly/PR-DETAILS.md`.

**Polish (M4):** <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/m4-results-you-said.png?raw=true" width="260"> <img src="https://github.com/wwwshayronen/hundred-baggers/blob/weekly/2026-12-04/.github/pr-screens/practice/m4-keyboard.png?raw=true" width="420">


# Notes for reviewing, 22–24 Dec entries

Moved here from the PR description on 2 Jan.

## My 10: less empty space *(24 Dec)*
**Worth a look when reviewing:** the slot numbers (7, 8, 9, 10) are no longer shown; stocks keep their slots underneath. No saved data or `firestore.rules` change. Checked in demo mode; the full typecheck couldn't run here (no package access). Nothing to do by hand. Next: Keep researching.

## Numbers: the answer first *(24 Dec)*
**Worth a look when reviewing:** charts now take one tap to open. The grades and reasons are the research's own; nothing new is scored. No saved data or `firestore.rules` change. Checked in demo mode; the full typecheck couldn't run here (no package access). Nothing to do by hand.

## History: clear the undecided pile *(23 Dec)*
**Worth a look when reviewing:** calls save the same way as before, with no new data and no `firestore.rules` change. The pass / watchlist sheet now keeps its button in view everywhere it's used. Checked in demo mode, not against the real database; the full typecheck couldn't run here (no package access). Nothing to do by hand.

## An honest simulator *(23 Dec)*
**Worth a look when reviewing:** results with monthly money are lower than before, even for scenarios people shaped themselves; their saved settings don't change. The full typecheck couldn't run here (no package access). Nothing to do by hand. Next: History.


# Notes for reviewing, 25–27 Dec entries

Moved here from the PR description on 2 Jan, midday.

## History: find your way in a long list *(27 Dec, midday)*
**Worth a look when reviewing:** the groups are read from the research's own sector words, so an unusual company can land in *Everything else*. Lists with nothing in them (*Bought 0*) are no longer shown. Coming back to your place changes the shared page router (`apps/web/src/app/router.ts`), but only for History. No saved data or `firestore.rules` change.

## What the research really expects, next to the score *(26 Dec, night)*
**Worth a look when reviewing:** this makes the app blunter: so far every pick will say *not 100×*. The numbers are the research's own; 15 years is what the dials already used. It leaves out dividends and new shares. No saved data or `firestore.rules` change.

## The story in five parts, main points first *(26 Dec, afternoon)*
**Worth a look when reviewing:** no sentence is rewritten or lost (checked on all 27 stories), and a story written in another order shows as before. No saved account data or `firestore.rules` change.

## Today: the pick higher up *(26 Dec, midday)*
**Worth a look when reviewing:** Today now waits up to 0.4 s for the news before showing the pick. No saved data or `firestore.rules` change.

## Compare: the differences first *(26 Dec)*
**Worth a look when reviewing:** how near counts as "too close to call" is my choice (4% of each number's usual range). The doubling times assume past growth goes on, which is why they say *at this pace*. No saved data or `firestore.rules` change.

## Setup: how strict is all of it together? *(25 Dec, evening)*
**Worth a look when reviewing:** the count is a feel for strictness, not a forecast. Most of those companies were found with the standard filters, and the app says so. The *Strict* labels start below 50% and 25%; those cut-offs are my choice. No saved data or `firestore.rules` change. Changing your filters still brings no picks until the research task can read the queue (see *To do by hand* below).
