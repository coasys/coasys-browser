/**
 * Names, invitations and calls between separate people, over the world of `people-world.mjs`: Mira and Tomas are two
 * agents of one executor, Yuki is on another one, and a link server carries links and signals between the two.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-people.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { dids, garden, shed } = world;
const short = (did) => `${did.slice(0, 12)}…${did.slice(-6)}`;
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const PEOPLE = 'people:';
const outside = Object.fromEntries(['mira', 'tomas', 'yuki'].map((n) => [n, new Ad4mClient(world[n].url, world[n].admin)]));
const browser = await launch();
const wide = () => browser.newContext({ viewport: { width: 1600, height: 900 }, permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'] });
const at = { mira: sourceOf(world.mira, garden.uuid), tomas: sourceOf(world.tomas, garden.tomas), yuki: sourceOf(world.yuki, garden.yuki) };
const M = at.mira;
const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll('.side [data-lines] [data-by]')].map((b) => ({ who: b.innerText.trim(), did: b.dataset.by, title: b.getAttribute('title') ?? b.title, face: Boolean(b.querySelector('we-avatar')?.image) })));

const mira = await person(await wide(), { ...world.mira, shots, name: 'mira-' });
const tomas = await person(await wide(), { ...world.tomas, shots, name: 'tomas-' });
const yuki = await person(await wide(), { ...world.yuki, shots, name: 'yuki-' });
const all = { mira, tomas, yuki };

// ---- names ----

for (const [n, p] of Object.entries(all)) await p.go(`${at[n]}|`);
await tomas.say('I have the long ladder.');
await yuki.say('I am bringing the plants on Saturday.');
const said = (n) => mira.until((d) => [...document.querySelectorAll('.side [data-by]')].some((b) => b.dataset.by === d && b.innerText.trim() && !/^did:/.test(b.innerText.trim())), dids[n], 15000);
ok('a line of another agent of this executor has the name they gave themselves', (await said('tomas')) && (await lines(mira)).find((l) => l.did === dids.tomas).who === 'Tomas', await lines(mira));
ok('and one from another executor too', (await said('yuki')) && (await lines(mira)).find((l) => l.did === dids.yuki).who === 'Yuki Tanaka', await lines(mira));
ok('my own are “You”', (await lines(mira)).find((l) => l.did === dids.mira).who === 'You');
ok('the DID is in the title of each', (await lines(mira)).every((l) => l.title === l.did), await lines(mira));
await mira.settle();
await mira.shot('20-names-in-chat');
// The files of the local universe stay on the executor they were made on, so Yuki has no picture here.
ok('with their picture, from the file language', await mira.until((d) => d.every((i) => /^data:image\//.test([...document.querySelectorAll('.side [data-by]')].find((b) => b.dataset.by === i)?.querySelector('we-avatar').image ?? '')), [dids.mira, dids.tomas]), await lines(mira));
ok('a name is asked for once', mira.wire.filter((w) => /agent\.byD/.test(w.type)).flatMap((w) => w.params.dids ?? [w.params.did]).filter((d) => d === dids.tomas).length === 1, mira.wire.filter((w) => /agent\.byD/.test(w.type)));

// ---- records ----

await mira.go(`${M}|`, `${M}|Topic`, `${M}|${enc('work://hedge')}`);
const person_ = (did) => `${M}|${enc(did)}`;
const by = (await mira.circles(`${M}|${enc('work://hedge')}`)).find((c) => c.id === person_(dids.mira));
ok('who wrote a record is a circle of its own, with their picture', by?.name === 'You' && by.picture?.startsWith('data:image/'), await mira.circles(`${M}|${enc('work://hedge')}`).then((l) => l.map((c) => [c.name, c.kind])));
await yuki.go(`${at.yuki}|`, `${at.yuki}|Topic`, `${at.yuki}|${enc('work://hedge')}`);
ok('for somebody else it is the name', await yuki.until(([i, c]) => window.browser.world.links(i).some((l) => l.child === c && window.browser.world.label(c).name === 'Mira Okafor'), [`${at.yuki}|${enc('work://hedge')}`, `${at.yuki}|${enc(dids.mira)}`]), await yuki.circles(`${at.yuki}|${enc('work://hedge')}`));
await yuki.shot('21-by-in-a-record');

// ---- the group, and one of them ----

const group = `${M}|${enc(PEOPLE)}`;
await mira.go(`${M}|`);
ok('a shared space has a group “People”', (await mira.circles(`${M}|`)).some((c) => c.id === group && c.name === 'People' && c.kind === '3'), await mira.circles(`${M}|`));
await mira.settle();
await mira.shot('22-space-with-people');
await mira.go(`${M}|`, group);
ok('everybody in it, me first', (await mira.circles(group)).map((c) => c.name).join() === 'You,Tomas,Yuki Tanaka', await mira.circles(group).then((l) => l.map((c) => c.name)));
await mira.settle(900);
await mira.shot('23-people');
await mira.go(`${M}|`, group, person_(dids.yuki));
ok('a person has a page, with the whole DID', (await mira.circles(person_(dids.yuki))).some((c) => c.kind === 'DID' && c.name === dids.yuki), await mira.circles(person_(dids.yuki)));
await mira.settle();
await mira.shot('24-a-person');
await mira.page.locator('.rim button', { hasText: 'Copy the DID' }).click();
await mira.page.locator('.over .edit button', { hasText: 'Copy' }).click();
ok('it can be copied', await poll(() => mira.page.evaluate(() => navigator.clipboard.readText()).then((t) => t === dids.yuki)));
await mira.go(`${M}|`);
await mira.page.locator('.side [data-by]', { hasText: 'Tomas' }).first().click();
await mira.settle();
ok('a press on a name in the chat leads there', (await mira.at()) === person_(dids.tomas), await mira.at());

// ---- the same name ----

const literal = (v) => `literal:string:${encodeURIComponent(v)}`;
const rename = async (who, first, last) => {
  const old = (await outside[who].agent.me()).perspective.links.filter((l) => /first_name|last_name/.test(l.data.predicate));
  await outside[who].agent.mutatePublicPerspective({ additions: [['first_name', first], ['last_name', last]].filter(([, v]) => v).map(([k, v]) => ({ source: 'we://profile', predicate: `we://${k}`, target: literal(v) })), removals: old });
};
/** The executor tells only the agent itself of a new profile: the others see it when they come again, or after five minutes. */
const again = async () => { await mira.page.reload(); await mira.until((i) => window.browser?.world.links('home').some((l) => l.child === i), `${M}|`, 20000); await mira.settle(700); };
await rename('tomas', 'Yuki', 'Tanaka');
await again();
await mira.go(`${M}|`, group);
ok('two who give themselves the same name are both shown with their DID', await mira.until(([g, a, b]) => { const n = window.browser.world.links(g).map((l) => window.browser.world.label(l.child).name); return n.includes(`Yuki Tanaka · ${a}`) && n.includes(`Yuki Tanaka · ${b}`); }, [group, short(dids.tomas), short(dids.yuki)], 10000), await mira.circles(group).then((l) => l.map((c) => c.name)));
await mira.settle();
await mira.shot('25-the-same-name');
await mira.go(`${M}|`);
ok('in the chat too', (await lines(mira)).filter((l) => l.did !== dids.mira).every((l) => l.who === `Yuki Tanaka · ${short(l.did)}`), await lines(mira));
await rename('tomas', 'Tomas', '');
await again();
await mira.go(`${M}|`);
ok('and when one has another name again it stands alone', await mira.until((d) => [...document.querySelectorAll('.side [data-by]')].some((b) => b.dataset.by === d && b.innerText.trim() === 'Tomas'), dids.tomas), await lines(mira));

