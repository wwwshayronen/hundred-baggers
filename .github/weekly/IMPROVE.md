# Improving what exists — plan

Focus since 2026-12-22: no new features; find what isn't good yet and make it good.

## Audit — 2026-12-22
Every main feature walked at phone size in demo mode, plus the code behind it. 1 = poor, 5 = excellent.
Scores are my reading of the screens and code; there is no usage data behind them.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Bad connection (every screen) | – | 1 | 1 | – | Failed loads were shown as an empty account: *Your first research arrives at 9:00*, *0/10* and ten empty slots, *No research yet*. **Fixed this run** (row shows how it was) |
| Today | 4 | 3 | 2 | 4 | On a day with only a deep dive, `pickId` is null, so it says *Your first research arrives at 9:00*. If a day has no research, the last pick still sits under today's date. Demo page is 2,686px long (3+ phone screens) |
| Add / swap | 4 | 3 | 2 | 4 | A swap overwrites the old holding: why you bought it, its story checks and *kept it* moments go, and no reason is asked. The sell check asks for all of that |
| Simulate | 4 | 3 | 4 | 3 | The *worst case* still gains 1.7% a year, and the *mediocre* case (two 20× stocks out of ten) beats the index fund. That's too rosy for a beginner |
| Keep researching | 4 | 4 | 4 | 4 | The sheet says tomorrow's dive comes *instead of a new pick*; it doesn't say that this goes on every day until you decide (`ingest.ts` skips your pick while any stock is being researched) |
| History | 4 | 3 | 4 | 4 | Undecided picks are opened one by one; rows run 5–7 lines in a narrow column, so few fit on a screen |
| My 10 | 4 | 4 | 4 | 3 | Good check-up, but four identical *Empty slot* rows push it and the watchlist far down |
| Numbers tab | 5 | 3 | 4 | 5 | Very long (5,353px); no summary at the top saying which of the five questions is weak |
| Compare | 4 | 4 | 4 | 4 | Clear headline; numbers where both are even take as much room as the ones that differ |
| Setup filters | 4 | 4 | 4 | 4 | Good explanations; doesn't say how strict the whole set is together |
| Story, Risks, Deep dives, 100× fit, Find, Tips, Learn, Look back, Money plan, Listen | 4–5 | 4 | 4 | 4–5 | Recently built and polished; nothing urgent found |

## Checklist (highest priority first, one run each)
- [x] **Talk it over — finish it** (left half-done in FEATURE.md, so it came before the audit).
  *Weak:* you could send a take, but the answer had nowhere to go, so it couldn't help you decide.
  *Now:* note what they said; it's there when you add, watch or pass. *Better when:* people who send a take also note an answer.
- [x] **Audit every feature** (above).
- [x] **A bad connection never looks like an empty account.**
  *Weak:* a failed load looked like you'd lost everything; offline, a save could spin forever, and Add could choose a slot from an old copy.
  *Now:* each main screen says what couldn't load and that your things are safe, with *Try again*, and loads by itself once connected.
  *Better when:* no failed load shows *0/10*, an empty slot or *first research* (checked in smoke on 7 screens).
- [x] **Today tells the truth about the day.** *Weak:* deep-dive-only days looked like a brand-new account; an old pick sat under today's date.
  *Now:* the heading names the day (*Today's deep dive*, *Yesterday's pick*, *Pick from Dec 4*), one line says why there's no new pick or when the
  next comes, a dive day has the dive and your call together, and an app left open overnight looks for new research by itself.
  *Better when:* new user, dive day, no-research day and normal day each show the right heading (11 tests + demo states in smoke).
- [x] **A swap keeps your story.** *Weak:* swapping erased why you bought the old stock; the list even showed 8.2 → 7.4 in green.
  *Now:* the sheet shows who leaves, whether the new one really scores higher, and why you bought the old one; one optional tap says why it goes.
  Its reasons, check-ups and *kept it* moments stay in its file (for a normal sale too). *Better when:* a swapped-out stock's file shows its whole
  history (tests + smoke).
- [x] **An honest simulator.** *Weak:* the worst case made money and mediocre beat the index; monthly money also flowed into the eventual
  winners, as if you knew them in advance, which lifted every result. *Now:* the examples are a loss, a shrug and a win; each says in words what
  happened to your money next to an index fund; monthly money is split evenly with the same odds. Saved scenarios stay; people on the old
  examples are offered the new ones. *Better when:* the defaults show a loss, a shrug and a win for any amount (tests + smoke).
- [x] **History: clear the undecided pile.** *Weak:* each waiting pick was its own trip, and rows ran 5–9 lines in a narrow column.
  *Now:* *Go through them* shows waiting picks one after another, best fit first and five at a time: what it does, one reason it could win, one thing
  that could go wrong, then pass / watchlist / later. The full report is one tap away and Back returns to the same pick. The list is about a quarter shorter.
  *Better when:* three waiting picks take under a minute (two taps each; the whole path is in smoke, not timed with a person).
- [x] **Numbers: the answer first.** *Weak:* 5,353px before you know what's weak, with the charts at the bottom, far from their question.
  *Now:* a card on top names the weakest answer and why, then lists all five; each leads to its numbers. Charts sit folded under their own question.
  Tapping any report tab brings its content up. The demo page is 3,536px, a third shorter. *Better when:* the weakest area shows without
  scrolling (checked in smoke on two companies at 390×844, + 5 tests).
- [x] **My 10: less empty space.** *Weak:* four identical empty rows, a cramped watchlist and "all fine" lines pushed what needs you down the page.
  *Now:* one row for all open slots (a new account gets one, not ten); your watchlist reasons use the full width; the check-up starts with what needs
  you most and folds what's fine into one line; the scores have a heading. *Better when:* the check-up starts within two phone screens with six stocks
  (was about 1,710px, now 1,454px; checked in smoke). The old measure, the watchlist within two screens, was already met (about 1,100px, now 915px).
