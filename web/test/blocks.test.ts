import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanBlocks } from '../src/engine/blocks';

Object.assign(globalThis, { location: new URL('http://127.0.0.1:4177/') });
const one = (block: object, say = true) => (cleanBlocks([block], say) as Record<string, unknown>[])[0];

test('an address in a block is judged by what the block does with it', () => {
  const stays = (block: object) => assert.deepEqual(one(block), block);
  const goes = (block: object) => { const t = one(block); assert.equal(t._type, 'block'); assert.match(String(t.text), /^Left out: /); };
  for (const url of ['https://a.org/x', 'http://a.org', 'mailto:a@b.org']) stays({ _type: 'link', url });
  for (const url of ['java\tscript:x', 'data:text/html,x', 'data:image/png,x', 'file:///x']) goes({ _type: 'link', url });
  stays({ _type: 'embed', url: 'https://a.org' });
  stays({ _type: 'embed', target: 'we:n:Qm/Post/1' });
  for (const url of ['/', 'http://127.0.0.1:4177/x', 'blob:http://127.0.0.1:4177/1', 'data:image/svg+xml,x', 'javascript:x']) goes({ _type: 'embed', url });
  for (const url of ['data:application/pdf;base64,AA', 'data:text/plain,x', 'https://a.org/f']) stays({ _type: 'file', url });
  for (const url of ['data:text/html;base64,AA', 'data:image/svg+xml,x', 'data:application/xhtml+xml,x', 'javascript:x']) goes({ _type: 'file', url });
  stays({ _type: 'audio', audioUrl: 'data:audio/ogg;base64,AA', albumArt: 'data:image/png;base64,AA' });
  goes({ _type: 'audio', audioUrl: 'http://127.0.0.1:12000/x' });
  goes({ _type: 'video', url: 'data:text/html,x' });
  assert.deepEqual(one({ _type: 'link', url: 'https://a.org', thumbnail: 'javascript:x' }), { _type: 'link', url: 'https://a.org' });
});

test('marks and styles; and an editor gets no words that nobody wrote', () => {
  const marks = [{ start: 0, end: 1, type: 'link', href: 'javascript:x' }, { start: 0, end: 1, type: 'strong' }, { start: 0, end: 1, type: 'constructor' }];
  assert.deepEqual(one({ _type: 'block', text: 'a', align: 'left;position:fixed', marks }), { _type: 'block', text: 'a', marks: [marks[1]] });
  assert.deepEqual(one({ _type: 'tag', color: 'u\\72l(https://a.org)' }), { _type: 'tag' });
  assert.deepEqual(one({ _type: 'tag', color: 'oklch(50% 0.1 20)' }), { _type: 'tag', color: 'oklch(50% 0.1 20)' });
  assert.deepEqual(one({ _type: 'embed', url: 'javascript:x' }, false), { _type: 'embed' });
});

test('every form it is stored in, and what is none', () => {
  const blocks = [{ _type: 'block', text: 'Grüße' }];
  const data = Buffer.from(JSON.stringify(blocks)).toString('base64');
  for (const form of [blocks, JSON.stringify(blocks), `data:application/json;base64,${data}`, { data_base64: data, file_type: 'x' }]) assert.deepEqual(cleanBlocks(form, true), blocks);
  assert.deepEqual(cleanBlocks({ _type: 'document', blocks }, true), { _type: 'document', blocks });
  for (const none of ['not json', 'data:x;base64,%', '']) assert.deepEqual(cleanBlocks(none, true), {});
  assert.equal(cleanBlocks(undefined, true), undefined);
  let deep: object = { _type: 'embed', url: 'javascript:x' };
  for (let i = 0; i < 5000; i++) deep = { _type: 'collection', content: [deep] };
  assert.ok(!JSON.stringify(cleanBlocks(deep, true)).includes('javascript'));
});
