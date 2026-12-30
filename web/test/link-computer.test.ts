import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Host } from '../src/machine/host';

/** The words of "Link this computer": an ID whose master key is on a phone is linked by the phone's Coasys ID, in its terms. */
test('Link this computer sends the person to the phone, not to a workaround', async () => {
  const state = { phase: 'running', words: '', facts: {}, person: { did: null, holdsMaster: null, blocked: null, pending: null, masterWaiting: false, unsent: false, encMismatch: false, anotherCopy: false, devices: [], requests: [] } };
  const bridge = { state: async () => state, onState() {} };
  (globalThis as { window?: unknown }).window = { coasysHost: bridge };
  const host = (await Host.find())!;
  const identity = host.things().find((t) => t.name === 'Identity')!;
  const deeds = identity.all![0].deeds;
  const link = deeds.find((d) => d.name === 'show-code')!;
  assert.equal(link.label, 'Link this computer');
  assert.doesNotMatch(link.whatFor ?? '', /does not work yet/);
  assert.match(link.whatFor ?? '', /phone/);
  assert.match(link.whatFor ?? '', /Add a device/);
  assert.match(link.whatFor ?? '', /scan/i);
});