- [x] **Keep researching: say how long it lasts.** *Weak:* it said *tomorrow*, but new picks stay paused until you decide. Passing on a stock also
  promised *a new one tomorrow* even while another stock kept picks paused. *Now:* the sheet says it before you ask, your call says it while it runs with
  every way to end it, and Today, the watch/pass sheets and the toasts know about other stocks still being researched. *Better when:* both places say
  it, and no call promises a pick that won't come (tests + smoke with one and two stocks). (Whether picks should continue meanwhile is Shay's call: it changes the pipeline.)
- [x] **Buying back keeps the first time.** *Weak:* adding a stock you once sold deleted the record of that sale and everything in it.
  *Now:* the sale moves to an `earlier` list in the same write, so the file shows every time you owned it. The Add sheet says when and why it left,
  with one question that fits that reason, and asks what's different now. *Better when:* buy → sell → buy again shows all three (tests + smoke).
  Sales already lost to an earlier buy-back can't be recovered.
- [x] **Picks reach people again, and only yours wait on you.** (Was: *History counts only your picks*.)
  *Weak:* checking how many picks went to other groups showed something bigger: from Dec 8 to Dec 24 every pick was tagged only `default`, and the
  server delivers by filter group, so nobody got it. Railway logs: *0 user feed(s)* and *sent to 0 device(s)* every day Dec 18–24 (older logs are gone).
  The research run made no request to `/api/public/queue` in those 7 days, so it didn't know the groups. History also counted every report as yours.
  *Now:* a `default` pick goes to everyone on the default filters, and the log warns when a drop reaches nobody. Only your own picks wait on your
  call (including the default ones since you joined that were never delivered); the rest sits under *More ideas*, with nothing to decide.
  *Better when:* the ingest log shows at least 1 user feed the morning after this ships; a new account starts with no pile (tests + smoke).
- [ ] **The research run reads the queue again.** (Needs Shay.) Until it does, people with their own filters get no picks, deep dives and tips you ask for
  aren't seen, and anyone keeping a stock researched gets nothing new. Likely cause: the app's address isn't allowed in that task's network settings.
  Checked again Dec 27: no request to the queue since Dec 25, and NGVC reached 0 people.
- [x] **Audit again** (table below, 2026-12-25).
- [x] **The app opens fast, and opens at all.**
  *Weak:* the whole app was one 1.48 MB script, sent uncompressed: a black screen, then Today after 9.2 s on a slow phone (slow 4G, 4× slower
  processor, demo data, production build). Railway's log shows the live app sending 1,058,850 bytes for its script on Dec 20. Nothing told browsers what to
  keep; offline only worked from the second visit; a missing file was answered with a web page.
  *Now:* 384 KB and 3.1 s, with something on screen within a second. Files are sent compressed, screens arrive when needed (the rest right after), the
  font is ours. One visit keeps the whole app on the phone; if the connection hangs, the kept copy opens after 2.5 s; a release while the app is open no
  longer strands you. *Better when:* Today needs under 400 KB of code (checked), and `tools/opening.ts` (in verify) passes: offline, hanging, new release.
  After merge: the `/assets/` files of a first open should total about 330 KB in Railway's log (plus the rest of the screens right after).
- [x] **Setup: how strict is all of it together?**
  *Weak:* each filter explained itself, but nobody could tell that five strict ones leave almost nothing; the page was 2,830px, Save sat at its bottom, and
  saving anything else on it (the notification choice) wiped unsaved filters. *Now:* the filters are summed up in one description, then tried on the
  companies Claude has really researched: *20 of 26 fit*, which filter narrows most, and who is left out and why. Each filter is one row that opens its
  control; the count and Save follow you while you change it. The notification choice is folded. Page 2,216px. The count is a feel, not the whole market
  (most were found with the standard filters), and the sheet says so; markets Claude hasn't looked in get no verdict. *Better when:* what Claude looks for
  and how strict it is show without scrolling at 390×664 (checked in smoke, + 11 tests).
- [x] **Compare: the differences first.** *Weak:* on the demo pair 6 of 10 numbers were even and took as much room as the 4 that differ (2,820px), and
  the numbers never said what a gap means. *Now:* what differs comes first, widest gap first, each with a sentence in years, dollars or your slice; the
  even ones wait in one line. A hair apart (49.9% against 51%) counts as even, not a win; a missing number is named instead of left as a dash. If the
  numbers favour one and the 100× fit the other, it says so. *Better when:* every difference fits in two phone screens on the demo pair (numbers end at
  1,228px, checklist lines at 1,675px of 1,688; page 2,211px; checked in smoke, + 4 tests). Pairs that differ on more run longer: the 26 researched companies
  differ on about 4 numbers per pair, 8 at most.
- [x] **Today: the pick higher up.** *Weak:* with a full *Since your last visit* the pick started at 517px of an 844px screen, under the news about it;
  the strip could also arrive after the pick and push it down while you read. *Now:* the strip shows its two most personal rows with the answer first
  (*Zephyr Hydrogen: not a fit*) and names the rest in one line that opens. If it isn't ready 0.4 s after the pick, it goes below it. The pick starts at
  347px. *Better when:* its name, score and what it does show without scrolling (score ends at 466px, what they do at 616px, tab bar at 772px; checked in
  smoke, also with a slow list). On a 664px tall screen (demo data) the last line of *What they do* can still sit behind the tab bar.
- [x] **Audit again, with real research** (table below, 2026-12-26).
- [x] **The story in parts.** *Weak:* real stories are 302–404 words in five unbroken paragraphs; the demo's was much shorter, so earlier audits missed it.
  *Now:* each paragraph has its heading (taken from its own opening where it has one) with its main point in view; a tap opens the rest, one button
  opens it all and is remembered. No sentence is rewritten; a story in another order shows as written. The demo story is now as long as a real one.
  *Better when:* all 27 real stories get five headings and lose no sentence (tests read the drops); the biggest worry shows without opening anything (smoke).
- [x] **What the research really expects, next to the score.** *Weak:* the research's own two-engine numbers come to 3–18× over 15 years (middle: about 6×)
  on all 27 companies, none near 100×, but that sat at the bottom of Story, so *5.5* had no meaning.
  *Now:* Today and the report say it under *What they do*: *If Claude's estimate holds for 15 years, the stock reaches about 9× today's price, not 100×.
  Getting there would take profits growing 36% a year, not 15%.* On the report a tap leads to the dials, which open on the same total; the score's sheet adds
  how far the other companies get (*None of the 27 … the furthest gets to about 18×*). No growth number in the research, no line.
  *Better when:* it shows without scrolling on the report (ends at 504px of 664 on the demo; checked in smoke, + 7 tests that also read the real drops).
  On Today a long *What they do* (KEYS: 8 lines, after days away) still pushes its last lines behind the tab bar.
