/**
 * The people of a call on a map of 650 things, at 60 pictures a second by the clock of the page: five moving pictures at five
 * things, while the map is moved and one goes from thing to thing. The same map alone is measured beside it.
 *
 *   PORT=… node scripts/check-pace.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
process.env.WAYS = 'one';
const { ok, end } = counter();
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n');
const kind = (name, field, of, hue) => `    SHAPE\n      NAME ${name}\n      LABEL "${name.toLowerCase()}"\n      COLOUR ${hue}\n      ARRANGE ( MODE tree, FOLLOW ( REL ${name}.${field}, DEPTH 1 ) )\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n      RELATION ( NAME ${field}, SHAPE ${of} )`;
const plots = `NEIGHBOURHOOD many
  NAME "Plots"
  ADDRESS "neighbourhood://many"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place )
${kind('Garden', 'lies_in', 'Garden', 150)}\n${kind('Bed', 'plot', 'Garden', 45)}\n${kind('Plant', 'grows_in', 'Bed', 296)}
  GROUP
    OF Garden
${many(9, (i) => `    RECORD g${i} ( title "The garden of number ${i}" )`)}
  GROUP
    OF Bed
${many(55, (i) => `    RECORD b${i} ( title "Bed ${i} with old roses", plot <g${i % 9}> )`)}
  GROUP
    OF Plant
${many(590, (i) => `    RECORD p${i} ( title "Plant ${i}, a climbing one", grows_in <b${(i * 31) % 55}> )`)}
`;
const browser = await launch();
const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { shots: process.argv[2], name: 'pace-', shut: true, strip: true });
const { page } = p;
await page.evaluate((t) => window.browser.world.hold('many', t), plots);
await p.go('many|');
const L = await page.evaluate(() => window.browser.plane.current);
await p.settle(800);
ok('the map has 650 things', await page.evaluate(() => (window.browser.world.map(window.browser.plane.current)?.things.length ?? 0) >= 650), L);
/** The time between two pictures while a hand turns the wheel and drags, and one of the five goes about. */
const run = async (move) => {
  await page.evaluate(() => {
    window.d = [];
    let last = 0;
    window.on_ = true;
    const f = (t) => { if (last) window.d.push(t - last); last = t; if (window.on_) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await page.mouse.move(980, 520);
  await page.keyboard.down('Control');
  for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, i < 30 ? -10 : 7); if (move && i % 10 === 0) await page.evaluate((n) => window.goes(n), `p${i * 5}`); await page.waitForTimeout(14); }
  await page.keyboard.up('Control');
  await page.mouse.down();
  for (let i = 0; i < 60; i++) { await page.mouse.move(980 + 90 * Math.sin(i / 9.55), 520 + 50 * Math.sin(i / 4.8)); await page.waitForTimeout(14); }
  await page.mouse.up();
  return page.evaluate(() => {
    window.on_ = false;
    const { d } = window;
    const s = [...d].sort((x, y) => x - y);
    return { n: d.length, mid: +s[Math.floor(s.length / 2)].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), slow: d.filter((x) => x > 25).length };
  });
};
await run(false);
await p.settle(600);
const alone = await run(false);
await p.settle(600);
await page.evaluate(() => {
  const { calls, callers, others, world } = window.browser;
  const five = ['me', 'a', 'b', 'c', 'e'].map((n) => `did:x:${n}`);
  Object.defineProperty(calls, 'on', { get: () => true });
  Object.defineProperty(calls, 'where', { get: () => ({ source: 'many', id: 'x', path: [] }) });
  const film = (hue) => { const c = document.createElement('canvas'); [c.width, c.height] = [640, 360]; const g = c.getContext('2d'); let t = 0; setInterval(() => { t++; g.fillStyle = `hsl(${hue} 40% 40%)`; g.fillRect(0, 0, 640, 360); g.fillStyle = '#fff8'; g.fillRect((t * 7) % 640, 100, 80, 80); }, 40); return c.captureStream(25); };
  const say = (did, on) => world.port.send('many', 'around:', 'be', { did, path: [], on });
  window.goes = (on) => say(five[1], on);
  five.slice(1).forEach((did, i) => say(did, ['g2', 'b7', 'p40', 'g5'][i]));
  calls.el.hidden = false;
  calls.tiles.show(five.map((did, i) => ({ id: did, did, name: `Person ${i}`, stream: film(i * 70), says: { muted: false, camera: true, screen: false }, own: i === 0 })));
  callers.look();
});
ok('five pictures stand on it', await p.until(() => document.querySelectorAll('.call-people figure').length === 5, null, 4000), await page.evaluate(() => [document.querySelectorAll('.call-people figure').length, window.browser.others.of('many', 'did:x:a')]));
await p.settle(900);
await p.shot('five-of-650');
const five = await run(true);
ok('all the while one was on the map', await page.evaluate((l) => window.browser.map.on && window.browser.plane.current === l, L));
console.log('     alone', JSON.stringify(alone), '\n     with five', JSON.stringify(five));
ok('60 pictures a second with them, as without', five.mid < 17.5 && five.p95 < 25 && five.slow <= alone.slow + 6, [alone, five]);
ok('no mistakes on the page', !p.errors.length, p.errors);
await browser.close();
end();
