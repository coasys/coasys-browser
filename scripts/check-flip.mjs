/**
 * The DNA is the other side of the space: the ground with the map turns over and back, and one is where one was, to the pixel. What is
 * not of the map stands still. Without a node; with AD4M_WORLD (`people-world.mjs`, `world-coasys.mjs`) also two people in a call, and a link.
 *
 *   PORT=… node scripts/check-flip.mjs [folder for pictures]
 *   PORT=… ONLY=time node scripts/check-flip.mjs         the frames of a turn with 2,000 things: alone, on a quiet machine
 */
import { readFileSync } from 'node:fs';
import { base, counter, launch, person, poll, sourceOf } from './lib.mjs';
import { street } from './street.mjs';
const { ok, end } = counter();
const [shots] = process.argv.slice(2);
const only = process.env.ONLY?.split(',');
const browser = await launch();
const place = street('street', 260);
const BUTTON = '.bar [data-dna]';

const open = async (name, how = {}, n = place) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', ...how });
  const p = await person(context, { shots, name: `${name}-`, shut: true, one: true });
  await p.page.evaluate((t) => { localStorage.setItem('been-in', JSON.stringify(['street|'])); window.browser.world.hold('street', t); }, n);
  await p.go('street|');
  return p;
};
const up = (p) => p.page.evaluate(() => { const { flip, plane } = window.browser; const e = document.querySelector('.flipside'); return { back: Boolean(e?.checkVisibility()), map: getComputedStyle(document.querySelector('.stage')).visibility === 'visible', at: plane.current, word: flip?.at?.word, turning: Boolean(flip?.turning) }; });
const isUp = async (p, back, word) => { const s = await up(p); return !s.turning && s.back === back && s.map === !back && s.at === 'street|' && (word === undefined || s.word === word); };
const press = async (p) => { await p.page.locator(BUTTON).click(); await p.settle(150); };
/** Where the camera is, and every thing of the map with its size, as it is drawn. */
const spot = (p) => p.page.evaluate(() => { const { plane, map, world } = window.browser; const s = map.spots(); return JSON.stringify([plane.cam, [...s.x], [...s.y], [...s.r].slice(0, 400), world.modeOf(plane.current)]); });
const focus = (p) => p.page.evaluate(() => { const e = document.activeElement; return e?.matches('.flipside h1') ? 'head' : e?.matches('[data-dna]') ? 'button' : e?.dataset?.kindOf ? 'kind' : e?.className || e?.tagName; });
const parts = {
  async turn() {
    const p = await open('turn');
    const { page } = p;
    await page.mouse.move(900, 500);
    await page.mouse.wheel(0, -500);
    await p.settle(700);
    const was = await spot(p);
    const bar = () => page.evaluate(() => [...document.querySelectorAll('.bar we-button, .bar button, .horizon i')].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2].map(Math.round).join(); }).join('|'));
    const [stood, side] = [await bar(), await page.locator(BUTTON).evaluate((e) => e.label)];
    await page.locator(BUTTON).click();
    const half = await page.evaluate(async () => { const { flip } = window.browser; const all = document.getAnimations().filter((a) => flip?.turning && a.effect.getKeyframes().some((k) => /rotateY/.test(k.transform))); const ms = all[0]?.effect.getTiming().duration; for (const a of all) a.pause(), (a.currentTime = 150); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return { of: all.map((a) => a.effect.target.className.split(' ')[0]).sort(), ms, tools: getComputedStyle(document.querySelector('.tools')).visibility }; });
    ok('the ground, the map, the people on it and the back turn, for about half a second', half.of.join() === 'flipside,ground,others,stage' && half.ms > 400 && half.ms < 700, half);
    ok('and the tools of the map are away while it turns', half.tools === 'hidden', half);
    ok('the bar stands still meanwhile', (await bar()) === stood, [stood, await bar()]);
    await p.shot('half');
    await page.evaluate(() => { for (const a of document.getAnimations()) if (a.playState === 'paused' && a.effect.target.matches('.ground, .stage, .others, .flipside')) a.play(); });
    await p.settle();
    ok('“DNA” turns it: the back is up, and one is no level further', await isUp(p, true, ''), await up(p));
    ok('the button says which side is up', side !== (await page.locator(BUTTON).evaluate((e) => e.label)) && /this side is up/.test(await page.locator(BUTTON).evaluate((e) => e.label)), [side, await page.locator(BUTTON).evaluate((e) => e.label)]);
    ok('the bar is as it was', (await bar()) === stood, [stood, await bar()]);
    ok('all of the DNA page is there', /Garden street/.test(await page.locator('.flipside').innerText()) && (await page.locator('.flipside .dna-module').count()) >= 1 && (await page.locator('.flipside .dna-add').count()) === 1);
    await p.shot('back');
    const foot = () => page.evaluate(() => [document.querySelector('.flipside > .page').getBoundingClientRect().bottom, document.querySelector('.askline').getBoundingClientRect().top, document.querySelector('.askline').hidden]);
    const [low, line, none] = await foot();
    ok('the line stands in the page, under the name, and the page goes down to the end of the window', !none && line < 400 && low >= 899 && (await page.locator('.askline').count()) === 1, [low, line, none]);
    // It is higher than the window here: what the wheel does is asked, and not how long the page is.
    await page.evaluate(() => { document.querySelector('.flipside .dna').style.minHeight = '1700px'; });
    await page.mouse.move(100, 870);
    await page.mouse.wheel(0, 200);
    ok('the wheel goes with the page from the edge below it too', await poll(async () => (await page.evaluate(() => document.querySelector('.flipside > .page').scrollTop)) > 0, 2000));
    await page.mouse.move(500, 600);
    for (let i = 0; i < 25; i++) await page.mouse.wheel(0, 400);
    await page.waitForTimeout(300);
    const s = await page.evaluate(() => { const e = document.querySelector('.flipside > .page'); return [e.scrollTop, e.scrollHeight - e.clientHeight]; });
    ok('the wheel goes to its end and turns nothing', s[1] > 0 && s[0] >= s[1] - 1 && (await isUp(p, true)), [s, await up(p)]);
    await page.keyboard.down('Control');
    for (const by of [500, 500, -500, -500]) await page.mouse.wheel(0, by);
    await page.keyboard.up('Control');
    await p.settle(400);
    ok('nor do two fingers, either way', await isUp(p, true), await up(p));
    await press(p);
    ok('the same button turns it back', await isUp(p, false), await up(p));
    ok('to the same spot and size, every thing of it', (await spot(p)) === was);
    // Pressed on the way it goes back at once.
    await page.evaluate((q) => document.querySelector(q).click(), BUTTON);
    await page.waitForTimeout(120);
    await page.evaluate((q) => document.querySelector(q).click(), BUTTON);
    await p.settle(300);
    ok('pressed on the way it goes back the way it came', (await isUp(p, false)) && (await spot(p)) === was, await up(p));
    const mind = await page.evaluate(() => { const e = document.querySelector('.stage'); return [getComputedStyle(e).transform, e.inert, document.body.className]; });
    ok('and nothing of it stays on the map', mind[0] === 'none' && !mind[1] && !/flip/.test(mind[2]), mind);
    // What came while the back was up.
    await press(p);
    await page.evaluate(() => window.browser.send('street', 'Goal', 'create', { title: 'A bench in the sun' }));
    await page.waitForTimeout(500);
    await press(p);
    await p.settle(700);
    ok('what came meanwhile is on the map', await page.evaluate(() => window.browser.world.map('street|').things.some((t) => t.name === 'A bench in the sun')));
    ok('nothing went wrong on the page', !p.errors.length, p.errors);
  },
  async keys() {
    const p = await open('keys');
    const { page } = p;
    const was = await spot(p);
    await page.locator(`${BUTTON} button`).focus();
    await page.keyboard.press('Enter');
    await p.settle(200);
    ok('with the keys: the focus goes to the head of the back', (await isUp(p, true)) && (await focus(p)) === 'head', [await focus(p), await up(p)]);
    await page.keyboard.press('Tab');
    ok('and on into it, not into the map', await page.evaluate(() => Boolean(document.activeElement.closest('.flipside'))), await focus(p));
    for (const k of ['ArrowDown', 't', 'n', '+', '0', 'y', 'c', '1']) await page.keyboard.press(k);
    await page.waitForTimeout(400);
    ok('the keys of the map do nothing there', (await isUp(p, true)) && !(await page.locator('.edit:visible, .writer:visible').count()), await up(p));
    await page.keyboard.press('Escape');
    await p.settle(200);
    ok('Esc turns it back, and the focus is where it was', (await isUp(p, false)) && (await focus(p)) === 'button', [await focus(p), await up(p)]);
    ok('to the same spot', (await spot(p)) === was);
    await page.keyboard.press('Escape');
    await p.settle(500);
    ok('the next one leads out of the place, as ever', (await p.at()) !== 'street|', await p.at());
    ok('nothing went wrong on the page', !p.errors.length, p.errors);
  },
  async word() {
    const p = await open('word');
    const { page } = p;
    const id = 'street|t3';
    await page.evaluate((i) => window.browser.hands.choosing(i), id);
    await p.settle(700);
    const was = await spot(p);
    await page.locator('.inspector [data-kind-of]').click();
    await p.settle(200);
    ok('from a chosen thing “Its kind” opens the back at that kind', (await isUp(p, true, 'Task')) && /Something one of us does/.test(await page.locator('.flipside .dna-side').innerText()) && (await page.locator('.flipside .river g[data-word=Task][data-lit]').count()) === 1, await up(p));
    await p.shot('kind');
    await page.locator('.flipside .river g[data-word=Plant]').click();
    ok('another kind there', (await isUp(p, true, 'Plant')) && /needs water/.test(await page.locator('.flipside .dna-side').innerText()), await up(p));
    await page.keyboard.press('Alt+ArrowLeft');
    await p.settle(200);
    ok('back leads to the one before', await isUp(p, true, 'Task'), await up(p));
    await page.keyboard.press('Alt+ArrowLeft');
    await p.settle(300);
    ok('and then to the map, the thing still chosen', (await isUp(p, false)) && (await page.evaluate(() => window.browser.hands.chosen)) === id && (await spot(p)) === was, [await up(p), await page.evaluate(() => window.browser.hands.chosen)]);
    await page.locator('.bar [data-went=forward]').click();
    await p.settle(200);
    ok('forward turns it again, at that kind', await isUp(p, true, 'Task'), await up(p));
    await page.locator('.flipside [data-word="!edit Task"]').click();
    ok('the form opens on the back', await page.waitForSelector('dialog.kind', { timeout: 3000 }).then(() => true, () => false));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    ok('and Esc closes the form first', !(await page.locator('dialog.kind[open]').count()) && (await isUp(p, true)), await up(p));
    await page.locator('.flipside .dna-back').click();
    await page.locator('.flipside .dna-add').click();
    await page.locator('.flipside [data-bundle] .dna-yes').first().click();
    ok('a set is asked about there too', await page.waitForSelector('dialog.trust', { timeout: 3000 }).then(() => true, () => false));
    await page.keyboard.press('Escape');
    ok('on the back there is no switch: it is of the map', !(await page.locator('.viewswitch').isVisible()));
    await page.evaluate(() => window.browser.mode('list'));
    await p.settle(700);
    ok('the list asked for there turns it back and is shown', (await page.evaluate(() => window.browser.world.modeOf('street|'))) === 'list' && (await up(p)).back === false, await up(p));
    await page.evaluate(() => window.browser.mode('data'));
    await p.settle();
    // Out of the place from its back, and back again.
    await press(p);
    await page.locator('.bar').getByText('Home', { exact: true }).click();
    await p.settle(500);
    ok('the way at the top leads out from the back too', (await up(p)).at === 'home' && !(await up(p)).back, await up(p));
    await page.locator('.bar [data-went=back]').click();
    await p.settle(500);
    ok('and back is the back of the place again', await isUp(p, true), await up(p));
    ok('nothing went wrong on the page', !p.errors.length, p.errors);
  },
  async calm() {
    const p = await open('calm', { reducedMotion: 'reduce' });
    await p.page.locator(BUTTON).click();
    const how = await p.page.evaluate(() => document.getAnimations().filter((a) => a.effect.target?.matches?.('.flipside, .stage, .ground')).map((a) => [a.effect.target.className, Object.keys(a.effect.getKeyframes()[0]).filter((k) => /opacity|transform/.test(k)).join()]));
    ok('who wants less motion gets a soft change, and nothing turns', how.some(([e, k]) => /flipside/.test(e) && k === 'opacity') && !how.some(([, k]) => /transform/.test(k)), how);
    await p.settle();
    ok('and it is up', await isUp(p, true), await up(p));
    await press(p);
    ok('and down', await isUp(p, false), await up(p));
  },
  async light() {
    const p = await open('light');
    const seen = [];
    for (const look of ['glow-dark', 'glow-light']) {
      await p.page.evaluate((l) => window.browser.look.choose(l), look);
      await p.settle(500);
      await press(p);
      await p.shot(look);
      seen.push(await p.page.evaluate(() => [getComputedStyle(document.querySelector('.flipside')).backgroundImage, getComputedStyle(document.querySelector('.ground > .of-space') ?? document.body).backgroundImage]));
      await press(p);
    }
    ok('the back has a ground of its own, dark and light', seen.every(([a, b]) => a !== 'none' && a !== b) && seen[0][0] !== seen[1][0], seen.map(([a]) => a.slice(0, 90)));
  },
  async phone() {
    const p = await open('phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await p.page.locator('.bar [data-about]').click();
    await p.page.locator('button.dna', { hasText: 'What can be here' }).click();
    await p.settle(300);
    ok('phone: from “About this place” to its back', await isUp(p, true, ''), await up(p));
    await p.shot('back');
    await p.page.locator('.flipside .acts .front').click();
    await p.settle(300);
    ok('phone: with a button there that turns it back', await isUp(p, false), await up(p));
    await p.page.evaluate(() => window.browser.open(''));
  },
  async two() {
    const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
    const { dids, garden } = world;
    const at = { mira: `${sourceOf(world.mira, garden.uuid)}|`, yuki: `${sourceOf(world.yuki, garden.yuki)}|` };
    const come = async (n) => person(await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'] }), { ...world[n], shots, name: `two-${n}-`, shut: true, strip: true, one: true });
    const [mira, yuki] = await Promise.all([come('mira'), come('yuki')]);
    await Promise.all([mira.go(at.mira), yuki.go(at.yuki)]);
    const call = (p) => p.page.evaluate(() => { const { calls, world, plane } = window.browser; return calls.press(world.at(plane.current), []); });
    await call(mira);
    await poll(async () => (await yuki.call()).button?.live, 20000);
    await call(yuki);
    const seen = (p, did) => p.until((d) => document.querySelector(`figure[data-did="${d}"][data-seen]`), did, 40000);
    ok('two are in a call and see each other', (await seen(mira, dids.yuki)) && (await seen(yuki, dids.mira)));
    const onMap = (p) => p.page.evaluate(() => document.querySelectorAll('.call-people > figure').length);
    ok('their pictures stand on the map', await poll(async () => (await onMap(mira)) > 0, 8000), await onMap(mira));
    const marked = (p, did) => p.page.evaluate((d) => ({ row: Boolean(document.querySelector(`.whohere [data-who="${d}"] .who[data-back]`)), picture: Boolean(document.querySelector(`figure[data-did="${d}"][data-back]`)), says: document.querySelector(`.whohere [data-who="${d}"]`)?.title }), did);
    ok('nobody is marked at first', !(await marked(yuki, dids.mira)).row && !(await marked(yuki, dids.mira)).picture);
    const talk = await mira.page.locator('.call').boundingBox();
    await press(mira);
    ok('on the back the row of the call stands where it stood, with the pictures', JSON.stringify(await mira.page.locator('.call').boundingBox()) === JSON.stringify(talk) && (await poll(async () => (await onMap(mira)) === 0, 3000)) && (await mira.page.locator(`.call figure[data-did="${dids.yuki}"]`).isVisible()), [await onMap(mira), talk, await mira.page.locator('.call').boundingBox()]);
    ok('the other one sees a DNA mark at their face and at their picture', await poll(async () => { const m = await marked(yuki, dids.mira); return m.row && m.picture && /its DNA/.test(m.says); }), await marked(yuki, dids.mira));
    await yuki.settle(500);
    await Promise.all([mira.shot('back'), yuki.shot('map')]);
    await press(mira);
    ok('turned back the mark is gone, and the pictures are on the map again', (await poll(async () => { const m = await marked(yuki, dids.mira); return !m.row && !m.picture; })) && (await poll(async () => (await onMap(mira)) > 0)), [await marked(yuki, dids.mira), await onMap(mira)]);
    // A link to a kind.
    const kind = await mira.page.evaluate((s) => window.browser.world.allOf(s)?.kinds?.[0]?.name ?? window.browser.engine.open(s, '').match(/NAME (\w+)/)?.[1] ?? '', at.mira.slice(0, -1));
    await mira.page.evaluate(([s, w]) => window.browser.flip.open(s, { word: w }), [at.mira.slice(0, -1), 'Topic']);
    await mira.settle(300);
    await mira.page.locator('.flipside .acts .copy').click();
    const link = await mira.page.evaluate(() => navigator.clipboard.readText());
    ok('a link to it can be copied', /#to=neighbourhood.*&dna=Topic$/.test(link) && link.startsWith('https://app.coasys.app/#'), [link, kind]);
    await yuki.page.evaluate((h) => (location.hash = h), new URL(link).hash);
    ok('and leads the other one to that kind, on the back', await yuki.until(([l, w]) => { const { flip, plane } = window.browser; return plane.current === l && flip.at?.word === w && !flip.turning; }, [at.yuki, 'Topic'], 30000), await up(yuki));
    for (const p of [mira, yuki]) { ok('nothing went wrong on the page', !p.errors.length, p.errors); await p.page.evaluate(() => window.browser.calls.leave()); }
  },
  async time() {
    const p = await open('time', {}, street('street', 2000));
    await p.settle(1500);
    const all = [];
    // `before`: the longest from the press till it moves. `worst`: the longest from there till a tenth of a second after it.
    for (let i = 0; i < 10; i++) {
      all.push(await p.page.evaluate(async (q) => {
        const { flip } = window.browser;
        const frames = [];
        let [last, on] = [0, true];
        const tick = (t) => { if (last) frames.push([t, t - last]); last = t; if (on) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        await new Promise((r) => requestAnimationFrame(r));
        document.querySelector(q).click();
        while (flip.turning) await new Promise((r) => requestAnimationFrame(r));
        for (let k = 0; k < 6; k++) await new Promise((r) => requestAnimationFrame(r));
        on = false;
        return { back: Boolean(flip.at), began: Math.round(flip.took.began - flip.took.asked), before: Math.round(Math.max(...frames.filter(([t]) => t <= flip.took.began).map(([, f]) => f))), worst: Math.round(Math.max(...frames.filter(([t]) => t > flip.took.began).map(([, f]) => f)) * 10) / 10, n: frames.length };
      }, BUTTON));
      await p.page.waitForTimeout(500);
    }
    for (const t of all) console.log(`     ${JSON.stringify(t)}`);
    ok('with 2,000 things a turn begins within 100 ms, also the first', all.every((t) => t.began < 100), all.map((t) => t.began));
    ok('and from then to its end no frame takes more than 32 ms', all.every((t) => t.worst <= 32), all.map((t) => t.worst));
  },
};
const run = Object.entries(parts).filter(([n]) => (only ? only.includes(n) : n !== 'time' && (n !== 'two' || process.env.AD4M_WORLD)));
for (const [name, go] of run) await go().catch((e) => ok(`${name}: it went to its end`, false, String(e).split('\n')[0]));
await browser.close();
end();
