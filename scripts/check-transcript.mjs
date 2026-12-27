/**
 * What two people at two nodes say in a call is written down by each one's own node, seen by both, and kept as the Coasys
 * app keeps it. Over `people-world.mjs` and `world-coasys.mjs`, with a speech model at both nodes.
 *
 *   VOICES=<folder with mira.wav and yuki.wav> AD4M_WORLD=… PORT=4179 node scripts/check-transcript.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, ARGS, chromium, counter, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { dids, team } = world;
const speaks = async (who, voice = who) => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: [...ARGS, `--use-file-for-fake-audio-capture=${process.env.VOICES}/${voice}.wav`] });
  return person(await browser.newContext({ viewport: { width: 1500, height: 950 }, permissions: ['camera', 'microphone'] }), { ...world[who], shots, name: `${who}-`, shut: true });
};
const at = { mira: sourceOf(world.mira, team.uuid), yuki: sourceOf(world.yuki, team.yuki) };
const outside = { mira: new Ad4mClient(world.mira.url, world.mira.admin), yuki: new Ad4mClient(world.yuki.url, world.yuki.admin) };
const offered = (p, what, ms = 20000) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, ms);
const text = (p) => p.page.locator('.call [data-written]').innerText().catch(() => '');
const [mira, yuki] = [await speaks('mira'), await speaks('yuki')];
await mira.go(`${at.mira}|`);
await yuki.go(`${at.yuki}|`);
await offered(mira, 'Call');
await mira.page.locator('.bar [data-call]').click();
await offered(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
await yuki.until(() => document.querySelectorAll('.call figure').length === 2);
ok('nothing is written before somebody asks for it', !/switched/.test(await text(mira)) && (await mira.page.locator('.call [data-line]').count()) === 0, await text(mira));
await mira.page.locator('.call [data-do=write]').click();
ok('one switch, and the other one is told who switched it', await yuki.until(() => /Mira Okafor switched it on/.test(document.querySelector('.call [data-switched]')?.innerText ?? '')), await text(yuki));
const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call [data-line]')].map((e) => e.innerText));
ok('what each says stands there live with their name, at both nodes', await poll(async () => { for (const p of [mira, yuki]) { const all = (await lines(p)).join('\n'); if (!/hedge plants/i.test(all) || !/nursery tomorrow morning/i.test(all)) return false; } return true; }, 90000), [await lines(mira), await lines(yuki), await text(mira), await text(yuki)]);
ok('each line by who said it', (await lines(yuki)).some((l) => /^Mira Okafor: .*hedge plants/i.test(l)) && (await lines(yuki)).some((l) => /^You: .*nursery tomorrow morning/i.test(l)), await lines(yuki));
console.log(`     ${JSON.stringify(await lines(yuki))}`);
await mira.shot('60-transcript');
const id = await mira.page.evaluate(() => window.browser.calls.where.id);
const kept = async (n) => (await outside[n].perspective.modelQuery(n === 'mira' ? team.uuid : team.yuki, 'we://TextBlock', JSON.stringify({ parent: { id, predicate: 'ad4m://has_child' } }))).instances;
ok('kept as the Coasys app keeps it: spoken texts under the call, by their speaker, at both nodes', await poll(async () => { for (const n of ['mira', 'yuki']) { const all = await kept(n); if (!all.length || !all.every((t) => t.source === 'spoken') || new Set(all.map((t) => t.author)).size !== 2) return false; } return true; }, 15000), await kept('yuki'));
await yuki.page.locator('.call [data-do=me]').click();
ok('one can leave oneself out, and the others go on', await yuki.until(() => /left out/.test(document.querySelector('.call [data-switched]').innerText)) && /Transcript on/.test(await text(mira)), await text(yuki));
await mira.page.locator('.call [data-do=mic]').click();
ok('muted: it says that nothing is written', await mira.until(() => /muted: nothing/.test(document.querySelector('.call [data-switched]').innerText)), await text(mira));
await mira.page.waitForTimeout(5000);
const before = (await kept('mira')).length;
await mira.page.waitForTimeout(25000);
ok('and nothing is', (await kept('mira')).length === before, [before, (await kept('mira')).length]);
await mira.page.locator('.call [data-leave]').click();
ok('it stays on for the others when the one who switched it on leaves', await yuki.page.waitForTimeout(1500).then(() => text(yuki)).then((t) => /Transcript on/.test(t)), await text(yuki));
await yuki.page.locator('.call [data-do=canvas]').click();
await yuki.settle();
await yuki.shot('61-the-call-record');
ok('the record of the call can be opened', (await yuki.at()).endsWith(id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)), await yuki.at());
await yuki.page.evaluate(() => window.browser.open('talk'));
ok('and all that was said is beside it, in the talk', await yuki.until(() => /hedge plants/.test(document.querySelector('.side [data-lines]')?.innerText ?? '') && /nursery tomorrow morning/.test(document.querySelector('.side [data-lines]').innerText)), await yuki.says());
await yuki.page.locator('.call [data-leave]').click();
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
for (const p of [mira, yuki]) await p.page.context().browser().close();
end();
