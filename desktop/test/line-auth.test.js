import assert from 'node:assert/strict';
import test from 'node:test';
import { line } from '../electron/line.js';

const TOKEN = 'a+b&=secret';

class Line {
  static all = [];
  constructor(url, protocols) {
    this.url = url;
    this.protocols = protocols;
    this.sent = [];
    this.readyState = 0;
    Line.all.push(this);
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
    }, 0);
  }
  send(data) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

const wait = () => new Promise((r) => setTimeout(r, 30));

test('the line in use puts the token in the address', async () => {
  const was = globalThis.WebSocket;
  Line.all = [];
  globalThis.WebSocket = Line;
  try {
    const open = line({ url: 'http://127.0.0.1:9', token: TOKEN });
    await wait();
    const l = await open;
    l.close();
    assert.equal(Line.all.length, 1);
    assert.match(Line.all[0].url, /\?token=/);
    assert.ok(Line.all[0].url.includes(encodeURIComponent(TOKEN)));
    assert.equal(Line.all[0].protocols, undefined);
    assert.deepEqual(Line.all[0].sent, []);
  } finally {
    globalThis.WebSocket = was;
  }
});

test('once the host takes the first message, no address has the token and that message is first', async () => {
  const was = globalThis.WebSocket;
  Line.all = [];
  globalThis.WebSocket = Line;
  try {
    const open = line({ url: 'http://127.0.0.1:9', token: TOKEN, auth: 'first' });
    await wait();
    const l = await open;
    const { id, answer } = l.ask('agent.status', {});
    await wait();
    l.close();
    await answer.catch(() => {});
    assert.ok(id);
    assert.ok(
      Line.all.every((s) => !s.url.includes('token=') && !s.url.includes(TOKEN)),
      Line.all.map((s) => s.url).join(' '),
    );
    assert.deepEqual(Line.all[0].protocols, ['ad4m.auth']);
    const frames = Line.all[0].sent.map((s) => JSON.parse(s));
    assert.equal(frames[0]?.type, 'auth');
    assert.equal(frames[0]?.token, TOKEN);
    assert.equal(frames[1]?.type, 'agent.status');
  } finally {
    globalThis.WebSocket = was;
  }
});
