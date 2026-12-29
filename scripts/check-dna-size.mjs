/**
 * The page that says what a place is can be read: what is on the screen of it is at least 15 px, small print at least 13, from
 * wherever one comes, in a large window and on a phone, and what does not fit is scrolled to. The same for the page of a kind,
 * the form for one and the sets one can take. No node is needed.
 *
 *   PORT=… node scripts/check-dna-size.mjs [folder for pictures]
 */
import { counter, launch, person, poll } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const kind = (name, more = '') => `    SHAPE\n      NAME ${name}\n      LABEL "${name.toLowerCase()}"\n      WHAT_FOR "What it is for, in a sentence that is as long as people write them"\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n${more}`;
const MAY = '    MAY ( VALUE dna, VALUE create, VALUE edit, VALUE delete, VALUE shape, VALUE bring )\n';
const space = `NEIGHBOURHOOD orchard
  NAME "Orchard"
  WHAT_FOR "Trees we look after together"
  DNA
${MAY}${kind('Tree', '      PROPERTY ( NAME planted, TYPE time, WHAT_FOR "When it went into the ground" )\n')}${kind('Shrub')}${Array.from({ length: 12 }, (_, i) => kind(`Kind${i}`)).join('')}  GROUP
    OF Tree
${Array.from({ length: 6 }, (_, i) => `    RECORD t${i} ( title "Tree ${i}", AT 2026-12-28T04:1${i} )`).join('\n')}
`;
const bare = `NEIGHBOURHOOD fallow\n  NAME "Fallow"\n  DNA\n${MAY}`;

/** Every piece of words in `box` as big as it is on the screen: what is under its size. Small print is what says so by its place. */
const tooSmall = (page, box) => page.evaluate((q) => {
  const SMALL = 'small, .rv-faint, .bx text, .md-count, .md-more, .md-away, .md-words, .dna-note, .dna-kind, .dna-said h2 i, .dna-chips, .askline, dialog.kind label, dialog.kind .word';
  const out = [];
  let seen = 0;
  for (const root of document.querySelectorAll(q)) {
    for (const e of [root, ...root.querySelectorAll('*')]) {
      const words = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).map((n) => n.data.trim()).join(' ') || (e.matches('input, textarea, select') ? e.value || e.placeholder || e.tagName : '');
      if (!words || e.matches('option') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const r = e.getBoundingClientRect();
      // What is drawn smaller or bigger than it was laid out counts as it is drawn.
      // (`offsetWidth` is in whole pixels: less than that apart is the same size.)
      const by = e.ownerSVGElement ? e.ownerSVGElement.getBoundingClientRect().width / e.ownerSVGElement.viewBox.baseVal.width : e.offsetWidth && Math.abs(r.width - e.offsetWidth) > 1 ? r.width / e.offsetWidth : 1;
      // One of We's texts draws its words inside itself, at its own size.
      const drawn = e.shadowRoot?.querySelector('slot') ?? e;
      const style = getComputedStyle(drawn);
      const px = parseFloat(style.fontSize) * by;
      const least = (e.closest(SMALL) || style.textTransform === 'uppercase') && !e.matches('input, textarea, select') ? 13 : 15;
      seen++;
      if (px < least - 0.05) out.push(`${Math.round(px * 10) / 10}<${least} “${words.slice(0, 30)}” ${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''}`);
    }
  }
  return { seen, out: [...new Set(out)] };
}, box);
const PAGE = '.flipside > .page';
const reads = async (p, what, box = PAGE) => {
  await p.settle(300);
  const s = await tooSmall(p.page, box);
  ok(`${what}: words at least 15 px on the screen, small ones 13`, s.seen > 3 && !s.out.length, [s.seen, s.out.slice(0, 8)]);
};
/** Nothing is cut off at a side, and what is below is scrolled to. */
const fits = async (p, what) => {
  const s = await p.page.evaluate((q) => {
    const box = document.querySelector(q);
    const all = [box, ...box.querySelectorAll('.dna, .dna-side')];
    const out = [...box.querySelectorAll('.dna button, .dna p, .dna h1, .dna h2, .dna h3')].filter((e) => e.checkVisibility()).filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).map((e) => e.textContent.slice(0, 30));
    const cut = [...box.querySelectorAll('.dna-module b')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
    const high = box.scrollHeight > box.clientHeight + 1;
    return { out, cut, wide: all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className), stuck: high && !/auto|scroll/.test(getComputedStyle(box).overflowY) };
  }, PAGE);
  ok(`${what}: nothing is cut off at a side, and the rest is scrolled to`, !s.out.length && !s.cut.length && !s.wide.length && !s.stuck, s);
};

