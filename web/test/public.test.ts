import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installDom } from '../../scripts/mini-dom.mjs';
import { readMe } from '../src/node/meRead';
import { mePage } from '../src/me/page';
import { openPublicDraft, publishPublic, reviewPublic } from '../src/node/publicDraft';
import {
  barText, baseOf, BOT, diff, DRAFT_NAME, hostSaid, KIND, LOADED, lostProtected, merge, needsWord, noteFor, noteLink, noteOf, plainLines, SAYS, tooBig, toSend, versionWhen, wordsOf, type Held, keyOf,
} from '../src/me/public';

const link = (source: string, predicate: string, target: string, signature = 'sig', timestamp = '2026-12-29T18:31:00.000Z'): Held => ({
  author: 'did:key:me', timestamp, proof: { key: 'key', signature }, data: { source, predicate, target },
});

test('what is added and what goes, and a new signature of the same link is neither', () => {
  const ada = link('we://profile', 'we://first_name', 'literal:string:Ada', 'sig-ada');
  const gardens = link('we://profile', 'we://bio', 'literal:string:Gardens', 'sig-bio');
  const bea = link('we://profile', 'we://first_name', 'literal:string:Bea', 'sig-bea');
  const again = { ...ada, proof: { key: 'key', signature: 'sig-ada-2' }, timestamp: '2026-12-30T00:00:00.000Z' };
  const book = link(DRAFT_NAME, LOADED, 'literal:string:%7B%7D', 'book');
  const d = diff([book, ada, gardens], [book, again, bea]);
  assert.deepEqual(d.added.map((l) => l.data.target), ['literal:string:Bea']);
  assert.deepEqual(d.gone.map((l) => l.data.target), ['literal:string:Gardens']);
});

test('a link the host needs is not thrown away without a clear word', () => {
  const kind = link('did:key:me', KIND, BOT, 'sig-kind');
  const ada = link('we://profile', 'we://first_name', 'literal:string:Ada');
  assert.equal(needsWord([kind, ada], [ada], false), true);
  assert.equal(needsWord([kind, ada], [ada], true), false);
  assert.equal(needsWord([ada], [], false), false);
  assert.equal(lostProtected([kind, ada], [ada]).length, 1);
  assert.equal(lostProtected([kind], [kind]).length, 0);
  assert.equal(SAYS.protect.includes('host'), true);
  assert.doesNotMatch(SAYS.protect, /\b(node|executor)\b/i);
});

test('a public change is taken link by link, and a link both sides changed is not overwritten', () => {
  const ada = link('we://profile', 'we://first_name', 'literal:string:Ada', 'sig-ada');
  const be = link('we://profile', 'we://first_name', 'literal:string:Be', 'sig-be');
  const ce = link('we://profile', 'we://first_name', 'literal:string:Ce', 'sig-ce');
  const kind = link('did:key:me', KIND, BOT, 'sig-kind');
  const bio = link('we://profile', 'we://bio', 'literal:string:Hi', 'sig-bio');
  const both = merge([ada], [be], [ce]);
  assert.equal(both.changed, true);
  assert.deepEqual(both.links.map((l) => l.data.target).sort(), ['literal:string:Be', 'literal:string:Ce']);
  assert.equal(both.links.find((l) => l.data.target.endsWith('Be'))?.proof?.signature, 'sig-be');
  assert.deepEqual(both.took.added.map((l) => l.data.target), ['literal:string:Ce']);
  const pub = merge([ada, kind], [ada, kind], [kind, bio]);
  assert.equal(pub.changed, true);
  assert.equal(pub.links.some((l) => l.data.target.endsWith('Ada')), false);
  assert.equal(pub.links.some((l) => l.data.predicate === 'we://bio'), true);
  assert.equal(pub.links.some((l) => l.data.predicate === KIND), true);
  assert.deepEqual(pub.took.gone.map((l) => l.data.target), ['literal:string:Ada']);
  const resigned = { ...ada, proof: { key: 'key', signature: 'sig-ada-2' }, timestamp: '2026-12-30T00:00:00.000Z' };
  const kept = merge([ada], [], [resigned]);
  assert.equal(kept.links.length, 0);
  assert.equal(kept.took.added.length, 0);
  assert.equal(kept.changed, true);
  const taken = merge([ada], [ada], [resigned]);
  assert.equal(taken.links[0]?.proof?.signature, 'sig-ada-2');
  assert.equal(taken.changed, true);
});

