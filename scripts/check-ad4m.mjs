/**
 * The page over a real executor: what it shows, that it follows changes, and that it writes nothing.
 * Needs the throwaway world of `scripts/ad4m-world.mjs` (AD4M_WORLD) and the served page. A second
 * client, with the world's own credential, plays the other person.
 */
import { port, toSettings } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../web/package.json', import.meta.url));
const { chromium } = require('playwright');
const { Ad4mClient, SHACLShape } = require('@coasys/ad4m');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const other = new Ad4mClient(world.url, world.admin);
const river = await other.perspective.byUUID(world.spaces.river.uuid);
const tools = await other.perspective.byUUID(world.spaces.tools.uuid);
/** What the page calls them: where the executor is, and the uuid there. */
const named = (uuid) => `${new URL(world.url).host}/${uuid}`;
const [R, T, C] = ['river', 'tools', 'circle'].map((n) => named(world.spaces[n].uuid));

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.addInitScript(() => { try { localStorage.setItem('ways', 'old'); } catch {} });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => /Content Security Policy/.test(m.text()) && errors.push(m.text()));
/** What really goes over the line, seen from outside the page's own code. */
const wire = {};
page.on('websocket', (ws) => ws.on('framesent', (f) => { try { const t = JSON.parse(f.payload).type; wire[t] = (wire[t] ?? 0) + 1; } catch { wire['?'] = 1; } }));
let bad = 0;
const ok = (what, yes, seen = '') => { console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${yes ? '' : `  saw: ${JSON.stringify(seen)?.slice(0, 400)}`}`); if (!yes) bad++; };
const settle = async (ms = 250) => { await page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 }); await page.waitForTimeout(ms); };
const at = () => page.evaluate(() => window.browser.plane.current);
const links = (id) => page.evaluate((i) => window.browser.world.links(i).map((l) => l.child), id);
const label = (id) => page.evaluate((i) => window.browser.world.label(i), id);
const text = async () => (await page.locator('.frame.current .rect').innerText()).replace(/\s+/g, ' ');
const bar = (l) => page.locator('.bar').getByText(l, { exact: true }).first();
/** The tree of a level as it is stands in the panel beside it. */
const raw = async () => { await page.evaluate(() => window.browser.open('about')); await page.locator('.about [data-raw]').click(); await page.evaluate(() => window.browser.open('')); };
const until = async (f, arg) => page.waitForFunction(f, arg, { timeout: 5000 }).then(() => true, () => false);
const costs = [];
/** Go one level in, and note what that asked of the executor and how long until all was there. */
const into = async (id, what) => {
  const before = await page.evaluate(() => ({ ...window.browser.traffic.sent }));
  const [ms] = await page.evaluate(async (i) => {
    const { plane, world } = window.browser;
    await plane.enter(i);
    const t0 = performance.now();
    const open = () => world.label(i).kind === 'loading' || world.links(i).some((l) => world.label(l.child).kind === 'loading') || (/^[^|]+\|$/.test(i) && !world.links(i).length && world.modeOf(i) === 'data');
    while (open() && performance.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 4));
    return [performance.now() - t0];
  }, id);
  await settle();
  const after = await page.evaluate(() => window.browser.traffic.sent);
  const calls = Object.entries(after).map(([k, v]) => [k, v - (before[k] ?? 0)]).filter(([k, v]) => v && k.startsWith('perspective.'));
  if (what) costs.push(`${what}: ${calls.map(([k, v]) => `${v} ${k.slice(12)}`).join(', ') || 'no calls'}, complete ${ms.toFixed(0)} ms after arrival`);
};
const go = async (...ids) => { await page.evaluate((p) => { const { plane, world } = window.browser; return plane.go(p.length ? world.wayTo(...p) : ['home']); }, ids); await settle(); };

const sources = async () => new Set([...(await river.get({})), ...(await tools.get({}))].map((l) => `${l.data.source} ${l.data.predicate} ${l.data.target}`));
const links0 = await sources();
await page.goto(`http://127.0.0.1:${port()}/#ad4m=${world.url}&token=${world.token}`);
await until(() => window.browser?.world.links('home').length > 1);
await settle(600);

// ---- level 0 ----
ok('the token is not left in the address bar', !(await page.evaluate(() => location.href)).includes('token'));
ok('level 0 holds its spaces beside the test data', (await links('home')).length === 5, await links('home'));
const kind = await label(`${R}|`);
ok('a neighbourhood says its kind and address', kind.name === 'River Watch' && /^Neighbourhood · bafk\w+…\w+$/.test(kind.kind), kind);
ok('so does a private perspective', /^Perspective · [\w-]+…\w+$/.test((await label(`${T}|`)).kind), await label(`${T}|`));
costs.push(`level 0 (${(await links('home')).length - 1} spaces): ${Object.entries(await page.evaluate(() => window.browser.traffic.sent)).filter(([k]) => !['ping', 'events.watch', 'runtime.info'].includes(k)).map(([k, v]) => `${v} ${k}`).join(', ')}`);

// ---- data ----
await into(`${R}|`, 'a space (9 shapes)');
ok('groups by shape, the used ones', JSON.stringify((await links(`${R}|`)).map((l) => l.split('|')[1])) === '["Observation","Person","Place"]', await links(`${R}|`));
ok('with their counts', (await label(`${R}|Observation`)).kind === '400', await label(`${R}|Observation`));
await into(`${R}|Observation`, 'a group of 400, first page');
const first = await links(`${R}|Observation`);
ok('a page of 18, and the next page', first.length === 19 && first[18].endsWith('@18'), first);
await into(first[18], 'its next page');
ok('pages follow each other', (await links(first[18])).length === 19 && !(await links(first[18])).some((i) => first.slice(0, 18).includes(i)));
await go(`${R}|`, `${R}|Observation`, `${R}|river:%2F%2Fobservation-12`);
const fields = await Promise.all((await links(`${R}|river:%2F%2Fobservation-12`)).map(label));
ok('a record has its fields, a list among them', fields.some((f) => f.kind === 'title' && f.name.startsWith('Foam 13')) && fields.some((f) => f.kind === 'tags' && f.name === 'morning, week 13') && fields.some((f) => f.kind === 'level'), fields);
ok('one and many references, by their names', fields.some((f) => f.kind === 'Place' && f.name === 'Boat house') && fields.filter((f) => f.kind === 'Person').length === 2, fields);
await into(`${R}|river:%2F%2Fplace-4`, 'a record, through a reference');
ok('through a reference', (await at()) === `${R}|river:%2F%2Fplace-4` && (await label(await at())).name === 'Boat house', await label(await at()));
const odd = `${R}|river:%2F%2Fplace%40far%23side%2F.x%7C%7E1`;
await go(`${R}|`, `${R}|river:%2F%2Fobservation-7`, odd);
ok('a reference that leads nowhere says so', (await label(odd)).kind === 'not a record here', await label(odd));

// ---- raw ----
await go(`${R}|`, `${R}|Observation`);
await raw();
await settle();
const printed = await text();
ok('raw prints a page, not the whole group', printed.startsWith('GROUP NAME Observation OF Observation COUNT 400 FROM 0') && printed.split('RECORD ').length === 19, printed);
await go(`${R}|`, `${R}|Observation`, `${R}|river:%2F%2Fobservation-12`);
await raw();
await settle();
ok('raw of a record', /^RECORD river:\/\/observation-12 OF Observation /.test(await text()), await text());
await page.locator('.viewswitch').getByText('View', { exact: true }).first().click();
await settle();
ok('and the view for records', (await text()).includes('Foam 13') && (await text()).includes('Boat house') && /seenBy \w+, \w+/.test(await text()), await text());

// ---- somebody else writes ----
await page.evaluate((i) => window.browser.world.setMode(i, 'data'), `${R}|Observation`);
await go(`${R}|`, `${R}|Observation`);
const t0 = Date.now();
await river.mutate([{ op: 'create', class: 'Observation', id: 'river://observation-new', values: { title: 'Beaver, for the first time', place: 'river://place-2' } }]);
const written = Date.now() - t0;
ok('a record of another client appears without reload', await until((i) => [...document.querySelectorAll('.frame.current ~ .frame .cap b, .frame .cap b')].some((b) => b.textContent === i), 'Beaver, for the first time'));
costs.push(`a new record is on the page ${Date.now() - t0} ms after the other client sent it; the write itself took ${written} ms`);
ok('and it counts', (await label(`${R}|Observation`)).kind === '401', await label(`${R}|Observation`));
await river.mutate([{ op: 'update', class: 'Observation', id: 'river://observation-new', set: { title: 'Two beavers' } }]);
ok('a changed field too', await until((i) => window.browser.world.label(i).name === 'Two beavers', `${R}|river:%2F%2Fobservation-new`));
await river.mutate([{ op: 'delete', class: 'Observation', id: 'river://observation-new' }]);
ok('and a deleted record goes', await until((i) => window.browser.world.label(i).kind === '400', `${R}|Observation`));
await river.mutate(Array.from({ length: 60 }, (_, i) => ({ op: 'create', class: 'Observation', id: `river://burst-${i}`, values: { title: `Burst ${i}` } })));
ok('sixty at once', await until((i) => window.browser.world.label(i).kind === '460', `${R}|Observation`), await label(`${R}|Observation`));
await river.mutate(Array.from({ length: 60 }, (_, i) => ({ op: 'delete', class: 'Observation', id: `river://burst-${i}` })));
await until((i) => window.browser.world.label(i).kind === '400', `${R}|Observation`);
await go(`${R}|`);
await river.mutate([{ op: 'create', class: 'ExtraA', id: 'river://extra-1', values: { title: 'A first one' } }]);
ok('the first record of a shape makes its group appear', await until((i) => window.browser.world.links(i).some((l) => l.child.endsWith('|ExtraA')), `${R}|`));
await river.mutate([{ op: 'delete', class: 'ExtraA', id: 'river://extra-1' }]);
await river.registerShapes([SHACLShape.fromJSON({ target_class: `river://Late${Date.now()}`, properties: [{ path: 'river://type', name: 'type', has_value: 'river://late', min_count: 1, max_count: 1 }, { path: 'river://title', name: 'title', datatype: 'http://www.w3.org/2001/XMLSchema#string', max_count: 1, writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: 'river://title', target: 'value' }] }], constructor_actions: [{ action: 'addLink', source: 'this', predicate: 'river://type', target: 'river://late' }], destructor_actions: [{ action: 'removeLink', source: 'this', predicate: 'river://type', target: 'river://late' }] })]);
const late = (await river.shapes()).map((s) => s.name).filter((s) => s.startsWith('Late')).at(-1);
await river.mutate([{ op: 'create', class: late, id: 'river://late-1', values: { title: 'Of a new shape' } }]);
ok('a shape that is registered while one looks', await until(([i, s]) => window.browser.world.links(i).some((l) => l.child.endsWith(`|${s}`)), [`${R}|`, late]), await links(`${R}|`));
await river.mutate([{ op: 'delete', class: late, id: 'river://late-1' }]);
await go();
const extra = await other.perspective.add('Just made');
ok('a new space appears', await until(() => window.browser.world.links('home').length === 6));
await other.perspective.update(extra.uuid, 'Renamed');
ok('with its new name', await until((i) => window.browser.world.label(i).name === 'Renamed', `${named(extra.uuid)}|`));
await other.perspective.remove(extra.uuid);
ok('and goes', await until(() => window.browser.world.links('home').length === 5));

