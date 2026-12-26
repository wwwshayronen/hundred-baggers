# Week of 2026-12-04 — feature plan

## Feature 15 (done): "Talk it over" — send both sides to someone you trust before you decide

### Problem & job to be done
*"Before I put real money into a tiny company I'd like to run it past my partner / my dad / a friend who invests — but
the report is six tabs long and if I just say 'look at this, it could 100×' I'm selling it, not asking."*
The app's whole method leans on slowing down (pre-buy check, sell check, look back), yet the most natural check a beginner
has — a second opinion from someone they trust — has no support. The only export is *Copy overview*, a long Markdown
brief written for another AI agent.

### Evidence from the current app
- Report header had one action: *Copy overview* (for AI agents, ~150 lines of Markdown — not something you text a person).
- Every report carries both sides (`bull`, `bear`, `killSwitches`, `mustGoRight`) and a dated fit score, so a balanced,
  dated take can be built without new research fields or pipeline changes.
- Beginners overweight the exciting part (the story, the 100× idea); a share that leads with hype makes that worse.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Talk it over — a balanced take to send to someone you trust, and what they said kept in your file** | 6 | 1.5 | 0.7 | 3 | **2.1** |
| Reading comfort (text size, contrast) — 200% zoom already works | 10 | 0.5 | 0.6 | 2 | 1.5 |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |
| Price since the pick (needs a live price source on the server) | 8 | 1 | 0.4 | 4 | 0.8 |

### The experience
1. Report header: **Talk it over** (44px, share icon) next to a now icon-only *Copy overview for another AI agent*.
2. Sheet *Talk it over*: one line of why (*Before you put money in, ask someone you trust…*); **Your line** (optional,
   prefilled with your own watch/pass reason; a sell reason is never shared); **Ask them** — one of *What would worry you?*
   (default) / *Does it add up?* / *Know the business?* (tap again to drop it).
3. **What they'll get** — the exact preview: your line quoted, name + one-liner, 100× fit with band (*not a rating of the
   company* in the text), **Why it could win** and **Why it could go wrong** with the same number of points (≤3; no risks
   listed → sell signals stand in; no downside at all → no upside either), *Claude would rethink it if…*, your question,
   *Researched by Claude on … · latest deep dive …* and the not-advice line.
4. **Share** (native share sheet where the phone has one) or **Copy text** (fallback, and always offered); closing the share
   sheet isn't an error; a failed share copies instead. *Only what's shown above is shared.*
5. Later (M3): **What they said** — log the other person's answer into *Your file on NWND*, so the second opinion sits
   with your call.

### Success signal
Share of decisions (add / watch / pass) made after a *Talk it over* on that stock; how often *What they said* is filled in;
fewer "sold within a month" for stocks that were talked over (long-term).

### Milestones
- [x] M1 — shared `lib/talkItOver.ts` (balanced points, take text, questions) + 10 tests; sheet on every report with your
  line, question, exact preview, Share / Copy; smoke (balance, date, not-advice, line first, copy = preview, share, focus, 320px).
- [x] M2 — *Talk it over with someone first* under Today's choices while undecided. The image card was dropped: the text
  already works in every chat app, can be read by a screen reader and quoted back. The holding sheet links to the report
  (via Your file) instead of opening a sheet inside a sheet.
- [x] M3 — *What they said*: who, how they felt, their words. Saved at `users/{uid}/talks/{reportId}` (no rules change).
  Shown in Your call, on the Add / Watchlist / Pass sheets (a doubt comes first when buying) and in Your file; Today asks
  once from the next day, for two weeks; *No answer* ends it; edit and delete.
- [x] M4 — polish: 320px, long words, focus when the sheet turns into the note, radio keys, required-field message.

### Non-goals
No public links to reports or a sign-in-free web view (needs a decision from Shay about making research public); no
contacts or messaging inside the app; nothing that reads as a recommendation.

### References
Mobbin refused (paid plan). Pattern references from memory: Robinhood / Public "share stock" sheets (preview card, native
share), Apple Notes share sheet (preview = exactly what's sent), Morningstar's bull/bear side-by-side.

## Feature 14 (done): "Listen to the research" — hear a pick read aloud, in plain words

### Problem & job to be done
*"The pick lands at 9:00 while I'm on the bus or making coffee. I'd like to take in the story and the risks without
reading six tabs on a small screen — and I want the numbers to sound like words, not '£344M'."*
Every report is 1,000+ words split across Story / Numbers / Risks / Deep dives. Nothing lets a beginner take it in
hands-free, and people who find reading on a phone tiring (dyslexia, low vision, a second language) get nothing.

### Evidence from the current app
- Reports are long-form by design (story 3–5 paragraphs, 5 section verdicts, 3 reasons, 3 risks, must-go-right and
  rethink-if lists): ~6–8 minutes of reading. The 9:00 push lands in a commute window.
- Prose is written for the eye: `£344M`, `12×`, `8–10%`, `~$356M`, `FY2026`, `6p`. Read raw by a phone voice these
  come out as "pound three four four M" — a normaliser is needed, and it is testable.
- The browser already has a voice (`speechSynthesis`, every modern iOS/Android/desktop browser) — no new service,
  no cost, nothing leaves the phone, works offline once the report is cached.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Listen to the research — read-aloud player with plain-spoken numbers, parts, captions** | 8 | 1 | 0.7 | 3 | **1.9** |
| Share a pick with someone you trust (balanced card: reasons *and* risks) — *Copy overview* covers part | 5 | 1 | 0.6 | 2 | 1.5 |
| Reading comfort (text size, contrast) — 200% zoom already works | 10 | 0.5 | 0.6 | 2 | 1.5 |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |

### The experience
1. On a report, under the one-liner: **Listen to the research** · *About 6 min · the story, the fit, the risks*
   (a 48px button; hidden when the browser has no voice).
2. Tapping it starts reading and opens a player docked above the tab bar: part title (*2 of 6 · The story*), a
   segmented progress bar (one segment per part), the sentence being read as a caption, ◀◀ previous part · ▶/❚❚ ·
   next part ▶▶, speed (0.85× / 1× / 1.25×), ✕ to stop. All 44px+, all real buttons with names.
3. Parts: *In short* (name, what they do, the one-liner) · *The story* · *The 100× fit* (score in words + band + the
   five section verdicts) · *Why it could work* · *What could go wrong* (risks, must go right, when to rethink) ·
   *Latest deep dive* (when there is one) · a closing *research, not advice* line.
4. Numbers spoken as words: £344M → "344 million pounds", 12× → "12 times", 8–10% → "8 to 10 percent",
   ~ → "about", FY2026 → "financial year 2026", ROIC → "return on capital".
5. States: no voice in the browser → no button (nothing broken); voice fails to start within a few seconds → the
   player says *Your phone didn't start reading* with *Try again*; leaving the report stops the voice; finished →
   *Finished · Play again*.
6. (M2) Today's pick gets *Listen* too; *Listen to this dive* on each deep dive; remember where you stopped per
   report (*Carry on from The risks*). (M3) Tapping a caption part jumps there in the report; the Media Session
   lock-screen title where supported; voice choice. (M4) polish.

### Success signal
≥ 15% of report views start Listen in the first two weeks; ≥ 50% of starts reach *What could go wrong* (people hear
the risks, not just the pitch).

### Milestones (one run each)
- [x] M1 — Shared `lib/listen.ts` (parts from a report, speech-friendly numbers and words, sentence split, minutes)
  + tests; `useListen` (one sentence per utterance so long text never cuts out, pause = cancel + resume from the
  sentence, start watchdog, stop on leave); *Listen to the research* + docked player on the report; smoke with a
  stand-in voice (button, parts, caption, pause/resume, next part, speed, stop, error state, 320px).
- [x] M2 — Today's pick and each deep dive; remember where you stopped (this device).
- [x] M3 — Jump from the player to the part in the report; lock-screen title (Media Session); voice choice.
- [x] M4 — Polish: copy, a11y, motion, 200% zoom, final shots.

### Non-goals
Recorded or server-side audio (no TTS service, no cost, nothing leaves the phone); reading the Numbers tab's tables
cell by cell; any change to the research pipeline, GUIDE or firestore.rules.

### References
Mobbin needs a paid plan (refused again this run). From known patterns, adapted not copied: Apple News+ / The
Economist "listen to this article" (a single entry with the length, then a docked mini player); Pocket and Medium
text-to-speech (speed chip, skip by section, sentence highlight); Spotify's mini player docked above the tab bar;
Audible chapters as the segmented progress.

### Log
- 2026-12-21 — M1: listen script + normaliser + 13 tests, useListen, report button + docked player, smoke. Next: M2.
- 2026-12-21 — M2: *Listen to the research* under Today's pick (outside the pick link); **Listen to this dive** on every deep dive (Deep dives tab and Today's dive cards) — its own short script: the question, the short answer, what Claude looked at, what it found, how it moved the fit, never-advice line (*About 2 min · answer and findings*, one line on a phone); **Carry on listening** — the sentence being read is kept on this device by part id (so a report that gains a dive still finds the place), *From The 100× fit · about 2 min left* + *Start over*; Today's pick and its report share one place; finishing forgets it, a month-old place or one barely started isn't offered; one voice at a time (starting another player stops the first, its place kept); room under the screen kept while any player is open. Shared `diveScript` / `diveBlurb` / `resumeAt` / `resumeLine` / `withSpot` / `parseSpots` + 6 tests; smoke: Today button not inside the link, carry on after stop / reload / on the report, Start over, no carry-on after one sentence, dive player + first sentence, takeover leaves one player, 320px. No rules change (this-device only). Mobbin not used (paid plan refused in earlier runs). Next: M3 — jump to the part in the report, lock-screen title, voice choice.
- 2026-12-21 — M3: **Show me** in the report's player points out the exact line being read — the name, *What they do*, the one-liner, the score ring, the story card, each graded question on Numbers, each reason / risk / must-go-right / sell-signal line on Risks, the latest dive's card — switching tab if needed, while the voice carries on (every sentence of the script now carries its place; shared `placeAt`); the pointed-out line lands above the docked player, not under it (`spotlight` now keeps clear of it and is callable, not only from a link). Not offered on Today's pick or a dive heard on its own (nothing there to point at). **Voice** (opposite the speed chip, only when the phone has 2+ English voices) opens *Choose a voice*: your phone's usual voice first, then its English voices with plain accents (*Daniel · British English*), your own accent first, no joke voices; picking one while reading restarts the sentence in it; kept on this device. The lock screen / notification shade shows *TIDE · What could go wrong* with play, pause, previous/next part and stop where the browser offers Media Session; cleared on stop. Shared `englishVoices` / `voiceName` / `accentOf` / `pickVoice` + 10 tests; smoke: Show me → Risks tab + the right line lit above the player + voice keeps reading, 44px, lock-screen title/state, voice sheet (3 options, default chosen, Daniel reads in en-GB, kept, focus returns), 320px, no Show me on Today. No rules change. Mobbin not used (paid plan refused in earlier runs). Next: M4 polish.
- 2026-12-22 — M4 polish: **Read-along caption** — the sentence being read is no longer cut off with "…" (1 in 4 real sentences were longer than 3 lines): words already said are white, the word being said green, the rest dimmer; a long sentence scrolls inside a 2–3-line caption so the voice's line stays in view (word events where the phone sends them, otherwise paced by time and speed; colour fade off under reduced motion). **Spoken numbers, checked against every real report**: money ranges say the currency once (*22 to 24 million pounds*, was *22 pounds to 24 million*), *130+* → *130 or more*, slashes read as words (*OTCQX and OTCQB*, *5 dollars per share*), list lines keep names' capitals (*Third, Houston…*, was *houston*: a word counts as a name when the research writes it capitalised mid-sentence), the dive's closing line says *100-bagger fit score* instead of a × sign. **200% zoom**: Show me keeps only its icon (name kept for screen readers), the part title wraps instead of becoming "1…", speed and Voice move under the play controls — nothing spills out, every button 44px. **Stop** returns focus to the button that started it; the screen keeps exactly the player's measured height free underneath. Shared `captionWords` / `wordAt` / `estimateChar` / `namesIn` + 7 tests; smoke: caption follows the voice and stays in view, caption = sentence spoken, room = player height and cleared on close, focus after Stop, 200% zoom fit with Voice, no money-range slips. Seen but not in scope: the report header and Today cards still scroll sideways at 200% zoom (not the player). No rules change. Mobbin refused again (paid plan); the read-along follows the known Speechify / Apple Books "read aloud" word highlight, adapted to the dark player. Feature done.

## Feature 13 (done): "Find by what matters to you" — pick the traits, see which companies have them

### Problem & job to be done
*"The course taught me what 100-baggers had in common — room to grow, high returns, founders who own a lot. Now
which of the companies Claude researched actually have those? And which can I even buy from my app?"*
History lets you search by name and filter by what *you* decided; nothing lets you look at the research by what *it*
found. A beginner who just learned the checklist has no way to use it across companies — they open reports one by one.

### Evidence from the current app
- 21 companies researched so far (one a day, growing); History lists them newest-first with only name search and
  your-call filters. Every report already carries 7 checklist lines and 5 graded questions — never queryable.
- The traits are genuinely different across companies: *Long runway to grow* is proven for 8 of 21, *Hard to copy* for
  5, *Could hold it 10+ years* for 4 — so picking traits really narrows things down. (*Small company* passes for 19 of
  21 and is left out: it wouldn't narrow anything.)
- 8 of 21 trade outside the main US exchanges (London AIM, Toronto, Xetra, OTC) — "can I buy it?" is a real filter
  the app already knows how to answer (`howToBuy.listingFor`).
- The course and practice teach the traits; this is where they get *used* — learning → deciding.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Find by what matters to you — trait finder over all researched companies** | 7 | 1.5 | 0.7 | 3 | **2.5** |
| Listen to today's pick (read the research aloud with the browser's voice) | 8 | 1 | 0.5 | 2 | 2.0 |
| Share a pick with someone you trust (balanced card: reasons *and* risks) — *Copy overview* already covers part | 5 | 1 | 0.6 | 2 | 1.5 |
| Reading comfort (text size, contrast) — 200% zoom already works | 10 | 0.5 | 0.6 | 2 | 1.5 |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |

