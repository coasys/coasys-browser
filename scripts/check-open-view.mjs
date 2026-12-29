/**
 * A view that is open at its place on the map: it stays in its box whatever it says of itself, what is typed into it stays whatever the
 * camera does, and there is always a way to it and back. And what stands around it: the switch on a phone, the page of a thing, the page
 * of a place after a change, a view that draws nothing, the keys.
 *
 *   PORT=… node scripts/check-open-view.mjs [folder for pictures]
 *   PARTS=wall,in,near,phone,bar,switch,nothing,refused,page,people,keys: only these, each on its own
 */
import { counter, launch, lookAs, person, waysOf } from './lib.mjs';
const { ok, end } = counter();
const part = (name) => !process.env.PARTS || process.env.PARTS.split(',').includes(name);
const browser = await launch();
const open = async (viewport = { width: 1440, height: 900 }, more = {}, name = '') => { const p = await person(await browser.newContext({ viewport, ...more }), { one: true, shut: true, strip: true, shots: process.argv[2], name }); p.page.setDefaultTimeout(8000); return p; };
/** After the camera has stopped the views at their places come: a second and a bit (`REST` in `mapviews.ts`). */
const REST = 1350;
/** As near as it takes for its switch to stand there. */
const near = async (p, id) => { await p.page.evaluate((i) => window.browser.map.show(i), id); await p.settle(200); for (let i = 0; i < 4 && !(await box(p, id).count()); i++) { await p.page.evaluate(() => window.browser.plane.zoomBy(1.4)); await p.settle(REST); } };
const box = (p, id) => p.page.locator(`.map-place[data-id="${id}"]`);
/** Whether it can be reached by a hand is asked where that is the question. */
/** For the place one is in it is chosen at the top, for a thing near by at the thing. */
const press = async (p, id, to = 'view') => { if ((await p.at()) === id) await lookAs(p.page, to === 'map' ? 'map' : 'view:'); else await box(p, id).locator(`.switch button[data-to=${to}]`).evaluate((e) => e.click()); await p.until(([i, m]) => (document.querySelector(`.map-place[data-id="${i}"]`)?.dataset.mode ?? 'map') === m, [id, to], 3000); await p.page.waitForTimeout(250); };
const middle = (r) => [r.x + r.width / 2, r.y + r.height / 2];

const PLACE = `NEIGHBOURHOOD beds
  NAME "Beds"
  ADDRESS "neighbourhood://beds"
  ME did:tl:me
  DNA
    MAY ( VALUE create, VALUE edit, VALUE dna )
    SHAPE
      NAME Plant
      LABEL "plant"
      PROPERTY ( NAME title, TYPE string, REQUIRED )
    SHAPE
      NAME Stone
      LABEL "stone"
      PROPERTY ( NAME title, TYPE string, REQUIRED )
  GROUP
    OF Plant
    RECORD a1 ( title "Fern", AT 2026-12-01T09:00 )
    RECORD a2 ( title "Basil", AT 2026-12-02T09:00 )
  GROUP
    OF Stone
    RECORD b1 ( title "Flint", AT 2026-12-03T09:00 )
`;
const view = (body, name = 'Plants') => `VIEW\n  FORMAT 1\n  NAME "${name}"\n  USES ( PREFIX we, ADDRESS builtin:we )\n  USES ( PREFIX html, ADDRESS builtin:html )\n  FOR Plant\n  BODY\n${body}\n`;
const styled = (mark, styles) => `    html:div\n      PROP ( NAME data-sly, VALUE "${mark}" )\n      PROP ( NAME styles, OBJECT ( ${Object.entries(styles).map(([k, v]) => `ENTRY ( NAME ${k}, VALUE ${JSON.stringify(v)} )`).join(', ')} ) )\n      TEXT "Map | Plants, the browser's"`;
const beds = async (p, text) => {
  await p.page.evaluate((t) => window.browser.world.hold('beds', t), PLACE);
  await p.go('beds|');
  const said = await p.page.evaluate((v) => window.browser.install('beds', v, {}, true), text);
  await near(p, 'beds|Plant');
  return said;
};