test('the same public links are not a change, and the note remembers them', () => {
  const ada = link('we://profile', 'we://first_name', 'literal:string:Ada', 'sig-ada');
  const kind = link('did:key:me', KIND, BOT, 'sig-kind');
  const note = noteFor([ada, kind]);
  const back = noteOf([{ data: noteLink(note), author: 'did:key:me', timestamp: ada.timestamp, proof: { signature: 'book' } }]);
  assert.deepEqual(back?.keys, note.keys);
  assert.equal(merge(baseOf(back), [ada, kind], [ada, kind]).changed, false);
});

test('a profile the host would refuse for its size is said so before it is sent', () => {
  const ada = link('we://profile', 'we://first_name', 'literal:string:Ada');
  const big = link('we://profile', 'we://bio', `literal:string:${'x'.repeat(70_000)}`);
  assert.equal(tooBig([ada]), false);
  assert.equal(tooBig([big]), true);
  const sent = toSend([{ ...ada, proof: { key: 'k', signature: 's', valid: true, invalid: false } }]);
  assert.equal(JSON.stringify(sent).includes('valid'), false);
  assert.equal(JSON.stringify(sent).includes('"signature":"s"'), true);
});

test('a link is said in plain words, and a picture is not its bytes', () => {
  assert.deepEqual(wordsOf({ source: 'we://profile', predicate: 'we://first_name', target: 'literal:string:Ada' }), { title: 'Name', detail: 'Ada' });
  assert.deepEqual(wordsOf({ source: 'we://profile', predicate: 'we://bio', target: 'literal:string:Gardens' }), { title: 'A line about you', detail: 'Gardens' });
  const picture = wordsOf({ source: 'we://profile', predicate: 'we://profile_image', target: `data:image/png;base64,${'A'.repeat(400)}` });
  assert.equal(picture.title, 'Picture');
  assert.equal(picture.detail, 'A picture');
  assert.equal(String(picture.detail).includes('AAAA'), false);
  assert.deepEqual(wordsOf({ source: 'did:key:me', predicate: KIND, target: BOT }), { title: 'This is a program.' });
  assert.deepEqual(wordsOf({ source: 'ad4m://self', predicate: 'test://keeps', target: 'literal:string:me' }), { title: 'test://keeps', detail: 'me' });
  assert.equal(plainLines([link(DRAFT_NAME, LOADED, 'literal:string:x', 'book')]).length, 0);
});

test('the bar says it is a draft, and whose version others see', () => {
  assert.equal(barText(undefined, false), 'This is a draft. Others see: nothing yet.');
  assert.equal(barText('29 Dec 2026, 18:31', false), 'This is a draft. Others see: the version of 29 Dec 2026, 18:31');
  assert.match(barText('29 Dec 2026, 18:31', true), /^The public one changed\. Those links were taken in\. Nothing you changed was overwritten\. This is a draft\. Others see: the version of 29 Dec 2026, 18:31$/);
  const when = versionWhen([
    link('a', 'b', 'c', 's', '2020-01-01T00:00:00.000Z'),
    link('a', 'b', 'd', 's', '2026-12-29T18:31:00.000Z'),
  ]);
  assert.equal(when, versionWhen([link('a', 'b', 'd', 's', '2026-12-29T18:31:00.000Z')]));
  assert.match(when ?? '', /^\d{1,2} \w{3} 2026, \d{2}:\d{2}$/);
  assert.equal(versionWhen([]), undefined);
  assert.doesNotMatch(hostSaid({ message: 'the executor on the node refused' }), /\b(node|executor)\b/i);
  assert.match(hostSaid(new Error('no')), /host/i);
});

const SECRET = 'z6MkPublicProofShouldNeverShow';
const rpc = (answers: Record<string, unknown>) => ({
  async call(type: string) {
    const found = answers[type];
    if (found instanceof Error) throw found;
    return found;
  },
});

