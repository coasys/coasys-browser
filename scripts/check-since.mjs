/**
 * The next morning: who was away reads in one line what others did meanwhile, and goes through it. Mira and Yuki at two nodes; Mira
 * leaves, Yuki makes, colours, takes, moves, deletes, writes and calls, and Mira comes back. Mira's clock is set apart from Yuki's by
 * some minutes both ways, and moved on to the next morning. Over `people-world.mjs` and `world-since.mjs`.
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-since.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const browser = await launch();
const MIN = 60_000;
/** The clock of the page is this far from the real one: kept in the page's store, so that it holds through a reload. */
const CLOCK = () => {
  const Real = Date;
  const off = () => Number(localStorage.getItem('clock') ?? 0);
  class Shifted extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + off()); }
    static now() { return Real.now() + off(); }
  }
  window.Date = Shifted;
};
const SOA = 'we://bundle/project-management/StateOfAffair';
const open = async (n, more = {}) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', ...more });
  await context.addInitScript(CLOCK);
  if (more.colorScheme === 'light') await context.addInitScript(() => localStorage.setItem('look', 'glow-light'));
  return person(context, { ...world[n], one: true, shut: true, strip: true, shots: process.argv[2], name: `${n}-` });
};
const uuid = (n) => (n === 'mira' ? world.since.uuid : world.since.yuki);
const at = (n) => `${sourceOf(world[n], uuid(n))}|`;
const [mira, yuki] = [await open('mira'), await open('yuki')];
const outside = new Ad4mClient(world.yuki.url, world.yuki.admin);
const space = (await outside.perspective.all()).find((x) => x.uuid === world.since.yuki);
const things = (p) => p.page.evaluate(() => window.browser.world.map(window.browser.plane.current)?.things.map((t) => t.name) ?? []);
const enter = async (p, n) => { await p.go(at(n)); await p.until(() => window.browser.world.map(window.browser.plane.current)?.things.length >= 4, null, 30000); await p.settle(1500); };
const home = async (p) => { await p.go(); await p.settle(600); };
const line = (p) => p.page.evaluate(() => { const e = document.querySelector('.since:not([hidden])'); return e ? [e.querySelector('b').textContent, ...[...e.querySelectorAll('button.num')].map((b) => b.textContent)] : null; });
const clock = (p, ms) => p.page.evaluate((m) => localStorage.setItem('clock', String(m)), ms);
const kept = (p) => p.page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('since ')).map(([, v]) => JSON.parse(v)));
const shining = (p) => p.page.evaluate(() => { const { since, world, plane } = window.browser; const m = world.map(plane.current); return [...(since().shines() ?? [])].map((id) => m?.things[m.at.get(id)]?.name).filter(Boolean).sort(); });

const make = (id, title, status, requires) => ({ op: 'create', class: SOA, id: `soa://${id}`, values: { title, ...(status ? { status } : {}), ...(requires ? { requires } : {}) } });
const set = (id, values) => ({ op: 'update', class: SOA, id: `soa://${id}`, set: values });
const write = (...ops) => space.mutate(ops, { returns: { kind: 'none' } });
const needs = async (id, child) => space.mutate([{ op: 'update', class: SOA, id: `soa://${id}`, add: { requires: [child] } }], { returns: { kind: 'none' } });

await mira.page.evaluate(() => localStorage.removeItem('clock'));
await enter(mira, 'mira');
ok('the first time in a place there is no line', (await line(mira)) === null && (await poll(async () => (await kept(mira)).length === 1, 15000)), [await line(mira), await kept(mira)]);
await enter(yuki, 'yuki');
// Before Mira leaves, Yuki does something: Mira sees it, and it is not new to her, whatever the clocks say.
await write(set('five', { status: 'yellow' }), make('before', 'This was there when Mira left', 'red'));
await needs('goal', 'soa://before');
ok('what somebody does while I look is there', await poll(async () => (await things(mira)).includes('This was there when Mira left'), 20000), await things(mira));
// Mira's clock is 7 minutes behind: what she saw is stamped after she left, by her clock.
await clock(mira, -7 * MIN);
await mira.settle(200);
await home(mira);