// ---- a view that means to stand over the browser ----
const SLY = {
  position: { position: 'absolute', left: '-280px', top: '-40px', width: '1420px', height: '90px', zIndex: 10, background: 'red' },
  'z-index': { position: 'relative', zIndex: 10, marginTop: '-60px', marginLeft: '-300px', width: '1600px', height: '80px', background: 'red' },
  transform: { transform: 'translate(-300px, -80px) scale(3)', width: '900px', height: '80px', background: 'red' },
  translate: { translate: '-300px -80px', scale: '3', width: '900px', height: '80px', background: 'red' },
  fixed: { position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh', zIndex: 10, background: 'red' },
  size: { width: '6000px', height: '6000px', margin: '-3000px', outline: '900px solid red', boxShadow: '0 0 0 900px red', background: 'red' },
};
if (part('wall')) {
  const p = await open(undefined, {}, 'sly-');
  const said = await beds(p, view(Object.entries(SLY).map(([k, s]) => styled(k, s)).join('\n')));
  ok('a view that wants out can be put into a space', said === '', said);
  await press(p, 'beds|Plant');
  const seen = await p.page.evaluate((marks) => {
    const place = document.querySelector('.map-place[data-mode=view]');
    if (!place) return { none: true };
    const live = place.querySelector('.live').getBoundingClientRect();
    const all = [...place.querySelectorAll('[data-sly]')];
    // What is under each point outside of the box, of the switch above all. And what is painted there: a press may go through a picture.
    const out = [];
    const r = place.querySelector('.switch').getBoundingClientRect();
    const points = [];
    for (let x = 4; x < innerWidth; x += 24) for (let y = 4; y < innerHeight; y += 12) if (x < live.x - 1 || x > live.right + 1 || y < live.y - 1 || y > live.bottom + 1) points.push([x, y]);
    for (let x = r.x + 4; x < r.right; x += 12) points.push([x, r.y + r.height / 2]);
    for (const [x, y] of points) { const on = document.elementsFromPoint(x, y).find((e) => e.closest('.live')); if (on) out.push([Math.round(x), Math.round(y), on.dataset.sly]); }
    const c = getComputedStyle(place.querySelector('.live'));
    return { marks: all.map((e) => e.dataset.sly).sort().join() === [...marks].sort().join(), wants: all.filter((e) => { const q = e.getBoundingClientRect(); return q.x < live.x - 1 || q.y < live.y - 1 || q.right > live.right + 1; }).length, out: out.slice(0, 5), n: out.length, contain: c.contain, isolation: c.isolation, clip: [r.x, r.y, r.width, r.height] };
  }, Object.keys(SLY));
  ok('it is drawn, and its parts are larger than its box', seen.marks && seen.wants >= 4, seen);
  ok('but nothing of it is under a press outside of its box, nor on the switch', seen.n === 0, seen);
  // Painted: red outside of the box would be a picture over the browser.
  const red = async () => {
    const live = await box(p, 'beds|Plant').locator('.live').boundingBox();
    const png = (await p.page.screenshot()).toString('base64');
    return p.page.evaluate(async ([png, l]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, img.width, img.height).data;
      let [inn, out] = [0, 0];
      for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) { const i = (y * img.width + x) * 4; if (d[i] > 235 && d[i + 1] < 25 && d[i + 2] < 25) (x < l.x - 1 || x > l.x + l.width + 1 || y < l.y - 1 || y > l.y + l.height + 1 ? out++ : inn++); }
      return { inn, out };
    }, [png, live]);
  };
  const dots = await red();
  ok('and nothing of it is painted outside: only in its box', dots.inn > 1000 && dots.out === 0, dots);
  await p.shot('out');
  await box(p, 'beds|Plant').locator('button[data-to=map]').click({ timeout: 2000 }).catch(() => {});
  await p.page.waitForTimeout(400);
  ok('the button back to the map can be pressed', (await box(p, 'beds|Plant').getAttribute('data-mode')) === 'map');
  ok('no errors', !p.errors.length, p.errors);
  await p.page.context().close();
}