test('a read keeps the public links as words and drops every proof', async () => {
  const known = await readMe(rpc({
    'identity.status': { did: null },
    'user.currentSession': { scid: null, keyId: null },
    'identity.devices': [],
    'agent.get': { did: 'did:key:zAgent', perspective: { links: [
      { author: 'did:key:zAgent', timestamp: '2026-12-29T18:31:00.000Z', proof: { key: 'k', signature: SECRET, valid: true }, data: { source: 'we://profile', predicate: 'we://first_name', target: 'literal:string:Ada' } },
      { data: { source: 'did:key:zAgent', predicate: 'ad4m://agent_kind', target: 'ad4m://bot' }, proof: { signature: SECRET } },
    ] } },
  }));
  assert.deepEqual(known.public, [{ title: 'Name', detail: 'Ada' }, { title: 'This is a program.' }]);
  assert.equal(JSON.stringify(known).includes(SECRET), false);
  assert.doesNotMatch(JSON.stringify(known), /\b(node|executor)\b/i);
});

test('the section is there only when the public links were read, and its button is not a way', () => {
  installDom();
  const page = mePage(() => [{ text: 'Sign-in and recovery', run: () => {} }], { save: async () => '', editPublic: () => {} });
  document.body.append(page.el);
  page.show({ name: 'Ada' });
  assert.equal([...page.el.querySelectorAll('h2')].some((h) => h.textContent === SAYS.title), false);
  page.show({ name: 'Ada', public: [{ title: 'Name', detail: 'Ada' }] });
  assert.match(page.el.textContent ?? '', /What everybody can read about me/);
  assert.match(page.el.textContent ?? '', /Everybody can read this/);
  assert.match(page.el.textContent ?? '', /Name/);
  const edit = page.el.querySelector('[data-public]');
  assert.equal(edit?.textContent, 'Edit as a place');
  assert.equal(edit?.getAttribute('data-way'), null);
  page.show({ name: 'Ada', public: [] });
  assert.match(page.el.textContent ?? '', /Nothing is written there yet/);
});

/** A host with one public link and the perspectives given, which writes down what it is told. */
function fakeHost(spaces: { uuid: string; name: string; sharedUrl?: string }[]) {
  const links: Record<string, Held[]> = Object.fromEntries(spaces.map((s) => [s.uuid, []]));
  const pub: Held[] = [{ data: { source: 'did:me', predicate: 'we://first_name', target: 'literal:string:Mira' } }];
  const sent: unknown[] = [];
  const rpc = {
    async call(type: string, p: Record<string, any> = {}): Promise<unknown> {
      if (type === 'agent.get') return { perspective: { links: pub } };
      if (type === 'perspective.all') return spaces;
      if (type === 'perspective.create') { spaces.push({ uuid: 'mine', name: p.name }); links.mine = []; return { uuid: 'mine' }; }
      if (type === 'perspective.queryLinks') return links[p.uuid];
      if (type === 'perspective.addLinks') for (const data of p.links) links[p.uuid]!.push({ data });
      if (type === 'perspective.removeLinks') links[p.uuid] = links[p.uuid]!.filter((l) => !p.links.some((g: Held) => keyOf(g.data) === keyOf(l.data)));
      if (type === 'agent.updateProfile') sent.push(p);
      return undefined;
    },
  };
  return { rpc, links, sent };
}

test('a shared space with the draft\'s name is not the draft', async () => {
  const host = fakeHost([{ uuid: 'theirs', name: DRAFT_NAME, sharedUrl: 'neighbourhood://x' }]);
  host.links.theirs!.push({ data: { source: 'eve', predicate: 't://say', target: 'literal:string:not%20mine' } });
  assert.equal((await openPublicDraft(host.rpc)).uuid, 'mine');
  await publishPublic(host.rpc, false);
  assert.ok(!JSON.stringify(host.sent).includes('not%20mine'));
});

test('publish sends what was looked at, or nothing', async () => {
  const host = fakeHost([]);
  await openPublicDraft(host.rpc);
  const looked = await reviewPublic(host.rpc);
  host.links.mine!.push({ data: { source: 'did:me', predicate: 't://note', target: 'literal:string:private' } });
  assert.equal(await publishPublic(host.rpc, looked.protect, looked.shown), SAYS.changed);
  assert.equal(host.sent.length, 0);
  const again = await reviewPublic(host.rpc);
  assert.equal(await publishPublic(host.rpc, again.protect, again.shown), '');
  assert.equal(host.sent.length, 1);
});