- [x] **Pounds and euros beside dollars.** *Weak:* 12 of 27 companies report in another currency: the verdict said *£10.5M of cash* above a tile that said
  *$14M*, with no word on why. *Now:* the Numbers tab says once why there are two currencies and what £10M is in dollars; each dollar tile and its sheet
  show the same amount in the company's money (*$14M ≈ £10.5M*); money charts say *in US dollars*; Story and Risks explain £, € or zł (and pence) above the
  text; Compare and the copied brief say it too. The rate is the one the research states; without one there's a note but no converted amount.
  *Better when:* no Numbers section shows two currencies without that note (tests on the 12 real companies, + smoke on a new demo company in pounds).
  Not covered yet: Today, the listening player and deep dives.
- [x] **History: find your way in a long list.** *Weak:* 28 real companies made a 4,717px list of alike rows (many pitches start *A founder-run…*, most
  scores read *Partial fit*); Back from a report lost your filter, search and place; search results started behind the keyboard.
  *Now:* the ones you chose come first in full; the rest are short rows saying what each does, by when it was researched. *What they do* sorts them in
  a few plain groups that open with a tap; search also knows the sector and the country and shows results near the top; Back returns to your place.
  *Better when:* any company is found within two screens or one filter (six groups, one tap each, end at 1,020px on an 844px screen; the first search
  result is at 386px; Back lands within 4px; checked in smoke with 27 demo companies, + 12 tests, some on the real drops).
  By *Newest* the 28 real companies still take about 2.5 screens (2,564px page).
- [x] **Deep dives before the first dive.** *Weak:* no real company has a dive yet, so the tab was a promise in finance words plus ten source links.
  *Now:* it opens with the questions a beginner would ask; each shows what the research already says, in its own words, with a link to the rest. If that isn't
  enough, *Ask Claude to dig in* is right there with what it costs (new picks pause). The sources open in the sheet that already held them. A dive that
  hasn't come two days after you asked is called late, on the tab and at your call, instead of being promised every day.
  *Better when:* you can ask from the tab in two taps (smoke); every real company has a first answer to at least five of the six questions (test on the real drops).
- [x] **Deep dives after the first dive.** *Weak:* once a dive was in, the tab listed *Moat & competitors* and *Customers & unit economics* as chips you
  couldn't tap, and the first answers from the research were gone. *Now:* one list of plain questions, the ones a deep dive looked at first (the newest
  answer is already open, with a link to the whole dive), then the ones only the first research covers. A dive that checked one goal answers that goal,
  not *What's new*. Once your question is answered it's marked, and the list no longer promises another dive.
  *Better when:* no finance-word chips on the tab, and any open question is two taps from being asked (both checked in smoke, + 3 tests).
  Not covered: with many dives the page below the list gets long, because every dive is shown in full.
- [x] **Audit again** (table below, 2026-12-28).
- [x] **Risks: what kind, where you'd see it, what you said last time.** *Weak:* four flat lists with the good news first; *Decide now what would make you
  sell* had nothing to decide with, and the check-up you do on these same points in My 10 was never mentioned. *Now:* what could go wrong comes first, each under a
  plain heading (*Competition*, *The people in charge*) that opens what that kind of risk does in any company and what to look for. *What to watch* says
  where you'd see each sell signal (results, insider trades, news) and how to look; if you own it, your last answers sit beside each point, with the
  check-up one tap away. No sentence of the research is changed; one we can't place reads *Another risk* instead of getting a guess.
  *Better when:* most real risks get a heading (100 of 107, all read by hand; the other 7 say *Another risk*), and an owned stock's check-up is one tap from its risks
  (smoke, + 8 tests, some on the real drops). The headings come from word rules, so a new wording can miss or land under a neighbouring one.
- [x] **Story check-up: where do I look?** *Weak:* the check-up in My 10 asked up to nine questions without saying where to find the answers, and a repeat
  check-up came already filled in, so you could save it without looking. *Now:* the questions are grouped by the place that answers them (*In its results*,
  *When insiders trade*, *In the news*), each with one line on how and a search for that company. A repeat starts blank with *Last time: Still true* under each
  point, and one tap per place says nothing changed (never for a point you weren't sure of). Half-done answers stay on the device while you look things up.
  *Better when:* every point says where to look (test on all real drops) and a repeat shows last time's answers without answering for you (both in smoke, + 10 tests).
  The place comes from word rules, read by hand on all 28 companies. The links are web searches, so they can't promise the right page comes first.
- [x] **Tips: say when an answer is late.** *Weak:* asking promised *usually ready by morning*, and an old request said *Still in the queue* forever, though no
  run has read the queue since at least Dec 18. Asking for an update also erased the answer you had, with nothing coming back. *Now:* no promise of a time; after
  two days a tip is *late* everywhere (list, its own page, the tip check, History, the stock's file), with the four things Claude checks first and a search for
  each. An update keeps the old answer until the new one comes. *Better when:* no request older than two days is described as on its way (test over 40 days +
  smoke). Answers erased by an earlier update can't be recovered. The cause (the queue isn't read) still needs Shay, see above.
- [x] **Find: see the results while you pick.** *Weak:* on the demo the result started at about 830px, below all the traits, so a tap changed nothing you could see.
  With the real research a near-miss list could be 22 companies of three pills each. *Now:* a bar in view says who's left after every tap (*2 of 7 have both · NWND and
  QUIL*); each number says how many a tap would leave; no chip moves. *See them* folds the traits into your picks, first company at 480px of 844. Matches say what
  the company does, near misses only what they miss (5, then *Show all*). When nobody matches, it names the pick to let go of. *Better when:* the first company
  shows without scrolling once you've picked (smoke, 3 picks), and every number is what you then get (tests).