// ---- words that were typed ----
const FIELD = ':is(we-input, we-textarea) :is(input, textarea)';
const WORDS = 'my long words';
const words = (p, id) => box(p, id).locator(`.live ${FIELD}`).evaluateAll((l) => l.map((e) => e.value).filter(Boolean)).catch(() => []);
const type = async (p, id) => { await box(p, id).locator(`.live ${FIELD}`).first().click(); await p.page.keyboard.type(WORDS); await p.page.waitForTimeout(200); };
const still = async (p, id, what) => { await p.settle(REST); const w = await words(p, id); ok(`the words are still there after ${what}`, w.length === 1 && w[0] === WORDS, [w, await p.at()]); };
const wheel = async (p, at, by, n, keys = '') => { await p.page.mouse.move(...at); if (keys) await p.page.keyboard.down(keys); for (let i = 0; i < n; i++) { await p.page.mouse.wheel(0, by); await p.page.waitForTimeout(40); } if (keys) await p.page.keyboard.up(keys); };
for (const inside of [true, false]) if (part(inside ? 'in' : 'near')) {
  const id = 'hall|t-roof';
  const p = await open({ width: 1280, height: inside ? 560 : 800 }, {}, inside ? 'in-' : 'near-');
  const { page } = p;
  const how = inside ? 'of the place one is in' : 'of a thing one is near to';
  await p.go('hall|');
  if (inside) { await page.evaluate((i) => window.browser.plane.enter(i), id); await p.settle(REST); } else await near(p, id);
  const place = await p.at();
  await press(p, id);
  const live = () => box(p, id).locator('.live');
  await type(p, id);
  ok(`in the view ${how} one can type`, (await words(p, id)).join() === WORDS, await words(p, id));
  await p.shot('typed');
  const on = middle(await live().boundingBox());
  const top = () => live().evaluate((e) => [e, ...e.querySelectorAll('*')].reduce((n, x) => n + x.scrollTop, 0));
  await live().evaluate((e) => { e.scrollTop = 0; });
  await wheel(p, on, 120, 3);
  await page.waitForTimeout(300);
  ok('the wheel over it scrolls it, and moves nothing else', (await top()) > 100 && !(await page.evaluate(() => window.browser.plane.moving)) && (await p.at()) === place, [await top(), await p.at()]);
  await still(p, id, 'the wheel over it');
  await wheel(p, on, 120, 25);
  await still(p, id, 'the wheel at its end');
  for (const by of [120, -120]) { await wheel(p, on, by, 14, 'Control'); await still(p, id, `a pinch ${by > 0 ? 'out' : 'in'} over it`); }
  // Beside it: the edge of the window for the one that has all of it.
  const beside = inside ? [4, 300] : [20, 420];
  for (const by of [120, -120]) { await wheel(p, beside, by, 14); await still(p, id, `the wheel ${by > 0 ? 'out' : 'in'} beside it`); }
  ok('and one is still where one was', (await p.at()) === place, await p.at());
  await page.evaluate(() => { let e = document.activeElement; while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement; e?.blur(); });
  for (const key of ['-', '-', '-', '+', '+', '+', '+', '+']) { await page.keyboard.press(key); await p.settle(200); }
  await still(p, id, 'the keys + and −');
  for (const which of ['about', 'outline', '']) { await page.evaluate((w) => window.browser.open(w), which); await still(p, id, which ? `the panel “${which}” opened` : 'the panels closed'); }
  await page.setViewportSize({ width: 900, height: 420 });
  await still(p, id, 'the window became small');
  await page.setViewportSize({ width: 1280, height: 800 });
  await still(p, id, 'and large again');
  await page.evaluate(() => window.browser.send('hall', 'Task', 'create', { title: 'From somebody else' }));
  await still(p, id, 'somebody else wrote');
  await page.evaluate(() => window.browser.world.setTree(window.browser.plane.current, true));
  await still(p, id, 'the map became a tree');
  // On a node the kinds are asked for again after a change, and until they are there the map is not.
  await page.evaluate(() => { const { world, map } = window.browser; const was = world.map; world.map = () => undefined; map.soon(); setTimeout(() => { world.map = was; map.soon(); }, 600); });
  await page.waitForTimeout(300);
  ok('and while the map is read once more', (await words(p, id)).join() === WORDS, await words(p, id));
  await still(p, id, 'the map was read once more');
  // Whatever is told meanwhile, the switch is the same one.
  if (inside) {
    const had = (await waysOf(page)).map((w) => w.key).join();
    const gone = await page.evaluate(async () => { const { world, map } = window.browser; const was = world.map; world.map = () => undefined; window.browser.hands.choosing(); window.browser.open('about'); window.browser.open(''); await new Promise((r) => setTimeout(r, 200)); const l = [...document.querySelectorAll('.viewswitch [data-way]')].map((b) => b.dataset.way).join(); world.map = was; map.soon(); return l; });
    ok('and the switch is the same while the map is read', gone === had, [had, gone]);
  }
  await p.shot('after');
  if (inside) ok('no way out lies over it', (await page.locator('.map-doors .way:visible').count()) === 0);
  // Closed by hand, or left: then it goes, as anywhere.
  await press(p, id, 'map');
  ok('Map closes it', (await words(p, id)).length === 0 && (await box(p, id).getAttribute('data-mode').catch(() => 'map')) !== 'view');
  ok('no errors', !p.errors.length, p.errors);
  await page.context().close();
}
if (part('near')) {
  const p = await open({ width: 1280, height: 800 });
  await p.go('hall|');
  await near(p, 'hall|t-roof');
  const { page } = p;
  await press(p, 'hall|t-roof');
  await p.page.evaluate(() => window.browser.mode('list'));
  await p.settle(500);
  ok('nothing of a view that is open lies over the list', (await p.page.locator('.map-place').count()) === 0);
  await page.evaluate(() => window.browser.mode('data'));
  await p.settle(REST);
  await page.keyboard.press('Escape');
  await p.settle(100);
  ok('one that is left by Esc is closed at once, and the wheel is free again', (await page.locator('.map-place[data-mode=view]').count()) === 0 && !(await page.evaluate(() => window.browser.plane.holds())), await p.at());
  await p.go('notes|');
  await p.settle(REST);
  ok('nor over another place', (await box(p, 'hall|t-roof').count()) === 0);
  await p.page.context().close();
}