// ---- a link to invite with ----

await mira.page.locator('.rim button', { hasText: 'Invite' }).click();
await mira.page.waitForTimeout(200);
await mira.shot('26-invite');
ok('the link is shown whole', (await mira.page.locator('.over .edit input').inputValue()) === garden.url);
await mira.page.locator('.over .edit button', { hasText: 'Copy' }).click();
ok('and copied, and nothing is sent for it', (await poll(() => mira.page.evaluate(() => navigator.clipboard.readText()).then((t) => t === garden.url))) && /Copied/.test(await mira.page.locator('.over .note').innerText()));
await mira.page.locator('.over .edit button', { hasText: 'Close' }).click();
const own = await outside.mira.perspective.add('Mine alone');
await mira.until((i) => window.browser.world.links('home').some((l) => l.child === i), `${sourceOf(world.mira, own.uuid)}|`);
await mira.go(`${sourceOf(world.mira, own.uuid)}|`);
ok('a space of one’s own has neither people nor an invitation', !(await mira.circles(`${sourceOf(world.mira, own.uuid)}|`)).some((c) => c.name === 'People') && (await mira.page.locator('.rim button').count()) === 0);
const reader = await person(await wide(), { url: world.mira.url, token: world.mira.read });
await reader.go(`${M}|`);
ok('who may only look sees the names, and no list of the people: that session may not ask who is in it', await reader.until(([g]) => window.browser.world.links(g).length > 0 && !window.browser.world.links(g).some((l) => window.browser.world.label(l.child).name === 'People'), [`${M}|`]));
await reader.go(`${M}|`, `${M}|Topic`, `${M}|${enc('work://hedge')}`);
ok('and nothing it sends is a write', reader.wire.every((w) => !/mutate|setOnline|send/.test(w.type)), reader.wire.map((w) => w.type));
await reader.page.close();

ok('no errors in the pages', Object.values(all).every((p) => !p.errors.length), Object.values(all).map((p) => p.errors));
await browser.close();
for (const c of Object.values(outside)) c.close();
end();