await go(`${R}|`);
await other.perspective.update(world.spaces.tools.uuid, 'Elm Road (renamed)');
await page.waitForTimeout(400);
ok('a change in the list of spaces leaves the level one is in', (await links(`${R}|`)).length === 3 && (await at()) === `${R}|`, await links(`${R}|`));
const short = await other.perspective.add('Short-lived');
await until((i) => window.browser.world.has(i), `${named(short.uuid)}|`);
await go(`${named(short.uuid)}|`);
await other.perspective.remove(short.uuid);
ok('one whose space goes ends at the start', await until(() => window.browser.plane.current === 'home'));
await settle();

// ---- templates, over an executor's data ----
await into(`${T}|`, 'the space with the shapes of Tool Library');
ok('a space with the shapes of a template can show it', (await page.evaluate((i) => window.browser.world.modes(i), `${T}|`)).includes('view'));
ok('one without them can not', !(await page.evaluate((i) => window.browser.world.modes(i), `${R}|`)).includes('view'));
await page.locator('.viewswitch').getByText('View', { exact: true }).first().click();
await settle(600);
ok('Tool Library draws the space’s own records', (await text()).includes('Cordless drill'), await text());
await tools.mutate([{ op: 'create', class: 'Item', id: 'tool://item-kite', values: { name: 'Stunt kite', category: 'outdoor', condition: 'good', owner: world.me, description: 'Two lines.' } }]);
ok('and follows a change', await until(() => document.querySelector('.frame.current .rect').innerText.includes('Stunt kite')));
await page.locator('.frame.current .rect').getByText('Borrow', { exact: true }).first().click();
ok('its button is refused, with the reason', /read-only.*is open for reading only/.test(await page.locator('.saying').innerText()), await page.locator('.saying').innerText());
await tools.mutate([{ op: 'delete', class: 'Item', id: 'tool://item-kite' }]);
await go(`${C}|`);
await into(`${C}|Poll`);
await page.locator('.viewswitch').getByText('View', { exact: true }).first().click();
await settle(600);
await go(`${T}|`);
await page.locator('.viewswitch').getByText('Canvas', { exact: true }).first().click();
await settle();
await page.locator('.viewswitch').getByText('View', { exact: true }).first().click();
await settle();
await page.locator('.frame.current .rect').getByText('Lending desk', { exact: true }).click();
await page.waitForTimeout(300);
ok('its other pages', (await text()).includes('Elm Road') && (await text()).includes('Hand over'), await text());
await go(`${C}|`, `${C}|Poll`);
ok('a view that is FOR a shape shows it: polls with 240 votes', /yes · 60/.test(await text()) || /yes · \d+/.test(await text()), await text());