async function size(name, how) {
  const context = await browser.newContext(how);
  const p = await person(context, { shots, name: `${name}-`, shut: true, one: true });
  const { page } = p;
  await page.evaluate(([a, b]) => { window.browser.world.hold('orchard', a); window.browser.world.hold('fallow', b); }, [space, bare]);
  const loaded = () => poll(async () => (await page.locator(`${PAGE} .dna`).count()) > 0 && (await page.locator(`${PAGE} .dna-module, ${PAGE} .dna-offer`).count()) > 0);
  // On a phone the bar has no room for it: it is one press further, in "About this place".
  const press = async () => {
    if (how.isMobile) await page.locator('.bar [data-about]').click(), await page.locator('button.dna', { hasText: 'What can be here' }).click();
    else await page.locator('.bar').getByText('DNA', { exact: true }).click();
    await p.settle(700);
    await page.evaluate(() => window.browser.open(''));
    await p.settle(500);
  };
  const ways = [
    ['from the place', async () => { await p.go('orchard|'); }],
    ['from far out on the map', async () => { await p.go('orchard|'); await page.evaluate(() => window.browser.plane.zoomBy(0.4)); await p.settle(600); }],
    ['from close up on the map', async () => { await p.go('orchard|'); await page.evaluate(() => window.browser.plane.zoomBy(3)); await p.settle(600); }],
    ['from inside a thing', async () => { await p.go('orchard|', 'orchard|t2'); }],
    ...(how.isMobile ? [] : [['with the outline and the talk open', async () => { await p.go('orchard|'); await page.evaluate(() => { window.browser.open('outline'); window.browser.open('about'); }); await p.settle(600); }]]),
  ];
  for (const [way, come] of ways) {
    await come();
    await press();
    await reads(p, `${name}, the DNA page ${way}`);
    await fits(p, `${name}, the DNA page ${way}`);
    await p.shot(way.replace(/\W+/g, '-'));
    await page.evaluate(() => window.browser.open(''));
  }
  await p.go('orchard|', 'orchard|/?Tree');
  await loaded();
  await reads(p, `${name}, the page of a kind`);
  await fits(p, `${name}, the page of a kind`);
  await p.shot('kind');
  for (const [word, what] of [['@own', 'an opened module'], ['@+', 'what one can add']]) {
    await p.go('orchard|', `orchard|/?${word}`);
    await reads(p, `${name}, ${what}`);
    await fits(p, `${name}, ${what}`);
    await p.shot(what.replace(/\W+/g, '-'));
  }
  await page.evaluate(() => window.browser.world.onDeed('orchard', 'edit Tree'));
  await page.waitForSelector('dialog.kind');
  await reads(p, `${name}, the form of a kind`, 'dialog.kind');
  await p.shot('form');
  await page.locator('dialog.kind button', { hasText: 'Close' }).click();
  await p.go('fallow|', 'fallow|/?');
  await loaded();
  for (const d of await page.locator(`${PAGE} .dna-offer summary`).all()) await d.click();
  await reads(p, `${name}, the sets one can take`);
  await fits(p, `${name}, the sets one can take`);
  await p.shot('sets');
  ok(`${name}: nothing went wrong on the page`, !p.errors.length, p.errors);
  await context.close();
}
for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1440]]) await size(`${w}x${h}`, { viewport: { width: w, height: h } });
await size('phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
await end(browser);
