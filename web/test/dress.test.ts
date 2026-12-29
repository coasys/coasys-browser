import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DRESS, dressOf, fileData, recordOf, targets } from '../src/ad4m/dress';
import { SPACE } from '../src/ad4m/reader';

type Link = { source: string; predicate: string; target: string; at?: string };
const of = (links: Link[]) => async (q: { source?: string; predicate?: string; target?: string }) => links.filter((l) => Object.entries(q).every(([k, v]) => l[k as 'source'] === v));
const url = 'neighbourhood://abc';
const space: Link[] = [{ source: 'other', predicate: SPACE.type, target: SPACE.is }, { source: 'own', predicate: SPACE.type, target: SPACE.is }, { source: 'own', predicate: SPACE.url, target: 'abc' }];

test('a place is looked up by its address, else by what says it is one', async () => {
  assert.equal(await recordOf(of(space), url), 'own');
  assert.equal(await recordOf(of(space)), 'other');
  assert.equal(await recordOf(of([]), url), undefined);
});
test('of two who said how it looks the later one counts, and nothing said is nothing', async () => {
  const said = [...space, { source: 'own', predicate: DRESS.hue, target: '155', at: '2026-01-02' }, { source: 'own', predicate: DRESS.hue, target: '20', at: '2026-01-01' }, { source: 'own', predicate: DRESS.ground, target: 'sea' }, { source: 'own', predicate: DRESS.image, target: 'file://a' }];
  assert.deepEqual(await dressOf(of(said), url), { image: 'file://a', hue: 155, ground: 'sea' });
  assert.deepEqual(await dressOf(of(space), url), {});
  assert.equal((await dressOf(of([...space, { source: 'own', predicate: DRESS.hue, target: 'green' }]), url)).hue, undefined);
});
test('a picture goes to the file language, an empty text takes a part away, and what is no part is left out', async () => {
  const kept: object[] = [];
  const wanted = await targets({ image: 'data:image/png;base64,AAAA', cover: '', hue: '45', icon: 'icon:boat', other: 'x' } as never, async (d) => (kept.push(d), 'file://b'));
  assert.deepEqual(wanted, [[DRESS.image, 'file://b'], [DRESS.cover, ''], [DRESS.hue, 'literal:number:45'], [DRESS.icon, 'literal:string:icon%3Aboat']]);
  assert.deepEqual(kept, [{ name: 'place.png', file_type: 'image/png', data_base64: 'AAAA' }]);
  await assert.rejects(targets({ image: 'data:image/png;base64,AAAA' }, async () => undefined), /keeps no files/);
  assert.throws(() => fileData('https://example.org/a.png', 'x'), /could not be read/);
});