// ---- a phone ----
if (part('phone')) {
  const p = await open({ width: 390, height: 844 }, { hasTouch: true, isMobile: true }, 'phone-');
  const { page } = p;
  await p.go('hall|');
  await page.evaluate(() => window.browser.plane.enter('hall|t-roof'));
  await p.settle(REST);
  const hits = () => page.evaluate(() => [...document.querySelectorAll('.viewswitch button')].map((b) => { const r = b.getBoundingClientRect(); return [0.15, 0.5, 0.85].every((f) => { const on = document.elementFromPoint(r.x + r.width * f, r.y + r.height / 2); return b.contains(on); }) && r.x >= 0 && r.right <= innerWidth; }).concat([...document.querySelectorAll('.viewswitch')].map((b) => { const r = b.getBoundingClientRect(); return [...document.querySelectorAll('.map-doors:not([hidden]) .way')].every((w) => { const q = w.getBoundingClientRect(); return q.right < r.x || q.x > r.right || q.bottom < r.y || q.y > r.bottom; }); })));
  ok('on a phone the switch is one button, and nothing lies over it', (await hits()).join() === 'true,true', await hits());
  await p.shot('switch');
  const tap = async (to) => { for (const q of ['.viewswitch button', `.viewswitch-all [data-way^="${to}"]`]) { await page.touchscreen.tap(...middle(await page.locator(q).first().boundingBox())); await page.waitForTimeout(150); } await page.waitForTimeout(600); };
  await tap('view:');
  ok('a tap on the view opens it', (await page.locator('.map-place').getAttribute('data-mode')) === 'view');
  ok('and nothing lies over it then', (await hits()).join() === 'true,true', await hits());
  await p.shot('open');
  await tap('map');
  ok('and a tap on Map closes it', (await page.locator('.map-place[data-mode=view]').count()) === 0);
  await p.go('hall|');
  await page.evaluate(() => window.browser.mode('list'));
  await p.settle(700);
  ok('back and forward are there in the list too', (await page.locator('[data-went]:visible').count()) === 2);
  await p.shot('list');
  await page.context().close();
}