- [x] **Audit again** (table below, 2026-12-29).
- [x] **Simulate: start with your own stocks.** *Weak:* the tab asks *What could my 10 become?* and answered with ten invented stocks; the stocks you own, and the
  estimate in each one's research, were never mentioned. *Now:* it opens with your stocks: what they add up to after 15 years if every estimate comes true, next to an
  index fund, and what that hangs on (*If TIDE and VELA went to zero, an index fund would have done better*). Tap *Works out* to make one fail and see the total. A stock
  without an estimate is named and left out, never guessed. The invented endings follow, labelled as invented; their editor is folded. *Better when:* the answer shows
  without scrolling at 390×664 (ends at 350px) and one tap changes it (both in smoke, + 5 tests). On ten of the real companies in a row, the total is $56K–$86K for
  $10,000 put in (index fund: $32K), and losing the 4 or 5 biggest is enough for the index fund to win.
- [x] **Practice, Listen and Today: one currency, or say why two.** *Weak:* Practice asked about *$11M more cash than debt* and then explained it with *£8.5M*; Today, the
  listening player and deep dives didn't explain the second currency either. The player also read *C$121M* as "C121 million dollars" and *zł* as it's written. *Now:* Practice gives both
  amounts in the question, with one line on why (before you pick when the answers use that money); Today and deep dives carry the line; the player says it once, before
  the first amount, and names each currency. Rates written as *0.1006 USD per NOK* are read too. *Better when:* no question, spoken part or Today card on the real
  research shows other money without a word on it (tests on every drop, + smoke with a pick and a dive in pounds). Not covered: the text of *Talk it over*, which is in one currency.
- [x] **My 10 check-up: one visit, not five errands.** *Weak:* the demo's six stocks gave five separate to-dos, and TIDE appeared in two of them (story check, look-back), each on its
  own screen. *Now:* one to-do opens a visit (`#/checkup`) that goes stock by stock: your reason, is the story still true, would you buy it again, on one page with one save. Any part
  can be left for next time; start with any stock. The group facts (tied to one industry, weakest fit) stay as things to know, without a button. The card moved above the
  watchlist. *Better when:* no stock is named in two to-dos, and one path clears them all (both in smoke, + 8 tests).
- [x] **Audit again** (sixth table below, 2026-12-29, night).
- [x] **Buying it: in the stock's own money, and not forgotten.** *Weak:* 11 of the 30 researched companies trade outside the US, but the buying steps used dollars for all of them and never
  said London prices are in pence (JDG: *3,270p* is £32.70). Today's real pick (*London AIM*) wasn't recognised at all: *Check your broker*, and Setup and Find couldn't place it either. You learned
  where it trades at the bottom of the Add sheet. Adding ended in a short message; nothing said you still have to buy it, and the steps were gone. *Now:* a line beside your call says it before you
  decide (*Trades in London, in pounds*); step 2 shows what one share cost, on which day, and how many your plan's amount buys; step 3 warns about pence. After adding, the sheet says what's left
  to do, and the steps stay beside your call for two weeks. The price and rate come from the research's own words, never a guess. *Better when:* every company's market is known (test on all drops),
  every price and its date match what I read by hand in the 30 drops, and the steps are one tap away before and after adding (smoke, also at 320px).
- [x] **Add sheet: decide, don't scroll.** *Weak:* 1,640px in a 742px sheet, with *Add to my 10* at the very bottom; the three honest questions took 800px of it, and your ticks were thrown away.
  *Now:* one question open at a time, with what the research says about it; an answer folds it to a line and opens the next. *Not sure* is a real answer, with the way to find out under it. The button is
  always in view. Answers and your reason survive leaving the sheet (a day), are saved with the stock, and come back in its file, its check-up and the sell check (*you said you'd keep it if the price
  halved*). *Better when:* the first question ends at 411px and the button starts at 574px of 664, also checked at 320×640; the sheet is 1,166px long (all in smoke, + 6 tests).
- [x] **History: what's ready shouldn't sit under the list.** *Weak:* with a long list, *Look back on your calls (7 ready)* started at 2,671px and *Your tips (new answer)* at 2,875px.
  *Now:* one *Ready for you* card above the list: a new answer to a tip (opens it directly), picks to decide on, calls to look back on, each with how long it takes. Nothing ready, no card.
  What's only there stays below and isn't said twice. If tips load late they go under the list, so it never jumps. *Better when:* the card ends at 353px of 844 with 27 companies (smoke, also at 320px and
  with slow tips, + 4 tests). *Cost:* with all three ready the list starts 61px lower (655px).
- [x] **Audit again** (seventh table below, 2026-12-30).
- [x] **Watchlist: a second look that goes somewhere.** *Weak:* after two months a watched stock said *has what you were waiting for happened? Add it, or let it go*, with no way to find out and nothing to tap;
  it kept saying so until you bought or passed. *Now:* the nudge is a button. It opens your reason with a card for each thing you named: the price (what one share cost then, and what the research's own
  yardstick says about it), new results (how old the numbers are, good signs and warning signs), understanding it, a free slot, or why you sold it. Then three answers that each finish it: not yet (asks again in
  two months), add, or let go. Also on the report at any time. *Better when:* every reason the app offers gets something of the company's own (test on all real drops, prices and yardsticks read by hand), and
  *not yet* stops the asking (smoke). *Not covered:* the reason is read with word rules, so words it can't place get a plain news search. The app still doesn't follow prices.
- [x] **The report: its four parts within reach.** *Weak:* Story, Numbers, Risks and Deep dives started at about 810px of 844 on the demo report, under six blocks, and scrolled away, so going from the end of
  Numbers to Risks meant going back up. *Now:* the parts are on the first screen (they end at 655–709px, the tab bar starts at 772px) and stay at the top while you read; a tap starts any part from its first line.
  Listen and the sources share one row; the estimate is one short line (the rest is in its sheet and at the dials). Back from another screen returns to the part you were reading. *Better when:* smoke checks all of this
  on three demo reports. *Not covered:* on a phone browser with its own bars showing (about 664px high) the parts still start just under the fold.
