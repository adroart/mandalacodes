/**
 * Walks two journeys on the running site at phone size: "I want to draw a card
 * and find the artwork behind it", then "I scanned the plaque. What is this?"
 * (pictures named scan-*). It saves one picture per step with the exact place of
 * each thing to press. Pictures in the playbook are never taken by eye.
 *
 *   npm run dev
 *   node scripts/playbook-walk.mjs --art <folder of 48.webp> --feed <atlas.json> --out <folder>
 *
 * Practice copy only: every /api and /media request is answered here, so the
 * walk writes nothing and touches no real person, keeper or payment. The throw
 * is set to land on card 48 with one moving line, so the pictures can be
 * retaken and still match. --feed is a saved copy of the public /api/atlas.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, devices } from 'playwright';

const { values: opt } = parseArgs({ options: {
  art: { type: 'string' }, feed: { type: 'string' }, out: { type: 'string' },
  base: { type: 'string', default: 'http://localhost:2222' }, chrome: { type: 'string' },
} });
if (!opt.art || !opt.feed || !opt.out) throw new Error('--art, --feed and --out are needed; see the top of this file');
mkdirSync(opt.out, { recursive: true });

const ART = readFileSync(path.join(opt.art, '48.webp'));
const FEED = readFileSync(opt.feed);
const json = (body, status = 200) => ({ status, contentType: 'application/json', body });
const COINS = { 7: [0.1, 0.1, 0.9], 8: [0.1, 0.9, 0.9], 9: [0.9, 0.9, 0.9] };
const THROW = [8, 7, 7, 8, 9, 8].flatMap((line) => COINS[line]);

async function practice(context) {
  await context.route(/\/media\//, (route) => route.request().url().includes('48_ttflpq')
    ? route.fulfill({ contentType: 'image/webp', body: ART }) : route.fulfill({ status: 404 }));
  await context.route(/\/api\//, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/atlas') return route.fulfill(json(FEED));
    if (pathname === '/api/wall' && route.request().method() === 'GET') return route.fulfill(json('{"ok":true,"intentions":[],"next":null}'));
    return route.fulfill(json('{}', 404));
  });
}

const browser = await chromium.launch({ executablePath: opt.chrome, args: ['--use-gl=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await practice(context);
let page = await context.newPage();
page.setDefaultTimeout(15_000);

const steps = {};
async function shoot(id, marks) {
  const boxes = [];
  for (const target of marks) {
    // The words themselves, not the full width of the line they sit on.
    const box = await target.evaluate((el) => {
      const range = document.createRange(); range.selectNodeContents(el);
      const words = range.getBoundingClientRect(); const whole = el.getBoundingClientRect();
      const pressable = el.matches('a, button, textarea, nav, [role=tablist], section, div');
      const r = pressable ? whole : words;
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    if (!box.width || !box.height || box.y < 0 || box.y + box.height > 844) throw new Error(`${id}: a mark is not on the screen`);
    boxes.push([box.x / 390, box.y / 844, box.width / 390, box.height / 844].map((n) => +(n * 100).toFixed(2)));
  }
  await page.screenshot({ path: path.join(opt.out, `${id}.jpg`), type: 'jpeg', quality: 80 });
  steps[id] = { at: new URL(page.url()).pathname, marks: boxes };
}
const put = (target, block) => target.evaluate((el, b) => el.scrollIntoView({ block: b, behavior: 'instant' }), block);
const settle = (ms) => page.waitForTimeout(ms);

await page.goto(`${opt.base}/`);
await page.evaluate(() => document.fonts.ready);
await settle(1500);
const draw = page.getByRole('button', { name: 'Draw a card', exact: true }).first();
await shoot('arrive', [draw]);

await draw.click();
const dialog = page.getByRole('dialog', { name: 'Draw a card' });
const coins = dialog.getByRole('button', { name: 'Throw the coins', exact: true });
await settle(900);
const auto = dialog.getByRole('button', { name: 'Auto throw', exact: true });
await shoot('throw', [dialog.getByRole('tablist'), coins, auto]);

await page.evaluate((queue) => { const real = Math.random; let i = 0; Math.random = () => (i < queue.length ? queue[i++] : real()); }, THROW);
await auto.click();
const skip = dialog.getByRole('button', { name: 'Skip to card', exact: true });
// The third line, just made under the coins.
await settle(11100);
await shoot('watch', [dialog.locator('.oracle-draw-made'), dialog.locator('.oracle-draw-build'), skip]);

await skip.click();
const open = dialog.getByRole('button', { name: 'Open card 48', exact: true });
await open.waitFor();
await settle(2600);
await shoot('result', [open, dialog.getByRole('button', { name: 'Open card 46', exact: true })]);

await open.click();
const entrance = page.getByRole('dialog', { name: /Card entrance/ });
await entrance.waitFor();
await settle(3500);
await shoot('open', [entrance.getByText(/tap to begin/i)]);

await entrance.click();
await settle(3500);
const throwPath = page.getByRole('navigation', { name: 'Your throw' });
const part = (id) => page.locator(`[data-fold-row="${id}"] > button`);
await page.getByRole('button', { name: 'Read your card' }).scrollIntoViewIfNeeded();
await settle(400);
await shoot('line', [page.locator('.line-first__words'), throwPath.getByRole('link', { name: /moving to/i }), page.getByRole('button', { name: 'Read your card' })]);

await page.getByRole('button', { name: 'Read your card' }).click();
await settle(1500);
await shoot('read', [
  page.locator('.ul-essence'),
  part('ul'),
  page.locator('a[data-bar-tab="piece"]:visible').first(),
]);

await part('artwork').click();
await settle(1500);
const nudge = (top) => page.locator('.card-reading [data-scroll]').evaluate((el, by) => el.scrollBy({ top: by, behavior: 'instant' }), top);
await put(page.locator('.artwork-path__steps'), 'end');
await nudge(80);
await settle(2000);
const ways = page.locator('.artwork-path__step');
await shoot('artwork', [ways.nth(0), ways.nth(1), ways.nth(2)]);
steps.artwork.leadsTo = await ways.nth(0).getAttribute('href');

await ways.nth(1).click();
const piece = page.getByRole('link', { name: /See this piece/ }).first();
await piece.waitFor({ timeout: 30_000 });
await settle(2500);
await shoot('atlas', [piece, page.getByRole('link', { name: /Read its Oracle card/ }).first()]);

// Second journey: the plaque's code lands here, on an iPhone, with no throw before it.
await context.close();
const scanned = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await practice(scanned);
page = await scanned.newPage();
page.setDefaultTimeout(15_000);
await page.goto(`${opt.base}/universal-language/48?ref=qr`);
await page.evaluate(() => document.fonts.ready);
const scanEntrance = page.getByRole('dialog', { name: /Card entrance/ });
await scanEntrance.waitFor();
await settle(3500);
await shoot('scan-open', [scanEntrance.getByText(/tap to begin/i)]);

await scanEntrance.click();
await settle(3500);
const pieceTab = page.locator('a[data-bar-tab="piece"]:visible').first();
await shoot('scan-read', [pieceTab]);

await pieceTab.click();
const leaveWords = page.getByRole('link', { name: /Leave your words in this piece/ });
await leaveWords.waitFor();
await settle(2000);
await leaveWords.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - 800, behavior: 'instant' }));
await settle(800);
await shoot('scan-piece', [page.getByRole('link', { name: 'See the artwork' }).first(), leaveWords]);

await leaveWords.click();
const words = page.getByRole('textbox').first();
await words.waitFor();
await settle(2500);
const leaveIt = page.getByRole('button', { name: /leave it here/i });
await leaveIt.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - 780, behavior: 'instant' }));
await settle(800);
await shoot('scan-words', [words, leaveIt]);

writeFileSync(path.join(opt.out, 'walk.json'), JSON.stringify({ walkedAt: new Date().toISOString(), steps }, null, 2));
await browser.close();
console.log(JSON.stringify(steps));