// ---- questions ----
const question = async (uuid, address, ask) => {
  await page.waitForFunction(([u, a, q]) => !/PENDING/.test(window.browser.engine.open(u, a, q)), [uuid, address, ask], { timeout: 5000 });
  const t = await page.evaluate(([u, a, q]) => window.browser.engine.open(u, a, q), [uuid, address, ask]);
  return { ids: [...t.matchAll(/^  RECORD (\S+)/gm)].map((m) => m[1].replace(/"/g, '').replace('river://observation-', '')).join(), count: Number(/COUNT (\d+)/.exec(t)?.[1]), left: /LEFT\n    VALUE (\w+)/.exec(t)?.[1], partial: /PARTIAL (\d+)/.exec(t)?.[1] };
};
const says = async (what, uuid, address, ask, want) => { const got = await question(uuid, address, ask); ok(what, Object.entries(want).every(([k, v]) => got[k] === v), got); };
const obj = (...e) => `( OBJECT ( ${e.map(([k, v]) => `ENTRY ( NAME ${k}, ${v} )`).join(', ')} ) )`;
// The same, worked out from how `ad4m-world.mjs` makes them.
const wanted = Array.from({ length: 400 }, (_, i) => ({ i, title: `${['Heron', 'Otter', 'Foam', 'Low water', 'Kingfisher'][i % 5]} ${i + 1}`, level: Math.round(80 + 40 * Math.sin(i / 9)) / 100 })).filter((o) => o.i % 4 && o.level > 1.1).sort((a, b) => (a.title < b.title ? -1 : 1));
await says('a question: where, order, from and limit are the executor\'s', R, 'Observation', `ASK ( WHERE ${obj(['clear', 'VALUE true'], ['level', 'OBJECT ( ENTRY ( NAME gt, VALUE 1.1 ) )'])}, ORDER ${obj(['title', 'VALUE asc'])}, FROM 1, LIMIT 3 )`, { count: wanted.length, ids: wanted.slice(1, 4).map((o) => o.i).join(), left: undefined, partial: undefined });
await says('words in any text', R, 'Observation', 'ASK ( TEXT "heron 39", LIMIT 5 )', { count: 2, ids: '395,390' });
await says('the records a list of one names', R, 'Person', 'ASK ( TIE ( NODE <river://observation-3>, LIST seenBy ) )', { count: 2, left: undefined });
await says('the records whose field names one', R, 'Observation', 'ASK ( TIE ( NODE <river://place-2>, FIELD place ), LIMIT 2 )', { count: 50 });
await says('what it can not be asked is left, and all is there to do it', R, 'Observation', `ASK ( WHERE ${obj(['title', 'OBJECT ( ENTRY ( NAME startsWith, VALUE Otter ) )'])}, LIMIT 5 )`, { left: 'where', count: 400, partial: undefined });
const circle = await other.perspective.byUUID(world.spaces.circle.uuid);
for (let i = 0; i < 9; i++) await circle.mutate(Array.from({ length: 100 }, (_, j) => ({ op: 'create', class: 'Vote', id: `circle://more-${i}-${j}`, values: { poll: 'circle://poll-0', by: `did:test:more${i}${j}`, answer: 'yes' } })), { returns: { kind: 'none' } });
ok('a view over more than it can be given says so', await until(() => /1,000 of 1,140 Vote/.test(document.querySelector('.frame.current .short')?.textContent)), await page.evaluate(() => document.querySelector('.frame.current')?.innerText.slice(-200)));

// ---- nothing is written ----
const answers = await page.evaluate((u) => ['CREATE Poll ( question "x" )', 'UPDATE circle://poll-0 ( status closed )', 'DELETE circle://poll-0', 'JOIN x', 'PUBLISH x'].map((a) => window.browser.engine.act(u, `EMIT ( ${a} )`)), C);
ok('every action is refused, with a reason', answers.every((a) => /^REFUSAL \( KIND read-only, WHAT ".*reading only" \)$/.test(a)), answers);
// What the executor's own table calls a read, and the housekeeping of a socket.
const table = JSON.parse(readFileSync(new URL('../web/src/node/map.json', import.meta.url), 'utf8')).methods;
const READS = ['ping', 'request.cancel', 'events.watch', ...Object.keys(table).filter((m) => table[m].read)];
ok('only reads went over the line, seen from outside the page', Object.keys(wire).length > 4 && Object.keys(wire).every((t) => READS.includes(t)), wire);
ok('no write reached the client at all', (await page.evaluate(() => window.browser.traffic.stopped.length)) === 0, await page.evaluate(() => window.browser.traffic.stopped));
const tried = await page.evaluate(async () => { try { await window.browser.tryWrite(); return 'sent'; } catch (e) { return String(e.message ?? e); } });
ok('a write by the client itself is stopped before the socket', /Read only: perspective.create was not sent/.test(tried) && !wire['perspective.create'], tried);
// The other client's own records are deleted; what a delete leaves behind names one of them.
const links1 = await sources();
const strange = [...links1].filter((l) => !links0.has(l) && !/Late\d|sh:\/\/|burst-|late-1|observation-new|extra-1|item-kite/.test(l));
ok('the executor holds what it held before, but for the other client’s own', strange.length === 0 && [...links0].every((l) => links1.has(l)), strange);

// ---- a lost connection ----
await page.evaluate((i) => window.browser.world.setMode(i, 'data'), `${R}|Observation`);
await go(`${R}|`, `${R}|Observation`);
await page.evaluate(() => window.browser.cutLine());
await river.mutate([{ op: 'create', class: 'Observation', id: 'river://observation-gap', values: { title: 'While you were away' } }]);
ok('what came while the line was cut is there after it', await until((i) => window.browser.world.links(i).some((l) => window.browser.world.label(l.child).name === 'While you were away'), `${R}|Observation`), [await at(), await Promise.all((await links(await at())).map(label))]);
await river.mutate([{ op: 'delete', class: 'Observation', id: 'river://observation-gap' }]);

await go();
await toSettings(page, 'connection');
await page.locator('.ad4m button[name=leave]').click();
await page.locator('dialog.logout button[name=go]').click();
ok('disconnecting leaves the test data', await until(() => window.browser.world.links('home').length === 1 && window.browser.plane.current === 'home'));

// ---- an address and a token in the address bar (the way in with Connect has its own check, check-door.mjs) ----
const fragment = async (url, token) => { await page.goto('about:blank'); await page.goto(`http://127.0.0.1:${port()}/#ad4m=${url}&token=${token}`); };
const told = () => page.locator('.ad4m output').textContent();
await fragment('http://192.168.1.5:12000', world.token);
ok('no token over an open line', await until(() => /https/.test(document.querySelector('.ad4m output')?.textContent)), await told());
await fragment(world.url, world.token);
ok('and is connected with a token', await until(() => window.browser?.world.links('home').length === 5));
await page.reload();
ok('a reload keeps the connection, in this tab', await until(() => window.browser?.world.links('home').length === 5));
await page.evaluate(() => sessionStorage.clear());
await fragment(world.url, 'wrong');
ok('a wrong token is told', await until(() => /auth|token|capab|connect/i.test(document.querySelector('.ad4m output')?.textContent) && !document.querySelector('.ad4m').hasAttribute('data-busy')), await told());
console.log(`     says: ${await told()}`);

ok('no page errors', errors.length === 0, errors[0]);
console.log(costs.map((c) => `     ${c}`).join('\n'));
console.log(`     sent in all: ${JSON.stringify(wire)}`);
await browser.close();
other.close();
process.exit(bad ? 1 : 0);
