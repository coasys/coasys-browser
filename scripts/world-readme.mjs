/**
 * More places in the world of `people-world.mjs`, all made up: for the pictures of the README (`pictures.mjs`), for the example that
 * `docs/bridge.md` follows through every layer (`trace-bridge.mjs`), and for what is asked of the executor when a place is opened (`count-open.mjs`).
 *
 *   spring     a garden to be ready for spring, a goal with twenty states below it, notes, a chat. All five people are in it
 *   ground     a new place with nothing in it
 *   questions  polls and votes
 *   own        three places only Mira is in
 *   forty      40 things of one kind, and `many` 650 of the same kind, in the same form
 *
 *   FIVE=1 AD4M_WORLD=… node scripts/people-world.mjs start
 *   AD4M_WORLD=… node scripts/world-readme.mjs [spring ground questions own forty many]
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { many, SOA } from './affairs.mjs';
import { idOf, OPS, ofSet } from './garden.mjs';
import { Ad4mClient, poll } from './lib.mjs';
import { ns, shape } from './shapes.mjs';
const { Literal, Perspective, SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const only = process.argv.slice(2);
const people = Object.fromEntries(['mira', 'yuki', 'tomas', 'lev', 'noor'].filter((n) => world[n]).map((n) => [n, new Ad4mClient(world[n].url, world[n].admin)]));
const { mira } = people;
const we = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8')).shapes;
/** What the first message brings into a place: a collection and a text, as We has them. */
const TALK = ['we://CollectionBlock', 'we://TextBlock'].map((c) => SHACLShape.fromJSON(we.find((s) => s.target_class === c)));
const [LIST, TEXT] = ['we://CollectionBlock', 'we://TextBlock'];

/** Made by Mira, and joined by `who`. */
async function shared(name, kinds, ops, who = ['yuki'], notes = {}) {
  const p = await mira.perspective.add(name);
  if (kinds.length) await p.registerShapes(kinds);
  const links = (await p.shapes()).filter((s) => notes[s.name]).map((s) => ({ source: s.shape.toJSON().node_shape_uri, predicate: 'https://we.example/ns/records#annotations', target: Literal.from(notes[s.name]).toUrl() }));
  if (links.length) await p.addLinks(links);
  for (let i = 0; i < ops.length; i += 100) await p.mutate(ops.slice(i, i + 100), { returns: { kind: 'none' } });
  const lang = await mira.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  const own = `ad4m://obj/${p.uuid}`;
  const said = (predicate, word) => ({ source: own, predicate: `we://${predicate}`, target: Literal.from(word).toUrl() });
  await p.addLinks([{ source: own, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('name', name), said('uuid', p.uuid), said('url', url.replace('neighbourhood://', ''))]);
  const place = { url, uuid: p.uuid, mira: p.uuid };
  await Promise.all(who.filter((w) => people[w]).map(async (w) => { place[w] = (await people[w].neighbourhood.joinFromUrl(url)).uuid; }));
  // The last thing that was written is at the other node too.
  const last = ops.at(-1)?.id;
  place.there = !last || await poll(async () => (await people.yuki.perspective.queryLinks(place.yuki, { source: last }).catch(() => [])).length > 0, 90_000);
  return place;
}
const NOTES = { StateOfAffair: { label: 'state of affairs', icon: 'flag', colour: 140 }, Note: { label: 'note', icon: 'note', colour: 45 } };
const NOTE = ofSet('notes').toJSON().target_class;

const make = {
  async spring() {
    const takes = { 'The hinges are new': 'Tomas', 'There are enough young plants': 'Mira Okafor', 'The rain barrel has no leak': 'Yuki Tanaka', 'The mower starts': 'Lev', 'The sand is clean': 'Noor', 'There is a list for the Saturdays': 'Mira Okafor', 'Every tool has its hook': 'Lev' };
    const states = OPS.map((o) => (takes[o.values.title] ? { ...o, values: { ...o.values, assignee: takes[o.values.title] } } : o));
    const notes = ['The ladder is at Tomas’s house', 'The market has young hedge plants in March'].map((text, i) => ({ op: 'create', class: NOTE, id: `note://${i}`, values: { text } }));
    const place = await shared('Garden plan', [ofSet('affairs'), ofSet('notes'), ...TALK], [...states, ...notes, { op: 'create', class: LIST, id: 'coasys://talk', values: { kind: 'channel', mode: 'feed' } }], ['yuki', 'tomas', 'lev', 'noor'], NOTES);
    let i = 0;
    for (const [who, text] of [['mira', 'I put the whole plan on the map. Take what you like.'], ['tomas', 'I take the hinges. I have some in the shed.'], ['yuki', 'And I will look at the barrel on Saturday.']])
      await people[who].perspective.byUUID(place[who]).then((p) => p.mutate([{ op: 'create', class: TEXT, id: `say://${i++}`, values: { text, source: 'typed' }, parent: { id: 'coasys://talk', relation: 'children', model: LIST } }]));
    return { ...place, states: Object.fromEntries(OPS.map((o) => [o.values.title, idOf(o.values.title)])) };
  },
  ground: () => shared('New ground', [], []),
  questions: () => shared('Street questions', [shape('Poll', { question: 'text!', status: ['open', 'closed'] }), shape('Vote', { poll: '>Poll!', by: 'text', answer: ['yes', 'no', 'not sure'] })], [
    { op: 'create', class: 'Poll', id: `${ns}bench`, values: { question: 'A bench under the lime tree?', status: 'open' } },
    { op: 'create', class: 'Poll', id: `${ns}lamp`, values: { question: 'Leave the lamp on at night?', status: 'closed' } },
    { op: 'create', class: 'Vote', id: `${ns}v1`, values: { poll: `${ns}bench`, by: world.dids.yuki, answer: 'yes' } }]),
  async own() {
    const uuids = [];
    for (const name of ['Recipes', 'Letters to answer', 'Workshop']) uuids.push((await mira.perspective.add(name)).uuid);
    return { uuids, there: true };
  },
  forty: () => crowd('Forty things', 40),
  many: () => crowd('Many things', 650),
};
/** So many states of affairs, each below another one but the first; the lowest first. */
const crowd = (name, n) => shared(name, [ofSet('affairs'), ...TALK], [...many(n)].reverse().map((s) => ({ op: 'create', class: SOA, id: `crowd://${s.id}`, values: { title: s.title, status: s.status, ...(s.needs.length ? { requires: s.needs.map((x) => `crowd://${x}`) } : {}) } })), ['yuki'], NOTES);

const keys = only.length ? only : Object.keys(make);
await Promise.all(keys.map(async (k) => { world[k] = await make[k](); console.log(`${k}: at the second executor: ${world[k].there}`); }));
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
process.exit(keys.every((k) => world[k].there) ? 0 : 1);
