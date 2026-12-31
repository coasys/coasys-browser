/**
 * What was said in a call is taken out of the app: copied and saved, at the call one is in and at a past one, all of its lines and
 * not only those that are drawn, on a wide page and on a phone. Over `people-world.mjs` and `world-talk.mjs`, anew each time.
 *
 *   AD4M_WORLD=… PORT=… node scripts/check-export.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, ARGS, chromium, counter, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const space = world.blossom;
const at = { mira: sourceOf(world.mira, space.uuid), yuki: sourceOf(world.yuki, space.yuki) };
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const PANEL = ':is(.west, .ask-body) > .side';
/** More than one question of the node answers. */
const MANY = 1100;

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ARGS });
const opens = async (who, view, name) => {
  const context = await browser.newContext({ viewport: view, permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'], acceptDownloads: true, ...(view.width < 600 ? { isMobile: true, hasTouch: true } : {}) });
  const p = await person(context, { ...world[who], shots, name, one: true });
  await p.go(`${at[who]}|`);
  return p;
};
const press = (p, what) => p.page.locator(`${PANEL} ${what}`).click();
const count = (p, what) => p.page.locator(`${PANEL} ${what}`).count();
const there = (p, what, ms = 60000) => p.page.locator(`${PANEL} ${what}`).waitFor({ timeout: ms }).then(() => true, () => false);
/** Both ways out, and what came of each. */
async function taken(p, kind) {
  await press(p, '[data-copy]');
  const told = await there(p, '[data-told]', 5000) ? await p.page.locator(`${PANEL} [data-told]`).innerText() : '';
  if (kind === 'phone') await p.shot('5-copied');
  const copied = await p.page.evaluate(() => navigator.clipboard.readText());
  const [download] = await Promise.all([p.page.waitForEvent('download', { timeout: 10000 }), press(p, '[data-save]')]);
  const saved = readFileSync(await download.path(), 'utf8');
  const name = download.suggestedFilename();
  ok(`${kind}: copied, and it says so`, told === 'Copied' && copied === saved, [told, copied.slice(0, 200), saved.slice(0, 200)]);
  ok(`${kind}: saved as a file with a safe name`, /^call-blossom-street-\d{4}-\d\d-\d\d-\d{4}\.md$/.test(name), name);
  const numbers = new Set([...saved.matchAll(/Line number (\d+) of/g)].map((m) => Number(m[1])));
  ok(`${kind}: all ${MANY} lines are in it`, numbers.size === MANY, [numbers.size, await count(p, '[data-lines=said] [data-line]')]);
  return saved;
}

const mira = await opens('mira', { width: 1280, height: 800 }, 'wide-');
const calls = async () => {
  await mira.page.locator('.bar [data-call]').click();
  await mira.until(() => window.browser.calls.where, null, 20000);
  await mira.page.locator(`${PANEL} [data-tab-of=transcript]`).click();
  return mira.page.evaluate(() => window.browser.calls.where.id);
};
// A call nothing was said in: in a place that had nothing in it, where the first message makes calls possible.
await mira.go(`${sourceOf(world.mira, world.empty.uuid)}|`);
await mira.say('A first word');
await mira.until(() => document.querySelector('.bar [data-call]'), null, 30000);
await calls();
await there(mira, '[data-state]');
ok('in the call: without a line there is nothing to export', !(await count(mira, '[data-export]')), await mira.page.locator(PANEL).innerText());
await mira.page.locator('.call [data-leave]').click();
await mira.go(`${at.mira}|`);
// The space has a call with three lines that never ended: this is that one.
const id = await calls();

const outside = {};
for (const who of ['mira', 'yuki']) outside[who] = await new Ad4mClient(world[who].url, world[who].admin).perspective.byUUID(who === 'mira' ? space.uuid : space.yuki);
const line = (key, text, source = 'spoken') => ({ op: 'create', class: 'we://TextBlock', id: `t://export-${key}`, values: { text, source }, parent: { id, relation: 'children', model: 'we://CollectionBlock' } });
const say = (who, lines) => outside[who].mutate(lines);
for (let i = 0; i < MANY; i += 100) await say('mira', Array.from({ length: Math.min(100, MANY - i) }, (_, k) => line(i + k, `Line number ${i + k} of a long talk about lamps.`)));
await new Promise((r) => setTimeout(r, 1100));
ok('the lines and the call are at the other node', await poll(async () => (await outside.yuki.modelQuery('we://TextBlock', JSON.stringify({ parent: { id, predicate: 'ad4m://has_child' }, limit: 1 }))).instances.length === 1, 60000));
await say('yuki', [line('a', 'The ladder is in the shed.'), line('b', '# Not a heading\nand <b>no</b> mark')]);
await new Promise((r) => setTimeout(r, 1100));
await say('yuki', [line('c', 'I wrote this one.', 'typed')]);

ok('in the call: with lines there is Export', await there(mira, '[data-export]'));
await mira.until(() => /I wrote this one/.test(document.querySelector(':is(.west, .ask-body) > .side [data-lines=said]')?.innerText ?? ''), null, 30000);
ok('only the last lines are drawn', (await count(mira, '[data-lines=said] [data-line]')) < MANY);
await mira.shot('1-in-the-call');
await press(mira, '[data-export]');
ok('Export opens the two ways, once all lines are read', await there(mira, '[data-copy]'));
await mira.shot('2-open');
const live = await taken(mira, 'in the call');
ok('in the call: the head says place, date, start and who', /^# Call in Blossom street\n\n- Date: \d+ \w+ \d{4}\n- Start: \d\d:\d\d\n- End: still going on\n- Who took part: .*(Mira Okafor.*Yuki Tanaka|Yuki Tanaka.*Mira Okafor)/.test(live), live.slice(0, 300));
const byName = (text) => !/\bYou\b/.test(text) && /\n- Who took part: .*Mira Okafor/.test(text) && /\*\*\d\d:\d\d Mira Okafor:\*\* /.test(text);
ok('in the file one’s own lines and entry have one’s name', byName(live), live.slice(0, 500));
ok('and the panel still says “You”', (await mira.page.locator(`${PANEL} [data-lines=said] [data-by]`).allInnerTexts()).some((t) => t.trim() === 'You'));
ok('what somebody else wrote is one line and no mark, and typed is marked as written', live.includes('The ladder is in the shed.') && live.includes('\\# Not a heading and \\<b\\>no\\</b\\> mark') && !/^# Not a/m.test(live) && /Yuki Tanaka \(written\):\*\* I wrote this one\./.test(live), live.slice(-500));

await mira.page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(new Error('no'))));
await press(mira, '[data-copy]');
ok('a copy that fails is said', await poll(async () => /does not let the page copy/.test(await mira.page.locator(`${PANEL} [data-told]`).innerText()), 5000));

await mira.page.locator('.call [data-leave]').click();
await mira.page.reload();
await mira.until(() => window.browser?.world, null, 20000);
await mira.settle(700);
await mira.go(`${at.mira}|`);
const past = async (p, kind) => {
  if (!(await count(p, `[data-call-entry="${id}"]`)) && !(await p.page.locator(`${PANEL}`).isVisible())) await p.page.locator('.bar [data-talk]').click();
  await p.page.locator(`${PANEL} [data-call-entry="${id}"]`).click({ timeout: 30000 });
  ok(`${kind}: a past call that is opened has Export too`, await there(p, '[data-export]'));
};
await past(mira, 'past');
await mira.shot('3-past-call');
await press(mira, '[data-export]');
await there(mira, '[data-copy]');
const after = await taken(mira, 'past');
ok('past: one’s own name too', byName(after), after.slice(0, 500));
ok('past: it has an end', /\n- End: \d\d:\d\d/.test(after), after.slice(0, 300));
await press(mira, '[data-export]');
ok('past: a second press puts the two ways away', !(await count(mira, '[data-copy]')));

const phone = await opens('mira', { width: 390, height: 844 }, 'phone-');
await past(phone, 'phone');
await press(phone, '[data-export]');
ok('phone: the two ways', await there(phone, '[data-copy]'));
const box = await phone.page.evaluate(() => ['[data-export]', '[data-copy]', '[data-save]'].map((s) => { const r = document.querySelector(`:is(.west, .ask-body) > .side ${s}`).getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, innerWidth, innerHeight]; }));
ok('phone: all three are on the screen', box.every(([l, r, t, b, w, h]) => l >= 0 && r <= w && t >= 0 && b <= h), box);
await phone.shot('4-past-call');
await taken(phone, 'phone');
ok('no mistakes on the pages', !mira.errors.length && !phone.errors.length, [mira.errors, phone.errors]);
await browser.close();
end();
