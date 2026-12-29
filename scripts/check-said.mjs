/**
 * What is said in a call is read at the side: while one is in it, with who said it and when, and after it behind the entry of the call
 * in the chat of its place. What is typed meanwhile goes into that chat. In a space of We, in one with kinds of its own and in one that
 * had nothing in it. Over `people-world.mjs` and `world-talk.mjs`, with a speech model at both nodes.
 *
 *   VOICES=<folder with mira.wav and yuki.wav> AD4M_WORLD=… PORT=4179 node scripts/check-said.mjs [folder for pictures] [we | own | empty]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, ARGS, chromium, counter, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [shots, only] = process.argv.slice(2);
const { ok, end } = counter();
const outside = { mira: new Ad4mClient(world.mira.url, world.mira.admin), yuki: new Ad4mClient(world.yuki.url, world.yuki.admin) };
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const now = Date.now().toString(36);
const speaks = async (who, name, view = { width: 1440, height: 900 }) => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: [...ARGS, `--use-file-for-fake-audio-capture=${process.env.VOICES}/${who}.wav`] });
  return person(await browser.newContext({ viewport: view, permissions: ['camera', 'microphone'] }), { ...world[who], shots, name: `${name}-${who}-`, strip: true, one: true });
};
const PANEL = ':is(.west, .ask-body) > .side';
const text = (p) => p.page.locator(PANEL).innerText().catch(() => '');
const said = (p) => p.page.evaluate(() => [...document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines=said] [data-line]')].map((e) => e.innerText.replace(/\s+/g, ' ')));
const chat = (p) => p.page.evaluate(() => [...document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines=true] [data-line]')].map((e) => e.innerText.replace(/\s+/g, ' ')));
const tab = (p, w) => p.page.locator(`${PANEL} [data-tab-of=${w}]`).click();
const HEDGE = /hedge plants/i;
const NURSERY = /nursery tomorrow morning/i;

async function round(kind, space) {
  const at = { mira: sourceOf(world.mira, space.uuid), yuki: sourceOf(world.yuki, space.yuki) };
  const [mira, yuki] = await Promise.all([speaks('mira', kind), speaks('yuki', kind)]);
  await Promise.all([mira.go(`${at.mira}|`), yuki.go(`${at.yuki}|`)]);
  if (!(await mira.until(() => document.querySelector('.bar [data-call]'), null, 4000))) {
    await mira.say(`A first word ${now}`);
    ok(`${kind}: with the first message there can be calls too`, await mira.until(() => document.querySelector('.bar [data-call]'), null, 20000));
  }
  ok(`${kind}: without a call there is no tab for it`, !(await mira.page.locator(`${PANEL} [data-tabs]`).count()));
  await mira.page.locator('.bar [data-call]').click();
  await yuki.until(() => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith('Join'), null, 20000);
  await yuki.page.locator('.bar [data-call]').click();
  await yuki.until(() => document.querySelectorAll('.call figure').length === 2, null, 15000);
  ok(`${kind}: in a call the panel has the chat and the transcript`, await mira.until(() => document.querySelectorAll(':is(.west, .ask-body) > .side [data-tabs] we-button').length === 2) && /Write to/.test(await mira.page.locator('.askline textarea').getAttribute('placeholder')), await text(mira));
  await tab(mira, 'transcript');
  ok(`${kind}: the tab says that nothing is written yet`, /Nothing is written down yet/.test(await text(mira)), await text(mira));
  // What is heard is there for a moment only.
  await mira.page.evaluate(() => { window.heardWords = []; setInterval(() => { const e = document.querySelector(':is(.west, .ask-body) > .side [data-hears]'); if (e) window.heardWords.push([e.innerText, e.getBoundingClientRect().top >= document.querySelector(':is(.west, .ask-body) > .side [data-lines=said]').getBoundingClientRect().bottom - 2]); }, 60); });
  await mira.page.locator('.call [data-do=write-key]').click();
  // The node of who came by a link may call the space something else, as long as it has no record of itself.
  const told = (p) => p.until(() => { const s = document.querySelector('.saying'); const { world, plane } = window.browser; return s && !s.hidden && s.innerText.includes(`switched the transcript on. It goes into the chat of ${world.label(plane.current).name}.`); }, null, 15000);
  ok(`${kind}: switched on, it says in a line where it goes, to both`, (await Promise.all([told(mira), told(yuki)])).every(Boolean), [await mira.page.locator('.saying').innerText(), await yuki.page.locator('.saying').innerText()]);
  if (kind === 'we') await yuki.shot('told');
  ok(`${kind}: and in the call everybody sees that it is on`, await yuki.until(() => { const b = document.querySelector('.call [data-do=write-key]'); return b?.getClientRects().length && b.label === 'Stop transcribing'; }), await yuki.page.locator('.call').innerText());
  await yuki.page.locator('.saying button', { hasText: 'Read it' }).click();
  ok(`${kind}: one press from there one reads it`, await yuki.until(() => document.querySelector(':is(.west, .ask-body) > .side [data-lines=said]')));
  const both = (p) => poll(async () => { const all = (await said(p)).join('\n'); return HEDGE.test(all) && NURSERY.test(all); }, 60000);
  ok(`${kind}: what each says stands there for both`, (await Promise.all([both(mira), both(yuki)])).every(Boolean), [await said(mira), await said(yuki)]);
  ok(`${kind}: with who said it and when`, (await said(yuki)).some((l) => /^Mira Okafor \d+ \w+, \d\d:\d\d .*hedge plants/i.test(l)) && (await said(yuki)).some((l) => /^You \d+ \w+, \d\d:\d\d .*nursery/i.test(l)), await said(yuki));
  ok(`${kind}: what is being heard stands below, before it is a line`, await poll(() => mira.page.evaluate(() => window.heardWords.some(([t, below]) => /^You: \S+/.test(t) && below)), 25000), await mira.page.evaluate(() => window.heardWords.slice(0, 4)));
  await mira.shot('in-the-call');
  const id = await mira.page.evaluate(() => window.browser.calls.where.id);

  await tab(yuki, 'chat');
  await yuki.say(`Typed meanwhile ${now}`);
  await tab(mira, 'chat');
  ok(`${kind}: what is typed goes into the chat of the place`, await poll(async () => (await chat(mira)).some((l) => l.includes(`Typed meanwhile ${now}`)), 15000), await chat(mira));
  await tab(mira, 'transcript');
  ok(`${kind}: and not between the spoken lines`, !(await text(mira)).includes('Typed meanwhile'), await text(mira));

  if (kind === 'we') {
    // At the record of the call too: what is typed there while one is in it is for the place.
    await yuki.go(`${at.yuki}|`, `${at.yuki}|${enc(id)}`);
    await tab(yuki, 'chat');
    await yuki.say(`Typed at the call ${now}`);
    ok('we: also when one looks at the call itself', await poll(async () => (await outside.mira.perspective.modelQuery(space.uuid, 'we://TextBlock', JSON.stringify({ parent: { id: 't://root', predicate: 'ad4m://has_child' } }))).instances.some((t) => t.text === `Typed at the call ${now}`), 10000), await text(yuki));
    // More lines than there is room for, written as the node of the other one writes them.
    const p = await outside.yuki.perspective.byUUID(space.yuki);
    const line = (i) => ({ op: 'create', class: 'we://TextBlock', id: `t://${now}-${i}`, values: { text: `Line number ${i} of a long talk about lamps, ladders and who holds them.`, source: 'spoken' }, parent: { id, relation: 'children', model: 'we://CollectionBlock' } });
    await p.mutate(Array.from({ length: 70 }, (_, i) => line(i)));
    await mira.until((n) => [...document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines=said] [data-line]')].length >= n, 50, 15000);
    const view = () => mira.page.evaluate(() => { const l = document.querySelector(':is(.west, .ask-body) > .side [data-lines=said]'); const b = l.getBoundingClientRect(); const rows = [...l.querySelectorAll('[data-line]')].map((e) => [e.dataset.line, e.getBoundingClientRect()]); const seen = rows.filter(([, r]) => r.top >= b.top - 1 && r.bottom <= b.bottom + 1); return { rows: rows.length, newest: seen.some(([i]) => i === rows[0][0]), top: seen.at(-1)?.[0], at: Math.round(seen.at(-1)?.[1].top ?? 0) }; });
    await p.mutate([line(100)]);
    await mira.until((i) => document.querySelector(`:is(.west, .ask-body) > .side [data-line="${i}"]`), `t://${now}-100`, 10000);
    ok('we: it follows the newest line', (await view()).newest, await view());
    await mira.page.locator(`${PANEL} [data-lines=said]`).hover();
    await mira.page.mouse.wheel(0, -900);
    await mira.page.waitForTimeout(500);
    const before = await view();
    await p.mutate([line(101)]);
    await mira.until((i) => document.querySelector(`:is(.west, .ask-body) > .side [data-line="${i}"]`), `t://${now}-101`, 10000);
    await mira.page.waitForTimeout(400);
    const after = await view();
    ok('we: who scrolled up reads on where they were', !before.newest && !after.newest && before.top === after.top && Math.abs(before.at - after.at) < 3, [before, after]);
    await mira.page.mouse.wheel(0, -30000);
    ok('we: and gets the lines before those that are here', await mira.until(() => document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines=said] [data-line]').length > 72, null, 10000), await view());
    await mira.page.mouse.wheel(0, 60000);
  }

  await yuki.page.locator('.call [data-leave]').click();
  await mira.page.locator('.call [data-leave]').click();
  await yuki.go(`${at.yuki}|`);
  const entry = (p) => p.page.locator(`${PANEL} [data-call-entry="${id}"]`);
  const ENTRY = /^Call, \d+ \w+ \d\d:\d\d, \d+ min, .*(Mira Okafor and you|You and Mira Okafor), \d+ lines?$/;
  ok(`${kind}: after it the call is an entry in the chat of its place`, await poll(async () => ENTRY.test(((await entry(yuki).innerText().catch(() => '')) ?? '').trim()), 20000), [await entry(yuki).innerText().catch(() => ''), await chat(yuki)]);
  console.log(`     ${await entry(yuki).innerText().catch(() => '-')}`);
  await yuki.shot('after-the-call');
  await entry(yuki).click();
  ok(`${kind}: one press, and it is read, while one still writes to the place`, await poll(async () => { const all = (await said(yuki)).join('\n'); return kind === 'we' ? /Line number 101/.test(all) : HEDGE.test(all) && NURSERY.test(all); }, 10000) && /Write to/.test(await yuki.page.locator('.askline textarea').getAttribute('placeholder')), await text(yuki));
  await yuki.shot('read-after');
  await yuki.page.locator(`${PANEL} [data-back]`).click();
  ok(`${kind}: and back in the chat`, (await chat(yuki)).some((l) => l.includes(`Typed meanwhile ${now}`)), await chat(yuki));
  ok(`${kind}: the lines and the call are no things on the map`, await mira.go(`${at.mira}|`).then(() => mira.page.evaluate(() => { const { world, plane } = window.browser; return !(world.map(plane.current)?.things ?? []).some((t) => /hedge plants|nursery|Typed|A first word/i.test(world.label(t.id).name)); })));

  if (kind === 'we') {
    const reader = await person(await yuki.page.context().browser().newContext({ viewport: { width: 1440, height: 900 } }), { ...world.mira, token: world.mira.read, shots, name: 'we-reader-', one: true });
    await reader.go(`${at.mira}|`);
    await entry(reader).click({ timeout: 15000 }).catch(() => {});
    ok('we: who may only read reads the transcript too', await poll(async () => (await said(reader)).some((l) => /Line number 101/.test(l)), 10000) && !(await reader.page.locator(`.askline[data-to=chat] textarea:not([hidden])`).count()), await text(reader));
    ok('we: and what We kept of a call before', await reader.page.locator(`${PANEL} [data-back]`).click().then(() => reader.page.locator(`${PANEL} [data-call-entry="t://call"]`).click({ timeout: 8000 })).then(() => poll(async () => (await said(reader)).length === 3, 8000), () => false), await text(reader));
  }
  ok(`${kind}: no mistakes on the pages`, !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
  for (const p of [mira, yuki]) await p.page.context().browser().close();
}
const all = { we: 'blossom', own: 'garden', empty: 'empty' };
for (const [kind, key] of Object.entries(all)) if (!only || only === kind) await round(kind, world[key]);
end();