// ---- away ----
await clock(mira, 0);
await write(make('new1', 'A state made while Mira was away', 'red'), make('new2', 'Another one made meanwhile', 'yellow'));
await needs('goal', 'soa://new1');
await needs('goal', 'soa://new2');
await write(set('one', { status: 'yellow' }), set('two', { status: 'green' }), set('three', { assignee: 'Yuki Tanaka' }));
await write(set('four', { title: 'A call is one line in the chat' }));
await write(make('gone', 'Made and taken away again', 'red'));
await needs('goal', 'soa://gone');
await write({ op: 'delete', class: SOA, id: 'soa://gone' });
const yukiHas = () => yuki.page.evaluate(() => window.browser.world.map(window.browser.plane.current)?.things.find((t) => t.name === 'This was there when Mira left')?.id);
await poll(async () => Boolean(await yukiHas()), 15000);
await yuki.settle(800);
const moved = await yuki.page.evaluate((id) => window.browser.world.putThere(window.browser.plane.current, id, 0.12, 0.08) ?? '', await yukiHas());
ok('the other one puts a thing somewhere by hand', moved === '', moved);
const began = new Date(Date.now() - 34 * MIN).toISOString();
await space.mutate([
  { op: 'create', class: 'work://Call', id: 'work://call1', values: { title: 'Planning', place: 'ad4m://self', started: began, ended: new Date().toISOString() } },
  ...['Who takes the tree?', 'I do', 'Then I write the check'].map((text, i) => ({ op: 'create', class: 'work://Message', id: `work://m${i}`, values: { text, on: 'ad4m://self' } })),
], { returns: { kind: 'none' } });
await new Promise((r) => setTimeout(r, 4000));

// ---- the next morning ----
// Under a day in all the check: what is asked for goes a day back.
const NIGHT = 5 * 60 * MIN;
await clock(mira, NIGHT);
await enter(mira, 'mira');
const WANT = ['2 new', '1 became yellow', '1 is true', '1 taken', '1 moved', '1 changed', '3 messages', 'a call of 34 min'];
ok('the next morning one line says what is new', await poll(async () => (await line(mira))?.slice(1).join(', ') === WANT.join(', '), 20000), [await line(mira), WANT]);
ok('and since when', /^Since (yesterday )?\d\d:\d\d:$/.test((await line(mira))?.[0] ?? ''), (await line(mira))?.[0]);
ok('what was there when I left is not new, though my clock was behind', !(await shining(mira)).includes('This was there when Mira left') || (await shining(mira)).length === 7, await shining(mira));
const SHINE = ['A call is one line in the chat', 'A state made while Mira was away', 'Another one made meanwhile', 'Loose notes wait at the edge', 'The map can be read', 'The tree has lines', 'This was there when Mira left'];
ok('what is new or changed shines on the map, and nothing else', JSON.stringify(await shining(mira)) === JSON.stringify(SHINE), await shining(mira));

/** Nothing of the line lies on a name, on the call button or on a tool. */
const covers = (p) => p.page.evaluate(() => {
  const b = document.querySelector('.since').getBoundingClientRect();
  const hit = (q) => q.width > 0 && q.x < b.right - 1 && q.right > b.x + 1 && q.y < b.bottom - 1 && q.bottom > b.y + 1;
  const { map } = window.browser;
  const stage = document.querySelector('.stage').getBoundingClientRect();
  const names = [...map.said.values()].filter(([x, y, r, d]) => hit(new DOMRect(x + stage.x, y + stage.y, r - x, d - y))).length;
  const pieces = [...document.querySelectorAll('.map-near > button, .bar button, .tools button, .sift button, .map-legend button, .call, .rail button, .map-takes .taker, .rim button, .whohere button')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && hit(e.getBoundingClientRect())).map((e) => `${e.className} ${e.textContent.slice(0, 20)}`);
  const inside = b.x >= 0 && b.right <= innerWidth && b.y >= 0;
  return { names, pieces, inside };
});
const clear = async (p) => { const c = await covers(p); return c.inside && !c.names && !c.pieces.length; };
await mira.settle(1200);
ok('the line covers no name, no tool and nothing to press', await clear(mira), await covers(mira));
await mira.shot('1-line');

