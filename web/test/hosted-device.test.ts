import assert from 'node:assert/strict';
import { test } from 'node:test';

import { went } from '../src/engine/can';
import { node as n } from '../src/engine/tree';
import { Host, hostedStep } from '../src/machine/host';
import { MachineSource } from '../src/machine/index';
import { inviteLink } from '../src/node/host';

test('a pasted invite link opens the window on its host, with its secret; anything else is an address', () => {
  assert.deepEqual(hostedStep(` ${inviteLink('https://host.example:12001', 'abc-DEF_1')} `), { kind: 'add-hosted-device', host: { kind: 'address', url: 'https://host.example:12001' }, invite: 'abc-DEF_1' });
  assert.deepEqual(hostedStep(' host.example '), { kind: 'add-hosted-device', host: { kind: 'address', url: 'host.example' } });
  assert.throws(() => hostedStep('https://coasys.id/invite#host=https%3A%2F%2Fh.example'), /That invite link isn't complete\. Ask the host for a new one\./);
  assert.throws(() => hostedStep('https://coasys.id/invite?host=https%3A%2F%2Fh.example#secret=abc'), /isn't complete/, 'the old form, with the host where a server logs it');
  assert.throws(() => hostedStep('  '), /Paste the invite link, or the host's address\./);
});

test('a paste that is almost an invite, with a secret in it, is refused and never becomes the address', () => {
  const almost = [
    'coasys.id/invite#host=https%3A%2F%2Fh.example&secret=s3cret', // no scheme
    'https://coasys.id/invites#host=https%3A%2F%2Fh.example&secret=s3cret', // another path
    'https://me:pw@coasys.id/invite#host=https%3A%2F%2Fh.example&secret=s3cret', // userinfo
    'h.example/?secret=s3cret', 'https://h.example/#s3cret', 'h.example#s3cret',
    'https://coasys.id/invite#host=https%3A%2F%2Fh.example&secret=s3cret&secret=other', // a secret twice
    'https://coasys.id/invite#host=https%3A%2F%2Fh.example&host=https%3A%2F%2Fevil.example&secret=s3cret', // a host twice
  ];
  for (const text of almost) assert.throws(() => hostedStep(text), (e: Error) => e.message === "That invite link isn't complete. Ask the host for a new one." && !e.message.includes('s3cret'), text);
  for (const address of ['https://h.example', 'h.example:12001', 'http://127.0.0.1:12000/']) assert.deepEqual(hostedStep(address), { kind: 'add-hosted-device', host: { kind: 'address', url: address } }, address);
});

/** The identity, with its master key on this computer, and a bridge that hears which step the window was opened on. */
async function holder(how: 'done' | 'cancelled' | 'failed' = 'done') {
  const state = { phase: 'running', words: '', facts: {}, person: { did: 'did:key:z6Mk', holdsMaster: { index: 0 }, blocked: null, pending: null, masterWaiting: false, unsent: false, encMismatch: false, anotherCopy: false, devices: [], requests: [] } };
  const asked: object[] = [];
  const bridge = { state: async () => state, onState() {}, step: async (s: object) => (asked.push(s), { ok: how }) };
  (globalThis as { window?: unknown }).window = { coasysHost: bridge };
  const host = (await Host.find())!;
  const deed = host.things().find((t) => t.name === 'Identity')!.all![0].deeds.find((d) => d.name === 'add-hosted-device')!;
  return { deed, asked };
}

test('Add a hosted device takes the invite link, and the window shows the rest', async () => {
  const { deed, asked } = await holder();
  assert.equal(deed.label, 'Add a hosted device');
  assert.deepEqual(deed.params?.map((p) => [p.name, p.label, p.secret]), [['link', 'Invite link or address', true]]);
  assert.equal(await deed.run({ link: inviteLink('https://host.example', 's1') }), undefined);
  assert.deepEqual(asked, [{ kind: 'add-hosted-device', host: { kind: 'address', url: 'https://host.example' }, invite: 's1' }]);
  await assert.rejects(deed.run({ link: 'https://coasys.id/invite#secret=s1' }), /isn't complete/);
  assert.equal(asked.length, 1, 'a link that is not complete opens no window');
  await assert.rejects(deed.run({ link: 'coasys.id/invite#host=https%3A%2F%2Fh.example&secret=s1' }), /isn't complete/);
  assert.equal(asked.length, 1, 'nor does one without its scheme: its secret is not sent to the window as an address');
  assert.doesNotMatch(JSON.stringify(asked), /secret=/);
  assert.match(String(await (await holder('cancelled')).deed.run({ link: 'host.example' })), /nothing was changed/);
  await assert.rejects((await holder('failed')).deed.run({ link: 'host.example' }), /The window said why/);
});

test('without the master key there is no hosted device to add', async () => {
  const state = { phase: 'running', words: '', facts: {}, person: { did: 'did:key:z6Mk', holdsMaster: null, blocked: null, pending: null, masterWaiting: false, unsent: false, encMismatch: false, anotherCopy: false, devices: [], requests: [] } };
  (globalThis as { window?: unknown }).window = { coasysHost: { state: async () => state, onState() {} } };
  const host = (await Host.find())!;
  const names = host.things().find((t) => t.name === 'Identity')!.all![0].deeds.map((d) => d.name);
  assert.equal(names.includes('add-hosted-device'), false, names.join());
});

test('what a deed of this machine throws is said as it is, with no kind before it', async () => {
  await holder();
  const host = (await Host.find())!;
  const source = new MachineSource(undefined, () => {}, () => host.things());
  const address = `Identity/${host.things().find((t) => t.name === 'Identity')!.all![0].id}`;
  const link = 'https://coasys.id/invite#secret=s1';
  source.act(n('EMIT', null, n('OP', 'act', n('ARG', address), n('ARG', 'add-hosted-device'), n('ARG', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'link'), n('VALUE', link)))))));
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(went(source.open(address)!), { label: 'Add a hosted device', state: 'refused', text: "That invite link isn't complete. Ask the host for a new one." });
});