### The experience
1. History → **Find by what matters to you** (*Growing, hard to copy, easy to buy — pick yours*) → full screen `#/find`.
2. Nothing picked: **Not sure where to start?** — 4 starting points with how many companies each finds (*What the
   course says matters most* · *Steady through bad times* · *Good business, sensible price* · *Simple to buy*).
3. **Pick your own**: 10 trait chips in 4 groups (*The business today* · *Its future* · *Owners and price* · *Buying
   it*), each a 44px toggle showing how many companies have it; *What these mean* opens a sheet with why each matters
   and where in the report it's read from.
4. Results under the chips (live, no jump): **2 of 21 companies have all 3**, best fit first; each row shows the picked
   traits as marks (✓ has it · ? *Not proven yet* / *Only okay* · ✕ *No* / *Harder to buy*), its fit and your call;
   **Close — missing one** below. Nothing matches → *No company has all 3 yet* + the closest. Rows open the report;
   Back returns to the same picks (they live in the address: `#/find/highRoic,runway,owners`).
5. States: loading skeleton; error with *Try again*; reports without traits (older data) are left out, and if none
   have them, a plain "nothing to search yet". Footnote: traits come from the research, not live data — worth a closer
   look, not a reason to buy.
6. (M2) Traits on the report: *Has 3 of the 3 things you look for* + **Companies like this** (most shared traits);
   course-complete and checklist entries (*Use what you learned*). (M3) *What you look for* remembered on the account
   (`users/{uid}/find`), Today's pick says how it matches. (M4) polish.

### Success signal
≥ 1 in 5 weekly active users open Find in the first two weeks; ≥ 40% of Find visits open a report from it; more calls
made on older picks (the *Undecided* count on History falls).

### Milestones (one run each)
- [x] M1 — Shared `lib/findTraits.ts` (10 traits from checklist / grades / listing, presets, find + near misses,
  counts, headline, row sentence) + 10 tests; trait facts on every report summary (Firestore reads them from the
  report it already loads; demo rows get their own); `#/find` screen with starting points, chips, results, near misses,
  *What these mean*, loading / error / empty; a sticky *See the 2 companies* while the results are out of sight; History
  entry; smoke (entry, 10 chips ≥44px with counts, preset →
  address + 3 pressed + headline + NWND,QUIL best-fit-first, near miss says what it misses, row reads as one sentence,
  no jump on toggle, report and Back keep picks, explainer dialog, no-match headline + closest, Clear, 320px).
- [x] M2 — On the report (under the checklist): *Has 2 of the 3 things you look for* with ✓ / ? / ✕ per trait (your
  last picks on Find, this device for now) or *Pick what matters to you*; **Companies like this** (most shared traits,
  ≥ 2 real business traits, best fit on ties) + *Find more like this* (its 3 rarest traits); course entries (*Use what
  you learned* on course complete and the finished course card). Shared `traitsHad` / `matchPicks` / `companiesLike`
  / `likeSearch` / `sharedLine` + 5 tests; smoke.
- [x] M3 — *What you look for* saved on purpose (Find's save bar: *Look for these on every report?* → *Saved as what
  you look for* · *Stop using*; another set asks *Make these what you look for? Instead of …*) — exploring a starting
  point or *Find more like this* never changes it; *Yours* on Find's start; kept on the device and the account
  (`users/{uid}/find/lookFor`, newest wins, inside the existing `users/{uid}/**` rule); Today's pick says how it
  matches (*Has all 3 things you look for* + marks). Shared `lookFor` / `lookForSync` + 7 tests; smoke.
- [x] M4 — Polish: copy (never advice), a11y, motion, 200% zoom, final shots.

### Non-goals
Live prices or price filters (the app has no live prices); re-grading or scoring in the app (traits are read as the
research wrote them); any change to the research pipeline, GUIDE or firestore.rules (M3 writes inside `users/{uid}/**`).

### References
Mobbin still needs a paid plan (refused again this run). From known patterns, adapted not copied: Airbnb's filter
chips with a live result count; Morningstar / Yahoo Finance screeners (criteria → matches), simplified to yes/no traits
for beginners; Seeking Alpha's factor grades shown inline on each row; Duolingo-style ready-made starting points so a
blank screen never asks the beginner to know what to pick.

## Feature 12 (done): "What does 7.8 mean?" — the 100× fit score, explained

### Problem & job to be done
*"Every pick shows a big 7.8 in a ring. Is that good? Good compared to what? Why not a 9? I don't want to trust a number
I can't check."* The 100× fit is the most prominent number in the app — on Today, every report, My 10's average, Compare
and History — and it's the only one with nothing behind it. CLAUDE.md's own rule is "an ⓘ explainer on every number".

### Evidence from the current app
- `ScoreRing` is a plain `role="img"`: no tap, no ⓘ, no scale. Every metric tile has a sheet; the headline number doesn't.
- The score is holistic and sometimes surprises: CER (Dec 17) passes 5 of 7 checklist lines and 3 strong sections yet
  scores 5.6 — the reason (a runway that isn't proven, a hard-to-copy edge that isn't clear) is in the research but
  nothing connects it to the number.
- Beginners already lean on the score (practice M1 found it; My 10 averages it); explaining it makes that reliance
  healthier: "check it, don't just trust it".

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **What does 7.8 mean? — the fit score explained: band, what lifts / holds it back, where it sits, how it moved** | 10 | 1.5 | 0.8 | 3 | **4.0** |
| Listen to today's pick (read the story aloud with the browser's voice) | 8 | 1 | 0.5 | 2 | 2.0 |
| Reading comfort (text size, contrast) — 200% zoom already works | 10 | 0.5 | 0.6 | 2 | 1.5 |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |

### The experience
1. On a report the ring becomes a button (*ⓘ What it means* under it; name read as one sentence: *100× fit: 7.8 out of
   10, a good fit. What does it mean?*).
