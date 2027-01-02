/**
 * Opens every screen of a built preview in demo mode on a phone-sized browser,
 * fails on any page error, and saves screenshots.
 *   node tools/smoke.mjs <previewUrl> <outDir>
 * Needs Playwright (verify.sh links the global install into node_modules).
 */
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const [url = 'http://localhost:4199', out = '/tmp/hb-shots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|favicon|fonts\.g/.test(m.text()) && errors.push(m.text()));
// The static preview has no server: /api/* 404s are expected (the app falls back to demo).
page.on('response', (r) => r.status() >= 400 && !new URL(r.url()).pathname.startsWith('/api/') && errors.push(`${r.status()} ${r.url()}`));

await page.goto(url);
await page.evaluate(() => {
  localStorage.setItem('hb.demo', 'true');
  localStorage.setItem('hb.installDismissedAt', String(Date.now()));
});

// First-run intro tour: shown once, step through it, then it stays closed.
await page.goto(`${url}/#/today`);
await page.getByRole('dialog', { name: 'What’s a 100-bagger?' }).waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/intro-1.png` });
await page.getByRole('button', { name: 'Next' }).click();
await page.getByRole('heading', { name: 'One company a day, researched for you' }).waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/intro-2.png` });
await page.getByRole('button', { name: 'Next' }).click();
await page.getByRole('button', { name: 'Next' }).click();
await page.getByRole('heading', { name: 'Most picks won’t make it' }).waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/intro-4.png` });
await page.getByRole('button', { name: 'Start exploring' }).click();
await page.reload();
await page.waitForTimeout(800);
if (await page.locator('.intro').count()) errors.push('intro tour shown again after finishing it');

const routes = [
  ['today', '#/today'],
  ['report-story', '#/report/demo-nwnd'],
  ['portfolio', '#/portfolio'],
  ['simulate', '#/simulate'],
  ['history', '#/history'],
  ['setup', '#/setup'],
];
for (const [name, hash] of routes) {
  await page.goto(`${url}/${hash}`);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}
// Simulator: the bumpy road to 100× — try selling in a crash / at 2×
await page.goto(`${url}/#/simulate`);
await page.waitForTimeout(800);
// Your own stocks come first: their research's estimates, and what happens when one fails
{
  const ten = page.locator('section.ten');
  await ten.getByRole('heading', { name: '5 of your 6 stocks' }).waitFor();
  const total = () => ten.locator('.ten-sums b').first().innerText();
  const all = await total();
  if (!/If TIDE and VELA went to zero, an index fund/.test(await ten.innerText())) errors.push('your 10: does not say what the total hangs on');
  if (!/PNTR\s+No growth estimate/.test(await ten.innerText())) errors.push('your 10: the stock without an estimate is not named');
  const says = await ten.locator('.ten-says').evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  console.log(`  simulate: your stocks' answer ends at ${says}px, page ${await page.evaluate(() => document.documentElement.scrollHeight)}px, screen 844px`);
  if (says > 664) errors.push(`your 10: the answer ends at ${says}px, out of sight on a 664px tall screen`);
  await page.screenshot({ path: `${out}/simulate-ten.png` });
  await ten.getByRole('button', { name: /^TIDE: works out/ }).click();
  await ten.getByText(/If TIDE went to zero/).waitFor();
  if ((await total()) === all) errors.push('your 10: a failing stock does not change the total');
  for (const b of await ten.locator('.ten-toggle, .ten-list a, .ten-try .btn').all()) { const h = (await b.boundingBox())?.height ?? 0; if (h < 43.99) errors.push(`your 10: a target is ${h}px tall`); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/simulate-ten-fails.png` });
  await page.setViewportSize({ width: 320, height: 844 });
  if ((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 0) errors.push('your 10: scrolls sideways at 320px');
  await page.screenshot({ path: `${out}/simulate-ten-320.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await ten.getByRole('button', { name: 'Undo all' }).click();
  if ((await total()) !== all) errors.push('your 10: "Undo all" does not bring the total back');
  if ((await ten.getByRole('link', { name: /^TIDE/ }).getAttribute('href')) !== '#/report/d4/story/engines') errors.push('your 10: TIDE does not lead to its estimate');
  // The endings can still be changed, one tap down
  await page.getByText('Change the three endings').click();
  await page.getByRole('tab', { name: 'Mediocre' }).waitFor();
  {
    const now = page.locator('.sim-now b').last();
    const was = await now.innerText();
    const more = page.getByRole('button', { name: 'More Wiped out' });
    if ((await more.boundingBox()).height < 43.99) errors.push('simulate: the − and + buttons are under 44px');
    await more.click();
    if ((await now.innerText()) === was) errors.push('simulate: changing an ending does not show its new result there');
    await page.setViewportSize({ width: 320, height: 844 });
    if ((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 0) errors.push('simulate: the endings editor scrolls sideways at 320px');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => localStorage.removeItem('hb.sim'));
  }
  // A new account: no empty zeros, just what will be here
  await page.evaluate(() => sessionStorage.setItem('hb.demo.day', 'new'));
  await page.reload();
  await page.getByText(/Once you add a stock to your 10/).waitFor();
  await page.evaluate(() => sessionStorage.removeItem('hb.demo.day'));
  await page.reload();
  await page.locator('section.ten').waitFor();
}
// An honest simulator: a loss, a shrug and a win, each said out loud next to the index fund
{
  const said = async (id, re) => { if (!re.test(await page.locator(`[data-case="${id}"]`).innerText())) errors.push(`simulate: the ${id} case doesn't say ${re}`); };
  await said('worst', /You’d lose \$\d+K of the money you put in/);
  await said('mediocre', /You’d make .* but an index fund would have left you/);
  await said('best', /ahead of an index fund.*went nowhere instead/s);
  if (!/better off in the index fund in 2 of these 3 cases/.test(await page.locator('.sim-money').innerText())) errors.push('simulate: does not say how often the index fund wins');
  if (await page.evaluate(() => localStorage.getItem('hb.sim'))) errors.push('simulate: just looking saved numbers you never chose');
  // What you change and what it changes fit one small phone screen, above the tab bar
  {
    await page.setViewportSize({ width: 390, height: 664 });
    const top = () => page.locator('.sim-money').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 4));
    await top();
    await page.waitForTimeout(400);
    const end = await page.locator('#bench').evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
    const bar = await page.locator('.tabbar').evaluate((el) => Math.round(el.getBoundingClientRect().top));
    console.log(`  simulate: results and every control end at ${end}px, tab bar at ${bar}px, screen 664px`);
    if (end > bar) errors.push(`simulate: the last control ends at ${end}px, under the tab bar at ${bar}px`);
    await page.screenshot({ path: `${out}/simulate-money.png` });
    const values = () => page.locator('.sim-row-value').allInnerTexts();
    const before = await values();
    await page.locator('#monthly').focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
    const after = await values();
    if (after.some((v, i) => v === before[i])) errors.push(`simulate: $500 more a month doesn't change every result (${before} → ${after})`);
    await page.screenshot({ path: `${out}/simulate-money-changed.png` });
    // An emptied box stays empty while you type the new amount, and doesn't start with a 0
    const start = page.getByLabel('Starting amount ($)');
    await start.fill('');
    if ((await start.inputValue()) !== '') errors.push('simulate: an emptied amount turns into a 0');
    await start.pressSequentially('0250');
    if ((await start.inputValue()) !== '250') errors.push(`simulate: typing 0250 shows ${await start.inputValue()}`);
    await page.setViewportSize({ width: 320, height: 664 });
    await top();
    if ((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 0) errors.push('simulate: your money scrolls sideways at 320px');
    await page.screenshot({ path: `${out}/simulate-money-320.png` });
    for (const el of await page.locator('.sim-money :is(button, input, a)').all()) { const h = (await el.boundingBox())?.height ?? 0; if (h < 43.99) errors.push(`simulate: a control is ${h}px tall`); }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => localStorage.removeItem('hb.sim'));
    await page.reload();
    await page.locator('.sim-money').waitFor();
    await page.locator('section.ten').waitFor();
    await page.locator('.sim-why').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 12));
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: `${out}/simulate-honest.png` });
  await page.getByRole('tab', { name: 'In 10 years' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/simulate-honest-10.png` });
  await page.getByRole('tab', { name: 'In 20 years' }).click();
  await page.setViewportSize({ width: 320, height: 844 });
  if ((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 0) errors.push('simulate: scrolls sideways at 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  // Nothing put in: no 0/0, just what to do
  await page.getByLabel('Starting amount ($)').fill('0');
  await page.getByLabel('Added every month').fill('0');
  await page.getByText(/Add a starting or monthly amount/).waitFor();
  if (/NaN|Infinity/.test(await page.locator('main').innerText())) errors.push('simulate: shows NaN with no money in');
  // The old examples, saved by an earlier version: offered the new ones, amounts left alone
  const oldSim = { start: 7000, monthly: 100, benchmarkPct: 8, scenarios: [
    { id: 'worst', name: 'Worst case', mix: { zero: 4, flat: 4, x5: 2, x20: 0, x100: 0 } },
    { id: 'mediocre', name: 'Mediocre case', mix: { zero: 2, flat: 3, x5: 3, x20: 2, x100: 0 } },
    { id: 'best', name: 'Best case', mix: { zero: 1, flat: 2, x5: 3, x20: 3, x100: 1 } }] };
  await page.evaluate((v) => localStorage.setItem('hb.sim', JSON.stringify(v)), oldSim);
  await page.reload();
  await page.getByText('We made the examples more honest').waitFor();
  await page.locator('[data-case="worst"]').getByText(/4\swiped\sout/).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/simulate-offer.png` });
  await page.getByRole('button', { name: 'Keep mine' }).click();
  await page.reload();
  await page.locator('[data-case="worst"]').getByText(/4\swiped\sout/).waitFor();
  if (await page.getByText('We made the examples more honest').count()) errors.push('simulate: asks again after "Keep mine"');
  await page.evaluate(() => localStorage.removeItem('hb.sim.keep-old'));
  await page.reload();
  await page.getByRole('button', { name: 'Use the new ones' }).click();
  await page.locator('[data-case="worst"]').getByText(/6\swiped\sout/).waitFor();
  if ((await page.getByLabel('Starting amount ($)').inputValue()) !== '7000') errors.push('simulate: new examples changed your amounts');
  // Leaves numbers saved from before, for the money-plan check further down
}
const road = page.locator('section.road');
// Element shots: hide the fixed tab bar and demo badge so they don't cover the card.
const hideFixed = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
await road.scrollIntoViewIfNeeded();
await page.waitForTimeout(900);
await road.screenshot({ path: `${out}/simulate-road.png` });
await road.getByRole('tab', { name: 'Sold in a crash' }).click();
await road.getByText('right at the bottom').waitFor();
await page.waitForTimeout(500);
await road.screenshot({ path: `${out}/simulate-road-panic.png` });
await hideFixed.evaluate((el) => el.remove());
await road.getByRole('tab', { name: 'Sold at 2×' }).click();
await road.getByText('100-baggers make most of their gain late').waitFor();
await road.getByRole('link', { name: 'What’s a drawdown?' }).click();
await page.waitForURL(/#\/learn\/drawdown/);
await page.waitForTimeout(800);

// Report story: the two-engines dials — research default, then move to a 100-bagger and back
await page.goto(`${url}/#/report/demo-nwnd`);
await page.waitForTimeout(800);
const engines = page.locator('section.engines');
const hideFixed2 = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
await engines.scrollIntoViewIfNeeded();
await engines.getByText('short of 100×').waitFor();
await page.waitForTimeout(400);
await engines.screenshot({ path: `${out}/engines.png` });
await engines.getByLabel('For how long').fill('20');
await engines.getByText('That’s a 100-bagger').waitFor();
await page.waitForTimeout(400);
await engines.screenshot({ path: `${out}/engines-100x.png` });
await engines.getByText('What the research estimated').click();
await engines.getByText('fuel-card business').waitFor();
await page.waitForTimeout(300);
await engines.screenshot({ path: `${out}/engines-research.png` });
await engines.getByRole('button', { name: 'Back to the research’s numbers' }).click();
await engines.getByText('short of 100×').waitFor();
await hideFixed2.evaluate((el) => el.remove());
await engines.getByRole('link', { name: 'The two engines, explained' }).click();
await page.waitForURL(/#\/learn\/twin-engines/);
await page.waitForTimeout(500);

// Report tabs
await page.goto(`${url}/#/report/demo-nwnd`);
await page.waitForTimeout(800);
for (const tab of ['Numbers', 'Risks']) {
  await page.getByRole('tab', { name: tab }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/report-${tab.toLowerCase()}.png`, fullPage: true });
}
// "Where this comes from" sheet (research freshness + sources)
await page.goto(`${url}/#/report/demo-nwnd`);
await page.waitForTimeout(800);
await page.getByRole('button', { name: /Researched|Updated/ }).click();
await page.getByRole('dialog', { name: 'Where this comes from' }).waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/report-sources.png` });

// Deep dives: what the dives answered, what's still open, the score journey, and each dive's findings (TIDE has two in demo)
await page.goto(`${url}/#/report/d4`);
await page.waitForTimeout(800);
await page.getByRole('tab', { name: 'Deep dives · 2' }).click();
await page.getByRole('heading', { name: 'How the research has moved' }).waitFor();
await page.getByText('Started at 7.8, now 8.2 after 2 deep dives — the case got stronger.').waitFor();
{
  const ask = page.locator('.ask');
  await ask.getByText('Deep dives looked closer at 2 of 6 questions.').waitFor();
  await page.waitForTimeout(700);
  // The newest dive's answer is open, and in view after tapping the tab
  const newest = await ask.getByText(/The worst case is growth stuck in the low teens/).boundingBox();
  if (!newest || newest.y < 0 || newest.y + newest.height > 772) errors.push('deep dives: the newest answer is not in view after tapping the tab');
  if (await page.getByText(/Moat & competitors$|unit economics/).count()) errors.push('deep dives: finance-word chips are back');
  if (await ask.getByRole('button', { name: /Ask (Claude|again|this)/ }).count()) errors.push('deep dives: offers to dig into a stock you already own');
  await page.screenshot({ path: `${out}/deep-dives-known.png` });
  // The other questions keep what the first research says
  await ask.getByRole('button', { name: /Is the price fair/ }).click();
  await ask.getByText('Fair, not cheap.').waitFor();
  // An answered one leads to its dive
  await ask.getByRole('button', { name: /Could a bigger rival crush it\?/ }).click();
  await ask.getByRole('button', { name: 'Read the whole deep dive' }).click();
  await page.locator('[data-spot="day-2"].spotlight').waitFor();
}
await page.getByText('−0.2 · case a little weaker').waitFor();
await page.getByRole('heading', { name: 'How the research has moved' }).evaluate((el) => { el.closest('section, li').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/deep-dives.png` });
await page.getByRole('heading', { name: 'The bear case, argued hard' }).evaluate((el) => { el.closest('section, li').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/deep-dives-chapter.png` });
await page.goto(`${url}/#/report/demo-nwnd`);
await page.waitForTimeout(800);
await page.getByRole('tab', { name: 'Deep dives' }).click();
// Before the first dive: the questions, each with what the research already says; asking takes two taps, terms in view
{
  const ask = page.locator('.ask');
  await ask.getByRole('heading', { name: 'What are you unsure about?' }).waitFor();
  await page.waitForTimeout(700);
  const first = await ask.locator('.ask-row').first().boundingBox();
  if (!first || first.y + first.height > 664) errors.push('deep dives: no question in view after tapping the tab');
  if (await page.getByRole('heading', { name: /^Sources ·/ }).count()) errors.push('deep dives: the source list is still on the tab');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${out}/deep-dives-empty.png` });
  await ask.getByRole('button', { name: /Could a bigger rival crush it\?/ }).click();
  await ask.getByText('High switching costs, but a big vendor could target small fleets.').waitFor();
  if (!/New picks pause until you decide\./.test(await ask.locator('.ask-terms').innerText())) errors.push('deep dives: asking does not say new picks pause');
  const btn = await ask.getByRole('button', { name: 'Ask Claude to dig in' }).boundingBox();
  if (!btn || btn.y + btn.height > 772) errors.push('deep dives: the Ask button opens below the tab bar');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/deep-dives-ask.png` });
  // "See the numbers" leads to the place itself
  await ask.getByRole('button', { name: /Is the price fair/ }).click();
  await ask.getByRole('button', { name: 'See the numbers' }).click();
  await page.locator('[data-spot="section-price"].spotlight').waitFor();
  await page.getByRole('tab', { name: 'Deep dives' }).click();
  // The sources have their own sheet
  await page.getByRole('button', { name: 'The 4 sources behind this research' }).click();
  await page.getByRole('dialog', { name: 'Where this comes from' }).getByText('Sources · 4').waitFor();
  await page.keyboard.press('Escape');
  // Two taps to ask; the question then waits at the top, and at your call
  await ask.getByRole('button', { name: /Could a bigger rival crush it\?/ }).click();
  await ask.getByRole('button', { name: 'Ask Claude to dig in' }).click();
  await ask.locator('.ask-waiting').getByText('Could a bigger rival crush it?').waitFor();
  await ask.getByText('You asked').waitFor();
  await page.locator('.dig-pending').getByText('Could a bigger rival crush it?').waitFor();
  await page.waitForTimeout(3200);
  await page.locator('.report-start').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/deep-dives-asked.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  await ask.getByRole('button', { name: /Fuel cards reach 20%/ }).click();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (wide > 1) errors.push(`deep dives: questions scroll sideways at 320px (${wide}px)`);
  await page.setViewportSize({ width: 390, height: 844 });
  // Three days on and still no dive: say so instead of promising it
  await page.evaluate(() => { const Real = Date; const off = 3 * 864e5; globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + off); } static now() { return Real.now() + off; } }; });
  await page.getByRole('tab', { name: 'Risks' }).click();
  await page.getByRole('tab', { name: 'Deep dives' }).click();
  await ask.getByText('This deep dive is late').waitFor();
  await ask.getByText(/Nothing new since .* New picks stay paused until you decide\./).waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/deep-dives-late.png` });
  await page.reload(); // the real clock and a fresh demo state
  await page.waitForTimeout(500);
}

// Setup filter explainer (ⓘ next to each research filter)
await page.goto(`${url}/#/setup`);
await page.waitForTimeout(800);
await page.getByRole('button', { name: /What does “Earns at least this on its money” mean/ }).click();
await page.getByRole('dialog', { name: 'Earns at least this on its money' }).waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/setup-filter-info.png` });

await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// Setup filters: what they add up to first, how strict together (on really researched companies), live while you change them
{
  await page.goto(`${url}/#/today`);
  await page.goto(`${url}/#/setup`);
  const hunt = page.locator('.hunt');
  await hunt.locator('.hunt-check').waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  const screenH = page.viewportSize().height;
  const lastRow = await page.locator('#filter-avoidSectors').evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
  const pageH = await page.evaluate(() => document.querySelector('main').scrollHeight);
  console.log(`  setup: sum and all five filters end at ${Math.round(lastRow)}px, page ${pageH}px, screen ${screenH}px`);
  const checkEnd = await hunt.locator('.hunt-check').evaluate((el) => el.getBoundingClientRect().bottom);
  if (checkEnd > screenH - 82) errors.push(`setup: what Claude looks for and how strict it is needs scrolling (${checkEnd})`);
  if (!/up to \$1B that earn at least 15% a year.*at least 10% owned.*the US.*No biotech, mining or crypto/.test(await hunt.locator('.hunt-sentence').innerText())) errors.push('setup: the filters are not summed up in words');
  if (!/4 of 7/.test(await hunt.locator('.hunt-count').innerText())) errors.push(`setup: standard filters should fit 4 of 7 demo companies (got ${await hunt.locator('.hunt-count').innerText()})`);
  if (await page.locator('.save-bar').count()) errors.push('setup: Save shows with nothing changed');
  await page.screenshot({ path: `${out}/setup-top.png` });

  // The link in the sum opens the filter that costs most; the count follows the slider
  await hunt.locator('.hunt-link').click();
  const roic = page.locator('#roic');
  if (!(await roic.isVisible())) errors.push('setup: the narrowest filter does not open from the sum');
  await roic.fill('25');
  const bar = page.locator('.save-bar');
  await bar.waitFor();
  if (!/1 of 7 fit[\s\S]*4 with your saved filters/.test(await bar.innerText())) errors.push(`setup: the save bar doesn't say what the change does (${await bar.innerText()})`);
  if (!/Very strict/.test(await hunt.locator('.hunt-check').innerText())) errors.push('setup: 1 of 7 should read as very strict');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/setup-strict.png` });

  // Which ones, and why; opening one and coming back keeps the unsaved change
  await hunt.getByRole('button', { name: 'See the 7 Claude has researched' }).click();
  const list = page.getByRole('dialog', { name: 'Your filters, tried out' });
  await list.getByText('Earns 19.4% on its money · 9% owned by insiders').waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/setup-which.png` });
  await list.getByRole('link', { name: /Northwind Labs/ }).click();
  await page.waitForURL(/report\/demo-nwnd/);
  await hunt.waitFor({ state: 'detached' });
  if (await bar.count()) errors.push('setup: the save bar followed you to another screen');
  await page.goBack();
  await bar.waitFor();
  if (await list.count()) errors.push('setup: the list of companies is still open after coming back');

  // Saving something else on this screen used to wipe unsaved filters
  await page.locator('.notify-choice summary').click();
  await page.getByRole('radio', { name: /^Only what’s mine/ }).click();
  await page.waitForTimeout(600);
  if (!/1 of 7 fit/.test(await bar.innerText().catch(() => ''))) errors.push('setup: saving the notification choice wiped the unsaved filters');
  await page.getByRole('radio', { name: /^Everything/ }).click();
  await page.waitForTimeout(400);
  await page.locator('.notify-choice summary').click();

  // No market: can't be saved, and says so
  await hunt.getByRole('button', { name: /^Markets/ }).click();
  for (const m of ['US', 'Canada', 'UK', 'Europe', 'Israel']) await page.locator('#filter-markets').getByRole('button', { name: m, exact: true }).click();
  if (!/Pick at least one market/.test(await bar.innerText()) || !(await bar.getByRole('button', { name: 'Save' }).isDisabled())) errors.push('setup: saving without a market is not stopped');
  // Only a market Claude hasn't looked at: no verdict from companies that couldn't fit
  await page.locator('#filter-markets').getByRole('button', { name: 'Asia', exact: true }).click();
  if (!/hasn’t researched a company in Asia yet/.test(await hunt.locator('.hunt-check').innerText())) errors.push('setup: an unresearched market gets a verdict');
  await bar.getByRole('button', { name: 'Undo' }).click();
  if (await bar.count()) errors.push('setup: Undo leaves the save bar up');

  // Save, then back to the standard filters
  await hunt.getByRole('button', { name: /^Biggest company size/ }).click();
  await page.locator('#filter-maxMarketCapUsd').getByRole('button', { name: '$300M' }).click();
  await bar.getByRole('button', { name: 'Save' }).click();
  await bar.waitFor({ state: 'detached' });
  if (!/up to \$300M/.test(await hunt.locator('.hunt-sentence').innerText())) errors.push('setup: the saved size is not in the summary');
  await hunt.getByRole('button', { name: 'Go back to the standard filters' }).click();
  await bar.getByRole('button', { name: 'Save' }).click();
  await bar.waitFor({ state: 'detached' });
  if (!/up to \$1B/.test(await hunt.locator('.hunt-sentence').innerText())) errors.push('setup: the standard filters did not come back');
  await page.locator('.toast').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
}

// Setup → "How this app works" reopens the tour; Skip closes it.
await page.getByRole('button', { name: 'How this app works' }).click();
await page.getByRole('dialog', { name: 'What’s a 100-bagger?' }).waitFor();
await page.getByRole('button', { name: 'Skip', exact: true }).click();
await page.waitForTimeout(300);
if (await page.locator('.intro').count()) errors.push('intro tour did not close on Skip');

// Compare side by side: picker, comparison, and the ⓘ on a compared number
await page.goto(`${url}/#/report/demo-nwnd`);
await page.waitForTimeout(800);
await page.getByRole('link', { name: 'Compare with another stock' }).click();
await page.getByRole('button', { name: /TIDE/ }).first().click();
await page.getByRole('heading', { name: 'NWND vs TIDE' }).waitFor();
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/compare.png`, fullPage: true });
{
  // The differences come first, each with what it means; the even numbers wait in one line
  const apart = page.locator('section[aria-labelledby="cmp-apart"] .cmp-row');
  if ((await apart.count()) !== 4) errors.push(`compare: ${await apart.count()} differing numbers, expected 4`);
  if ((await apart.locator('.cmp-means').count()) !== (await apart.count())) errors.push('compare: a difference does not say what it means');
  const end = await page.locator('section[aria-labelledby="fit-cmp"] .fit-cmp-row').last().evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  const last = await apart.last().evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  const page1 = await page.evaluate(() => document.documentElement.scrollHeight);
  console.log(`  compare: numbers that differ end at ${last}px, fit lines at ${end}px, page ${page1}px, screen 844px`);
  if (end > 2 * 844) errors.push(`compare: differences end at ${end}px, more than two screens`);
  const even = page.getByRole('button', { name: /^Even on 6/ });
  if ((await even.getAttribute('aria-expanded')) !== 'false') errors.push('compare: even numbers are not folded');
  if (await page.locator('.cmp-even-value').first().isVisible()) errors.push('compare: even values show before you ask');
  await even.click();
  if (!(await page.locator('.cmp-even-value').first().isVisible())) errors.push('compare: even values do not open');
  if ((await page.locator('.cmp-even-value').count()) !== 12) errors.push('compare: an even number is missing a company');
  await page.waitForTimeout(250);
  await page.locator('.cmp-even').screenshot({ path: `${out}/compare-even.png` });
  await page.setViewportSize({ width: 320, height: 700 });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('compare: scrolls sideways at 320px');
  await page.screenshot({ path: `${out}/compare-320.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
}
await page.goto(`${url}/#/compare/demo-nwnd`);
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/compare-pick.png` });
await page.goto(`${url}/#/compare/demo-nwnd/d4`);
await page.waitForTimeout(1000);
await page.getByRole('button', { name: /What does “Cash minus debt” mean/ }).click();
await page.getByRole('dialog', { name: 'Cash minus debt' }).waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/compare-info.png` });

// Compare, "What now?": where each one stands with you, and the step that fits, done without leaving
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const cp = await ctx.newPage();
  cp.on('pageerror', (e) => errors.push(`what now: ${e.message}`));
  await cp.goto(url);
  await cp.evaluate(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  const card = cp.locator('.cmp-next');
  const open = async (hash) => { await cp.goto(`${url}/${hash}`); await cp.reload(); await card.locator('h2').waitFor({ timeout: 5000 }); await cp.waitForTimeout(400); if (await cp.locator('.intro').count()) { await cp.keyboard.press('Escape'); await cp.waitForTimeout(400); } };
  const title = (t, when) => card.getByRole('heading', { name: t, exact: true }).waitFor({ timeout: 4000 }).catch(async () => errors.push(`what now: ${when} it says "${await card.locator('h2').innerText().catch(() => '?')}", not "${t}"`));

  // You own TIDE and have room: nothing has to leave
  await open('#/compare/demo-nwnd/d4');
  await title('You don’t have to choose', 'owning one');
  const stands = await cp.locator('.cmp-stand').allInnerTexts();
  if (stands.join('|') !== 'No call yet|In your 10') errors.push(`what now: the two stand as "${stands.join('|')}"`);
  const from = await cp.locator('.fit-cmp-row').last().evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  const lead = await card.getByRole('button', { name: 'Add NWND to your 10' }).evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  console.log(`  compare: last difference at ${from}px, next step at ${lead}px, screen 844px`);
  if (lead - from > 500) errors.push(`what now: the next step is ${lead - from}px after the last difference`);
  await cp.screenshot({ path: `${out}/compare-next-page.png`, fullPage: true });
  await card.screenshot({ path: `${out}/compare-next.png` });
  await cp.setViewportSize({ width: 320, height: 640 });
  if (await cp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('what now: scrolls sideways at 320px');
  await card.screenshot({ path: `${out}/compare-next-320.png` });
  await cp.setViewportSize({ width: 390, height: 844 });

  // Watch it, with a reason: the card and the head follow, and focus lands on the card
  await card.getByRole('button', { name: /^Watch NWND/ }).click();
  const watch = cp.getByRole('dialog', { name: 'Watch NWND' });
  await watch.getByRole('button', { name: 'I want to see the next results first' }).click();
  await watch.getByRole('button', { name: 'Save to watchlist' }).click();
  await card.getByText('I want to see the next results first.').waitFor({ timeout: 4000 }).catch(() => errors.push('what now: your reason for watching isn’t shown'));
  if ((await cp.locator('.cmp-stand').first().innerText()) !== 'On your watchlist') errors.push('what now: the head still says no call');
  if (!(await cp.evaluate(() => document.activeElement?.id === 'cmp-next'))) errors.push('what now: focus is lost after a call');
  if (await card.locator('.btn.primary').count()) errors.push('what now: still pushes a stock you chose to wait on');
  await card.screenshot({ path: `${out}/compare-next-watching.png` });

  // The swap opens on the stock you compared with, not the weakest; Back closes the sheet only
  await card.getByRole('button', { name: /^Swap TIDE for NWND/ }).click();
  const sheet = cp.getByRole('dialog', { name: 'Add NWND' });
  await sheet.getByRole('heading', { name: 'TIDE leaves your 10' }).waitFor({ timeout: 4000 }).catch(() => errors.push('what now: the swap doesn’t start from TIDE'));
  await cp.waitForTimeout(300);
  await cp.screenshot({ path: `${out}/compare-next-swap.png` });
  await cp.goBack();
  await cp.waitForTimeout(300);
  if (await sheet.count() || !/#\/compare\/demo-nwnd\/d4/.test(cp.url())) errors.push('what now: Back from the swap leaves the comparison');

  // From the sell check: swap here, and going back doesn't ask about selling the newcomer
  await cp.evaluate(() => { location.hash = '#/sell/1'; });
  await cp.getByRole('radio', { name: /I found a better idea/ }).click();
  await cp.getByRole('button', { name: 'Continue' }).click();
  await cp.locator('.sell-changed').getByRole('button', { name: /NWND/ }).click();
  await cp.getByRole('link', { name: /Compare TIDE and NWND/ }).click();
  await card.getByRole('button', { name: /^Swap TIDE for NWND/ }).click();
  await sheet.getByRole('button', { name: 'Swap TIDE for NWND' }).click();
  const swapped = cp.getByRole('dialog', { name: 'NWND took TIDE’s place in your 10' });
  await swapped.getByRole('button', { name: 'Done', exact: true }).click();
  await title('You swapped TIDE for NWND', 'after the swap');
  if (await card.getByRole('button').count()) errors.push('what now: it offers to undo a swap just made');
  await card.screenshot({ path: `${out}/compare-next-swapped.png` });
  await cp.getByRole('button', { name: 'Back', exact: true }).click();
  await cp.getByRole('heading', { name: 'That stock has left your 10' }).waitFor({ timeout: 4000 }).catch(() => errors.push('what now: the sell check goes on about the newcomer'));
  await cp.waitForTimeout(300);
  await cp.screenshot({ path: `${out}/sell-moved-on.png` });
  await cp.getByRole('button', { name: 'See my 10' }).click();
  await cp.waitForURL(/#\/portfolio$/, { timeout: 4000 }).catch(() => errors.push('what now: See my 10 goes elsewhere'));

  // Neither is yours: two undecided companies, then two you've made a call on
  await open('#/compare/demo-nwnd/d5');
  await title('NWND is the closer fit', 'owning neither');
  await card.screenshot({ path: `${out}/compare-next-neither.png` });
  await open('#/compare/d3/d5');
  await title('Too close to settle on the score', 'in a near tie');
  await card.screenshot({ path: `${out}/compare-next-close.png` });

  // Without your 10 it says so, and doesn't guess
  await cp.evaluate(() => sessionStorage.setItem('hb.demo.fail', 'portfolio'));
  await cp.goto(`${url}/#/compare/demo-nwnd/d4`);
  await cp.reload();
  await cp.getByRole('heading', { name: 'Couldn’t load your 10' }).waitFor({ timeout: 4000 }).catch(() => errors.push('what now: doesn’t say your 10 couldn’t load'));
  if (await card.count() || /No call yet/.test(await cp.locator('.cmp-heads').innerText())) errors.push('what now: guesses what you own');
  await ctx.close();
}

// My 10 check-up: your reasons + "is the story still true?", editing with research ideas
await page.goto(`${url}/#/portfolio`);
await page.waitForTimeout(1000);
await page.getByRole('button', { name: /TIDE.*Story check due/ }).waitFor();
await page.getByText('6 stocks are ready for a check-up').waitFor();
await page.getByRole('button', { name: /TIDE/ }).first().click();
// What you came for first: your reason, how it stands and every action, before any scrolling on a short phone
{
  const sheet = page.getByRole('dialog', { name: /^TIDE/ });
  const row = sheet.getByRole('button', { name: /Is the story still true\?.*Due now/ });
  await row.waitFor();
  await sheet.getByRole('link', { name: /Open the research.*2 new deep dives since you bought it/ }).waitFor();
  await sheet.getByRole('link', { name: /^Your file on TIDE/ }).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/holding-open.png` });
  await page.setViewportSize({ width: 390, height: 664 });
  await page.waitForTimeout(300);
  const acts = sheet.locator('.hold-acts .sell-link');
  if ((await acts.count()) !== 4) errors.push(`holding: ${await acts.count()} actions instead of 4`);
  const end = Math.round(await acts.last().evaluate((el) => el.getBoundingClientRect().bottom));
  console.log(`  holding: the last action ends at ${end}px of 664`);
  if (end > 664) errors.push(`holding: "Thinking of selling?" ends at ${end}px of 664`);
  await page.screenshot({ path: `${out}/holding-open-664.png` });
  for (const b of await sheet.locator('.hold-acts .sell-link, .hold-why-actions button').all()) if (((await b.boundingBox())?.height ?? 0) < 44) errors.push('holding: something to tap is under 44px');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(300);
  if (await sheet.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) errors.push('holding: scrolls sideways at 320px');
  await page.screenshot({ path: `${out}/holding-open-320.png` });
  await page.setViewportSize(devices['iPhone 13'].viewport);
  // The rest of your reason, and what you said when you added it, are one tap away
  await sheet.getByRole('button', { name: /^More/ }).click();
  await sheet.getByText(/When you added it, you said you could explain/).waitFor();
  await sheet.getByRole('button', { name: /^Less/ }).click();
  // The check-up is a page of its own, and the way back lands on its row
  await row.click();
  await sheet.getByRole('heading', { name: 'Is the story still true?' }).waitFor();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/holding-checkup.png` });
  await sheet.getByRole('button', { name: 'Back to TIDE' }).click();
  await row.waitFor();
  if (!(await row.evaluate((el) => el === document.activeElement))) errors.push('holding: focus is lost on the way back from the check-up');
}
await page.getByRole('button', { name: 'Edit why you bought it' }).click();
await page.getByRole('button', { name: /Return on capital ~19%/ }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/holding-edit.png` });
await page.getByRole('button', { name: 'Save', exact: true }).click();
await page.getByText(/Return on capital ~19%\./).waitFor();
// Story check-up: TIDE was bought 6 months ago and never checked, so it's due
{
  const story = page.locator('section[aria-labelledby="story-head"]');
  await page.getByRole('button', { name: /Is the story still true\?/ }).click();
  await story.getByText('Not checked since you bought it · due now').waitFor();
  await story.getByRole('button', { name: 'Answer all 6 to save · 0 done' }).waitFor();
  // One place to look at a time, each with a way to get there
  const heads = await story.locator('.check-stop h4').allInnerTexts();
  if (heads[0] !== 'In its results' || heads.length < 2) errors.push(`story check: places are ${heads.join(', ')}`);
  for (const s of await story.locator('.check-stop').all()) {
    const l = s.locator('a.check-look');
    if (!/^https:\/\/www\.google\.com\/search\?q=Tidewater/.test(await l.getAttribute('href') ?? '')) errors.push('story check: a place has no search for this company');
    if (((await l.boundingBox())?.height ?? 0) < 44) errors.push('story check: a search link is under 44px');
  }
  const pick = (item, answer) => story.getByRole('radiogroup', { name: item }).getByRole('radio', { name: answer }).click();
  await pick('Growth climbs back above 20% a year', 'Not sure');
  await pick('Pays down the acquisition debt by 2028', 'Still true');
  await story.getByRole('heading', { name: 'Is the story still true?' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(3000); // let the "reasons saved" toast go
  await page.screenshot({ path: `${out}/story-check.png` });
  // Leaving to look something up (or closing the sheet) keeps the answers so far
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /TIDE/ }).first().click();
  await page.getByRole('button', { name: /Is the story still true\?.*2 of 6 answered · carry on/ }).click();
  await story.getByText('Your answers from before are still here.').waitFor();
  await story.getByRole('button', { name: 'Answer all 6 to save · 2 done' }).waitFor();
  await pick('Wins airports and rail yards, not just ports', 'Still true');
  await pick('Growth stays under 15% for two years', 'Hasn’t happened');
  await pick('Takes on new debt for another big purchase', 'Hasn’t happened');
  await pick('A large shipping line builds its own tracker', 'Hasn’t happened');
  await story.getByText('Story mostly holds — 1 thing to find out').waitFor();
  await story.getByRole('button', { name: 'Save check-up' }).click();
  await story.getByText(/Checked .* · next check in 3 months/).waitFor();
  await story.getByText('Not sure', { exact: true }).waitFor(); // saved answers shown as chips
  if (await story.locator('a.check-look').count() !== 1) errors.push('story check: after saving, only the place with something to find out keeps its link');
  await story.getByRole('button', { name: 'Change an answer' }).evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(3000); // let the toast go
  await page.screenshot({ path: `${out}/story-check-saved.png` });
  await story.getByRole('button', { name: 'Change an answer' }).click();
  await story.getByRole('radio', { name: 'Not sure', checked: true }).waitFor(); // fixing a fresh check-up: answers carried over
  await story.getByRole('button', { name: 'Cancel' }).click();
  // Back on the stock, its row says how the check-up came out
  await page.getByRole('button', { name: 'Back to TIDE' }).click();
  await page.getByRole('button', { name: /Is the story still true\?.*Story mostly holds — 1 thing to find out · checked/ }).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/holding-checked.png` });
}
// Empty note → prompt to write reasons
await page.getByRole('button', { name: 'Close' }).click();
await page.getByRole('button', { name: /MRLN/ }).first().click();
await page.getByRole('button', { name: 'Write down my reasons' }).waitFor();
await page.waitForTimeout(3000); // let the "saved" toast go
// "How your 10 look": one check-up for every stock that needs something, then what's true of the group
await page.getByRole('button', { name: 'Close' }).click();
await page.waitForTimeout(400);
const health = page.locator('section[aria-labelledby="health-head"]');
await health.getByText('3 of 6 are tied to software').waitFor();
// TIDE was just checked: fine, so it's one folded line under what needs you (most pressing first)
await health.locator('summary', { hasText: 'Looks good: Story checks up to date' }).click();
await health.getByText('You’ve looked at every holding in the last 3 months').waitFor();
await health.locator('summary').click();
if ((await health.locator('a, button').count()) !== 1) errors.push('portfolio: the check-up should be one to-do');
await health.scrollIntoViewIfNeeded();
await page.waitForTimeout(400);
const hideChrome = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
await health.screenshot({ path: `${out}/portfolio-health.png` });
await hideChrome.evaluate((el) => el.remove());
// "Your watchlist" on My 10: watched stocks with your reason, and a second-look nudge after 2 months
await page.waitForTimeout(400);
const bench = page.locator('section[aria-labelledby="bench-head"]');
await bench.locator('b', { hasText: 'KORA' }).waitFor();
await bench.getByText('You already liked these.').waitFor();
await bench.getByText('1 for a second look').waitFor();
await bench.getByText(/Watching for 2 months/).waitFor();
await bench.getByText(/^Sold after 4 months · 4 weeks ago/).waitFor(); // a stock you sold sits on the watchlist too
await bench.getByRole('button', { name: 'Take a second look at KORA' }).waitFor();
if (await bench.getByRole('button', { name: 'Take a second look at HALO' }).count()) errors.push('portfolio: a stock you sold 4 weeks ago is not due for a second look');
await page.evaluate(() => window.scrollTo(0, 0));
if ((await page.locator('.open-slots').count()) !== 1) errors.push('portfolio: open slots should take exactly one row');
{
  const top = (sel) => page.locator(sel).evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
  const [w, h, vh] = [await top('#watchlist'), await top('section[aria-labelledby="health-head"]'), await page.evaluate(() => innerHeight)];
  console.log(`  my 10: watchlist starts at ${w}px, check-up at ${h}px, screen ${vh}px`);
  if (h > 2 * 844) errors.push(`portfolio: the check-up starts at ${h}px, past two phone screens`);
}
await page.getByRole('button', { name: /4 open slots.*2 wait on your watchlist/ }).click();
await page.waitForTimeout(800);
if (!(await bench.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight / 2; }))) errors.push('portfolio: the open-slots row should scroll to the watchlist');
const hideChrome2 = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
await bench.screenshot({ path: `${out}/watch-bench.png` });
await hideChrome2.evaluate((el) => el.remove());
await page.screenshot({ path: `${out}/my10-bench.png`, fullPage: true });
await page.setViewportSize({ width: 320, height: 640 });
await page.waitForTimeout(300);
if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('portfolio: sideways scroll at 320px');
await page.screenshot({ path: `${out}/my10-320.png`, fullPage: true });
await page.setViewportSize(devices['iPhone 13'].viewport);
// "Thinking of selling?": reason → what the method says (your reasons, your story check) → your call
{
  await page.goto(`${url}/#/portfolio`);
  await page.getByRole('button', { name: /TIDE/ }).first().click();
  await page.getByRole('link', { name: 'Thinking of selling?' }).click();
  await page.getByRole('heading', { name: 'What’s making you think about selling?' }).waitFor();
  if (await page.locator('.tabbar').count()) errors.push('sell: tab bar shown in the sell check');
  if (!(await page.getByRole('button', { name: 'Pick a reason' }).isDisabled())) errors.push('sell: could continue without a reason');
  await page.getByText(/You were here on .+ too \(the price dropped a lot\) and kept it\./).waitFor(); // the demo's earlier "kept it"
  await page.getByRole('radio', { name: /The price dropped a lot/ }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-why.png` });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'A lower price alone isn’t a reason to sell' }).waitFor();
  await page.getByText('Usually a reason to hold').waitFor();
  await page.getByText(/Every new port makes its data better/).waitFor(); // your own reasons, quoted
  await page.getByText('Story mostly holds — 1 thing to find out').waitFor(); // the check-up saved above
  await page.getByRole('heading', { name: 'Is the story still true?' }).waitFor(); // check right here
  if ((await page.getByRole('link', { name: /See the bumpy road/ }).getAttribute('href')) !== '#/simulate/road') errors.push('sell: bumpy road link is wrong');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-think.png` });
  await page.screenshot({ path: `${out}/sell-think-full.png`, fullPage: true });
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  await page.getByRole('radio', { name: /Keep holding/ }).click();
  await page.getByRole('button', { name: 'Keep TIDE' }).click();
  await page.getByText('You kept TIDE — saved in its check-up').waitFor();
  // Kept it: remembered in the holding's sheet
  await page.getByRole('button', { name: /TIDE/ }).first().click();
  const keptCard = page.locator('section', { has: page.getByRole('heading', { name: 'Times you thought about selling' }) });
  await keptCard.getByText(/You thought about selling twice and kept it each time/).waitFor();
  if ((await keptCard.locator('.kept-list li').count()) !== 2) errors.push('sell: holding sheet should list 2 kept moments');
  await keptCard.locator('.kept-list li').first().getByText('Today').waitFor();
  await page.waitForTimeout(3200); // let the toast go
  await keptCard.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-kept-sheet.png` });
  await page.keyboard.press('Escape');
  // Selling for a broken story: the note goes with it to the watchlist, and the slot frees up
  await page.goto(`${url}/#/sell/4`);
  await page.getByRole('radio', { name: /Something about the company changed/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('A sound reason to sell').waitFor();
  await page.getByText(/You didn’t write it down/).waitFor();
  await page.getByText(/You last checked the story on/).waitFor(); // no research in the demo → one-line story status
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  await page.getByRole('radio', { name: /Sell and free the slot/ }).click();
  await page.getByLabel(/Why, in a few words/).fill('Lost their biggest grocery chain');
  await page.getByText('Kept on your watchlist as “Sold — something about the company changed. Lost their biggest grocery chain”', { exact: false }).waitFor();
  await page.getByText(/This app never trades/).waitFor();
  await page.getByRole('region', { name: 'What you looked at' }).getByText('A sound reason to sell').waitFor();
  await page.waitForTimeout(3000); // let the "kept" toast go
  await page.screenshot({ path: `${out}/sell-decide.png` });
  await page.getByRole('button', { name: 'Sell — free slot 4' }).click();
  await page.getByText('OKRA moved to your watchlist — slot 4 is free').waitFor();
  if (await page.getByRole('button', { name: /OKRA/ }).count()) errors.push('sell: OKRA still in My 10');
  // Sold: its own state in History (and on the watchlist), with how long you held it
  await page.goto(`${url}/#/history`);
  const okra = page.locator('.history-item', { hasText: 'OKRA' });
  await okra.getByText('Sold', { exact: true }).waitFor();
  await okra.getByText(/^Sold after 2 months · researched/).waitFor();
  await okra.getByText(/Lost their biggest grocery chain/).waitFor();
  await page.locator('.history-item', { hasText: 'HALO' }).getByText('Sold', { exact: true }).waitFor();
  await page.waitForTimeout(3200);
  await okra.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-history.png` });
  await page.goto(`${url}/#/portfolio`);
  await page.locator('#watchlist').getByText(/^Sold after 2 months · today/).waitFor();
  // Added by mistake: straight to the call, two steps
  await page.goto(`${url}/#/sell/6`);
  await page.getByRole('radio', { name: /added it by mistake/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'Take PNTR out of your 10?' }).waitFor();
  await page.getByRole('progressbar', { name: 'Sell check progress' }).and(page.locator('[aria-valuemax="2"]')).waitFor();
  await page.getByRole('button', { name: 'Close — keep everything as it is' }).click();
  await page.getByRole('button', { name: /PNTR/ }).first().waitFor();
  // A slot that's empty, and a narrow screen
  await page.goto(`${url}/#/sell/9`);
  await page.getByText('That slot is empty now').waitFor();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/sell/1`);
  await page.getByRole('radio', { name: /It went up a lot/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('.lesson-title').waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > 321) errors.push(`sell: think page is ${wide}px wide at 320px`);
  await page.setViewportSize({ width: 390, height: 844 });
}
// "Thinking of selling?" — sharper per reason (M3), and coming back to an unfinished check
{
  // The 320px check above was left on its "think" step: opening the check again resumes there.
  await page.goto(`${url}/#/portfolio`);
  await page.goto(`${url}/#/sell/1`);
  await page.getByRole('heading', { name: 'Selling winners early is how 100-baggers are missed' }).waitFor();
  await page.getByRole('button', { name: 'Previous step' }).click();
  // Something changed → tick which "rethink if" item actually happened
  await page.getByRole('radio', { name: /Something about the company changed/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'What happened?' }).waitFor();
  if (await page.getByRole('heading', { name: 'Is the story still true?' }).count()) errors.push('sell: story-broke shows the full check-up next to the tick list');
  if (await page.locator('.sell-changed .story-verdict').count()) errors.push('sell: verdict shown before anything was ticked');
  await page.getByRole('checkbox', { name: /Takes on new debt/ }).click();
  await page.getByText('That’s on your “rethink if” list').waitFor();
  if ((await page.getByRole('checkbox', { name: /Takes on new debt/ }).getAttribute('aria-checked')) !== 'true') errors.push('sell: tick not announced as checked');
  await page.locator('.sell-changed').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -70));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-changed.png` });
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  await page.getByRole('radio', { name: /Sell and free the slot/ }).click();
  await page.getByText('Kept on your watchlist as “Sold — something about the company changed: takes on new debt for another big purchase.”', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Close — keep everything as it is' }).click();
  await page.getByRole('button', { name: /TIDE/ }).first().waitFor();
  // Closing clears the draft: the next check starts fresh
  await page.goto(`${url}/#/sell/1`);
  await page.getByRole('heading', { name: 'What’s making you think about selling?' }).waitFor();
  // A better idea → pick the other stock (only ones outside your 10), then Compare opens with both
  await page.getByRole('radio', { name: /I found a better idea/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'Which stock would take its place?' }).waitFor();
  if (await page.locator('.sell-changed').getByText('In your 10', { exact: true }).count()) errors.push('sell: swap picker lists stocks already in your 10');
  await page.locator('.sell-changed').getByRole('button', { name: /QUIL/ }).click();
  await page.getByText('QUIL instead of TIDE').waitFor();
  const cmp = page.getByRole('link', { name: /Compare TIDE and QUIL/ });
  if ((await cmp.getAttribute('href')) !== '#/compare/d4/d5') errors.push(`sell: compare link is ${await cmp.getAttribute('href')}`);
  await page.locator('.sell-changed').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -70));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-swap.png` });
  await cmp.click();
  await page.waitForURL(/#\/compare\/d4\/d5/);
  await page.goBack();
  await page.getByText('QUIL instead of TIDE').waitFor(); // back from Compare: same step, same pick
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  await page.getByRole('radio', { name: /Sell and free the slot/ }).click();
  await page.getByText('“Sold — I found a better idea: swapping to QUIL.”', { exact: false }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /TIDE/ }).first().waitFor();
  // Need the money → "sell only part" keeps it in your 10 and is remembered
  await page.goto(`${url}/#/sell/2`);
  await page.getByRole('radio', { name: /I need the money/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText(/selling only what you need lets the rest keep working/).waitFor();
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  await page.getByRole('radio', { name: /Sell only part/ }).click();
  await page.getByText(/doesn’t track amounts/).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-part.png` });
  await page.getByRole('button', { name: 'Keep MRLN in my 10' }).click();
  await page.getByText('MRLN stays in your 10 — sell the part you need in your broker app').waitFor();
  await page.getByRole('button', { name: /MRLN/ }).first().click();
  const partCard = page.locator('section', { has: page.getByRole('heading', { name: 'Times you thought about selling' }) });
  await partCard.getByText('Needed money — sold only part').waitFor();
  await partCard.getByText('Kept some').waitFor();
  await page.keyboard.press('Escape');
  // Only the money reason offers "sell part"
  await page.goto(`${url}/#/sell/2`);
  await page.getByText(/and sold only part\./).waitFor();
  await page.getByRole('radio', { name: /The price dropped a lot/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  if (await page.getByRole('radio', { name: /Sell only part/ }).count()) errors.push('sell: "sell part" offered for a price drop');
  await page.getByRole('button', { name: 'Close — keep everything as it is' }).click();
  // 320px: the tick list fits
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/sell/1`);
  await page.getByRole('radio', { name: /Something about the company changed/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'What happened?' }).waitFor();
  const wide2 = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide2 > 321) errors.push(`sell: tick list is ${wide2}px wide at 320px`);
  await page.getByRole('button', { name: 'Close — keep everything as it is' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
}
// "Thinking of selling?" — polish (M4): keyboard radios, step names for screen readers, a recap at the call, text spacing
{
  await page.goto(`${url}/#/portfolio`);
  const left = await page.evaluate(() => sessionStorage.getItem('hb:sell:1'));
  if (left) errors.push(`sell: ✕ left a draft behind (${left.slice(0, 80)})`);
  await page.reload();
  await page.goto(`${url}/#/sell/1`);
  const why = page.getByRole('radiogroup', { name: 'Your reason' });
  await why.waitFor();
  const tabbable = await why.locator('[role="radio"][tabindex="0"]').count();
  if (tabbable !== 1) errors.push(`sell: reason group has ${tabbable} tab stops (want 1)`);
  await page.getByRole('radio', { name: /The price dropped a lot/ }).focus();
  await page.keyboard.press('ArrowDown');
  if ((await page.getByRole('radio', { name: /It went up a lot/ }).getAttribute('aria-checked')) !== 'true') errors.push('sell: ArrowDown did not pick the next reason');
  await page.keyboard.press('End');
  if ((await page.getByRole('radio', { name: /added it by mistake/ }).getAttribute('aria-checked')) !== 'true') errors.push('sell: End did not pick the last reason');
  await page.keyboard.press('Home');
  const focused = await page.evaluate(() => document.activeElement?.textContent ?? '');
  if (!focused.includes('The price dropped a lot')) errors.push('sell: Home did not move focus to the first reason');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'A lower price alone isn’t a reason to sell' }).waitFor();
  const vt = await page.getByRole('progressbar', { name: 'Sell check progress' }).getAttribute('aria-valuetext');
  if (vt !== 'Step 2 of 3: think it through') errors.push(`sell: progress reads "${vt}"`);
  if (await page.getByText(/Almost every 100-bagger/).count()) errors.push('sell: overclaims that almost every 100-bagger crashed');
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  const recap = page.getByRole('region', { name: 'What you looked at' });
  await recap.getByText('The price dropped a lot').waitFor();
  await recap.getByText('Usually a reason to hold').waitFor();
  await page.getByRole('radio', { name: /Keep holding/ }).focus();
  await page.keyboard.press('ArrowDown');
  if ((await page.getByRole('radio', { name: /Sell and free the slot/ }).getAttribute('aria-checked')) !== 'true') errors.push('sell: ArrowDown did not move the call to Sell');
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button', { name: 'Keep TIDE' }).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/sell-recap.png` });
  // WCAG 1.4.12 text spacing at 320px: nothing spills sideways on the call or the think step
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
  await page.getByRole('radio', { name: /Sell and free the slot/ }).click();
  const wide3 = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide3 > 321) errors.push(`sell: call step is ${wide3}px wide at 320px with wide text spacing`);
  await page.getByRole('button', { name: 'Previous step' }).click();
  await page.locator('.lesson-title').waitFor();
  const wide4 = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide4 > 321) errors.push(`sell: think step is ${wide4}px wide at 320px with wide text spacing`);
  await page.getByRole('button', { name: 'Close — keep everything as it is' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
}
// Add sheet: one-tap reasons from the research
await page.goto(`${url}/#/today`);
await page.waitForTimeout(1000);
// Today: the five questions at a glance, the first risk, and a labelled price line
{
  const hero = page.locator('a.card.hero');
  await hero.getByText('Strong on 4 of 5 — only okay on fair price.').waitFor();
  await hero.getByText('A large vendor could launch a cheap “lite” product').waitFor();
  await hero.getByText(/Share price since Jan 2021: \+\d+%/).waitFor();
  const chrome = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
  await hero.screenshot({ path: `${out}/today-glance.png` });
  await chrome.evaluate((el) => el.remove());
}
// Today · For you: one next step in full, everything else that's ready as a short list under it.
// The demo has a tip answer waiting, a call newly ready to look back on, no money plan and the course not started —
// and starts as if you were last here 3 days ago, so "Since your last visit" lists the tip answer and the look-back.
// For you leaves those out (nothing twice on Today): the money plan invite leads, the next lesson is a row.
{
  const full = page.locator('section.today-tip-answer, section.lookback-card, section.next-lesson');
  const since = page.locator('section.since');
  await since.locator('a[href^="#/tips/"]').first().waitFor({ timeout: 5000 }).catch(() => errors.push('for you: the demo strip does not list the tip answer'));
  await page.getByRole('heading', { name: 'How much should go into each stock?' }).waitFor({ timeout: 5000 }).catch(() => errors.push('for you: the plan invite does not lead'));
  if (await page.locator('section.today-tip-answer').count()) errors.push('for you: tip answer shown twice (strip and For you)');
  if ((await since.locator('a[href="#/lookback"]').count()) && (await page.locator('section.lookback-card').count())) errors.push('for you: look-back shown twice (strip and For you)');
  if ((await full.count()) !== 1) errors.push(`for you: ${await full.count()} full next-step cards on Today (want 1)`);
  const why = page.locator('p.focus-why');
  if ((await why.innerText().catch(() => '')).trim() !== 'Up first · your money limits come first') errors.push(`for you: "Up first" line wrong (${await why.innerText().catch(() => 'none')})`);
  const also = page.locator('section.also');
  await also.getByRole('heading', { name: 'Also for you' }).waitFor();
  const hrefs = await also.locator('a.since-row').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  if (hrefs.length !== 1 || !/^#\/lesson\//.test(hrefs[0] ?? '')) errors.push(`for you: want just the next lesson as a row (rows: ${hrefs.join(', ')})`);
  // ⋯ on a row: "Not now" with what it means, Esc closes and puts you back on ⋯
  const more = also.getByRole('button', { name: /^More options: What makes a 100-bagger/ });
  const box = await more.boundingBox();
  if (!box || box.width < 44 || box.height < 44) errors.push(`for you: ⋯ button smaller than 44px (${box?.width}×${box?.height})`);
  await more.click();
  const notNow = also.getByRole('button', { name: 'Not now' });
  await notNow.waitFor();
  if (!(await notNow.evaluate((el) => el === document.activeElement))) errors.push('for you: focus not on Not now after ⋯');
  if ((await more.getAttribute('aria-expanded')) !== 'true') errors.push('for you: ⋯ does not say it is expanded');
  await also.getByText(/^Hidden for 3 days · the course is always in Learn, at the top$/).waitFor();
  await why.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -70));
  await page.waitForTimeout(400);
  const pill = await page.addStyleTag({ content: '.demo-pill { visibility: hidden !important; }' });
  await page.screenshot({ path: `${out}/today-for-you.png` });
  await page.keyboard.press('Escape');
  if (await notNow.count()) errors.push('for you: Esc does not close the row menu');
  if (!(await more.evaluate((el) => el === document.activeElement))) errors.push('for you: focus not back on ⋯ after Esc');
  // "Not now": the row goes (the same 3-day snooze as the card); it was the last one, so the list and "Up first" go
  // too and focus lands on the lead's heading
  await more.click();
  await notNow.click();
  await page.waitForTimeout(300);
  if (await also.count()) errors.push('for you: list still there after hiding its only row');
  if (await why.count()) errors.push('for you: "Up first" shown with nothing else waiting');
  if (!(await page.evaluate(() => document.activeElement?.id === 'plan-nudge-title'))) errors.push('for you: focus not on the lead after hiding the last row');
  await pill.evaluate((el) => el.remove());
  await page.evaluate(() => localStorage.removeItem('hb.course.snoozeUntil'));
  await page.reload();
  await also.locator('a.since-row[href^="#/lesson/"]').waitFor({ timeout: 5000 }).catch(() => errors.push('for you: lesson row did not come back after clearing the snooze'));
  if ((await also.locator('ul').getAttribute('role')) !== 'list') errors.push('for you: rows are not announced as a list');
  if (await page.locator('.also-item.row-in, .for-you-lead.moved-up').count()) errors.push('for you: rows slide in on page load (only after something moves up)');
  // 320px wide (WCAG reflow): no sideways scroll with the lead, "Up first" and a row with its ⋯
  await page.setViewportSize({ width: 320, height: 720 });
  await page.waitForTimeout(200);
  const wideFY = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wideFY > 321) errors.push(`for you: Today is ${wideFY}px wide at 320px`);
  await page.setViewportSize({ width: 390, height: 844 });
  // The lead goes from its own card ("Not now" on the plan invite): the lesson moves up with a short slide, a screen
  // reader hears what's up next, and focus lands on the new lead's heading instead of falling to the top of the page
  await page.locator('section.next-lesson').filter({ has: page.locator('#plan-nudge-title') }).getByRole('button', { name: 'Not now' }).click();
  await page.locator('#next-lesson-title').waitFor({ timeout: 3000 }).catch(() => errors.push('for you: the lesson did not move up after the lead went'));
  await page.waitForTimeout(120);
  if (!(await page.locator('.for-you-lead.moved-up').count())) errors.push('for you: the new lead does not slide up');
  const dur = await page.locator('.for-you-lead.moved-up > section').evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000).catch(() => 0);
  if (!(dur > 0 && dur <= 200)) errors.push(`for you: move-up animation is ${dur}ms (want ≤200ms)`);
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => document.activeElement?.id === 'next-lesson-title'))) errors.push(`for you: focus not on the new lead after its card went (on ${await page.evaluate(() => document.activeElement?.tagName)})`);
  const said = (await page.locator('main p.sr-only[role="status"]').innerText().catch(() => '')).trim();
  if (!/^Up next: /.test(said)) errors.push(`for you: moving up is not announced (${said || 'nothing'})`);
  const pill2 = await page.addStyleTag({ content: '.demo-pill { visibility: hidden !important; }' });
  await page.locator('#next-lesson-title').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/today-moved-up.png` });
  await pill2.evaluate((el) => el.remove());
  // With reduced motion nothing slides
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => localStorage.removeItem('hb.plan.nudgeOff.demo'));
  await page.reload();
  await page.locator('#plan-nudge-title').waitFor({ timeout: 5000 });
  await page.locator('section.next-lesson').filter({ has: page.locator('#plan-nudge-title') }).getByRole('button', { name: 'Not now' }).click();
  await page.locator('#next-lesson-title').waitFor({ timeout: 3000 });
  const anim = await page.locator('#next-lesson-title').evaluate((el) => getComputedStyle(el.closest('section')).animationName);
  if (anim !== 'none') errors.push(`for you: the new lead animates with reduced motion (${anim})`);
  await page.emulateMedia({ reducedMotion: null });
  await page.evaluate(() => localStorage.removeItem('hb.plan.nudgeOff.demo'));
  await page.reload();
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
}
await page.getByRole('button', { name: 'Add to my 10' }).first().click();
await page.getByRole('dialog', { name: 'Add NWND' }).waitFor();
// No money plan yet: the Add sheet invites you to make one (it never blocks adding)
await page.getByRole('dialog', { name: 'Add NWND' }).getByRole('link', { name: /How much to put in\?/ }).waitFor();
// "Before you add": one question at a time with its evidence, and the button in view from the start — also on a small phone
const prebuy = page.locator('section[aria-labelledby="prebuy-head"]');
{
  const add = page.locator('.sheet').getByRole('button', { name: 'Add to my 10' });
  const settled = () => page.locator('.sheet').evaluate((el) => Promise.allSettled(el.getAnimations().map((x) => x.finished)));
  for (const [w, h] of [[390, 664], [320, 640], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await settled();
    const bar = (await add.boundingBox());
    const yes = (await prebuy.getByRole('button', { name: 'Yes', exact: true }).boundingBox());
    if (bar.y + bar.height > h) errors.push(`add: the button is out of view at ${w}x${h}`);
    const foot = await page.locator('.sheet .dig-footer').boundingBox();
    if (yes.y + yes.height > foot.y) errors.push(`add: the first question's answers end at ${Math.round(yes.y + yes.height)}px, under the button bar (${Math.round(foot.y)}px) at ${w}x${h}`);
    if ((await page.locator('.sheet').evaluate((el) => el.scrollWidth - el.clientWidth)) > 1) errors.push(`add: scrolls sideways at ${w}px`);
    if (h === 664) {
      console.log(`  add: first question ends at ${Math.round(yes.y + yes.height)}px, button at ${Math.round(bar.y)}px of ${h}, sheet ${await page.locator('.sheet').evaluate((el) => el.scrollHeight)}px long`);
      await page.screenshot({ path: `${out}/add-664.png` });
    }
  }
  await page.screenshot({ path: `${out}/prebuy.png` });
  await prebuy.getByRole('button', { name: 'Yes', exact: true }).click();
  await prebuy.getByText('Still unproven').waitFor();
  await page.waitForTimeout(200);
  if ((await page.evaluate(() => document.activeElement?.textContent)) !== 'Have you read why it could fail?') errors.push('add: focus does not land on the next question');
  await page.screenshot({ path: `${out}/prebuy-risks.png` });
  await prebuy.getByRole('button', { name: 'Not yet' }).click();
  await prebuy.getByText('Would you keep it if the price halved?').waitFor();
  await prebuy.getByRole('button', { name: 'Yes', exact: true }).click();
  await prebuy.getByText(/^Unsure about one/).waitFor();
  await page.waitForTimeout(200);
  if (!(await page.evaluate(() => document.activeElement?.matches('.prebuy-summary')))) errors.push('add: focus is lost after the last question');
  await page.screenshot({ path: `${out}/prebuy-unsure.png` });
  // Going off to read the risks doesn't cost you your answers or your words
  await page.getByRole('button', { name: /Return on capital ~27%/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/add-reasons.png` });
  await prebuy.getByRole('link', { name: 'Read all the risks' }).click();
  await page.getByRole('tab', { name: 'Risks', selected: true }).waitFor();
  await page.goto(`${url}/#/today`);
  await page.getByRole('button', { name: 'Add to my 10' }).first().click();
  await prebuy.getByText('3 of 3 answered').waitFor({ timeout: 5000 }).catch(() => errors.push('add: your answers are gone after reading the risks'));
  if ((await page.locator('#why-note').inputValue()) !== 'Return on capital ~27%.') errors.push('add: your reason is gone after reading the risks');
  // Change your mind: open it again
  await prebuy.getByRole('button', { name: /Have you read why it could fail\? You said: not yet/ }).click();
  await prebuy.getByRole('button', { name: 'Yes', exact: true }).click();
  await prebuy.getByText(/^Three times yes/).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/prebuy-done.png` });
}
// "Never bought a stock?": collapsed guide opens to the listing, 4 steps and the spread example
const howbuy = page.locator('details.howbuy');
await howbuy.locator('summary').click();
await howbuy.getByText('Where it trades').waitFor();
if ((await howbuy.locator('.howbuy-steps > li').count()) !== 4) errors.push('how-to-buy should show 4 steps');
await howbuy.getByText('4% gap').waitFor();
await howbuy.evaluate((el) => el.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/howbuy.png` });
await howbuy.getByText('4% gap').evaluate((el) => el.scrollIntoView({ block: 'center' }));
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/howbuy-limit.png` });
await howbuy.getByRole('link', { name: /What’s a limit order/ }).click();
await page.getByText(/says the most you’ll pay per share/).waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/howbuy-word.png` });

// Investing words: from Setup, search, open a word; and straight from a number's ⓘ
await page.goto(`${url}/#/setup`);
await page.waitForTimeout(800);
await page.getByRole('link', { name: 'Learn: course & words' }).click();
await page.getByRole('heading', { name: 'The 100-bagger course' }).waitFor();
await page.getByText('0/6').waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/course.png` });
// The 100-bagger course: take lesson 1 — read, answer wrong then right, finish
{
  await page.getByRole('link', { name: /What makes a 100-bagger/ }).click();
  await page.getByRole('heading', { name: '$100 becomes $10,000' }).waitFor();
  if (await page.locator('.tabbar').count()) errors.push('course: tab bar shown inside a lesson');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/lesson-page.png` });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'They start small' }).waitFor();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'Growth on top of growth' }).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/lesson-figure.png` });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: /easier road to becoming a 100-bagger/ }).waitFor();
  if (!(await page.getByRole('button', { name: 'Pick an answer' }).isDisabled())) errors.push('course: could finish without answering');
  await page.getByRole('button', { name: /famous company worth \$500 billion/ }).click();
  await page.getByText('Not quite.').waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/lesson-wrong.png` });
  await page.getByRole('button', { name: /small, profitable company/ }).click();
  await page.getByText(/Right, first try\.|That’s it\./).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/lesson-right.png` });
  await page.getByRole('button', { name: 'Finish lesson' }).click();
  await page.getByText('Lesson 1 of 6 done').waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/lesson-done.png` });
  // "Try it" lands on today's pick → Numbers, with "Company size" pointed out
  await page.getByRole('link', { name: /See how big today’s company is/ }).click();
  await page.locator('.spotlight[data-spot="marketCap"]').waitFor({ timeout: 4000 }).catch(() => errors.push('course: try-it did not point out Company size'));
  if ((await page.getByRole('tab', { name: 'Numbers' }).getAttribute('aria-selected')) !== 'true') errors.push('course: try-it did not open Numbers');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/lesson-try-numbers.png` });
  await page.goto(`${url}/#/learn`);
  await page.getByText('1/6').waitFor();
  await page.getByRole('link', { name: /The two engines.*Next/ }).waitFor();
  await page.getByRole('heading', { name: 'The 100-bagger course' }).evaluate((el) => el.closest('section').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -56));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/course-progress.png` });
  await page.reload();
  await page.getByText('1/6').waitFor();
  // Today now says where you are and links to lesson 2 — as a row under For you's lead while other things wait
  await page.goto(`${url}/#/today`);
  {
    const row = page.locator('section.also a.since-row', { hasText: 'The two engines' });
    await row.getByText(/Lesson 2 of 6/).waitFor();
    if ((await row.getAttribute('href')) !== '#/lesson/two-engines') errors.push('today: next lesson link is not lesson 2');
  }
  // Lesson 5's figure: engine 2 running backwards
  await page.goto(`${url}/#/lesson/price-you-pay`);
  await page.getByRole('heading', { name: 'Great company, bad buy' }).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/lesson5-figure.png` });
  // Lesson 6's "Try it" spot: Simulate → the bumpy road
  await page.goto(`${url}/#/simulate/road`);
  await page.locator('.spotlight[data-spot="road"]').waitFor({ timeout: 4000 }).catch(() => errors.push('course: simulate/road not pointed out'));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/lesson-try-road.png` });
  // 200% zoom on a phone ≈ a 320px-wide screen: no lesson page may scroll sideways
  await page.setViewportSize({ width: 320, height: 640 });
  for (const id of ['what-is-a-100-bagger', 'two-engines', 'real-money', 'owners-and-survival', 'price-you-pay', 'holding-and-selling']) {
    await page.goto(`${url}/#/lesson/${id}`);
    for (let step = 0; step < 4; step++) {
      await page.locator('.lesson-title').waitFor();
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      if (wide > 321) errors.push(`course: ${id} step ${step + 1} is ${wide}px wide at 320px`);
      if (id === 'two-engines' && step === 2) await page.waitForTimeout(400), await page.screenshot({ path: `${out}/lesson-320.png` });
      if (step < 3) await page.getByRole('button', { name: 'Continue' }).click();
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // Finishing the last lesson that's left: "Course complete" and the whole course in 6 lines
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('hb.course') || '{}');
    for (const id of ['two-engines', 'real-money', 'owners-and-survival', 'price-you-pay']) p[id] ??= { doneAt: Date.now(), firstTry: true };
    localStorage.setItem('hb.course', JSON.stringify(p));
  });
  await page.goto(`${url}/#/lesson/holding-and-selling`);
  await page.reload();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Check the story/ }).click();
  await page.getByRole('button', { name: 'Finish lesson' }).click();
  await page.getByText('Course complete · all 6 lessons done').waitFor();
  await page.getByRole('heading', { name: 'The whole course in 6 lines' }).waitFor();
  if ((await page.locator('.lesson-recap li').count()) !== 6) errors.push('course: recap does not list 6 ideas');
  if (!(await page.getByRole('link', { name: 'Back to the course' }).count())) errors.push('course: no way back after the last lesson');
  // Find M2: finishing the course points at Find with the course's three traits
  if ((await page.getByRole('link', { name: /^Use what you learned/ }).getAttribute('href').catch(() => '')) !== '#/find/highRoic,runway,owners') errors.push('find M2: course complete does not lead to Find with its three traits');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/course-complete.png` });
  await page.getByRole('heading', { name: 'The whole course in 6 lines' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/course-complete-recap.png` });
  await page.goto(`${url}/#/learn`);
  await page.getByText('Course complete').first().waitFor();
  if (!(await page.locator('.course').getByRole('link', { name: /^Use what you learned/ }).waitFor({ timeout: 5000 }).then(() => true, () => false))) errors.push('find M2: the finished course card has no way into Find');
  await page.getByRole('button', { name: 'All 6 ideas on one page' }).click();
  await page.locator('.course .course-recap li').nth(5).waitFor();
  await page.getByRole('button', { name: 'Hide the cheat sheet' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/course-cheatsheet.png` });
  await page.goto(`${url}/#/today`);
  await page.waitForTimeout(800);
  if (await page.locator('#next-lesson-title').count()) errors.push('today: next-lesson card still shown after the course is done');
  await page.goto(`${url}/#/lesson/nope`);
  await page.getByText('We couldn’t find that lesson').waitFor();
  await page.goto(`${url}/#/learn`);
  await page.getByRole('heading', { name: 'The 100-bagger course' }).waitFor();
}
await page.getByRole('button', { name: /^Compounding/ }).click();
await page.getByText(/Growth on top of growth/).waitFor();
await page.getByRole('heading', { name: 'Investing words' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
await page.evaluate(() => window.scrollBy(0, -56));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/learn.png` });
// Look a word up from Today: the corner button says Learn, the box comes first, and the answer needs no second tap
{
  await page.goto(`${url}/#/today`);
  const corner = page.locator('.screen-head').getByRole('link', { name: 'Learn', exact: true });
  await corner.waitFor({ timeout: 5000 }).catch(() => errors.push('learn: no Learn button in Today’s corner'));
  const unnamed = await page.locator('.screen-head').locator('a, button').evaluateAll((els) => els.filter((e) => !e.textContent.trim()).length);
  if (unnamed) errors.push('learn: Today’s header has a button without a word on it');
  if (((await corner.boundingBox())?.height ?? 0) < 43.99) errors.push('learn: Today’s Learn button under 44px');
  await corner.click();
  const box = page.getByLabel('What does a word mean?');
  await box.waitFor();
  const at = await box.evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  console.log(`  learn: the look-up box ends at ${at}px`);
  if (at > 300) errors.push(`learn: the look-up box ends at ${at}px, not on the first screen`);
  const best = page.locator('.learn-best');
  for (const [q, title] of [['backlog', 'Backlog'], ['ebitda', 'EBITDA'], ['what is a dividend?', 'Dividend'], ['debt', 'Cash minus debt'], ['stock', 'Stock']]) {
    await box.fill(q);
    await best.getByRole('heading', { name: title, exact: true }).waitFor({ timeout: 2000 }).catch(() => errors.push(`learn: "${q}" does not lead with ${title}`));
    if (!(await best.getByText('What it means').count())) errors.push(`learn: "${q}" needs another tap for its meaning`);
  }
  if (await page.getByRole('heading', { name: 'The 100-bagger course' }).count()) errors.push('learn: the course stays in the way of what you looked up');
  await box.fill('margin');
  await page.getByRole('button', { name: /^Gross margin/ }).click();
  await page.getByRole('button', { name: /^Gross margin/, expanded: true }).waitFor();
  await box.fill('backlog');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/learn-lookup.png` });
  await box.fill('zzzz');
  await page.getByRole('heading', { name: /zzzz.* isn’t explained here yet/ }).waitFor();
  await box.fill('');
  await page.getByRole('heading', { name: 'The 100-bagger course' }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/learn-top.png` });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await corner.waitFor({ timeout: 3000 }).catch(() => errors.push('learn: Back does not return to Today'));
  // The report's two header buttons say what they do and fit the narrowest phone on one line each
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/report/demo-nwnd`);
  for (const name of ['Talk it over', 'Copy for AI']) {
    const b = await page.getByRole('button', { name, exact: true }).boundingBox({ timeout: 5000 }).catch(() => null);
    if (!b || b.height < 43.99 || b.height > 46 || b.x + b.width > 301) errors.push(`report: "${name}" does not fit at 320px (${JSON.stringify(b)})`);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/report-header-320.png` });
  // 200% zoom: the words on the buttons never make a page wider than the screen
  await page.setViewportSize({ width: 195, height: 422 });
  for (const hash of ['#/report/demo-nwnd', '#/today', '#/learn']) {
    await page.goto(`${url}/${hash}`);
    await page.waitForTimeout(500);
    const wide = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('header a, header button, .learn-search')].map((e) => Math.round(e.getBoundingClientRect().right))));
    if (wide > 196) errors.push(`learn: ${hash} reaches ${wide}px at 200% zoom (195px)`);
  }
  await page.setViewportSize(size);
}
await page.goto(`${url}/#/report/demo-nwnd`);
await page.waitForTimeout(800);
await page.getByRole('tab', { name: 'Numbers' }).click();
await page.getByText('Strong at 15%+').first().waitFor();
await page.locator('[data-spot="section-profitability"]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
await page.evaluate(() => window.scrollBy(0, -40));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/benchmark-tiles.png` });
// The answer first: tapping Numbers shows which question is weakest without scrolling; each row leads to its numbers
{
  for (const [id, headline, name] of [['demo-nwnd', 'Nothing weak, but the price is only okay.', 'nwnd'], ['d4', 'Nothing weak, but only 1 of 5 is strong.', 'tide']]) {
    await page.goto(`${url}/#/report/${id}`);
    await page.waitForTimeout(900);
    await page.getByRole('tab', { name: 'Numbers' }).click();
    await page.waitForTimeout(900);
    const answers = page.locator('section.answers');
    if (!(await answers.getByRole('heading', { name: headline }).count())) errors.push(`numbers: headline on ${id} (${await answers.getByRole('heading').innerText().catch(() => 'none')})`);
    const box = await answers.boundingBox();
    const bar = await page.locator('.tabbar').boundingBox();
    if (!box || box.y < 0 || box.y + box.height > bar.y) errors.push(`numbers: the five answers don't fit on the first screen of ${id} (${JSON.stringify(box)})`);
    if ((await answers.getByRole('button').count()) !== 5) errors.push('numbers: expected five answers');
    await page.screenshot({ path: `${out}/numbers-answers-${name}.png` });
  }
  await page.goto(`${url}/#/report/demo-nwnd/numbers`);
  await page.waitForTimeout(900);
  await page.locator('section.answers').getByRole('button', { name: /Is the price fair/ }).click();
  await page.locator('[data-spot="section-price"].spotlight').waitFor({ timeout: 4000 }).catch(() => errors.push('numbers: an answer did not lead to its section'));
  await page.waitForTimeout(700);
  if ((await page.evaluate(() => document.activeElement?.textContent)) !== 'Is the price fair?') errors.push('numbers: focus did not follow to the section');
  await page.screenshot({ path: `${out}/numbers-jump.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator('section.answers').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('numbers: spills out at 320px');
  await page.screenshot({ path: `${out}/numbers-answers-320.png` });
  await page.setViewportSize({ width: 390, height: 844 });
}
// A company that reports in pounds: the page says why there are two currencies, and each dollar tile has its pounds
{
  await page.goto(`${url}/#/report/d3/numbers`);
  await page.getByRole('heading', { name: 'Why you see both $ and £' }).waitFor({ timeout: 5000 }).catch(() => errors.push('money: no note on a company that reports in pounds'));
  if (!(await page.locator('.money-note').getByText('£10M is about $13M').count())) errors.push('money: the note has no yardstick');
  const own = await page.locator('.metric-own').allInnerTexts();
  if (own.join() !== '≈ £3.6M,≈ £8.5M,≈ £148M') errors.push(`money: tiles say ${own.join()}`);
  await page.locator('.money-note').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -40));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/money-note.png` });
  await page.locator('[data-spot="section-profitability"]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/money-tiles.png` });
  await page.getByRole('button', { name: /^Free cash flow: \$4\.6M, about £3\.6M/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Free cash flow' });
  await sheet.getByText('≈ £3.6M').waitFor({ timeout: 4000 }).catch(() => errors.push('money: the sheet has no pounds'));
  if (!(await sheet.getByText('Bars are in US dollars.').count())) errors.push('money: the sheet’s chart has no currency');
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 320, height: 640 });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('money: spills out at 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [tab, want] of [['story', /£10M is about \$13M\. An amount like 212p is in pence/], ['risks', /£10M is about \$13M/]]) {
    await page.goto(`${url}/#/report/d3/${tab}`);
    await page.locator('.money-line').getByText(want).waitFor({ timeout: 4000 }).catch(() => errors.push(`money: no line on ${tab}`));
  }
  await page.goto(`${url}/#/compare/demo-nwnd/d3`);
  await page.getByText(/All amounts here are in US dollars; KORA reports in British pounds\./).waitFor({ timeout: 4000 }).catch(() => errors.push('money: compare does not say its currency'));
  await page.goto(`${url}/#/report/demo-nwnd/numbers`);
  await page.locator('section.answers').waitFor();
  if (await page.locator('.money-note, .metric-own, .money-line').count()) errors.push('money: a dollar company got a currency note');
}
// Trend in words: tiles say which way each number is heading; the ⓘ sheet explains it; charts get a sentence
{
  await page.getByText('Turned positive in 2021').first().waitFor();
  if ((await page.locator('.metric .trend-tag').count()) !== 6) errors.push('trend: expected 6 trend tags on NWND tiles');
  if ((await page.locator('.metric .trend-tag[data-tone="bad"]').count()) !== 1) errors.push('trend: only share count should read as bad news');
  await page.screenshot({ path: `${out}/trend-tiles.png` });
  await page.getByRole('button', { name: /^Share dilution \/ yr: .*up every year.*What does this mean/ }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Share dilution / yr' });
  await sheet.getByText('Which way is it heading?').waitFor();
  await sheet.getByText('Worth watching').waitFor();
  await sheet.getByText(/The number of shares rose every year, from 38\.0M in 2018 to 44\.5M in 2025/).waitFor();
  await sheet.getByText(/smaller slice of the company/).waitFor();
  await sheet.getByText('Which way is it heading?').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/trend-sheet.png` });
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  if (await page.locator('.section-charts svg.chart').count()) errors.push('numbers: charts should stay folded until asked for');
  await page.locator('[data-spot="section-growth"] summary').click();
  const summary = page.locator('.chart-summary', { hasText: 'Sales rose every year, from $21M in 2018 to $142M in 2025 — about 31% a year.' });
  await summary.waitFor();
  await summary.evaluate((el) => el.closest('.card').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/trend-chart.png` });
  await page.locator('[data-spot="section-profitability"]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -40));
}
// Lower-is-better ruler (price): okay zone, flipped scale
await page.getByRole('button', { name: /^Price \/ free cash flow: .*What does this mean/ }).first().click();
{
  const sheet = page.getByRole('dialog', { name: 'Price / free cash flow' });
  await sheet.getByRole('img', { name: /NWND is at 26\.7×, in the Okay zone/ }).waitFor();
  await sheet.getByText('How it measures up').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/benchmark-price.png` });
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
}
await page.getByRole('button', { name: /^Return on capital: .*What does this mean/ }).first().click();
await page.getByRole('dialog', { name: 'Return on capital' }).waitFor();
await page.waitForTimeout(400);
// Benchmark: the ruler and Strong/Okay/Weak rules, with this company's zone marked
{
  const sheet = page.getByRole('dialog', { name: 'Return on capital' });
  await sheet.getByText('How it measures up').waitFor();
  await sheet.getByRole('img', { name: /NWND is at 27\.5%, in the Strong zone/ }).waitFor();
  if ((await sheet.locator('.bench-bands li.here').count()) !== 1) errors.push('benchmark did not mark exactly one zone');
  await sheet.getByText('How it measures up').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/benchmark-sheet.png` });
}
await page.getByRole('link', { name: 'More investing words' }).scrollIntoViewIfNeeded();
await page.screenshot({ path: `${out}/learn-from-info.png` });
await page.getByRole('link', { name: 'More investing words' }).click();
await page.getByRole('heading', { name: 'Investing words' }).waitFor();
await page.getByRole('button', { name: /^Return on capital/, expanded: true }).waitFor();
if (await page.getByRole('dialog').count()) errors.push('metric sheet stayed open after opening investing words');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/learn-deeplink.png` });

// History: waiting nudge → Undecided list, sort by fit, search what they do
await page.goto(`${url}/#/history`);
if ((await page.getByRole('link', { name: /earlier picks? to decide on/ }).getAttribute('href')) !== '#/undecided') errors.push('history: the waiting picks do not open one after another');
await page.getByRole('button', { name: /^Undecided/ }).click();
await page.getByText('Researched, but you haven’t made a call').waitFor();
if (await page.locator('.history-item').count() !== 2) errors.push('history: Undecided list should show 2 demo picks');
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/history-undecided.png` });
await page.getByRole('button', { name: /^All/ }).click();
await page.getByRole('tab', { name: 'Best fit' }).click();
const bestFirst = await page.locator('.history-item b').first().textContent();
if (bestFirst !== 'Tidewater Analytics') errors.push(`history: best fit should start with Tidewater, got ${bestFirst}`);
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/history-best-fit.png` });
await page.getByLabel('Search').fill('salon');
if (await page.locator('.history-item').count() !== 1) errors.push('history: search by what they do should find QUIL');
await page.getByLabel('Search').fill('zzzz');
await page.getByText('No companies match').waitFor();

// Watchlist / Pass with a reason, then change your mind
await page.goto(`${url}/#/today`);
await page.reload();
await page.getByRole('button', { name: 'Watchlist', exact: true }).click();
{
  const sheet = page.getByRole('dialog', { name: 'Watch NWND' });
  await sheet.waitFor();
  await sheet.getByRole('button', { name: /I want to see the next results first/ }).click();
  const v = await sheet.getByLabel('In your own words').inputValue();
  if (v !== 'I want to see the next results first.') errors.push(`call reason chip did not fill the note: "${v}"`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/call-why.png` });
  await sheet.getByRole('button', { name: 'Save to watchlist' }).click();
}
await page.getByText('On your watchlist today').waitFor();
if (await page.getByRole('button', { name: 'Take a second look' }).count()) errors.push('your call: offers a second look on the day you started watching');
await page.locator('.decided-note').getByText('I want to see the next results first.').waitFor();
await page.locator('.decided').evaluate((el) => el.closest('section').scrollIntoView({ block: 'center' }));
await page.waitForTimeout(3500);
await page.screenshot({ path: `${out}/call-decided.png` });
await page.getByRole('button', { name: 'Pass instead' }).click();
await page.getByRole('dialog', { name: 'Pass on NWND' }).getByRole('button', { name: 'Pass on it' }).click();
await page.getByText('You passed today').waitFor();
await page.getByText('No reason written down.').waitFor();
await page.locator('.decided').getByRole('button', { name: 'Add to my 10' }).click();
await page.getByRole('dialog', { name: 'Add NWND' }).waitFor();
await page.keyboard.press('Escape');
await page.goto(`${url}/#/history`);
await page.getByRole('button', { name: /^Watchlist/ }).click();
await page.getByText('Good business, but the price feels high. Wait for next results.').waitFor();
await page.getByRole('button', { name: /^All/ }).click();
await page.locator('.history-reason').first().waitFor();
await page.locator('.history-item').nth(1).evaluate((el) => el.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(3500);
await page.screenshot({ path: `${out}/history-reasons.png` });

// Setup → Morning notification: status, preview of the real message, fix-it steps; Today links to it
await page.goto(`${url}/#/setup`);
const notify = page.locator('#notify');
await notify.getByRole('heading', { name: 'Morning notification' }).waitFor();
// The fix-it state and the choice come before the explainer, which sits folded under "What it leads with".
{
  const order = await notify.evaluate((el) => ['.notify-state', '.notify-choice', '.notify-lead']
    .map((c) => [...el.children].findIndex((k) => k.matches(c))));
  if (order.some((i) => i < 0) || !(order[0] < order[1] && order[1] < order[2])) errors.push(`notification card order should be state → choice → explainer (got ${order})`);
  if (await notify.locator('.notify-lead').evaluate((d) => d.open)) errors.push('"What it leads with" should start folded');
  const sum = (await notify.locator('.notify-lead summary').innerText()).trim();
  if (!/What it leads with/.test(sum) || !/This morning: |Nothing new for you/.test(sum)) errors.push(`"What it leads with" summary should say this morning's lead (got ${sum})`);
}
await notify.locator('.notify-status').waitFor();
await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' }).then(async (tag) => {
  await notify.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await notify.screenshot({ path: `${out}/notify-card-folded.png` });
  await tag.evaluate((t) => t.remove());
});
await notify.locator('.notify-lead summary').click();
// The preview is your own note (morningNote): its headline and the highlighted step of "what comes first" agree.
await notify.getByRole('list', { name: /most personal first/ }).waitFor();
{
  const title = (await notify.locator('.notify-preview-title').innerText()).trim();
  const current = (await notify.locator('.notify-order li[aria-current]').innerText().catch(() => '')).trim();
  const expect = /^Claude answered your question/.test(title) ? 'question you asked'
    : /^Claude looked into/.test(title) ? 'tip you asked'
      : /^Deep dive day/.test(title) ? 'deep dive' : /^Today’s pick/.test(title) ? 'new pick' : null;
  if (!expect) errors.push(`notification preview has an unknown headline: ${title}`);
  else if (!current.includes(expect)) errors.push(`notification preview "${title}" highlights "${current}"`);
  if ((await notify.locator('.notify-order li').count()) !== 4) errors.push('notification order list should have 4 steps');
}
await notify.locator('.notify-status').waitFor();
const notifyLabel = (await notify.locator('.notify-status').innerText()).trim();
const hideFixedNotify = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
await notify.scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
await notify.screenshot({ path: `${out}/notify-card.png` });
// What it tells you about: a choice saved to the account; "Only what's mine" never previews a pick-only note.
{
  const choiceHead = notify.locator('.notify-choice summary');
  if (!/Everything/.test(await choiceHead.innerText())) errors.push('the folded notification choice should say what is chosen');
  await choiceHead.click();
  const group = notify.getByRole('radiogroup', { name: 'What should it tell you about?' });
  await group.waitFor();
  const n = await group.getByRole('radio').count();
  if (n !== 3) errors.push(`notification choice should offer 3 options (got ${n})`);
  if ((await group.getByRole('radio', { name: /^Everything/ }).getAttribute('aria-checked')) !== 'true') errors.push('notification choice should start on Everything');
  await group.getByRole('radio', { name: /^Only what’s mine/ }).click();
  await page.waitForTimeout(500);
  if ((await group.getByRole('radio', { name: /^Only what’s mine/ }).getAttribute('aria-checked')) !== 'true') errors.push('choosing "Only what’s mine" did not stick');
  const title = (await notify.locator('.notify-preview-title').innerText()).trim();
  const quiet = await notify.locator('.notify-quiet').count();
  if (/^Today’s pick/.test(title)) errors.push('"Only what’s mine" still previews a pick-only note');
  if ((await notify.locator('.notify-order li.also-only').count()) !== 1) errors.push('"Only what’s mine" should mark the pick as Also-only');
  if (!(await page.locator('.toast').filter({ hasText: 'only hear about what’s yours' }).count())) errors.push('saving the notification choice showed no confirmation');
  await page.locator('.toast').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await notify.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await notify.screenshot({ path: `${out}/notify-choice.png` });
  if (!quiet && !/^Claude|^Deep dive/.test(title)) errors.push(`unexpected preview for "Only what’s mine": ${title}`);
  // Keyboard: arrow keys move like native radios and save the choice.
  await group.getByRole('radio', { name: /^Only what’s mine/ }).focus();
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(500);
  if ((await group.getByRole('radio', { name: /^Everything/ }).getAttribute('aria-checked')) !== 'true') errors.push('ArrowUp did not move the notification choice back to Everything');
  // Once a week: the preview is your own week in a Sunday note, with what it sums up.
  await group.getByRole('radio', { name: /^Once a week/ }).click();
  await page.waitForTimeout(500);
  if ((await group.getByRole('radio', { name: /^Once a week/ }).getAttribute('aria-checked')) !== 'true') errors.push('choosing "Once a week" did not stick');
  const weekTitle = (await notify.locator('.notify-preview-title').innerText()).trim();
  if (!/^Your week: /.test(weekTitle)) errors.push(`weekly preview should be the week's summary (got ${weekTitle})`);
  if ((await notify.getByRole('list', { name: /Sunday note sums up/ }).locator('li').count()) !== 5) errors.push('weekly list should name the 5 things it sums up');
  if (!(await notify.locator('.notify-order li.on').count())) errors.push('weekly list should mark what happened this week');
  const weekBody = (await notify.locator('.notify-preview-body').innerText()).trim();
  if (weekBody.length > 150) errors.push(`weekly preview body too long (${weekBody.length})`);
  await page.locator('.toast').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await notify.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await notify.screenshot({ path: `${out}/notify-weekly.png` });
  await group.getByRole('radio', { name: /^Everything/ }).click();
  await page.waitForTimeout(500);
}
await hideFixedNotify.evaluate((el) => el.remove());
if (notifyLabel === 'Blocked') {
  if ((await notify.getByRole('list', { name: 'How to fix it' }).locator('li').count()) !== 3) errors.push('blocked notification card has no fix-it steps');
  await page.goto(`${url}/#/today`);
  const fix = page.getByRole('link', { name: 'How to turn them back on' });
  await fix.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await fix.evaluate((el) => el.closest('.card').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/notify-today.png` });
  await fix.click();
  await page.waitForURL(/#\/setup\/notify/);
  await page.waitForTimeout(1200);
  const top = await page.locator('#notify').evaluate((el) => el.getBoundingClientRect().top);
  if (top < 0 || top > 200) errors.push(`Today's fix link didn't bring the notification card into view (top ${top})`);
}

// Sold: the report says when and why you sold, and still lets you buy it back
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/sell/1`);
  await page.getByRole('radio', { name: /Something about the company changed/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'I’ve thought it through' }).click();
  await page.getByRole('radio', { name: /Sell and free the slot/ }).click();
  await page.getByLabel(/Why, in a few words/).fill('A shipping line built its own tracker');
  await page.getByRole('button', { name: 'Sell — free slot 1' }).click();
  await page.getByText('TIDE moved to your watchlist — slot 1 is free').waitFor();
  await page.goto(`${url}/#/report/d4`);
  const bar = page.locator('.decided');
  await bar.getByText('You sold it today, after 5 months').waitFor();
  await bar.getByText('Still on your watchlist').waitFor();
  await bar.getByText('Why you sold').waitFor();
  await bar.getByText(/A shipping line built its own tracker/).waitFor();
  await bar.getByRole('button', { name: /Add to my 10/ }).waitFor();
  await page.waitForTimeout(3200);
  await bar.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sell-report.png` });
}

// "Not sure yet — keep researching" → pick the question the next deep dive answers
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/today`);
  await page.reload(); // fresh demo state: NWND undecided again
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Not sure yet — keep researching' }).click();
  const sheet = page.getByRole('dialog', { name: 'What’s holding you back?' });
  await sheet.waitFor();
  const ask = sheet.getByRole('button', { name: 'Ask Claude to dig in' });
  if (!(await ask.isDisabled())) errors.push('dig sheet: Ask is enabled before choosing a question');
  // How long it lasts is said before you ask, in the first view of the sheet
  const terms = sheet.locator('.dig-pause');
  if (!/New picks pause until you decide\s+Claude digs into NWND every day until you add it to your 10, put it on your watchlist or pass\./.test(await terms.innerText().catch(() => ''))) errors.push('dig sheet: does not say new picks pause until you decide');
  // The sheet slides up: measure where it ends, not where it happens to be.
  await sheet.evaluate((el) => Promise.allSettled([el, el.parentElement].flatMap((n) => n.getAnimations({ subtree: true })).filter((x) => x.effect?.getComputedTiming().iterations !== Infinity).map((x) => x.finished)));
  const termsBox = await terms.boundingBox();
  if (!termsBox || termsBox.y + termsBox.height > 844) errors.push('dig sheet: the pause is below the first view');
  // Keyboard: Tab lands on the first question, arrows move and pick, like native radios
  await sheet.getByRole('radio').first().focus();
  await page.keyboard.press('ArrowDown');
  if ((await sheet.getByRole('radio', { checked: true }).textContent())?.includes('Still on track: Fuel cards reach 20% of sales by 2030?') !== true) errors.push('dig sheet: ArrowDown did not pick the second question');
  // Questions about NWND's own plan come first, under their own heading, before the six general angles
  await sheet.getByText('NWND’s plan').waitFor();
  await sheet.getByText('Any company').waitFor();
  const firstQ = await sheet.getByRole('radio').first().textContent();
  if (!firstQ?.startsWith('Still on track: Keep growing 25%+ for 10 years?')) errors.push(`dig sheet: first question is not the plan's first item (${firstQ?.slice(0, 60)})`);
  await page.keyboard.press('ArrowUp');
  await sheet.getByRole('radio', { name: /Not sure — let Claude choose/ }).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/dig-sheet.png` });
  await sheet.getByRole('radio', { name: /Could a bigger rival crush it\?/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/dig-sheet-picked.png` });
  await ask.click();
  await page.getByText('Tomorrow Claude digs into NWND: “Could a bigger rival crush it?”').waitFor();
  const pending = page.locator('.dig-pending');
  await pending.getByText('Could a bigger rival crush it?').waitFor();
  await page.getByText(/Your question: Could a bigger rival crush it\?/).waitFor();
  if (!/New picks are paused/.test(await page.locator('.dig-pause').innerText().catch(() => ''))) errors.push('researching: Your call does not say new picks are paused');
  await page.waitForTimeout(3200);
  await pending.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/dig-pending.png` });
  // Change it: the sheet reopens on the saved question
  await pending.getByRole('button', { name: 'Change the question for NWND' }).click();
  const again = page.getByRole('dialog', { name: 'Change your question' });
  await again.getByRole('radio', { name: /Could a bigger rival crush it\?/, checked: true }).waitFor();
  await again.getByRole('radio', { name: /Not sure — let Claude choose/ }).click();
  await again.getByRole('button', { name: 'Save my question' }).click();
  await page.getByText('Question changed — Claude chooses the angle for NWND').waitFor();
  await pending.getByText('Whatever matters most next').waitFor();
  // Narrow phone: the sheet fits without sideways scrolling
  await page.setViewportSize({ width: 320, height: 640 });
  await pending.getByRole('button', { name: 'Change the question for NWND' }).click();
  await page.getByRole('dialog', { name: 'Change your question' }).waitFor();
  const overflow = await page.locator('.sheet').evaluate((el) => el.scrollWidth - el.clientWidth);
  if (overflow > 1) errors.push(`dig sheet scrolls sideways at 320px (${overflow}px)`);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
}

// Your question, answered: "You asked" on the dive, "answered today" + Ready to decide on Your call, ask another
{
  await page.goto(`${url}/#/today`);
  await page.waitForTimeout(600);
  const pending = page.locator('.dig-pending');
  await pending.getByRole('button', { name: 'Change the question for NWND' }).click();
  const sheet = page.getByRole('dialog', { name: 'Change your question' });
  await sheet.getByRole('radio', { name: /Could a bigger rival crush it\?/ }).click();
  await sheet.getByRole('button', { name: 'Save my question' }).click();
  await pending.getByText('Could a bigger rival crush it?').waitFor();
  // Demo: pretend tomorrow's research ran
  await page.getByRole('button', { name: /Demo: skip to tomorrow’s deep dive/ }).click();
  const card = page.locator('.card', { has: page.locator('.dive-asked') }).first();
  await card.getByText('You asked').waitFor();
  await card.getByText('Could a bigger rival crush it?').waitFor();
  // A deep-dive day has no new pick: Today says so, leads with the dive, and your call is right below it
  await page.getByRole('heading', { name: 'Today’s deep dive', level: 1 }).waitFor();
  await page.getByText('New picks are paused while Claude digs into NWND. They come back once you decide.').waitFor();
  await page.getByRole('heading', { name: 'Your call on NWND' }).waitFor();
  // Money words M3: the deep dive on Today explains its money words too
  if (!(await card.locator('.word').count())) errors.push('words: the deep dive card on Today marks no money words');
  const answered = page.locator('.dig-answered');
  await answered.getByText('Your question · answered today').waitFor();
  await page.getByText('Ready to decide?').first().waitFor();
  if (await page.locator('.dig-pending').count()) errors.push('answered question: Your call still shows “Tomorrow’s deep dive”');
  await page.waitForTimeout(3200);
  await card.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -12));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/dig-answered-today.png` });
  await answered.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  if (!/New picks stay paused until you decide\./.test(await page.locator('.dig-ready').first().innerText().catch(() => ''))) errors.push('answered question: does not say new picks stay paused');
  await page.screenshot({ path: `${out}/dig-answered-call.png` });
  // Read the deep dive: the report opens on Deep dives, the answering dive is pointed out and says "You asked"
  if (await answered.getByText('Short answer').count()) errors.push('dive day: Your call repeats the answer shown right above it');
  await card.getByRole('link', { name: 'Read it all' }).click();
  await page.waitForURL(/#\/report\/demo-nwnd\/dives\/day-2/);
  await page.getByText('Claude answered your question', { exact: false }).waitFor();
  const dive = page.locator('[data-spot="day-2"]');
  await dive.getByText('You asked').waitFor();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/dig-answered-dive.png` });
  // The list on top: your question first, marked, with the dive's answer; an open one is two taps from being asked
  const ask = page.locator('.ask');
  if (!/Could a bigger rival crush it\?\s*You asked/.test(await ask.locator('.ask-row').first().innerText())) errors.push('answered question: not first and marked on the Deep dives list');
  if (await ask.locator('.ask-waiting').count()) errors.push('answered question: the list still promises a next dive');
  await page.locator('.report-start').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/deep-dives-answered.png` });
  await ask.getByRole('button', { name: /Who runs it/ }).click();
  await ask.getByRole('button', { name: 'Ask Claude to dig in' }).waitFor();
  await ask.locator('.ask-group', { hasText: 'Only in the first research' }).evaluate((el) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/deep-dives-next.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (wide > 1) errors.push(`answered question: report scrolls sideways at 320px (${wide}px)`);
  await page.setViewportSize({ width: 390, height: 844 });
  // Ask another: a fresh question, not a "change"
  await page.locator('.dig-answered').getByRole('button', { name: 'Ask another question about NWND' }).click();
  const another = page.getByRole('dialog', { name: 'Ask another question' });
  await another.getByText(/Claude answered Could a bigger rival crush it\? today/).waitFor();
  await another.getByRole('radio', { name: /Looked at on .* — ask again to go deeper/ }).first().waitFor();
  await another.getByRole('radio', { name: /What’s the worst that could happen\?/ }).click();
  await another.getByRole('button', { name: 'Ask Claude to dig in' }).click();
  await page.getByText('Tomorrow Claude digs into NWND: “What’s the worst that could happen?”').waitFor();
  await page.locator('.dig-pending').getByText('What’s the worst that could happen?').waitFor();
  if (await page.locator('.dig-answered').count()) errors.push('ask another: the old answer still shows on Your call');
  // The old dive no longer says "You asked" for the new question, but keeps its short answer
  if (await page.locator('[data-spot="day-2"] .dive-asked').count()) errors.push('ask another: old dive still marked “You asked”');
}

// "Still on track?" — a question about one of the research's own "must go right" items, asked and answered
{
  const goalQ = 'Still on track: Fuel cards reach 20% of sales by 2030?';
  await page.goto(`${url}/#/today`);
  await page.waitForTimeout(600);
  await page.locator('.dig-pending').getByRole('button', { name: 'Change the question for NWND' }).click();
  const sheet = page.getByRole('dialog', { name: 'Change your question' });
  await sheet.getByRole('radio', { name: new RegExp(goalQ.replace(/[?+]/g, '\\$&')) }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/dig-goal-sheet.png` });
  await sheet.getByRole('button', { name: 'Save my question' }).click();
  await page.getByText(`Question changed — tomorrow: “${goalQ}”`).waitFor();
  await page.locator('.dig-pending').getByText(goalQ).waitFor();
  await page.getByRole('button', { name: /Demo: skip to tomorrow’s deep dive/ }).click();
  const card = page.locator('.card', { has: page.locator('.dive-asked') }).first();
  await card.getByText(goalQ).waitFor();
  await card.getByText(/Behind, but catching up/).waitFor();
  await page.locator('.dig-answered').getByText(goalQ).waitFor();
  await page.waitForTimeout(3200);
  await card.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -12));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/dig-goal-answered.png` });
  // The next sheet marks it as checked, with an update still askable
  await page.locator('.dig-answered').getByRole('button', { name: 'Ask another question about NWND' }).click();
  const another = page.getByRole('dialog', { name: 'Ask another question' });
  await another.getByRole('radio', { name: /Fuel cards reach 20% of sales by 2030\?.*Checked on .* — ask again for an update/ }).waitFor();
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = await page.locator('.sheet').evaluate((el) => el.scrollWidth - el.clientWidth);
  if (overflow > 1) errors.push(`goal question sheet scrolls sideways at 320px (${overflow}px)`);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
}

// "Your money plan": are you ready → how much → your plan (from My 10), then it shows on My 10
{
  await page.goto(`${url}/#/portfolio`);
  await page.getByRole('link', { name: /Make your money plan/ }).click();
  await page.getByRole('heading', { name: 'Before any money goes in' }).waitFor();
  if (await page.locator('.tabbar').count()) errors.push('plan: tab bar shown in the plan');
  if (!(await page.getByRole('button', { name: /Answer all 4/ }).isDisabled())) errors.push('plan: could continue without answers');
  for (const q of ['Do you have a safety cushion?', 'Are you free of expensive debt?', 'Can this money stay put for 10 years or more?']) {
    await page.getByRole('radiogroup', { name: q }).getByRole('radio', { name: 'Yes' }).click();
  }
  // Keyboard: arrow keys move within a question like native radios
  const stomach = page.getByRole('radiogroup', { name: 'Could you watch it fall by half — and not sell?' });
  await stomach.getByRole('radio', { name: 'Yes' }).focus();
  await page.keyboard.press('ArrowRight');
  if ((await stomach.getByRole('radio', { name: 'Not yet' }).getAttribute('aria-checked')) !== 'true') errors.push('plan: arrow key did not pick the next answer');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/plan-ready.png` });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'How much for your 10?' }).waitFor();
  await page.getByText(/could see halved and still sleep/).waitFor();
  if (!(await page.getByRole('button', { name: 'Type an amount' }).isDisabled())) errors.push('plan: could continue without an amount');
  await page.getByLabel('Money set aside for your 10').fill('abc');
  await page.getByText('Type a number, like 5000 or 5k.').waitFor();
  if ((await page.getByLabel('Money set aside for your 10').getAttribute('aria-invalid')) !== 'true') errors.push('plan M4: unreadable amount not marked invalid');
  // Too small to split ten ways: say so instead of "About $1 per stock"
  await page.getByLabel('Money set aside for your 10').fill('5');
  await page.getByText(/too small to buy — try at least \$100/).waitFor();
  if (!(await page.getByRole('button', { name: 'Try a bigger amount' }).isDisabled())) errors.push('plan M4: could continue with $5 for 10 stocks');
  if ((await page.locator('.plan-presets button').allTextContents()).join(' ') !== '$1K $5K $10K $25K') errors.push('plan M4: quick amounts not in one style');
  await page.getByRole('button', { name: '$5K' }).click();
  await page.getByText(/About \$500 per stock/).waitFor();
  // The optional monthly amount is checked too (it used to turn junk into $0 silently)
  await page.getByLabel(/Added every month/).fill('two hundred');
  await page.getByText('Type a number, like 200 — or leave it empty.').waitFor();
  if (!(await page.getByRole('button', { name: 'Check the monthly amount' }).isDisabled())) errors.push('plan M4: could continue with an unreadable monthly amount');
  await page.getByLabel(/Added every month/).fill('200');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/plan-amount.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  const wideAmount = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wideAmount > 321) errors.push(`plan M4: amount step is ${wideAmount}px wide at 320px`);
  await page.setViewportSize({ width: 390, height: 844 });
  // Enter in the amount field moves on, like a form
  await page.getByLabel(/Added every month/).press('Enter');
  await page.getByRole('heading', { name: 'Your plan for the 10' }).waitFor();
  await page.getByText('Ready — start small').waitFor();
  await page.getByText(/one more stock about every 3 months/).waitFor();
  await page.getByText(/You already own 6 of 10/).waitFor();
  await page.getByText('$500 → $50,000').waitFor();
  await page.getByText('−$250').waitFor();
  await page.getByText('+$200', { exact: true }).waitFor();
  await page.getByRole('checkbox', { name: 'I keep the 10 about the same size' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/plan-summary.png`, fullPage: true });
  await page.setViewportSize({ width: 320, height: 640 });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > 321) errors.push(`plan: summary is ${wide}px wide at 320px`);
  await page.screenshot({ path: `${out}/plan-summary-320.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Save my plan' }).click();
  await page.getByRole('heading', { name: 'My 10' }).waitFor();
  await page.getByText('Your plan: $5,000 for the 10').waitFor();
  await page.locator('.hero').getByText('$500', { exact: true }).waitFor();
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${out}/plan-my10.png` });
  // Reopening shows the saved plan; changing an answer to "not yet" turns it into a to-do first
  await page.getByRole('link', { name: /Your plan: \$5,000/ }).click();
  await page.getByRole('heading', { name: 'Your plan for the 10' }).waitFor();
  await page.getByRole('button', { name: 'Done' }).waitFor();
  await page.getByRole('button', { name: 'Change answers' }).click();
  await page.getByRole('radiogroup', { name: 'Are you free of expensive debt?' }).getByRole('radio', { name: 'Not yet' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'See my plan' }).click();
  await page.getByText('A step or two first').waitFor();
  await page.getByText('Pay off expensive debt first').waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/plan-not-yet.png` });
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'My 10' }).waitFor();
  await page.getByText('Your plan: $5,000 for the 10').waitFor();
}

// Money plan M2: the plan where decisions happen — Add sheet, How to buy, Simulator, "I need the money"
{
  await page.goto(`${url}/#/today`);
  await page.getByRole('button', { name: /Add to my 10/ }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Add NWND' });
  await sheet.waitFor();
  const line = sheet.locator('.plan-add');
  await line.getByText('Your plan: about $500 in NWND').waitFor();
  await line.getByText(/A tenth of your \$5,000\. Stock \d+ of 10( · about \$[\d,]+ still set aside after this| — your 10 is full)/).waitFor();
  await line.getByText(/starting with less is fine/).waitFor();
  if ((await line.getAttribute('href')) !== '#/plan') errors.push('plan M2: Add sheet line does not open the plan');
  await sheet.getByRole('button', { name: 'Add to my 10' }).evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/plan-add.png` });
  await sheet.getByText(/How to buy NWND/).click();
  await sheet.getByText('Put in about $500 — your plan').waitFor();
  await sheet.getByText('Put in about $500 — your plan').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/plan-howtobuy.png` });
  // Swapping: the same amount moves from the old stock to the new one
  await sheet.getByRole('tab', { name: 'Replace a stock' }).click();
  await line.getByText(/Your plan: move about \$500 from \w+ to NWND/).waitFor();
  await page.keyboard.press('Escape');

  // Simulator: your plan's numbers, one tap away (it had made-up ones saved from before)
  await page.goto(`${url}/#/simulate`);
  const use = page.getByRole('button', { name: 'Use my plan' });
  await page.getByText('$5,000 + $200/mo').waitFor();
  await use.click();
  await page.getByText('From your money plan').waitFor();
  if ((await page.getByLabel('Starting amount ($)').inputValue()) !== '5000') errors.push('plan M2: simulator start not from the plan');
  await page.getByText('$5,000 to start + $200/month').waitFor();
  await page.getByLabel('Starting amount ($)').fill('8000');
  await use.waitFor(); // editing breaks the match; the button comes back
  await use.click();
  await page.locator('.sim-plan').evaluate((el) => el.closest('section').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -12));
  await page.waitForTimeout(400);
  const fixed = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
  await page.screenshot({ path: `${out}/plan-simulate.png` });
  await fixed.evaluate((el) => el.remove());

  // "I need the money": your cushion answer, next to the moment
  await page.goto(`${url}/#/sell/3`);
  await page.getByRole('radio', { name: /I need the money/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  const note = page.locator('.plan-note');
  await note.getByText(/you said you have a safety cushion/).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/plan-sell-cushion.png` });
  await page.keyboard.press('Escape');
}

// Today · For you shows one next step in full. The demo always has a tip answer waiting (it resets on reload) and
// calls to look back on, so blocks that test another full card read the tip answer and rest the look-back first.
async function makeWayOnToday(page, { restLookBack = true } = {}) {
  await page.locator('.hero').first().waitFor();
  if (restLookBack) await page.evaluate(() => localStorage.setItem('hb.lookback.snooze.demo', JSON.stringify(new Date().toISOString())));
  const tip = page.locator('section.today-tip-answer');
  // Tips load a moment after the pick: give the answer card time to appear before deciding it isn't there
  await tip.waitFor({ timeout: 2500 }).catch(() => {});
  for (let n = 0; n < 3 && (await tip.count()); n++) {
    const to = await tip.getByRole('link', { name: /Read the answer/ }).getAttribute('href');
    await page.evaluate((h) => { location.hash = h; }, to);
    await page.waitForFunction(() => location.hash.startsWith('#/tips/'));
    await page.waitForTimeout(500);
    await page.evaluate(() => { location.hash = '#/today'; });
    await page.locator('.hero').first().waitFor();
    await page.waitForTimeout(800);
  }
  // A rest saved after Today was drawn only counts the next time Today opens (above, that already happened if there was a tip)
  await page.evaluate(() => { location.hash = '#/history'; });
  await page.getByLabel('Search', { exact: true }).waitFor();
  await page.evaluate(() => { location.hash = '#/today'; });
  await page.locator('.hero').first().waitFor();
}
const unrestLookBack = (page) => page.evaluate(() => localStorage.removeItem('hb.lookback.snooze.demo'));

// Money plan M3: "Not now" on the invite is for good; a "not yet" plan gets a "ready now?" check-in after 30 days
{
  await page.goto(`${url}/#/today`);
  await page.reload(); // fresh demo state: a new pick again (the deep-dive day above has none)
  await page.locator('.hero').first().waitFor();
  await page.waitForTimeout(600);
  if (await page.getByRole('heading', { name: 'How much should go into each stock?' }).count()) errors.push('plan M3: invite shown with a plan saved / after Not now');
  // A plan made 40 days ago that said "not yet" on the cushion
  const old = new Date(Date.now() - 40 * 86_400_000).toISOString();
  const stale = { v: 1, ready: { cushion: 'no', debt: 'yes', horizon: 'yes', stomach: 'yes' }, total: 5000, monthly: 200, rules: ['explain'], savedAt: old };
  await page.evaluate((p) => localStorage.setItem('hb.plan.demo', JSON.stringify(p)), stale);
  await page.reload();
  await makeWayOnToday(page);
  const card = page.locator('section.next-lesson', { has: page.getByRole('heading', { name: 'Ready now?' }) });
  await card.waitFor();
  await card.getByText('Build a safety cushion first').waitFor();
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.waitForTimeout(400);
  const pill = await page.addStyleTag({ content: '.demo-pill { visibility: hidden !important; }' });
  await page.screenshot({ path: `${out}/today-plan-recheck.png` });
  await pill.evaluate((el) => el.remove());
  // "Not yet": same answers, asked again in 30 days
  await card.getByRole('button', { name: 'Not yet' }).click();
  await page.getByRole('status').getByText(/ask again in 30 days/).waitFor();
  await card.waitFor({ state: 'detached' });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('hb.plan.demo') || 'null'));
  if (!kept?.checkedAt || kept.ready.cushion !== 'no' || kept.total !== 5000) errors.push('plan M3: "Not yet" changed the plan or did not remember the check-in');
  // "Update my answers": the questions, pre-filled; now ready → saved, card gone
  await page.evaluate((p) => localStorage.setItem('hb.plan.demo', JSON.stringify(p)), stale);
  await page.reload();
  await makeWayOnToday(page);
  await card.getByRole('link', { name: 'Update my answers' }).click();
  await page.getByRole('heading', { name: 'Anything changed?' }).waitFor();
  if ((await page.getByRole('radiogroup', { name: 'Do you have a safety cushion?' }).getByRole('radio', { name: 'Not yet' }).getAttribute('aria-checked')) !== 'true') errors.push('plan M3: check-in did not pre-fill the answers');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/plan-recheck-questions.png` });
  await page.getByRole('radiogroup', { name: 'Do you have a safety cushion?' }).getByRole('radio', { name: 'Yes' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'See my plan' }).click();
  await page.getByText('You’re in a good place to start').waitFor();
  await page.getByText(/Kept with the demo only/).waitFor();
  await page.getByRole('button', { name: 'Save my plan' }).click();
  await page.getByRole('status').getByText('Plan updated — you’re ready to start').waitFor();
  await page.goto(`${url}/#/today`);
  await page.locator('.hero').first().waitFor();
  await page.waitForTimeout(600);
  if (await page.getByRole('heading', { name: 'Ready now?' }).count()) errors.push('plan M3: check-in still shown after updating the answers');
  // At 320px the check-in card doesn't scroll sideways
  await page.evaluate((p) => localStorage.setItem('hb.plan.demo', JSON.stringify(p)), stale);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();
  await makeWayOnToday(page);
  await card.waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > 321) errors.push(`plan M3: Today is ${wide}px wide at 320px with the check-in`);
  await page.setViewportSize({ width: 390, height: 844 });
  await unrestLookBack(page);
}

// Practice with real research: Learn card → a round of 5 → answer each → results → card remembers it
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/learn`);
  const card = page.locator('section.practice-card');
  await card.getByRole('heading', { name: 'Read real research' }).waitFor();
  await card.getByRole('link', { name: 'Start a round' }).click();
  await page.locator('.practice-prompt').waitFor();
  if (await page.locator('.tabbar').count()) errors.push('practice: tab bar shown inside practice');
  if (!(await page.getByRole('button', { name: 'Pick an answer' }).isDisabled())) errors.push('practice: could move on without answering');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/practice-question.png` });
  const kindsSeen = new Set();
  for (let n = 0; n < 5; n++) {
    const prompt = await page.locator('.practice-prompt').textContent();
    const eyebrow = (await page.locator('.lesson-eyebrow').first().textContent()) ?? '';
    const opts = page.getByRole('group', { name: 'Answers' }).getByRole('button');
    // The first answer is picked last-option (usually wrong on NWND), so the round has a miss to practise.
    await opts.nth(n === 0 ? (await opts.count()) - 1 : n % 2).click();
    await page.locator('.lesson-feedback').waitFor();
    if ((await page.locator('.lesson-option.good').count()) !== 1) errors.push(`practice: question ${n + 1} did not show exactly one right answer`);
    const kind = /100× fit/.test(eyebrow) ? 'fit' : /checklist/.test(eyebrow) ? 'check' : /Engine/.test(eyebrow) ? 'engines' : /which looks better/.test(prompt ?? '') ? 'pair' : /fail\?/.test(prompt ?? '') ? 'risk' : 'grade';
    kindsSeen.add(kind);
    if ((kind === 'grade' || kind === 'check') && !(await page.locator('.practice-bench .bench').count())) errors.push(`practice: ${kind} question did not show the "how it measures up" ruler`);
    if (n === 0) { await page.waitForTimeout(300); await page.screenshot({ path: `${out}/practice-answer.png` }); }
    if (kind === 'check' || kind === 'engines') {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${out}/practice-${kind}.png` });
    }
    await page.getByRole('button', { name: n < 4 ? 'Next question' : 'See how you did' }).click();
  }
  if (kindsSeen.size < 5) errors.push(`practice: round mixed only ${[...kindsSeen].join(', ')}`);
  await page.getByText(/round done · \d of 5 right/).waitFor();
  if ((await page.locator('.practice-row').count()) !== 5) errors.push('practice: results do not list all 5 questions');
  const links = await page.locator('.practice-row').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  for (const link of links) if (!/^#\/report\/[^/]+\/(numbers|risks|story)\/?/.test(link ?? '')) errors.push(`practice: results row does not open the research (${link})`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/practice-results.png` });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hb.practice') || 'null'));
  if (saved?.rounds !== 1 || saved?.recent?.length !== 5) errors.push('practice: round not remembered');
  const missedRows = await page.locator('.practice-row.bad').count();
  // M4: each missed row says what you answered
  if ((await page.locator('.practice-row.bad .practice-said').count()) !== missedRows) errors.push('practice M4: a missed row does not say what you answered');
  if (missedRows) {
    // "Practice what you missed": a round that opens with the missed skills
    await page.getByText(/Your next rounds lean on/).waitFor();
    await page.getByRole('button', { name: 'Practice what you missed' }).click();
    await page.locator('.practice-tag', { hasText: 'A skill you missed' }).waitFor();
    await page.waitForFunction(() => !document.querySelector('.skeleton'));
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/practice-misses.png` });
  } else {
    await page.getByRole('button', { name: 'Practice again' }).click();
  }
  await page.getByRole('button', { name: 'Pick an answer' }).waitFor();
  // At 320px nothing scrolls sideways — on a question and after answering
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
  await page.locator('.lesson-feedback').waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > 321) errors.push(`practice: ${wide}px wide at 320px`);
  await page.setViewportSize({ width: 390, height: 844 });
  // A checklist row in the results opens the Story tab with that line pointed out
  if (links.some((l) => /\/story\/check-/.test(l ?? ''))) {
    const l = links.find((x) => /\/story\/check-/.test(x ?? ''));
    await page.goto(`${url}/${l}`);
    await page.locator('[data-spot^="check-"].spotlight').waitFor({ timeout: 5000 }).catch(() => errors.push('practice: checklist line not pointed out on the report'));
    await page.goto(`${url}/#/practice`);
    await page.locator('.practice-prompt').waitFor();
  }
  await page.keyboard.press('Escape');
  await card.getByText(/Last round: \d of 5 right · 1 round so far/).waitFor();
  await card.getByRole('link', { name: 'Practice again' }).waitFor();
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -80));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/practice-card.png` });
}

// Practice polish (M4): keyboard (A/B/C + Enter), the question number for screen readers, reduced motion
{
  // A desktop with a real keyboard and mouse (the phone context has a coarse pointer), reduced motion on
  const dctx = await browser.newContext({ viewport: { width: 1024, height: 800 }, reducedMotion: 'reduce' });
  // Same device state as the phone (demo on, intro seen, course done) — copied in before the app starts
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  await dctx.addInitScript((json) => { for (const [k, v] of Object.entries(JSON.parse(json))) localStorage.setItem(k, v); }, stored);
  const dpage = await dctx.newPage();
  dpage.on('pageerror', (e) => errors.push(`practice M4 (desktop): ${e.message}`));
  await dpage.goto(`${url}/#/practice`);
  await dpage.locator('.practice-prompt').waitFor();
  await dpage.locator('.skeleton').waitFor({ state: 'detached' });
  if (!/^Question 1 of 5: /.test((await dpage.locator('.practice-prompt').textContent()) ?? '')) errors.push('practice M4: heading does not say which question it is');
  if (!(await dpage.locator('.practice-keys').isVisible())) errors.push('practice M4: no keyboard hint on a desktop');
  let benchChecked = false;
  for (let n = 0; n < 4; n++) {
    await dpage.keyboard.press('a');
    await dpage.locator('.lesson-feedback').waitFor();
    if ((await dpage.locator('.lesson-option[aria-pressed="true"]').count()) !== 1) errors.push(`practice M4: "A" did not pick an answer (question ${n + 1})`);
    if (n === 0) await dpage.screenshot({ path: `${out}/practice-keyboard.png` });
    if (await dpage.locator('[aria-live] .practice-bench').count()) errors.push('practice M4: the ruler is inside the live region');
    if (!benchChecked && (await dpage.locator('.practice-bench').count())) {
      benchChecked = true;
      const anim = await dpage.locator('.practice-bench').evaluate((el) => getComputedStyle(el).animationName);
      if (anim !== 'none') errors.push(`practice M4: the ruler animates with reduced motion (${anim})`);
    }
    await dpage.keyboard.press('b'); // the first answer counts
    if ((await dpage.locator('.lesson-option[aria-pressed="true"]').count()) !== 1) errors.push('practice M4: a second key changed the answer');
    await dpage.keyboard.press('Enter');
    await dpage.locator(`.lesson-progress[aria-valuenow="${n + 2}"]`).waitFor({ timeout: 3000 }).catch(() => errors.push(`practice M4: Enter did not move on from question ${n + 1}`));
    if (!/^Question \d of 5: /.test((await dpage.evaluate(() => document.activeElement?.textContent)) ?? '')) errors.push(`practice M4: focus not on the next question (${n + 2})`);
  }
  await dpage.keyboard.press('Escape');
  await dpage.locator('section.practice-card').waitFor();
  await dctx.close();
}
{
  await page.goto(`${url}/#/practice`);
  await page.locator('.practice-prompt').waitFor();
  if (await page.locator('.practice-keys').isVisible()) errors.push('practice M4: keyboard hint shown on a phone');
  await page.keyboard.press('Escape');
  await page.locator('section.practice-card').waitFor();
}

// Practice on today's pick (M3): Today offers a round that opens with today's report, once per pick
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/today`);
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('hb.course') || '{}');
    for (const id of ['what-is-a-100-bagger', 'two-engines', 'real-money', 'owners-and-survival', 'price-you-pay', 'holding-and-selling']) p[id] ??= { doneAt: Date.now(), firstTry: true };
    localStorage.setItem('hb.course', JSON.stringify(p));
    localStorage.setItem('hb.plan.nudgeOff.demo', 'true');
    localStorage.removeItem('hb.plan.demo');
    localStorage.removeItem('hb.practice.skip');
    const pr = JSON.parse(localStorage.getItem('hb.practice') || '{}');
    delete pr.lastLead;
    localStorage.setItem('hb.practice', JSON.stringify(pr));
  });
  await page.reload();
  await makeWayOnToday(page);
  const card = page.locator('section', { has: page.getByRole('heading', { name: /Can you read .+’s numbers\?/ }) });
  await card.waitFor();
  if (await page.locator('#next-lesson-title').count()) errors.push('practice M3: next lesson shown to a course finisher');
  if ((await card.locator('.today-practice-skills li').count()) < 2) errors.push('practice M3: Today card does not say what it asks about');
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/practice-today-card.png` });
  const ticker = ((await card.getByRole('link', { name: /^Practice on / }).textContent()) ?? '').replace('Practice on ', '').trim();
  await card.getByRole('link', { name: /^Practice on / }).click();
  await page.locator('.practice-prompt').waitFor();
  if (!/^#\/practice\/.+/.test(await page.evaluate(() => location.hash))) errors.push('practice M3: Today link does not name the pick');
  let onPick = 0;
  for (let n = 0; n < 5; n++) {
    const tagged = await page.locator('.practice-tag', { hasText: 'Today’s pick' }).count();
    if (n === 0 && !tagged) errors.push('practice M3: round does not open with today’s pick');
    if (tagged) onPick++;
    if (n === 0) { await page.waitForTimeout(300); await page.screenshot({ path: `${out}/practice-today-question.png` }); }
    await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    await page.locator('.lesson-feedback').waitFor();
    await page.getByRole('button', { name: n < 4 ? 'Next question' : 'See how you did' }).click();
  }
  // The round opens with 2–3 on the pick; with only two demo reports, later ones (pairs) can be about it too.
  if (onPick < 2) errors.push(`practice M3: only ${onPick} question on today’s pick`);
  const pickLine = page.locator('a.practice-pick');
  await pickLine.waitFor();
  if (!new RegExp(`On today’s pick, ${ticker}: \\d of ${onPick} right`).test((await pickLine.textContent()) ?? '')) errors.push(`practice M3: results line wrong (${await pickLine.textContent()})`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/practice-today-results.png` });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hb.practice') || 'null'));
  if (!saved?.lastLead) errors.push('practice M3: the practised pick is not remembered');
  // ✕ goes back to Today, where the offer is gone for this pick
  await page.getByRole('button', { name: 'Close practice' }).click();
  await page.locator('.hero').first().waitFor();
  if (!/^#\/today/.test(await page.evaluate(() => location.hash))) errors.push('practice M3: closing a today’s-pick round does not go back to Today');
  await page.waitForTimeout(500);
  if (await card.count()) errors.push('practice M3: Today still offers the pick after practising it');
  // "Not now" hides it for this pick; at 320px the card doesn't scroll sideways
  await page.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('hb.practice') || '{}');
    pr.lastLead = 'an-older-pick';
    localStorage.setItem('hb.practice', JSON.stringify(pr));
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();
  await makeWayOnToday(page);
  await card.waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > 321) errors.push(`practice M3: Today is ${wide}px wide at 320px with the practice card`);
  await card.getByRole('button', { name: 'Not now' }).click();
  await page.getByText('Hidden for today · practice is always in Learn').waitFor();
  await page.reload();
  await page.locator('.hero').first().waitFor();
  await page.waitForTimeout(500);
  if (await card.count()) errors.push('practice M3: "Not now" did not hide the card for this pick');
  await page.setViewportSize({ width: 390, height: 844 });
  await unrestLookBack(page);
}

// "Heard about a stock?" (tip check M1–M2): Today and History open it; which company → how you heard → the check → ask Claude
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/today`);
  const entry = page.getByRole('link', { name: /Heard about a stock somewhere else\?/ });
  await entry.waitFor();
  await entry.click();
  await page.getByRole('heading', { name: 'Which company?' }).waitFor();
  if (await page.locator('.tabbar').count()) errors.push('tip: tab bar shown inside the tip check');
  const go = page.locator('.lesson-foot .btn.primary');
  if (!(await go.isDisabled())) errors.push('tip: could continue without a company');
  await page.getByLabel('Company name or ticker').fill('1234');
  if ((await page.getByLabel('Company name or ticker').getAttribute('aria-invalid')) !== 'true') errors.push('tip: numbers-only name not flagged');
  await page.getByLabel('Company name or ticker').fill('$nwnd');
  const known = page.locator('.tip-known a.sell-link');
  await known.first().waitFor();
  if (!/^#\/report\//.test((await known.first().getAttribute('href')) ?? '')) errors.push('tip: an already-researched company does not link to its research');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tip-which-known.png` });
  await page.getByLabel('Company name or ticker').fill('Acme Rockets');
  if (await known.count()) errors.push('tip: an unknown company matched research');
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'How did you hear about it?' }).waitFor();
  if (!(await go.isDisabled())) errors.push('tip: could check without saying where you heard it');
  await page.getByRole('radio', { name: 'An ad, newsletter or paid tip service' }).click();
  await page.getByRole('checkbox', { name: /Its price shot up/ }).click();
  await page.getByRole('checkbox', { name: /It felt urgent/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tip-heard.png`, fullPage: true });
  await page.getByRole('button', { name: 'Check this tip' }).click();
  await page.getByRole('heading', { name: '2 warning signs — slow down' }).waitFor();
  const icons = await page.locator('.tip-note-icon').evaluateAll((els) => els.map((e) => e.className.replace('tip-note-icon ', '')));
  if (icons.join() !== 'tone-bad,tone-bad,tone-ok') errors.push(`tip: notes not most serious first (${icons.join()})`);
  for (const a of await page.locator('.tip a').evaluateAll((as) => as.map((x) => x.getAttribute('href')))) {
    if (!/^#\/(lesson|learn)\/.+/.test(a ?? '')) errors.push(`tip: a learn link goes nowhere useful (${a})`);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tip-check.png`, fullPage: true });
  // M2: ask Claude to research it → saved, waiting; one primary action on the screen
  const askBtn = page.getByRole('button', { name: 'Ask Claude to research it' });
  await askBtn.waitFor();
  if ((await page.locator('.btn.primary').count()) !== 1) errors.push('tip: more than one primary action on the check');
  await askBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/tip-ask.png` });
  await askBtn.click();
  await page.getByRole('heading', { name: 'Claude will look into Acme Rockets' }).waitFor();
  if (!(await page.evaluate(() => document.activeElement?.id === 'tip-ask-head'))) errors.push('tip: focus lost after asking');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tip-asked.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  if (wide > 321) errors.push(`tip: ${wide}px wide at 320px`);
  await page.getByRole('button', { name: 'Check another tip' }).click();
  await page.getByRole('heading', { name: 'Which company?' }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  // Asking about the same company again shows it's already on its way (any spelling of the key)
  await page.getByLabel('Company name or ticker').fill('acme  rockets');
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: 'I came across it myself' }).click();
  await page.getByRole('button', { name: 'Check this tip' }).click();
  await page.getByText('You asked today').waitFor({ timeout: 5000 }).catch(() => errors.push('tip: a second check does not show the earlier request'));
  if (await page.getByRole('button', { name: /^Ask Claude to research/ }).count()) errors.push('tip: offers to ask again while waiting');
  // A ticker Claude already researched opens the research instead of asking
  await page.getByRole('button', { name: 'Check another tip' }).click();
  await page.getByLabel('Company name or ticker').fill('NWND');
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: 'A friend, family or someone at work' }).click();
  await page.getByRole('button', { name: 'Check this tip' }).click();
  await page.getByRole('heading', { name: 'Claude already researched NWND' }).waitFor({ timeout: 5000 }).catch(() => errors.push('tip: an already-researched ticker offers to ask instead of opening the research'));
  await page.getByRole('button', { name: 'Check another tip' }).click();
  await page.getByRole('heading', { name: 'Which company?' }).waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.hero').first().waitFor();
  // History: a search with no match offers to check the tip, with the name filled in
  await page.goto(`${url}/#/history`);
  await page.getByRole('link', { name: /^Heard about a stock\?/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('tip: History has no entry'));
  await page.getByLabel('Search').fill('Acme');
  await page.getByRole('link', { name: /Claude is looking into Acme Rockets — see your tips/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: History search does not point at a waiting tip'));
  await page.getByLabel('Search').fill('Globex');
  const offer = page.getByRole('link', { name: /Heard about “Globex” somewhere\?/ });
  await offer.waitFor();
  if (await page.getByRole('link', { name: /^Heard about a stock\?/ }).count()) errors.push('tip: History shows two tip entries for a search with no match');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/tip-history-offer.png` });
  await offer.click();
  await page.getByRole('heading', { name: 'Which company?' }).waitFor();
  if ((await page.getByLabel('Company name or ticker').inputValue()) !== 'Globex') errors.push('tip: History search not carried into the tip check');
}

// "Your tips" (tip check M3): Today's answered card → the answer (marked read) → the list with waiting/answered → History search
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/?tips=1#/today`);
  // The strip lists the answer first; once it's marked as seen, the answer leads For you instead (never both)
  const strip = page.locator('section.since');
  if (await strip.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    if (await page.locator('.today-tip-answer').count()) errors.push('tips: answer card shown while the strip lists it');
    await strip.getByRole('button', { name: 'Mark as seen' }).click();
  }
  const card = page.locator('.today-tip-answer');
  await card.waitFor({ timeout: 8000 }).catch(() => errors.push('tips: Today has no card for an unread answer'));
  if (!(await card.getByRole('heading', { name: 'Claude answered your tip on Zephyr Hydrogen' }).count())) errors.push('tips: Today card does not name the company');
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await card.screenshot({ path: `${out}/tips-today.png` });
  await page.goto(`${url}/?tips=1#/tips`);
  await page.getByRole('heading', { name: 'Your tips', level: 1 }).waitFor();
  if (await page.locator('.tabbar').count()) errors.push('tips: tab bar shown on Your tips');
  const groups = await page.locator('.tips-group h2').allInnerTexts();
  if (groups.map((g) => g.toLowerCase()).join('|') !== 'new answer|claude is looking into|answered') errors.push(`tips: groups out of order (${groups.join(' | ')})`);
  if ((await page.locator('.tips-row.is-new').count()) !== 1) errors.push('tips: the unread answer is not marked new');
  if (!(await page.getByText(/Asked today · On the list for the next daily research/).count())) errors.push('tips: waiting row does not say when it was asked');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tips-list.png`, fullPage: true });
  await page.getByRole('link', { name: /ZPHR · Zephyr Hydrogen/ }).click();
  await page.getByRole('heading', { name: 'ZPHR · Zephyr Hydrogen', level: 1 }).waitFor();
  if (!(await page.evaluate(() => document.activeElement?.tagName === 'H1'))) errors.push('tips: focus not on the answer heading');
  if ((await page.locator('.tips-reasons li').count()) !== 3) errors.push('tips: reasons missing');
  for (const t of await page.locator('.tips-sources a').evaluateAll((as) => as.map((a) => `${a.getAttribute('target')} ${a.getAttribute('rel')}`))) {
    if (t !== '_blank noopener noreferrer') errors.push(`tips: source link not opened safely (${t})`);
  }
  if (!(await page.getByText(/The tip check flagged 2 warning signs/).count())) errors.push('tips: answer does not recall the tip check warnings');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tips-answer.png`, fullPage: true });
  await page.setViewportSize({ width: 320, height: 640 });
  if ((await page.evaluate(() => document.documentElement.scrollWidth)) > 321) errors.push('tips: answer wider than 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'Your tips', level: 1 }).waitFor();
  await page.waitForTimeout(300);
  if (await page.locator('.tips-row.is-new').count()) errors.push('tips: answer still new after reading it');
  await page.setViewportSize({ width: 320, height: 640 });
  if ((await page.evaluate(() => document.documentElement.scrollWidth)) > 321) errors.push('tips: list wider than 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  // Demo: skip ahead — the waiting tip gets an (honest, demo) answer, and Today shows it
  await page.getByRole('button', { name: /Demo: skip to tomorrow’s research/ }).click();
  await page.getByRole('link', { name: /Lumen Bio.*Couldn’t find it/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: demo skip did not answer the waiting tip'));
  if (await page.getByText('Claude is looking into').count()) errors.push('tips: answered tip still listed as waiting');
  await page.evaluate(() => { location.hash = '#/today'; });
  // The new answer arrived after this visit's starting point, so it's listed once — in "Since your last visit"
  await page.locator('section.since a.since-row', { hasText: /Lumen Bio: couldn’t find it/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: Today does not show the next unread answer'));
  if (await page.getByRole('heading', { name: 'Claude answered your tip on Lumen Bio' }).count()) errors.push('tips: Lumen Bio answer shown twice on Today');
  // Tip check M4: a name Claude couldn't find suggests the ticker before you ask again with the same words
  await page.evaluate(() => { location.hash = '#/tip/Lumen%20Bio'; });
  await page.getByText(/Claude couldn’t find “Lumen Bio” last time\. Try its ticker/).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: no ticker hint for a name Claude could not find'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/tip-not-found-hint.png` });
  // An answer older than a month offers an update; asking turns it back into "Claude is looking into…"
  await page.evaluate(() => { location.hash = '#/tips/kestrel-mining'; });
  const update = page.getByRole('button', { name: 'Ask Claude for an update' });
  await update.waitFor({ timeout: 5000 }).catch(() => errors.push('tips: an old answer does not offer an update'));
  if (!(await page.getByRole('heading', { name: /This answer is 4\d days old/ }).count())) errors.push('tips: an old answer does not say how old it is');
  await update.scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: `${out}/tips-update.png`, fullPage: true });
  await update.click().catch(() => {});
  await page.getByRole('heading', { name: 'Claude is looking into Kestrel Mining', level: 1 }).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: asking for an update does not put the tip back in the queue'));
  if (!(await page.locator('.tips-previous').getByText(/Kestrel sells one metal/).count())) errors.push('tips: asking for an update lost the answer you had');
  await page.waitForTimeout(100);
  if (!(await page.evaluate(() => document.activeElement?.tagName === 'H1'))) errors.push('tips: focus lost after asking for an update');
  await page.evaluate(() => { location.hash = '#/tips/tidewater'; });
  await page.getByText(/^Research from .+ · 3 days ago\. Companies change/).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: a recent answer does not say when it was researched'));
  if (await page.getByRole('button', { name: 'Ask Claude for an update' }).count()) errors.push('tips: a recent answer offers an update');
  // History: searching a company you asked about points at the answer
  await page.evaluate(() => { location.hash = '#/history'; });
  await page.getByLabel('Search', { exact: true }).waitFor({ timeout: 5000 });
  await page.getByLabel('Search', { exact: true }).fill('$zphr');
  await page.getByRole('link', { name: /You asked Claude about Zephyr Hydrogen — see the answer/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: History search does not find a tip you asked about'));
  await page.getByLabel('Search').fill('');
  await page.getByRole('link', { name: /^Your tips/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('tips: History has no Your tips row'));
}

// Tips that are late: said in the list, on the tip's page, in the tip check and in History — never as on their way
{
  const lp = await page.context().newPage();
  await lp.setViewportSize({ width: 390, height: 844 });
  await lp.goto(`${url}/#/tips`);
  await lp.evaluate(() => sessionStorage.setItem('hb.demo.tips', 'late'));
  await lp.reload();
  await lp.getByRole('heading', { name: 'Late answers' }).waitFor();
  if ((await lp.locator('.tips-row.is-late').count()) !== 2) errors.push('late tips: the list does not show both late tips');
  if ((await lp.locator('.tips-row.is-waiting').count()) !== 1) errors.push('late tips: the tip asked today is not listed as on time');
  await lp.waitForTimeout(400);
  await lp.screenshot({ path: `${out}/tips-late-list.png`, fullPage: true });
  await lp.getByRole('link', { name: /Brightwater Foods/ }).click();
  await lp.getByRole('heading', { name: 'The answer on Brightwater Foods is late', level: 1 }).waitFor();
  if (await lp.getByText(/looking into|by morning|next daily research/).count()) errors.push('late tips: a late tip is still described as on its way');
  const finds = await lp.locator('.tips-self a[target="_blank"]').evaluateAll((as) => as.map((a) => `${new URL(a.href).searchParams.get('q')}|${a.rel}`));
  if (finds.length !== 4 || !finds.every((f) => /^Brightwater Foods stock .+\|noopener noreferrer$/.test(f))) errors.push(`late tips: searches wrong (${finds.join(' / ')})`);
  for (const h of await lp.locator('.tips-self a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) if (h < 43.99) errors.push(`late tips: a link is ${h}px tall`);
  await lp.waitForTimeout(400);
  await lp.screenshot({ path: `${out}/tips-late.png`, fullPage: true });
  await lp.setViewportSize({ width: 320, height: 640 });
  if ((await lp.evaluate(() => document.documentElement.scrollWidth)) > 321) errors.push('late tips: page wider than 320px');
  await lp.setViewportSize({ width: 390, height: 844 });
  await lp.evaluate(() => { location.hash = '#/tips/kestrel-mining'; });
  await lp.getByRole('heading', { name: 'What Claude said last time' }).waitFor({ timeout: 5000 }).catch(() => errors.push('late tips: a late update hides the answer you had'));
  await lp.waitForTimeout(400);
  await lp.screenshot({ path: `${out}/tips-late-update.png`, fullPage: true });
  // The tip check, asked about the same company again
  await lp.evaluate(() => { location.hash = '#/tip/Brightwater%20Foods'; });
  await lp.getByRole('button', { name: 'Continue' }).click();
  await lp.getByRole('radio', { name: 'I came across it myself' }).click();
  await lp.getByRole('button', { name: 'Check this tip' }).click();
  const card = lp.locator('.tip-ask');
  await card.getByRole('heading', { name: 'The answer on Brightwater Foods is late' }).waitFor({ timeout: 5000 }).catch(() => errors.push('late tips: the tip check does not say the answer is late'));
  await card.scrollIntoViewIfNeeded();
  await lp.waitForTimeout(400);
  await lp.screenshot({ path: `${out}/tip-late-check.png` });
  await lp.evaluate(() => { location.hash = '#/history'; });
  await lp.getByRole('link', { name: /^Your tips.*2 late/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('late tips: History does not count them'));
  await lp.getByLabel('Search', { exact: true }).fill('Brightwater');
  await lp.getByRole('link', { name: /The answer on Brightwater Foods is late/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('late tips: History search says it is on its way'));
  await lp.close();
}

// "Look back on your calls" (feature 7 M1): History entry → intro → three calls, one at a time → summary → next round
{
  await page.setViewportSize({ width: 390, height: 844 });
  // M2 — Today offers the look-back while calls are ready; "Not now" rests it
  await page.goto(`${url}/#/today`);
  await makeWayOnToday(page, { restLookBack: false });
  const lbCard = page.locator('section[aria-labelledby="lookback-card-title"]');
  await lbCard.waitFor({ timeout: 8000 }).catch(() => errors.push('lookback: Today has no look-back card'));
  if (!(await lbCard.getByText(/Your calls on TIDE, KORA and MRLN are a month old/).count())) errors.push(`lookback: Today card copy (${await lbCard.innerText().catch(() => '')})`);
  if ((await lbCard.getByRole('link', { name: 'Look back now' }).getAttribute('href').catch(() => '')) !== '#/lookback') errors.push('lookback: Today card does not open the look-back');
  await lbCard.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(500);
  {
    const hide = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
    await lbCard.screenshot({ path: `${out}/lookback-today.png` }).catch(() => {});
    await hide.evaluate((el) => el.remove());
  }
  await lbCard.getByRole('button', { name: 'Not now' }).click().catch(() => errors.push('lookback: Today card has no Not now'));
  await lbCard.waitFor({ state: 'detached', timeout: 3000 }).catch(() => errors.push('lookback: Not now does not hide the card'));
  // For you: with the look-back resting, the next thing that's ready moves up into the full card
  if ((await page.locator('section.next-lesson, section.lookback-card, section.today-tip-answer').count()) > 1) errors.push('for you: more than one full card after Not now');
  await page.evaluate(() => { localStorage.removeItem('hb.lookback.snooze.demo'); localStorage.removeItem('hb.lookback.snooze'); });
  // My 10's check-up points at the stocks you own that are due
  await page.goto(`${url}/#/portfolio`);
  const lbHealth = page.locator('section[aria-labelledby="health-head"]');
  await lbHealth.getByRole('link', { name: 'Start with TIDE' }).waitFor({ timeout: 8000 }).catch(() => errors.push('lookback: My 10 has no check-up for the stocks due a look-back'));
  await page.goto(`${url}/#/history`);
  const row = page.getByRole('link', { name: /calls? to look back on/ });
  await row.waitFor({ timeout: 8000 }).catch(() => errors.push('lookback: History has no look-back row'));
  if (!(await row.getByText('7 calls to look back on').count())) errors.push(`lookback: History row count wrong (${await row.innerText().catch(() => '')})`);
  await row.scrollIntoViewIfNeeded().catch(() => {});
  await row.screenshot({ path: `${out}/lookback-history.png` }).catch(() => {});
  await page.goto(`${url}/#/lookback`);
  await page.getByRole('heading', { name: 'Would you make the same calls today?', level: 1 }).waitFor({ timeout: 8000 })
    .catch(() => errors.push('lookback: intro missing'));
  if (await page.locator('.tabbar').count()) errors.push('lookback: tab bar shown');
  const intro = await page.locator('.lookback-list li b').allInnerTexts();
  if (intro.map((t) => t.split(' ')[0]).join() !== 'TIDE,KORA,MRLN') errors.push(`lookback: round is ${intro.join(' | ')}`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/lookback-intro.png`, fullPage: true });
  await page.getByRole('button', { name: 'Start the look-back' }).click();

  // 1 — TIDE (bought, with a reason and new research since)
  await page.getByRole('heading', { name: 'You added TIDE to your 10', level: 1 }).waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: TIDE step missing'));
  if (!(await page.evaluate(() => document.activeElement?.tagName === 'H1'))) errors.push('lookback: focus not on the call heading');
  if (!(await page.getByText(/Every new port makes its data better/).count())) errors.push('lookback: reason then not shown');
  await page.getByRole('link', { name: /^New research: / }).first().waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: new research since the call not listed'));
  if (!(await page.getByText(/thought about selling on .* and kept it/).count())) errors.push('lookback: kept moment not listed');
  const save = page.locator('.lesson-foot .btn.primary');
  if (!(await save.isDisabled())) errors.push('lookback: can save without an answer');
  await page.getByRole('radio', { name: 'No — I see it differently now' }).click();
  const sellLink = page.getByRole('link', { name: /Thinking of selling\? Take the calm check/ });
  if ((await sellLink.getAttribute('href').catch(() => '')) !== '#/sell/1') errors.push('lookback: "different" on a holding does not offer the sell check');
  await page.getByLabel(/A line for future you/).fill('I liked the moat story more than the numbers');
  await page.waitForTimeout(300);
  // M4 — Esc in the note field only leaves the field; the half-written line stays
  await page.getByLabel(/A line for future you/).press('Escape');
  await page.waitForTimeout(150);
  if (!(await page.getByRole('heading', { name: 'You added TIDE to your 10', level: 1 }).count())) errors.push('lookback: Esc in the note field left the look-back');
  if ((await page.getByLabel(/A line for future you/).inputValue().catch(() => '')) !== 'I liked the moat story more than the numbers') errors.push('lookback: Esc in the note field lost the note');
  if (!(await page.getByText('Your answer is saved first.').count())) errors.push('lookback: next step does not say the answer is saved first');
  await page.screenshot({ path: `${out}/lookback-call.png`, fullPage: true });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/lookback-call-end.png` });
  await page.setViewportSize({ width: 320, height: 700 });
  if ((await page.evaluate(() => document.documentElement.scrollWidth)) > 321) errors.push('lookback: call wider than 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  await save.click();

  // 2 — KORA (watchlist; the demo has no newer research)
  await page.getByRole('heading', { name: 'You put KORA on your watchlist', level: 1 }).waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: KORA step missing'));
  await page.getByText('No new research from Claude.').waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: quiet stretch not explained'));
  // …so there's something to judge it by: one row per thing you were waiting for, the first one open
  const judge = page.locator('.judge-card');
  if ((await judge.locator('h3').allInnerTexts()).join(' | ') !== 'Is the price better now? | Are new results out?') errors.push(`lookback: KORA is judged by ${(await judge.locator('h3').allInnerTexts()).join(' | ')}`);
  if (!(await judge.first().getByText(/212p \(£2\.12\)/).isVisible())) errors.push('lookback: the price card does not say what one share cost');
  if (await judge.nth(1).getByText('Good signs').isVisible()) errors.push('lookback: the second row starts open');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/lookback-judge-watch.png`, fullPage: true });
  await judge.nth(1).locator('summary').click();
  if (!(await judge.nth(1).getByText('Good signs').isVisible())) errors.push('lookback: the second row does not open');
  await page.getByRole('radio', { name: 'Yes — I’d still wait' }).click();
  await page.getByText('Still worth the wait').waitFor({ timeout: 3000 }).catch(() => errors.push('lookback: same-call follow-up missing'));
  await page.keyboard.press('Tab');
  await page.getByLabel(/A line for future you/).fill('Wait for a fair price, even for a business I like');
  await save.click();

  // 3 — MRLN (bought without a reason)
  await page.getByRole('heading', { name: 'You added MRLN to your 10', level: 1 }).waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: MRLN step missing'));
  if (!(await page.getByText(/You didn’t write one down/).count())) errors.push('lookback: missing reason not explained');
  await page.getByRole('radio', { name: 'Not sure' }).click();
  if ((await page.getByRole('link', { name: /Check MRLN’s story/ }).getAttribute('href').catch(() => '')) !== '#/portfolio/2/check') errors.push('lookback: "not sure" does not offer the story check');
  if ((await save.innerText()) !== 'Save and finish') errors.push('lookback: last step button label');
  await save.click();

  // Summary, then the next round skips what you just answered
  await page.getByRole('heading', { name: 'You looked back at 3 calls', level: 1 }).waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: summary missing'));
  if (!(await page.getByText(/1 still holds, 1 you see differently now and 1 you’re not sure about/).count())) errors.push('lookback: summary text');
  if (!(await page.getByText('“I liked the moat story more than the numbers”', { exact: false }).count())) errors.push('lookback: lesson not in summary');
  // Your file: each answer links to the stock's file, where it now sits next to the research
  const doneLinks = await page.locator('a.lookback-file').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  if (doneLinks.join() !== '#/report/d4/story/file,#/report/d3/story/file,#/report/p1/story/file') errors.push(`lookback: summary rows don't open your file (${doneLinks.join()})`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/lookback-done.png`, fullPage: true });
  await page.getByRole('button', { name: 'Next 3' }).click().catch(() => errors.push('lookback: no next round'));
  await page.getByRole('heading', { name: 'Would you make the same calls today?' }).waitFor({ timeout: 5000 }).catch(() => {});
  const next = (await page.locator('.lookback-list li b').allInnerTexts()).map((t) => t.split(' ')[0]);
  if (next.some((t) => ['TIDE', 'KORA', 'MRLN'].includes(t)) || next.length !== 3) errors.push(`lookback: next round repeats or is short (${next.join()})`);
  await page.goto(`${url}/#/history`);
  await page.getByRole('link', { name: /^4 calls to look back on/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: History count not updated after answering'));

  // M2 — what you answered shows where the call lives: History rows, the report, and Today rests
  const koraRow = page.locator('a.history-item', { hasText: 'Kora Biofoods' });
  if ((await koraRow.locator('.history-looked').innerText().catch(() => '')) !== 'Looked back today · still holds') errors.push('lookback: History row has no "looked back" line');
  await koraRow.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  {
    const hide = await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
    await koraRow.screenshot({ path: `${out}/lookback-history-rows.png` }).catch(() => {});
    await hide.evaluate((el) => el.remove());
  }
  await page.goto(`${url}/#/report/d4`);
  const note = page.locator('.looked-back');
  await note.waitFor({ timeout: 8000 }).catch(() => errors.push('lookback: report has no "looked back" note'));
  if (!/you see it differently now/.test(await note.innerText().catch(() => '')) || !(await note.getByText('I liked the moat story more than the numbers').count())) errors.push(`lookback: report note (${await note.innerText().catch(() => '')})`);
  await note.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await page.locator('.decided', { has: note }).screenshot({ path: `${out}/lookback-report.png` }).catch(() => {});
  await page.goto(`${url}/#/today`);
  await page.getByRole('heading', { name: 'Today’s pick' }).waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  if (await page.locator('section[aria-labelledby="lookback-card-title"]').count()) errors.push('lookback: Today card still shown right after a look-back');

  // M4 — following the one next step saves your answer first (the call is no longer due)
  await page.goto(`${url}/#/lookback`);
  await page.getByRole('button', { name: 'Start the look-back' }).click().catch(() => errors.push('lookback: second round has no start'));
  await page.getByRole('radio', { name: 'Not sure' }).click().catch(() => errors.push('lookback: second round has no answers'));
  await page.locator('.lookback-next').click().catch(() => errors.push('lookback: second round has no next step'));
  await page.waitForFunction(() => !location.hash.startsWith('#/lookback'), null, { timeout: 5000 }).catch(() => errors.push('lookback: next step did not leave the look-back'));
  await page.goto(`${url}/#/history`);
  await page.getByRole('link', { name: /^3 calls to look back on/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: following the next step did not save the answer'));

  // M3 — your notes, used: "Your rules from experience" on Learn, and the notes come back at the next decision
  await page.goto(`${url}/#/learn`);
  const rules = page.locator('#your-rules');
  await rules.waitFor({ timeout: 8000 }).catch(() => errors.push('lookback: Learn has no "Your rules from experience"'));
  const ruleNotes = (await rules.locator('.rules-notes q').allInnerTexts().catch(() => [])).join(' | ');
  if (ruleNotes !== 'Wait for a fair price, even for a business I like | I liked the moat story more than the numbers') errors.push(`lookback: Learn notes (${ruleNotes})`);
  if (!(await rules.getByText('KORA · a wait that still holds · today').count())) errors.push('lookback: Learn note has no source line');
  if (!(await rules.getByText('Most of your passes come down to debt').count())) errors.push('lookback: Learn has no pattern from your reasons');
  if ((await rules.getByRole('link', { name: /^Look back on 3 calls/ }).getAttribute('href').catch(() => '')) !== '#/lookback') errors.push('lookback: Learn card does not offer the next look-back');
  await rules.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await rules.screenshot({ path: `${out}/lookback-rules.png` }).catch(() => {});
  await page.setViewportSize({ width: 320, height: 700 });
  if ((await page.evaluate(() => document.documentElement.scrollWidth)) > 321) errors.push('lookback: Learn wider than 320px');
  await page.setViewportSize({ width: 390, height: 844 });

  // Pass sheet: notes from waits/passes and changed minds
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.getByRole('button', { name: /^Pass( instead)?$/ }).first().click().catch(() => errors.push('lookback: no Pass button on NWND'));
  const passSheet = page.getByRole('dialog', { name: 'Pass on NWND' });
  const passNotes = passSheet.locator('.future-notes');
  await passNotes.waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: Pass sheet has no notes for future you'));
  if ((await passNotes.locator('q').allInnerTexts().catch(() => [])).join(' | ') !== 'Wait for a fair price, even for a business I like | I liked the moat story more than the numbers') errors.push('lookback: Pass sheet notes order');
  await page.waitForTimeout(400);
  await passSheet.screenshot({ path: `${out}/lookback-pass-notes.png` }).catch(() => {});
  await page.keyboard.press('Escape');

  // Sell check on TIDE: your note on this very stock comes first
  await page.goto(`${url}/#/sell/1`);
  await page.getByRole('radio', { name: /The price dropped a lot/ }).click().catch(() => errors.push('lookback: sell check did not open'));
  await page.getByRole('button', { name: 'Continue' }).click().catch(() => {});
  const sellNotes = page.locator('.future-notes');
  await sellNotes.waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: sell check has no notes for future you'));
  if (!(await sellNotes.getByRole('heading', { name: 'Your note on TIDE' }).count())) errors.push(`lookback: sell check notes title (${await sellNotes.innerText().catch(() => '')})`);
  if ((await sellNotes.locator('q').first().innerText().catch(() => '')) !== 'I liked the moat story more than the numbers') errors.push('lookback: sell check does not lead with the note on TIDE');
  await sellNotes.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/lookback-sell-notes.png` });
  await page.getByRole('button', { name: /^Close/ }).first().click().catch(() => {});
  await page.evaluate(() => sessionStorage.removeItem('hb:sell:1'));

  // "Check MRLN's story" deep link opens that holding's sheet on My 10
  await page.evaluate(() => { location.hash = '#/portfolio/2/check'; });
  await page.getByRole('dialog').waitFor({ timeout: 5000 }).catch(() => errors.push('lookback: #/portfolio/2/check does not open the holding'));
}

// Today: "Since your last visit" — what's new for you since you last opened Today (where the 9:00 note lands)
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.setItem('hb.visit.demo', JSON.stringify({ last: new Date(Date.now() - 3 * 864e5).toISOString() })));
  await page.goto(`${url}/#/today`);
  await page.reload();
  const since = page.locator('section.since');
  await since.waitFor({ timeout: 5000 }).catch(() => errors.push('since: no "Since your last visit" strip after a 3-day gap'));
  const titles = await since.locator('.since-row b').allInnerTexts().catch(() => []);
  if (!titles.length) errors.push('since: strip has no rows');
  if (!/^\d+ updates? since (\w+day|yesterday)$/.test(await since.locator('.since-when').innerText().catch(() => ''))) errors.push('since: "4 updates since Wednesday" line missing');
  const pick = await page.locator('.card.hero .title-l').first().innerText().catch(() => '');
  if (pick && titles.some((t) => t.includes(`pick: ${pick}`))) errors.push("since: today's pick repeated in the strip");
  if (titles.some((t) => /\b(buy|sell|should)\b/i.test(t))) errors.push(`since: advice-like row (${titles.join(' | ')})`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/since-visit.png` });
  // The point of Today is the pick: its name, score and what it does show without scrolling, above the tab bar
  const does = page.locator('.card.hero').getByText('What they do').locator('..');
  const end = (l) => l.evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  const bar = await page.locator('.tabbar').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const [stripEnd, scoreEnd, doesEnd] = [await end(since), await end(page.locator('.pick-fit')), await end(does)];
  console.log(`  today: strip ends at ${stripEnd}px, score at ${scoreEnd}px, what they do at ${doesEnd}px, tab bar at ${bar}px of 844`);
  const sumEnd = await end(page.locator('.card.hero .sum-line'));
  console.log(`  today: what the estimate adds up to ends at ${sumEnd}px`);
  if (sumEnd > bar) errors.push(`since: the estimate line ends at ${sumEnd}px, under the tab bar (${bar}px)`);
  if (doesEnd > bar) errors.push(`since: "What they do" ends at ${doesEnd}px, under the tab bar (${bar}px)`);
  if (scoreEnd > bar - 180) errors.push(`since: the pick's score ends at ${scoreEnd}px, out of sight on a 664px tall screen`);
  const more = since.getByRole('button', { name: /^Also: / });
  if (titles.length !== 2 || !(await more.count())) errors.push(`since: want 2 rows and one line naming the rest (rows: ${titles.join(' | ')})`);
  else {
    if (!/^Also: a look-back, an earlier pick$/.test((await more.innerText()).trim())) errors.push(`since: folded line reads "${await more.innerText()}"`);
    for (const b of [more, since.getByRole('button', { name: 'Mark as seen' })]) {
      const box = await b.boundingBox();
      if (!box || box.height < 44) errors.push(`since: button only ${box?.height}px tall`);
    }
    await more.click();
    await page.waitForTimeout(250);
    if ((await since.locator('.since-row').count()) !== 4) errors.push('since: opening the line did not reveal the rest');
    if (!(await since.locator('.since-row').nth(2).evaluate((el) => el === document.activeElement))) errors.push('since: focus not on the first revealed row');
    await page.screenshot({ path: `${out}/since-visit-open.png` });
    // Read one of the folded ones and come back: still open; then fold it again
    await since.locator('.since-row').nth(3).click();
    await page.waitForTimeout(600);
    await page.goBack();
    await since.waitFor({ timeout: 5000 }).catch(() => {});
    if ((await since.locator('.since-row').count()) !== 4) errors.push('since: folded itself after reading one of the rows');
    await since.getByRole('button', { name: 'Show less' }).click().catch(() => errors.push('since: no Show less'));
    if ((await since.locator('.since-row').count()) !== 2) errors.push('since: Show less did not fold the rows');
  }
  // Following a row and coming back (same visit) keeps the strip
  const first = since.locator('.since-row').first();
  const to = await first.getAttribute('href');
  await first.click();
  await page.waitForTimeout(600);
  if ((await page.evaluate(() => location.hash)) !== to) errors.push(`since: first row did not open ${to}`);
  await page.goto(`${url}/#/today`);
  await since.waitFor({ timeout: 5000 }).catch(() => errors.push('since: strip gone after a quick return'));
  // 320px: rows wrap, nothing overflows
  await page.setViewportSize({ width: 320, height: 720 });
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (overflow) errors.push('since: horizontal overflow at 320px');
  await since.screenshot({ path: `${out}/since-visit-320.png` }).catch(() => {});
  await page.setViewportSize({ width: 390, height: 844 });
  // A slow connection: the strip arrives after the pick, so it goes below it — the pick never moves under your thumb
  await page.evaluate(() => sessionStorage.setItem('hb.demo.slow', 'reports'));
  await page.reload();
  const card = page.locator('a.card.hero');
  await card.waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  if (await since.count()) errors.push('since (slow): the list was not late, so this checks nothing');
  const topOf = (l) => l.evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
  const before = await topOf(card);
  await since.waitFor({ timeout: 5000 }).catch(() => errors.push('since (slow): the strip never arrived'));
  await page.waitForTimeout(400);
  if ((await topOf(card)) !== before) errors.push(`since (slow): the pick moved from ${before}px to ${await topOf(card)}px`);
  if ((await topOf(since)) < before) errors.push('since (slow): the strip pushed in above the pick');
  await page.evaluate(() => sessionStorage.removeItem('hb.demo.slow'));
  await page.reload();
  await since.waitFor({ timeout: 5000 }).catch(() => {});
  // Mark as seen: a calm confirmation, and the strip stays gone
  await since.getByRole('button', { name: 'Mark as seen' }).click().catch(() => errors.push('since: no Mark as seen'));
  await page.getByText('All caught up').waitFor({ timeout: 3000 }).catch(() => errors.push('since: no "All caught up" after Mark as seen'));
  await page.screenshot({ path: `${out}/since-visit-seen.png` });
  await page.reload();
  await page.waitForTimeout(1000);
  if (await page.locator('section.since').count()) errors.push('since: strip came back after Mark as seen: ' + (await page.locator('section.since').innerText()));
}


// The story in parts: the main point of each is in view, a tap opens the rest, one button opens it all (and is remembered)
{
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(1000);
  const story = page.locator('section.story');
  const heads = await story.locator('h3').allInnerTexts();
  if (heads.map((h) => h.trim()).join('|') !== 'The company|Why customers pay|Why it could get much bigger|Why the market may be missing it|The biggest worry') errors.push(`story: headings are ${heads.join('|')}`);
  if (await story.locator('.story-more').count()) errors.push('story: the details are open before you ask');
  const folded = (await story.boundingBox()).height;
  await story.screenshot({ path: `${out}/story-parts.png` });
  for (const b of await story.locator('button.story-head').all()) if (((await b.boundingBox())?.height ?? 0) < 44) errors.push('story: a heading is under 44px');
  const worry = story.getByRole('button', { name: 'The biggest worry' });
  await worry.click();
  if (!(await story.getByText(/new sign-ups fell by a third/).count())) errors.push('story: tapping the worry does not open it');
  await worry.click();
  if (await story.locator('.story-more').count()) errors.push('story: a second tap does not close it');
  await story.getByRole('button', { name: /^Read the whole story · \d+ min$/ }).click();
  await page.waitForTimeout(400);
  const whole = (await story.boundingBox()).height;
  console.log(`  story: ${Math.round(folded)}px in parts, ${Math.round(whole)}px whole`);
  await story.screenshot({ path: `${out}/story-whole.png` });
  await page.reload();
  await page.waitForTimeout(1000);
  if (!(await story.locator('.story-more').count())) errors.push('story: reading it whole is not remembered');
  await story.getByRole('button', { name: 'Show only the main points' }).click();
  await page.waitForTimeout(400);
  if (await story.locator('.story-more').count()) errors.push('story: "Show only the main points" leaves details open');
  const top = (await story.boundingBox()).y;
  if (top < 0 || top > 200) errors.push(`story: folding it leaves you ${Math.round(top)}px from its top`);
  await page.setViewportSize({ width: 320, height: 640 });
  if ((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 0) errors.push('story: scrolls sideways at 320px');
  await page.setViewportSize({ width: 390, height: 844 });
}

// Money words, in plain words: finance terms in the research can be tapped for a plain meaning
{
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(1000);
  const words = page.locator('main .word');
  const n = await words.count();
  if (n < 3) errors.push(`words: expected money words marked in the story, found ${n}`);
  const story = page.locator('section.card', { hasText: 'The story' }).first();
  await story.getByRole('button', { name: /^Read the whole story/ }).click();
  const marked = await story.locator('.word').allInnerTexts();
  if (new Set(marked.map((t) => t.toLowerCase())).size !== marked.length) errors.push(`words: a word is marked twice in one block: ${marked.join(', ')}`);
  if (!(await story.locator('.words-hint').count())) errors.push('words: no first-time "tap an underlined word" hint on the first report');
  await story.screenshot({ path: `${out}/words-story.png` });
  const fcf = story.locator('.word', { hasText: /free cash flow/i }).first();
  await fcf.click().catch(() => errors.push('words: no "free cash flow" in the story'));
  const sheet = page.getByRole('dialog', { name: 'Free cash flow' });
  await sheet.waitFor({ timeout: 3000 }).catch(() => errors.push('words: sheet did not open'));
  const mark = (await sheet.locator('.word-quote mark').innerText().catch(() => '')).toLowerCase();
  if (mark !== 'free cash flow') errors.push(`words: quote should pick out the word, got "${mark}"`);
  if (!(await sheet.getByText('In NWND’s research').count())) errors.push('words: no "In NWND’s research" quote');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/words-sheet.png` });
  await page.keyboard.press('Escape');
  if (await sheet.count()) errors.push('words: Esc did not close the sheet');
  await fcf.click();
  await sheet.getByRole('link', { name: /See NWND’s number/ }).click().catch(() => errors.push('words: no link to the number'));
  await page.waitForTimeout(800);
  if (!page.url().includes('#/report/demo-nwnd/numbers/freeCashFlow')) errors.push(`words: number link went to ${page.url()}`);
  // Numbers verdicts and Risks get words too; keyboard reaches them
  if (!(await page.locator('main .word').count())) errors.push('words: none on the Numbers tab');
  await page.goto(`${url}/#/report/demo-nwnd/risks`);
  await page.waitForTimeout(800);
  if (!(await page.locator('main .word').count())) errors.push('words: none on the Risks tab');
  const first = page.locator('main .word').first();
  await first.focus();
  await page.keyboard.press('Enter');
  if (!(await page.getByRole('dialog').count())) errors.push('words: Enter on a word did not open its sheet');
  await page.keyboard.press('Escape');
  // Today's pick card is one big link to the research: no buttons inside it (the words wait in the report)
  await page.goto(`${url}/#/today`);
  await page.waitForTimeout(1000);
  if (await page.locator('a.card.hero .word').count()) errors.push('words: the pick card is a link — no words inside it');
  // 320px: no sideways scroll with the sheet open
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(800);
  await page.locator('main .word').first().click();
  await page.waitForTimeout(300);
  const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
  if (wide > 320) errors.push(`words: sideways scroll at 320px (${wide}px)`);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
}

// Money words M2: made yours — the hint retires, "I know this word" stops the underline, Learn keeps what you looked up
{
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(1000);
  const story = page.locator('section.card', { hasText: 'The story' }).first();
  if (await story.locator('.words-hint').count()) errors.push('words: hint still shown after opening a word');
  const marked = await story.locator('.word').allInnerTexts();
  const pick = marked.find((t) => !/free cash flow/i.test(t));
  if (!pick) errors.push(`words: need a second word in the story (got ${marked.join(', ')})`);
  else {
    await story.locator('.word', { hasText: pick }).first().click();
    const sheet = page.getByRole('dialog');
    await sheet.waitFor({ timeout: 3000 });
    await sheet.getByRole('button', { name: 'I know this word' }).click().catch(() => errors.push('words: no "I know this word" in the sheet'));
    await sheet.getByText('Got it.').waitFor({ timeout: 2000 }).catch(() => errors.push('words: no confirmation after "I know this word"'));
    const focused = await page.evaluate(() => document.activeElement?.textContent ?? '');
    if (!/Underline it again/.test(focused)) errors.push(`words: focus should move to "Underline it again", was "${focused}"`);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/words-know.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const after = (await story.locator('.word').allInnerTexts()).map((t) => t.toLowerCase());
    if (after.includes(pick.toLowerCase())) errors.push(`words: "${pick}" still underlined after "I know this word"`);
    if (after.length < 2) errors.push('words: other words should stay underlined');

    // Learn: Words you looked up — newest first, where you met it; the known word is listed with its undo
    await page.goto(`${url}/#/learn/your-words`);
    const card = page.locator('#your-words');
    await card.waitFor({ timeout: 4000 }).catch(() => errors.push('words: no "Words you looked up" card on Learn'));
    await page.waitForTimeout(900);
    const rows = await card.locator('.words-row b').allInnerTexts();
    // Newest first: the last word opened above (on the Risks tab, by keyboard) leads; Free cash flow is further down.
    if (rows.length < 2 || !rows.includes('Free cash flow') || rows[0] === 'Free cash flow') errors.push(`words: Learn should list your words newest first (got ${rows.join(', ')})`);
    if (!(await card.getByText(/In NWND’s research · today/).count())) errors.push('words: Learn row should say where and when');
    if (!(await card.locator('.words-known li').count())) errors.push('words: the known word is not listed under "Words you know"');
    await card.locator('.words-row .learn-head', { hasText: 'Free cash flow' }).click();
    if (!(await card.locator('.word-quote').count())) errors.push('words: an opened row should show the sentence you met it in');
    await card.screenshot({ path: `${out}/words-learn.png` });
    if (!(await card.getByRole('link', { name: /Open NWND research/ }).count())) errors.push('words: no link back to the research');
    await card.getByRole('button', { name: /Underline .* again/ }).first().click();
    await page.waitForTimeout(200);
    if (await card.locator('.words-known li').count()) errors.push('words: "Underline again" did not bring the word back');
    await page.goto(`${url}/#/report/demo-nwnd`);
    await page.waitForTimeout(900);
    const back = (await page.locator('section.card', { hasText: 'The story' }).first().locator('.word').allInnerTexts()).map((t) => t.toLowerCase());
    if (!back.includes(pick.toLowerCase())) errors.push(`words: "${pick}" not underlined again after undo in Learn`);
  }
  // Fresh visitor on Learn sees the designed empty state
  await page.evaluate(() => localStorage.removeItem('hb.words'));
  await page.goto(`${url}/#/learn`);
  await page.reload();
  await page.waitForTimeout(900);
  if (!(await page.locator('#your-words').getByText(/money words have a dotted underline/).count())) errors.push('words: Learn card has no empty state');
}

// Money words M3: a tip answer explains its words too — the sheet names the answer, and has no number to point at
{
  await page.goto(`${url}/?words=3#/tips/zephyr-hydrogen`);
  await page.getByRole('heading', { name: 'ZPHR · Zephyr Hydrogen', level: 1 }).waitFor({ timeout: 5000 }).catch(() => errors.push('words: tip answer did not open'));
  const w = page.locator('main .tips-answer .word');
  if ((await w.count()) !== 1) errors.push(`words: expected one money word in the tip answer, found ${await w.count()}`);
  if (await page.locator('.tips-reasons .word', { hasText: /new shares/ }).count()) errors.push('words: "new shares" marked twice in one answer');
  await w.first().click().catch(() => {});
  const sheet = page.getByRole('dialog', { name: 'Dilution' });
  await sheet.waitFor({ timeout: 3000 }).catch(() => errors.push('words: tip answer word did not open its sheet'));
  if (!(await sheet.getByText('In Claude’s answer on Zephyr Hydrogen').count())) errors.push('words: sheet should say the sentence is from Claude’s answer');
  if (await sheet.getByRole('link', { name: /See .*number/ }).count()) errors.push('words: no research behind this answer, so no number link');
  if (!(await sheet.getByRole('link', { name: /More in Investing words/ }).count())) errors.push('words: tip sheet has no way to read more');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/words-tip.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const focused = await page.evaluate(() => document.activeElement?.className ?? '');
  if (!/\bword\b/.test(focused)) errors.push(`words: focus should return to the word after closing, was "${focused}"`);
}

// Money words M4: "Do you remember?" — a quick round on the words you looked up
{
  // Too few words: the round explains how to get there
  await page.evaluate(() => localStorage.removeItem('hb.words'));
  await page.goto(`${url}/#/words`);
  await page.reload();
  await page.getByRole('heading', { name: /more words? first/ }).waitFor({ timeout: 4000 }).catch(() => errors.push('recall: no "open more words first" state'));

  // Four words looked up (each right once before), so a round can start
  await page.evaluate(() => {
    const at = new Date(Date.now() - 5 * 86400000).toISOString();
    const looked = [
      ['backlog', 'Its order book grew to $40 million, about a year of sales.'],
      ['free-cash-flow', 'Free cash flow was positive for the fifth year running.'],
      ['dilution', 'The company sold new shares twice last year.'],
      ['guidance', 'Management raised its guidance for the year.'],
    ].map(([id, context], i) => ({ id, at: new Date(Date.now() - (i + 1) * 3600000).toISOString(), times: 1, ticker: 'NWND', reportId: 'demo-nwnd', context }));
    const recall = Object.fromEntries(looked.map((l) => [l.id, { at, right: true, streak: 1 }]));
    localStorage.setItem('hb.words', JSON.stringify({ looked, known: {}, hintDone: at, recall }));
  });
  await page.goto(`${url}/#/learn/your-words`);
  await page.reload();
  const card = page.locator('#your-words');
  await card.waitFor({ timeout: 4000 });
  await page.waitForTimeout(800);
  const start = card.getByRole('link', { name: /Do you remember\? Practice 4 of your words/ });
  if (!(await start.count())) errors.push('recall: no "Do you remember?" entry on the Words card');
  const box = await start.boundingBox().catch(() => null);
  if (box && box.height < 44) errors.push(`recall: Practice button is ${box.height}px tall (< 44)`);
  await card.locator('.words-remember').evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => {});
  await page.waitForTimeout(200);
  await card.screenshot({ path: `${out}/recall-entry.png` }).catch(() => {});
  await start.click().catch(() => {});
  await page.getByRole('progressbar', { name: 'Round progress' }).waitFor({ timeout: 4000 }).catch(() => errors.push('recall: round did not open'));
  let rights = 0, sawSentence = false;
  for (let n = 0; n < 4; n++) {
    const h = (await page.locator('h1').innerText()).replace(/^Word \d of \d: /, '');
    if (/fills the gap/.test(h)) {
      sawSentence = true;
      if (!(await page.locator('.recall-blank').count())) errors.push('recall: a sentence question has no blank');
      if (!(await page.getByText('From NWND’s research — where you met it').count())) errors.push('recall: sentence question does not say where it came from');
    }
    const clue = (await page.locator('.recall-clue blockquote').innerText()).toLowerCase();
    if (/order book|backlog|free cash flow|guidance|new shares/.test(clue)) errors.push(`recall: the clue gives the word away: "${clue}"`);
    if ((await page.locator('.lesson-options .lesson-option').count()) !== 4) errors.push('recall: expected 4 answers');
    await page.keyboard.press('a');
    const fb = page.locator('.lesson-feedback');
    await fb.waitFor({ timeout: 2000 }).catch(() => errors.push('recall: no feedback after answering'));
    if (/^Right\./.test(await fb.innerText())) rights++;
    if (n === 0) { await page.waitForTimeout(250); await page.screenshot({ path: `${out}/recall-question.png` }); }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  if (!sawSentence) errors.push('recall: no question used the sentence you met the word in');
  await page.getByText('round done').waitFor({ timeout: 3000 }).catch(() => errors.push('recall: no results after the last word'));
  const score = await page.locator('.practice-score').innerText().catch(() => '');
  if (score.replace(/\s/g, '') !== `${rights}/4`) errors.push(`recall: score "${score}" ≠ ${rights}/4`);
  // Right twice in a row (once before, once now) → "I know this word" right there
  const know = await page.getByRole('button', { name: 'I know this word' }).count();
  if (know !== rights) errors.push(`recall: expected ${rights} "I know this word" offers, got ${know}`);
  if ((await page.locator('.recall-row').count()) !== 4) errors.push('recall: results should list all 4 words');
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  if (focused !== 'H1') errors.push(`recall: focus should land on the result heading, was ${focused}`);
  await page.screenshot({ path: `${out}/recall-results.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(200);
  const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
  await page.setViewportSize({ width: 390, height: 844 });
  if (wide > 320) errors.push(`recall: sideways scroll at 320px (${wide}px)`);
  // Back on Learn: the card remembers the round
  await page.getByRole('button', { name: 'Back to your words' }).click();
  await page.waitForTimeout(800);
  const line = `Last time: ${rights} of 4 remembered${rights < 4 ? ` · ${4 - rights} to look at again` : ''}`;
  if (!(await page.locator('#your-words').getByText(line).count())) errors.push(`recall: Learn card should say "${line}"`);
  // Esc leaves a round
  await page.goto(`${url}/#/words`);
  await page.getByRole('progressbar', { name: 'Round progress' }).waitFor({ timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if (!page.url().includes('#/learn/your-words')) errors.push(`recall: Esc should go back to your words, went to ${page.url()}`);
  await page.evaluate(() => localStorage.removeItem('hb.words'));
}

// Money words M5: the sheet is a real modal (focus in, Tab stays, page behind inert, focus back), words keep their
// own names for screen readers, and nothing breaks at 200% text size
{
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(1000);
  const word = page.locator('main .word').first();
  const name = (await word.innerText()).trim();
  const label = await word.evaluate((el) => el.getAttribute('aria-label'));
  if (label) errors.push(`words: a word's button should be named by the word itself, has aria-label "${label}"`);
  const desc = await word.evaluate((el) => document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent ?? '');
  if (!/what it means/i.test(desc)) errors.push(`words: a word should describe what tapping does, got "${desc}"`);
  await word.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog');
  await sheet.waitFor({ timeout: 3000 }).catch(() => errors.push('modal: sheet did not open'));
  const inside = await page.evaluate(() => !!document.activeElement?.closest('.sheet'));
  if (!inside) errors.push('modal: focus should move into the sheet when it opens');
  const head = await page.evaluate(() => document.activeElement?.tagName);
  if (head !== 'H2') errors.push(`modal: focus should land on the sheet's title, was ${head}`);
  if (!(await page.evaluate(() => document.getElementById('root')?.hasAttribute('inert')))) errors.push('modal: the page behind the sheet should be inert');
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  if (!(await page.evaluate(() => !!document.activeElement?.closest('.sheet')))) errors.push('modal: Tab left the sheet');
  await page.keyboard.press('Shift+Tab');
  if (!(await page.evaluate(() => !!document.activeElement?.closest('.sheet')))) errors.push('modal: Shift+Tab left the sheet');
  const anim = await page.locator('.sheet').evaluate((el) => getComputedStyle(el).animationDuration);
  if (parseFloat(anim) > 0.25) errors.push(`modal: the sheet should slide in within 250ms, takes ${anim}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  if (await page.evaluate(() => document.getElementById('root')?.hasAttribute('inert'))) errors.push('modal: page stayed inert after closing');
  const back = await page.evaluate(() => document.activeElement?.textContent?.trim());
  if (back !== name) errors.push(`modal: focus should return to "${name}", was "${back}"`);
  // 200% zoom on a small phone ≈ 320×568 CSS px: the open sheet fits on screen and scrolls rather than spilling
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(200);
  await page.locator('main .word', { hasText: /free cash flow/i }).first().focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(350);
  const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
  if (wide > 320) errors.push(`words: sideways scroll at 200% zoom (${wide}px)`);
  const box = await page.locator('.sheet').evaluate((el) => ({ top: el.getBoundingClientRect().top, wide: el.scrollWidth > el.clientWidth }));
  if (box.top < 0 || box.wide) errors.push(`words: the sheet doesn't fit at 200% zoom (${JSON.stringify(box)})`);
  await page.screenshot({ path: `${out}/words-zoom.png` });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
}
// Reduced motion: the sheet just appears
{
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(800);
  await page.locator('main .word').first().click();
  const anim = await page.locator('.sheet').evaluate((el) => getComputedStyle(el).animationName);
  if (anim !== 'none') errors.push(`modal: with reduced motion the sheet should not slide (animation ${anim})`);
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
}

// Your file on a stock: your calls and Claude's research in one timeline on the report
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/report/d4`);
  await page.reload(); // fresh demo state: TIDE in your 10 again
  await page.waitForTimeout(900);
  const file = page.locator('section.file');
  if (!(await file.count())) errors.push('file: no "Your file" on a stock in your 10');
  else {
    const title = (await file.locator('h3').textContent())?.trim();
    if (title !== 'Your file on TIDE') errors.push(`file: title was "${title}"`);
    if (!(await file.locator('.file-then').count())) errors.push('file: no then-vs-now fit row');
    const label = await file.locator('.file-then').getAttribute('aria-label');
    if (!/^Fit \d+\.\d when you bought it/.test(label ?? '')) errors.push(`file: then-vs-now reads "${label}"`);
    const rows = await file.locator('.file-moment').count();
    if (rows !== 4) errors.push(`file: should preview 4 moments, shows ${rows}`);
    const why = await file.locator('.file-quote', { hasText: 'Why you bought it' }).count();
    const more = file.locator('button[aria-expanded]');
    if (!/^Show all \d+ moments$/.test((await more.textContent().catch(() => '')) ?? '')) errors.push('file: no "Show all N moments"');
    if (await more.count()) {
      await more.click();
      await page.waitForTimeout(150);
      if ((await file.locator('.file-moment').count()) <= 4) errors.push('file: Show all did not show more');
      if ((await more.getAttribute('aria-expanded')) !== 'true') errors.push('file: Show all should say it is expanded');
    }
    if (!why && !(await file.locator('.file-quote', { hasText: 'Why you bought it' }).count())) errors.push('file: your reason for buying is missing');
    const kinds = await file.locator('.file-title').allTextContents();
    for (const want of ['You added it to your 10', 'Claude researched it', 'You thought about selling — and kept it']) {
      if (!kinds.includes(want)) errors.push(`file: missing "${want}" (has ${kinds.join(' | ')})`);
    }
    const times = await file.locator('time').evaluateAll((els) => els.map((e) => Date.parse(e.getAttribute('datetime'))));
    if (times.some((t, i) => i && t > times[i - 1])) errors.push('file: moments are not newest first');
    await page.addStyleTag({ content: '.tabbar, .toast, .demo-pill { visibility: hidden !important; }' });
    await file.screenshot({ path: `${out}/file-report.png` });
    // the dive link opens that dive
    const dive = file.locator('.file-link').first();
    if (await dive.count()) {
      const box = await dive.boundingBox();
      if (box && box.height < 44) errors.push(`file: dive link is ${box.height}px tall (needs 44)`);
      await dive.click();
      await page.waitForTimeout(900);
      if (!/\/dives\/day-\d+/.test(page.url())) errors.push(`file: dive link went to ${page.url()}`);
    }
  }
  // a stock you haven't touched: no file
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(800);
  if (await page.locator('section.file').count()) errors.push('file: shown on a stock you have not made a call on');
  // pass on it with a reason: the file appears, with your words
  await page.getByRole('button', { name: /^Pass( instead)?$/ }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Pass on NWND' });
  await sheet.locator('textarea').fill('I don’t understand how it beats the big vendors.').catch(() => {});
  await sheet.getByRole('button', { name: 'Pass on it' }).click();
  await page.waitForTimeout(900);
  const pass = page.locator('section.file');
  if (!(await pass.locator('.file-quote', { hasText: 'beats the big vendors' }).count())) errors.push('file: your reason for passing is missing');
  if (!(await pass.locator('.file-title', { hasText: 'You passed on it' }).count())) errors.push('file: a pass is missing from its file');
  else {
    await page.waitForTimeout(3500); // let the "Passed" toast go
    await page.addStyleTag({ content: '.tabbar { visibility: hidden !important; }' });
    await pass.screenshot({ path: `${out}/file-pass.png` });
  }
  // 320px: no sideways scroll
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${url}/#/report/d4`);
  await page.waitForTimeout(800);
  const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
  if (wide > 320) errors.push(`file: sideways scroll at 320px (${wide}px)`);
  // M3 — polish: each row is one sentence for a screen reader, dives say how they moved the score,
  // Show all reveals calmly (≤200ms, nothing with reduced motion), nothing spills out of the card at 320px
  {
    const f = page.locator('section.file');
    await f.waitFor({ timeout: 4000 }).catch(() => {});
    const said = await f.locator('.file-moment').evaluateAll((els) => els.map((li) => ({
      sr: li.querySelector('.file-body > .sr-only')?.textContent ?? '',
      hidden: li.querySelector('.file-seen')?.getAttribute('aria-hidden'),
    })));
    if (!said.length || said.some((x) => !/^(Coming up, from Claude|[A-Z][a-z]{2} \d{1,2}(, \d{4})?, (you|Claude)): .+\.|”$/.test(x.sr))) errors.push(`file: rows don't read as one sentence (${said.map((x) => x.sr).join(' | ')})`);
    if (said.some((x) => x.hidden !== 'true')) errors.push('file: visual row pieces are read twice by screen readers');
    await f.locator('button[aria-expanded]').click();
    await page.waitForTimeout(50);
    const allSaid = await f.locator('.file-body > .sr-only').allTextContents();
    if (!allSaid.some((t) => /, you: You added it to your 10\. Why you bought it: “/.test(t))) errors.push(`file: your call does not read with your reason (${allSaid.join(' | ')})`);
    const anim = await f.locator('.file-moment.revealed').first().evaluate((el) => getComputedStyle(el).animationDuration).catch(() => 'none');
    if (!/^0?\.?\d+m?s$/.test(anim) || parseFloat(anim) * (anim.endsWith('ms') ? 1 : 1000) > 200) errors.push(`file: Show all reveal lasts ${anim} (max 200ms)`);
    const chips = await f.locator('.file-change').allTextContents();
    if (!chips.length || chips.some((c) => !/^fit ([+\u2212]\d\.\d|unchanged)$/.test(c))) errors.push(`file: deep dives don't say how they moved the score (${chips.join(', ')})`);
    const spill = await f.evaluate((el) => [...el.querySelectorAll('*')].filter((n) => n.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).length);
    if (spill) errors.push(`file: ${spill} element(s) spill out of the card at 320px`);
    const foot = await f.locator('.file-foot').textContent();
    if (!/not the share price/.test(foot) || !/not a signal to buy or sell/.test(foot)) errors.push(`file: footnote reads "${foot}"`);
    await page.addStyleTag({ content: '.tabbar, .toast, .demo-pill { visibility: hidden !important; }' });
    await page.waitForTimeout(250);
    await f.screenshot({ path: `${out}/file-320.png` });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.waitForTimeout(900);
    await page.locator('section.file button[aria-expanded]').click().catch(() => {});
    const still = await page.locator('section.file .file-moment.revealed').first().evaluate((el) => getComputedStyle(el).animationName).catch(() => 'none');
    if (still !== 'none') errors.push(`file: Show all still animates with reduced motion (${still})`);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // M2 — reach it from where you think about a stock: the holding sheet, the sell check, History
  await page.goto(`${url}/#/portfolio`);
  await page.reload(); // fresh demo state
  await page.waitForTimeout(900);
  await page.addStyleTag({ content: '.toast, .demo-pill { visibility: hidden !important; }' });
  await page.getByRole('button', { name: /TIDE/ }).first().click();
  const entry = page.getByRole('link', { name: /^Your file on TIDE/ });
  await entry.waitFor({ timeout: 4000 }).catch(() => errors.push('file: no "Your file" link in the holding sheet'));
  const line = await entry.innerText().catch(() => '');
  if (!/\d+ moments · fit \d\.\d → \d\.\d since you bought it/.test(line)) errors.push(`file: holding sheet line reads "${line.replace(/\n/g, ' / ')}"`);
  const eb = await entry.boundingBox().catch(() => null);
  if (eb && eb.height < 44) errors.push(`file: holding sheet link is ${eb.height}px tall`);
  await entry.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => {});
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/file-sheet.png` });
  await entry.click().catch(() => {});
  await page.waitForTimeout(1400);
  if (!/#\/report\/d4\/story\/file$/.test(page.url())) errors.push(`file: holding sheet link went to ${page.url()}`);
  if (!(await page.locator('section.file.spotlight').count())) errors.push('file: not pointed out after following the link');
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'file-title') errors.push('file: focus did not move to the file heading');
  if (await page.locator('.sheet').count()) errors.push('file: holding sheet still open on the report');
  // the sell check's first step: how the research moved since you bought it
  await page.goto(`${url}/#/sell/1`);
  const since = page.locator('.file-since');
  await since.waitFor({ timeout: 4000 }).catch(() => errors.push('file: sell check has no "since you bought it" line'));
  const sinceText = await since.innerText().catch(() => '');
  if (!/^(Case stronger|Case weaker|About the same) since you bought it: Claude’s fit score/.test(sinceText)) errors.push(`file: sell check line reads "${sinceText}"`);
  if (!/not the price/.test(sinceText)) errors.push('file: sell check line should say it is the research, not the price');
  if ((await since.getByRole('link').getAttribute('href').catch(() => '')) !== '#/report/d4/story/file') errors.push('file: sell check link is wrong');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/file-sell.png` });
  // History: rows you've done something with count their moments; untouched ones don't
  await page.goto(`${url}/#/history`);
  await page.waitForTimeout(900);
  const tideRow = page.locator('a.history-item', { hasText: 'Tidewater' });
  if (!/\d+ moments in your file/.test(await tideRow.innerText().catch(() => ''))) errors.push('file: History row for TIDE has no moments count');
  await tideRow.scrollIntoViewIfNeeded().catch(() => {});
  await tideRow.screenshot({ path: `${out}/file-history.png` }).catch(() => {});
  if (/moments in your file/.test(await page.locator('a.history-item', { hasText: 'Northwind' }).innerText().catch(() => ''))) errors.push('file: an untouched stock shows a moments count');
  // researching: your question is in the file, and the dive you're waiting on leads it
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Not sure yet — keep researching' }).click();
  const dig = page.getByRole('dialog', { name: 'What’s holding you back?' });
  await dig.getByRole('radio', { name: /Could a bigger rival crush it\?/ }).click();
  await dig.getByRole('button', { name: 'Ask Claude to dig in' }).click();
  await page.waitForTimeout(1000);
  const wfile = page.locator('section.file');
  const up = wfile.locator('.file-moment.upcoming');
  if (!(await up.count())) errors.push('file: no "Coming up" deep dive while researching');
  else {
    if (!/Coming up · Claude/.test(await up.innerText())) errors.push('file: the waiting dive is not labelled "Coming up"');
    if (!/answers your question/.test(await up.innerText())) errors.push('file: the waiting dive does not point to your question');
  }
  if (!(await wfile.locator('.file-title', { hasText: 'You asked Claude to keep researching' }).count())) errors.push('file: asking Claude to keep researching is missing');
  if (!(await wfile.locator('.file-quote', { hasText: 'Your question' }).count())) errors.push('file: your question is not quoted');
  await page.waitForTimeout(3500); // let the toast go
  await page.addStyleTag({ content: '.tabbar { visibility: hidden !important; }' });
  await wfile.screenshot({ path: `${out}/file-waiting.png` }).catch(() => {});
}

// What the research really expects, next to the score: in view on a small phone, and a tap leads to the dials
{
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(`${url}/#/report/demo-nwnd/numbers`);
  const line = page.locator('button.sum-line');
  await line.waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/sum-report.png` });
  const text = (await line.innerText()).replace(/\s+/g, ' ');
  if (!/^If Claude’s estimate holds: about 67× today’s price in 15 years, not 100×\./.test(text)) errors.push(`sum: the report line reads "${text}"`);
  const [bottom, bar] = [(await line.boundingBox()).y + (await line.boundingBox()).height, (await page.locator('.tabbar').boundingBox()).y];
  console.log(`  report: what the estimate adds up to ends at ${Math.round(bottom)}px, tab bar at ${Math.round(bar)}px of 664`);
  if (bottom > bar) errors.push(`sum: the report line ends at ${Math.round(bottom)}px, under the tab bar`);
  await line.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const top = await page.locator('#engines-title').evaluate((el) => el.getBoundingClientRect().top);
  if (top < 0 || top > 500) errors.push(`sum: tapping the line left the dials at ${Math.round(top)}px`);
  if (!(await page.locator('#engines-title').evaluate((el) => el === document.activeElement))) errors.push('sum: focus did not move to the dials');
  await page.screenshot({ path: `${out}/sum-dials.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('sum: the report scrolls sideways at 320px');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sum-320.png` });
  await page.setViewportSize({ width: 390, height: 844 });
}

// 100× fit explained: the ring on a report opens what the score means and what it rests on
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/report/d4`);
  const ring = page.getByRole('button', { name: /^100× fit: 8\.2 out of 10, a rare fit\. What does it mean\?$/ });
  await ring.waitFor();
  const rb = await ring.boundingBox();
  if (!rb || rb.height < 44 || rb.width < 44) errors.push(`fit: ring button is too small (${rb?.width}×${rb?.height})`);
  await ring.click();
  const sheet = page.getByRole('dialog', { name: 'TIDE’s 100× fit' });
  await sheet.waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/fit-sheet.png` });
  for (const t of ['A rare fit', 'not a price target', 'not that the price will rise']) {
    if (!(await sheet.getByText(t, { exact: false }).count())) errors.push(`fit: "${t}" missing`);
  }
  for (const h of ['What lifts it', 'What holds it back', 'How it moved']) {
    if (!(await sheet.getByRole('heading', { name: new RegExp(`^${h}`) }).count())) errors.push(`fit: heading "${h}" missing`);
  }
  if (!(await sheet.getByText('Started at 7.8', { exact: false }).count())) errors.push('fit: how it moved does not match the deep dives (7.8 → 8.2)');
  if (!(await sheet.getByText(/companies Claude has researched/).count())) errors.push('fit: no rank among the other companies');
  const more = sheet.locator('button[aria-expanded]').first();
  if (await more.count()) {
    if (!/^Show \d+ more$/.test(await more.innerText())) errors.push('fit: the reveal button does not say how many more');
    await more.click();
    if ((await more.getAttribute('aria-expanded')) !== 'true') errors.push('fit: Show more is not aria-expanded');
    await more.click();
  }
  const wide = await sheet.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  if (wide) errors.push('fit: sheet scrolls sideways at 390px');
  await sheet.evaluate((el) => el.closest('.sheet, [role=dialog]')?.scrollBy?.(0, 600));
  await sheet.locator('#fit-bad').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/fit-sheet-drivers.png` });
  // What its own numbers add up to: the same total the dials open on, next to the other companies
  const sums = sheet.locator('section[aria-labelledby="fit-sum"]');
  if (!/If Claude’s estimate holds for 15 years, the stock reaches about 10× today’s price, not 100×\. Getting there would take profits growing 38% a year, not 18%\./.test(await sums.innerText().catch(() => ''))) errors.push(`sum: fit sheet reads "${await sums.innerText().catch(() => '')}"`);
  if (!(await sums.getByText(/None of the 7 companies Claude has researched adds up to 100×/).count())) errors.push('sum: fit sheet doesn’t say how far the other companies get');
  await sums.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/sum-sheet.png` });
  // Escape gives focus back to the ring
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if (!(await ring.evaluate((el) => el === document.activeElement))) errors.push('fit: focus did not return to the ring');
  // A row opens its spot in the report
  await ring.click();
  await sheet.waitFor();
  const row = sheet.locator('.fit-row').first();
  const target = await row.getAttribute('href');
  await row.click();
  await page.waitForURL((u) => u.hash === target);
  const spot = decodeURIComponent(target.split('/').pop());
  await page.locator(`[data-spot="${spot}"]`).first().waitFor();
  await page.getByRole('dialog').first().waitFor({ state: 'detached', timeout: 3000 }).catch(() => errors.push('fit: sheet stayed open after following a row'));
  // 320px: nothing spills out
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.getByRole('button', { name: /^100× fit: / }).click();
  const s2 = page.getByRole('dialog', { name: 'NWND’s 100× fit' });
  await s2.waitFor();
  if (await s2.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) errors.push('fit: sheet scrolls sideways at 320px');
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('fit: page scrolls sideways at 320px');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
}

// 100× fit M3: what would change it (the research's own lists, each opening its line) + practice on reading the score
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/report/d4`);
  await page.getByRole('button', { name: /^100× fit: / }).click();
  const sheet = page.getByRole('dialog', { name: 'TIDE’s 100× fit' });
  await sheet.waitFor();
  await page.waitForTimeout(400); // let the sheet finish rising before rows are measured
  const sec = sheet.locator('section[aria-labelledby="fit-change"]');
  if (!(await sec.count())) errors.push('fit M3: no "What would change it" section');
  for (const h of ['Could go up if…', 'Could go down if…']) {
    if (!(await sec.getByRole('heading', { name: h }).count())) errors.push(`fit M3: heading "${h}" missing`);
  }
  if (!(await sec.getByText('Claude finds proof for “Long runway to grow”').count())) errors.push('fit M3: an unproven checklist line is not offered as a way up');
  if (await sec.getByText('Claude finds proof for “Reasonable price”').count()) errors.push('fit M3: the price line is offered as something proof could settle');
  if (await sec.evaluate((el) => /\b(buy now|will rise|price target)\b/i.test(el.textContent ?? ''))) errors.push('fit M3: advice-like words in What would change it');
  const ups = await sec.getByRole('list').first().getByRole('listitem').count();
  if (ups !== 4) errors.push(`fit M3: expected 4 ways up for TIDE (1 unproven line + 3 must-go-right), saw ${ups}`);
  for (const r of await sec.locator('.fit-row').all()) {
    const b = await r.boundingBox();
    if (!b || b.height < 44) { errors.push('fit M3: a row is shorter than 44px'); break; }
  }
  await sec.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/fit-change.png` });
  // A "could go down" row opens the Risks tab with that sell signal pointed out
  const down = sec.locator('ul[aria-labelledby="fit-down"] .fit-row').first();
  const target = await down.getAttribute('href');
  if (!/\/risks\/kill-0$/.test(target ?? '')) errors.push(`fit M3: a down row does not point at its sell signal (${target})`);
  await down.click();
  await page.locator('[data-spot="kill-0"].spotlight').waitFor({ timeout: 5000 }).catch(() => errors.push('fit M3: the sell signal is not pointed out on the Risks tab'));
  await page.getByRole('dialog').first().waitFor({ state: 'detached', timeout: 3000 }).catch(() => errors.push('fit M3: sheet stayed open after following a row'));
  // 320px: the new section doesn't spill out
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/report/demo-nwnd/story/fit`);
  const s2 = page.getByRole('dialog', { name: 'NWND’s 100× fit' });
  await s2.waitFor();
  if (await s2.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) errors.push('fit M3: sheet scrolls sideways at 320px');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });

  // M4 polish: the score says how fresh it is, its own band stands out, counts read as words, calm motion, 200% zoom
  {
    await page.goto(`${url}/#/report/d4`);
    await page.getByRole('button', { name: /^100× fit: / }).click();
    const sh = page.getByRole('dialog', { name: 'TIDE’s 100× fit' });
    await sh.waitFor();
    const asOf = (await sh.locator('.fit-asof').textContent().catch(() => '')) ?? '';
    if (!/^Last updated by a deep dive on [A-Z][a-z]{2} \d{1,2}, \d{4} · /.test(asOf)) errors.push(`fit M4: no freshness line under the band (${asOf})`);
    if ((await sh.locator('.fit-zone.current').count()) !== 1) errors.push('fit M4: the score’s own band is not marked on the scale');
    if (!(await sh.getByRole('heading', { name: /^What lifts it\s*,\s*\d+ lines?$/ }).count())) errors.push('fit M4: the lifts count does not read as words');
    if (await sh.evaluate((el) => /\bNot proven yet: /.test(el.textContent ?? ''))) errors.push('fit M4: old "Not proven yet:" wording is back');
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: /^100× fit: / }).click();
    await sh.waitFor();
    const anim = await sh.locator('.fit-me').evaluate((el) => getComputedStyle(el).animationName);
    if (anim !== 'none') errors.push(`fit M4: the marker still moves with reduced motion (${anim})`);
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // 200% zoom on a 390px phone ≈ a 195px-wide layout
    await page.setViewportSize({ width: 195, height: 422 });
    await page.getByRole('button', { name: /^100× fit: / }).click();
    await sh.waitFor();
    if (await sh.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) errors.push('fit M4: sheet scrolls sideways at 200% zoom');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/fit-zoom.png` });
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
  }

  // Practice: after a round without it, the next round brings in "Reading the 100× fit"
  const saved = await page.evaluate(() => localStorage.getItem('hb.practice'));
  await page.evaluate(() => localStorage.setItem('hb.practice', JSON.stringify({ rounds: 1, recent: ['grade:d4:roic', 'pair:d4+demo-nwnd:roic', 'check:d4:moat', 'risk:d4:0', 'compound:d4'], skills: {} })));
  await page.goto(`${url}/#/learn`);
  await page.reload();
  await page.goto(`${url}/#/practice`);
  await page.locator('.practice-prompt').waitFor();
  let found = false;
  for (let n = 0; n < 5 && !found; n++) {
    const eyebrow = (await page.locator('.lesson-eyebrow').first().textContent()) ?? '';
    const opts = page.getByRole('group', { name: 'Answers' }).getByRole('button');
    if (/Reading the 100× fit/.test(eyebrow)) {
      found = true;
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${out}/fit-practice-question.png` });
      // pick a wrong answer to see the "Not quite" line
      const texts = await opts.allInnerTexts();
      const wrong = texts.findIndex((t) => /price to rise|safe it is|Small company|Earns a lot|Hard to copy|Could you hold|Long runway/.test(t));
      await opts.nth(Math.max(0, wrong)).click();
      const fb = page.locator('.lesson-feedback');
      await fb.waitFor();
      const txt = (await fb.textContent()) ?? '';
      if (/it’s How|it’s Small|it’s Earns/.test(txt)) errors.push('fit M3: the right answer reads badly inside "Not quite — …"');
      if (!/not a forecast|hold it back/.test(txt)) errors.push('fit M3: the practice rule does not explain the score');
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${out}/fit-practice-answer.png` });
      break;
    }
    await opts.first().click();
    await page.locator('.lesson-feedback').waitFor();
    await page.getByRole('button', { name: n < 4 ? 'Next question' : 'See how you did' }).click();
  }
  if (!found) errors.push('fit M3: a round after one without it did not ask about the 100× fit');
  await page.evaluate((v) => (v === null ? localStorage.removeItem('hb.practice') : localStorage.setItem('hb.practice', v)), saved);
  await page.goto(`${url}/#/learn`);
  await page.reload();
}

// 100× fit everywhere: Today's pick, Compare (why one fits better), My 10's average, History's bands
{
  await page.setViewportSize({ width: 390, height: 844 });
  // Today: the ring sits on the pick card as its own button — never a button inside the card's link
  await page.goto(`${url}/#/today`);
  const pickRing = page.locator('.pick-wrap > button.fit-btn');
  await pickRing.waitFor({ timeout: 5000 }).catch(() => errors.push('fit+: no fit button on Today’s pick'));
  if (await page.locator('a.card.hero button').count()) errors.push('fit+: a button is nested inside the pick card link');
  const pb = await pickRing.boundingBox();
  if (!pb || pb.width < 44 || pb.height < 44) errors.push(`fit+: Today ring is too small (${pb?.width}×${pb?.height})`);
  if (!/^100× fit: \d\.\d out of 10, a .+ fit\. What does it mean\?$/.test((await pickRing.getAttribute('aria-label')) ?? '')) errors.push('fit+: Today ring has no one-sentence name');
  // The ring must sit inside the card, over its reserved space, not on the text
  const card = await page.locator('a.card.hero').boundingBox();
  if (pb && card && (pb.x + pb.width > card.x + card.width || pb.y < card.y)) errors.push('fit+: Today ring sits outside the card');
  const name = await page.locator('a.card.hero .title-l').first().boundingBox();
  if (pb && name && name.x + name.width > pb.x) errors.push('fit+: Today ring overlaps the ticker');
  await page.locator('.pick-wrap').screenshot({ path: `${out}/fit-today.png` });
  await pickRing.click();
  await page.getByRole('dialog', { name: /’s 100× fit$/ }).waitFor({ timeout: 3000 }).catch(() => errors.push('fit+: Today ring does not open the fit sheet'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if (!(await pickRing.evaluate((el) => el === document.activeElement))) errors.push('fit+: focus did not return to Today’s ring');

  // Compare: the lines where the research differs, and each score's own sheet
  await page.goto(`${url}/#/compare/demo-nwnd/d4`);
  const why = page.locator('section[aria-labelledby="fit-cmp"]');
  await why.waitFor({ timeout: 5000 }).catch(() => errors.push('fit+: Compare has no “Why one fits better”'));
  const head = await why.locator('p.body').innerText();
  if (!/^(\w+ scores \d\.\d higher\.|Both score \d\.\d\.)/.test(head)) errors.push(`fit+: Compare headline reads "${head}"`);
  if (/\b(buy|sell)\b/i.test(head.replace(/better buy/, ''))) errors.push('fit+: Compare headline reads like advice');
  const rows = await why.locator('.fit-cmp-row').count();
  if (!rows && !/read the same/.test(head)) errors.push('fit+: Compare lists no differing lines');
  const sides = await why.locator('.fit-cmp-row').first().locator('.fit-cmp-side').count();
  if (rows && sides !== 2) errors.push('fit+: a Compare row does not show both companies');
  await why.screenshot({ path: `${out}/fit-compare.png` });
  await why.getByRole('button', { name: /^TIDE’s \d\.\d$/ }).click();
  await page.getByRole('dialog', { name: 'TIDE’s 100× fit' }).waitFor({ timeout: 3000 }).catch(() => errors.push('fit+: Compare does not open TIDE’s fit sheet'));
  await page.keyboard.press('Escape');

  // My 10: the average is a button that explains itself and lists each stock, lowest first
  await page.goto(`${url}/#/portfolio`);
  const tile = page.getByRole('button', { name: /^Average 100× fit: / });
  await tile.waitFor({ timeout: 5000 }).catch(() => errors.push('fit+: My 10 average is not a button'));
  const tb = await tile.boundingBox();
  if (!tb || tb.height < 44) errors.push(`fit+: My 10 average is too small to tap (${tb?.height}px)`);
  await tile.click();
  const avg = page.getByRole('dialog', { name: 'Your 10’s 100× fit' });
  await avg.waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/fit-my10.png` });
  const scores = await avg.locator('.fit-holding b.num').allInnerTexts();
  if (scores.length && scores.map(Number).some((x, i, a) => i && x < a[i - 1])) errors.push('fit+: My 10 holdings are not lowest first');
  if (!(await avg.getByText(/good fit or better/).count())) errors.push('fit+: My 10 sheet has no good-fit count');
  // Following a stock lands on its report with the fit sheet open
  const first = avg.locator('a.fit-holding').first();
  if (await first.count()) {
    await first.click();
    await page.getByRole('dialog', { name: /’s 100× fit$/ }).waitFor({ timeout: 4000 }).catch(() => errors.push('fit+: a My 10 row does not open that stock’s fit sheet'));
    await page.keyboard.press('Escape');
  }

  // History: band words match the fit sheet, and the guide counts the companies per band
  await page.goto(`${url}/#/history`);
  await page.locator('.history-fit').first().waitFor();
  const words = await page.locator('.history-fit .faint').allInnerTexts();
  if (words.some((w) => !/^(Rare|Good|Partial|Weak) fit$/.test(w))) errors.push(`fit+: History band words: ${[...new Set(words)].join(', ')}`);
  await page.getByRole('button', { name: 'What’s the 100× fit?' }).click();
  const guide = page.getByRole('dialog', { name: 'What’s the 100× fit?' });
  await guide.waitFor();
  const here = (await guide.locator('.fit-bands li').allInnerTexts()).map((t) => Number(/(\d+) of \d+/.exec(t)?.[1] ?? NaN));
  const total = await page.evaluate(() => Number(/^(\d+)/.exec(document.querySelector('main .eyebrow')?.textContent ?? '')?.[1]));
  if (here.length !== 4 || here.reduce((a, b) => a + b, 0) !== total) errors.push(`fit+: band counts ${here.join('+')} do not add up to ${total}`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/fit-history-guide.png` });
  await page.keyboard.press('Escape');
  // 320px: nothing spills sideways on the changed screens
  await page.setViewportSize({ width: 320, height: 640 });
  for (const h of ['#/today', '#/compare/demo-nwnd/d4', '#/portfolio', '#/history']) {
    await page.goto(`${url}/${h}`);
    await page.waitForTimeout(700);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push(`fit+: ${h} scrolls sideways at 320px`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

// Find by what matters to you M1: pick traits, see which researched companies have them
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/history`);
  const entry = page.getByRole('link', { name: /^Find by what matters to you/ });
  await entry.waitFor({ timeout: 5000 }).catch(() => errors.push('find: no entry on History'));
  await entry.click();
  await page.getByRole('heading', { level: 1, name: 'Find by what matters to you' }).waitFor({ timeout: 5000 }).catch(() => errors.push('find: screen did not open'));
  if (await page.locator('nav.tabbar').count()) errors.push('find: the tab bar shows on a full-screen page');
  await page.getByRole('button', { name: /^What the course says matters most/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('find: no starting points'));
  await page.waitForTimeout(600); // let the page transition finish
  await page.screenshot({ path: `${out}/find-start.png`, fullPage: true });
  // Every trait chip is a 44px toggle that says how many companies have it
  const chips = page.locator('.find-chip');
  if ((await chips.count()) !== 10) errors.push(`find: expected 10 trait chips, saw ${await chips.count()}`);
  for (const c of await chips.all()) {
    const b = await c.boundingBox();
    if (!b || b.height < 44) { errors.push('find: a trait chip is shorter than 44px'); break; }
    if ((await c.getAttribute('aria-pressed')) !== 'false') { errors.push('find: a chip starts pressed'); break; }
    if (!/, \d+ compan(y|ies)/.test(await c.innerText())) { errors.push('find: a chip does not say how many companies have it'); break; }
  }
  // A starting point picks its traits, lists matches best fit first, and keeps them in the address
  await page.getByRole('button', { name: /^What the course says matters most/ }).click();
  await page.waitForTimeout(400);
  if (!/#\/find\/highRoic,runway,owners$/.test(page.url())) errors.push(`find: address is ${page.url()}`);
  const pressed = await page.locator('.find-pick').count();
  if (pressed !== 3) errors.push(`find: the starting point shows ${pressed} picks, not 3`);
  if (await chips.count()) errors.push('find: every trait still shows above the results');
  { const b = await page.locator('.find-row').first().boundingBox(); if (!b || b.y + b.height > 844) errors.push(`find: the first company ends at ${Math.round(b?.y + b?.height)}px of 844`); else console.log(`  find: first company at ${Math.round(b.y)}–${Math.round(b.y + b.height)}px of 844`); }
  const head = await page.locator('#find-results-title').innerText();
  if (head !== '2 of 7 companies have all 3') errors.push(`find: headline reads "${head}"`);
  const lists = page.locator('.find-list');
  const all = await lists.first().locator('.avatar').allInnerTexts();
  if (all.join() !== 'NWND,QUIL') errors.push(`find: matches are ${all.join()} (want NWND,QUIL, best fit first)`);
  if (!(await page.getByRole('heading', { name: 'Close — missing one' }).count())) errors.push('find: no near misses');
  const close = lists.nth(1);
  if (!(await close.getByText('· Not proven yet').count())) errors.push('find: a near miss does not say what it misses');
  const rowName = await page.locator('.find-row').first().evaluate((el) => document.getElementById(el.getAttribute('aria-describedby') ?? '')?.textContent ?? '');
  if (!/^Has .+ and .+\.$/.test(rowName)) errors.push(`find: a row reads "${rowName}" to a screen reader`);
  if (!(await page.locator('#find-results-title').evaluate((el) => el === document.activeElement))) errors.push('find: a starting point does not move focus to the results');
  if (await page.locator('.find-tray').count()) errors.push('find: the picking bar shows on the results');
  const foot = await page.locator('.find .sell-note').innerText();
  if (!/not a reason to buy/.test(foot)) errors.push('find: no never-advice footnote');
  if (await page.locator('main').evaluate((el) => /\b(buy now|will rise|price target|guaranteed)\b/i.test(el.textContent ?? ''))) errors.push('find: advice-like words');
  await page.screenshot({ path: `${out}/find-results.png`, fullPage: true });
  // Taking a pick off updates the list and the address; a row opens its report, and Back returns to the same picks
  await page.getByRole('button', { name: 'Remove Founders own a lot' }).click();
  if (!/#\/find\/highRoic,runway$/.test(page.url())) errors.push(`find: after taking one off the address is ${page.url()}`);
  await page.locator('.find-row').first().click();
  await page.waitForURL(/#\/report\//, { timeout: 4000 }).catch(() => errors.push('find: a row does not open its report'));
  await page.goBack();
  await page.locator('.find-pick').first().waitFor();
  if ((await page.locator('.find-pick').count()) !== 2) errors.push('find: Back from a report lost your picks');
  // Picking by hand: after every tap a bar in view says who's left, no chip moves, and numbers say what a tap would leave
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.waitForTimeout(200);
  await page.locator('#find-traits').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  const tray = page.locator('.find-tray');
  if (await tray.count()) errors.push('find: the picking bar shows before the first pick');
  const chip = (t) => page.locator('.find-chip', { hasText: t });
  const spots = () => chips.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round).join(); }).join(' '));
  const spots0 = await spots();
  await chip('Earns a lot on its money').click();
  await chip('Long runway to grow').click();
  await page.waitForTimeout(300);
  if ((await spots()) !== spots0) errors.push('find: chips moved while picking');
  const two = await tray.innerText().catch(() => '');
  if (!/^2 of 7 companies have both\s+NWND and QUIL/.test(two)) errors.push(`find: after two picks the bar reads "${two}"`);
  { const b = await tray.boundingBox(); if (!b || b.y + b.height > 845) errors.push('find: the bar is out of sight while picking'); }
  { const b = await tray.getByRole('button').boundingBox(); if (!b || b.height < 44) errors.push('find: See them is shorter than 44px'); }
  if ((await chip('Founders own a lot').locator('.chip-count [aria-hidden]').innerText()) !== '2') errors.push('find: a trait does not say how many it would leave');
  if ((await chip('Hard to copy').locator('.chip-count [aria-hidden]').innerText()) !== '0') errors.push('find: a dead end is not shown as 0');
  await page.screenshot({ path: `${out}/find-picking.png` });
  await tray.getByRole('button', { name: 'See them' }).click();
  await page.waitForTimeout(300);
  if (!(await page.locator('#find-results-title').evaluate((el) => el === document.activeElement))) errors.push('find: See them does not move focus to the results');
  if (await page.evaluate(() => scrollY)) errors.push('find: See them does not start at the top');
  await page.screenshot({ path: `${out}/find-after-picking.png` });
  // Add or change: all the traits again, with yours pressed
  await page.getByRole('button', { name: 'Add or change' }).click();
  await page.waitForTimeout(200);
  if ((await page.locator('.find-chip[aria-pressed="true"]').count()) !== 2) errors.push('find: Add or change lost your picks');
  // What these mean: a real dialog with every trait
  await page.getByRole('button', { name: 'What these mean' }).click();
  const help = page.getByRole('dialog', { name: 'What these mean' });
  await help.waitFor({ timeout: 3000 }).catch(() => errors.push('find: "What these mean" does not open'));
  if ((await help.locator('dt').count()) !== 10) errors.push('find: the explainer does not cover every trait');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/find-help.png` });
  await page.keyboard.press('Escape');
  // Nothing matches: say so plainly, show the closest
  await page.goto(`${url}/#/find/moat,coffeeCan,easyBuy`);
  await page.getByRole('button', { name: 'Remove Hard to copy' }).waitFor({ timeout: 4000 }).catch(() => errors.push('find: opening #/find/<traits> did not pick them'));
  const none = await page.locator('#find-results-title').innerText();
  if (none !== 'No company has all 3 yet') errors.push(`find: no-match headline reads "${none}" at ${page.url()}`);
  if (!(await page.getByRole('heading', { name: 'Closest — each misses one' }).count())) errors.push('find: no-match does not show the closest');
  // …and which one to let go of, with a real count behind it
  const drop = page.locator('.find-drop');
  const dropText = await drop.innerText().catch(() => '');
  if (!/^Let go of “.+”\s+\d+ compan(y has|ies have) the rest$/.test(dropText)) errors.push(`find: the way out of a dead end reads "${dropText}"`);
  await page.waitForTimeout(500); // let the page transition finish
  await page.screenshot({ path: `${out}/find-none.png` });
  await drop.click().catch(() => {});
  await page.waitForTimeout(200);
  { const want = /(\d+) compan/.exec(dropText)?.[1]; const got = await page.locator('#find-results-title').innerText(); if (!got.startsWith(`${want} of 7`)) errors.push(`find: letting go promised ${want}, gave "${got}"`); }
  // Clear returns to the starting points; Escape closes the screen
  await page.getByRole('button', { name: 'Clear' }).click();
  if (!(await page.getByRole('heading', { name: 'Not sure where to start?' }).count())) errors.push('find: Clear does not bring back the starting points');
  // 320px: nothing spills sideways
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/find/highRoic,runway,owners,easyBuy`);
  await page.locator('.find-pick').first().waitFor();
  await page.waitForTimeout(400);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('find: scrolls sideways at 320px');
  const tall = await page.locator('.find-mark').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 44).length);
  if (tall) errors.push(`find: ${tall} trait marks are squeezed onto 3+ lines at 320px`);
  await page.screenshot({ path: `${out}/find-320.png`, fullPage: true });
  // M4 polish: 200% zoom on a 390px phone ≈ a 195px-wide layout — nothing spills sideways
  await page.setViewportSize({ width: 195, height: 422 });
  await page.waitForTimeout(300);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push(`find M4: scrolls sideways at 200% zoom (${await page.evaluate(() => [...document.querySelectorAll('.find *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map((e) => e.className || e.tagName).join(', '))})`);
  await page.getByRole('button', { name: 'Add or change' }).click();
  await page.waitForTimeout(300);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('find: picking scrolls sideways at 200% zoom');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(300);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('find: picking scrolls sideways at 320px');
  await page.screenshot({ path: `${out}/find-picking-320.png` });
  await page.locator('.find-tray').getByRole('button').click();
  await page.setViewportSize({ width: 390, height: 844 });
  // Only the headline is announced on a change (not the whole list)
  if (await page.locator('.find-results[aria-live]').count()) errors.push('find M4: the whole results list is a live region');
  const status = await page.locator('.find [role="status"]').innerText().catch(() => '');
  if (status !== (await page.locator('#find-results-title').innerText())) errors.push(`find M4: the status says "${status}", not the headline`);
  // Reduced motion: rows appear without the fade
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if ((await page.locator('.find-list li').first().evaluate((el) => getComputedStyle(el).animationName)) !== 'none') errors.push('find M4: rows still animate with reduced motion');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  { const d = await page.locator('.find-list li').first().evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000); if (d > 250) errors.push(`find M4: the row fade takes ${d}ms`); }
  // A starting point with no match says so in words, with a sentence for screen readers
  await page.getByRole('button', { name: 'Clear' }).click();
  const priceStart = page.getByRole('button', { name: /^Good business, sensible price/ });
  if ((await priceStart.locator('.find-preset-count [aria-hidden="true"]').innerText().catch(() => '')) !== 'None yet') errors.push('find M4: a starting point with no match shows a bare 0');
  if (!/No company has all of these yet/.test(await priceStart.innerText())) errors.push('find M4: the empty starting point has no sentence for screen readers');
  if (!/3 companies have all of these/.test(await page.getByRole('button', { name: /^Simple to buy/ }).innerText())) errors.push('find M4: a starting point count is not a sentence');
  // The explainer shows how to read the marks
  await page.getByRole('button', { name: /What these mean/ }).click();
  const legend = page.locator('.find-legend li');
  await legend.first().waitFor({ timeout: 3000 }).catch(() => errors.push('find M4: no legend for the marks'));
  if ((await legend.count()) !== 3) errors.push(`find M4: the legend has ${await legend.count()} rows, not 3`);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/find-legend.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  if (!/#\/find/.test(page.url())) errors.push('find M4: Escape in the explainer also left Find');
}

// Find M2: on the report — how it matches what you look for, and companies like this
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/today`);
  await page.evaluate(() => localStorage.removeItem('hb.find.lookFor'));
  await page.goto(`${url}/#/report/d4`);
  const card = page.locator('section.like');
  await card.waitFor({ timeout: 5000 }).catch(() => errors.push('find M2: no "Companies like this" on the report'));
  const pick = card.getByRole('link', { name: /^Pick what matters to you/ });
  if (!(await pick.count())) errors.push('find M2: with nothing picked, the report does not invite you to pick');
  else if (!/TIDE has 4 of the 10 traits/.test(await pick.innerText())) errors.push(`find M2: pick invite reads "${await pick.innerText()}"`);
  await card.locator('.like-row').first().waitFor({ timeout: 4000 }).catch(() => {});
  const tideLike = await card.locator('.like-row .avatar').allInnerTexts();
  if (tideLike.join() !== 'NWND,QUIL') errors.push(`find M2: TIDE's companies like this are ${tideLike.join()} (want NWND,QUIL)`);
  // Picks saved on Find show up on every report
  await page.goto(`${url}/#/find`);
  await page.getByRole('button', { name: /^What the course says matters most/ }).click();
  await page.locator('.find-save').getByRole('button', { name: 'Save' }).click();
  await page.waitForTimeout(300);
  await page.goto(`${url}/#/report/demo-nwnd`);
  await card.waitFor({ timeout: 5000 });
  const line = await card.locator('.like-match-line').innerText().catch(() => '');
  if (line !== 'Has all 3 things you look for') errors.push(`find M2: NWND's match reads "${line}"`);
  if ((await card.locator('.like-match .find-mark').count()) !== 3) errors.push('find M2: the match does not mark each trait you look for');
  await card.locator('.like-row').first().waitFor({ timeout: 4000 }).catch(() => {});
  const nwndLike = await card.locator('.like-row .avatar').allInnerTexts();
  if (nwndLike.join() !== 'QUIL,KORA,TIDE') errors.push(`find M2: NWND's companies like this are ${nwndLike.join()} (want QUIL,KORA,TIDE: most shared first)`);
  const first = card.locator('.like-row').first();
  const label = await first.getAttribute('aria-label');
  if (!/^QUIL, Quill Payments\. Shares 5 traits: .+ and .+\. 100× fit 5\.6, /.test(label ?? '')) errors.push(`find M2: a like row reads "${label}"`);
  for (const r of await card.locator('.like-row').all()) { const b = await r.boundingBox(); if (!b || b.height < 44) { errors.push('find M2: a like row is shorter than 44px'); break; } }
  if (!/and \d more$/.test(await first.locator('.like-row-shared').innerText())) errors.push('find M2: a long shared list is not shortened');
  const more = card.getByRole('link', { name: 'Find more like this' });
  if ((await more.getAttribute('href')) !== '#/find/profitable,safe,coffeeCan') errors.push(`find M2: Find more like this goes to ${await more.getAttribute('href')}`);
  if (!/not a reason to buy/.test(await card.locator('.like-note').innerText())) errors.push('find M2: no never-advice note');
  await page.waitForTimeout(600); // the report settles (it may re-render once the list arrives)
  await card.evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => {});
  await page.waitForTimeout(400);
  await card.screenshot({ path: `${out}/find-report-like.png` });
  // A partial match says how many, and the change link keeps your picks
  await page.goto(`${url}/#/report/d4`); // demo: TIDE has full research
  await page.getByRole('heading', { level: 1, name: 'TIDE' }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(300);
  const tide = await card.locator('.like-match-line').innerText({ timeout: 5000 }).catch(() => '');
  if (tide !== 'Has 1 of the 3 things you look for') errors.push(`find M2: TIDE's match reads "${tide}"`);
  if ((await card.getByRole('link', { name: /Change what you look for/ }).getAttribute('href')) !== '#/find/highRoic,runway,owners') errors.push('find M2: "Change what you look for" loses your picks');
  if (!(await card.locator('.like-match .find-mark.tone-ok, .like-match .find-mark.tone-bad').count())) errors.push('find M2: a missing trait is not marked');
  await page.waitForTimeout(600); // the report settles (it may re-render once the list arrives)
  await card.evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => {});
  await page.waitForTimeout(400);
  await card.screenshot({ path: `${out}/find-report-partial.png` });
  // A like row opens that report; Find more like this opens Find with those picks pressed
  await card.locator('.like-row').first().click();
  await page.waitForURL(/#\/report\/demo-nwnd/, { timeout: 4000 }).catch(() => errors.push(`find M2: a like row does not open its report (${page.url()})`));
  await card.getByRole('link', { name: 'Find more like this' }).click();
  await page.locator('.find-pick').first().waitFor({ timeout: 4000 }).catch(() => errors.push('find M2: Find more like this does not open Find'));
  if ((await page.locator('.find-pick').count()) !== 3) errors.push('find M2: Find more like this did not press its 3 traits');
  // 320px: the card fits
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${url}/#/report/demo-nwnd`);
  await card.waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('find M2: the report scrolls sideways at 320px');
  await page.setViewportSize({ width: 390, height: 844 });
}

// Find M3: "What you look for" is saved on purpose, offered on Find, and shown on Today's pick
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/today`);
  await page.evaluate(() => localStorage.removeItem('hb.find.lookFor'));
  await page.reload(); // a hash change keeps the page (and its in-memory copy); start clean
  await page.locator('.pick-wrap').waitFor({ timeout: 5000 });
  if (await page.locator('.pick-match').count()) errors.push('find M3: Today shows a match before you chose anything');
  // Exploring never changes it: a starting point offers to save, and nothing is saved until you do
  await page.goto(`${url}/#/find`);
  if (await page.locator('#find-mine').count()) errors.push('find M3: "Yours" shows before anything is saved');
  await page.getByRole('button', { name: /^What the course says matters most/ }).click();
  const bar = page.locator('.find-save');
  await bar.waitFor({ timeout: 4000 }).catch(() => errors.push('find M3: no save bar with picks'));
  if (!/Look for these on every report\?/.test(await bar.innerText())) errors.push(`find M3: first save bar reads "${await bar.innerText()}"`);
  if (JSON.parse(await page.evaluate(() => localStorage.getItem('hb.find.lookFor') ?? 'null'))?.traits?.length) errors.push('find M3: picking a starting point saved it without asking');
  const save = bar.getByRole('button', { name: 'Save' });
  { const b = await save.boundingBox(); if (!b || b.height < 44) errors.push('find M3: Save is shorter than 44px'); }
  await bar.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/find-save-offer.png` });
  await save.click();
  if (!/Saved as what you look for/.test(await bar.innerText())) errors.push(`find M3: after saving the bar reads "${await bar.innerText()}"`);
  if (!(await bar.getByRole('button', { name: 'Stop using' }).count())) errors.push('find M3: no way to stop using what you look for');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/find-saved.png` });
  { const b = await bar.getByRole('button', { name: 'Stop using' }).boundingBox(); if (!b || b.height < 44) errors.push('find M4: Stop using is shorter than 44px'); }
  // Another starting point asks before replacing it, and says what it would replace
  await page.getByRole('button', { name: 'Clear' }).click();
  const mineBtn = page.getByRole('button', { name: /^What you look for/ });
  await mineBtn.waitFor({ timeout: 3000 }).catch(() => errors.push('find M3: "Yours" missing once saved'));
  if (!/Earns a lot on its money, Long runway to grow and Founders own a lot/.test(await mineBtn.innerText().catch(() => ''))) errors.push(`find M3: "Yours" reads "${await mineBtn.innerText().catch(() => '')}"`);
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/find-yours.png` });
  await page.getByRole('button', { name: /^Simple to buy/ }).click();
  if (!/Make these what you look for\?[\s\S]*Instead of Earns a lot on its money/.test(await bar.innerText())) errors.push(`find M3: replacing reads "${await bar.innerText()}"`);
  // Today's pick says how it matches what you saved (not what you were just exploring)
  await page.goto(`${url}/#/today`);
  const pm = page.locator('.pick-match');
  await pm.waitFor({ timeout: 5000 }).catch(() => errors.push('find M3: Today does not say how the pick matches'));
  const pmLine = await pm.locator('.pick-match-line').innerText().catch(() => '');
  if (!/^Has (all 3|\d of the 3) things you look for/.test(pmLine)) errors.push(`find M3: Today's match reads "${pmLine}"`);
  if ((await pm.locator('.find-mark').count()) !== 3) errors.push('find M3: Today does not mark each trait you look for');
  if (!/^Has /.test(await pm.locator('.sr-only').innerText().catch(() => ''))) errors.push('find M3: Today\'s match has no sentence for screen readers');
  await page.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
  await pm.evaluate((el) => el.closest('.pick-wrap')?.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(400);
  await page.locator('.pick-wrap').screenshot({ path: `${out}/find-today.png` });
  // It survives a reload, and "Stop using" takes it off Today
  await page.reload();
  await pm.waitFor({ timeout: 5000 }).catch(() => errors.push('find M3: what you look for is lost on reload'));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(300);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('find M3: Today scrolls sideways at 320px');
  await page.goto(`${url}/#/find/highRoic,runway,owners`);
  await bar.waitFor({ timeout: 4000 });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('find M3: Find with the save bar scrolls sideways at 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  await bar.getByRole('button', { name: 'Stop using' }).click();
  await page.goto(`${url}/#/today`);
  await page.locator('.pick-wrap').waitFor({ timeout: 5000 });
  await page.waitForTimeout(300);
  if (await page.locator('.pick-match').count()) errors.push('find M3: Today still shows a match after "Stop using"');
}

// Listen M1: a stand-in voice (headless Chromium has none) that "reads" each sentence in a few hundred ms
{
  await page.addInitScript(() => {
    window.__spoken = [];
    const synth = {
      _cur: null, _t: null,
      speak(u) {
        this._cur = u; window.__spoken.push({ text: u.text, rate: u.rate, lang: u.lang });
        if (window.__mute) return;
        setTimeout(() => {
          if (this._cur !== u) return;
          u.onstart?.({});
          this._t = setTimeout(() => { if (this._cur !== u) return; this._cur = null; u.onend?.({}); }, window.__sentenceMs ?? 500);
        }, 10);
      },
      cancel() { const u = this._cur; this._cur = null; clearTimeout(this._t); if (u) u.onerror?.({ error: 'interrupted' }); },
      pause() {}, resume() {}, getVoices() { return window.__voices ?? []; }, addEventListener() {}, removeEventListener() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.reload(); // a new document, so the stand-in voice is in place
  const start = page.getByRole('button', { name: /^Listen to the research/ });
  await start.waitFor({ timeout: 5000 }).catch(() => errors.push('listen M1: no Listen button on the report'));
  if (!/^Listen\s+About \d+ min$/.test(await start.innerText().catch(() => ''))) errors.push(`listen M1: start button reads "${await start.innerText().catch(() => '')}"`);
  if (!/About \d+ min · the story, the fit/.test(await start.getAttribute('aria-label') ?? '')) errors.push('listen M1: the button does not say what it reads');
  if (((await start.boundingBox())?.height ?? 0) < 44) errors.push('listen M1: start button under 44px');
  await start.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await start.screenshot({ path: `${out}/listen-start.png` });
  await start.click();
  const player = page.getByRole('region', { name: /^Listening to / });
  await player.waitFor({ timeout: 3000 }).catch(() => errors.push('listen M1: the player does not open'));
  if (!/^1 of \d+ · In short/.test(await player.locator('.listen-where').innerText().catch(() => ''))) errors.push(`listen M1: player starts at "${await player.locator('.listen-where').innerText().catch(() => '')}"`);
  await page.waitForFunction(() => window.__spoken.length >= 3, null, { timeout: 5000 }).catch(() => errors.push('listen M1: does not move on to the next sentence'));
  const spoken = await page.evaluate(() => window.__spoken.map((s) => s.text));
  const cap = await player.locator('.listen-caption').innerText();
  if (!spoken.includes(cap)) errors.push(`listen M1: caption "${cap}" is not what's being read`);
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/listen-player.png` });
  // Next part → The story
  await player.getByRole('button', { name: 'Next part' }).click();
  await page.waitForTimeout(100);
  if (!/^2 of \d+ · The story/.test(await player.locator('.listen-where').innerText())) errors.push('listen M1: Next part does not go to The story');
  // Pause keeps quiet; speed applies on resume
  await player.getByRole('button', { name: 'Pause' }).click();
  const n = await page.evaluate(() => window.__spoken.length);
  await page.waitForTimeout(700);
  if ((await page.evaluate(() => window.__spoken.length)) !== n) errors.push('listen M1: keeps reading after Pause');
  if (!(await page.getByRole('button', { name: 'Resume listening' }).count())) errors.push('listen M1: start button does not offer Resume while paused');
  await player.getByRole('button', { name: /^Speed 1×/ }).click();
  if (!(await player.getByRole('button', { name: /^Speed 1\.25×/ }).count())) errors.push('listen M1: speed does not change to 1.25×');
  await player.getByRole('button', { name: 'Resume' }).click();
  await page.waitForTimeout(100);
  const last = await page.evaluate(() => window.__spoken.at(-1));
  if (last?.rate !== 1.25) errors.push(`listen M1: resumed at rate ${last?.rate}`);
  for (const b of await player.getByRole('button').all()) {
    const box = await b.boundingBox();
    if (box && (box.height < 44 || box.width < 44)) errors.push(`listen M1: "${await b.getAttribute('aria-label')}" is under 44px`);
  }
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('listen M1: report scrolls sideways with the player open');
  // Skip to the end → Finished, Play again; nothing read aloud has £/$/%/× left in it
  await page.evaluate(() => { window.__sentenceMs = 5; });
  for (let i = 0; i < 10 && !(await player.getByRole('button', { name: 'Play again' }).count()); i++) {
    await player.getByRole('button', { name: 'Next part' }).click().catch(() => {});
    await page.waitForTimeout(150);
  }
  if ((await player.locator('.listen-where').innerText()) !== 'Finished') errors.push('listen M1: does not say Finished at the end');
  await page.evaluate(() => { window.__sentenceMs = 500; });
  await player.getByRole('button', { name: 'Play again' }).click();
  await page.waitForFunction(() => window.__spoken.length > 0, null, { timeout: 2000 });
  await page.evaluate(() => { window.__sentenceMs = 1; });
  await page.waitForFunction(() => document.querySelector('.listen-where')?.textContent === 'Finished', null, { timeout: 15000 })
    .catch(() => errors.push('listen M1: does not read through to the end'));
  const all = await page.evaluate(() => window.__spoken.map((s) => s.text));
  const raw = all.filter((t) => /[£$€%×~]|\d[MBx]\b/.test(t));
  if (raw.length) errors.push(`listen M1: reads symbols aloud: "${raw[0]}"`);
  if (!all.some((t) => /not financial advice/.test(t))) errors.push('listen M1: never says it is not advice');
  await page.screenshot({ path: `${out}/listen-done.png` });
  // Stop closes the player
  await player.getByRole('button', { name: 'Stop listening' }).click();
  if (await page.locator('.listen-player').count()) errors.push('listen M1: Stop does not close the player');
  // A voice that never starts → says so, with Try again
  await page.evaluate(() => { window.__mute = true; window.__sentenceMs = 500; });
  await start.click();
  await player.getByText('Couldn’t start').waitFor({ timeout: 8000 }).catch(() => errors.push('listen M1: a silent voice is not reported'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/listen-error.png` });
  await page.evaluate(() => { window.__mute = false; });
  await player.getByRole('button', { name: 'Try again' }).click();
  await page.waitForTimeout(150);
  if (!(await player.getByRole('button', { name: 'Pause' }).count())) errors.push('listen M1: Try again does not start reading');
  // 320px with the player open
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(300);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('listen M1: scrolls sideways at 320px');
  await page.screenshot({ path: `${out}/listen-320.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  // Leaving the report stops the voice
  await page.goto(`${url}/#/today`);
  await page.waitForTimeout(300);
  if (await page.evaluate(() => window.speechSynthesis._cur !== null)) errors.push('listen M1: keeps reading after leaving the report');
  if (await page.locator('.listen-player').count()) errors.push('listen M1: player stays after leaving the report');
}

// Listen M2: Today's pick, each deep dive, one voice at a time, and carry on from where you stopped (this device)
{
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { localStorage.removeItem('hb.listen.spots'); window.__sentenceMs = 500; window.__mute = false; });
  await page.goto(`${url}/#/today`);
  await page.reload();
  const todayStart = page.getByRole('button', { name: /^Listen to the research/ });
  await todayStart.waitFor({ timeout: 5000 }).catch(() => errors.push('listen M2: no Listen button on Today’s pick'));
  const inLink = await page.evaluate(() => !!document.querySelector('.pick-wrap a .listen-start'));
  if (inLink) errors.push('listen M2: Today’s Listen button sits inside the pick link');
  await todayStart.click();
  const player = page.getByRole('region', { name: /^Listening to NWND$/ });
  await player.waitFor({ timeout: 3000 }).catch(() => errors.push('listen M2: Today’s Listen does not open the player'));
  await player.getByRole('button', { name: 'Next part' }).click();
  await player.getByRole('button', { name: 'Next part' }).click();
  await page.waitForTimeout(150);
  const at = await player.locator('.listen-where').innerText();
  await player.getByRole('button', { name: 'Stop listening' }).click();
  const carry = page.getByRole('button', { name: /^Carry on listening from / });
  await carry.waitFor({ timeout: 2000 }).catch(() => errors.push('listen M2: Stop on Today does not offer Carry on listening'));
  const title = at.replace(/^\d+ of \d+ · /, '');
  if (!(await carry.innerText().catch(() => '')).includes(`From ${title}`)) errors.push(`listen M2: Carry on does not say "From ${title}"`);
  const over = page.getByRole('button', { name: 'Start over' });
  if (((await over.boundingBox())?.height ?? 0) < 44) errors.push('listen M2: Start over under 44px');
  await carry.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/listen-today.png` });
  // Kept on this device: after a reload, and on the report itself (one place for the pick and its report)
  await page.reload();
  await carry.waitFor({ timeout: 5000 }).catch(() => errors.push('listen M2: the place is lost on reload'));
  await page.goto(`${url}/#/report/demo-nwnd`);
  const reportCarry = page.getByRole('button', { name: /^Carry on listening from / });
  await reportCarry.waitFor({ timeout: 5000 }).catch(() => errors.push('listen M2: the report does not share the place from Today'));
  await reportCarry.click();
  await player.waitFor({ timeout: 3000 });
  if ((await player.locator('.listen-where').innerText()) !== at) errors.push(`listen M2: carried on at "${await player.locator('.listen-where').innerText()}", not "${at}"`);
  await player.getByRole('button', { name: 'Stop listening' }).click();
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.waitForTimeout(100);
  if (!/^1 of \d+ · In short/.test(await player.locator('.listen-where').innerText().catch(() => ''))) errors.push('listen M2: Start over does not start at In short');
  await player.getByRole('button', { name: 'Stop listening' }).click();
  if (await page.getByRole('button', { name: /^Carry on listening/ }).count()) errors.push('listen M2: offers Carry on after only a sentence');
  // Each deep dive: its own short listen; starting another player stops the first (one voice at a time)
  await page.goto(`${url}/#/report/d4/dives`);
  const dive = page.getByRole('button', { name: /^Listen to this dive/ }).first();
  await dive.waitFor({ timeout: 5000 }).catch(() => errors.push('listen M2: no Listen to this dive on the Deep dives tab'));
  if (!/^Listen to this dive\s+About \d+ min · (answer and findings|the short answer|what Claude (found|looked at))$/.test(await dive.innerText().catch(() => ''))) errors.push(`listen M2: dive button reads "${await dive.innerText().catch(() => '')}"`);
  if (((await dive.boundingBox())?.height ?? 0) < 44) errors.push('listen M2: dive button under 44px');
  const n0 = await page.evaluate(() => window.__spoken.length);
  await dive.click();
  const divePlayer = page.getByRole('region', { name: /^Listening to TIDE’s deep dive, day \d+$/ });
  await divePlayer.waitFor({ timeout: 3000 }).catch(() => errors.push('listen M2: the dive player does not open'));
  const first = await page.evaluate((n) => window.__spoken[n]?.text ?? '', n0);
  if (!/^A deep dive on .+, day \d+/.test(first)) errors.push(`listen M2: the dive starts with "${first}"`);
  if (!/^1 of \d+ · The question/.test(await divePlayer.locator('.listen-where').innerText().catch(() => ''))) errors.push('listen M2: the dive player does not start at The question');
  await page.locator('.listen-start.on').evaluate((el) => { el.closest('li')?.scrollIntoView({ block: 'start' }); scrollBy(0, -12); });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/listen-dive.png` });
  await page.getByRole('button', { name: /^Listen to the research/ }).click();
  await page.waitForTimeout(150);
  if ((await page.locator('.listen-player').count()) !== 1) errors.push(`listen M2: ${await page.locator('.listen-player').count()} players open at once`);
  if (!(await page.getByRole('region', { name: /^Listening to TIDE$/ }).count())) errors.push('listen M2: the report player did not take over from the dive');
  await page.getByRole('region', { name: /^Listening to TIDE$/ }).getByRole('button', { name: 'Stop listening' }).click();
  await page.waitForTimeout(100);
  if (await page.locator('main.screen.listening').count()) errors.push('listen M2: room for the player is kept after every player closed');
  // 320px: Carry on + Start over on Today fit
  await page.goto(`${url}/#/today`);
  await page.evaluate(() => localStorage.setItem('hb.listen.spots', JSON.stringify({ 'demo-nwnd': { part: 'bear', sentence: 1, at: Date.now() } })));
  await page.reload();
  await page.setViewportSize({ width: 320, height: 640 });
  await carry.waitFor({ timeout: 5000 }).catch(() => errors.push('listen M2: a saved place in storage is not offered'));
  await page.waitForTimeout(250);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('listen M2: Today scrolls sideways at 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.removeItem('hb.listen.spots'));

  // M3: "Show me" points out the line being read in the report (switching tab) while the voice carries on;
  // choose a voice; the lock screen names what's being read (Media Session).
  await page.goto(`${url}/#/history`);
  await page.evaluate(() => {
    localStorage.removeItem('hb.listen.voice');
    window.__sentenceMs = 700; window.__mute = false;
    window.__voices = [
      { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha', localService: true },
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true },
      { name: 'Zarvox', lang: 'en-US', voiceURI: 'zarvox', localService: true },
      { name: 'Thomas', lang: 'fr-FR', voiceURI: 'thomas', localService: true },
    ];
  });
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.getByRole('button', { name: /^Listen to the research/ }).click();
  const p3 = page.getByRole('region', { name: /^Listening to / });
  await p3.waitFor({ timeout: 3000 }).catch(() => errors.push('listen M3: the player does not open'));
  const showMe = p3.getByRole('button', { name: /^Show me/ });
  if (!(await showMe.count())) errors.push('listen M3: no Show me while reading the report');
  for (let i = 0; i < 6 && !/What could go wrong/.test(await p3.locator('.listen-where').innerText()); i++) {
    await p3.getByRole('button', { name: 'Next part' }).click();
    await page.waitForTimeout(80);
  }
  const atRisks = await page.evaluate(() => window.__spoken.length);
  await page.waitForFunction((n) => window.__spoken.length > n, atRisks, { timeout: 3000 })
    .catch(() => errors.push('listen M3: does not move past the first sentence of the risks'));
  if (((await showMe.boundingBox())?.height ?? 0) < 44) errors.push('listen M3: Show me under 44px');
  const before = await page.evaluate(() => window.__spoken.length);
  await showMe.click();
  await page.waitForTimeout(700);
  if ((await page.getByRole('tab', { name: 'Risks' }).getAttribute('aria-selected')) !== 'true') errors.push('listen M3: Show me does not switch to the Risks tab');
  const lit = await page.evaluate(() => {
    const el = document.querySelector('.spotlight');
    const pl = document.querySelector('.listen-player')?.getBoundingClientRect();
    if (!el || !pl) return null;
    const r = el.getBoundingClientRect();
    return { spot: el.getAttribute('data-spot'), visible: r.top >= 0 && r.top < pl.top - 20 };
  });
  if (!lit || !/^(bear|must|kill)(-\d+)?$/.test(lit.spot ?? '')) errors.push(`listen M3: Show me points at "${lit?.spot}" while reading the risks`);
  else if (!lit.visible) errors.push('listen M3: the pointed-out line is hidden under the player');
  await page.screenshot({ path: `${out}/listen-show.png` });
  await page.waitForFunction((n) => window.__spoken.length > n, before, { timeout: 3000 }).catch(() => errors.push('listen M3: the voice stops after Show me'));
  if (!(await p3.getByRole('button', { name: 'Pause' }).count())) errors.push('listen M3: no longer playing after Show me');
  // Lock screen: what's being read
  const meta = await page.evaluate(() => ('mediaSession' in navigator ? { title: navigator.mediaSession.metadata?.title ?? '', state: navigator.mediaSession.playbackState } : null));
  if (meta && !/^[A-Z]+ · What could go wrong$/.test(meta.title)) errors.push(`listen M3: lock-screen title is "${meta.title}"`);
  if (meta && meta.state !== 'playing') errors.push(`listen M3: lock-screen state is "${meta.state}"`);
  // Choose a voice
  const voiceBtn = p3.getByRole('button', { name: 'Choose a voice' });
  if (!(await voiceBtn.count())) errors.push('listen M3: no voice choice with two English voices');
  else {
    if (((await voiceBtn.boundingBox())?.height ?? 0) < 44) errors.push('listen M3: Voice under 44px');
    await voiceBtn.click();
    const dlg = page.getByRole('dialog', { name: 'Choose a voice' });
    await dlg.waitFor({ timeout: 2000 }).catch(() => errors.push('listen M3: the voice sheet does not open'));
    const names = await dlg.getByRole('radio').allInnerTexts();
    if (names.length !== 3 || !/usual voice/.test(names[0] ?? '') || names.some((n) => /Zarvox|Thomas/.test(n))) errors.push(`listen M3: voices offered: ${names.join(' | ')}`);
    if ((await dlg.getByRole('radio', { checked: true }).innerText().catch(() => '')).indexOf('usual') < 0) errors.push('listen M3: the phone’s usual voice is not chosen at first');
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/listen-voices.png` });
    const n0 = await page.evaluate(() => window.__spoken.length);
    await dlg.getByRole('radio', { name: /Daniel/ }).click();
    await page.waitForFunction((n) => window.__spoken.length > n, n0, { timeout: 2000 }).catch(() => {});
    const last = await page.evaluate(() => window.__spoken[window.__spoken.length - 1]);
    if (last?.lang !== 'en-GB') errors.push(`listen M3: picking Daniel reads in "${last?.lang}"`);
    if ((await page.evaluate(() => localStorage.getItem('hb.listen.voice'))) !== 'daniel') errors.push('listen M3: the chosen voice is not kept');
    await dlg.getByRole('button', { name: 'Done' }).click();
    if (!(await voiceBtn.evaluate((el) => el === document.activeElement))) errors.push('listen M3: focus does not return to Voice');
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(200);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('listen M3: scrolls sideways at 320px with Show me');
  const top = await page.evaluate(() => { const w = document.querySelector('.listen-where')?.getBoundingClientRect(); const s = document.querySelector('.listen-show')?.getBoundingClientRect(); return w && s ? w.right <= s.left + 1 : true; });
  if (!top) errors.push('listen M3: the part title runs into Show me at 320px');
  await page.screenshot({ path: `${out}/listen-show-320.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await p3.getByRole('button', { name: 'Stop listening' }).click();
  if (await page.evaluate(() => 'mediaSession' in navigator && navigator.mediaSession.metadata !== null)) errors.push('listen M3: lock-screen title stays after Stop');
  // Today's pick: nothing to point at from there
  await page.goto(`${url}/#/today`);
  await page.getByRole('button', { name: /^(Listen to the research|Carry on listening)/ }).first().click();
  await page.waitForTimeout(200);
  if (await page.getByRole('button', { name: /^Show me/ }).count()) errors.push('listen M3: Show me on Today, where there is no report to point at');
  await page.getByRole('button', { name: 'Stop listening' }).click().catch(() => {});
  await page.evaluate(() => { window.__voices = []; localStorage.removeItem('hb.listen.voice'); localStorage.removeItem('hb.listen.spots'); });
}


// Listen M4 polish: the caption reads along, focus comes back after Stop, it fits at 200% zoom, nothing hides under it
{
  await page.evaluate(() => { localStorage.removeItem('hb.listen.spots'); window.__sentenceMs = 6000; window.__mute = false; window.__spoken = []; });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/report/demo-nwnd`);
  const start4 = page.getByRole('button', { name: /^Listen to the research/ });
  await start4.click();
  const p4 = page.getByRole('region', { name: /^Listening to / });
  await p4.waitFor({ timeout: 3000 }).catch(() => errors.push('listen M4: the player does not open'));
  // Read-along: the word being said moves on with the voice (by time, as this stand-in voice gives no word events)
  await p4.getByRole('button', { name: 'Next part' }).click(); // The story: long sentences
  await page.waitForTimeout(200);
  const w0 = await p4.locator('.listen-caption .said').count();
  await page.waitForTimeout(2600);
  const w1 = await p4.locator('.listen-caption .said').count();
  if (!(w1 > w0)) errors.push(`listen M4: the caption does not follow the voice (${w0} → ${w1} words said)`);
  const inView = await page.evaluate(() => {
    const cap = document.querySelector('.listen-caption')?.getBoundingClientRect();
    const now = document.querySelector('.listen-caption .now')?.getBoundingClientRect();
    return cap && now ? now.top >= cap.top - 1 && now.bottom <= cap.bottom + 1 : false;
  });
  if (!inView) errors.push('listen M4: the word being read is scrolled out of the caption');
  const capText = await p4.locator('.listen-caption').innerText();
  const said = await page.evaluate(() => window.__spoken[window.__spoken.length - 1]?.text ?? '');
  if (capText.replace(/\s+/g, ' ').trim() !== said.trim()) errors.push('listen M4: the read-along caption is not the sentence being read');
  // The screen keeps exactly the player's room under its content
  const room = await page.evaluate(() => {
    const pl = document.querySelector('.listen-player')?.getBoundingClientRect().height ?? 0;
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--listen-h')) || 0;
    return { pl: Math.ceil(pl), v };
  });
  if (Math.abs(room.pl - room.v) > 2) errors.push(`listen M4: room under the screen (${room.v}px) is not the player's height (${room.pl}px)`);
  await page.screenshot({ path: `${out}/listen-readalong.png` });
  // Stop: focus goes back to the button that started it
  await p4.getByRole('button', { name: 'Stop listening' }).click();
  const back = await page.evaluate(() => document.activeElement?.classList.contains('listen-start') ?? false);
  if (!back) errors.push('listen M4: focus is lost after Stop');
  if (await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--listen-h').trim())) errors.push('listen M4: room is kept after the player closes');
  // 200% zoom on a 390px phone ≈ 195px wide: every control inside the player, nothing under 44px, title readable
  await page.evaluate(() => { window.__voices = [
    { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha', localService: true },
    { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true }]; });
  await page.setViewportSize({ width: 195, height: 422 });
  await page.goto(`${url}/#/today`); // leave the report so its player looks for voices again
  await page.waitForTimeout(200);
  await page.goto(`${url}/#/report/demo-nwnd`);
  await page.getByRole('button', { name: /^(Listen to the research|Carry on listening)/ }).first().click();
  await p4.waitFor({ timeout: 3000 });
  await page.waitForTimeout(300);
  const fit = await page.evaluate(() => {
    const pl = document.querySelector('.listen-player').getBoundingClientRect();
    const bad = [];
    for (const b of document.querySelectorAll('.listen-player button')) {
      const r = b.getBoundingClientRect();
      if (r.left < pl.left - 1 || r.right > pl.right + 1) bad.push(`${b.getAttribute('aria-label') ?? b.textContent} spills out`);
      if (r.width < 44 || r.height < 44) bad.push(`${b.getAttribute('aria-label') ?? b.textContent} is ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    const where = document.querySelector('.listen-where');
    if (where && where.scrollWidth > where.clientWidth + 1) bad.push('the part title is cut off');
    if (pl.right > innerWidth + 1) bad.push('the player is wider than the screen');
    return bad;
  });
  for (const b of fit) errors.push(`listen M4 at 200% zoom: ${b}`);
  if (!(await p4.getByRole('button', { name: /^Show me/ }).count())) errors.push('listen M4: Show me loses its name at 200% zoom');
  if (!(await p4.getByRole('button', { name: 'Choose a voice' }).count())) errors.push('listen M4: no Voice at 200% zoom');
  await page.screenshot({ path: `${out}/listen-zoom.png` });
  await p4.getByRole('button', { name: 'Stop listening' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  // Money ranges are said once, at the end ("22 to 24 million pounds", never "22 pounds to 24 million")
  const slips = await page.evaluate(() => window.__spoken.map((s) => s.text).filter((t) => /\b(pounds|dollars|euros) to \d[\d.,]*(?! (pounds|dollars|euros|million|billion))/.test(t) || /\d\+/.test(t)));
  if (slips.length) errors.push(`listen M4: says money ranges oddly: "${slips[0]}"`);
  await page.evaluate(() => { window.__voices = []; localStorage.removeItem('hb.listen.spots'); window.__sentenceMs = 500; });
}

// Talk it over (Feature 15 M1): a balanced take to send to someone you trust
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  await ctx.addInitScript((json) => { if (!sessionStorage.getItem('copied')) { for (const [k, v] of Object.entries(JSON.parse(json))) localStorage.setItem(k, v); sessionStorage.setItem('copied', '1'); } }, stored);
  const tp = await ctx.newPage();
  tp.on('pageerror', (e) => errors.push(`talk: ${e.message}`));
  await tp.goto(`${url}/#/report/demo-nwnd`);
  const open = tp.getByRole('button', { name: 'Talk it over' });
  await open.waitFor({ timeout: 5000 }).catch(() => errors.push('talk M1: no Talk it over button on the report'));
  if (((await open.boundingBox())?.height ?? 0) < 44) errors.push('talk M1: Talk it over button under 44px');
  await tp.screenshot({ path: `${out}/talk-report-header.png`, clip: { x: 0, y: 0, width: 390, height: 240 } });
  await open.click();
  const sheet = tp.getByRole('dialog', { name: 'Talk it over' });
  await sheet.waitFor({ timeout: 3000 }).catch(() => errors.push('talk M1: the sheet does not open'));
  const preview = sheet.locator('.talk-preview');
  const wins = await preview.locator('.talk-sides > div').first().locator('li').count();
  const loses = await preview.locator('.talk-sides > div').nth(1).locator('li').count();
  if (!wins || wins !== loses) errors.push(`talk M1: not balanced (${wins} reasons, ${loses} risks)`);
  const pv = await preview.innerText();
  if (!/not advice/.test(pv)) errors.push('talk M1: preview lacks the not-advice line');
  if (!/Researched by Claude on/.test(pv)) errors.push('talk M1: preview lacks the research date');
  if (!/What would worry you about this one\?/.test(pv)) errors.push('talk M1: default question missing');
  await tp.waitForTimeout(300);
  await tp.screenshot({ path: `${out}/talk-sheet.png` });
  // Your line shows first, quoted; un-picking the question drops it
  await sheet.getByLabel(/Your line/).fill('The founder owns a lot and there is no debt');
  await sheet.getByRole('button', { name: 'What would worry you?' }).click();
  const pv2 = await preview.innerText();
  if (!/^What they’ll get\s*“The founder owns a lot and there is no debt”/i.test(pv2)) errors.push(`talk M1: your line is not first: "${pv2.slice(0, 80)}"`);
  if (/worry you about this one/.test(pv2)) errors.push('talk M1: un-picking the question keeps it');
  await sheet.getByRole('button', { name: 'Does it add up?' }).click();
  await preview.scrollIntoViewIfNeeded();
  await tp.waitForTimeout(150);
  await preview.screenshot({ path: `${out}/talk-preview.png` });
  // Copy text: what's on the clipboard matches the preview
  await sheet.getByRole('button', { name: /Copy text/ }).click();
  const clip = await tp.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  if (!clip.startsWith('“The founder owns a lot and there is no debt”')) errors.push(`talk M1: copied text starts "${clip.slice(0, 60)}"`);
  if (!/Why it could go wrong:/.test(clip) || !/too good to be true/.test(clip) || !/not advice/.test(clip)) errors.push('talk M1: copied text is missing a part');
  // Share (where the phone offers it): the native sheet gets the same text
  await tp.evaluate(() => { navigator.share = async (d) => { window.__shared = d; }; });
  await tp.keyboard.press('Escape');
  await open.click();
  await sheet.getByRole('button', { name: /^Share$/ }).click().catch(() => errors.push('talk M1: no Share button when the phone can share'));
  const shared = await tp.evaluate(() => window.__shared ?? null);
  if (!shared?.text?.includes('Why it could win:')) errors.push('talk M1: Share does not send the take');
  if (await sheet.count() && await sheet.isVisible()) errors.push('talk M1: sheet stays open after sharing');
  if (!(await tp.evaluate(() => document.activeElement?.textContent?.includes('Talk it over')))) errors.push('talk M1: focus does not return to Talk it over');
  // 320px: nothing spills sideways
  await tp.setViewportSize({ width: 320, height: 700 });
  await open.click();
  await sheet.waitFor();
  const spill = await tp.evaluate(() => [...document.querySelectorAll('.sheet *')].some((el) => el.getBoundingClientRect().right > innerWidth + 1));
  if (spill) errors.push('talk M1: sheet spills at 320px');
  await ctx.close();
}

// Talk it over M2–M4: note what they said → it's there when you decide, in your file, and Today asks once
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
  const tp = await ctx.newPage();
  tp.on('pageerror', (e) => errors.push(`talk note: ${e.message}`));
  await tp.clock.install({ time: new Date() });
  await tp.addInitScript(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  const go = async (hash) => { await tp.evaluate((h) => { location.hash = h; }, hash); await settle(1600); };
  // In steps: a save, then the reload it sets off, each start their own (faked) timers
  const settle = async (ms = 900) => { for (let i = 0; i < 4; i++) { await tp.clock.runFor(ms / 4); await tp.waitForTimeout(60); } };
  const need = async (loc, why) => { const n = await loc.count(); if (!n) errors.push(`talk note: ${why}`); return n > 0; };
  await tp.goto(`${url}/#/today`);
  await settle(1500);
  const intro = tp.getByRole('button', { name: /^Skip/ });
  if (await intro.count()) { await intro.first().click(); await settle(); }

  // From Today: send first
  const first = tp.getByRole('button', { name: 'Talk it over with someone first' });
  if (await need(first, 'no way to talk it over from Today')) {
    if (((await first.boundingBox())?.height ?? 0) < 44) errors.push('talk note: Today button under 44px');
    await first.click();
    await settle();
    await tp.getByRole('dialog').getByRole('button', { name: /Copy text/ }).click();
    await settle();
    await tp.keyboard.press('Escape');
    await settle();
  }
  const wait = tp.locator('.talk-wait');
  if (!(await need(wait, 'sending does not leave a place for the answer'))) throw new Error(errors.join('\n'));
  await wait.scrollIntoViewIfNeeded();
  await tp.screenshot({ path: `${out}/talk-waiting.png` });

  // Another stock, sent from its report. Two days later Today asks about it (not about today's pick: its card already does)
  await go('#/report/d4');
  await tp.getByRole('button', { name: 'Talk it over' }).click();
  await settle();
  await tp.getByRole('dialog').getByRole('button', { name: /Copy text/ }).click();
  await settle();
  await tp.keyboard.press('Escape');
  await tp.clock.fastForward(2 * 864e5);
  await go('#/history');
  await go('#/today');
  const todayText = await tp.locator('main').innerText();
  if (/What did they say about NWND\?/.test(todayText)) errors.push('talk note: Today asks about its own pick twice');
  if (!/What did they say about TIDE\?/.test(todayText)) errors.push('talk note: Today does not mention the answer you are waiting for');
  // An answered tip leads first; once read, this moves up
  const tipLead = tp.getByRole('link', { name: /Read the answer/ });
  if (await tipLead.count()) { await tipLead.first().click(); await settle(1500); await go('#/today'); }
  const card = tp.getByRole('heading', { name: 'What did they say about TIDE?' });
  if (await need(card, 'Today does not ask two days later')) {
    await card.scrollIntoViewIfNeeded();
    await tp.screenshot({ path: `${out}/talk-today.png` });
  }

  // Note the answer from the report: how they felt is the only must
  await go('#/report/demo-nwnd');
  await tp.getByRole('button', { name: 'Note their answer' }).click();
  await settle();
  const note = tp.getByRole('dialog', { name: 'What they said about NWND' });
  await note.getByRole('button', { name: 'Save what they said' }).click();
  if (!(await note.getByRole('alert').count())) errors.push('talk note: saving without a feeling says nothing');
  await note.getByRole('button', { name: 'Parent', exact: true }).click();
  await note.getByRole('radio', { name: 'Had doubts' }).click();
  await note.getByLabel(/What did they say/).fill('What happens to them if trucking has a bad year?');
  await tp.screenshot({ path: `${out}/talk-note.png` });
  await tp.setViewportSize({ width: 320, height: 700 });
  if (await tp.evaluate(() => [...document.querySelectorAll('.sheet *')].some((el) => el.getBoundingClientRect().right > innerWidth + 1))) errors.push('talk note: sheet spills at 320px');
  await tp.setViewportSize({ width: 390, height: 844 });
  await note.getByRole('button', { name: 'Save what they said' }).click();
  await settle(1500);
  const ops = tp.getByRole('region', { name: 'Second opinions' });
  if (!/Your parent had doubts/.test(await ops.innerText().catch(() => ''))) errors.push('talk note: the answer is not next to your call');
  if (await wait.count()) errors.push('talk note: still waiting after the answer');
  await settle(3000);
  await ops.evaluate((el) => el.closest('section.card').scrollIntoView({ block: 'center' }));
  await tp.screenshot({ path: `${out}/talk-opinions.png` });
  if (!/You talked it over with your parent/.test(await tp.locator('.file').innerText().catch(() => ''))) errors.push('talk note: not in your file');

  // On the Add sheet, where it matters
  await tp.getByRole('button', { name: 'Add to my 10' }).click();
  await settle();
  const rem = tp.locator('.talk-reminder');
  if (await need(rem, 'the Add sheet does not show the doubt')) {
    if (!/Can you answer that/.test(await rem.innerText())) errors.push('talk note: a doubt has no nudge when buying');
    await rem.scrollIntoViewIfNeeded();
    await tp.screenshot({ path: `${out}/talk-decide.png` });
  }
  await tp.keyboard.press('Escape');

  // Edit, then delete
  await ops.getByRole('button', { name: /^Edit/ }).click();
  await settle();
  if ((await note.getByRole('radio', { name: 'Had doubts' }).getAttribute('aria-checked')) !== 'true') errors.push('talk note: editing does not start from what you saved');
  await note.getByRole('button', { name: 'Delete this note' }).click();
  await settle(1500);
  if (await ops.count()) errors.push('talk note: deleting leaves it on the report');

  // Asked in person: no sending needed
  await tp.getByRole('button', { name: 'Talk it over' }).click();
  await settle();
  await tp.getByRole('button', { name: 'Already asked? Note what they said' }).click();
  await settle();
  if (!(await tp.evaluate(() => document.activeElement?.closest('.sheet')))) errors.push('talk note: focus is lost when the sheet turns into the note');
  await need(note, 'no way to note an answer without sending');
  await ctx.close();
}

// The four kinds of day on Today: a new pick, a deep dive, nothing new, a brand-new account
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const dp = await ctx.newPage();
  dp.on('pageerror', (e) => errors.push(`day: ${e.message}`));
  await dp.goto(url);
  await dp.evaluate(() => {
    localStorage.setItem('hb.demo', 'true');
    localStorage.setItem('hb.introSeen', 'true');
    localStorage.setItem('hb.installDismissedAt', String(Date.now()));
  });
  const day = async (kind) => {
    await dp.evaluate((k) => sessionStorage.setItem('hb.demo.day', k), kind);
    await dp.goto(`${url}/#/today`);
    await dp.reload();
    await dp.waitForTimeout(900);
    if (await dp.getByRole('dialog', { name: 'What’s a 100-bagger?' }).count()) { await dp.keyboard.press('Escape'); await dp.waitForTimeout(400); }
  };
  // A slow machine may still be loading: wait for the words, then judge the screen as it is.
  const says = async (what, yes, no) => {
    let t = '';
    for (let i = 0; i < 20; i++) {
      t = await dp.locator('main').innerText();
      if (yes.every((r) => r.test(t)) && !no.some((r) => r.test(t))) return;
      await dp.waitForTimeout(250);
    }
    for (const r of yes) if (!r.test(t)) errors.push(`day (${what}): missing ${r}`);
    for (const r of no) if (r.test(t)) errors.push(`day (${what}): should not say ${r}`);
  };
  await day('');
  await says('pick', [/Today’s pick/], [/No new research|next research arrives|paused/]);
  await day('quiet');
  await says('quiet', [/Yesterday’s pick/, /No new research yet today|The next research arrives/], [/Today’s pick|first research/]);
  await dp.screenshot({ path: `${out}/day-quiet.png` });
  await day('new');
  // A new account's My 10: one row for all ten slots, not ten empty rows
  await dp.evaluate(() => { location.hash = '#/portfolio'; });
  await dp.getByRole('link', { name: /10 open slots.*one at a time/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('portfolio (new account): no single row for the ten open slots'));
  if (await dp.locator('section[aria-labelledby="health-head"]').count()) errors.push('portfolio (new account): a check-up of nothing');
  if (await dp.getByText('See past picks in History').count()) errors.push('portfolio (new account): offers past picks that don’t exist');
  await dp.waitForTimeout(700);
  await dp.screenshot({ path: `${out}/my10-new.png` });
  await dp.evaluate(() => { location.hash = '#/today'; });
  await dp.waitForTimeout(600);
  if (!(await dp.locator('.screen-head').getByRole('link', { name: 'Learn', exact: true }).count())) errors.push('day (new account): no way to Learn while you wait');
  await says('new', [/Welcome/, /Your first research arrives (tomorrow )?at \d/], [/Today’s pick|No new research/]);
  await dp.screenshot({ path: `${out}/day-new.png` });

  // Deep-dive day, then deciding on it: the dive stays, and it never turns into an empty account
  await day('');
  await dp.getByRole('button', { name: /keep researching/ }).click();
  await dp.waitForTimeout(500);
  await dp.getByRole('radio', { name: /Could a bigger rival crush it\?/ }).click();
  await dp.locator('.sheet').getByRole('button', { name: 'Ask Claude to dig in' }).click();
  await dp.waitForTimeout(700);
  await dp.getByRole('button', { name: /skip to tomorrow’s deep dive/ }).click();
  await dp.waitForTimeout(900);
  await says('dive', [/Today’s deep dive/, /New picks are paused while Claude digs into NWND/, /Your call on NWND/], [/first research|Today’s pick/]);
  if (/earlier picks?:.*NWND|deep dive on NWND|question on NWND/.test(await dp.locator('section.since').innerText().catch(() => ''))) errors.push('day (dive): the strip repeats the dive that leads Today');
  await dp.waitForTimeout(3000);
  await dp.evaluate(() => window.scrollTo(0, 0));
  await dp.screenshot({ path: `${out}/day-dive.png` });
  await dp.screenshot({ path: `${out}/day-dive-full.png`, fullPage: true });
  await dp.setViewportSize({ width: 320, height: 640 });
  if (await dp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('day (dive): spills at 320px');
  await dp.setViewportSize({ width: 390, height: 844 });
  await dp.getByRole('button', { name: 'Watchlist', exact: true }).click();
  await dp.waitForTimeout(500);
  await dp.locator('.sheet').getByRole('button', { name: 'Save to watchlist' }).click();
  await dp.waitForTimeout(3500);
  await says('dive, decided', [/Today’s deep dive/, /new picks are back tomorrow at \d/, /On your watchlist today/], [/first research|paused/]);
  await dp.evaluate(() => window.scrollTo(0, 0));
  await dp.screenshot({ path: `${out}/day-decided.png` });

  // Researching two stocks: a call on one must not promise new picks — the other still pauses them
  await day('');
  const dig = async () => {
    await dp.getByRole('button', { name: /keep researching/ }).click();
    await dp.getByRole('radio', { name: /let Claude choose/ }).click();
    await dp.locator('.sheet').getByRole('button', { name: 'Ask Claude to dig in' }).click();
    await dp.waitForTimeout(900);
  };
  await dp.evaluate(() => { location.hash = '#/report/d5'; });
  await dp.getByRole('button', { name: /keep researching/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('two digs: QUIL has no "keep researching"'));
  await dig();
  await dp.evaluate(() => { location.hash = '#/today'; });
  await dp.waitForTimeout(900);
  await says('pick, digging elsewhere', [/Today’s pick/, /This is the last new pick for now: Claude is digging into QUIL/], []);
  await dp.evaluate(() => window.scrollTo(0, 0));
  await dp.waitForTimeout(3000);
  await dp.screenshot({ path: `${out}/dig-elsewhere-today.png` });
  await dig();
  const two = dp.locator('.dig-pause');
  if (!/also researching QUIL, so new picks come back once you’ve decided on both/.test(await two.innerText().catch(() => ''))) errors.push(`two digs: Your call says "${await two.innerText().catch(() => '')}"`);
  await dp.waitForTimeout(3000);
  await two.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await dp.waitForTimeout(300);
  await dp.screenshot({ path: `${out}/dig-two.png` });
  await dp.getByRole('button', { name: 'Pass', exact: true }).click();
  await dp.waitForTimeout(500);
  if (!/New picks stay paused while Claude digs into QUIL/.test(await dp.locator('.sheet').innerText())) errors.push('two digs: the pass sheet does not say picks stay paused');
  await dp.screenshot({ path: `${out}/dig-two-pass.png` });
  await dp.locator('.sheet').getByRole('button', { name: 'Pass on it' }).click();
  await dp.getByText('Passed — new picks stay paused for QUIL').waitFor({ timeout: 3000 }).catch(() => errors.push('two digs: the toast promises a new pick, or says nothing'));
  await dp.setViewportSize({ width: 320, height: 640 });
  if (await dp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('two digs: spills at 320px');
  await ctx.close();
}

// Bad connection: a failed load says so and offers a retry — it never looks like an empty account
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const lp = await ctx.newPage();
  lp.on('pageerror', (e) => errors.push(`bad connection: ${e.message}`));
  await lp.goto(url);
  await lp.evaluate(() => {
    localStorage.setItem('hb.demo', 'true');
    localStorage.setItem('hb.introSeen', 'true');
    localStorage.setItem('hb.installDismissedAt', String(Date.now()));
  });
  const fail = (keys) => lp.evaluate((k) => sessionStorage.setItem('hb.demo.fail', k), keys);
  const open = async (hash) => { await lp.goto(`${url}/${hash}`); await lp.reload(); await lp.waitForTimeout(900); };
  const card = lp.locator('.load-error');
  await fail('today,reports,portfolio,report,settings');
  for (const [name, hash, title, lie] of [
    ['today', '#/today', 'Couldn’t load today’s research', /first research arrives|slots filled/],
    ['my10', '#/portfolio', 'Couldn’t load your 10', /open slot|\/10/],
    ['simulate', '#/simulate', 'Couldn’t load your stocks', /Once you add a stock/],
    ['history', '#/history', 'Couldn’t load your history', /No research yet|0 companies/],
    ['report', '#/report/demo-nwnd', 'Couldn’t load this research', /demo: made/],
    ['compare', '#/compare/demo-nwnd/demo-tide', 'Couldn’t load this comparison', /demo: made/],
    ['sell', '#/sell/1', 'Couldn’t load your 10', /empty now/],
    ['setup', '#/setup', 'Couldn’t load your filters', /demo: made/],
  ]) {
    await open(hash);
    const intro = lp.getByRole('dialog', { name: 'What’s a 100-bagger?' });
    if (await intro.count()) { await lp.keyboard.press('Escape'); await lp.waitForTimeout(400); }
    if (!(await card.getByRole('heading', { name: title }).count())) errors.push(`bad connection: ${name} doesn't say it couldn't load`);
    if (lie.test(await lp.locator('main').innerText())) errors.push(`bad connection: ${name} still looks empty`);
    await lp.screenshot({ path: `${out}/fail-${name}.png` });
  }
  // Try again: fails again → still there and tappable; works → the real screen
  await open('#/portfolio');
  const retry = card.getByRole('button', { name: 'Try again' });
  await retry.click();
  await lp.waitForTimeout(500);
  if (!(await retry.count())) errors.push('bad connection: a second failure leaves no Try again');
  await lp.setViewportSize({ width: 320, height: 640 });
  if (await lp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('bad connection: spills at 320px');
  await lp.setViewportSize({ width: 390, height: 844 });
  await fail('');
  await retry.click();
  await lp.waitForTimeout(700);
  if (await card.count() || !(await lp.getByText('6/10').count())) errors.push('bad connection: Try again does not bring My 10 back');

  // The Add sheet never offers a slot it can't check
  await fail('portfolio');
  await open('#/report/demo-nwnd');
  await lp.getByRole('button', { name: 'Add to my 10' }).click();
  await lp.waitForTimeout(700);
  const sheet = lp.locator('.sheet');
  if (!/Couldn’t load your 10/.test(await sheet.innerText()) || /left\)/.test(await sheet.innerText())) errors.push('bad connection: Add offers slots without knowing your 10');
  await lp.screenshot({ path: `${out}/fail-add.png` });

  // Offline: said once at the top, a save is refused in plain words, and stuck screens load by themselves after
  await fail('');
  await open('#/report/demo-nwnd');
  await ctx.setOffline(true);
  await lp.waitForTimeout(200);
  if (!/offline/.test(await lp.locator('.offline-pill').innerText().catch(() => ''))) errors.push('offline: nothing says so');
  await lp.getByRole('button', { name: 'Watchlist', exact: true }).click();
  await lp.waitForTimeout(500);
  await sheet.getByRole('button', { name: 'Save to watchlist' }).click();
  await lp.waitForTimeout(500);
  if (!/isn’t saved/.test(await lp.locator('.toast').innerText().catch(() => ''))) errors.push('offline: a save that did not happen is not said');
  if (!(await sheet.count())) errors.push('offline: the sheet closed as if it had saved');
  await lp.screenshot({ path: `${out}/offline-save.png` });
  await lp.keyboard.press('Escape');
  await fail('reports');
  await lp.evaluate(() => { location.hash = '#/history'; });
  await lp.waitForTimeout(700);
  await fail('');
  await ctx.setOffline(false);
  await lp.waitForTimeout(900);
  if (await card.count() || (await lp.locator('.offline-pill').count())) errors.push('offline: History does not load by itself once back online');
  await ctx.close();

  // The server doesn't answer when the app opens: that's not "sign-in is being set up"
  const down = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, serviceWorkers: 'block' });
  const dp = await down.newPage();
  dp.on('pageerror', (e) => errors.push(`server down: ${e.message}`));
  await dp.route('**/api/public/config', (r) => r.fulfill({ status: 503, body: 'restarting' }));
  await dp.goto(url);
  // The preview is built demo-first, so leave the demo to reach the sign-in path.
  await dp.evaluate(() => { localStorage.setItem('hb.introSeen', 'true'); location.hash = '#/setup'; });
  await dp.waitForTimeout(700);
  if (await dp.locator('.intro').count()) { await dp.keyboard.press('Escape'); await dp.waitForTimeout(400); }
  await dp.getByRole('button', { name: 'Leave demo' }).click();
  await dp.waitForTimeout(2500);
  if (!(await dp.getByRole('heading', { name: 'Couldn’t load the app' }).count())) errors.push('server down: the app does not say it could not load');
  if (/being set up/.test(await dp.locator('main').innerText())) errors.push('server down: claims sign-in is not set up');
  await dp.screenshot({ path: `${out}/fail-server.png` });
  await dp.unroute('**/api/public/config');
  await dp.route('**/api/public/config', (r) => r.fulfill({ json: { firebase: null, vapidPublicKey: null } }));
  await dp.getByRole('button', { name: 'Try again' }).click();
  await dp.waitForTimeout(900);
  if (!/being set up/.test(await dp.locator('main').innerText())) errors.push('server down: Try again does not recover');
  await down.close();
}

// A swap keeps your story: who leaves, an honest fit comparison, why in one tap — and the old stock's file has it all
{
  const sw = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const wp = await sw.newPage();
  wp.on('pageerror', (e) => errors.push(`swap: ${e.message}`));
  await wp.goto(url);
  await wp.evaluate(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  await wp.goto(`${url}/#/today`);
  await wp.reload();
  await wp.waitForTimeout(700);
  if (await wp.locator('.intro').count()) { await wp.keyboard.press('Escape'); await wp.waitForTimeout(400); }
  await wp.getByRole('button', { name: /Add to my 10/ }).first().click();
  const sheet = wp.getByRole('dialog', { name: 'Add NWND' });
  await sheet.getByRole('tab', { name: 'Replace a stock' }).click();
  await sheet.getByRole('heading', { name: 'PNTR leaves your 10' }).waitFor();
  await sheet.getByText('Suggested because Pointer Security has your weakest 100× fit.').waitFor();
  await sheet.getByText('NWND has the higher 100× fit: 7.4 against 4.7.').waitFor();
  await sheet.getByRole('button', { name: 'Choose another' }).click();
  await wp.waitForTimeout(200);
  await wp.screenshot({ path: `${out}/swap-choose.png` });
  await sheet.getByRole('button', { name: /TIDE/ }).click();
  await sheet.getByRole('heading', { name: 'TIDE leaves your 10' }).waitFor();
  await wp.waitForTimeout(200);
  if (!(await wp.evaluate(() => document.activeElement?.id === 'swap-head'))) errors.push('swap: focus does not land on the stock you chose');
  await sheet.getByText(/NWND has the lower 100× fit: 7\.4 against 8\.2/).waitFor();
  await sheet.getByText(/Every new port makes its data better/).waitFor();
  await wp.screenshot({ path: `${out}/swap-leaves.png` });
  await sheet.getByRole('button', { name: 'The price dropped a lot' }).click();
  await sheet.getByText(/A lower price alone doesn’t mean TIDE’s story broke/).waitFor();
  if ((await sheet.getByRole('link', { name: /Check TIDE’s story first/ }).getAttribute('href')) !== '#/sell/1') errors.push('swap: the story check link is wrong');
  await sheet.locator('.swap-hint').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await wp.waitForTimeout(200);
  await wp.screenshot({ path: `${out}/swap-why.png` });
  await wp.setViewportSize({ width: 320, height: 640 });
  if ((await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)) > 1) errors.push('swap: the sheet scrolls sideways at 320px');
  await wp.setViewportSize({ width: 390, height: 844 });
  await sheet.getByRole('button', { name: 'NWND looks stronger' }).click();
  await sheet.getByRole('button', { name: 'Swap TIDE for NWND' }).click();
  await wp.getByText('NWND took TIDE’s place in your 10').waitFor();
  await wp.evaluate(() => { location.hash = '#/report/d4/story'; });
  const file = wp.locator('.file');
  await file.getByText('You swapped it for NWND', { exact: true }).waitFor();
  await file.getByRole('button', { name: /Show all/ }).click();
  for (const t of ['It looked stronger.', /Every new port makes its data better/, 'You added it to your 10', 'You thought about selling — and kept it']) {
    if (!(await file.locator('.file-seen').getByText(t).count())) errors.push(`swap: the old stock's file lost "${t}"`);
  }
  await wp.waitForTimeout(3500); // the toast leaves
  const hide = await wp.addStyleTag({ content: '.tabbar, .demo-pill, .toast { visibility: hidden !important; }' });
  await file.screenshot({ path: `${out}/swap-file.png` });
  await hide.evaluate((el) => el.remove());
  await sw.close();
}

// Buying back a stock you sold: the Add sheet says why it left, and its file keeps both times
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const bp = await ctx.newPage();
  bp.on('pageerror', (e) => errors.push(`buy back: ${e.message}`));
  await bp.goto(url);
  await bp.evaluate(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  await bp.goto(`${url}/#/today`);
  await bp.reload();
  await bp.waitForTimeout(700);
  if (await bp.locator('.intro').count()) { await bp.keyboard.press('Escape'); await bp.waitForTimeout(400); }
  // First time buying: no reminder
  await bp.getByRole('button', { name: /Add to my 10/ }).first().click();
  const first = bp.getByRole('dialog', { name: 'Add NWND' });
  await first.getByRole('button', { name: 'Add to my 10' }).waitFor();
  if (await first.locator('.owned-before').count()) errors.push('buy back: a reminder on a stock you never owned');
  // TIDE leaves in a swap, with a reason
  await first.getByRole('tab', { name: 'Replace a stock' }).click();
  await first.getByRole('button', { name: 'Choose another' }).click();
  await first.getByRole('button', { name: /TIDE/ }).click();
  await first.getByRole('button', { name: 'The price dropped a lot' }).click();
  await first.getByRole('button', { name: 'Swap TIDE for NWND' }).click();
  await bp.getByText('NWND took TIDE’s place in your 10').waitFor();
  // …and comes back
  await bp.evaluate(() => { location.hash = '#/report/d4/story'; });
  await bp.getByRole('button', { name: 'Add to my 10' }).first().click();
  const again = bp.getByRole('dialog', { name: 'Add TIDE' });
  const card = again.locator('.owned-before');
  await card.getByText('You’ve owned TIDE before').waitFor();
  await card.getByText('You swapped it for NWND today, after 5 months.').waitFor().catch(async () => errors.push(`buy back: the reminder says "${await card.innerText()}"`));
  await card.getByText(/The price dropped a lot\./).waitFor();
  await card.getByText(/That was about the price/).waitFor();
  await bp.waitForTimeout(3500); // the toast leaves
  await bp.screenshot({ path: `${out}/buy-back-sheet.png` });
  await bp.setViewportSize({ width: 320, height: 640 });
  if ((await again.evaluate((el) => el.scrollWidth - el.clientWidth)) > 1) errors.push('buy back: the sheet scrolls sideways at 320px');
  await bp.setViewportSize({ width: 390, height: 844 });
  await again.getByLabel(/what’s different now/).fill('The debt is nearly paid off, and that was my worry.');
  await again.getByRole('button', { name: 'Add to my 10' }).click();
  await bp.getByRole('heading', { name: 'TIDE is back in your 10' }).waitFor();
  await bp.getByRole('button', { name: 'Done', exact: true }).click();
  const file = bp.locator('.file');
  await file.getByText('You bought it back', { exact: true }).waitFor();
  await file.getByRole('button', { name: /Show all/ }).click();
  for (const t of ['The debt is nearly paid off, and that was my worry.', 'You swapped it for NWND', 'The price dropped a lot.', 'You thought about selling — and kept it', 'You added it to your 10', /Every new port makes its data better/]) {
    if (!(await file.locator('.file-seen').getByText(t).count())) errors.push(`buy back: the file lost "${t}"`);
  }
  await bp.waitForTimeout(3500);
  const hide = await bp.addStyleTag({ content: '.tabbar, .demo-pill, .toast { visibility: hidden !important; }' });
  await file.screenshot({ path: `${out}/buy-back-file.png` });
  await hide.evaluate((el) => el.remove());
  await ctx.close();
}

// Research that wasn't picked for you: in History to read, never waiting on your call — until you make one
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const mp = await ctx.newPage();
  mp.on('pageerror', (e) => errors.push(`more ideas: ${e.message}`));
  await mp.goto(url);
  await mp.evaluate(() => {
    localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now()));
    sessionStorage.setItem('hb.demo.pile', 'others');
  });
  await mp.goto(`${url}/#/history`);
  await mp.reload();
  await mp.waitForTimeout(700);
  if (await mp.locator('.intro').count()) { await mp.keyboard.press('Escape'); await mp.waitForTimeout(400); }
  await mp.getByRole('link', { name: /1 earlier pick to decide on/ }).waitFor();
  await mp.screenshot({ path: `${out}/history-more-all.png` });
  await mp.getByRole('button', { name: /^Undecided/ }).click();
  if (await mp.locator('.history-item', { hasText: 'LUMA' }).count()) errors.push('more ideas: someone else’s pick is listed as undecided');
  await mp.getByRole('button', { name: /^More ideas/ }).click();
  await mp.getByText('No call needed', { exact: false }).waitFor();
  if (await mp.locator('.history-item').count() !== 2) errors.push('more ideas: should list 2 companies');
  if (await mp.getByRole('link', { name: /earlier picks? to decide on/ }).count()) errors.push('more ideas: the waiting card shows here too');
  if (await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('more ideas: scrolls sideways');
  await mp.waitForTimeout(300);
  await mp.screenshot({ path: `${out}/history-more.png` });
  await mp.locator('.history-item', { hasText: 'LUMA' }).click();
  await mp.getByRole('button', { name: 'Watchlist', exact: true }).click();
  await mp.getByRole('button', { name: 'Save to watchlist' }).click();
  await mp.getByText('On your watchlist today').waitFor();
  await mp.goto(`${url}/#/history`);
  await mp.locator('.history-item', { hasText: 'LUMA' }).getByText('Watchlist', { exact: true }).waitFor();
  await ctx.close();
}

// A long History (27 companies): yours first, the rest short; by what they do; and Back returns to your place
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const lp = await ctx.newPage();
  lp.on('pageerror', (e) => errors.push(`long history: ${e.message}`));
  await lp.goto(url);
  await lp.evaluate(() => {
    localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now()));
    sessionStorage.setItem('hb.demo.pile', 'many');
  });
  await lp.goto(`${url}/#/history`);
  await lp.reload();
  await lp.waitForTimeout(700);
  if (await lp.locator('.intro').count()) { await lp.keyboard.press('Escape'); await lp.waitForTimeout(400); }
  await lp.getByRole('heading', { name: /^The ones you chose/ }).waitFor();
  if (await lp.locator('.history-item').count() !== 27) errors.push('long history: not every company is listed');
  const bottom = (loc) => loc.evaluate((el) => Math.round(el.getBoundingClientRect().bottom + scrollY));
  const page1 = await lp.evaluate(() => document.documentElement.scrollHeight);
  const start = await lp.locator('.history-item').first().evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
  console.log(`  history, 27 companies: list from ${start}px to ${await bottom(lp.locator('.history-item').last())}px, page ${page1}px`);
  await lp.screenshot({ path: `${out}/history-long.png`, fullPage: true });

  // What's new or ready is above the list, in view without scrolling, and not said again under it
  const readyCard = lp.locator('.history-ready');
  const readyTexts = await readyCard.locator('.history-ready-text').allInnerTexts();
  if (readyTexts.length !== 3 || readyTexts[0] !== 'Answer on Zephyr Hydrogen' || !/earlier picks? to decide on$/.test(readyTexts[1]) || !/calls? to look back on$/.test(readyTexts[2])) errors.push(`long history: ready rows are ${readyTexts.join(' | ')}`);
  const readyEnd = await bottom(readyCard);
  console.log(`  history, ready card ends at ${readyEnd}px of 844`);
  if (readyEnd > 360) errors.push(`long history: what's ready ends at ${readyEnd}px`);
  for (const h of await readyCard.locator('a').evaluateAll((as) => as.map((el) => el.getBoundingClientRect().height))) if (h < 44) errors.push(`long history: a ready row is ${h}px tall`);
  if (await lp.getByRole('link', { name: /^Look back on your calls/ }).count()) errors.push('long history: the look-back is above and under the list');
  if (/new answer/.test(await lp.getByRole('link', { name: /^Your tips/ }).innerText().catch(() => ''))) errors.push('long history: the new answer is above and under the list');
  await lp.screenshot({ path: `${out}/history-ready.png` });
  await lp.setViewportSize({ width: 320, height: 640 });
  if (await lp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('long history: ready card scrolls sideways at 320px');
  await lp.waitForTimeout(150);
  await lp.screenshot({ path: `${out}/history-ready-320.png` });
  await lp.setViewportSize({ width: 390, height: 844 });
  // Tips that load late go under the list: it never jumps down
  await lp.evaluate(() => sessionStorage.setItem('hb.demo.slow', 'tips'));
  await lp.reload();
  const firstRow = lp.locator('.history-item').first();
  await firstRow.waitFor();
  const topBefore = await firstRow.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await lp.getByRole('link', { name: /^Your tips.*1 new answer/ }).waitFor({ timeout: 5000 }).catch(() => errors.push('long history: a late tip answer is not shown under the list'));
  const topAfter = await firstRow.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  if (topAfter !== topBefore) errors.push(`long history: the list moved from ${topBefore}px to ${topAfter}px when tips loaded late`);
  await lp.evaluate(() => sessionStorage.removeItem('hb.demo.slow'));
  await lp.reload();
  await readyCard.waitFor();
  // The answer opens in one tap; once read it leaves the card
  await readyCard.getByRole('link', { name: /Zephyr Hydrogen/ }).click();
  await lp.waitForFunction(() => location.hash.startsWith('#/tips/'));
  await lp.waitForTimeout(600);
  await lp.evaluate(() => { location.hash = '#/history'; });
  await lp.locator('.history-item').first().waitFor();
  await lp.waitForTimeout(700);
  if (await readyCard.getByText('Zephyr Hydrogen').count()) errors.push('long history: an answer you read is still listed as ready');

  // What they do: every group within one screen, a company two taps away
  await lp.getByRole('tab', { name: 'What they do' }).click();
  const folds = lp.locator('.history-fold');
  const end = await bottom(folds.last());
  console.log(`  history by what they do: ${await folds.count()} groups end at ${end}px of 844`);
  if (end > 2 * 844) errors.push(`long history: the groups end at ${end}px, past two screens`);
  if (await lp.locator('.history-item').count()) errors.push('long history: groups should start closed');
  await lp.getByRole('button', { name: /^Money and payments/ }).click();
  await lp.locator('.history-item', { hasText: 'Quill Payments' }).waitFor();
  await lp.waitForTimeout(300);
  await lp.screenshot({ path: `${out}/history-kinds.png` });

  // Read one, come back: same view, same place
  await lp.locator('.history-item', { hasText: 'Quill Payments' }).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await lp.waitForTimeout(100);
  const was = await lp.evaluate(() => scrollY);
  await lp.locator('.history-item', { hasText: 'Quill Payments' }).click();
  await lp.getByRole('button', { name: 'Back' }).click();
  await lp.locator('.history-item', { hasText: 'Quill Payments' }).waitFor({ timeout: 5000 }).catch(() => errors.push('long history: Back lost the open group'));
  await lp.waitForTimeout(300);
  const now = await lp.evaluate(() => scrollY);
  if (!was || Math.abs(now - was) > 4) errors.push(`long history: Back landed at ${now}px, was at ${was}px`);
  // The same after a call in the report, when the list has to load again
  await lp.locator('.history-item', { hasText: 'Quill Payments' }).click();
  await lp.getByRole('button', { name: 'Watchlist', exact: true }).click();
  await lp.getByRole('button', { name: 'Save to watchlist' }).click();
  await lp.getByText('On your watchlist today').waitFor();
  await lp.getByRole('button', { name: 'Back' }).click();
  await lp.locator('.history-item', { hasText: 'Quill Payments' }).getByText('Watchlist', { exact: true }).waitFor({ timeout: 5000 }).catch(() => errors.push('long history: after a call, Back lost the open group'));
  await lp.waitForTimeout(300);
  const after = await lp.evaluate(() => scrollY);
  if (Math.abs(after - was) > 60) errors.push(`long history: after a call, Back landed at ${after}px, was at ${was}px`);
  // The tab bar opens it fresh
  await lp.getByRole('link', { name: 'Today', exact: true }).click();
  await lp.getByRole('link', { name: 'History', exact: true }).click();
  await lp.getByRole('tab', { name: 'Newest', selected: true }).waitFor({ timeout: 5000 }).catch(() => errors.push('long history: the tab bar should open it fresh'));
  if (await lp.evaluate(() => scrollY)) errors.push('long history: the tab bar should open it at the top');

  // Best fit has a heading per band; a search says how many it found
  await lp.getByRole('tab', { name: 'Best fit' }).click();
  await lp.getByRole('heading', { name: /^Partial fit/ }).waitFor();
  await lp.waitForTimeout(200);
  await lp.screenshot({ path: `${out}/history-bands.png` });
  await lp.getByLabel('Search').fill('software');
  await lp.getByText(/companies match “software”/).waitFor();
  const hit = await lp.locator('.history-item').first().evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
  console.log(`  history search: first result at ${hit}px`);
  if (hit > 480) errors.push(`long history: the first search result starts at ${hit}px, behind the keyboard`);
  await lp.waitForTimeout(3000);
  await lp.waitForTimeout(200);
  await lp.screenshot({ path: `${out}/history-search.png` });
  await lp.getByLabel('Search').fill('');
  await lp.getByRole('tab', { name: 'Newest' }).click();
  await lp.setViewportSize({ width: 320, height: 640 });
  await lp.waitForTimeout(300);
  if (await lp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('long history: scrolls sideways at 320px');
  await lp.screenshot({ path: `${out}/history-long-320.png`, fullPage: true });
  await ctx.close();
}

// Picks waiting on your call: one after another, with a reason if you like, the full report and back, and an honest end
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const up = await ctx.newPage();
  up.on('pageerror', (e) => errors.push(`undecided: ${e.message}`));
  await up.goto(url);
  await up.evaluate(() => {
    localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now()));
    sessionStorage.setItem('hb.demo.pile', '1');
  });
  await up.goto(`${url}/#/history`);
  await up.reload();
  await up.waitForTimeout(700);
  if (await up.locator('.intro').count()) { await up.keyboard.press('Escape'); await up.waitForTimeout(400); }
  await up.getByRole('link', { name: /3 earlier picks to decide on/ }).click();
  // Best fit first, both sides shown
  const title = (name) => up.getByRole('heading', { level: 1, name });
  await title('Lumen Water Testing').waitFor();
  await up.getByText('Your call · 1 of 3').waitFor();
  await up.getByText('Towns must test their water by law', { exact: false }).waitFor();
  await up.getByText('One supplier makes the key sensor', { exact: false }).waitFor();
  if (await up.locator('.tabbar').count()) errors.push('undecided: tab bar shown');
  await up.waitForTimeout(300);
  // All four calls, the same size, on the first screen with both sides of the case above them
  const calls = up.getByRole('group', { name: 'Your call on LUMA' });
  if ((await calls.getByRole('button').allInnerTexts()).map((t) => t.trim()).join() !== 'Add to my 10,Dig deeper,Watchlist,Pass') errors.push('undecided: the four calls are not all on the page');
  const [caseEnd, callsBox] = [await up.locator('.undecided-points').boundingBox(), await calls.boundingBox()];
  if (caseEnd.y + caseEnd.height > callsBox.y || callsBox.y + callsBox.height > 664) errors.push(`undecided: the case ends at ${caseEnd.y + caseEnd.height}px, the calls span ${callsBox.y}–${callsBox.y + callsBox.height}px of 664`);
  await up.screenshot({ path: `${out}/undecided-pick.png` });
  await up.getByRole('button', { name: 'Pass', exact: true }).click();
  const sheet = up.getByRole('dialog', { name: 'Pass on LUMA' });
  await sheet.getByRole('button', { name: 'Too risky for me' }).click();
  if (/tomorrow/i.test(await sheet.innerText())) errors.push('undecided: an old pick talks about tomorrow’s new one');
  await up.waitForTimeout(300);
  if (!(await sheet.getByRole('button', { name: 'Pass on it' }).evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight))) errors.push('undecided: the button to confirm is below the fold');
  await up.screenshot({ path: `${out}/undecided-why.png` });
  await sheet.getByRole('button', { name: 'Pass on it' }).click();
  await title('Quill Payments').waitFor();
  await up.waitForTimeout(200);
  if ((await up.evaluate(() => document.activeElement?.tagName)) !== 'H1') errors.push('undecided: focus does not follow to the next pick');
  // The full report and back: the same pick
  await up.getByRole('link', { name: /Read the full report/ }).click();
  await title('QUIL').waitFor();
  await up.getByRole('button', { name: 'Back', exact: true }).click();
  await title('Quill Payments').waitFor();
  await up.getByText('Your call · 2 of 3').waitFor();
  // …and a call made in the report counts
  await up.getByRole('link', { name: /Read the full report/ }).click();
  await title('QUIL').waitFor();
  await up.getByRole('button', { name: 'Watchlist', exact: true }).click();
  await up.getByRole('button', { name: 'Save to watchlist' }).click();
  await up.getByText('On your watchlist today').waitFor();
  await up.getByRole('button', { name: 'Back', exact: true }).click();
  // The last one has no full research here: it says so, and you can still leave it
  await title('Fernway Garden Tools').waitFor();
  await up.getByText(/couldn’t load/).waitFor();
  for (const name of ['Add to my 10', 'Dig deeper']) if (await up.getByRole('button', { name }).isEnabled()) errors.push(`undecided: ${name} is offered without the research it needs`);
  if (await up.getByRole('button', { name: 'Try again' }).count()) errors.push('undecided: offers to load research that doesn’t exist again');
  await up.setViewportSize({ width: 320, height: 640 });
  if (await up.locator('.undecided-calls .btn').evaluateAll((els) => els.some((el) => el.scrollWidth > el.clientWidth + 1))) errors.push('undecided: a call does not fit its button at 320px');
  if (await up.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('undecided: scrolls sideways at 320px');
  await up.waitForTimeout(200);
  await up.screenshot({ path: `${out}/undecided-320.png` });
  await up.setViewportSize({ width: 390, height: 664 });
  await up.getByRole('button', { name: 'Leave it for later' }).click();
  await title('2 calls made').waitFor();
  await up.getByText(/1 pick is still waiting/).waitFor();
  const chips = (await up.locator('.lookback-list .chip').allInnerTexts()).join();
  if (chips !== 'Passed,Watchlist,Left for later') errors.push(`undecided: the round ends with ${chips}`);
  if (await up.getByRole('button', { name: 'Keep going' }).count()) errors.push('undecided: offers the pick you just left again');
  await up.waitForTimeout(300);
  await up.screenshot({ path: `${out}/undecided-done.png` });
  await up.getByRole('link', { name: 'Done', exact: true }).click();
  await up.getByRole('link', { name: /1 earlier pick to decide on/ }).waitFor();
  await up.getByRole('button', { name: /^Passed/ }).click();
  await up.locator('.history-item', { hasText: 'LUMA' }).getByText('Too risky for me.').waitFor();
  await up.waitForTimeout(300);
  await up.screenshot({ path: `${out}/undecided-history.png` });
  await up.getByRole('button', { name: /^All/ }).click();
  // Offline, a call isn't lost quietly: the sheet stays with your words
  await up.getByRole('link', { name: /1 earlier pick/ }).click();
  await title('Fernway Garden Tools').waitFor();
  await ctx.setOffline(true);
  await up.getByRole('button', { name: 'Pass', exact: true }).click();
  await up.getByRole('button', { name: 'Pass on it' }).click();
  await up.getByText(/isn’t saved/).waitFor();
  if (!(await up.getByRole('dialog').count())) errors.push('undecided: offline, the sheet closed as if it had saved');
  await ctx.setOffline(false);
  await up.getByRole('button', { name: 'Pass on it' }).click();
  await title('You’re all caught up').waitFor();
  await ctx.close();
}

// The same round, with the two calls that used to need the full report: adding one and having Claude dig deeper
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const up = await ctx.newPage();
  up.on('pageerror', (e) => errors.push(`undecided, all calls: ${e.message}`));
  await up.goto(url);
  await up.evaluate(() => {
    localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now()));
    sessionStorage.setItem('hb.demo.pile', '1');
  });
  await up.goto(`${url}/#/history`);
  await up.reload();
  const title = (name) => up.getByRole('heading', { level: 1, name });
  await up.waitForTimeout(700);
  if (await up.locator('.intro').count()) { await up.keyboard.press('Escape'); await up.waitForTimeout(400); }
  await up.getByRole('link', { name: /3 earlier picks to decide on/ }).click();
  await title('Lumen Water Testing').waitFor();
  // Closing the sheet without adding changes nothing
  await up.getByRole('button', { name: 'Add to my 10' }).click();
  await up.getByRole('dialog', { name: 'Add LUMA' }).getByRole('button', { name: 'Close' }).click();
  await up.getByText('Your call · 1 of 3').waitFor();
  await up.getByRole('button', { name: 'Add to my 10' }).click();
  const add = up.getByRole('dialog', { name: 'Add LUMA' });
  await up.waitForTimeout(300);
  await up.screenshot({ path: `${out}/undecided-add.png` });
  await add.getByRole('button', { name: 'Add to my 10' }).click();
  const added = up.getByRole('dialog', { name: 'LUMA is in your 10' });
  await added.getByText('Now it’s up to you to buy it.').waitFor();
  if (!(await up.getByText('Your call · 1 of 3').count())) errors.push('undecided: the round moved on before you saw how to buy it');
  await added.getByRole('button', { name: 'Next pick' }).click();
  // The next pick, on the same page; asking Claude finishes it too
  await title('Quill Payments').waitFor();
  await up.getByText('Your call · 2 of 3').waitFor();
  await up.waitForTimeout(200);
  if ((await up.evaluate(() => document.activeElement?.tagName)) !== 'H1') errors.push('undecided: focus does not follow after adding');
  await up.getByRole('button', { name: 'Dig deeper' }).click();
  const dig = up.getByRole('dialog', { name: 'What’s holding you back?' });
  await dig.getByText('New picks pause until you decide').waitFor();
  await dig.getByRole('radio').first().click();
  await up.waitForTimeout(300);
  await up.screenshot({ path: `${out}/undecided-dig.png` });
  await dig.getByRole('button', { name: 'Ask Claude to dig in' }).click();
  await title('Fernway Garden Tools').waitFor();
  if (await up.locator('.toast').count()) errors.push('undecided: a message covers the next pick’s calls');
  if (!/undecided/.test(up.url())) errors.push('undecided: a call left the round');
  await up.getByRole('button', { name: 'Pass', exact: true }).click();
  await up.getByRole('button', { name: 'Pass on it' }).click();
  await title('You’re all caught up').waitFor();
  await up.getByText('Claude digs into QUIL, and new picks stay paused until you decide on it.', { exact: false }).waitFor();
  const chips = (await up.locator('.lookback-list .chip').allInnerTexts()).join();
  if (chips !== 'Bought,Researching,Passed') errors.push(`undecided: a round with every call ends with ${chips}`);
  await up.waitForTimeout(300);
  await up.screenshot({ path: `${out}/undecided-all-calls.png` });
  // Saved, not only shown: it's in the 10
  await up.goto(`${url}/#/portfolio`);
  await up.getByText('LUMA').first().waitFor();
  await ctx.close();
}

// Risks: what could go wrong first and what kind each is, where you'd see a sell signal, and your own last check
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const rp = await ctx.newPage();
  rp.on('pageerror', (e) => errors.push(`risks: ${e.message}`));
  await rp.goto(url);
  await rp.evaluate(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  await rp.goto(`${url}/#/report/demo-nwnd/risks`);
  await rp.reload();
  await rp.getByRole('heading', { name: 'What to watch' }).waitFor();
  if (await rp.locator('.intro').count()) { await rp.keyboard.press('Escape'); await rp.waitForTimeout(400); }
  const tops = await rp.evaluate(() => ['bear', 'must', 'kill', 'bull'].map((s) => document.querySelector(`[data-spot="${s}"]`).getBoundingClientRect().top));
  if (tops.some((t, i) => i && t < tops[i - 1])) errors.push('risks: what could go wrong does not come first');
  await rp.getByText('If you add NWND to your 10, the app asks you about these every 3 months.').waitFor();
  const kind = rp.getByRole('button', { name: 'Competition' });
  if (((await kind.boundingBox())?.height ?? 0) < 44) errors.push('risks: a heading is under 44px');
  await kind.click();
  await rp.getByText(/This kind of risk, in any company:/).waitFor();
  // What to look for is answered with the company's own graded number, and it explains itself in place
  const ownNum = rp.locator('[data-spot="bear-0"] .risk-num');
  await ownNum.filter({ hasText: /Gross margin.*(Strong|Okay|Weak)/s }).waitFor({ timeout: 5000 }).catch(() => errors.push('risks: no number of its own under a heading'));
  if (((await ownNum.first().boundingBox())?.height ?? 0) < 44) errors.push('risks: a number is under 44px');
  await ownNum.first().click();
  await rp.getByRole('dialog', { name: 'Gross margin' }).getByText('For NWND').waitFor();
  await rp.goBack();
  await rp.getByRole('dialog').waitFor({ state: 'detached' });
  if (!/\/report\/demo-nwnd\/risks$/.test(rp.url()) || (await kind.getAttribute('aria-expanded')) !== 'true') errors.push('risks: closing a number loses your place');
  await rp.locator('[data-spot="kill-1"]').getByText('You’d see it when insiders trade').waitFor();
  await rp.getByText('How do I check these?').click();
  await rp.getByText(/must report when they buy or sell/).waitFor();
  await rp.locator('.report-start').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await rp.waitForTimeout(400);
  await rp.screenshot({ path: `${out}/risks-kind.png` });
  await rp.locator('[data-spot="kill"]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await rp.waitForTimeout(200);
  await rp.screenshot({ path: `${out}/risks-signals.png` });
  await rp.setViewportSize({ width: 320, height: 640 });
  if (await rp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push('risks: scrolls sideways at 320px');
  await rp.setViewportSize({ width: 390, height: 844 });
  // One you own: straight to its check-up, and your answers show next to each point afterwards
  await rp.goto(`${url}/#/report/d4/risks`);
  await rp.getByRole('link', { name: /You own this\. You haven’t checked these yet\. The first is due now\./ }).click();
  const check = rp.getByRole('dialog');
  await check.getByRole('radio', { name: 'Not sure' }).first().click();
  for (const name of ['Still true', 'Hasn’t happened']) {
    const all = check.getByRole('radio', { name });
    for (let i = name === 'Still true' ? 1 : 0; i < await all.count(); i++) await all.nth(i).click();
  }
  await check.getByRole('button', { name: 'Save check-up' }).click();
  await check.getByText('Story mostly holds').waitFor();
  await rp.goto(`${url}/#/report/d4/risks`);
  await rp.getByRole('link', { name: /Last checked today: 1 of 6 to find out\. Next check in 3 months\./ }).waitFor();
  await rp.locator('[data-spot="must-0"]').getByText('Not sure').waitFor();
  await rp.locator('[data-spot="kill-0"]').getByText('Hasn’t happened').waitFor();
  await rp.waitForTimeout(3500); // the toast goes
  await rp.locator('#watch-title').evaluate((el) => el.closest('section').scrollIntoView({ block: 'start' }));
  await rp.waitForTimeout(300);
  await rp.screenshot({ path: `${out}/risks-owned.png` });
  // Three months later: due again, blank, with last time's answers to compare with and one tap when nothing changed
  await rp.getByRole('link', { name: /You own this/ }).waitFor();
  await rp.clock.setFixedTime(Date.now() + 95 * 864e5);
  await rp.goto(`${url}/#/portfolio`);
  await rp.getByRole('button', { name: /TIDE.*Story check due/ }).click();
  await rp.getByRole('button', { name: /Is the story still true\?.*Due now · last checked/ }).click();
  const story = rp.locator('section[aria-labelledby="story-head"]');
  await story.getByText(/Last checked .* · due now/).waitFor();
  if (await story.getByRole('radio', { checked: true }).count()) errors.push('story check: a repeat starts already answered');
  if (await story.getByText(/^Last time:/).count() !== 6) errors.push('story check: a repeat does not show all of last time’s answers');
  await story.getByRole('heading', { name: 'Is the story still true?' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await rp.waitForTimeout(300);
  await rp.screenshot({ path: `${out}/story-check-again.png` });
  const sameButton = story.locator('[data-place="results"]').getByRole('button', { name: /^I looked: the other \d are the same as last time$/ });
  await sameButton.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await rp.waitForTimeout(200);
  await rp.screenshot({ path: `${out}/story-check-same.png` });
  await sameButton.click();
  if (await story.getByRole('radiogroup', { name: 'Growth climbs back above 20% a year' }).getByRole('radio', { checked: true }).count()) errors.push('story check: "same as last time" answered a point you were not sure of');
  await rp.setViewportSize({ width: 320, height: 640 });
  if (await rp.getByRole('dialog').evaluate((el) => el.scrollWidth > el.clientWidth + 1)) errors.push('story check: scrolls sideways at 320px');
  await rp.waitForTimeout(200);
  await rp.screenshot({ path: `${out}/story-check-320.png` });
  await rp.setViewportSize({ width: 390, height: 844 });
  await story.getByRole('button', { name: 'Cancel' }).click();
  await ctx.close();
}

// A company that reports in pounds, away from its own numbers: practice, Today and deep dives each say whose money it is
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const mp = await ctx.newPage();
  mp.on('pageerror', (e) => errors.push(`one currency: ${e.message}`));
  const why = 'KORA reports in British pounds (£): £10M is about $13M.';
  const open = async (pick, hash) => {
    await mp.goto(url);
    await mp.evaluate((v) => {
      localStorage.setItem('hb.demo', 'true');
      localStorage.setItem('hb.installDismissedAt', String(Date.now()));
      localStorage.setItem('hb.introSeenAt', String(Date.now()));
      // Shaky on cash minus debt, so a round on KORA opens with that number.
      localStorage.setItem('hb.practice', JSON.stringify({ rounds: 1, recent: [], skills: { netCash: { seen: 3, right: 0 } } }));
      sessionStorage.setItem('hb.demo.pick', v);
    }, pick);
    await mp.goto(`${url}/${hash}`);
    await mp.reload();
    await mp.waitForTimeout(900);
  };
  const noWider = async (where) => {
    await mp.setViewportSize({ width: 320, height: 640 });
    if (await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`one currency: ${where} spills out at 320px`);
    await mp.setViewportSize({ width: 390, height: 844 });
  };

  await open('pounds', '#/practice/d3');
  await mp.locator('.practice-prompt').waitFor();
  if (!(await mp.locator('.practice-prompt').textContent())?.includes('KORA has $11M (about £8.5M) more cash than debt.')) errors.push(`one currency: practice asks "${await mp.locator('.practice-prompt').textContent()}"`);
  for (let n = 0; n < 5; n++) {
    const page1 = await mp.locator('.lesson-options').innerText();
    if (page1.includes('£') && !(await mp.locator('.practice-money').count())) errors.push(`one currency: question ${n + 1} has pounds in its answers and no note before you pick`);
    await mp.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    await mp.locator('.lesson-feedback').waitFor();
    const text = await mp.locator('.lesson-page').innerText();
    const notes = await mp.locator('.practice-money').count();
    if (notes !== (text.includes('£') ? 1 : 0)) errors.push(`one currency: question ${n + 1} has ${notes} notes for "${text.slice(0, 80)}"`);
    if (n === 0) {
      if (!(await mp.locator('.practice-money').getByText(why).count())) errors.push('one currency: practice does not say why');
      await mp.waitForTimeout(300);
      await mp.screenshot({ path: `${out}/one-currency-practice.png` });
      await noWider('practice');
    }
    await mp.getByRole('button', { name: n < 4 ? 'Next question' : 'See how you did' }).click();
  }

  await open('pounds', '#/today');
  await mp.locator('.pick-wrap').waitFor();
  if ((await mp.locator('.pick-wrap .money-line').allInnerTexts()).join('|') !== why) errors.push(`one currency: Today says "${(await mp.locator('.pick-wrap .money-line').allInnerTexts()).join('|')}"`);
  await mp.locator('.glance-risk').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: `${out}/one-currency-today.png` });
  await noWider('Today');

  await open('pounds-dive', '#/today');
  await mp.getByText('Do gyms and shops keep buying?').first().waitFor();
  if ((await mp.locator('.money-line').allInnerTexts()).join('|') !== why) errors.push('one currency: the deep dive on Today does not say why');
  await mp.screenshot({ path: `${out}/one-currency-dive-today.png` });
  await mp.goto(`${url}/#/report/d3/dives`);
  await mp.locator('section.ask').waitFor();
  if ((await mp.locator('.money-line').count()) !== 1) errors.push('one currency: the Deep dives tab needs one note');
  await mp.locator('.money-line').evaluate((el) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -40); });
  await mp.waitForTimeout(400);
  await mp.screenshot({ path: `${out}/one-currency-dives.png` });
  await ctx.close();
}

// The check-up of your 10: one visit clears everything each stock needs, on one page per stock
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const cp = await ctx.newPage();
  cp.on('pageerror', (e) => errors.push(`check-up: ${e.message}`));
  await cp.addInitScript(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeenAt', String(Date.now())); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  const shot = (name, fullPage = true) => cp.screenshot({ path: `${out}/checkup-${name}.png`, fullPage });
  const noWider = async (where) => {
    await cp.setViewportSize({ width: 320, height: 640 });
    if (await cp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`check-up: ${where} spills out at 320px`);
    await cp.setViewportSize({ width: 390, height: 844 });
  };
  const h1 = (name) => cp.getByRole('heading', { level: 1, name }).waitFor({ timeout: 6000 }).catch(() => errors.push(`check-up: no page "${name}"`));
  await cp.goto(`${url}/#/portfolio`);
  const health = cp.locator('section[aria-labelledby="health-head"]');
  await health.waitFor();
  const text = await health.innerText();
  for (const t of ['TIDE', 'PNTR', 'MRLN']) if ((text.split('3 of 6')[0].match(new RegExp(`${t}(?=[ ,])`, 'g')) ?? []).length > 1) errors.push(`check-up: ${t} is in the to-do twice`);
  const [hy, wy] = [(await health.boundingBox()).y, (await cp.locator('#watchlist').boundingBox()).y];
  if (hy > wy) errors.push('check-up: starts under the watchlist');
  const hide = await cp.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
  await health.screenshot({ path: `${out}/checkup-card.png` });
  await hide.evaluate((el) => el.remove());
  await health.getByRole('link', { name: 'Start with TIDE' }).click();

  await h1('6 stocks, one at a time');
  if (await cp.locator('.tabbar').count()) errors.push('check-up: tab bar shown');
  const names = await cp.locator('.checkup-list .avatar').allInnerTexts();
  if (names.join() !== 'TIDE,PNTR,MRLN,BRSK,OKRA,VELA') errors.push(`check-up: the list is ${names.join()}`);
  await shot('list');
  await noWider('the list');
  await cp.getByRole('button', { name: 'Start with TIDE' }).click();

  // TIDE: its story and "buy it again?" on one page
  await h1(/^TIDE/);
  await cp.getByRole('heading', { name: 'Is the story still true?' }).waitFor();
  const main = cp.locator('.lesson-actions button');
  if ((await main.innerText()) !== 'Skip for now') errors.push('check-up: a stock with no answers can’t be skipped');
  if (await cp.getByRole('button', { name: /Save check-up|Answer all/ }).count()) errors.push('check-up: the story part has a save button of its own');
  await cp.getByText('0 of 6 answered').waitFor();
  const groups = cp.locator('section[aria-labelledby="story-head"]').getByRole('radiogroup');
  for (const g of await groups.all()) await g.getByRole('radio').first().click();
  await cp.getByText('The story still holds').waitFor();
  await cp.getByText('What you leave open waits for next time.').waitFor();
  await cp.getByRole('radio', { name: 'Not sure' }).last().click();
  await cp.getByText('The story questions above usually settle it.').waitFor();
  if (await cp.locator('.lookback-next').count()) errors.push('check-up: "not sure" sends you away to questions on this page');
  await cp.getByRole('radio', { name: /I’d still buy it/ }).click();
  await shot('stock');
  await noWider('a stock');
  await main.click();

  // PNTR: no reason yet; half-typed answers survive leaving
  await h1(/^PNTR/);
  await cp.getByText('The weakest fit in your 10 (4.7 of 10).').waitFor();
  await cp.getByLabel('In your words').fill('Small shops never switch it off');
  await cp.getByRole('radio', { name: /see it differently now/ }).click();
  await cp.waitForTimeout(300);
  await shot('reason');
  if ((await main.innerText()) !== 'Save · next stock') errors.push('check-up: next-stock button label');
  await main.click();
  // The rest: one answered in part, others skipped
  await h1(/^MRLN/);
  await cp.getByLabel('In your words').fill('Clinics run on it');
  await main.click();
  for (const t of ['BRSK', 'OKRA']) { await h1(new RegExp(`^${t}`)); await main.click(); }
  await h1(/^VELA/);
  if ((await main.innerText()) !== 'Skip and finish') errors.push('check-up: last stock’s button label');
  await main.click();
  await h1('You checked up on 3 stocks');
  const lines = await cp.locator('.checkup-found').allInnerTexts();
  if (lines[0] !== 'Story still holds · you’d buy it again' || lines[1] !== 'Reason written · you see it differently now' || lines[2] !== 'Reason written · still to do: buy it again?') errors.push(`check-up: found ${lines.join(' | ')}`);
  await shot('done');
  await noWider('the end');

  // What was answered is gone from the to-do; the rest is still there, and clearing it leaves nothing
  await cp.getByRole('link', { name: 'Back to My 10' }).click();
  await health.getByText('4 stocks are ready for a check-up').waitFor({ timeout: 6000 }).catch(async () => errors.push(`check-up: My 10 still says ${(await health.innerText()).slice(0, 120)}`));
  await health.getByRole('link', { name: 'Start with MRLN' }).click();
  await cp.getByRole('button', { name: /^OKRA: / }).click(); // start with any of them
  await h1(/^OKRA/);
  for (const t of ['OKRA', 'MRLN', 'BRSK', 'VELA']) {
    await h1(new RegExp(`^${t}`));
    const field = cp.getByLabel('In your words');
    if (await field.count()) await field.fill('A reason');
    await cp.getByRole('radio', { name: /I’d still buy it/ }).click();
    await main.click();
  }
  await h1('You checked up on 4 stocks');
  await cp.getByRole('link', { name: 'Back to My 10' }).click();
  await health.getByText('Nothing to do').waitFor({ timeout: 6000 }).catch(() => errors.push('check-up: one visit does not clear everything'));
  await health.getByText('PNTR is your weakest fit (4.7)').waitFor({ timeout: 3000 }).catch(() => errors.push('check-up: the weakest fit is not said any more'));
  const hide2 = await cp.addStyleTag({ content: '.tabbar, .demo-pill { visibility: hidden !important; }' });
  await health.screenshot({ path: `${out}/checkup-card-clear.png` });
  await hide2.evaluate((el) => el.remove());
  await cp.evaluate(() => { location.hash = '#/checkup'; });
  await h1('Nothing to check today');

  // A save that fails keeps you on the page with your answers; typed answers are there after a reload of the app
  await cp.evaluate(() => sessionStorage.setItem('hb.demo.fail', 'updateHoldingNote'));
  await cp.reload();
  await cp.getByRole('button', { name: /^PNTR: / }).click();
  await cp.getByLabel('In your words').fill('Keep me');
  await main.click();
  await cp.getByRole('alert').getByText(/Couldn’t save that/).waitFor({ timeout: 5000 }).catch(() => errors.push('check-up: a failed save says nothing'));
  if ((await cp.getByLabel('In your words').inputValue()) !== 'Keep me') errors.push('check-up: a failed save loses your words');
  await ctx.close();
}

// Buying it, in the stock's own money: said before you decide, worked out in shares, and still there once it's in your 10
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const hp = await ctx.newPage();
  hp.on('pageerror', (e) => errors.push(`how to buy: ${e.message}`));
  await hp.goto(url);
  await hp.evaluate(() => {
    localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeen', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now()));
    sessionStorage.setItem('hb.demo.pick', 'pounds');
    const now = new Date().toISOString();
    localStorage.setItem('hb.plan.demo', JSON.stringify({ v: 1, ready: { cushion: 'yes', debt: 'yes', horizon: 'yes', stomach: 'yes' }, total: 5000, monthly: 200, rules: ['explain'], savedAt: now }));
  });
  await hp.goto(`${url}/#/today`);
  await hp.reload();
  await hp.waitForTimeout(900);
  if (await hp.locator('.intro').count()) { await hp.keyboard.press('Escape'); await hp.waitForTimeout(400); }
  const say = (m) => () => errors.push(`how to buy: ${m}`);
  const wide = async (el, what) => {
    await hp.setViewportSize({ width: 320, height: 640 });
    if ((await el.evaluate((x) => x.scrollWidth - x.clientWidth)) > 1) errors.push(`how to buy: ${what} scrolls sideways at 320px`);
    await hp.setViewportSize({ width: 390, height: 844 });
  };
  // Beside the decision, not at the end of it
  const row = hp.getByRole('button', { name: /Trades in London, in pounds/ });
  await row.waitFor({ timeout: 5000 }).catch(say('no word that it trades abroad before you decide'));
  await row.evaluate((el) => el.closest('section').scrollIntoView({ block: 'center' }));
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/buy-heads-up.png` });
  await row.click();
  const guide = hp.getByRole('dialog', { name: 'How to buy KORA' });
  await guide.getByText('212p (£2.12)').waitFor({ timeout: 4000 }).catch(say('the share price is missing'));
  await guide.getByText(/about \d+ shares/).waitFor({ timeout: 4000 }).catch(say('your plan is not turned into shares'));
  await guide.getByText(/212p means £2\.12/).waitFor({ timeout: 4000 }).catch(say('no warning about pence'));
  await guide.locator('.howbuy-sum').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/buy-shares.png` });
  await guide.locator('.howbuy-pence').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/buy-pence.png` });
  await wide(guide, 'the guide');
  await hp.keyboard.press('Escape');
  // Adding ends with what's left to do
  await hp.getByRole('button', { name: 'Add to my 10' }).first().click();
  await hp.getByRole('dialog', { name: 'Add KORA' }).getByRole('button', { name: 'Add to my 10' }).click();
  const done = hp.getByRole('dialog', { name: 'KORA is in your 10' });
  await done.getByText('Now it’s up to you to buy it.').waitFor({ timeout: 5000 }).catch(say('adding does not say you still have to buy it'));
  if (await hp.evaluate(() => document.activeElement?.textContent) !== 'KORA is in your 10') errors.push('how to buy: focus does not land on the new title');
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/buy-after-add.png` });
  await wide(done, 'the step after adding');
  await done.getByRole('button', { name: 'Done', exact: true }).click();
  // …and the steps wait beside your call
  await hp.getByText('In your 10 today').first().waitFor({ timeout: 5000 }).catch(say('Today does not show it was added'));
  const later = hp.getByRole('button', { name: /How to buy KORA/ });
  await later.waitFor({ timeout: 4000 }).catch(say('the steps are gone after adding'));
  await later.evaluate((el) => el.closest('section').scrollIntoView({ block: 'center' }));
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/buy-later.png` });
  // An ordinary US stock has nothing to warn about; leaving by a link inside the steps still updates My 10
  await hp.evaluate(() => sessionStorage.removeItem('hb.demo.pick'));
  await hp.goto(`${url}/#/today`);
  await hp.reload();
  await hp.locator('.hero').first().waitFor();
  if (await hp.locator('.buy-row.heedful').count()) errors.push('how to buy: a warning on a stock without one');
  await hp.getByRole('button', { name: 'Add to my 10' }).first().click();
  const nw = hp.getByRole('dialog', { name: 'Add NWND' });
  await nw.getByRole('button', { name: 'Not sure' }).click();
  await nw.getByRole('button', { name: 'Yes', exact: true }).click();
  await nw.getByRole('button', { name: 'Yes', exact: true }).click();
  await nw.getByRole('button', { name: 'Add to my 10' }).click();
  await hp.getByRole('dialog', { name: 'NWND is in your 10' }).getByRole('link', { name: 'See my 10' }).click();
  await hp.getByText('7/10').waitFor({ timeout: 5000 }).catch(say('My 10 does not have the stock you just added'));
  // What you answered before buying stays with it: in its file, and on the day the price drops a lot
  await hp.evaluate(() => { location.hash = '#/report/demo-nwnd/story'; });
  await hp.locator('.file-seen').getByText(/you said you weren’t sure you could explain what it does, had read why it could fail and would keep it if the price halved\./).waitFor({ timeout: 5000 }).catch(say('the file does not keep your answers'));
  await hp.locator('.file').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/prebuy-file.png` });
  await hp.evaluate(() => { location.hash = '#/sell/7'; });
  await hp.getByRole('radio', { name: /The price dropped a lot/ }).click();
  await hp.getByRole('button', { name: 'Continue' }).click();
  await hp.getByText(/you said you’d keep it if the price halved/).waitFor({ timeout: 5000 }).catch(say('the sell check does not bring back what you said'));
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/prebuy-sell.png` });
  await ctx.close();
}

// A second look at a watched stock: your reason, what the research says about exactly that, and three answers that finish it
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const lp = await ctx.newPage();
  lp.on('pageerror', (e) => errors.push(`second look: ${e.message}`));
  await lp.addInitScript(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeenAt', String(Date.now())); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  const say = (m) => () => errors.push(`second look: ${m}`);
  await lp.goto(`${url}/#/portfolio`);
  const list = lp.locator('#watchlist');
  const open = list.getByRole('button', { name: 'Take a second look at KORA' });
  await open.waitFor({ timeout: 6000 }).catch(say('My 10 has no way into it'));
  await list.evaluate((el) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); });
  await lp.waitForTimeout(300);
  await lp.screenshot({ path: `${out}/second-look-entry.png` });
  await open.click();
  const sheet = lp.getByRole('dialog', { name: 'KORA: a second look' });
  await sheet.getByText('212p (£2.12)', { exact: false }).waitFor({ timeout: 5000 }).catch(say('the price then is missing'));
  const kinds = await sheet.locator('.look-card').evaluateAll((els) => els.map((e) => e.dataset.kind).join());
  if (kinds !== 'price,results') errors.push(`second look: KORA's reason gives ${kinds}`);
  await sheet.getByText('Margins rise as it grows').waitFor({ timeout: 3000 }).catch(say('no signs to look for'));
  await lp.waitForTimeout(300);
  await lp.screenshot({ path: `${out}/second-look.png` });
  const yes = sheet.getByRole('button', { name: /Yes, I want to add it/ });
  await sheet.getByRole('heading', { name: 'Has what you were waiting for happened?' }).evaluate((el) => el.closest('section').scrollIntoView({ block: 'end' }));
  await lp.waitForTimeout(300);
  await lp.screenshot({ path: `${out}/second-look-answers.png` });
  await lp.setViewportSize({ width: 320, height: 640 });
  if (await sheet.evaluate((el) => el.scrollWidth > el.clientWidth + 1)) errors.push('second look: spills out at 320px');
  const small = await sheet.locator('.second-look button, .second-look a').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent));
  if (small.length) errors.push(`second look: small touch targets (${small.join(' | ')})`);
  await lp.screenshot({ path: `${out}/second-look-320.png` });
  await lp.setViewportSize({ width: 390, height: 844 });
  // Letting go asks why, and leaving that brings you back
  await sheet.getByRole('button', { name: /I don’t want it any more/ }).click();
  await lp.getByRole('dialog', { name: 'Pass on KORA' }).waitFor({ timeout: 3000 }).catch(say('letting go does not ask why'));
  await lp.keyboard.press('Escape');
  // Not yet: one tap, and it rests
  await sheet.getByRole('button', { name: /Not yet, keep waiting/ }).click();
  await list.getByText(/Watching for 2 months · looked again today/).waitFor({ timeout: 5000 }).catch(say('"not yet" is not remembered'));
  await list.getByText('2 waiting').waitFor({ timeout: 3000 }).catch(say('the badge still asks'));
  if (await open.count()) errors.push('second look: still asks right after you looked');
  await lp.waitForTimeout(600);
  if ((await lp.evaluate(() => document.activeElement?.id)) !== 'bench-head') errors.push('second look: focus is lost after answering');
  await lp.screenshot({ path: `${out}/second-look-rested.png` });
  // Also from the report, any time; yes leads into the normal Add steps
  await lp.goto(`${url}/#/report/d3`);
  await lp.getByRole('button', { name: 'Take a second look' }).click();
  await yes.waitFor();
  await yes.click();
  await lp.getByRole('dialog', { name: 'Add KORA' }).getByRole('button', { name: 'Add to my 10' }).click();
  const added = lp.getByRole('dialog', { name: 'KORA is in your 10' });
  await added.waitFor({ timeout: 5000 }).catch(say('adding from it does not finish'));
  await added.getByRole('button', { name: 'Done', exact: true }).click();
  await lp.getByText('In your 10 today').first().waitFor({ timeout: 5000 }).catch(say('the report does not know it was added'));
  await ctx.close();
}

// The report's four parts: on the first screen, at hand all the way down, and each starts from its first line
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const pp = await ctx.newPage();
  pp.on('pageerror', (e) => errors.push(`parts: ${e.message}`));
  await pp.addInitScript(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.introSeenAt', String(Date.now())); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  const bar = pp.locator('.report-tabs');
  const tab = (name) => pp.getByRole('tab', { name });
  const first = () => pp.evaluate(() => {
    const b = document.querySelector('.report-tabs');
    return { bar: b.getBoundingClientRect(), next: b.nextElementSibling.getBoundingClientRect().top };
  });
  const startsAtTop = async (what) => {
    await pp.waitForTimeout(700);
    const at = await first();
    if (Math.abs(at.bar.top) > 1 || at.next < at.bar.bottom || at.next > at.bar.bottom + 30) errors.push(`parts: ${what} does not start under the bar (bar ${Math.round(at.bar.top)}–${Math.round(at.bar.bottom)}, content ${Math.round(at.next)})`);
  };
  for (const id of ['demo-nwnd', 'd4', 'd3']) {
    await pp.goto(`${url}/#/report/${id}`);
    await tab('Story').waitFor();
    await pp.waitForTimeout(700);
    const [tabs, nav] = [await bar.getByRole('tablist').boundingBox(), await pp.locator('.tabbar').boundingBox()];
    console.log(`  report ${id}: its four parts end at ${Math.round(tabs.y + tabs.height)}px, tab bar at ${Math.round(nav.y)}px of 844`);
    if (tabs.y + tabs.height > nav.y) errors.push(`parts: not on the first screen of ${id}`);
    if (id === 'demo-nwnd') await pp.screenshot({ path: `${out}/parts-first-screen.png` });
  }
  await pp.goto(`${url}/#/report/demo-nwnd`);
  await tab('Numbers').click();
  await startsAtTop('Numbers from the first screen');
  // The end of one part to the start of another, in one tap
  await pp.locator('[data-spot="section-price"]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await pp.waitForTimeout(300);
  await pp.screenshot({ path: `${out}/parts-in-numbers.png` });
  const clear = await pp.evaluate(() => document.querySelector('[data-spot="section-price"]').getBoundingClientRect().top - document.querySelector('.report-tabs').getBoundingClientRect().bottom);
  if (clear < 0) errors.push(`parts: a place scrolled to hides ${Math.round(-clear)}px under the bar`);
  await tab('Risks').click();
  await startsAtTop('Risks from deep in Numbers');
  await pp.screenshot({ path: `${out}/parts-risks.png` });
  await pp.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await pp.waitForTimeout(300);
  if (Math.abs((await first()).bar.top) > 1) errors.push('parts: gone at your call');
  // Pointing something out from far down (a link, "Show me") leaves it clear of the bar
  await pp.goto(`${url}/#/report/demo-nwnd/story/story`);
  await pp.locator('[data-spot="story"].spotlight').waitFor({ timeout: 4000 }).catch(() => errors.push('parts: the story was not pointed out'));
  await pp.waitForTimeout(800);
  const pointed = await first();
  if (pointed.next < pointed.bar.bottom) errors.push('parts: what is pointed out hides under the bar');
  if (!(await bar.evaluate((el) => el.classList.contains('stuck')))) errors.push('parts: pointing something out stops just short of the bar sticking');
  await tab('Risks').click();
  await pp.waitForTimeout(500);
  // Tapping the part you're in goes back to its start
  await tab('Risks').click();
  await startsAtTop('the part you are in');
  // Back from another screen returns to the part you were reading
  await pp.getByRole('link', { name: /Compare with another stock/ }).click();
  await pp.waitForTimeout(600);
  await pp.goBack();
  await tab('Risks').waitFor();
  if ((await tab('Risks').getAttribute('aria-selected')) !== 'true') errors.push('parts: Back forgets which part you were reading');
  // Small phone: every part readable without scrolling the bar, and a jump far down still draws the bar's edge
  await pp.setViewportSize({ width: 320, height: 640 });
  await pp.goto(`${url}/#/report/d4`);
  await tab('Story').waitFor();
  await pp.waitForTimeout(500);
  await pp.evaluate(() => scrollTo(0, 1500));
  await pp.waitForTimeout(300);
  if (!(await bar.evaluate((el) => el.classList.contains('stuck')))) errors.push('parts: a jump down does not mark the bar as stuck');
  if (await bar.getByRole('tablist').evaluate((el) => el.scrollWidth > el.clientWidth + 1)) errors.push('parts: a part is cut off at 320px');
  if (await pp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('parts: the report scrolls sideways at 320px');
  await pp.screenshot({ path: `${out}/parts-320.png` });
  await ctx.close();
}

// Look back at a pass and a sale with full research: each has something to judge it by, even when nothing is new.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { sessionStorage.setItem('hb.demo.calls', 'old'); localStorage.setItem('hb.introSeenAt', '1'); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  const op = await ctx.newPage();
  op.on('pageerror', (e) => errors.push(`old calls: ${e.message}`));
  await op.goto(`${url}/#/lookback`);
  const start = op.getByRole('button', { name: 'Start the look-back' });
  await start.waitFor({ timeout: 8000 }).catch(() => errors.push('old calls: no look-back'));
  const seen = [];
  for (let round = 0; round < 3 && (await start.count()); round++) {
    await start.click();
    while (await op.locator('.lookback-ask').waitFor({ timeout: 4000 }).then(() => true, () => false)) {
      const title = await op.locator('h1').innerText();
      await op.locator('.lookback-since[aria-busy="false"]').waitFor({ timeout: 5000 }).catch(() => {});
      const quiet = await op.locator('.lookback-events .is-none').count();
      const cards = await op.locator('.judge-card').count();
      if (quiet && !cards) errors.push(`old calls: "${title}" has only an empty Since then`);
      if (/passed on QUIL/.test(title)) {
        seen.push('pass');
        if (!(await op.getByText('What would prove you wrong').first().isVisible())) errors.push('old calls: the pass does not say what would prove you wrong');
        if ((await op.locator('.judge-card').count()) !== 2) errors.push('old calls: two reasons for passing do not give two rows');
        await op.waitForTimeout(400);
        await op.screenshot({ path: `${out}/lookback-judge-pass.png`, fullPage: true });
        const ask = await op.locator('.lookback-ask').boundingBox();
        console.log(`  look back: the question on a pass starts at ${Math.round(ask?.y ?? 0)}px, screen 844px`);
        await op.setViewportSize({ width: 320, height: 640 });
        if (await op.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('old calls: scrolls sideways at 320px');
        await op.setViewportSize({ width: 390, height: 844 });
      }
      if (/sold KORA/.test(title)) {
        seen.push('sale');
        if (/“Sold — /.test(await op.locator('.lookback-quote').innerText())) errors.push('old calls: the reason repeats "Sold"');
        if (!(await op.locator('.judge-card').getByText('A big grocery chain drops it').isVisible().catch(() => false))) errors.push('old calls: the sale forgets what you marked as broken');
        await op.waitForTimeout(400);
        await op.screenshot({ path: `${out}/lookback-judge-sold.png`, fullPage: true });
      }
      await op.getByRole('radio').first().click();
      await op.locator('.lesson-foot .btn.primary').click();
      await op.waitForFunction((t) => document.querySelector('h1')?.textContent !== t, title, { timeout: 5000 }).catch(() => errors.push(`old calls: stuck on "${title}"`));
    }
    const more = op.getByRole('button', { name: /^Next \d/ });
    if (!(await more.count())) break;
    await more.click();
    await start.waitFor({ timeout: 5000 }).catch(() => {});
  }
  if (!seen.includes('pass') || !seen.includes('sale')) errors.push(`old calls: walked only ${seen.join(', ') || 'nothing'}`);
  await ctx.close();
}

// The front door: what you'd get, what went wrong when Google sign-in fails, and the way out of another app's browser.
{
  const config = { firebase: { apiKey: 'smoke', authDomain: 'smoke.example.com', projectId: 'smoke', appId: '1:1:web:1' }, vapidPublicKey: null };
  const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 358.0';
  /** Opens the app signed out. `google`: how Google's servers answer. `asked`: the real sign-in code ran (the offline build has stand-ins). */
  const door = async (hash, { google = 'down', seed = {}, left, ...opts } = {}) => {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, serviceWorkers: 'block', reducedMotion: 'reduce', ...opts });
    const state = { asked: false };
    await ctx.route((u) => u.hostname !== 'localhost', (r) => {
      if (!/identitytoolkit/.test(r.request().url())) return r.abort();
      state.asked = true;
      return google === 'elsewhere' ? r.fulfill({ json: { projectId: 'smoke', authorizedDomains: ['somewhere-else.example.com'] } }) : r.abort();
    });
    await ctx.route('**/api/public/config', (r) => r.fulfill({ json: config }));
    await ctx.addInitScript(([seeded, from]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('hb.introSeenAt', '1');
      localStorage.setItem('hb.installDismissedAt', String(Date.now()));
      for (const [k, v] of Object.entries(seeded)) localStorage.setItem(k, v);
      if (from) sessionStorage.setItem('hb.leftToSignIn', from);
    }, [seed, left]);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`front door: ${e.message}`));
    // The preview is built demo-first: leave it the way a visitor does, from the badge.
    await p.goto(`${url}/#/today`);
    await p.locator('.demo-pill').click();
    const leave = p.getByRole('button', { name: 'Leave demo and sign in' });
    await leave.waitFor({ timeout: 5000 });
    await p.waitForTimeout(500);
    const at = await leave.boundingBox();
    if (!at || at.y < 0 || at.y + at.height > p.viewportSize().height) errors.push('front door: the demo badge does not bring you to the way out of the demo');
    await leave.click();
    await p.locator('main.door').waitFor({ timeout: 8000 }).catch(() => errors.push('front door: leaving the demo does not lead to sign-in'));
    if (hash) { await p.evaluate((h) => { location.hash = h; }, hash); }
    await p.waitForTimeout(500);
    return { ctx, p, state };
  };
  const google = (p) => p.getByRole('button', { name: 'Continue with Google' });

  // A newcomer: both sides of an example, the button on the first screen, no sideways scroll on a small phone
  {
    const { ctx, p, state } = await door('');
    if (!/why it could fail/.test(await p.locator('.door-head').innerText())) errors.push('front door: the pitch leaves out the risk');
    await p.getByText('Example · a made-up company').waitFor();
    const at = await google(p).boundingBox();
    console.log(`  front door: Google button ends at ${Math.round(at.y + at.height)}px of ${p.viewportSize().height}`);
    if (at.y + at.height > p.viewportSize().height) errors.push('front door: the sign-in button is below the first screen');
    await p.screenshot({ path: `${out}/door.png`, fullPage: true });
    // Google can't be reached: said in plain words by the button, not in Firebase's
    await google(p).click();
    const alert = p.locator('.door-problem');
    if (await alert.waitFor({ timeout: 15000 }).then(() => true, () => false)) {
      const said = await alert.locator('b, p').allInnerTexts().then((t) => t.join(' '));
      if (/firebase|auth\//i.test(said) || !/Couldn’t reach Google/.test(said)) errors.push(`front door: no connection to Google is said as "${said}"`);
      await p.screenshot({ path: `${out}/door-problem.png`, fullPage: true });
    } else if (state.asked) errors.push('front door: a failed sign-in says nothing');
    else console.log('  front door: sign-in stand-ins, failures not checked');
    // Offline is known before trying
    await ctx.setOffline(true);
    await p.getByText('Signing in needs a connection').waitFor({ timeout: 3000 }).catch(() => errors.push('front door: offline is not said'));
    if (await p.locator('.google-btn').isEnabled()) errors.push('front door: offline, the button still promises to work');
    await ctx.setOffline(false);
    await p.setViewportSize({ width: 320, height: 640 });
    await p.waitForTimeout(300);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push('front door: sideways scroll at 320px');
    await p.screenshot({ path: `${out}/door-320.png`, fullPage: true });
    // And the demo is one tap away
    await p.getByRole('button', { name: 'Look around the demo first' }).click();
    await p.locator('.tabbar').waitFor({ timeout: 5000 }).catch(() => errors.push('front door: the demo does not open'));
    await ctx.close();
  }
  // A wrong address gives a code to pass on
  {
    const { ctx, p, state } = await door('', { google: 'elsewhere' });
    await google(p).click();
    const ok = await p.locator('.door-problem code', { hasText: 'auth/unauthorized-domain' }).waitFor({ timeout: 15000 }).then(() => true, () => false);
    if (!ok && state.asked) errors.push('front door: a wrong address is not explained');
    await ctx.close();
  }
  // Someone who was here before, following a link: no pitch, and what the link opens
  {
    const { ctx, p } = await door('#/report/abc', { seed: { 'hb.signedInBefore': 'true' } });
    const text = await p.locator('main').innerText();
    if (!/Welcome back/.test(text) || !/Sign in to open this research/.test(text)) errors.push('front door: a returning visitor with a link is not recognised');
    if (await p.locator('.door-example').count()) errors.push('front door: a returning visitor gets the sales pitch');
    await p.screenshot({ path: `${out}/door-back.png` });
    await ctx.close();
  }
  // Back from Google's page without an account (the installed app signs in that way): not met with silence
  {
    const { ctx, p } = await door('', { left: '#/today' });
    await p.getByText('Google sign-in didn’t finish').waitFor({ timeout: 8000 }).catch(() => errors.push('front door: an unfinished sign-in is not said'));
    await p.screenshot({ path: `${out}/door-unfinished.png` });
    if (await p.evaluate(() => sessionStorage.getItem('hb.leftToSignIn'))) errors.push('front door: the unfinished sign-in would be said again next time');
    await ctx.close();
  }
  // Inside Instagram Google refuses everyone: the way out comes first, trying anyway stays possible
  {
    const { ctx, p } = await door('', { userAgent: INSTAGRAM });
    await p.getByText('You’re inside Instagram').waitFor({ timeout: 3000 }).catch(() => errors.push('front door: does not notice another app’s browser'));
    if (await google(p).count()) errors.push('front door: offers Google sign-in where Google refuses it');
    await p.screenshot({ path: `${out}/door-inapp.png`, fullPage: true });
    await p.getByRole('button', { name: 'Copy the link instead' }).click();
    await p.getByText(/Now paste it|Copying is blocked here/).waitFor({ timeout: 3000 }).catch(() => errors.push('front door: copying the link says nothing'));
    await p.getByRole('button', { name: 'Try here anyway' }).click();
    if (!(await google(p).count())) errors.push('front door: no way to try inside the app');
    await ctx.close();
  }
}

// The phone's Back (button or edge swipe): closes what's on top, then a step, then the page; ✕ never leaves a page for it to reopen
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`back: ${e.message}`));
  await p.addInitScript(() => { localStorage.setItem('hb.demo', 'true'); localStorage.setItem('hb.installDismissedAt', String(Date.now())); });
  const at = () => new URL(p.url()).hash;
  const press = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(600); };
  const open = async (hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForTimeout(900); };
  const dialog = p.getByRole('dialog');
  const want = async (what, ok) => { if (!(await ok)) errors.push(`back: ${what} (at ${at()})`); };

  // The first-visit tour: a page back, not out of the app
  await p.goto(`${url}/#/today`);
  await p.getByRole('dialog', { name: 'What’s a 100-bagger?' }).waitFor();
  await p.getByRole('button', { name: 'Next' }).click();
  await p.getByRole('heading', { name: 'One company a day, researched for you' }).waitFor();
  await press();
  await want('the tour does not go back a page', p.getByRole('heading', { name: 'What’s a 100-bagger?' }).isVisible());
  await p.getByRole('button', { name: 'Skip' }).click();

  // A sheet closes; the page stays, at the same place, and what you typed is still there
  await open('#/history');
  await open('#/report/demo-nwnd');
  await p.getByRole('button', { name: /Add to my 10/ }).first().click();
  await dialog.waitFor();
  await dialog.locator('textarea').first().fill('Truckers I know swear by it');
  await p.screenshot({ path: `${out}/back-sheet-open.png` });
  await press();
  await want('Back on an open sheet leaves the report', at().startsWith('#/report/demo-nwnd'));
  await want('Back does not close the sheet', dialog.count().then((n) => !n));
  await p.screenshot({ path: `${out}/back-sheet-closed.png` });
  await p.getByRole('button', { name: /Add to my 10/ }).first().click();
  await want('Back on the Add sheet loses what you typed', dialog.locator('textarea').first().inputValue({ timeout: 3000 }).then((v) => v === 'Truckers I know swear by it', () => false));
  await press();
  await p.getByRole('tab', { name: 'Numbers' }).click();
  await p.waitForTimeout(400);
  await p.evaluate(() => window.scrollTo(0, 1200));
  await p.getByRole('button', { name: /What it means|100× fit/ }).first().evaluate((el) => el.click());
  await dialog.waitFor();
  const y = await p.evaluate(() => scrollY);
  await press();
  await want('closing a sheet with Back moves the page', p.evaluate(() => scrollY).then((now) => Math.abs(now - y) <= 4));
  await want('closing a sheet forgets which part you were reading', at() === '#/report/demo-nwnd/numbers');
  await want('the part you were reading is no longer shown', p.getByRole('tab', { name: 'Numbers' }).getAttribute('aria-selected').then((v) => v === 'true'));
  // Closed with ✕: the next press leaves the page, it isn't swallowed
  await p.getByRole('button', { name: /What it means|100× fit/ }).first().evaluate((el) => el.click());
  await dialog.getByRole('button', { name: 'Close' }).click();
  await press();
  await want('after ✕ one press does not leave the report', at() === '#/history');

  // A page inside a sheet, then the sheet
  await open('#/portfolio');
  await p.getByRole('button', { name: /TIDE/ }).first().click();
  await dialog.locator('[data-act="check"]').click();
  await dialog.locator('.hold-back').waitFor();
  await press();
  await want('Back from the check-up closes the whole stock', dialog.locator('[data-act="check"]').isVisible());
  await press();
  await want('Back does not close the stock', dialog.count().then((n) => !n && at() === '#/portfolio'));

  // Steps: back one at a time with answers kept; ✕ leaves at once and the check can't come back
  await open('#/portfolio/1');
  await dialog.getByRole('link', { name: /Thinking of selling/ }).click();
  await p.waitForURL(/#\/sell\//);
  await p.getByRole('radio', { name: /The price dropped a lot/ }).click();
  await p.getByRole('button', { name: 'Continue' }).click();
  await p.getByRole('button', { name: 'I’ve thought it through' }).waitFor();
  await p.screenshot({ path: `${out}/back-step-2.png` });
  await press();
  await want('Back on step 2 of the sell check loses the check', p.getByRole('radio', { name: /The price dropped a lot/ }).getAttribute('aria-checked', { timeout: 2000 }).then((v) => v === 'true', () => false));
  await p.screenshot({ path: `${out}/back-step-1.png` });
  await p.getByRole('button', { name: 'Continue' }).click();
  await p.getByRole('button', { name: /^Close/ }).click();
  await p.waitForTimeout(700);
  await want('✕ on the sell check does not lead to My 10', at() === '#/portfolio');
  await press();
  await want('Back after ✕ reopens the sell check', !at().startsWith('#/sell'));

  // A finished or closed lesson stays closed
  await open('#/setup');
  await open('#/learn');
  await open('#/lesson/what-is-a-100-bagger');
  await p.getByRole('button', { name: /^Close lesson/ }).click();
  await p.waitForTimeout(700);
  await want('✕ on a lesson does not lead to the course', at() === '#/learn');
  await press();
  await want('Back after closing a lesson reopens it', at() === '#/setup');

  // Opened straight from a notification: ← leads to Today, also after a sheet
  const q = await ctx.newPage();
  await q.goto(`${url}/#/report/demo-nwnd`);
  await q.getByRole('button', { name: /What it means|100× fit/ }).first().click();
  await q.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await q.getByRole('button', { name: 'Back', exact: true }).click();
  await q.waitForURL(/#\/today/, { timeout: 4000 }).catch(() => errors.push('back: ← on a report opened from a notification goes nowhere'));
  await ctx.close();
}

await browser.close();
if (errors.length) {
  console.error(`✗ ${errors.length} page error(s):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`✓ smoke passed — screenshots in ${out}`);