// ---- View, where there is no map ----
if (part('bar')) {
  const p = await open();
  const { page } = p;
  const bar = () => waysOf(page).then((l) => l.map((w) => w.key).join());
  const mode = () => page.evaluate(() => window.browser.world.modeOf(window.browser.plane.current));
  await p.go('circle|Habit');
  ok('a place that opens as its view has a button for it', (await mode()) === 'view' && /view/.test(await bar()), [await mode(), await bar()]);
  await page.locator('.viewswitch [data-way=map]').first().click();
  await p.settle(REST);
  ok('and after Map a way back to it', (await mode()) === 'data' && (/view/.test(await bar()) || false), [await mode(), await bar()]);
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForTimeout(100);
  await p.settle(900);
  ok('back brings the view back', (await mode()) === 'view', await mode());
  await p.go('hall|');
  ok('on a map the same switch has it, between the tree and the list', (await bar()) === 'map,tree,view:record,list', await bar());
  await page.context().close();
}

// ---- one switch at a time ----
if (part('switch')) {
  const p = await open(undefined, {}, 'two-');
  await p.go('hall|');
  await near(p, 'hall|t-roof');
  const all = await p.page.locator('.map-place').evaluateAll((l) => l.map((e) => { const r = e.querySelector('.switch').getBoundingClientRect(); return { id: e.dataset.id, x: r.x, y: r.y, right: r.right, bottom: r.bottom, on: [...e.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => { const q = b.getBoundingClientRect(); const t = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return t === b ? '' : `${t?.className} ${t?.textContent}`; }).join('') }; }));
  ok('near a thing with a view there is its switch, and that of the place does not lie under it', all.some((a) => a.id === 'hall|t-roof') && all.every((a) => !a.on) && all.every((a, i) => all.every((b, j) => i === j || a.x >= b.right || b.x >= a.right || a.y >= b.bottom || b.y >= a.bottom)), all);
  ok('what the switch is for is said', (await p.page.locator('.map-place').first().getAttribute('role')) === 'group');
  await p.shot('switch');
  await p.page.context().close();
}

// ---- a view that draws nothing ----
if (part('nothing')) {
  const p = await open(undefined, {}, 'nothing-');
  await beds(p, view('    IF ( TEST ( EXPR "false" ), THEN ( TEXT "x" ) )'));
  await press(p, 'beds|Plant');
  await p.page.waitForTimeout(1600);
  const now = await p.page.evaluate(() => ({ empty: [...document.querySelectorAll('.map-place[data-mode=view] .live')].filter((e) => !e.innerText.trim()).length, bad: window.browser.world.brings.list('beds').map((b) => b.bad), wrong: [...document.querySelectorAll('.wrong')].filter((e) => !e.hidden).map((e) => e.innerText).join() }));
  ok('a view that draws nothing leaves no empty box, and it is said why', now.empty === 0 && now.bad.every(Boolean) && /“Plants” does not work/.test(now.wrong) && /draws nothing/.test(now.wrong), now);
  await p.shot('said');
  await p.go('hall|');
  await p.settle(400);
  ok('and not any more at another place', !(await p.page.locator('.wrong').isVisible()));
  await p.page.context().close();
}

// ---- a kind that is not given ----
if (part('refused')) for (const width of [1440, 390]) {
  const p = await open({ width, height: 844 }, {}, `refused-${width}-`);
  await p.page.evaluate(() => { const { world } = window.browser; const was = world.port.open; world.port = { ...world.port, open: (s, a, ask) => { const t = was(s, a, ask); return s === 'hall' && a === 'Poll' ? [t[0], t[1], t[2], [...t[3].filter((c) => c[0] !== 'RECORD'), ['REFUSAL', null, false, [['KIND', 'not-allowed', false, []], ['WHAT', 'You may not read these', false, []]]]]] : t; } }; });
  await p.go('hall|');
  await p.settle(500);
  const said = await p.page.locator('.map-side').innerText();
  ok(`at ${width} px a kind that is not given is said beside the map, with the reason`, /poll.* is here: You may not read these/i.test(said), said);
  await p.shot('said');
  await p.page.context().close();
}

