import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installDom } from '../../scripts/mini-dom.mjs';
import { readMe } from '../src/node/meRead';
import { mePage } from '../src/me/page';
import { KEY_ACTS, KEYS } from '../src/me/id';
import { deviceLines, inFours, linesOf, scidOf } from '../src/me/words';

const SECRET = {
  master: 'z6MkMasterSecretKeyMaterialShouldNeverShow',
  sign: 'z6MkDeviceSignKeyMaterialShouldNeverShow',
  enc: 'z6LSEncKeyMaterialShouldNeverShow',
  salt: 'salty-recovery-material-not-a-phrase',
  proof: 'signature-bytes-not-for-the-page',
  coSig: 'cosig-bytes-not-for-the-page',
  offer: 'offer-token-not-for-the-page',
};

const buried = (value: unknown): void => {
  const blob = JSON.stringify(value);
  for (const secret of Object.values(SECRET)) assert.equal(blob.includes(secret), false, secret);
  assert.doesNotMatch(blob, /\b(node|executor)\b/i);
};

test('the key log uses the known sentences, and a missing name is a device or a sign-in', () => {
  const lines = linesOf([
    { op: 'incept', format: '1', scid: 'did:scid:coasys:1:abc', seq: 0, master: SECRET.master, kind: 'human', add: [{ id: 'd1', sign: SECRET.sign, enc: SECRET.enc }] },
    { op: 'add', add: [{ id: 'd2', sign: SECRET.sign, enc: SECRET.enc }], offer: SECRET.offer, coSig: SECRET.coSig, proof: [{ signature: SECRET.proof }] },
    { op: 'add', add: [{ id: 'b1', kind: 'sign-in', sign: SECRET.sign }] },
    { op: 'add', add: [{ id: 'd4', sign: SECRET.sign }, { id: 'b2', kind: 'sign-in', sign: SECRET.sign }] },
    { op: 'revoke', revoke: ['d2'], proof: [{ signature: SECRET.proof }] },
    { op: 'unlink', unlink: 'b1' },
    { op: 'rotate', master: SECRET.master, salt: SECRET.salt, unlink: ['d9'] },
  ]);
  assert.deepEqual(lines.map((line) => line.title), [
    'You created your ID',
    'You added a device',
    'You added a sign-in',
    'You added 2 devices',
    'You removed a device',
    'You removed a sign-in',
    'You replaced your master key',
  ]);
  assert.deepEqual(lines.map((l) => [l.kind, Boolean(l.ended)]), [['start', false], ['add', true], ['add', true], ['add', false], ['remove', false], ['remove', false], ['words', false]]);
  assert.equal(inFours('did:scid:coasys:1:QmbRug3RXV'), 'QmbR ug3R XV');
  assert.equal(lines[0].detail, undefined);
  assert.equal(lines[6].detail, 'with your recovery phrase');
  buried(lines);
});

test('a line with no id, and an event that is not one of the five, is not shown', () => {
  const lines = linesOf([null, 1, 'x', { op: 'nope', master: SECRET.master }, { op: 'add', add: [{ sign: SECRET.sign }] }, { op: 'revoke', revoke: [] }, { op: 'unlink' }]);
  assert.deepEqual(lines, []);
  buried(lines);
});

test('a device of this host is named, a dead key is left out, and every other name is a device', () => {
  const rows = deviceLines([
    { keyId: 'd1', sign: SECRET.sign, bot: false, addedSeq: 0, revokedSeq: null, unlinkedSeq: null, thisDevice: true },
    { keyId: 'd2', sign: SECRET.sign, bot: false, addedSeq: 1, revokedSeq: null, unlinkedSeq: null, thisDevice: false },
    { keyId: 'd3', sign: SECRET.sign, bot: true, addedSeq: 2, revokedSeq: 4, unlinkedSeq: null, thisDevice: false },
    { keyId: 'b1', sign: SECRET.sign, bot: false, addedSeq: 3, revokedSeq: null, unlinkedSeq: null, thisDevice: false },
    { keyId: 'd5', sign: SECRET.sign, bot: true, addedSeq: 5, revokedSeq: null, unlinkedSeq: null, thisDevice: false },
  ] as never, 'b1');
  assert.deepEqual(rows, [
    { name: 'This host', kind: 'host' },
    { name: 'A device', kind: 'device' },
    { name: 'A device', kind: 'device', detail: 'Signed this session in' },
    { name: 'Your bot', kind: 'bot' },
  ]);
  buried(rows);
});

