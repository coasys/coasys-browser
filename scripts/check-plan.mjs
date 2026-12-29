/**
 * A plan made together, from nothing: a new shared place with nothing in it, where one writes a message first, the set State of affairs, a
 * goal, three states below it, one of them with two more. Two people at two nodes write it, and for both it stands as a tree round the
 * goal. They say how it stands, and the ring, the legend and the List say the same; then all of that once more in the middle of a call,
 * which is written down and read afterwards. Whatever set is taken, the chat stays the chat. Then another empty place that begins with a
 * call: in it a goal and nine states in two levels, by the keys alone.
 *
 *   PORT=… AD4M_WORLD=… [VOICES=…] [PART=plan | keys] node scripts/check-plan.mjs [folder for pictures]      (the world of `people-world.mjs`)
 *
 * VOICES is a folder with mira.wav and yuki.wav, as for `check-said.mjs`: without it, or a speech model at both nodes, nothing is spoken.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Ad4mClient, ARGS, chromium, counter, misread, person, poll, sourceOf } from './lib.mjs';
const { Literal, Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));

const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));

// ---- the place: made by Mira, joined by Yuki, and nothing in it but its name ----
const NAME = 'Summer party';
async function place(name) {
  const own = await mc.perspective.add(name);
  const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
  const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
  await mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', name), said('we://uuid', own.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
  return { own, join: () => yc.neighbourhood.joinFromUrl(url) };
}
const { own, join } = await place(NAME);
const theirs = await join();

const { VOICES } = process.env;
const browsers = [];
/** Each in a browser of their own: they speak with their own voice. */
const open = async (name) => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: [...ARGS, ...(VOICES ? [`--use-file-for-fake-audio-capture=${VOICES}/${name}.wav`] : [])] });
  browsers.push(browser);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'] });
  // The talk is read beside the map here, and not over it.
  await context.addInitScript(() => localStorage.setItem('ask-pin', 'yes'));
  return person(context, { url: world[name].url, token: world[name].token, shots, name: `${name}-`, shut: true, one: true, strip: true });
};
const [mira, yuki] = await Promise.all([open('mira'), open('yuki')]);
const at = new Map([[mira, `${sourceOf(world.mira, own.uuid)}|`], [yuki, `${sourceOf(world.yuki, theirs.uuid)}|`]]);
const both = [['mira', mira], ['yuki', yuki]];
await Promise.all(both.map(([, w]) => w.go(at.get(w))));

/** The map as it is: what stands under what, by their names, and how each stands. */
const map = (w) => w.page.evaluate(() => {
  const { world, plane } = window.browser;
  const m = world.map(plane.current);
  return m ? { under: Object.fromEntries(m.things.map((t, i) => [t.name, m.by[i] < 0 ? '' : m.things[m.by[i]].name])), state: Object.fromEntries(m.things.map((t) => [t.name, world.standing(t.id)?.say ?? ''])), guess: m.guess } : { under: {}, state: {} };
});
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const stands = async (w, want, ms = 20000) => poll(async () => same((await map(w)).under, want), ms);
/** The same with what else is there beside it, a call or a line of talk: nothing of the plan hangs on it, and it on nothing of the plan. */
const holds = async (w, want, ms = 20000) => poll(async () => { const { under } = await map(w); return Object.entries(want).every(([k, up]) => under[k] === up) && Object.entries(under).every(([k, up]) => k in want || !(up in want)); }, ms);
/** A press on the thing itself, where it is drawn. */
const pick = async (w, name) => {
  const id = await w.page.evaluate((n) => { const { world, plane, map } = window.browser; const t = world.map(plane.current).things.find((x) => x.name === n); if (t) map.show(t.id); return t?.id; }, name);
  await w.settle(300);
  await w.page.evaluate((i) => window.browser.map.choose(i), id);
  await w.page.waitForFunction((i) => window.browser.inspector.id === i, id, { timeout: 5000 }).catch(() => {});
  await w.settle(300);
};
/** One more below the chosen one, by the button in its panel. */
const below = async (w, parent, title) => {
  await pick(w, parent);
  await w.page.locator('.inspector [data-add]', { hasText: /State of affairs/i }).first().click({ timeout: 5000 });
  const box = w.page.locator('.inspector .edit');
  await box.locator('textarea, input').first().fill(title);
  await w.page.keyboard.press('Enter');
  await poll(async () => title in (await map(w)).under, 15000);
};
const legend = (w) => w.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.map-legend .row')].map((r) => [r.querySelector('span').textContent, Number(r.querySelector('b').textContent)])));
/** What the ring of a thing is drawn from: how many below it stand at each colour. */
const ring = (w, name) => w.page.evaluate((n) => { const { world, plane } = window.browser; const m = world.map(plane.current); const i = m.things.findIndex((t) => t.name === n); return Object.fromEntries(m.marks.flatMap((k, b) => (m.sums[i * m.marks.length + b] ? [[k.word, m.sums[i * m.marks.length + b]]] : []))); }, name);
const say = async (w, name, colour) => { await pick(w, name); await w.page.locator(`.map-strip [data-say="${colour}"]`).click({ timeout: 5000 }); };
/** What the List says of each, and which kinds it has. */
const kinds = new Map();
const list = async (w) => {
  await w.page.locator('.viewswitch [data-way=list]').click();
  await w.settle(300);
  for (let n = 0; n < 4; n++) for (const e of await w.page.locator('.list-row[aria-expanded=false] .arrow').all()) await e.click().catch(() => {});
  await w.page.waitForTimeout(300);
  const rows = await w.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.list-row[data-id]')].map((r) => [r.querySelector('.name b').textContent, r.querySelector('.state')?.textContent ?? ''])));
  kinds.set(w, await w.page.evaluate(() => { const { world, plane } = window.browser; return world.board(plane.current).kinds.map((s) => s.label); }));
  await w.shot('list');
  await w.page.locator('.viewswitch [data-way=map]').click();
  await w.settle(400);
  return rows;
};