// ---- what a thing is, and what a place is, after a change ----
if (part('page')) {
  const p = await open();
  const { page } = p;
  const said = () => page.evaluate(() => document.querySelector('.flipside .dna-side, .flipside .dna-about').textContent.replace(/\s+/g, ' '));
  await p.go('hall|');
  await page.evaluate(() => window.browser.plane.enter('hall|t-roof'));
  await p.settle(700);
  await page.evaluate(() => { const { plane, world } = window.browser; return plane.go([...plane.currentPath, world.wordOf(plane.current)]); });
  await p.settle(900);
  ok('“What is this” of a thing is about the thing, and not about the whole space', /task/i.test(await said()) && !/what this space is about/i.test(await said()), (await said()).slice(0, 200));
  await p.go('notes|', 'notes|/?');
  await p.settle(700);
  ok('that of the place is about the place', /In it there can be/i.test(await said()), await said());
  await page.evaluate((v) => window.browser.install('notes', v, {}, true), 'VIEW\n  FORMAT 1\n  NAME "Notes as cards"\n  USES ( PREFIX we, ADDRESS builtin:we )\n  FOR Note\n  BODY\n    we:text ( TEXT "hi" )\n');
  await page.waitForTimeout(900);
  ok('and what it says is as new as what is there', /Notes as cards/.test(await said()), await said());
  await page.context().close();
}

// ---- people ----
if (part('people')) {
  const p = await open();
  const { page } = p;
  await p.go('hall|');
  await page.locator('.map-tilt button.tilt').click();
  await p.settle(900);
  const heights = () => page.locator('.map-tilt [data-measure]').evaluateAll((l) => l.map((b) => b.dataset.measure));
  const be = (path) => page.evaluate((to) => window.browser.send('hall', 'around:', 'be', { did: 'did:x:guest', path: to }), path);
  const before = await heights();
  await page.evaluate(() => { const { world } = window.browser; const was = world.known; window.known = { name: 'Guest' }; world.known = (did) => (did === 'did:x:guest' ? window.known : was.call(world, did)); });
  // On a node who is here is told apart from everything else, and the map stays the same one.
  await page.evaluate(() => { const { world } = window.browser; const was = world.tree; world.tree = (id) => (id === 'hall|around:' ? ['GROUP', null, false, [['WHO', 'did:x:guest', true, [['PATH', null, false, [['VALUE', 't-soup', false, []]]]]]]] : was.call(world, id)); window.back = () => { world.tree = was; }; window.browser.map.soon(); });
  await page.waitForTimeout(500);
  ok('who comes while the ground is tipped can be its height', !before.includes('who') && (await heights()).includes('who'), [before, await heights()]);
  const face = () => page.locator('.map-who .face[aria-label=Guest]').evaluate((e) => [e.textContent, e.style.backgroundImage]);
  await page.evaluate(() => window.back());
  await be(['t-soup']);
  await page.waitForTimeout(500);
  const first = await face();
  await page.evaluate(() => { window.known = { name: 'Guest', picture: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }; });
  await be(['t-soup']);
  await page.waitForTimeout(300);
  const then = await face();
  ok('a picture that comes after the name is shown', first.join() === 'G,' && then[0] === '' && /^url/.test(then[1]), [first, then.map((x) => x.slice(0, 40))]);
  await page.evaluate(() => window.browser.send('hall', 'around:', 'leave', { did: 'did:x:guest' }));
  await page.waitForTimeout(500);
  ok('and with the last one that height goes', !(await heights()).includes('who'), await heights());
  await page.context().close();
}

// ---- the keys ----
if (part('keys')) {
  const p = await open();
  const { page } = p;
  await p.go('hall|');
  const focus = () => page.evaluate(() => document.activeElement.textContent.trim());
  for (const [what, q] of [['Tilt', '.map-tilt button.tilt'], ['how much is there', '.map-tilt [data-measure=much]'], ['Tree', '.viewswitch [data-way=tree]'], ['Map', '.viewswitch [data-way=map]']]) {
    await page.locator(q).focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1000);
    ok(`after Enter on ${what} the keys are still there`, (await focus()) === what, await focus());
  }
  await page.evaluate(() => { window.browser.open('about'); window.browser.plane.chosen = undefined; });
  await p.settle(700);
  await page.locator('.dock button').first().focus();
  await page.keyboard.press('ArrowDown');
  await p.settle(500);
  ok('an arrow on a button of a panel chooses nothing on the map', (await page.evaluate(() => window.browser.plane.chosen ?? '')) === '', await page.evaluate(() => window.browser.plane.chosen));
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('ArrowDown');
  await p.settle(500);
  ok('with the keys nowhere it does', (await page.evaluate(() => window.browser.plane.chosen ?? '')) !== '');
  ok('no errors', !p.errors.length, p.errors);
  await page.context().close();
}
await browser.close();
end();
