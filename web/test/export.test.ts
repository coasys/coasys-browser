import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentOf, fileOf } from '../src/calls/export';

// Times without a zone are read where the test runs, so what comes out is the same everywhere.
const at = (t: string): string => `2026-12-31T${t}:00`;
const call = { title: '', place: 'Coasys Fresh', since: at('10:13'), until: at('10:47'), who: ['Mira', 'Yuki'] };

test('the head says where, when and who, and lines of one person in a row are one paragraph', () => {
  const lines = [
    { did: 'a', by: 'Mira', at: at('10:13'), text: 'One.' },
    { did: 'a', by: 'Mira', at: at('10:14'), text: 'Two.' },
    { did: 'b', by: 'Yuki', at: at('10:15'), text: 'Three.' },
    { did: 'b', by: 'Yuki', at: at('10:16'), text: 'Typed.', written: true },
  ];
  assert.equal(documentOf({ ...call, lines }), '# Call in Coasys Fresh\n\n- Date: 31 December 2026\n- Start: 10:13\n- End: 10:47\n- Who took part: Mira, Yuki\n\n**10:13 Mira:** One. Two.\n\n**10:15 Yuki:** Three.\n\n**10:16 Yuki (written):** Typed.\n');
});

test('what others wrote can not break the document', () => {
  const out = documentOf({ ...call, place: '# Ha\nha', who: ['<b>'], lines: [{ did: 'a', by: 'M**\n# x', at: at('10:13'), text: 'hi\n\n# Not a heading\r\n- nor a list <script> [a](b)' }] });
  assert.match(out, /^# Call in \\# Ha ha\n/);
  assert.ok(out.includes('- Who took part: \\<b\\>\n'));
  assert.ok(out.endsWith('**10:13 M\\*\\* \\# x:** hi \\# Not a heading - nor a list \\<script\\> \\[a\\](b)\n'), out);
});

test('two people of one name stay two', () => {
  const lines = ['a', 'b'].map((did) => ({ did, by: 'Mira', at: at('10:13'), text: did }));
  assert.ok(documentOf({ ...call, who: ['Mira', 'Mira'], lines }).endsWith('- Who took part: Mira, Mira\n\n**10:13 Mira:** a\n\n**10:13 Mira:** b\n'));
});

test('a call that goes on has no end', () => assert.match(documentOf({ ...call, until: '', lines: [] }), /End: still going on/));

test('the name of the file is safe whatever the place is called', () => {
  assert.equal(fileOf('Coasys Fresh', at('10:13')), 'call-coasys-fresh-2026-12-31-1013.md');
  assert.equal(fileOf('../../etc/passwd: "x"?', at('09:05')), 'call-etc-passwd-x-2026-12-31-0905.md');
  assert.equal(fileOf('🌿', ''), 'call.md');
});
