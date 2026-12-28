/**
 * A zoom is smooth when Chrome has little to work out at its start and its end. How many elements it works out anew does not
 * depend on how busy the machine is, so this can be checked: over the server of `serve.sh`, on the level with the largest views.
 *
 *   PORT=4177 node scripts/check-restyle.mjs
 *
 * What makes it all of them: a value handed down that is changed at the root or at the plane; a rule with a star or a
 * :not() alone behind a class that comes and goes with a zoom; an attribute written again as it was. `cost.mjs --long` finds which.
 */
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const { page, go, settle } = await person(await browser.newContext({ viewport: { width: 1600, height: 900 } }), {});
/** It was 230 to 370 when this was written, and 4000 before that. */
const MOST = 900;
const VIEWS = ['coasys|', 'tool-library|', 'field-guide|', 'circle|Poll'];
await go('examples|');
const zoom = async (id) => { await page.evaluate((x) => window.browser.plane.enter(x), id); await settle(700); await page.evaluate(() => window.browser.plane.out()); await settle(700); };
// Once over, so that every view is there.
for (const v of VIEWS) await zoom(v);
const all = await page.evaluate(() => document.querySelectorAll('*').length);
const cdp = await page.context().newCDPSession(page);
const ev = [];
cdp.on('Tracing.dataCollected', (e) => ev.push(...e.value));
await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink.user_timing'] } });
for (const v of VIEWS) await zoom(v);
const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
await cdp.send('Tracing.end');
await done;
const marks = ev.filter((e) => e.name === 'zoom-start' || e.name === 'zoom-end').sort((a, b) => a.ts - b.ts);
const worked = ev.filter((e) => e.name === 'UpdateLayoutTree').map((e) => ({ ts: e.ts, n: e.args?.elementCount ?? e.args?.beginData?.elementCount ?? 0 }));
const most = (name, from, to) => marks.filter((m) => m.name === name).map((m) => Math.max(0, ...worked.filter((w) => w.ts > m.ts + from && w.ts < m.ts + to).map((w) => w.n)));
const [start, arrival] = [most('zoom-start', -20_000, 150_000), most('zoom-end', -30_000, 150_000)];
ok(`there is something to work out: ${all} elements and what is in We's own, ${start.length} zooms`, all > 2000 && start.length === 2 * VIEWS.length, [all, start.length]);
ok(`at the start of a zoom few of them: ${start.join(', ')}`, Math.max(...start) < MOST, start);
ok(`and when it arrives: ${arrival.join(', ')}`, Math.max(...arrival) < MOST, arrival);
// The rules name the parts of a frame one by one: one they do not know would stay to be seen at rest.
const known = ['disc', 'cap', 'orb', 'under-it', 'faces', 'kids', 'fold', 'turn', 'tie-dot', 'face', 'back', 'rect', 'edit'];
const parts = new Set();
for (const way of [[], ['examples|'], ['examples|', 'hall|'], ['examples|', 'hall|', 'hall|Task'], ['examples|', 'hall|', 'hall|Task', 'hall|t-roof'], ['examples|', 'shelf|'], ['examples|', 'circle|Poll']]) { await page.evaluate((w) => window.browser.plane.go(['home', ...w]), way); await settle(); for (const c of await page.evaluate(() => [...document.querySelectorAll('.frame > *')].map((e) => e.classList[0] ?? e.tagName))) parts.add(c); }
ok(`every part of a frame is one the rules know: ${[...parts].join(', ')}`, [...parts].every((p) => known.includes(p)), [...parts].filter((p) => !known.includes(p)));
end();