test('the host key that signed this session keeps both facts', () => {
  assert.deepEqual(deviceLines([{ keyId: 'd1', bot: false, addedSeq: 0, revokedSeq: null, unlinkedSeq: null, thisDevice: true }], 'd1'), [
    { name: 'This host', kind: 'host', detail: 'Signed this session in' },
  ]);
});

test('the Coasys ID is a did:scid, and a did:key is not shown as one', () => {
  assert.equal(scidOf('did:scid:coasys:1:abc', null), 'did:scid:coasys:1:abc');
  assert.equal(scidOf(null, 'did:scid:coasys:1:from-session'), 'did:scid:coasys:1:from-session');
  assert.equal(scidOf('did:key:z6Mkabc', 'did:key:z6Mkabc'), undefined);
  assert.equal(scidOf('did:scid:coasys:1:status', 'did:scid:coasys:1:session'), 'did:scid:coasys:1:status');
  assert.equal(scidOf('did:scid:coasys:1:has a space', null), undefined);
  assert.equal(scidOf(undefined, undefined), undefined);
});

test('what needs the master key is a sentence for the phone, and the phrase itself is not', () => {
  assert.equal(KEY_ACTS.length, 5);
  const blob = KEY_ACTS.map((act) => `${KEYS[act].label}\n${KEYS[act].sentence}`).join('\n');
  assert.match(blob, /phone/);
  assert.match(blob, /recovery phrase/);
  assert.doesNotMatch(blob, /\b(node|executor)\b/i);
  assert.doesNotMatch(blob, /\b(abandon|zoo|legal|wine)\b/);
});

const rpc = (answers: Record<string, unknown>) => ({
  async call(type: string, params: Record<string, unknown> = {}) {
    const found = answers[type];
    if (typeof found === 'function') return found(params);
    if (found instanceof Error) throw found;
    return found;
  },
});

test('a read keeps the name, the picture and the log, and drops every key', async () => {
  const known = await readMe(rpc({
    'identity.status': { did: 'did:scid:coasys:1:abc', keyId: 'd1', deviceKey: SECRET.sign, deviceEnc: SECRET.enc, store: { url: 'https://store.example/secret' } },
    'user.currentSession': { role: 'user', did: 'did:key:z6MkAgentSecret', scid: 'did:scid:coasys:1:abc', keyId: 'b1', grantId: 'grant-secret' },
    'identity.devices': [
      { keyId: 'd1', sign: SECRET.sign, bot: false, addedSeq: 0, revokedSeq: null, unlinkedSeq: null, thisDevice: true },
      { keyId: 'b1', sign: SECRET.sign, bot: false, addedSeq: 2, revokedSeq: null, unlinkedSeq: null, thisDevice: false },
    ],
    'identity.log': () => ({ did: 'did:scid:coasys:1:abc', events: [{ op: 'incept', master: SECRET.master, salt: SECRET.salt, add: [{ id: 'd1', sign: SECRET.sign }] }], head: { signature: SECRET.proof }, fork: { at: SECRET.offer } }),
    'agent.get': { did: 'did:key:z6MkAgentSecret', perspective: { links: [
      { data: { source: 'we://profile', predicate: 'we://first_name', target: 'literal:string:Ada' } },
      { data: { source: 'we://profile', predicate: 'we://bio', target: 'literal:string:Gardens' } },
      { data: { source: 'we://profile', predicate: 'we://profile_image', target: 'data:image/png;base64,AAAA' } },
    ] } },
  }));
  assert.equal(known.name, 'Ada');
  assert.equal(known.about, 'Gardens');
  assert.equal(known.picture, 'data:image/png;base64,AAAA');
  assert.equal(known.id, 'did:scid:coasys:1:abc');
  assert.equal(known.noId, undefined);
  assert.deepEqual(known.devices, [{ name: 'This host', kind: 'host' }, { name: 'A device', kind: 'device', detail: 'Signed this session in' }]);
  assert.deepEqual(known.log, [{ title: 'You created your ID', kind: 'start' }]);
  buried(known);
  assert.equal(JSON.stringify(known).includes('store.example'), false);
  assert.equal(JSON.stringify(known).includes('z6MkAgentSecret'), false);
  assert.equal(JSON.stringify(known).includes('grant-secret'), false);
});