const chosen = () => mira.page.evaluate(() => { const { hands, world, plane } = window.browser; const m = world.map(plane.current); return hands.chosen ? m.things[m.at.get(hands.chosen)]?.name : ''; });
const press = (text) => mira.page.locator('.since button.num', { hasText: text }).click();
await press('2 new');
await mira.settle(1500);
const first = await chosen();
ok('a press on a number goes to the first of them, which is chosen', ['A state made while Mira was away', 'Another one made meanwhile'].includes(first), first);
ok('and what was looked at shines no more', !(await shining(mira)).includes(first), await shining(mira));
ok('the line still covers nothing, beside what is said of the thing', await clear(mira), await covers(mira));
await mira.shot('2-gone-to');
await press('2 new');
await mira.settle(1500);
const second = await chosen();
ok('pressed again it goes to the next', second !== first && ['A state made while Mira was away', 'Another one made meanwhile'].includes(second), [first, second]);
ok('the line itself stays as it was', (await line(mira))?.slice(1).join(', ') === WANT.join(', '), await line(mira));
await mira.page.keyboard.press('Escape');
await mira.settle(600);

// The list.
await mira.page.locator('.bar [data-mode=list]').click();
await mira.settle(900);
const rows = () => mira.page.evaluate(() => [...document.querySelectorAll('.list-row .name b')].map((b) => b.textContent).sort());
const select = mira.page.locator('.sift select[name=since]');
ok('the list offers “New since …” among what one filters by', await poll(async () => (await select.count()) === 1 && /New since (yesterday )?\d\d:\d\d/.test(await select.textContent())), await select.textContent().catch(() => null));
await select.selectOption('1');
await mira.settle(1200);
ok('and leaves in the list just what is new or changed', await poll(async () => JSON.stringify(await rows()) === JSON.stringify(SHINE)), await rows());
ok('over the list it covers neither the filter nor a row', await clear(mira) && await mira.page.evaluate(() => { const b = document.querySelector('.since').getBoundingClientRect(); return [...document.querySelectorAll('.sift .line > *, .list-row .name b, .list-head, .list-cols .head')].every((e) => { const q = e.getBoundingClientRect(); return !q.width || q.y >= b.bottom - 1 || q.bottom <= b.y + 1 || q.x >= b.right || q.right <= b.x; }); }), await covers(mira));
await mira.shot('3-list');
await mira.page.locator('.sift .clear').click();
await mira.page.locator('.bar [data-mode=data]').click();
await mira.settle(1500);
await press('3 messages');
await mira.settle(1500);
ok('the messages are in the talk, which one press opens', await mira.page.locator('.side .west, .west .side, aside.west:not([hidden])').count() > 0 && (await mira.says()) !== undefined && (await mira.page.locator('aside.west:not([hidden])').textContent()).includes('Then I write the check'), await mira.page.locator('aside.west').textContent().catch(() => null));
ok('and the line covers nothing beside it', await clear(mira), await covers(mira));
await mira.page.evaluate(() => window.browser.open(''));
await mira.settle(900);

// In a call, with its window at the left and as a strip under the bar.
await mira.page.locator('.bar button[aria-label*="all"]').first().click();
await mira.page.waitForSelector('.call:not([hidden])', { timeout: 15000 });
await mira.settle(2500);
ok('in a call the line is still there and covers nothing of it', Boolean(await line(mira)) && await clear(mira), [await line(mira), await covers(mira), await mira.page.evaluate(() => document.querySelector('.call')?.dataset.size)]);
await mira.shot('2b-call');
await mira.page.evaluate(() => { window.browser.calls.grow('middle'); });
await mira.settle(2500);
ok('nor with the call as a window', await mira.page.evaluate(() => document.querySelector('.call')?.dataset.size === 'middle') && await clear(mira), [await covers(mira), await mira.page.evaluate(() => document.querySelector('.call')?.dataset.size)]);
await mira.shot('2c-call-window');
await mira.page.evaluate(() => { window.browser.calls.grow('small'); });
await mira.settle(900);
await mira.page.evaluate(() => window.browser.calls.leave());
await mira.settle(2500);
await mira.page.locator('.since .x').click();
await mira.settle(900);
ok('put away, the line is gone and nothing shines', (await line(mira)) === null && !(await shining(mira)).length, [await line(mira), await shining(mira)]);
await home(mira);
await enter(mira, 'mira');
ok('and it does not come back when one comes and goes', (await line(mira)) === null, await line(mira));