- [x] **Look back: something to judge with.** *Weak:* for a watched or passed stock the look-back asked *would you still wait?* over *No new research since*, though the second look knew what to check.
  *Now:* *To judge it by* sits above the question, one row per reason, the first one open. Watched: the second look's own cards. Passed: what the research said about your doubt, and what would prove you
  wrong (or that the research saw no such problem). Sold: what you had marked as broken, or whether the business kept going; a sale for money says it wasn't about the company. *Better when:* no quiet look-back
  has only an empty *Since then* (every one-tap reason on all real drops, + smoke), and the question starts on the first screen for a pass (693px of 844). *Not covered:* with a long first row (a watched stock's
  price) the question starts just under the fold; your own words are read with word rules, and words they can't place get what must go right and a news search.
- [x] **Audit again** (eighth table below, 2026-12-31).
- [x] **Signing in: the front door.** *Weak:* one sentence about companies that *could grow 100×*, nothing to look at and no word on risk. When Google sign-in failed you got *Firebase: Error (auth/internal-error).* for
  a few seconds; in the installed app a failed or cancelled sign-in said nothing at all; inside Instagram or Facebook, where Google refuses everyone, nothing explained it. The demo's way out was at the bottom of Setup.
  *Now:* the pitch says why a company could fail too, with a made-up example under the button. A failure stays by the button in plain words, with what to try; a code only when there is something to pass on. Coming back
  from Google without an account is said. Inside another app the way out comes first (*Try here anyway* stays). Someone who signed in here before gets *Welcome back*; a link says what it opens. The demo badge leads to
  *Leave demo and sign in*. *Better when:* no failure is silent or in Firebase's words, and the button is on the first screen (smoke, with Google blocked, a wrong address, offline, Instagram; + 9 tests).
  *Not covered:* a real Google account can't be used in the check, so the working sign-in needs one try by hand after the merge. In-app browsers that don't name themselves aren't recognised.
- [x] **Waiting picks: every answer in one place.** *Weak:* going through them offered only Pass, Watchlist and later; to add one or have Claude dig deeper you left for the full report and found *Your call* there.
  *Now:* Add to my 10, Dig deeper, Watchlist and Pass sit together, the same size, under the case for and against. Adding asks the same questions as on the report, shows how to buy, then *Next pick*; asking for a deep dive
  says first that new picks pause, and the round's last page says it again. *Later* moved to the top corner. Without the research, adding and digging are off and the page says why; a failed load has *Try again*.
  *Better when:* each of the four finishes a pick without leaving the round, and all four show under both sides of the case at 390×664 (both in smoke). *Not covered:* *Read the full report* still needs a scroll when
  both sides show; *Try again* isn't in smoke; deep dives asked for here wait on the same queue fix as everywhere else.
- [x] **A stock in My 10: what you came for first.** *Weak:* tapping a stock opened a sheet where *Open the research* and *Thinking of selling?* sat under the whole check-up form.
  *Now:* your reason first, then four rows that each say how they stand: the check-up (due, half done, or how it came out), the research (deep dives since you last looked), your file, and selling. The check-up is a second
  page of the sheet with a way back; links that ask you to check a story open it directly (`#/portfolio/2/check`). A long reason and what you said when adding it are behind *More*.
  *Better when:* the last action ends at 635px of 664 on the demo's fullest stock (smoke, + 7 tests). *Not covered:* at 320×640 *Thinking of selling?* still needs a short scroll; a new deep dive counts as new until your
  next check-up, even if you've read it.
- [x] **Audit again** (ninth table below, 2027-01-01).
- [x] **The phone's Back does what you expect.** *Weak:* nothing in the app knew about the phone's own Back (button or edge swipe). With a sheet open it left the page underneath; on step 3 of the sell check or the money plan it
  threw you out of the whole thing; in the first-visit tour it left the app. ✕ on a lesson or the sell check added a page instead of going back, so Back reopened what you had just closed.
  *Now:* Back takes away what's on top: the sheet, then the step, then the page (all sheets; tour, lessons, sell check, money plan, tip check, the check-up inside a stock). ✕, Done and *Next lesson* leave nothing behind to reopen.
  ← on a page opened from a notification leads to Today, also after a sheet. *Better when:* one press closes one thing and never more, at the same place on the page, with what you typed kept (smoke walks it in a real browser, + 15 tests).
  *Not covered:* rounds without a way back of their own (practice, look back, My 10 check-up, waiting picks) still close with one Back; if the app was opened right on a page, one extra press can be needed to leave the app after
  closing a sheet with ✕. Tried in Chromium only, not on a real iPhone or Android phone.
- [x] **Compare: what now?** *Weak:* after every difference the page ended with two links to the research. It never said which of the two you own, watch or passed on, and there was nothing to do with what you learned.
  *Now:* each company says where it stands with you, and *What now?* follows the last difference: add to a free slot, swap these two, watch or pass, in the same sheets as on the report, with your own reason shown. Green only for a good fit
  you haven't decided on; a near tie, a partial fit, a pass or a stock you're watching gets no push. After a swap made from the sell check, going back says the stock has left instead of asking about the new one.
  *Better when:* the next step starts right after the last difference and is one tap (demo: 1,682px → button ends at 2,027px; smoke, + 15 tests). *Not covered:* the demo has free slots, so a full 10 is covered by tests only.
- [x] **Simulate: your money next to what it changes.** *Weak:* the amount, the monthly sum and the index rate sat more than two screens down, under the endings and the chart they change, so moving one showed nothing.
  *Now:* one card: 10 or 20 years, the four results with what each means in a few words, and the amounts right under them. What happens in each ending comes next, then changing the endings (each now shows its own result there), then the chart.
  Emptying the amount box no longer leaves a 0 in front of what you type, and the monthly slider keeps its scale while you drag.
  *Better when:* a change and its result are on the same 664px screen (demo: all of it ends at 553px, tab bar at 592px; smoke checks that $500 more a month changes all four results, + 2 tests).
  *Not covered:* at 320px wide the last slider can touch the tab bar. *Your stocks* at the top uses a tenth of the starting amount, so that total still changes out of view; its footnote now says so.