test('a picture that is only an address is drawn from the file, and the address is not kept', async () => {
  const known = await readMe(rpc({
    'identity.status': { did: null },
    'user.currentSession': { scid: null, keyId: null, did: null },
    'identity.devices': [],
    'agent.get': { did: 'did:key:zAgent', perspective: { links: [
      { data: { source: 'we://profile', predicate: 'we://first_name', target: 'literal:string:Ada' } },
      { data: { source: 'we://profile', predicate: 'we://profile_image', target: 'file-storage://bafyPicture' } },
    ] } },
    'expression.get': { data: { data_base64: 'BBBB', file_type: 'image/png', note: SECRET.sign } },
  }));
  assert.equal(known.picture, 'data:image/png;base64,BBBB');
  assert.equal(JSON.stringify(known).includes('file-storage://bafyPicture'), false);
  buried(known);
});

test('a picture that cannot be drawn is left out, and so is an address on the web', async () => {
  const known = await readMe(rpc({
    'identity.status': { did: 'did:scid:coasys:1:abc' },
    'user.currentSession': { scid: null, keyId: null },
    'identity.devices': [],
    'identity.log': { events: [] },
    'agent.get': { did: 'did:key:zAgent', perspective: { links: [
      { data: { source: 'we://profile', predicate: 'we://profile_image', target: 'https://tracker.example/me.png' } },
      { data: { source: 'we://profile', predicate: 'we://first_name', target: 'literal:string:Ada' } },
    ] } },
  }));
  assert.equal(known.picture, undefined);
  assert.equal(known.name, 'Ada');
  assert.equal(JSON.stringify(known).includes('tracker.example'), false);
  assert.deepEqual(known.log, []);
});

test('a host with no Coasys ID says so, and a refusal is not shown and is not thrown', async () => {
  const none = await readMe(rpc({
    'identity.status': { did: null, deviceKey: SECRET.sign },
    'user.currentSession': { scid: null, did: 'did:key:z6MkAgentSecret', keyId: null },
    'identity.devices': [],
    'agent.get': { did: 'did:key:z6MkAgentSecret', perspective: { links: [] } },
  }));
  assert.equal(none.id, undefined);
  assert.equal(none.noId, true);
  assert.deepEqual(none.devices, []);
  buried(none);

  const refused = await readMe(rpc({
    'identity.status': new Error(`no: ${SECRET.master}`),
    'user.currentSession': new Error(`no: ${SECRET.sign}`),
    'identity.devices': new Error(`no: ${SECRET.enc}`),
    'agent.get': new Error(`no: ${SECRET.salt}`),
  }));
  assert.deepEqual(refused, {});
  buried(refused);
});

test('a session id is used when the status does not answer, and the log is still read', async () => {
  const calls: { type: string; params: Record<string, unknown> }[] = [];
  const known = await readMe({
    async call(type: string, params: Record<string, unknown> = {}) {
      calls.push({ type, params });
      if (type === 'identity.status') throw new Error(`no: ${SECRET.master}`);
      if (type === 'user.currentSession') return { scid: 'did:scid:coasys:1:from-session', keyId: null, did: 'did:key:z6MkAgentSecret' };
      if (type === 'identity.devices') return [];
      if (type === 'identity.log') return { events: [{ op: 'incept', master: SECRET.master }] };
      if (type === 'agent.get') return { did: 'did:key:z6MkAgentSecret', perspective: { links: [] } };
      throw new Error(type);
    },
  });
  assert.equal(known.id, 'did:scid:coasys:1:from-session');
  assert.equal(known.noId, undefined);
  assert.deepEqual(known.log, [{ title: 'You created your ID', kind: 'start' }]);
  assert.deepEqual(calls.map((one) => one.type).sort(), ['agent.get', 'identity.devices', 'identity.log', 'identity.status', 'user.currentSession']);
  assert.deepEqual(calls.find((one) => one.type === 'identity.log')?.params, { did: 'did:scid:coasys:1:from-session' });
  buried(known);
});

test('without a Coasys ID the log is not asked for, and nothing is published', async () => {
  const calls: string[] = [];
  const known = await readMe({
    async call(type: string) {
      calls.push(type);
      if (type === 'identity.status') return { did: null, deviceKey: SECRET.sign };
      if (type === 'user.currentSession') return { scid: null, keyId: null };
      if (type === 'identity.devices') return [];
      if (type === 'agent.get') return { did: 'did:key:zAgent', perspective: { links: [] } };
      return { events: [{ op: 'incept', master: SECRET.master }] };
    },
  });
  assert.equal(known.noId, true);
  assert.equal(known.log, undefined);
  assert.deepEqual(calls.sort(), ['agent.get', 'identity.devices', 'identity.status', 'user.currentSession']);
  buried(known);
});

const paint = () => {
  installDom();
  const page = mePage();
  document.body.append(page.el);
  return page;
};