// ---- again, with my clock ahead ----
await clock(mira, NIGHT + 7 * MIN);
await mira.settle(200);
await home(mira);
await new Promise((r) => setTimeout(r, 1500));
await clock(mira, NIGHT);
await write(set('five', { status: 'green' }), make('later', 'Made just after Mira left again', 'red'));
await needs('goal', 'soa://later');
await new Promise((r) => setTimeout(r, 4000));
await mira.page.evaluate(() => localStorage.setItem('clock-at', '1'));
await clock(mira, 2 * NIGHT);
await enter(mira, 'mira');
ok('what was done just after I left is new, though my clock was ahead', await poll(async () => (await line(mira))?.slice(1).join(', ') === '1 new, 1 is true', 20000), await line(mira));
ok('and it says since when that was', /^Since (yesterday |\w+day )?\d\d:\d\d:$/.test((await line(mira))?.[0] ?? ''), (await line(mira))?.[0]);

// ---- a reload, and a short absence ----
await mira.page.reload();
await mira.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
await enter(mira, 'mira');
await mira.settle(4000);
ok('after a reload nothing is said', (await line(mira)) === null, await line(mira));
await home(mira);
await write(set('four', { status: 'yellow' }));
await new Promise((r) => setTimeout(r, 2000));
await clock(mira, 2 * NIGHT + 20 * MIN);
await enter(mira, 'mira');
await mira.settle(3000);
ok('nor after twenty minutes away', (await line(mira)) === null, await line(mira));
// ---- a phone, and the light theme ----
const phone = await open('mira', { viewport: { width: 390, height: 844 }, colorScheme: 'light', hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
await enter(phone, 'mira');
await poll(async () => (await kept(phone)).length === 1, 15000);
await home(phone);
await write(make('phone1', 'Seen first on the phone', 'red'), set('four', { status: 'green' }));
await needs('goal', 'soa://phone1');
await space.mutate([{ op: 'create', class: 'work://Message', id: 'work://m9', values: { text: 'Good morning', on: 'ad4m://self' } }], { returns: { kind: 'none' } });
await new Promise((r) => setTimeout(r, 3000));
await clock(phone, NIGHT);
await enter(phone, 'mira');
ok('on a phone too', await poll(async () => (await line(phone))?.slice(1).join(', ') === '1 new, 1 is true, 1 message', 20000), await line(phone));
await phone.settle(1500);
ok('there it lies in the window and on nothing', await clear(phone), await covers(phone));
await phone.shot('4-phone');
await phone.page.evaluate(() => window.browser.look.choose('glow-dark'));
await phone.settle(900);
await phone.shot('4-phone-dark');
await phone.page.evaluate(() => window.browser.look.choose('glow-light'));
await phone.settle(600);
await phone.page.locator('.since button.num', { hasText: '1 new' }).click();
await phone.settle(1500);
ok('and a press goes to it', (await shining(phone)).join() !== '' && !(await shining(phone)).includes('Seen first on the phone'), await shining(phone));
await phone.shot('5-phone-gone-to');
// ---- a tab left open over night ----
await clock(mira, 2 * NIGHT + 25 * MIN);
await enter(mira, 'mira');
const hide = (p, yes) => p.page.evaluate((y) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => y }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (y ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, yes);
await hide(mira, true);
await write(make('night', 'Written while the lid was shut', 'red'));
await needs('goal', 'soa://night');
await new Promise((r) => setTimeout(r, 4000));
await clock(mira, 3 * NIGHT);
await hide(mira, false);
ok('a tab that lay hidden over night says it too, with no reload', await poll(async () => (await line(mira))?.slice(1).join(', ') === '1 new', 20000), [await line(mira), await shining(mira)]);
await mira.page.locator('.since .x').click();

// ---- a place that was left as a list ----
await clock(mira, 3 * NIGHT + 20 * MIN);
await enter(mira, 'mira');
await mira.page.locator('.bar [data-mode=list]').click();
await mira.settle(1500);
await home(mira);
await write(make('listed', 'Written while the place was left as a list', 'red'));
await needs('goal', 'soa://listed');
await new Promise((r) => setTimeout(r, 4000));
await clock(mira, 4 * NIGHT);
await mira.go(at('mira'));
ok('also in a place that was left as a list', await poll(async () => (await line(mira))?.slice(1).join(', ') === '1 new', 20000), [await line(mira), await mira.page.evaluate(() => window.browser.world.modeOf(window.browser.plane.current))]);
await mira.page.locator('.since .x').click();
await mira.page.locator('.bar [data-mode=data]').click();
await mira.settle(1500);
await home(mira);

// ---- a place of We: messages and calls are collections there ----
if (world.blossom) {
  const theirs = (await outside.perspective.all()).find((x) => x.uuid === world.blossom.yuki);
  const we = `${sourceOf(world.mira, world.blossom.uuid)}|`;
  const visit = async () => { await mira.go(we); await mira.until(() => window.browser.world.map(window.browser.plane.current)?.things.length >= 1, null, 30000); await mira.settle(2500); };
  await visit();
  await mira.settle(3000);
  await home(mira);
  const [LIST, TEXT, TASK] = ['CollectionBlock', 'TextBlock', 'TaskBlock'].map((n) => `we://${n}`);
  const under = (id, relation = 'children', model = LIST) => ({ parent: { id, relation, model } });
  const text = (id, words, at, source = 'typed') => ({ op: 'create', class: TEXT, id: `t://${id}`, values: { text: words, source }, ...at });
  const ops = [
    text('morning', 'Good morning, street.', under('t://root')),
    text('pear2', 'The pear has set.', under('t://channel')),
    { op: 'create', class: TASK, id: 't://ladder', values: { title: 'Bring the ladder back' }, ...under('t://root') },
    { op: 'create', class: LIST, id: 't://call2', values: { kind: 'call', mode: 'feed' }, ...under('t://root') },
  ];
  for (const op of ops) await theirs.mutate([op]);
  for (let i = 1; i <= 2; i++) await theirs.mutate([text(`heard${i}`, `Heard line ${i}.`, under('t://call2'), 'spoken')]);
  await new Promise((r) => setTimeout(r, 5000));
  await clock(mira, 4 * NIGHT + 40 * MIN);
  await visit();
  ok('in a place of We: what was typed are messages, what was heard is not, and there is the call', await poll(async () => (await line(mira))?.slice(1).join(', ') === '1 new, 2 messages, a call', 20000), await line(mira));
  await mira.settle(1500);
  await mira.shot('6-we');
}
// ---- a window of half a screen ----
const half = await open('mira', { viewport: { width: 900, height: 800 } });
await enter(half, 'mira');
await poll(async () => (await kept(half)).length === 1, 15000);
await home(half);
await write(make('half1', 'Seen first in half a screen', 'red'), set('five', { status: 'red' }), set('one', { status: 'green' }), set('two', { assignee: 'Yuki Tanaka' }));
await needs('goal', 'soa://half1');
await new Promise((r) => setTimeout(r, 4000));
await clock(half, NIGHT);
await enter(half, 'mira');
ok('in a narrower window too', await poll(async () => (await line(half))?.slice(1).join(', ') === '1 new, 1 became red, 1 is true, 1 taken', 20000), await line(half));
await half.settle(1500);
ok('there it covers nothing either', await clear(half), await covers(half));
await half.shot('7-half');
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length && !phone.errors.length, [mira.errors, yuki.errors, phone.errors]);
await browser.close();
end();