- [x] **Today's corner button, and looking a word up.** *Weak:* the only button in Today's header was an unlabelled copy icon that copies a long brief for another AI. Learn had no way in from Today except cards that come and go: it sat in
  Setup. Its word search came after the course, practice, notes and words cards, and knew 27 words: of the 48 money words the research underlines, 34 (backlog, dividend, guidance, EBITDA …) gave *No words match*.
  *Now:* the corner says **Learn**, every day, also before the first research arrives. Learn opens with *What does a word mean?*; typing puts the meaning right under the box, no second tap. It knows all 48, plus *stock*, and understands
  other spellings (*diluted*, *10-k*), half-typed words and questions (*what is a dividend?*). The report's copy button says *Copy for AI*. ← on Learn leads to Today when there's nothing to go back to.
  *Better when:* no icon-only button in Today's header; the box ends on the first screen (demo: 229px of 664); every underlined word is found (a test walks all 48; smoke looks five up from Today, 320px and 200% zoom too).
  *Not covered:* words nobody has written an entry for (*IPO*, *stock split*) still say so; the box doesn't search company names.
- [x] **Audit again** (tenth table below, 2027-01-02).
- [x] **Risks: every one named, and checked against the company's own numbers.** *Weak:* the headings come from word rules written for the companies we had on 28 Dec. On the seven picks since, 13 of 25 risks were only *Another risk*, among
  them $71M of net debt and a price of 36× profit. An opened heading asked *Does it bring in more cash than it spends?* and left you to find out. *The founder or CEO sells…* was filed under news, not insider trades.
  *Now:* the rules cover how the newer research writes, with four kinds that were missing (the need could fade, customers can walk away, earns little on its money, one weak link). Under *What to look for* come the report's own graded numbers
  for that kind, with one line on whether the risk already shows; a tap explains the number in place. No verdict where a number only helps you judge (the people in charge, competition, the economy).
  *Better when:* 129 of 130 real risks have a heading (was 110), the other one being an analyst's rating; most have a number (test); opening and closing a number keeps your place (smoke).
  *Not covered:* still word rules, so new wording can miss again; the tests now print a warning when the newest 8 companies have more than 3 without a heading. The rules were read against 128 other sentences from the stories and no label looked wrong, but
  that was my own reading. Look back's *What to look for* uses the same kinds, without the numbers.
- [ ] **Sales growth: the pace and the history must not contradict each other.** *Weak:* the tile shows this year's pace with the history of sales under it. W7L: *−8.4%*, *Weak*, then a green *Up every year*. JDG: *−21%*, *Up 3 of 4 years*.
  Also SMID, TXT, TFW, CER, HCKT (*Holding steady*). *Instead:* say what the history is about and let the newest year speak (*Sales grew for years, now falling*), no green when the pace is weak. Same on Compare, the number's sheet and in Listen if they use it.
  *Better when:* no real company shows a falling pace next to a green trend (test on all drops).
- [ ] **Find: close matches worth looking at.** *Weak:* with *Earns a lot on its money* and *Long runway to grow*, 6 match and 26 *miss one*; the first five all say *Long runway to grow · Not proven yet*, in a label that breaks over two lines. *Instead:* group them by what's
  missing, and tell *not proven yet* from *no*. *Better when:* each missing trait is said once, and a clear no comes after an unproven one.
- [ ] **Long company names.** *Weak:* today's pick reads *Innovative Aerosystems, I…* on Today, and the report spells out the old name in brackets. *Instead:* drop the legal ending and the former name where space is short (the full name stays on the report).
- [ ] **Audit again** once these are done.

## Audit — 2026-12-25
Same method, plus the production logs and a slowed-down phone. Only what moved or is weak is listed; the rest kept its earlier score.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Daily delivery | 5 | – | 1 | – | Live today: *IXX, 0 user feed(s)*, *sent to 0 device(s)*. Fixed on this branch; it stays broken until this PR is merged |
| Opening the app | – | 1 | 2 | – | 9.2 s to the first content on a slow phone, 3+ s of black. **Fixed this run** |
| Compare | 4 | 3 | 4 | 4 | 6 even numbers take as much room as the 4 that differ |
| Setup | 4 | 3 | 4 | 3 | No word on how strict the filters are together; long page |
| Today | 4 | 4 | 4 | 4 | Says the right thing on a normal, quiet, dive and first day; the pick starts at 517px under *Since your last visit* |
| History, My 10, Simulate, Numbers, Add / swap, Keep researching | 4–5 | 4 | 4 | 4 | Reworked this week; nothing new found |

Seven days of web logs show one real visit (Dec 20), so these are my readings, not usage data.