test('the layer opens on its close button, and Escape and the button give the focus back', () => {
  const page = paint();
  const before = document.createElement('button');
  document.body.append(before);
  before.focus();
  assert.equal(page.opened, false);
  page.open();
  const close = [...page.el.querySelectorAll('button')].find((b) => b.textContent === 'Close')!;
  assert.equal(page.opened, true);
  assert.equal(page.el.getAttribute('open'), '');
  assert.equal(page.el.getAttribute('role'), 'dialog');
  assert.equal(page.el.getAttribute('aria-modal'), 'true');
  assert.equal(page.el.getAttribute('aria-labelledby'), 'me-title');
  assert.equal(close?.textContent, 'Close');
  assert.equal(document.activeElement, close);
  page.el.dispatchEvent({ type: 'keydown', key: 'Tab' });
  assert.equal(document.activeElement, close);
  page.el.dispatchEvent({ type: 'keydown', key: 'Escape' });
  assert.equal(page.opened, false);
  assert.equal(page.el.getAttribute('open'), null);
  assert.equal(document.activeElement, before);
  page.open();
  close?.dispatchEvent({ type: 'click' });
  assert.equal(page.opened, false);
  assert.equal(document.activeElement, before);
  page.open();
  page.close();
  page.close();
  assert.equal(page.opened, false);
});

test('Escape is also the dialog cancel, and it does not stay open', () => {
  const page = paint();
  page.open();
  page.el.dispatchEvent({ type: 'cancel' });
  assert.equal(page.opened, false);
  assert.equal(page.el.getAttribute('open'), null);
});

test('what was given is drawn, and what was not is left out', () => {
  const page = paint();
  assert.equal(page.el.querySelector('h1')?.textContent, 'Me');
  assert.match(page.el.textContent ?? '', /Nothing of you is known from this host/);
  assert.equal((page.el.textContent ?? '').includes('on your phone'), false);
  assert.equal(page.el.querySelector('img'), null);

  page.show({
    name: 'Ada',
    about: 'Gardens',
    picture: 'data:image/png;base64,AAAA',
    id: 'did:scid:coasys:1:abc',
    devices: [{ name: 'This host', kind: 'host' }, { name: 'A device', kind: 'device', detail: 'Signed this session in' }],
    log: [{ title: 'You created your ID', kind: 'start' }, { title: 'You replaced your master key', detail: 'with your recovery phrase', kind: 'words' }],
  });
  const text = page.el.textContent ?? '';
  assert.equal(page.el.querySelector('h1')?.textContent, 'Ada');
  assert.equal(page.el.querySelector('h1')?.getAttribute('id'), 'me-title');
  assert.match(text, /Gardens/);
  assert.match(text, /Coasys ID/);
  assert.equal(page.el.querySelector('.did')?.getAttribute('aria-label') ?? 'did:scid:coasys:1:abc', 'did:scid:coasys:1:abc');
  assert.match(text, /This host/);
  assert.match(text, /Signed this session in/);
  assert.match(text, /You created your ID/);
  assert.match(text, /with your recovery phrase/);
  assert.equal(page.el.querySelector('[data-key="add-device"]')?.textContent, 'Add a device');
  assert.equal(page.el.querySelector('[data-key="phrase"]')?.textContent, 'Check the recovery phrase');
  assert.equal(text.includes('Adding a device is on your phone.'), false);
  const img = page.el.querySelector('img');
  assert.equal(img?.getAttribute('src'), 'data:image/png;base64,AAAA');
  assert.equal(img?.getAttribute('alt'), 'Ada');
  assert.doesNotMatch(text, /\b(node|executor)\b/i);
  buried(text);

  page.show({ picture: 'https://tracker.example/me.png', name: 'Ada' });
  assert.equal(page.el.querySelector('img'), null);
  assert.equal((page.el.textContent ?? '').includes('tracker.example'), false);
  assert.equal((page.el.textContent ?? '').includes('on your phone'), false);

  page.show({ noId: true, devices: [], log: [] });
  const none = page.el.textContent ?? '';
  assert.match(none, /This host has no Coasys ID/);
  assert.match(none, /No device is listed/);
  assert.match(none, /The key log has no line/);
  assert.equal(none.includes('on your phone'), false);
  assert.equal(none.includes('Nothing of you is known'), false);

  page.show({ id: 'did:scid:coasys:1:only' });
  assert.match(page.el.textContent ?? '', /Keep it safe/);
  assert.equal(page.el.querySelector('img'), null);
  assert.equal(page.el.querySelector('h1')?.textContent, 'Me');
});
