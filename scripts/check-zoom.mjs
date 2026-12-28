/**
 * Going into a card and out again, looked at in ten steps with the clock held: it is the same card all the way, with its name where it was,
 * its fields come as there is room, and nothing stands behind it that belongs to the place around.
 *
 *   PORT=… node scripts/check-zoom.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { shots: process.argv[2], shut: true });
const { page } = p;
await page.evaluate(() => { const real = window.requestAnimationFrame.bind(window); const q = []; window.holds = false; window.requestAnimationFrame = (f) => (window.holds ? q.push(f) : real(f)); window.step = (t) => { for (const f of q.splice(0)) f(t); }; });
/** What one sees now of a thing: its card, its name, and how much of the fields; and every orb or circle that is wider than the window is high. */
const look = (id) => page.evaluate((i) => {
  const seen = (e) => { let o = 1; for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none') return 0; o *= Number(s.opacity); } return o; };
  // It may stand on the level above too.
  const f = document.querySelector(`.frame[data-path="${window.card}"]`);
  void i;
  const cards = [document.querySelector('.growing'), document.querySelector('.paper:not([hidden])'), f?.querySelector(':scope > .face:has(.top)'), f?.querySelector(':scope > .disc')].filter((e) => e && seen(e) > 0.5 && e.getBoundingClientRect().width > 20);
  const names = [document.querySelector('.growing > .top b'), document.querySelector('.paper:not([hidden]) > b'), f?.querySelector(':scope > .face > .top b'), f?.querySelector(':scope > .cap > .t')].filter((e) => e && seen(e) > 0.5);
  const [c, n] = [cards[0]?.getBoundingClientRect(), names[0]?.getBoundingClientRect()];
  const walls = [...document.querySelectorAll('.frame:not([data-form=card]) > .disc')].filter((d) => { const r = d.getBoundingClientRect(); return seen(d) > 0.1 && r.height > innerHeight && r.x < innerWidth && r.right > 0 && r.y < innerHeight && r.bottom > 0; }).map((d) => d.parentElement.dataset.path);
  return { cards: cards.length, names: names.length, at: c && n && [Math.round(n.x - c.x), Math.round(n.y - c.y)], x: c && Math.round(c.x), y: c && Math.round(c.y), w: c && Math.round(c.width), h: c && Math.round(c.height), size: names[0] && parseFloat(getComputedStyle(names[0]).fontSize), fields: document.querySelector('.growing > .body') ? Number(getComputedStyle(document.querySelector('.growing > .body')).opacity) : undefined, walls };
}, id);
for (const [name, way, id] of [['task', ['hall|', 'hall|Task'], 'hall|t-tiles'], ['note', ['notes|'], 'notes|n-boat'], ['person', ['hall|', 'hall|Person'], 'hall|h-mira']]) {
  await p.go(...way);
  await p.settle(600);
  await page.evaluate((i) => { window.card = [...window.browser.plane.currentPath, i].join('/'); }, id);
  for (const dir of ['in', 'out']) {
    const steps = [await look(id)];
    await page.evaluate(([d, i]) => { window.holds = true; const { plane } = window.browser; void (d === 'in' ? plane.enter(i) : plane.out()); window.step(1000); }, [dir, id]);
    for (let s = 0; s <= 10; s++) { await page.evaluate((t) => window.step(1000 + t * 46.01), s); await page.waitForTimeout(30); steps.push(await look(id)); await p.shot(`${name}-${dir}-${String(s).padStart(2, '0')}`); }
    await page.evaluate(() => { window.holds = false; window.step(5000); });
    await p.settle(700);
    steps.push(await look(id));
    ok(`${name} ${dir}: one card with one name in every step`, steps.every((s) => s.cards === 1 && s.names === 1), steps.map((s) => [s.cards, s.names]));
    ok(`${name} ${dir}: the name stays at its upper left`, steps.every((s) => s.at && s.at[0] >= 8 && s.at[0] <= 30 && s.at[1] >= 14 && s.at[1] <= 50), steps.map((s) => s.at));
    const widths = steps.map((s) => (dir === 'in' ? s.w : -s.w));
    ok(`${name} ${dir}: it only ever gets ${dir === 'in' ? 'bigger' : 'smaller'}, and lands where it was going`, widths.every((w, i) => !i || w >= widths[i - 1] - 3) && ['x', 'y', 'w', 'h'].every((k) => Math.abs(steps.at(-1)[k] - steps.at(-2)[k]) <= 3), [steps.map((s) => s.w), steps.slice(-2)]);
    const fields = steps.map((s) => s.fields).filter((v) => v !== undefined);
    ok(`${name} ${dir}: its fields ${dir === 'in' ? 'come' : 'go'} little by little`, fields.length >= 9 && fields.every((v, i) => !i || (dir === 'in' ? v >= fields[i - 1] : v <= fields[i - 1])) && fields.some((v) => v > 0.05 && v < 0.95), fields);
    ok(`${name} ${dir}: nothing of the place around it stands behind`, steps.every((s) => !s.walls.length), steps.map((s) => s.walls));
  }
}
ok('no errors in the page', !p.errors.length, p.errors);
await browser.close();
end();
