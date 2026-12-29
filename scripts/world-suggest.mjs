/**
 * Four more places in the world of `people-world.mjs`, for `check-suggest.mjs` and `count-suggest.mjs`: a garden to be ready for spring, as a
 * goal with twenty states below it (`garden.mjs`), each shared by Mira and Yuki at two nodes and by Tomas, a user of the first one. Both nodes get a language model that answers from a
 * script (`fake-model.mjs`, which the check starts), and with SPEECH one that hears.
 *
 *   AD4M_WORLD=… MODEL_PORT=… [SPEECH=http://127.0.0.1:…] node scripts/world-suggest.mjs
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { shapes } from './affairs.mjs';
import { OPS, ofSet } from './garden.mjs';
import { Ad4mClient, poll } from './lib.mjs';
import { ask } from './ask-node.mjs';
import { CALL, shape, TALK } from './shapes.mjs';
const { Literal, Perspective, SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const { MODEL_PORT, SPEECH } = process.env;
const of = (n) => new Ad4mClient(world[n].url, world[n].admin);
const [mira, yuki, tomas] = ['mira', 'yuki', 'tomas'].map(of);

// A line of a call has the anchor of the interface at its text: by that a call can be read by a model.
const word = SHACLShape.fromJSON(JSON.parse(JSON.stringify(shape('Word', { text: 'text!', on: '>!' }, [TALK]).toJSON()).replaceAll('"work://text"', '"https://coasys.org/sdna/talk#Message.text"')));
const talk = [shape('Meeting', { title: 'text', place: '>!', started: 'dateTime', ended: 'dateTime', present: '[>]' }, [CALL]), word];
const kinds = [...shapes({ state: 'A present-tense sentence describing the world as the group wants it to be. A single task to do is not one', note: 'A remark worth keeping that is no state: a thought, a doubt, a piece of knowledge' }), ...talk];
/** One place for each part of the check, so that these can run side by side. The one a real model is tried at has the kinds as the sets bring them. ONLY: this one alone. */
async function garden(name, kinds) {
  const p = await mira.perspective.add(name);
  await p.registerShapes(kinds);
  await p.mutate(OPS, { returns: { kind: 'none' } });
  const shapes_ = await p.shapes();
  const [state, remark] = ['StateOfAffair', 'Note'].map((k) => shapes_.find((s) => s.name === k)?.shape.toJSON());
  const note = (is) => Literal.from(is).toUrl();
  if (remark) await p.addLinks([{ source: remark.node_shape_uri, predicate: 'https://we.example/ns/records#annotations', target: note({ label: 'note', icon: 'note', colour: 90, first: 0 }) }]);
  await p.addLinks([{ source: state.node_shape_uri, predicate: 'https://we.example/ns/records#annotations', target: note({ label: 'state of affairs', icon: 'flag', colour: 140, first: 1 }) }]);
  const server = (await mira.perspective.all()).find((x) => x.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
  const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  const place = { url, uuid: p.uuid, yuki: (await yuki.neighbourhood.joinFromUrl(url)).uuid, tomas: (await tomas.neighbourhood.joinFromUrl(url)).uuid };
  place.there = await poll(async () => (await yuki.perspective.modelQuery(place.yuki, shapes()[0].targetClass, '{}').then((r) => r.instances.length, () => 0)) >= OPS.length, 60_000);
  return place;
}
for (const [key, name] of [['spring', 'Garden plan'], ['round', 'Garden round'], ['phone', 'Garden walk'], ['count', 'Garden talk']]) if (!process.env.ONLY || process.env.ONLY === key) world[key] = await garden(name, key === 'count' ? [ofSet('affairs'), ofSet('notes'), ...talk] : kinds);

for (const n of ['mira', 'yuki']) {
  const node = await ask(world[n]);
  const has = async (type) => (await node('ai.models')).some((m) => m.modelType === type);
  const add = async (type, endpoint, model) => {
    if (await has(type)) return;
    const e = await node('ai.addEndpoint', endpoint);
    const id = await node('ai.addModel', { model: { ...model, modelType: type, endpointId: e.id ?? e } });
    await node('ai.setDefaultModel', { modelType: type, id: id.id ?? id });
  };
  await add('LLM', { name: 'scripted', kind: 'OPEN_AI_COMPATIBLE', baseUrl: `http://127.0.0.1:${MODEL_PORT}`, capabilities: ['chat'] }, { name: 'scripted', remoteModel: 'scripted', nativeTools: true });
  if (SPEECH) await add('TRANSCRIPTION', { name: 'speech', kind: 'OPEN_AI_AUDIO', baseUrl: SPEECH }, { name: 'whisper small', remoteModel: 'Systran/faster-whisper-small.en' });
}
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
const there = ['spring', 'round', 'phone', 'count'].every((k) => world[k]?.there || process.env.ONLY);
console.log(`Four gardens with ${OPS.length} states; the second executor has them: ${there}`);
process.exit(there ? 0 : 1);