## Audit — 2026-12-26, with real research
The app loaded with all 27 researched companies instead of the demo ones (a scratch build, not committed). Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Story | 4 | 2 | 4 | 5 | 302–404 words, five paragraphs up to 109 words, no headings. **Fixed this run** |
| 100× fit score | 3 | 3 | 4 | 4 | Every score is between 4.4 and 6.2: 19 *Partial fit*, 8 *Weak fit*. KEYS is *Strong on 3 of 5* and passes 5 of 7 checks, yet scores 5.5; the reason (its own numbers reach about 8.6×) was at the bottom of Story. **Fixed the same day** |
| Numbers | 5 | 3 | 4 | 5 | 11 of 27 mix pounds, euros or złoty in the text with dollars in the tiles, unexplained |
| History | 4 | 2 | 4 | 4 | 4,634px for 27 companies; a dozen rows look alike |
| Deep dives | 2 | 3 | 3 | 2 | 0 dives in 27 reports (the research run doesn't read the queue, see above); the tab is mostly source links |
| Share price chart | – | – | – | – | 26 of 27 reports have no price history, so the chart almost never shows. The guide calls it optional; changing that is a pipeline choice for Shay |

## Audit — 2026-12-28
The features earlier audits skipped, from this run's screenshots and the code, plus the production logs. Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Risks tab | 3 | 3 | 4 | 2 | Four lists of plain sentences, good news first, no link to the check-up on the same points. **Fixed this run** |
| Story check-up (My 10) | 5 | 2 | 4 | 3 | Up to nine questions, no word on where to find an answer. **Fixed the same day** |
| Heard about a stock? | 4 | 4 | 1 | 4 | Promises *usually ready by morning*; the queue isn't read, and an old request never says it's late. **Wording fixed the same day**; the queue waits for Shay |
| Find by what matters | 4 | 2 | 4 | 4 | Results start below every trait (about 830px of 844). **Fixed the same day** |
| Daily delivery (live) | 5 | – | 1 | – | Dec 26 and 27: *0 user feed(s)*, *sent to 0 device(s)*; no request to the queue. Waits for the merge and for Shay |
| Look back, Sell check, Money plan | 4 | 4 | 4 | 4 | Clear steps, one question at a time; nothing that needs a run now |

## Audit — 2026-12-29
The features no audit had looked at closely (Simulate since its rework, Learn, Practice, Words, Listen, the first-visit tour), plus My 10 again, from this run's screenshots and the
code, and the production logs. Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Simulate | 2 | 4 | 4 | 2 | A main tab about *my 10* that never reads your 10. **Fixed this run** |
| Practice | 4 | 4 | 3 | 4 | KORA: the question says $11M, the answer £8.5M, with no word on why |
| My 10 check-up | 4 | 3 | 4 | 4 | Five to-dos for six stocks, TIDE in two of them |
| Daily delivery (live) | 5 | – | 1 | – | Dec 28: *MEDI, 0 user feed(s)*, *sent to 0 device(s)*; no request to the queue since. Waits for the merge and for Shay |
| Learn, Words, Listen, first-visit tour | 4 | 4 | 4 | 4 | Clear, short steps; nothing that needs a run now |

## Audit — 2026-12-29, night
The steps around buying, which no audit had scored closely, checked against the 30 real companies; plus History with a long list. Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| How to buy | 3 | 3 | 1 | 2 | *London AIM* (today's pick) not recognised; dollars for 11 foreign companies; no word on pence; nothing after adding. **Fixed this run** |
| Add sheet | 4 | 2 | 4 | 4 | 1,640px in a 742px sheet, button last; ticks aren't kept. **Fixed the day after** |
| History | 4 | 3 | 4 | 4 | *7 ready* and a new tip answer sit under the whole list (from 2,671px) |
| Daily delivery (live) | 5 | – | 1 | – | The live app still runs without this branch, so its delivery fix isn't there yet (logs not read this run) |

## Audit — 2026-12-30
The steps between liking a stock and buying it, plus the report's frame, from this run's screenshots and the code. Production logs weren't checked this time. Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Watchlist | 2 | 3 | 4 | 1 | The second-look nudge asks a question it gives no help with, has no button, and never rests. **Fixed this run** |
| Report, moving around | 4 | 2 | 4 | 5 | The four tabs start at about 810px of 844 and scroll away (no sticky bar in the code) |
| Look back, watched and passed stocks | 3 | 4 | 4 | 2 | KORA: *No new research or check-ups since*, then *would you still wait?* |
| Talk it over, Tips, Learn, Words, Numbers | 4 | 4 | 4 | 4 | Looked at again; nothing that needs a run now |

## Audit — 2026-12-31
The way in, which no audit had looked at (signing in, the demo's way out), plus the full-screen steps again, from this run's screenshots, the code and the production logs. Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Signing in | 2 | 3 | 1 | 1 | Raw Firebase text in a passing message; redirect errors thrown away in the code (`catch(() => undefined)`); no example, no word on risk. **Fixed this run** |
| Going through waiting picks | 4 | 3 | 4 | 3 | Two of the four calls (add, dig deeper) are only in the full report. **Fixed 31 Dec** |
| A stock's sheet in My 10 | 4 | 2 | 4 | 4 | The research and the sell check sit under the whole check-up form |
| Daily delivery (live) | 5 | – | 1 | – | Dec 31: *HCKT, 0 user feed(s)*, *sent to 0 device(s)*. The fix waits in this PR |
| Money plan, Sell check, Learn, Practice, Compare, Simulate | 4 | 4 | 4 | 4 | Looked at again; nothing that needs a run now |

## Audit — 2027-01-01
Moving around the app, which no audit had looked at (Back, ✕, where you land afterwards), plus Compare, Simulate and Today again, from this run's screenshots, the code and the production logs. Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Back and ✕, everywhere | – | 2 | 1 | – | 18 files use the shared sheet; none handled Back. Tried on the old build: Add sheet half filled, Back → History. First-visit tour, Back → out of the app. **Fixed this run** |
| Compare | 3 | 4 | 4 | 4 | Ends on *NWND research* and *TIDE research*; doesn't say TIDE is in your 10. **Fixed later that day** |
| Simulate | 4 | 2 | 4 | 4 | *Your money* starts about 2,200px down a 3,898px page, under everything it changes. **Fixed later that day** |
| Today | 4 | 3 | 4 | 4 | The header's one button copies a brief *for another AI agent*, icon only |
| Daily delivery (live) | 5 | – | 1 | – | Dec 31: *HCKT, 0 user feed(s)*; no request to the queue in the last 24 hours. The fix waits in this PR, the queue waits for Shay |
| Setup, Learn, Money plan, Sell check, Look back | 4 | 4 | 4 | 4 | Looked at again; nothing that needs a run now |

## Audit — 2027-01-02, with real research
The app loaded with all 34 researched companies again (a scratch build, not committed), since the demo's sentences are easier than the real ones. Production logs weren't read this time. Only what is weak is listed.

| Feature | Useful | Easy | Reliable | Deep | Evidence |
|---|---|---|---|---|---|
| Risks | 4 | 3 | 2 | 3 | Today's pick: *Another risk* on 2 of 3. Since 28 Dec: 13 of 25. **Fixed this run** |
| Numbers, sales growth | 4 | 2 | 2 | 4 | 7 of 34 companies: a falling or very slow pace next to *Up every year* and the like |
| Find, close matches | 4 | 3 | 4 | 3 | 26 of 34 *miss one*, mostly the same one |
| Today | 4 | 4 | 4 | 4 | The pick's name is cut off when it is long |
| Story, Deep dives, History, Waiting picks, Look back, Simulate, Compare | 4 | 4 | 4 | 4 | Looked at with the newest companies; nothing that needs a run now |

## Log
- 2026-12-22 — finished Talk it over (what they said, shown where you decide) — next: the audit.
- 2026-12-22 — audit written; bad connections fixed on Today, My 10, History, reports, Compare, sell check, Add, Setup and app start — next: Today tells the truth about the day.
- 2026-12-23 — Today names the day it's showing: dive days, days without new research, new accounts — next: a swap keeps your story.
- 2026-12-23 — a swap (and a sale) keeps the old stock's whole story, with an honest fit comparison and one-tap why — next: an honest simulator.
- 2026-12-23 — the simulator shows a loss, a shrug and a win, each next to an index fund; monthly money no longer favours winners — next: History, clear the undecided pile.
- 2026-12-23 — waiting picks one after another, shorter History rows, the reason sheet's button always in view — next: Numbers, the answer first.
- 2026-12-24 — Numbers opens with the weakest answer and all five a tap away; charts folded under their question — next: My 10, less empty space.
- 2026-12-24 — My 10: one row for open slots, wider watchlist reasons, check-up starts with what needs you — next: Keep researching, say how long it lasts.
- 2026-12-24 — Keep researching says how long it lasts, also with several stocks; first full typecheck of this branch: errors fixed, verify.sh smoke-tests a demo build when npm works — next: Buying back keeps the first time.
- 2026-12-24 — buying back a sold stock keeps the first time, and the Add sheet reminds you why it left; smoke waits for slow screens — next: History counts only your picks.
- 2026-12-25 — found that picks reached nobody since Dec 8; default picks are delivered again, and only your own wait on you — next: check the log after merge, then audit again.
- 2026-12-25 — second audit; the app opens in 3.1 s instead of 9.2 s on a slow phone, works offline after one visit, survives a release — next: Setup, how strict is all of it together.
- 2026-12-25 — Setup says what the filters add up to and how strict they are together, tried on the researched companies; unsaved changes survive — next: Compare, the differences first.
- 2026-12-26 — Compare leads with what differs and what it means; even numbers in one line; near-ties no longer count as wins — next: Today, the pick higher up.
- 2026-12-26 — Today's pick starts 170px higher: two rows of news with the answer first, the rest in one line; a late list never pushes the pick down — next: audit again, with real research.
- 2026-12-26 — third audit, on the 27 real reports; the story now comes in five headed parts, main points first — next: what the research really expects, next to the score.
- 2026-12-26 — what the research's own numbers add up to now sits near the score on Today, the report and the score's sheet — next: pounds and euros beside dollars.
- 2026-12-27 — companies that report in pounds, euros, złoty or Canadian dollars show both amounts, with one line on why — next: History, find your way in a long list.
- 2026-12-27 — History: the ones you chose first, short rows by date, groups by what they do, and Back returns to your place — next: Deep dives before the first dive.
- 2026-12-27 — Deep dives opens with your questions and what the research already says; asking takes two taps; a late dive says so — next: Deep dives after the first dive.
- 2026-12-27 — after a dive, Deep dives is one list of questions with the newest answer open; the finance-word chips are gone — next: audit again.
- 2026-12-28 — fourth audit; Risks: what could go wrong first and what kind it is, where you'd see each sell signal, your last check-up beside it — next: Story check-up, where do I look?
- 2026-12-28 — Story check-up: one place to look at a time, last time's answers to compare with, half-done answers kept — next: Tips, say when an answer is late.
- 2026-12-28 — late tips say so and show what to check yourself; an update keeps the old answer; one flaky smoke step steadied — next: Find, see the results while you pick.
- 2026-12-28 — Find: a bar says who's left after every tap, your picks fold with the companies right under them, a way out when nobody matches — next: audit again.
- 2026-12-29 — fifth audit; Simulate opens with your own stocks, what they hang on, and a tap to make one fail; a rounding error in one smoke check fixed — next: Practice, Listen and Today, one currency or say why two.
- 2026-12-29 — companies that report in pounds, euros or other money say so in Practice, on Today, in deep dives and out loud; the voice names every currency — next: My 10 check-up, one visit.
- 2026-12-29 — My 10 check-up is one visit, stock by stock, with one save each; half-typed answers survive leaving the app — next: audit again.
- 2026-12-29 — sixth audit; buying steps in the stock's own money, said before you decide and kept after adding; London AIM is recognised — next: Add sheet, decide, don't scroll.
- 2026-12-30 — Add sheet: one question at a time, the button always in view, answers kept with the stock and brought back when you think of selling — next: History, what's ready above the list.
- 2026-12-30 — History: what's new or ready sits in one card above the list, a new answer opens in one tap, late tips never move the list — next: audit again.
- 2026-12-30 — seventh audit; the watchlist's second look opens what you were waiting for, what the research says about it and three answers that finish it — next: the report, its four parts within reach.
- 2026-12-30 — the report's four parts are on the first screen, stay at the top while you read, and start from their first line in one tap — next: Look back, something to judge with.
- 2026-12-31 — Look back gives you something to judge each call by: what you were waiting for, what would prove a pass wrong, what broke before a sale — next: audit again.
- 2026-12-31 — eighth audit; signing in shows what you’d get, says what went wrong in plain words and how to get out of another app’s browser — next: waiting picks, every answer in one place.
- 2026-12-31 — waiting picks: all four calls on the page, each finishes the pick without leaving the round — next: a stock in My 10, what you came for first.
- 2026-12-31 — a stock in My 10 opens on your reason, how it stands and every action; the check-up is its own page — next: audit again.
- 2027-01-01 — ninth audit; the phone's Back closes a sheet, then a step, then the page, and nothing you closed comes back — next: Compare, what now?
- 2027-01-01 — Compare says where each company stands with you and ends on the step that fits, done right there — next: Simulate, your money next to what it changes.
- 2027-01-01 — Simulate: the results and the amounts that change them fit one small screen, what each ending means in a few words — next: Today's corner button.
- 2027-01-02 — Today's corner opens Learn, which starts with looking a word up and now knows every word the research underlines; the report's copy button says what it does — next: audit again.
- 2027-01-02 — Audited with all 34 real companies; Risks names every risk and answers *What to look for* with the company's own numbers — next: sales growth, the pace and its history.

Note: GitHub limits the PR description to 65,536 characters. Older entries' milestone lists now live in PR-DETAILS.md; move more there when it fills up.