2. The sheet, **TIDE's 100× fit**: the number + band chip (*A rare fit* 8+ · *A good fit* 7+ · *A partial fit* 5+ ·
   *A weak fit*) with one plain line; what the score is (Claude's judgement of how closely it looks like the biggest
   winners did *before* they grew — not a forecast, not a price target); a 0–10 scale with the bands, the other
   researched companies as faint dots and this one marked, *Higher than 11 of the 16 other companies Claude has
   researched*; **What lifts it** / **What holds it back** — checklist lines and section grades in the research's own
   words, most serious first, 3 shown + *Show n more*, each opening its spot in the report (checklist line or the
   Numbers section, pointed out); **How it moved** (*Started at 7.8 on Dec 2. After 2 deep dives it's 8.2.*); footnote:
   the score is Claude's overall call, not a sum; a high score isn't a reason to buy on its own.
3. States: reports list still loading → the rank line waits (no jump); fewer than 3 other companies → *Once Claude has
   researched a few more…*; no lifts / no holds → a plain line, never an empty heading.
4. (M2) The same wherever the score shows — Today's pick, Compare (*why one fits better*: lines where they differ), My
   10's average, History rows; *100× fit* in Investing words. (M3) *What would change it* — the research's must-go-right
   and rethink-if lists as "could go up if… / down if…"; practice question on reading the score. (M4) polish.

### Success signal
≥ 1 in 4 report views open the fit sheet in the first week; of those, ≥ 30% follow a row into the research; fewer
"why is X lower than Y" moments (Compare opens after a fit sheet).

### Milestones (one run each)
- [x] M1 — Shared `lib/fitExplain.ts` (bands, drivers with checklist/section twins shown once, rank among researched
  companies, how dives moved it, button label) + 16 tests; ring → button + `FitSheet` on the report; sections get
  `data-spot="section-<id>"`; smoke (button name + 44px, band, headings, moved line, rank, Show more only when it hides 2+ (aria-expanded),
  focus back on Esc, a row opens its spot and closes the sheet, 390/320px no sideways scroll).
- [x] M2 — Everywhere the score shows: Today's pick, Compare (differences), My 10 average, History; Investing words entry.
- [x] M3 — What would change it (must-go-right / rethink-if as up / down), a practice question on the score.
- [x] M4 — Polish: copy (never advice), a11y, motion, 200% zoom, final shots.

### Non-goals
Recomputing or re-weighting the score in the app (it stays Claude's call from the research); any change to the
research pipeline or GUIDE; price targets.

### References
Mobbin still needs a paid plan (refused again this run). From known patterns, adapted not copied: Morningstar's star
rating + "fair value" sheet (a rating with its bands and what drives it), Seeking Alpha's Quant rating factor grades
(lifts vs. drags), Credit Karma's credit-score factors (what helps / what hurts, each tappable to its detail),
Robinhood's analyst-rating bar (where this one sits among others).

## Feature 11 (done): "Your file on a stock" — your calls and Claude's research in one timeline

### Problem & job to be done
*"I bought TIDE six months ago. Why did I buy it, what has Claude found since, did I ever check the story, did I nearly
sell — and is the case stronger or weaker than when I decided?"*
Every piece of that exists in the app, but on five different screens: your reason sits in the holding sheet, deep dives
on the report's Deep dives tab, story check-ups and "kept it" moments in My 10, look-backs in History / Learn, the tip
that brought it to you in Your tips. A beginner judging a call needs *what I thought then* next to *what the research
says now* — in one place, on the stock itself.

### Evidence from the current app
- Ten features this week each added per-stock moments (look-backs, kept moments, story checks, tip answers, asked
  questions, sold records) — none of them is visible from the stock's own report except the current call line.
- "Your file on a stock" was a candidate in five earlier plans (scored ~1.0 while most of these moments didn't exist
  yet); with them shipped, it's now consolidation of real data, not new surface area.
- The report's *Your call* card says "In your 10 since Jun 20" and nothing else: no reason, no history, no then-vs-now.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Your file on a stock — one timeline of research + your calls, then vs now** | 6 | 1.5 | 0.8 | 2 | **3.6** |
| Reading comfort (text size, contrast) — WCAG resize already works at 200% | 10 | 0.5 | 0.6 | 2 | 1.5 |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |
| Watchlist "buy when…" conditions — no live prices to trigger on | 5 | 2 | 0.4 | 3 | 1.3 |

### The experience
1. On the report of any stock you've done something with (bought, watched, passed, sold, asked a tip about), above
   *Your call*: **Your file on TIDE** — "What you decided and why, next to what the research found — newest first."
2. **Then vs now**: the 100× fit score when you made your call (read from the research as it stood that day) → the
   score now, *after 2 deep dives*, with a calm pill (*Case stronger / weaker / About the same*). Footnote: this is
   Claude's research score, not the share price (the app has no live prices — never imply gains).
3. **Timeline** (ordered list, newest first, 4 shown + *Show all N moments*): Claude's first look (fit then), each deep
   dive (its short answer + *Read this dive* → the Deep dives tab at that dive), the tip you asked, your call with your
   words quoted (*Why you bought it / Your reason / Why you sold*), story check-ups (*3 of 4 parts still holding*), times
   you nearly sold and kept it, your look-back (*Yes — I'd still buy it* + your note for future you). Your moments have a
   solid tinted dot; Claude's are outlined and muted, labelled *· Claude*.
4. Empty: a stock you haven't touched shows no file (the report is already the whole story). Loading: the file
   appears once My 10 / look-backs / tips load; if My 10 can't load, an added stock still shows its call from the report.
5. (M2) Reach it from where you think about a stock: the My 10 holding sheet, the sell check and look-back cards link
   to the file; History rows say *5 moments*. (M3) polish.

### Success signal
Report views of stocks you own / watch that scroll to the file (target: ≥1 in 3); more story checks and look-backs
started from the report; no drop in *Your call* taps.

### Milestones (one run each)
- [x] M1 — Shared `lib/stockFile.ts` (moments from report chapters, holding, sold record, look-back, tip; fit on a
  date; then-vs-now; tip matching) + 14 tests; **Your file on <TICKER>** card on the report (then vs now, timeline,
  Show all, dive links, footnote); demo TIDE research dated before you bought it; smoke (title, then-now, 4-row
  preview, Show all + aria-expanded, newest first, dive link 44px → that dive, none on an untouched stock, a pass with
  your reason, 320px).
- [x] M2 — Reach it: **Your file on TIDE · 6 moments · fit 7.8 → 8.2 since you bought it** in the My 10 holding
  sheet; the sell check's first step says how the research moved (*Case stronger since you bought it: fit 7.8 → 8.2,
  after 2 deep dives — the research, not the price* + *See your file*); look-back summary rows open the file; History
  rows say *6 moments in your file*; `#/report/<id>/story/file` waits for the file to load, points it out and moves
  focus to its heading. Researching a stock now has a file too: *You asked Claude to keep researching* with your
  question quoted, and *Coming up · Claude's next deep dive* (dashed, above the timeline, not counted). Shared
  `yourMoments` / `fileCount` / `waitingMoment` / `fileLine` + 5 tests (19 total).
- [x] M3 — Polish: copy review of every moment (never advice), screen-reader pass (each row reads as one sentence),
  reduced motion for Show all, 320px / 200% zoom, older dates (*Jun 20, 2025*).

### Non-goals
No prices or gains in money (no live price feed — it would mislead). No editing past moments here (each has its home
screen). No new stored data or Firestore rules: the file only reads what's already saved.

### References
Mobbin needs a paid plan (no access this run). Patterns adapted from memory: Robinhood / Public per-stock *History*
(your orders on the stock's page), Linear / GitHub issue activity feeds (actor + date + one line, system events muted),
Day One's timeline (your own words quoted in place), Morningstar's fair-value "then vs now".

## Feature 10 (done): "Money words, in plain words" — tap any finance word in the research

### Problem & job to be done
*"I'm reading Claude's research and hit 'backlog', 'free cash flow', 'OTCQX', 'dilution'. I don't want to leave the
page and google it — I want to know what it means here, in this sentence, and keep reading."*
The app explains every **number** (ⓘ on each metric) and has an *Investing words* guide in Learn, but the research
**sentences** — the part a beginner actually reads — use finance words with nothing next to them. CLAUDE.md's own rule
is "no jargon without an instant explanation"; the prose is where we break it.

### Evidence from the current app
- Across the 17 drops in `research/`, the story / checklist / risks / verdicts use (counts): margin 61, quarter 53,
  gross margin 24, free cash flow 21, OTC/OTCQX/OTCQB 24, backlog + order book 18, analyst 13, fiscal year 11,
  operating profit 12, dividend 26, share count 7, guidance 7, accounting controls 4, … — none explained in place.
- Today's SMID story alone: order book, royalties, licensees, backlog, free cash flow, accounting controls, cyclical.
- The only way to an explanation was leaving the report for Learn and searching — most beginners won't.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Money words, in plain words — tappable finance terms in the research text** | 10 | 2 | 0.8 | 3 | **5.3** |
| Watchlist "waiting for what" + timed check-in (overlaps the watchlist reasons + look back already shipped) | 5 | 1 | 0.6 | 3 | 1.0 |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |
| "Your file on a stock" — one timeline (overlaps History / report / look back) | 5 | 1 | 0.6 | 3 | 1.0 |

### The experience
1. In a report (Story, checklist notes, section verdicts, Risks, deep dives), money words get a quiet dotted
   underline — only the **first** time each appears in a card, so the research never turns into a wall of links.
2. Tap (or Enter) → a sheet: the word, its meaning in 1–2 everyday sentences, **In NWND's research** — the exact
   sentence it came from with the word picked out — *Why it matters* (when it does), and where to go next: **See NWND's
   number** (the metric on the Numbers tab, pointed out) and/or **More in Investing words** (Learn).
3. Words come from one shared, tested dictionary (`lib/plainWords.ts`, ~45 entries) built from what the research
   actually says; acronyms (SEC, AIM, FDA, OTC, ARR) only match in capitals; verbs that look like nouns are avoided
   ("the market values it" is not a market value).
4. (M2) *Words you looked up* on Learn + "I know this one" to stop underlining it; a one-time hint that underlined
   words can be tapped. (M3) the same on Today's pick card, deep-dive cards, tip answers and Compare; practice asks
   about words you looked up. (M4) polish.
5. Empty: text with no money words renders exactly as before. Outside a report (M1), text stays plain.

### Success signal
Word sheets opened per report view (target: ≥1 in 3 report views in the first week); fewer exits from a report to
Learn search; no drop in "Your call" taps from the report.

### Milestones (one run each)
- [x] M1 — Shared dictionary + matcher (`plainWords.ts`: longest match, word edges without lookbehind for older iOS,
  capitals-only acronyms, first-per-group marking, the sentence around a word) + 10 tests; `PlainWordsProvider` /
  `Worded` / `WordedParagraphs`; words in Story, checklist notes, section verdicts, Risks and deep dives; the word
  sheet (meaning, the sentence, why it matters, See the number / Investing words); smoke (marked once per card, sheet,
  quote, number link, keyboard, Today stays plain, 320px).
- [x] M2 — Make it yours: *Words you looked up* on Learn (device + account, `users/{uid}/learn/words`), "I know this
  one" in the sheet (stops underlining it; undo in Learn), a one-time "Tap an underlined word" hint on the first report.
- [x] M3 — Everywhere you read research: the deep-dive card on Today, tip answers (Today card, the tip screen,
  Your tips with its *Why not* list). Scope cut, on purpose: Today's pick card stays one plain link (a button inside a
  link is invalid and splits the tap target — the words wait one tap away in the report), and Compare has no research
  sentences (every number already has its ⓘ).
- [x] M4 — Practice on your words: a short "Do you remember?" round on Learn from the words you looked up (meaning
  → pick the word, with the sentence you met it in after answering).
- [x] M5 — Polish: copy review of every meaning (never advice) and of every *match* against all 17 drops — look-alikes
  no longer light up ("about a quarter of sales" is a fraction, not three months; "the outlook for hydrogen", "a proxy
  for", "acquire new customers", "the stakes are high"); a11y: every sheet is a real modal (focus moves to its title,
  Tab stays inside, page behind `inert`, focus back to the word), a word keeps its own name for screen readers (+ a
  short description of what the tap does); 200% zoom (320×568); motion: sheets slide in 220ms ease-out, no overshoot,
  none with reduced motion; final shots.

### Non-goals
No AI calls at read time, no change to the research pipeline or GUIDE; not a full dictionary (only words the research
uses); no hover-only UI (tap and keyboard first).

### References
Mobbin still needs a paid plan (search refused this run), so references are from known patterns, adapted not
copied: Apple Books / Kindle tap-a-word dictionary (meaning + your sentence), Robinhood's tappable underlined terms in
stock pages, Duolingo's word hints (dotted underline, tap for meaning); for M2, Kindle's Vocabulary Builder (words you looked up, with the sentence you met them in) and Duolingo's word list / “I know this” (Mobbin refused again: paid plan). Heuristics: recognition over recall, help in
context (Nielsen 10), progressive disclosure.

## Feature 9 (done): "One next step" — Today stops being a pile of cards

### Problem & job to be done
*"I open the app for two minutes in the morning. Show me the one thing worth doing — I can't choose between five."*
Every feature this week brought its own personal card to Today (tip answer, look back, money plan, next lesson,
practice), each with a big green button and a "Not now". On a normal demo morning a beginner scrolls past the pick
into four stacked calls to action — choice overload (Hick), no hierarchy, and the newest feature always fighting the
others for attention.

### Evidence from the current app
- `TodayScreen` rendered `TipAnswerToday`, `LookBackTodayCard`, `NextStepCard` (plan / lesson / practice) and the
  notification prompt one after another; `today.png` (before) is ~6 screens tall with 4 primary buttons below the pick.
- `NextStepCard` already hid all but one of plan / lesson / practice — the right instinct, but it silently dropped the
  others (a beginner with no plan never saw the next lesson), and it didn't cover the tip or look-back cards.
- The tip answer also appears in *Since your last visit* at the top, so it was on screen twice.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **One next step — Today leads with one personal card, the rest as a short ordered list** | 10 | 2 | 0.8 | 3 | **5.3** |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |
| "Your file on a stock" — one timeline of research, dives, calls, look-backs (overlaps History/report) | 5 | 1 | 0.6 | 3 | 1.0 |
| Portfolio value in money — no live price feed, would mislead | 6 | 2 | 0.3 | 5 | 0.7 |

### The experience
1. **For you** (below *Your call*): the most useful ready thing is shown as its full card (its own actions intact);
   everything else ready sits under it in **Also for you** — one quiet card of rows (icon · plain title · whose it is
   and how long · chevron), at most 3, then "n more after these".
2. **Order** (shared, tested `lib/todayFocus.ts`): what Claude did for you (tip answer) → your own calls (look back) →
   safety before money (plan check-in, then making a plan) → learning (next lesson, then practice). Explainable in a
   sentence, never a black box.
3. **Moves up**: "Not now" / finishing the lead hides it under its existing rules and the next row becomes the lead —
   no new storage, no new rules.
4. **Empty**: nothing ready → nothing shown (Today is the pick, your call and the tip check).
5. (M2) No duplicates with *Since your last visit*; snooze from a row; (M3) polish.

### Success signal
Fewer primary buttons below the pick (1 instead of up to 4); taps on Today's personal items spread to things that
used to sit at the bottom (lesson / plan); no drop in tip-answer opens.

### Milestones (one run each)
- [x] M1 — Shared `todayFocus` (order, one per kind, ≤3 rows, hidden count) + 8 tests; `useTodayFocus` gathers each
  source's own show-rules; `ForYou` on Today: lead card + *Also for you* rows; `NextStepCard` retired (plan cards
  exported); smoke updated (one full card, rows in order, look-back "Not now" moves the next one up).
- [x] M2 — No double billing with *Since your last visit* (a tip answer already listed there leads For you only once);
  "Not now" for a row from a small ⋯ button (≥44px); the lead says why it's first in
  one faint line ("Claude answered this for you").
- [x] M3 — Polish: copy review (never advice), a11y (list semantics, focus after the lead goes, 200% zoom), motion
  (rows slide up ≤200ms, none with reduced motion), final shots.

### Non-goals
No new data, no rules change, no change to when each card shows (snoozes and rests stay with their feature).
No ranking by engagement or ML — a fixed, explainable order.

### References
Mobbin needs a paid plan this run (search refused), so references are from known patterns, adapted not copied:
Duolingo's home path (one glowing next lesson, the rest visible but quiet), Robinhood / Public "to-do" stacks (one
expanded card, others collapsed), Apple Fitness+ "Up next". Laws of UX: Hick, Miller (≤3 rows), goal-gradient.

## Feature 8 (done): "Mornings about you" — a 9:00 note that leads with what's yours

### Problem & job to be done
*"I asked Claude a question / about a tip. Tell me when the answer is in — I won't think to go and look."* Three
features this week end with Claude answering *you* overnight (Ask Claude, the tip check, deep dives on stocks you
follow), but the only signal is the 9:00 push, and it always said *Today's pick: XYZ*. The answer you were waiting for
sat unseen until you happened to open the right screen.

### Evidence from the current app
- `apps/server/src/jobs/scheduler.ts` built every push from the shared pick (or "Deep dive day N: TICKER") and opened
  `#/today` — never "your question was answered", never a tip answer (a tip answer alone sent nothing at all).
- Setup's preview always showed the pick, so people couldn't see the notification was about them.
- Today's cards (answered question, *Claude answered your tip*) prove the moments exist; they just don't reach a
  closed app.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Mornings about you — personal 9:00 note + choices of what to hear about** | 7 | 2 | 0.6 | 3 | **2.8** |
| "What you paid" — track amounts and value (prices only as fresh as the research: misleading) | 6 | 2 | 0.4 | 4 | 1.2 |
| "What to watch next" — results dates per stock (needs new research fields + pipeline) | 6 | 1.5 | 0.5 | 4 | 1.1 |
| "Your file on a stock" — one timeline of research, dives, calls, look-backs (overlaps History/report) | 5 | 1 | 0.6 | 3 | 1.0 |

### The experience
1. **The note** (shared `morningNote`, used by the server and by Setup's preview so they never disagree): one a day,
   headline = the most personal thing ready — (1) *Claude answered your question on NWND* + the dive's short answer,
   (2) *Claude looked into Zephyr Hydrogen for you* + the verdict in plain words, (3) *Deep dive day 3: TIDE*,
   (4) *Today's pick*. Everything else rides along on one line (*Also: a tip answer on Acme · today's pick, KITS.*).
   Tapping opens the exact place (`#/report/<id>/dives`, `#/tips/<key>`, Today). Bodies ≤ ~150 characters.
2. **Setup → Morning notification**: the preview is your own note; *It leads with what's yours* lists the four steps
   with this morning's one highlighted.
3. **Choices (M2)**: *What should it tell you about?* — everything / only things about my stocks and questions (no
   pick-only mornings) / a weekly summary instead (Sunday 9:00) — saved on `users/{uid}` (no rules change), respected
   by the 9:00 job; Today's "notifications off" nudge offers the quieter choice instead of only on/off.
4. States: no data yet → example note; push blocked / unsupported → existing fix-it steps; a user whose data fails
   to load is skipped with a log line instead of stopping everyone's 9:00 push.

### Success signal
- Opens from the 9:00 push rise ≥ 20% for people with an open question or tip; ≥ 50% of answered questions/tips are
  opened within a day (today: only when people happen to visit).
- Fewer people turn notifications off; of those offered *only my stocks*, most pick it over off.

### Milestones (one run each)
- [x] M1 — Shared `morningNote` (order, also-line, deep links, short bodies, never advice) + tests; the 9:00 job reads
      each user's dives, questions and unread tip answers (last 24h) and sends it; per-user failures no longer stop
      the run; Setup preview built from the same function with the "what comes first" list; smoke.
- [x] M2 — Choices: what to hear about (everything / only mine / weekly summary), saved to the account, used by the
      9:00 job; Setup control; Today's notifications-off card offers the quieter option. (*Once a week* is honoured by
      the server but hidden behind `WEEKLY_CHOICE_READY` until M3 writes the summary.)