// ---- what both parts need ----
const yes = async (w) => { await w.page.waitForSelector('dialog.trust'); await w.page.locator('dialog.trust button[name=do]').click(); };
const cards = (w) => w.page.locator('.emptyplace:not([hidden]) .card');
const SIDE = ':is(.west, .ask-body) > .side';
const chat = (w) => w.page.evaluate(() => [...document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines=true] [data-line]')].map((e) => e.innerText.replace(/\s+/g, ' ')));
const reads = (w, text, ms = 20000) => poll(async () => (await chat(w)).some((l) => l.includes(text)), ms);
const talks = async (w, on) => { if (Boolean(await w.page.locator(`${SIDE} [data-lines]`).count()) !== on) { await w.page.evaluate((o) => window.browser.open(o ? 'talk' : ''), on); await w.settle(300); } };
const calling = () => Promise.all(both.map(([, w]) => w.page.evaluate(() => Boolean(window.browser.calls.where))));
const offered = (w, word) => w.until((x) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(x), word, 20000);

async function plan() {
// ---- from nothing to a goal ----
ok('an empty place asks both what they want to work with', (await Promise.all(both.map(([, w]) => poll(async () => (await cards(w).count()) === 4, 30000)))).every(Boolean));
// Before anything else: talk.
// The link for the others is the first thing one needs: its box lies under nothing.
await mira.page.locator('.rim button', { hasText: 'Invite' }).click();
const box = mira.page.locator('.over > .edit.copying');
await box.waitFor({ timeout: 5000 });
ok('the box with the link to invite with lies under none of the cards', await box.evaluate((e) => [...e.querySelectorAll('input, button')].every((x) => { const r = x.getBoundingClientRect(); return [0.1, 0.5, 0.9].every((f) => e.contains(document.elementFromPoint(r.x + r.width * f, r.y + r.height / 2))); })), await box.innerText());
await mira.shot('0-invite');
await box.locator('button', { hasText: 'Close' }).click();
await mira.page.locator('.emptyplace .more button', { hasText: 'Only talk for now' }).click();
ok('“Only talk for now” opens the chat of the place', await poll(async () => (await mira.page.locator(`.askline[data-to=chat] textarea:not([hidden])`).count()) === 1 && !(await cards(mira).count()), 8000), await mira.page.evaluate(() => document.querySelector('.west').innerText));
await mira.page.waitForTimeout(300);
await mira.page.keyboard.type('Shall we have a party?');
await mira.page.keyboard.press('Enter');
await talks(yuki, true);
ok('the first message is there for both', (await reads(mira, 'Shall we have a party?')) && (await reads(yuki, 'Shall we have a party?')), [await chat(mira), await chat(yuki)]);
await yuki.say('Yes, in the garden');
ok('and the answer', await reads(mira, 'Yes, in the garden'), await chat(mira));
await mira.shot('0-talk');
const back = mira.page.locator('.emptyplace:not([hidden]) .yes');
ok('a place where only something was said is still asked what one wants to work with', await poll(async () => (await back.count()) === 1 && (await cards(yuki).count()) === 4, 10000), await Promise.all(both.map(([, w]) => w.page.evaluate(() => [document.querySelector('.emptyplace')?.outerHTML.slice(0, 200), document.querySelector('.tools')?.innerText]))));
await back.click({ timeout: 3000 }).catch(() => {});
await mira.page.locator('.emptyplace .card[data-bundle=affairs]').click();
await yes(mira);
const GOAL = 'We have a summer party everybody likes';
const first = mira.page.locator('.emptyplace .edit.first textarea');
await first.waitFor({ timeout: 20000 });
await first.fill(GOAL);
await first.press('Enter');
ok('the goal is there for both, and says of itself that nothing is said yet', (await stands(mira, { [GOAL]: '' })) && (await stands(yuki, { [GOAL]: '' })), [await map(mira), await map(yuki)]);
ok('the chat is still the chat, with what was said', (await reads(mira, 'Yes, in the garden')) && (await reads(yuki, 'Shall we have a party?')), [await chat(mira), await chat(yuki)]);
await mira.settle();
await mira.shot('1-goal');
// The goal is the chosen one now, near and alone: the map is switched where one sees all of it.
await mira.until((n) => { const { world, plane } = window.browser; return plane.chosen && world.label(plane.chosen).name === n; }, GOAL, 8000);
await mira.page.keyboard.press('Escape');
await mira.settle();
// While the camera moves it is away.
ok('beside the chat one reaches what the map is switched with', await poll(async () => mira.page.locator('.viewswitch [data-way=map], .viewswitch [data-way=tree]').evaluateAll((l) => l.length === 2 && l.every((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })), 5000));
await Promise.all(both.map(([, w]) => talks(w, false)));

// ---- what has to be true first, by both ----
await pick(mira, GOAL);
ok('below the goal one can make a state, and nothing of what the chat is made of', (await mira.page.locator('.inspector [data-add]').allInnerTexts()).join() === '+ State of affairs', await mira.page.locator('.inspector [data-add]').allInnerTexts());
const [PLACE, FOOD, MUSIC, SOUP, TABLES] = ['We have a place for eighty people', 'There is enough to eat', 'Somebody plays music', 'We know who brings the soup', 'The tables are borrowed'];
await below(mira, GOAL, PLACE);
await stands(yuki, { [GOAL]: '', [PLACE]: GOAL });
await below(yuki, GOAL, FOOD);
await stands(mira, { [GOAL]: '', [PLACE]: GOAL, [FOOD]: GOAL });
await below(mira, GOAL, MUSIC);
await stands(yuki, { [GOAL]: '', [PLACE]: GOAL, [FOOD]: GOAL, [MUSIC]: GOAL });
// Two more below the same one at the same moment, by each of them one.
await stands(mira, { [GOAL]: '', [PLACE]: GOAL, [FOOD]: GOAL, [MUSIC]: GOAL });
await Promise.all([below(mira, FOOD, SOUP), below(yuki, FOOD, TABLES)]);
const PLAN = { [GOAL]: '', [PLACE]: GOAL, [FOOD]: GOAL, [MUSIC]: GOAL, [SOUP]: FOOD, [TABLES]: FOOD };
for (const [n, w] of both) ok(`${n}: three states stand below the goal, and two more below one of them`, (await stands(w, PLAN)) && !(await map(w)).guess, await map(w));
await Promise.all(both.map(async ([, w]) => { await w.page.keyboard.press('Escape'); await w.settle(500); await w.shot('2-tree'); }));

// ---- how it stands ----
const WORDS = { green: 'green, it is true', yellow: 'yellow, about a day of work', red: 'red, not true yet' };
/** Map, ring, legend and List of both say this of the goal and of each state. */
const agree = async (when, states, goal, food) => {
  const n = Object.values(states).reduce((o, s) => ({ ...o, [WORDS[s]]: (o[WORDS[s]] ?? 0) + 1 }), {});
  await Promise.all(both.map(async ([name, w]) => {
    const fits = async () => { const m = await map(w); return m.state[GOAL] === goal && m.state[FOOD] === food && Object.entries(states).every(([k, s]) => m.state[k] === WORDS[s]); };
    ok(`${name}: ${when} the map says it at each, and at the goal: ${goal}`, await poll(fits, 15000), (await map(w)).state);
    let [round, words] = [{}, {}];
    ok(`${name}: ${when} the ring and the legend count the same`, await poll(async () => { [round, words] = [await ring(w, GOAL), await legend(w)]; return Object.entries(n).every(([k, c]) => round[k] === c && words[k] === c); }, 3000), { round, words, n });
    const rows = await list(w);
    ok(`${name}: ${when} the List says it too`, rows[GOAL] === goal && rows[FOOD] === food && Object.entries(states).every(([k, s]) => rows[k] === WORDS[s]), rows);
  }));
};
await Promise.all([say(mira, PLACE, 'green').then(() => say(mira, TABLES, 'red')), say(yuki, MUSIC, 'yellow').then(() => say(yuki, SOUP, 'red'))]);
await agree('', { [PLACE]: 'green', [MUSIC]: 'yellow', [SOUP]: 'red', [TABLES]: 'red' }, '1 green, 1 yellow, 2 red', '2 red');
ok('the List has the states, and nothing of what the chat is made of', kinds.get(mira).join() === 'state of affairs,People', kinds.get(mira));
await pick(mira, FOOD);
ok('of a state with others below it nobody is asked for a colour, but whether it is what they all are', await mira.page.evaluate(() => { const s = document.querySelector('.map-strip'); return s.hidden || [...s.querySelectorAll('[data-say]')].every((b) => b.textContent.endsWith('?')); }), await mira.page.evaluate(() => document.querySelector('.map-strip').innerText));
await mira.page.keyboard.press('Escape');
await mira.settle(500);
await mira.shot('3-colours');

// ---- in a call ----
// Notes are kept and not said: with them here too the chat is what it was.
const no = await mira.page.evaluate(([x, t]) => window.browser.change(x, '', 'bring', t, true), [at.get(mira).slice(0, -1), await mira.page.evaluate(() => window.browser.sets.find((x) => x.key === 'notes').bundle)]);
await poll(async () => (await mira.page.locator('.tools [data-kind=Note]').count()) === 1, 15000);
await talks(mira, true);
ok('with Notes in the place too the chat has one kind of line, and what was said is in it', no === '' && (await reads(mira, 'Yes, in the garden')) && (await mira.says()).kinds.length === 1, [no, await mira.says(), await chat(mira)]);
ok('one can call here', await offered(mira, 'Call'), await mira.call());
await mira.page.locator('.bar [data-call]').click();
await poll(() => mira.page.evaluate(() => Boolean(window.browser.calls.where)), 20000);
await offered(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
ok('both are in it', await poll(async () => (await calling()).every(Boolean), 20000), await calling());
for (const [, w] of both) if ((await w.at()) !== at.get(w)) await w.go(at.get(w));
for (const [n, w] of both) ok(`${n}: the plan stands as it did, and the call hangs on none of it`, await holds(w, PLAN, 10000), await map(w));
const LIGHTS = 'There are lights in the garden';
await below(yuki, PLACE, LIGHTS);
const MORE = { ...PLAN, [LIGHTS]: PLACE };
ok('one writes a state below another, and both have it there', (await holds(mira, MORE)) && (await holds(yuki, MORE)), [await map(mira), await map(yuki)]);
await Promise.all([say(mira, SOUP, 'green'), say(yuki, LIGHTS, 'yellow')]);
await agree('in the call', { [LIGHTS]: 'yellow', [MUSIC]: 'yellow', [SOUP]: 'green', [TABLES]: 'red' }, '1 green, 2 yellow, 1 red', '1 green, 1 red');
await Promise.all(both.map(([, w]) => w.shot('4-in-call')));
ok('the call went on', (await calling()).every(Boolean), await calling());

// ---- what is said is written down, and read afterwards ----
if (VOICES) {
  const said = (w) => w.page.evaluate(() => [...document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines=said] [data-line]')].map((e) => e.innerText.replace(/\s+/g, ' ')));
  await mira.page.locator('.call [data-do=write-key]').click();
  await yuki.page.locator('.saying button', { hasText: 'Read it' }).click({ timeout: 15000 });
  await talks(mira, true);
  await mira.page.locator(`${SIDE} [data-tab-of=transcript]`).click();
  const [HEDGE, NURSERY] = [/hedge plants/i, /nursery tomorrow morning/i];
  const all = async (w) => { const t = (await said(w)).join('\n'); return HEDGE.test(t) && NURSERY.test(t); };
  ok('with the transcript on both read what each says', (await Promise.all(both.map(([, w]) => poll(() => all(w), 60000)))).every(Boolean), [await said(mira), await said(yuki)]);
  await Promise.all(both.map(([, w]) => w.shot('5-said')));
  ok('and nothing of it stands on the map', await holds(mira, MORE, 3000), await map(mira));
  const id = await mira.page.evaluate(() => window.browser.calls.where.id);
  await Promise.all(both.map(([, w]) => w.page.locator('.call [data-leave]').click()));
  await yuki.go(at.get(yuki));
  // Who was reading what is said goes on reading it when the call is over.
  ok('who read it while it was said reads on after leaving', await poll(() => all(yuki), 5000), await said(yuki));
  await yuki.page.locator(`${SIDE} [data-back]`).click();
  const entry = yuki.page.locator(`${SIDE} [data-call-entry="${id}"]`);
  ok('after the call it is an entry in the chat, below what was said there', await poll(async () => /^Call, .* lines?$/.test((await entry.innerText().catch(() => '')).trim()), 20000) && (await reads(yuki, 'Shall we have a party?')), await yuki.page.locator(SIDE).innerText());
  await entry.click();
  ok('one press, and all that was said is read', await poll(() => all(yuki), 10000), await said(yuki));
  await yuki.shot('6-read-after');
  ok('and the plan stands as it did', await holds(yuki, MORE, 5000), await map(yuki));
}
}

// ---- another one, that begins with a call: nine states in two levels, by the keys alone ----
async function keys() {
for (const [, w] of both) if (await w.page.evaluate(() => Boolean(window.browser.calls.where))) await w.page.locator('.call [data-leave]').click();
await poll(async () => !(await calling()).some(Boolean), 10000);
await Promise.all(both.map(([, w]) => talks(w, false)));
const next = await place('Autumn party');
at.set(mira, `${sourceOf(world.mira, next.own.uuid)}|`);
await mira.go(at.get(mira));
const top = (w) => w.page.locator('.horizon b').innerText();
ok('who made it is alone in it at first', await poll(async () => (await top(mira)).trim() === 'Shared', 10000), await top(mira));
at.set(yuki, `${sourceOf(world.yuki, (await next.join()).uuid)}|`);
await yuki.go(at.get(yuki));
ok('somebody joins, and both read “Shared · 2 people” without a reload', await poll(async () => (await Promise.all(both.map(([, w]) => top(w)))).every((t) => t.trim() === 'Shared · 2 people'), 35000), await Promise.all(both.map(([, w]) => top(w))));
ok('an empty place offers a call from the start, beside the sets', (await offered(mira, 'Call')) && (await poll(async () => (await cards(mira).count()) === 4, 20000)), await mira.call());
await mira.page.locator('.bar [data-call]').click();
ok('one press, and one is in a call there', await poll(async () => (await calling())[0], 30000), await mira.call());
ok('the other one is offered to join', await offered(yuki, 'Join'), await yuki.call());
await yuki.page.locator('.bar [data-call]').click();
ok('and both are in it', await poll(async () => (await calling()).every(Boolean), 20000), await calling());
for (const [, w] of both) if ((await w.at()) !== at.get(w)) await w.go(at.get(w));
ok('the place is still asked what one wants to work with: a call is no thing of it', await poll(async () => (await Promise.all(both.map(([, w]) => cards(w).count()))).every((n) => n === 4), 20000), await Promise.all(both.map(([, w]) => w.page.evaluate(() => document.querySelector('.emptyplace')?.outerHTML.slice(0, 200)))));
// From here on no pointer: whatever is pressed with one is counted.
await mira.page.evaluate(() => { window.pressed = 0; addEventListener('pointerdown', () => window.pressed++, true); });
const key = async (...keys) => { for (const k of keys) await mira.page.keyboard.press(k), await mira.page.waitForTimeout(60); };
const head = () => mira.page.locator('.writer:not([hidden]) .what').innerText({ timeout: 500 }).catch(() => '');
const under = (parent) => poll(async () => (await head()).endsWith(`below “${parent}”`), 8000);
/** Tab from where one is until it is on this one. */
const tabTo = async (q) => { for (let i = 0; i < 60; i++) { if (await mira.page.evaluate((s) => Boolean(document.activeElement?.matches(s)), q)) return true; await key('Tab'); } return false; };
ok('with Tab one gets to the set', await tabTo('.emptyplace .card[data-bundle=affairs]'));
await key('Enter');
await mira.page.waitForSelector('dialog.trust');
ok('and to the yes', await tabTo('dialog.trust button[name=do]'));
await key('Enter');
const ask = mira.page.locator('.emptyplace .edit.first');
ok('a person is asked in words for a person', await poll(async () => (await ask.locator('.what').innerText({ timeout: 500 }).catch(() => '')).trim() === 'What should be true?', 20000), await mira.page.evaluate(() => document.querySelector('.emptyplace').innerText));
const [TOP, ...NINE] = ['We have an autumn party', 'The hall is ours', 'Everybody has eaten', 'It is warm inside', 'The stove is swept', 'There is dry wood', 'The soup is cooked', 'There is bread', 'The key is with us', 'The hall is swept'];
const [HALL, EATEN, WARM, STOVE, WOOD, SOUP2, BREAD, KEY, SWEPT] = NINE;
const TEN = { [TOP]: '', [HALL]: TOP, [EATEN]: TOP, [WARM]: TOP, [STOVE]: WARM, [WOOD]: WARM, [SOUP2]: EATEN, [BREAD]: EATEN, [KEY]: HALL, [SWEPT]: HALL };
const began = Date.now();
const write = async (text, then) => { await mira.page.keyboard.type(text); await key(then); };
const chosen = () => mira.page.evaluate(() => { const { world, plane } = window.browser; return plane.chosen && world.label(plane.chosen).name; });
await write(TOP, 'Enter');
ok('the goal is the chosen one as soon as it is there', await poll(async () => (await chosen()) === TOP, 15000), await chosen());
await key('Tab');
ok('Tab writes below it, with the question in the field', (await under(TOP)) && (await mira.page.locator('.writer textarea').getAttribute('placeholder')) === 'What should be true?', await head());
await write(HALL, 'Enter');
await write(EATEN, 'Enter');
await write(WARM, 'Tab');
ok('Tab goes one deeper', await under(WARM), await head());
await write(STOVE, 'Enter');
await write(WOOD, 'Enter');
await key('Escape');
ok('after Esc what was written last is chosen', await poll(async () => (await chosen()) === WOOD, 15000), await chosen());
/** With the arrows to one of the first level, and from there below it. */
const backTo = async (name) => {
  await key('ArrowUp');
  for (let i = 0; i < 4 && (await chosen()) !== name; i++) { await key('ArrowLeft'); await mira.settle(400); }
  const there = (await chosen()) === name;
  await key('Tab');
  return there && under(name);
};
ok('the arrows lead to another one, and Tab writes below that', await backTo(EATEN), [await chosen(), await head()]);
await write(SOUP2, 'Enter');
await write(BREAD, 'Enter');
await key('Escape');
await poll(async () => (await chosen()) === BREAD, 15000);
ok('and to the third', await backTo(HALL), [await chosen(), await head()]);
await write(KEY, 'Enter');
await write(SWEPT, 'Enter');
await key('Escape');
console.log(`     nine states below a goal in ${((Date.now() - began) / 1000).toFixed(1)} s`);
for (const [n, w] of both) ok(`${n}: nine states in two levels stand below the goal, each where it was written`, await holds(w, TEN), await map(w));
await mira.settle(1500);
const read = await misread(mira.page);
ok('in the round map no word of a name is cut in its middle, and each name is nearest to its own point', !read.cut.length && !read.strange.length, read);
await mira.shot('k-round');
ok('without one press of the mouse', (await mira.page.evaluate(() => window.pressed)) === 0, await mira.page.evaluate(() => window.pressed));
ok('and both are still in the call', (await calling()).every(Boolean), await calling());
await Promise.all(both.map(([, w]) => w.settle(700).then(() => w.shot('7-nine-in-a-call'))));
// With one chosen a press on the kind at the left writes below that one too: nothing is made loose by mistake.
await pick(mira, BREAD);
await mira.page.locator('.tools [data-kind=StateOfAffair]').click();
ok('with one chosen the kind at the left writes below it', await under(BREAD), await head());
await key('Escape');
ok('the sentence for the model stands nowhere on the canvas', !/present-tense/i.test(await mira.page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[title]')].map((e) => e.title).join())), await mira.page.evaluate(() => document.querySelector('.inspector')?.innerText));
}

const { PART } = process.env;
for (const [name, run] of Object.entries({ plan, keys })) if (!PART || PART === name) await run();
for (const [n, w] of both) ok(`${n}: nothing went wrong on the page`, !w.errors.length, w.errors);
await Promise.all(browsers.map((b) => b.close()));
end();