- [x] M3 — The weekly summary itself (Sunday): shared `weekInput` / `weeklyNote` — your week in one note (answers →
      tips → look-backs ready → new dives → the week's picks), most personal first, ≤150 chars, opens the one thing or
      Today; the 9:00 job builds it for *Once a week* people on Sundays (`weekInputFor`, look-backs counted with the
      app's own rule, now in shared `isLookBackDue`); Setup previews your own week and lists what it sums up;
      `WEEKLY_CHOICE_READY` on.
- [x] M4 — "Since your last visit" strip on Today, so a tap from the note (daily or weekly) lands on what's new.
- [x] M5 — Polish: copy review (never advice), a11y, motion, final shots.

### Non-goals
More than one push a day; price alerts (no live prices); email; a per-user notification time (later).

### References
Mobbin still needs a paid plan, so from known patterns: Robinhood / Public notification settings (grouped by what
it's about, plain choices), Duolingo's reminder that names *your* streak, Apple's notification summary (one digest
instead of many pings), Monzo's "what you'd like to hear about". M4 (*Since your last visit*): Robinhood / Public
home "updates" lists (one row per thing that's yours, tap opens it), Slack's "Catch up" / unread section with *Mark
as read*, GitHub's notification inbox (grouped, most personal first).

## Feature 7 (done): "Look back on your calls" — would you make the same call today?

### Problem & job to be done
*"A month ago I bought / skipped / sold a stock for a reason. I want to know if my reasons are any good — without
judging myself by a price that wiggles every day."* The app helps at the moment of a decision (Your call, the sell
check, the tip check) but never closes the loop. Beginners learn from outcomes (the price), which teaches the wrong
lesson half the time; the method says judge the reason.

### Evidence from the current app
- Reasons are already captured everywhere (why I bought it, why I'm watching / passing, why I sold), but once written
  they're only shown as italic quotes in History and on My 10 — nobody is asked whether they still hold.
- New research arrives on stocks you decided on (deep dives, your own story checks, times you nearly sold) and lives
  on separate screens; nothing lines it up against the call it might change.
- The 9:00 rhythm is "a new pick every day" — there's no slower, reflective ritual that builds judgement.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Look back on your calls — monthly review of buys, waits, passes and sells against what happened since** | 6 | 2 | 0.7 | 3 | **2.8** |
| "What's new on your stocks" inbox (dives, story checks, tip answers in one list) — overlaps Today's cards | 7 | 1 | 0.6 | 3 | 1.4 |
| Weekly recap push — touches the 9:00 pipeline, low decision value | 6 | 1 | 0.5 | 3 | 1.0 |
| Watchlist "buy when…" conditions — no live prices to trigger on | 5 | 2 | 0.4 | 3 | 1.3 |

### The experience
1. Entry: History (*Look back on your calls · 7 ready*) in M1; Today + My 10 in M2.
2. Full screen `#/lookback` (no tab bar, Esc/✕ leaves):
   - **Intro** — *Would you make the same calls today?* — the 3 calls in this round (reasons first, a mix of buy /
     watch / pass / sell, oldest first) and the one rule: *Judge the reason, not the price.*
   - **One call per screen** — *You added TIDE to your 10* · date · *Your reason then* (quoted, or "you didn't write
     one down") · *Since then* (new deep dives with their short answers, your story check, times you nearly sold —
     or "a quiet stretch is normal") · *Knowing what you know now, would you still buy TIDE?* (Yes / No — I see it
     differently / Not sure) → a calm follow-up with the one right next step (sell check, the research, or the story
     check on My 10 via `#/portfolio/<slot>`) · optional *A line for future you*.
   - **Done** — counts in words, your answers as chips, your notes, "4 more ready — 3 at a time".
- Due rules: a call is ready 30 days after you make it; once looked at it rests, except stocks you still own, which
  come back every 90 days. A new call on the same stock is due again.
- States: loading skeleton, load error with retry, nothing due ("Next up: PNTR, in 12 days"), no calls at all (→
  Today's pick), save failure keeps your answer with a retry.
- Saved at `users/{uid}/learn/lookback` (inside `users/{uid}/**` — **no rules change**), merged per stock by newest.

### Success signal
- ≥ 30% of people with a month-old call open a look-back within 2 weeks; ≥ 70% of starters finish the round.
- ≥ 25% of answers carry a line for future you; "different" answers lead to a sell check / research visit ≥ 40%.

### Milestones (one run each)
- [x] M1 — Pure `lookBack` logic (past calls, due rules, round mix, since-the-call events, follow-ups, summary, merge)
      + tests; `#/lookback` (intro → call → done, next round); saved to the account; History entry; `#/portfolio/<slot>`
      opens a holding; smoke.
- [x] M2 — Bring it to people: a monthly "Look back" card on Today (only when calls are ready, *Not now* snoozes),
      a line on My 10's health card, "Looked back · still holds" on History rows and the report.
- [x] M3 — Your notes, used: *Notes for future you* gathered on Learn ("Your rules from experience"), shown on Your
      call / the sell check for the same kind of decision; patterns ("you pass mostly over debt").
- [x] M4 — Polish: copy review (never advice), a11y (screen reader, keyboard, 200% zoom), motion, final shots.

### Non-goals
Grading calls by price or returns; any buy/sell verdict; reminders by push (later, if the card works); sharing.

### References
Mobbin still needs a paid plan, so from known patterns: Monarch / Copilot's monthly review (a short, finite list
you tick through), Day One's "On this day" (your own words, shown back), Duolingo's one-job-per-screen with
segmented progress (our lesson player), Annie Duke's *Thinking in Bets* — judge the decision, not the outcome.

## Feature 6 (done): "Heard about a stock?" — check a tip before you trust it

### Problem & job to be done
*"A friend / a YouTuber / an ad mentioned a stock. I want to know if it's any good — without being fooled, and
without knowing how to read filings."* Today the app only talks about companies Claude picked; the moment most
beginners actually put money at risk — acting on a tip — has no help at all.

### Evidence from the current app
- Every screen starts from Claude's own pick; there's no way to bring a company you heard of. History search for
  an unknown name just says "No companies match".
- The course teaches what a 100-bagger looks like, but nothing connects it to a tip from outside the app.
- Beginner losses often start with hype (paid promotions, "don't miss out", a price that already jumped) — the
  app's honesty about risk stops at its own picks.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Heard about a stock? — a tip check now, then ask Claude to research it in the daily run** | 7 | 2 | 0.7 | 3 | **3.3** |
| "What's new on your stocks" inbox + a personal line in the 9:00 push — touches the push pipeline | 6 | 2 | 0.5 | 4 | 1.5 |
| Watchlist "buy when…" conditions — overlaps "second look" + Ask Claude; no live prices | 5 | 2 | 0.5 | 3 | 1.7 |
| Weekly recap ("your week": research, calls, learning) — nice, low decision value | 6 | 1 | 0.6 | 2 | 1.8 |

### The experience
1. Entry: Today (*Heard about a stock somewhere else?* under the day's cards), History (a permanent row, and a
   search with no match offers *Heard about "Acme" somewhere? Check the tip* with the name filled in).
2. Full screen `#/tip` (no tab bar, 3-step progress, Esc/✕ leaves):
   - **Which company?** name or ticker. If Claude already researched it, the match shows right away with
     *open the research* (ticker exact, or a word of the name, 3+ letters).
   - **How did you hear about it?** one source (friend · social/YouTube/forum · news/TV/podcast · ad, newsletter or
     paid tips · came across it myself) + *What caught your eye?* (price shot up · low share price · exciting
     product · sales growing fast · someone I trust owns it · felt urgent), any or none.
   - **The tip check:** a headline about the tip, never the company ("2 warning signs — slow down"), notes most
     serious first (warning → keep in mind → good sign), each with a lesson or glossary link; then *Then check the
     company, like Claude does* — 4 questions (still small? high return on capital? owners with skin in the game?
     sensible price?) with glossary links; *Check another tip*.
3. (M2+) **Ask Claude to research it** → saved to the account, the daily run answers requests (a full report if it
   fits the profile, or a short plain "why it isn't a 100-bagger candidate"), the answer shows on Today and in
   *Your tips*.
- States: empty / numbers-only name caught with help text; nothing saved in M1.

### Success signal
- ≥ 15% of weekly active people run a tip check within 2 weeks; ≥ 50% of them reach the check step.
- (M2+) Requests answered within 2 daily runs; ≥ 40% of answered requests get opened.
- Qualitative: people who flagged a warning sign don't add that company within the same day.

### Milestones (one run each)
- [x] M1 — Pure `tipCheck` logic (notes per source/hook, ordering, summary, query cleaning, matching research) +
      tests; full-screen `#/tip` (which → heard → check); entries on Today and History (incl. empty search); smoke.
- [x] M2 — Ask Claude to research it: request saved at `users/{uid}/tips/{key}` (no rules change); `/api/public/queue`
      adds `tips[]` (counts, no user ids); GUIDE + draft format for tip answers (fits → pick, doesn't → short verdict);
      ingest writes the answer back to each requester; validator + tests.
- [x] M3 — Your tips: list with waiting / answered states on the tip screen and Today ("Claude answered your tip on
      ACME"), demo answers; smoke.
- [x] M4 — Polish: copy review (never advice), a11y, motion, final shots.

### Non-goals
Live prices or instant AI answers on the spot; judging the company from the tip alone; any "buy" or "sell" verdict;
a social feed of what others ask.

### References
Mobbin still needs a paid plan, so from known patterns: Robinhood / Public search (type a name or ticker, matches
appear right under the field), FINRA & SEC investor alerts on pump-and-dump red flags (paid promotion, urgency,
"it already jumped"), Duolingo-style one-job-per-screen with segmented progress (our lesson player), Morningstar's
"what to check" framing for the four questions.

## Feature 5 (done): "Practice with real research" — learn to read the numbers by doing

### Problem & job to be done
*"I've done the course and I understand the ideas — but when I open a report I still can't tell at a glance whether
31% growth or 27× free cash flow is good. I want to get confident reading these numbers myself, so I trust my own
call instead of just the fit score."*

### Evidence from the current app
- The course teaches the six ideas with one made-up check question each; once finished there is nothing to *practise*
  (the course card just says "Retake any of them").
- Every report already has graded numbers, "How it measures up" rulers, a bull and a bear list — real material for
  practice that today is only read passively.
- Beginners lean on the single fit score (Today ring, My 10 "Avg 100× fit"); the sell check and "Ask Claude" both
  assume people can read a report's numbers and risks on their own.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **Practice with real research: quick rounds built from your own reports (strong/okay/weak? which looks better? which line is a risk?)** | 7 | 2 | 0.8 | 3 | **3.7** |
| "What's new on your stocks" inbox + a personal line in the 9:00 push — touches the push pipeline; dives only exist for "researching" stocks | 6 | 2 | 0.5 | 4 | 1.5 |
| Watchlist "buy when…" conditions checked by the research — overlaps "second look" + Ask Claude | 5 | 2 | 0.5 | 3 | 1.7 |
| Decision journal timeline — History, sold/kept moments already cover most of it | 5 | 1 | 0.6 | 3 | 1.0 |
| Portfolio value in money — no live price feed | 6 | 2 | 0.3 | 5 | 0.7 |

### The experience
1. Entry: Learn → **Practice · Read real research** card under the course ("5 quick questions on the companies Claude
   researched for you… · About 2 min"; after a round: "Last round: 4 of 5 right · 3 rounds so far" + Practice again).
2. Full screen, no tab bar, 5-segment progress (same player as lessons). A round mixes three kinds, built from the
   newest 8 reports with full research:
   - **Strong, okay or weak?** — "NWND adds 2.1% more shares every year. For a 100-bagger, is that…" Only asked where
     the plain rule really gives the research's grade. After answering: right/not quite + the research's own sentence,
     and the report's **How it measures up** ruler with the rules.
   - **Which looks better?** — two of your companies, one number ("Looking only at cash minus debt…"). Teaches the
     direction (lower P/E, fewer new shares, smaller size are better). Skipped when too close to call.
   - **Which is a reason it could fail?** — one line from the bear list hidden among two from the bull list.
3. The first answer counts; the right one is always shown. No two grade answers in a row are the same, the same
   number on the same company is never asked twice in a round, and questions seen lately come last.
4. Results: "3/5", a kind verdict, and **What each one taught** — each question as one line (missed ones with their
   rule) that opens the exact spot in the research (Numbers with the metric pointed out, or Risks).
- States: loading skeleton; can't load → "Try again"; fewer than 3 questions → "Not enough research yet" + course
  link; Esc / ✕ leaves to Learn; works the same in demo (NWND + TIDE).

### Success signal
- ≥ 30% of people who finished the course play a round within a week; ≥ 40% of those play 3+ rounds.
- First-try accuracy per skill rises from round 1 to round 3 (stored per skill).
- More report opens of Numbers/Risks after a round (rows tapped from results).

### Milestones (one run each)
- [x] M1 — Pure `practice` logic (grade / pair / risk questions from real reports, round builder with variety and
      "seen lately", verdict, progress store) + tests; full-screen `#/practice` (question → feedback with the ruler →
      results that open the research); Learn card; smoke (answer all, results links, remembered, 320px).
- [x] M2 — Smarter rounds: more question kinds (twin engines — "which engine is doing the work?", checklist "does it
      pass?"), weighted toward skills you miss most; "Practice your misses" right after a round.
- [x] M3 — Bring it to people: practice follows the account (`users/{uid}/learn/practice`, no rules change); Today
      offers "Practice on today's pick" for course finishers (a round that starts with today's report).
- [x] M4 — Polish: copy review (never advice), a11y (screen reader, keyboard, 200% zoom), motion, final shots.

### Non-goals
Streaks, points, leaderboards or anything that rewards playing over understanding; made-up companies (practice uses
only research Claude actually wrote for you); any change to the research pipeline.

### References
Mobbin still needs a paid plan, so from known patterns: Duolingo (one question per screen, segmented progress, answer
feedback right under the options, sticky Continue), Brilliant (explain *why* after every answer, with a visual),
Khan Academy (review list of what you missed at the end), Morningstar / Seeking Alpha (grade + ruler for each number —
already our "How it measures up").

## Feature 4 (done): "Your money plan" — ready? how much? your rules

### Problem & job to be done
*"Before I put real money into tiny companies, I want to know I'm not about to hurt myself — and how much to put in
each — so I can start calmly and stick with it when a stock halves."*

### Evidence from the current app
- The app tells you **what** to buy and **how** (How to buy, Before you add), but never **whether you're ready** or
  **how much**. "How much" is one sentence buried in How to buy ("about a tenth of the money you've set aside").
- My 10 shows "Each stock 10%" — a percentage of nothing: the user never says what the 10 is worth to them.
- The Simulator asks for "Starting amount" and "Added every month" with made-up defaults; the sell check and lesson 6
  rely on "money you won't need for 10+ years" and "could you hold through a 50% drop" — never asked up front.
- Beginners' classic mistakes (investing the emergency fund, investing while carrying card debt, sizing so big a drop
  forces a sale) are exactly what breaks the hold-for-years method.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **"Your money plan": readiness check → amount → per-stock size, pacing, your own rules; shown where you decide** | 8 | 2.5 | 0.7 | 4 | **3.5** |
| Decision journal timeline (every call with your words) — History + sell check cover most of it | 6 | 2 | 0.6 | 3 | 2.4 |
| Weekly "your 10" ritual card — Portfolio health already lists these | 5 | 1 | 0.6 | 2 | 1.5 |
| Portfolio performance in money (buy price, gain vs index) | 6 | 2 | 0.4 | 4 | 1.2 — no live price feed |

### The experience
1. Entry: My 10 hero → **"Make your money plan · Are you ready, and how much per stock? · 2 min"** (and Setup →
   New to investing). Full screen, no tab bar, 3-step progress.
2. **Before any money goes in** — four honest questions, each Yes / Not yet / Not sure: safety cushion (3–6 months),
   expensive debt paid off, money can stay 10+ years, could watch it halve and not sell.
3. **How much for your 10?** — total set aside (typed or $1K/$5K/$10K/$25K), optional monthly top-up; live
   "About $500 per stock". Tiny buys → note on fees / fractional shares. "Start small" nudge if drops scare you.
4. **Your plan for the 10** — readiness verdict (*You're in a good place* / *Ready — start small* / *A step or two
   first* with what to do first and why), each stock in dollars, how much you already hold, pacing from the monthly
   top-up, the honest math of one stock (−$500 if it goes to zero · $500 → $50,000 as a 100-bagger), and **your
   rules** (tick the promises you'll keep). Never blocks: "not yet" still lets you save the plan for later.
5. My 10 then shows **Each stock $500** and "Your plan: $5,000 for the 10".
- States: unanswered → disabled "Answer all 4 · n done"; no/unreadable amount → disabled + "Type a number, like 5000
  or 5k"; absurd amount → "more than this plan handles"; ✕/Esc keeps the old plan; demo keeps its own plan.

### Success signal
- ≥ 35% of active users make a plan in their first two weeks; ≥ 20% of those answer "not yet" on a safety question
  (the check is catching real cases, not a formality).
- Users with a plan sell during a drop less often (sell check "price dropped" → Keep rate higher than without a plan).
- Adds made with a plan line showing ("Your plan: about $500 in X") vs. adds without a plan; Simulator "Use my plan" taps.
  (The app doesn't track real amounts per holding, so "bigger than your plan" can't be measured — dropped.)

### Milestones (one run each)
- [x] M1 — Pure `moneyPlan` logic (readiness, amount parsing, per-stock rounding, pacing, slot math, defensive read)
      + tests; full-screen `#/plan` (ready → amount → your plan & rules), saved on the device (demo separate);
      My 10 shows the plan and "Each stock $500"; Setup entry; smoke (keyboard radios, invalid amount, not-yet, 320px).
- [x] M2 — The plan where decisions happen: Add to my 10 / How to buy's "how much" step say "your plan: about $500";
      the Simulator starts from your plan's amounts ("from your plan" + reset); a sell check for "I need the money"
      reminds you of your cushion answer.
- [x] M3 — Follows you: saved to the account (`users/{uid}/plan/current` — inside `users/{uid}/**`, no rules change),
      merged with the device copy; Today nudge for people who have no plan yet (once, dismissible); "not yet" users
      get a gentle "ready now?" re-check after 30 days.
- [x] M4 — Polish: copy review (never advice), a11y (screen reader, 200% zoom), motion, final shots.

### Non-goals
Connecting bank or broker accounts; tracking real balances or prices; telling anyone what amount is right for them;
budgeting tools.

### References
Mobbin still needs a paid plan (checked 2026-12-08). Patterns from well-known apps: Wealthfront's and Betterment's
onboarding questions (one plain question at a time, answers that change the plan), Robinhood's investing-readiness
"before you invest" cards, Monzo/YNAB-style "set aside" pots (one big number, what it's for), Duolingo-style
segmented progress. Adapted to the app's calm, dark style; nothing is blocked, only explained.

## Feature 3 (done): "Ask Claude" — deep dives that answer *your* question

### Problem & job to be done
*"When I'm not sure about a stock, I want Claude to look into the thing that's actually bothering me — the boss, a
bigger rival, the price — and give me a straight answer, so I can make my call instead of waiting forever."*

### Evidence from the current app
- "Not sure yet — keep researching" is one tap with no way to say **what** you're unsure about. The daily run then
  picks a random uncovered angle (research/GUIDE.md step 4), so a user worried about the price may get a chapter on
  management.
- The app already knows the six angles a deep dive can take (`lib/deepDives.ts` ANGLES, shown as chips on the Deep
  dives tab) — but only as a passive "angles looked at" list, never as something the user chooses.
- After 2 dives the app nudges "Ready to decide?" — a dive aimed at the real doubt makes that nudge land sooner.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **"Ask Claude": pick the question your next deep dive answers, get a short answer first** | 6 | 3 | 0.7 | 4 | **3.2** |
| Decision journal timeline (every buy/watch/pass/sell/kept with your words) — History + sell check already cover most of it | 6 | 2 | 0.6 | 3 | 2.4 |
| Weekly "your 10" ritual card (story checks, second looks, lesson) — Portfolio health already lists these | 5 | 1 | 0.6 | 2 | 1.5 |
| Portfolio performance in money (buy price, gain vs index) | 6 | 2 | 0.4 | 4 | 1.2 — no live price feed |
| Free-text questions to Claude | 6 | 3 | 0.4 | 5 | 1.4 — the research queue is a public endpoint: free text could leak personal details; structured questions only |

### The experience
1. On a pick (Today → Your call, or the report), **"Not sure yet — keep researching"** opens a sheet: *What's holding
   you back?* Six plain questions, each with what Claude will look at — "Who runs it — can I trust them?", "Could a
   bigger rival crush it?", "What's the worst that could happen?", "Do customers stay and pay more?", "Is the price
   fair for what it could become?", "What's new in the latest results?" — plus "Not sure — let Claude choose".
   Questions an earlier dive already covered move down with "Looked at on Dec 5 — ask again to go deeper".
2. **Ask Claude to dig in** → Your call shows *Tomorrow's deep dive: Could a bigger rival crush it?* with **Change**;
   the Researching card on Today says "Your question: …".
3. The daily run sees, per report, how many users asked each question (`questions: { moat: 2, any: 1 }` — counts
   only, never who) and answers the most-asked one.
4. Next morning the deep dive opens with **You asked: Could a bigger rival crush it?** and a **short answer** in one
   or two sentences, then the full chapter and what it means for your call.
- States: nothing picked → button disabled with "Pick one — or let Claude choose"; save fails → toast with the error;
  closing the sheet changes nothing; demo mode works the same.

### Success signal
- ≥ 60% of "keep researching" requests carry a specific question (not "let Claude choose").
- Users who asked a question make a call (add / watch / pass) within 3 deep dives more often than before (baseline:
  share of researching reports still undecided after 3 dives).
- Fewer repeat "keep researching" on the same stock after a question was answered.

### Milestones (one run each)
- [x] M1 — Ask: pure `digQuestion` logic + tests; "What's holding you back?" sheet (keyboard radios, sticky action,
      covered angles marked); the question saved on `users/{uid}/decisions/{id}.question` (cleared on any other call);
      "Tomorrow's deep dive: …" with Change on Your call, "Your question" on Today's Researching card; the server
      queue reports `questions` counts per deep dive; research/GUIDE.md answers the most-asked angle first. Smoke + 320px.
- [x] M2 — Answer format: deep-dive drafts carry `angle` + `answer` (1–2 sentence straight answer); build-research
      validates them; ingest stores them on the chapter (+ `addedAt`); answered questions stop counting in the queue
      and on Your call; tools/research-context shows each dive's angle and the angles not covered yet; the chapter
      shows the question + short answer before the detail; tests.
- [x] M3 — Make it yours: "You asked" on the chapter that answered your question (Deep dives tab + Today's deep-dive
      card, which leads with the short answer), Your call says "Answered on Dec 8 — read it · ask another" instead of
      "Tomorrow's deep dive", "Ready to decide?" right after your question is answered; demo flow where NWND's
      question gets answered so every state can be seen.
- [x] M4 — Sharper questions + polish: report-specific questions from the research's own "must go right" list
      ("Is <X> still on track?"), copy review, a11y, final shots.

### Non-goals
Free-text questions (privacy — the research queue is public); chat with Claude; more than one question per day per
stock; changing how many deep dives run per day.

### References
Mobbin still needs a paid plan (checked again 2026-12-07). Patterns from well-known apps: Seeking Alpha's and
Morningstar's analyst Q&A ("the question, then the short answer, then the detail"), Duolingo-style single-choice cards
with a short hint under each option, Robinhood's bottom-sheet pickers with one sticky primary action. Adapted to the
app's calm, dark style.

## Feature 2 (done): "Thinking of selling?" — a calm check before you sell

### Problem & job to be done
*"When a stock I own drops (or jumps), I want a quick, honest way to tell whether I have a real reason to sell,
so I don't throw away a future winner in a panic — and if I do sell, I want to remember why."*

### Evidence from the current app
- In a holding's sheet, **"Remove from my 10" was one tap** — no pause, no question, no record of why. The only
  thing the app kept was "watchlist".
- The app already has every ingredient for a good decision, but scattered: "Why you bought it" (holding sheet),
  "Is the story still true?" (quarterly check), the bumpy road (Simulate), lesson 6 (holding through drops).
  Nothing brings them together at the one moment they matter: when the user is about to sell.
- The method's core claim (lesson 6, research guide): the biggest way to miss a 100-bagger is selling during a drop
  or right after a gain; the right reason to sell is a broken story.

### Candidates considered (RICE: reach × impact × confidence ÷ effort in runs)
| Candidate | R | I | C | E | Score |
|---|---|---|---|---|---|
| **"Thinking of selling?" guided check** — reason → what the method says + your own reasons & story check → your call, with a "why I sold" record | 6 | 3 | 0.8 | 3 | **4.8** |
| Decision journal timeline (every buy/watch/pass/sell with your words, revisit later) | 6 | 2 | 0.7 | 3 | 2.8 |
| Portfolio performance in money (buy price, gain vs index) | 6 | 2 | 0.4 | 4 | 1.2 — no live price feed |
| Weekly recap notification ("what changed in your 10") | 6 | 1 | 0.5 | 3 | 1.0 — needs pipeline changes |

### The experience
1. In a holding (My 10 → tap a stock), the destructive "Remove from my 10" becomes **"Thinking of selling?"**.
2. **Why** (full screen, no tab bar, 3-step progress): "What's making you think about selling?" — 7 plain reasons
   (price dropped · went up a lot · something about the company changed · a better idea · I need the money ·
   not sure anymore · added by mistake). One tap, then Continue.
3. **Think it through**: a calm label for how the method treats that reason (*Usually a reason to hold* / *A sound
   reason to sell* / *It depends*), one short explanation, **your own words from when you bought it**, 2–3 honest
   questions, the **story check-up right there** (or a one-line status when the research can't load), and links that
   help for that reason (bumpy road, lesson 6, Numbers → price, Compare).
4. **Your call**: Keep holding, or Sell and free the slot — with an optional "why, in a few words" that is kept on the
   watchlist as "Sold — <reason>. <your words>". Clear note: *the app never trades; sell in your broker app*.
   "Added by mistake" skips step 3.
- States: loading skeleton; empty/unknown slot → "That slot is empty now" + back; can't load → retry message;
  close (✕ / Esc) keeps everything as it is. Works the same in demo mode.

### Success signal
- Share of sell checks that end in **Keep**, by reason — target ≥ 50% for "price dropped" (the panic case).
- ≥ 70% of sells carry a reason; users who kept after a drop are still holding 3 months later.
- No rise in "how do I remove a stock" confusion (the flow stays ≤ 3 taps for "added by mistake").

### Milestones (one run each)
- [x] M1 — Pure `sellCheck` logic (reasons, guidance per reason with this holding's own story, steps, "why I sold"
      note) + tests; full-screen flow at `#/sell/<slot>` (why → think → call), entry from the holding sheet, sell
      saves the reason to the watchlist note, keep changes nothing; smoke test + 320px check.
- [x] M2 — Remember it: "Sold" shows as its own state on History / the report ("You sold after 5 months — reason"),
      and "kept after a drop" moments are saved on the holding and shown in its sheet ("You thought about selling
      on 3 Dec and kept it"); demo data for both.
- [x] M3 — Make each reason sharper: "something changed" lets you tick which "rethink if" item happened; "better
      idea" lets you pick the other stock and opens Compare with both; "need the money" mentions selling part.
- [x] M4 — Polish: copy review against the research guide, a11y (screen reader, keyboard, 200% zoom), motion,
      final screenshots.

### Non-goals
Trading or broker links; price alerts; telling anyone to buy or sell; scores for "good" decisions.

### References
Mobbin unavailable again (paid plan required). Patterns from well-known apps: Robinhood's and Public's sell order
review (a dedicated full-screen confirm step with a clear, distinct sell button), Duolingo-style one-question-per-page
with segmented progress, and the cooling-off pattern from Monzo's gambling block — gentle friction plus reflection, not a hard block. Adapted to the app's calm, dark style.

## Feature 1 (done): The 100-bagger course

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
- 2026-12-06 — Feature 2 "Thinking of selling?" M1: `lib/sellCheck.ts` + tests; full-screen check at `#/sell/<slot>` (why → think it through with your own reasons, the story check and the right links → keep or sell with a reason kept on the watchlist); replaces one-tap "Remove from my 10"; smoke steps incl. 320px. Next: M2 remember sells and "kept it" moments.
- 2026-12-06 — Feature 2 M2: sells are remembered — a "Sold" chip and "Sold after 5 months" in History, "Sold after … · … ago" on the watchlist, and on the report "You sold it today, after 5 months · Still on your watchlist" with "Why you sold" (buy back or pass still one tap). "Kept it" moments are saved on the holding (newest 10) and shown in its sheet ("Times you thought about selling"), and the next sell check opens with "You were here on Nov 13 too (the price dropped a lot) and kept it." Stored as `sold` on `users/{uid}/decisions/{id}` (survives watchlist↔pass, cleared on buying again) and `kept` on `users/{uid}/holdings/{slot}` — existing rules cover both. Demo data: HALO (sold) and a past drop on TIDE. Tests + smoke. Next: M3 sharper per reason (tick which "rethink if" happened; pick the better idea → Compare).
- 2026-12-06 — Feature 2 M3: each reason got its own sharp step — “something changed” shows the research’s “rethink if” list as tick boxes (ticked → “That’s on your ‘rethink if’ list”, the method’s own sell signal; “something else” → weigh it against why you bought it) and what you ticked goes into the sold note; “a better idea” picks the other stock (only ones outside your 10) and opens Compare with both; “need the money” adds “Sell only part — keep it in my 10”, remembered as “Kept some” on the holding (`part` on the kept moment, no rules change). The check now resumes where you left it after a trip to Compare/a lesson (30-min session draft; ✕ clears it). Fixed “Sold — i found a better idea” lower-casing. Tests + smoke (incl. 320px). Mobbin still needs a paid plan. Next: M4 polish (copy review, a11y, final shots).
- 2026-12-07 — Feature 2 M4 (feature complete): “Your call” now opens with a short recap of what you just looked at (your reason · how the method sees it · what you ticked / the stock you'd swap to), so the decision is made with it in view; radio groups work like native radios (one Tab stop, arrow keys/Home/End move and pick); the progress bar reads “Step 2 of 3: think it through”; copy no longer overclaims (“Many of the biggest winners fell by half or more”, matching lesson 6); smoke-checked keyboard, step names, the recap, and WCAG text spacing at 320px on the think and call steps. Tests for the recap and arrow-key logic. Mobbin still needs a paid plan. Next: pick the week's next feature.
- 2026-12-07 — Feature 3 "Ask Claude" M1: "Not sure yet — keep researching" now asks *What's holding you back?* (6 plain questions + let Claude choose; covered angles marked; keyboard radios; sticky action); the question is saved on the decision (`question`, existing rules) and shown as "Tomorrow's deep dive: …" with Change, and on Today's Researching card; `/api/public/queue` adds per-report `questions` counts (no user ids); GUIDE step 4 answers the most-asked angle first. Radio keyboard helpers moved to `ui/radio.ts`. Tests + smoke (keyboard, change, 320px). Next: M2 answer format (`angle` + `answer` on deep dives).
- 2026-12-07 — Feature 3 M2: deep dives now carry `angle` + `answer` (validated: a known angle; 30–280 chars, 1–2 sentences), ingest stores both plus `addedAt` on the chapter; shared `chapterAngles` / `answeredBy` (angle field first, title for older dives) — the queue no longer counts a question a later dive already answered, and Your call / Today stop saying "tomorrow: <question>" once it's answered; research-context lists each dive's angle and the angles not covered; GUIDE asks for a straight answer (yes / no / not yet / it depends on X). The chapter shows the question and its short answer before the detail (Deep dives tab; Today's fresh dive leads with it). Tests for angles, answered questions, the draft validator. Next: M3 "You asked" + answered state on Your call.
- 2026-12-07 — Feature 3 M3: your question, answered — Your call swaps “Tomorrow’s deep dive” for *Your question · answered today* with the short answer, **Read the dive** (opens Deep dives with that dive pointed out) and **Ask another**, then “Ready to decide?” right above Add / Watchlist / Pass; the dive that answered you says **You asked** (Deep dives tab + Today, where the card leads with *Make your call*); the Deep dives “Ready to decide?” card appears as soon as your question is answered (not only after 2 dives); asking again after an answer is a fresh question (“Ask another question” sheet, no “Question changed” toast). Demo: “skip to tomorrow’s deep dive” on Today answers NWND's question with one of six fictional dives. Tests (`answeredQuestion`, `answeredWhen`, `readyReason`, demo answers pass the draft validator) + smoke (answer → read → ask another, 320px). Next: M4 sharper questions from the research's own “must go right” list + polish.
- 2026-12-08 — Feature 3 M4 (feature complete): sharper questions from the stock's own research — the sheet opens with **<TICKER>'s plan**: each "must go right" item as *Still on track: <item>?* (up to 4; stored as `question: "goal:<n>"` on the decision, existing rules), then **Any company** with the six angles. Shared `goalIndex` / `isDigQuestion` / `answers`: only a dive with `goal: n` answers `goal:<n>` (it also counts as a `news` dive); the queue counts `goal:<n>` and adds `goals` with the item's words; drafts take optional `goal` (needs angle `news`, build-research checks it points at a real item); ingest stores it on the chapter; research-context lists each report's `goal:<n>` items; GUIDE step 4 says how to answer (on track / behind / too early, with the number). Everywhere the question shows (Your call, Today, toasts, "You asked", Ready to decide) quotes the item. A11y: the plan heading describes its radios (`aria-describedby`); one shared hint instead of three repeated ones. Demo: an on-track answer for each NWND item. Tests + smoke (pick → answered → "Checked on … — ask again for an update", 320px). Mobbin still needs a paid plan. Next: pick the week's next feature (Friday review is close — a small polish run or a new feature's M1).
- 2026-12-08 — Feature 4 "Your money plan" M1: `lib/moneyPlan.ts` + tests; full-screen `#/plan` — four readiness questions (Yes / Not yet / Not sure, arrow-key radios) → how much for your 10 (presets, monthly top-up, live per-stock amount, small-buy fee note) → your plan (readiness verdict with what to do first, each stock in $, what you already hold, pacing, the honest math of one stock, your rules); saved on the device (demo keeps its own); My 10 shows "Each stock $500" and the plan line; Setup entry. Smoke incl. invalid amount, not-yet path, 320px. Next: M2 plan in Add / How to buy / Simulator.
- 2026-12-08 — Feature 4 M2: the plan where decisions happen. Add sheet ends with *Your plan: about $500 in NWND* (stock n of 10, what stays set aside; a swap says "move about $500 from X to NWND"; "not yet" plans gently name the first safety step; no plan → "How much to put in?" invite); How to buy's step 2 becomes *Put in about $500 — your plan*; Simulator starts from your plan on a first visit, shows *From your money plan* or *Use my plan*; sell check "I need the money" shows what you told the plan about your cushion (and 10-year horizon). Pure helpers + 9 tests, smoke covers each. Next: M3 saved to the account + Today nudge + 30-day re-check.
- 2026-12-08 — Feature 4 M3: the plan follows you — saved to the account at `users/{uid}/plan/current` (inside `users/{uid}/**`, no rules change) and kept in step with the device copy (`lib/planSync.ts`: whichever copy was touched last wins, whole; read again before each save; a different account on the same device gets its own plan or none; offline keeps the device copy). Today shows one next-step card: people who've started (a lesson done or a stock in their 10) without a plan get *How much should go into each stock?* ("Not now" hides it for good), and a "not yet" plan gets *Ready now?* after 30 days with the steps you said came first → **Update my answers** (`#/plan/ready`, answers pre-filled, "Anything changed?") or **Not yet** (asks again in 30 days, `checkedAt`). Also: a broken saved date no longer crashes reading a plan. 11 new tests (merge, recheck timing, Today priority, sync incl. offline/other account) + smoke (invite → Not now, check-in → Not yet / update → ready, 320px). Mobbin still needs a paid plan. Next: M4 polish (copy review, a11y, final shots).
- 2026-12-09 — Feature 4 M4 (feature complete): copy review — the debt question now reads *Are you free of expensive debt?* (“No debt at all is a yes”, so “Yes” is never ambiguous), the verdicts speak from the person's own answers (“By your own answers…”, “most money guides put these steps before investing”) instead of telling them what to do; the honest math gains the line beginners meet first — *If it halves · common, even for winners −$250* — next to zero and the 100-bagger (“rare — and usually over 10+ years”), rows aligned the same at 390 and 320px; amount step: a total too small to split (under $100 → “A tenth of that is too small to buy”) and an unreadable or huge monthly amount are now caught instead of silently becoming $1 / $0, fields get `aria-invalid` + live help, quick amounts share one style ($1K $5K $10K $25K), Enter moves on; the plan card shows total and monthly on their own lines (no dangling “·”). Motion unchanged (existing ≤250ms page fade, off with reduced motion). 3 new tests + smoke (too small, bad monthly, Enter, 320px amount step). Mobbin still needs a paid plan. Next: Friday review — or a new feature's M1 if a build run comes first.
- 2026-12-09 — Feature 5 "Practice with real research" M1: `lib/practice.ts` + 12 tests — grade questions (only where the plain rule from "How it measures up" gives the research's grade), pair questions (direction-aware, skips near-ties), risk questions (one bear line among two bull lines), a round builder (mix of kinds, no repeats, no two same grade answers in a row, seen-lately last, works with one report), progress on the device; full-screen `#/practice` reusing the lesson player — answer → feedback with the report's ruler → results that open the exact spot in the research; Learn card with last round. Smoke: whole round, results links, remembered, Esc, 320px. Next: M2 more question kinds + practise your misses.
- 2026-12-09 — Feature 5 M2: smarter rounds — two new question kinds from the research's own numbers: **the checklist** (“NWND's founders and bosses own 22%. Does it pass ‘Founders run it and own a lot’?” — only lines a number decides, only where the research's pass/fail agrees with the number's “Strong” rule; ruler shown after; results open Story with that checklist line pointed out) and **the two engines** (*how growth compounds*: “30% a year for 10 years ≈ how many times bigger?” with the adding mistake ×4 as a wrong answer; *the price investors pay*: today's vs. fair multiple → helps / hurts / barely changes it, grey zone skipped). A round now mixes all five kinds and never puts two of a kind back to back. Rounds lean on weak skills (smoothed first-try misses), the Learn card says which (“Next round leans on gross margin and the price investors pay”), and results offer **Practice what you missed** (a round that opens with those skills, on a different question when there is one, tagged “A skill you missed”). Demo TIDE got its own engine numbers. 9 new tests + smoke (all five kinds in a round, every results link opens the research, misses round, checklist spotlight, 320px). Mobbin still needs a paid plan. Next: M3 practice follows the account + “Practice on today's pick” on Today.
- 2026-12-09 — Feature 5 M3: practice follows you and meets you on Today. Progress (rounds, per-skill results, recent questions, last pick practised) syncs to `users/{uid}/learn/practice` (inside `users/{uid}/**`, no rules change) via `lib/practiceSync.ts` — read before every save and merged (`mergePractice`: newest round leads, each skill keeps the copy that saw it most; order-independent), a different account on the device starts from its own, offline keeps the device copy. Today's next-step card, once the course is done: **Can you read NWND's numbers?** with *It asks about* chips → `#/practice/<pick>` opens with 2–3 questions on that pick (different kinds and skills, deterministic so the chips are exactly what's asked), tagged *Today's pick*, then mixes in your other research; results add *On today's pick, NWND: 3 of 5 right · Read NWND's full research*; ✕ returns to Today. Shown once per pick (gone after a round on it; *Not now* hides it for that pick). 13 new tests + smoke (card → round → results → gone, Not now, 320px). Mobbin still needs a paid plan. Next: M4 polish (copy, a11y, motion, final shots).
- 2026-12-10 — Feature 5 M4 (feature complete): the results now say what you answered on each miss (*You said Weak*, *You picked TIDE*, *You picked a reason it could win*) above the rule of thumb, so the review teaches the gap, not just the answer; keyboard play — A/B/C or 1/2/3 answers, Enter moves on (links and other buttons keep their own keys; the first answer still counts), with a small *Press A–C to answer* hint only on desktop-sized screens with a mouse; screen readers hear “Question 2 of 5:” before each prompt, and the “How it measures up” ruler moved out of the live region so only the verdict is read out; the ruler and score no longer animate with reduced motion (they were missed before); copy: engine 2 asks *If the price moves there, what does that do to your return?* (was the vague “If that happens”), the cards say *only you see your score* (was “nothing is graded but you”). 3 new tests (`yourAnswerLine`, `practiceKey`, engine-2 prompt) + smoke (desktop keyboard round with reduced motion, live region, focus on the next question, no hint on phones, every missed row names your answer). Mobbin still needs a paid plan. Next: Friday review — or a new feature's M1 if a build run comes first.
- 2026-12-10 — Feature 6 "Heard about a stock?" M1: `lib/tipCheck.ts` + 6 tests — notes for where the tip came from and what caught your eye (paid promotion, social hype and urgency are warnings; a jumped price, a low share price, an exciting product, a friend's tip are things to keep in mind; fast growth is a good place to look), most serious first, a headline about the tip never the company, query cleaning (`$nwnd`, numbers-only caught) and matching research you already have; full-screen `#/tip` (which company → how you heard → the check with lesson/glossary links and Claude's four questions); entries on Today and History (a no-match search offers the check with the name filled in). Also fixed a flaky practice smoke wait. Smoke: whole flow, known match, warnings order, learn links, 320px, History offer. Mobbin still needs a paid plan. Next: M2 ask Claude to research it (account request, queue, GUIDE, ingest answers).
- 2026-12-10 — Feature 6 M2: ask Claude to research a tip. The check's last step offers *Want Claude to look into Acme?* → **Ask Claude to research it** (one primary action; *Done* became secondary), saved at `users/{uid}/tips/{key}` (inside `users/{uid}/**`, no rules change; asking again starts fresh); a second check of the same company (any spelling — shared `tipKey`) shows *You asked today · Claude will look into Acme*, and an exact ticker Claude already researched opens that research instead. Pipeline: `/api/public/queue` adds `tips[]` (`key, query, requests, heardFrom, since` — counts only, no user ids; most asked first); GUIDE step 5 + draft `tipAnswers` (`researched` → a report, incl. a pick with `groups: []`; `not-a-fit` → answer + 2–4 reasons + sources; `not-found`), validated (keys, verdicts, 1–2 sentence answer, max 4/day) and checked by build-research (the report must exist); ingest stores `tipAnswers/{key}` (server only) and on every boot copies answers onto waiting requests — a repeat question within 30 days is answered from the stored one and leaves the queue; research-context lists past tip answers. Shared `packages/shared/src/tips.ts`. 13 new tests + smoke (ask → focus kept → waiting on re-check → known ticker opens research, 320px). Mobbin still needs a paid plan. Next: M3 *Your tips* list (waiting / answered) on the tip screen and Today, demo answers.
- 2026-12-10 — Feature 6 M3: *Your tips* — full-screen `#/tips` lists the companies you asked about: new answers first (marked **New**), then *Claude is looking into* (honest wait: “Asked today · usually ready by morning”, after 2+ days “still in the queue — the most-asked first”), then answered; `#/tips/<key>` is one answer — verdict and Claude's 1–2 sentences, **Read the research** (could fit), *Why not* reasons (not a fit), *Try again with the ticker* (couldn't find), *How the tip reached you* with the tip check's warnings recalled, *What Claude read* (sources open in a new tab) and the research date. Opening an answer marks it read (`seenAt` on `users/{uid}/tips/{key}`, merge, answered requests only — no rules change; asking again clears it). Today shows *Claude answered your tip on …* for the newest unread answer (+ “n more answers”); the tip check links *Your tips* with a summary, its answer card links the full answer; History gets a *Your tips* row and a search for a company you asked about points at the answer. Demo: ZPHR (not a fit, unread), TIDE (could fit) and a waiting Lumen Bio, with *Demo: skip to tomorrow's research* (an honest “this is the demo” answer). `lib/yourTips.ts` + 8 tests; smoke (Today card → answer → read → list, demo skip, History search, 320px). Mobbin still needs a paid plan. Next: M4 polish (copy review, a11y, motion, final shots).
- 2026-12-13 — Feature 6 M4 (feature complete): answers now show their age — *Research from November 2, 2026 · 41 days ago* on every answer (not only ones with sources), and an answer older than a month (`TIP_ANSWER_FRESH_DAYS`) offers **Ask Claude for an update** (on the answer and on the tip check's answer card; keeps how the tip reached you; the answer turns back into *Claude is looking into…* with focus moved to it); a name Claude couldn't find suggests the ticker right under the field (*Claude couldn’t find “Lumen Bio” last time. Try its ticker*), so “Try again” no longer leads back to the same answer; the tip check no longer shows an endless skeleton when research can't load; screen readers hear only *Claude already researched a matching company* while typing (not the whole list on every key); copy: the no-warnings headline is *No warning signs in this tip* — “that says nothing about the company yet” (was “A good start”, which could read as praise for the company); notes arrive a beat apart (200ms fade, 40ms stagger, off with reduced motion). Demo: an older Kestrel Mining answer. `needsUpdate` / `researchDateLine` / `notFoundBefore` + 4 tests; smoke (hint, update → waiting + focus, recent answer has no update; fixed a History search wait that could match the answer's “research” text). Mobbin still needs a paid plan. Next: pick the next feature.
- 2026-12-13 — Feature 7 "Look back on your calls" M1: `lib/lookBack.ts` + 14 tests (past calls from your 10 / watchlist / passes / sells, 30-day due rule and 90-day re-look for holdings, rounds of 3 with reasons first and mixed kinds, since-the-call events, follow-ups that point to the sell check / research / story check, summary, clean + merge); full-screen `#/lookback` (intro with *Judge the reason, not the price* → one call per screen → done with your notes and *Next 3*), saved at `users/{uid}/learn/lookback` (no rules change); History entry with *n ready*; `#/portfolio/<slot>` opens that holding's sheet; smoke steps incl. 320px. Next: M2 Today card + My 10 + "looked back" on History/report.
- 2026-12-13 — Feature 7 M2: Today's *Look back on your calls* card (only with calls ready; rests 2 weeks after a look-back or *Not now*; names the first 3 calls), a line on My 10's *How your 10 look* (stocks you own that are due, or your last look-back), *Looked back today · still holds* on History rows and your note for future you on the report's call; `offerLookBack` / `lookBackCard` / `reviewFor` / `holdingsLookRow` + 5 tests; smoke steps. Next: M3 — your notes for future you, used on Learn and at the next decision.
- 2026-12-13 — Feature 7 M3: your notes, used. Learn gets *Your rules from experience* (every line you left for future you, newest first, with where it came from — *KORA · a wait that still holds · today*; *Show all*; *Patterns in your calls* read from your own written reasons — *Most of your passes come down to debt · Both passes you wrote a reason for mention it* — and, after 3+ look-backs, *You changed your mind on 2 of 3 buys* / *You'd make 3 of your 4 calls again*; framed as what you weigh, never a grade; hidden until you've made a call; the next look-back one tap away). The notes come back at the next decision of the same kind: *You told future you* in the Add sheet (buys), the Watchlist / Pass sheet (waits and passes) and the sell check's think step (buys and sells), up to 2, a note on this same stock first (*Your note on TIDE*), then same-kind calls, then changed minds; *See all n notes* opens Learn at the card (`#/learn/your-rules`). Pure `futureNotes` / `notesFor` / `noteSource` / `reasonThemes` / `callPatterns` + 7 tests; demo: ALPN's pass is dated and a new pass (BRIK) so the debt pattern shows. Smoke: Learn card (notes, source, pattern, look-back link, 320px), Pass sheet note order, sell check leads with the note on TIDE. No rules change. Next: M4 polish (copy review, a11y, motion, final shots).
- 2026-12-14 — Feature 7 M4 (feature complete): following the one next step (*Thinking of selling? Take the calm check*, *Open TIDE's research*, *Check MRLN's story*) now saves your answer and note first — before, leaving that way threw the answer away and the call stayed due — with *Your answer is saved first.* under the link; Esc in the note field only leaves the field instead of closing the look-back and losing the half-written line; copy review against "never advice": the summary no longer promises *finding out before the market tells you* (now *you notice when your reasons change, not only when the price does*), "still holds" on a buy no longer says *owning a 100-bagger mostly means not selling it* (now that many of the biggest winners fell by half along the way), *Holding up isn't the same as being right*, and the 'you'd make them again' pattern says *Steady so far* instead of implying your reasons were right; Today's card says *the same call* for one call; the done screen no longer repeats the answer twice (each row: what you did and when + one chip) and note sources sit on their own line; the follow-up and the note field fade in (200ms, off with reduced motion). 2 new tests (no follow-up or summary for any kind × answer reads as advice or a price call) + smoke (Esc keeps the note, the next step saves the answer: History goes 4 → 3 ready). Mobbin still needs a paid plan. Next: pick the week's next feature.
- 2026-12-14 — Feature 8 "Mornings about you" M1: shared `morningNote` + 12 tests (your answered question → a tip answer → other dives → the pick; one *Also:* line; deep links to the dive / the tip's answer; ≤150-char bodies; no advice words); the 9:00 job (`morningInput` in `scheduler.ts`) reads each user's dives with the question they asked and unread tip answers from the last 24h — a tip answer alone now sends a note — and one user's failure no longer stops everyone's push; Setup's preview is your own note, with *It leads with what's yours* (this morning's step highlighted). No rules change. Mobbin still needs a paid plan. Next: M2 choices of what to hear about.
- 2026-12-14 — Feature 8 M2: *What should it tell you about?* in Setup → Morning notification — **Everything** or **Only what’s mine** (no buzz for a pick-only morning; the pick can still ride on the *Also:* line), saved as `morning` on `users/{uid}` (inside `users/{uid}/**`, no rules change) and read by the 9:00 job (`morningNoteFor`, `sendsOn` skips reading a user's data on days their choice sends nothing); the preview follows the choice (pick step marked *only on the “Also:” line*; a quiet line when nothing would be sent today); Today's notifications-off card offers **Only what’s mine** beside *Turn on*, and a blocked permission no longer toasts “You’re set”. *Once a week* works on the server but stays hidden until M3. +5 tests, smoke covers the choice and arrow keys. Next: M3 the Sunday summary + “since your last visit”.
- 2026-12-14 — Feature 8 M3: *Once a week* is live — the Sunday 9:00 note sums up your last 7 days (shared `weekInput` + `weeklyNote`: *Your week: your question on NWND answered* · *Also: a tip answer on Zephyr Hydrogen · 3 calls to look back on · 3 new picks (KITS, CLMB and 1 more).*; one thing → opens it, several → Today; empty week → no note); the 9:00 job reads the week's feed, dives with your question, tip answers and look-backs due (`weekInputFor`; the 30/90-day rule moved to shared `isLookBackDue` so app and server agree); Setup offers *Once a week*, previews your own week with *This is what Sunday's would say right now*, lists the 5 things it sums up (this week's marked) and says *Sundays at 9:00* (`whenLine`, incl. other time zones). No rules change. +11 tests, smoke covers the weekly choice. Next: M4 "since your last visit" strip on Today.
- 2026-12-15 — Feature 8 M4: *Since your last visit* on top of Today — where a tap on the 9:00 note (daily or Sunday's) lands. What's new for you since you last opened Today, in the Sunday note's order and sorting (shared `weekInput` now takes `since`): each answered question and each tip answer gets its own row (*Claude looked into Zephyr Hydrogen · Your tip · Not a fit*), then calls that became ready to look back on, new deep dives, and earlier picks (today's pick is left out — it's right below); every row opens the exact place. Hidden on your first visit and when nothing's new; opening Today again within 30 minutes is the same visit, so the strip stays while you tap through; never looks back more than 30 days (*It's been a while — here's the last 30 days*); up to 5 rows, the rest behind *Show n more* (focus moves to the first new row); *Mark as seen* → *All caught up* (focused, announced). Kept on this device (`hb.visit`; demo keeps its own and starts 3 days back). `lib/sinceVisit.ts` + 10 tests; smoke: strip, rows, no repeat of today's pick, row opens its link, quick return keeps it, 320px, Mark as seen sticks after reload. Demo: the newest holding moved a day past the 30-day mark so it isn't "newly due" on every reload. No rules change. Mobbin still needs a paid plan. Next: M5 polish (copy review, a11y, motion, final shots).
- 2026-12-15 — Feature 8 M5 (feature complete): Setup → Morning notification now reads in the order you act — preview, then the on/blocked state with its fix-it steps and button (was at the very bottom, under a long explainer), then *What should it tell you about?*, then the explainer folded under *What it leads with* (summary says this morning's lead, e.g. *This morning: a tip you asked Claude about*; the weekly choice shows *What Sunday's note sums up · 3 of 5 this week*); repeated lead lines dropped; 56px tap target, focus ring, 200ms fade off with reduced motion. *Since your last visit*: screen readers hear the count in the heading (*Since your last visit: 4 new*) instead of an unannounced badge. Copy re-checked against "never advice". Smoke checks the new order, the folded summary and opens it. Next: pick the week's next feature.
- 2026-12-15 — Feature 9 "One next step" M1: shared `todayFocus` + 8 tests; Today's personal cards now lead with one full card (tip answer → look back → plan → lesson → practice) and list the rest under *Also for you* (≤3 rows); `NextStepCard` retired; smoke covers one-full-card, row order and "moves up after Not now". Next: M2 no duplicates with Since your last visit, Not now from a row, why-it's-first line.
- 2026-12-15 — Feature 9 M2: nothing twice on Today — what *Since your last visit* lists (a tip answer, calls newly ready to look back on) is left out of For you while the strip shows it, and comes back after *Mark as seen* (Today now owns the strip's state via `useSinceVisit`; shared `todayFocus(ready, listedAbove)` with `sinceKey`); each *Also for you* row has a 44px ⋯ that opens *Not now* / *Not yet* with what it means (*Hidden for 3 days · the course is always in Setup → Learn*) — the same snooze its full card uses; Esc returns to ⋯, hiding moves focus to the list (or the lead's heading when it was the last row); the lead says why it's first when something else waits (*Up first · set your limits before real money goes in*). +5 tests; smoke covers no double billing, ⋯ menu (size, focus, Esc), hiding the last row, and the Lumen Bio answer landing in the strip. Mobbin still needs a paid plan. Next: M3 polish (copy, a11y, motion, final shots).
- 2026-12-16 — Feature 9 M3 (feature complete): when the lead goes from its own card (*Not now*, or finishing it), the next one slides up in 180ms (was the 420ms page rise; nothing slides with reduced motion), a screen reader hears *Up next: What makes a 100-bagger* (or *That’s everything for you today.*), and focus lands on the new lead's heading — or on *Heard about a stock…* when nothing's left — instead of falling to the top of the page; a row that comes into view after one goes slides in too. Only changes right after you tap or press something count, so sources settling while Today loads never slide, speak or move focus. Rows are `role="list"` (Safari drops list semantics from unstyled lists). Copy: *Up first* no longer repeats the plan card's own eyebrow (*your money limits come first*), the lesson says why it's ahead of practice (*the basics before the practice*), the tip says *Claude answered a tip you asked about*. +1 test (reasons never hurry: no now/quick/don't miss/!), smoke: list role, no slide on load, 320px no sideways scroll, lead goes → slide ≤200ms + focus + announcement, reduced motion → no animation. Mobbin still needs a paid plan. Next: pick the week's next feature (Friday review is close).
- 2026-12-16 — Feature 10 "Money words, in plain words" M1: shared `lib/plainWords.ts` (~45 words picked from what the research actually uses — backlog, free cash flow, OTC, dilution, guidance, accounting controls …) + 10 tests; in a report, the first time a money word appears in a card it gets a dotted underline (Story, checklist notes, Numbers verdicts, Risks, deep dives); a tap or Enter opens its plain meaning, the sentence from this stock's research with the word picked out, why it matters, and *See NWND's number* / *More in Investing words*. Demo NWND story gained one sentence with real research words. Smoke covers marking once per card, the sheet, the number link, keyboard, plain Today, 320px. No rules change. Mobbin still needs a paid plan. Next: M2 words you looked up + "I know this one" + first-time hint.
- 2026-12-16 — Feature 10 M2: made yours. Every word you open is remembered (shared `lib/wordsLog.ts` + 7 tests: newest first, where and how often, the sentence; merge across devices — latest look-up and latest *I know* win), synced to `users/{uid}/learn/words` via `wordsSync.ts` (inside `users/{uid}/**`, no rules change). The sheet gets **I know this word** → the word stops being underlined everywhere, with *Underline it again* right there (focus moves to it). Learn gets **Words you looked up** (meaning, *Where you met it* with the word picked out, Open the research, More in Investing words, I know this word; *Words you know · not underlined* with *Underline again*; a designed empty state that teaches the dotted words). A one-time hint in the first report's story (*Dotted words are money words…*) retires once you open a word or close it. Smoke covers hint, know/undo, Learn list, empty state. Next: M3 — words on Today's pick card, deep-dive cards, tip answers and Compare; practice on words you looked up.
- 2026-12-16 — Feature 10 M3: money words wherever you read Claude's research — the deep-dive card on Today (its short answer and paragraph) and every tip answer (Today card, tip screen, Your tips incl. *Why not*, one underline per answer). The provider now takes any source: the sheet says *In Claude’s answer on Zephyr Hydrogen* and drops *See the number* when there's no research behind it. *Dilution* also matches the plain way research says it (*selling / sold new shares*, +1 test; *sold shares* alone doesn't). Sheets: Escape now closes only the sheet (it used to also send Your tips back to the list) and focus returns to the word you tapped. Demo NWND dive answer says *switching costs*. Smoke: dive card words, tip sheet source + no number link, focus return, pick card has no buttons. Mobbin still needs a paid plan. Next: M4 practice on your words.
- 2026-12-17 — Feature 10 M4: *Do you remember?* — a quick round on the money words you looked up (`#/words`, from Learn → Words you looked up once you have 3+ words you're still learning; fewer → *Open one more word…*). Each word is asked either by its meaning (sentences that name the word, like *Also called the order book*, are dropped) or by the very sentence you met it in, word blanked out (*From NWND’s research — where you met it*); 4 answers, wrong ones from your other looked-up words first, never a word the clue names; after answering: the meaning or the sentence, and what the word you picked really means. Missed words come back first next round, then new ones, then ones rested 3+ days. Results list each word with its meaning; right twice in a row → *I know this word* right there. Learn card says *Last time: 3 of 4 remembered · 1 to look at again*. Answers kept with your words (`recall` + `lastRound` in `users/{uid}/learn/words`, merged across devices — no rules change). Shared `wordsQuiz.ts` + 9 tests, route test; smoke covers not-enough state, entry (44px), clue never gives the word away, sentence question, score, know offers = right answers, focus, 320px, Learn line, Esc. Mobbin still needs a paid plan (refs: Duolingo word review, Kindle Vocabulary Builder flashcards with the book sentence, Anki-style missed-first ordering). Next: M5 polish.
- 2026-12-17 — Feature 10 M5 (feature complete): checked every money word against every sentence in the 17 drops — 10 of 127 "quarter" hits were fractions (*Insiders own about a quarter*, *about a quarter of sales*) — now left plain via per-word `notBefore`/`notAfter` guards, while *in one quarter* and *the last quarter of each year* stay explained (also outlook/proxy *for*, *acquire new customers*, *the stakes are high*; acquirer now explained) + 3 tests (17 cases); meanings re-read for plain, never-advice copy (EBITDA, net cash, dividend, dilution names the share count). Every bottom sheet is now a real modal — focus moves to its title, Tab stays inside, the page behind is `inert`, focus returns to what opened it; sheets slide in 220ms ease-out (was 380ms with overshoot), none with reduced motion. Word buttons keep the word as their name, with a shared description. Smoke: modal focus/Tab/inert/return, 250ms cap, reduced motion, 320×568. Next: pick the next feature.
- 2026-12-17 — Feature 11 "Your file on a stock" M1: shared `lib/stockFile.ts` + 14 tests; **Your file on TIDE** on the report of any stock you've made a call on — 100× fit when you decided → now (read from the research as it stood that day, *after 2 deep dives*, *Case stronger*), then a newest-first timeline of Claude's first look, deep dives (*Read this dive* → that dive), your tip, your call in your own words, story check-ups, "kept it" moments and your look-back; 4 shown + *Show all*. Nothing on untouched stocks. Demo TIDE research now dated just before you bought it (it said researched 3 days ago but owned 6 months). No rules change. Mobbin still needs a paid plan. Next: M2 — links from My 10, the sell check and look-backs; *N moments* on History.
- 2026-12-17 — Feature 11 M2: the file is reachable from where you think about a stock — holding sheet entry (moments + fit then → now), the sell check's first step (*Case stronger since you bought it* + link), look-back summary rows, *N moments in your file* on History (same count as the report, from a shared `fileCount`); the spotlight route retries until the file loads and focuses its heading. Researching stocks get a file: your question quoted + *Coming up* next dive. +5 tests, smoke (sheet link 44px → spotlight + focus, sell line, History count, untouched row has none, waiting dive, look-back links). Mobbin not used this run (paid plan refused in earlier runs). Next: M3 polish.
- 2026-12-18 — Feature 11 M3 (feature complete): each timeline row now reads to a screen reader as one sentence (*Jun 21, you: You added it to your 10. Why you bought it: “…”* / *Dec 16, Claude: Deep dive: … Fit score up 0.6. …*), the visual pieces are hidden from it so nothing is read twice; every deep dive shows how it moved the score (*fit +0.6* / *fit −0.2*, true minus sign), so the then → now numbers add up on screen; long dive answers clamp to 3 lines (full text behind *Read this dive*); rows revealed by *Show all* fade in over 180ms ease-out, none with reduced motion; footnote now says the score is *not a signal to buy or sell on its own*; calls from an earlier year keep the year (*Nov 13, 2025*, *a year ago*). Shared `changeText` / `momentSentence` + 4 tests (23 total, incl. a never-advice copy check); smoke: one sentence per row, no double reading, fit chips, reveal ≤200ms, reduced motion, nothing spills out at 320px. Mobbin not used (paid plan). Next: Friday review this afternoon; then pick the next feature.
- 2026-12-18 — Feature 12 "What does 7.8 mean?" M1: the 100× fit ring on a report is now a button (*What it means*) that opens TIDE's 100× fit — band (*A rare fit*), what the score is and isn't, a 0–10 scale with the other researched companies and the rank (*Higher than 11 of the 16…*), *What lifts it* / *What holds it back* in the research's own words (each opens its checklist line or Numbers section), *How it moved* after deep dives, and a never-advice footnote. Shared `fitExplain.ts` + 16 tests (a section and its checklist twin on the same side show once); smoke. No rules change. Mobbin still needs a paid plan. Next: M2 — the explainer wherever the score shows (Today, Compare, My 10, History).
- 2026-12-18 — Feature 12 M2: the fit explained wherever the score shows. Today's pick ring is its own button laid over the card (the card stays one link — no button inside it) and opens the same sheet; Compare gets **Why one fits better** (*TIDE scores 0.8 higher. 3 lines read better for NWND and 1 for TIDE — Claude weighs some lines more than others.*: only the checklist lines and section grades that differ, widest gaps first, a section dropped when its checklist twin says the same, plus each company's own sheet); My 10's *Avg 100× fit* is a button → **Your 10's 100× fit** (band of the average, *3 of your 6 are a good fit or better*, each stock lowest first → its report with the fit sheet already open via `?focus=fit`); History's band words now match the sheet (*Rare / Good / Partial / Weak fit*, judged at one decimal so 6.96 shown as 7.0 is a good fit) and **What's the 100× fit?** lists the four bands with how many of the researched companies sit in each; Investing words' entry uses the four bands and points at the sheet, and the sheet links back. Shared `fitDiff` / `fitAverage` / `fitBandCounts` + 10 tests; smoke covers all four screens (no button in the pick link, 44px, focus return, rows lowest first, band counts add up, 320px). No rules change. Mobbin still needs a paid plan. Next: M3 — what would change it (must-go-right / rethink-if as up / down) and a practice question on reading the score.
- 2026-12-19 — Feature 12 M3: **What would change it** in the fit sheet — *Could go up if…* (checklist lines not proven yet, as *Claude finds proof for “Long runway to grow”* with the research's note; not the price line, which turns on the price, not on proof; then the research's *What must go right*) and *Could go down if…* (the research's sell signals), the source said once under each heading, every row opening its exact line (checklist, or the Risks tab's must-go-right / sell-signal line, now spotlightable as `must-N` / `kill-N`); copy: *moves with what it finds … not a forecast*. Practice gains a sixth kind, **Reading the 100× fit**: *what does 8.2 tell you?* (a profile match — not where the price goes, not how safe it is) and *which of these holds it back?* (a fail, else a line not proven yet, among two passes, each with the research's note); rounds now bring back the kind you haven't met lately, so the 5-slot round rotates through all 6. Shared `fitChanges` / `changeSource` / `fitQuestions` / `kindsByRecency` + 9 tests; smoke covers the section, no price-proof row, 44px rows, a down row → Risks spotlight, 320px, and a round that asks about the fit. No rules change. Mobbin not used (paid plan refused in earlier runs). Next: M4 polish (copy, a11y, motion, 200% zoom, final shots).
- 2026-12-20 — Feature 12 M4 (feature complete): the sheet now says how fresh the score is (*Last updated by a deep dive on Dec 19, 2026 · yesterday*, or *Score from Claude’s research on …*; after 90 days without a look it warns the score may be out of date) — shared `fitAsOf` + 3 tests; the scale lights up the score’s own band and dims the others; the unproven-line note reads *Not proven yet. The checklist says: “Already in most large ports.”* (was “Not proven yet: Already in most large ports.”, which read as a contradiction); the lift / hold counts read as “4 lines” to screen readers (not “dot 4”); the marker settles onto its spot (240ms) and revealed rows fade in (180ms), both off with reduced motion; at 200% zoom the score row wraps as whole phrases (was one word per line). Fixed the drivers screenshot, which showed “What would change it” instead of the holds. Smoke: freshness line, current band, count name, no motion with reduced motion, no sideways scroll at 195px. Mobbin still needs a paid plan. Next: pick the next feature (or Friday review).
- 2026-12-20 — Feature 13 "Find by what matters to you" M1: shared `lib/findTraits.ts` + 10 tests; History → *Find by what matters to you* (`#/find`): 4 starting points with counts, 10 trait chips in 4 groups (each says how many companies have it), live results best fit first with ✓ / ? / ✕ marks per trait, *Close — missing one*, plain no-match, *What these mean* sheet, a sticky *See the 2 companies* (moves focus to the results) only while they're out of sight; picks kept in the address so Back from a report keeps them; trait facts now ride on every report summary (no extra reads); smoke also waits for the fit sheet to settle before measuring rows (fixed a flaky check). Next: M2 — the match on the report + *Companies like this*.
- 2026-12-20 — Feature 13 M2: on every report, under the checklist — **What you look for** (*Has all 3 things you look for* / *Has 1 of the 3…* with ✓ / ? / ✕ per trait, from your last picks on Find; with none, *Pick what matters to you — TIDE has 4 of the 10 traits…*) and **Companies like this** (the researched companies sharing most of its traits: *QUIL · Shares 5 · Growing strongly, Makes real money and 3 more · 5.6 fit*; listing alone never makes two companies alike; one sentence per row for screen readers) with *Find more like this* (its 3 rarest traits) and a never-advice note. Finishing the course (and the finished course card) now offers *Use what you learned* → Find with the course's three traits. Shared helpers + 5 tests; smoke covers both match states, order, row label, 44px rows, links, 320px. TraitMarks shared between Find and the report. Mobbin still needs a paid plan. No rules change. Next: M3 — *What you look for* saved to the account; Today's pick says how it matches.
- 2026-12-20 — Feature 13 M3: *What you look for* is now a deliberate choice, saved to the account. Find's results carry a save bar (*Look for these on every report?* → Save → *Saved as what you look for · Every report and Today’s pick show how it matches, on all your devices* · *Stop using*); a different set asks *Make these what you look for? Instead of Earns a lot on its money, …* — so trying a starting point or *Find more like this* no longer silently changes the yardstick (M2 used your last search). Find's start shows **Yours** (one tap back to its results, with its count). Today's pick card gains **What you look for — Has all 3 things you look for** with ✓ / ? / ✕ marks (and a sentence for screen readers); nothing shows until you've chosen. Synced like words/practice: device copy for instant reads, `users/{uid}/find/lookFor` in the account, newest `savedAt` wins (a clear counts), another account on the device starts from its own. Shared `lookFor.ts` / `lookForSync.ts` + 7 tests; smoke covers no-save-without-asking, save/replace/stop, Yours, Today's match, reload, 320px. No rules change. Mobbin still needs a paid plan. Next: M4 — polish (copy, a11y, motion, 200% zoom, final shots).
- 2026-12-21 — Feature 13 M4 (feature complete): a starting point with no match says *None yet* (not a bare 0) and every count reads as a sentence (*3 companies have all of these*); only the results headline is announced when you tap a trait (the whole list was a live region and re-read on every tap); *What these mean* opens with **Reading the marks** (✓ / ? / ✕ with what each means); *Easy to buy* now says it's about how simple buying is, not how good the company is; the saved bar's *Stop using* sits under its text so the title stays on one line; *Clear* lines up with the headline; result rows fade in (180ms ease-out) and chips ease their colour, both off with reduced motion; rows wrap cleanly at 200% zoom. Shared `presetCount` / `MARK_LEGEND` + 2 tests (incl. a never-advice copy check); smoke: None yet, status = headline, no list-wide live region, reduced motion, 195px no sideways scroll, legend, Escape in the sheet stays on Find, Stop using ≥ 44px. Mobbin not used (paid plan refused in earlier runs). No rules change. Next: pick the next feature.
- 2026-12-22 — Feature 15 "Talk it over" M1: shared `lib/talkItOver.ts` + 10 tests (never more reasons to win than risks, ≤3 each; risks fall back to sell signals then must-go-rights; no downside → no upside; markdown stripped; your line quoted first, capped at 280; dated, not-advice footer); report header gets **Talk it over** (Copy overview becomes an icon) → sheet with your line (prefilled from your watch/pass reason, never a sell reason), *Ask them* question chips, the exact preview, Share (native) / Copy text; smoke incl. clipboard = preview, share stub, focus return, 320px. No rules change. Next: M2 image card + entry points on Today and the holding sheet.
