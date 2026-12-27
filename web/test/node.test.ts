import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UNKNOWN, unknown } from '../src/node/caller';
import { NOUNS } from '../src/node/description';
import { NodeSource } from '../src/node/source';
import { part, textOf, type Tree } from '../src/tree';
import { Executor, has, settle } from './executor';

/** The executor's side of the line: what this session holds at the moment, or nothing said about it. */
const node = { holds: '"READ"' as string | undefined, deaf: false, forbid: '' };
class Line {
  static readonly OPEN = 1;
  static all: Line[] = [];
  readyState = 0;
  onopen?: () => void; onclose?: () => void; onerror?: () => void; onmessage?: (m: { data: string }) => void;
  constructor(readonly url: string) {
    Line.all.push(this);
    setTimeout(() => ((this.readyState = 1), this.onopen?.()));
  }
  send(data: string): void {
    const { id, type } = JSON.parse(data) as { id: string; type: string };
    const answer = (more: object) => setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: JSON.stringify({ id, ...more }) }));
    if (node.deaf) return this.close();
    if (type === NOUNS.Session.read) return void answer({ result: { role: 'app', did: 'did:me', operatorSource: null } });
    if (type === node.forbid || !/^perspective\./.test(type)) return void answer({ error: { code: 403, message: node.holds === undefined ? 'forbidden' : `you have capabilities: [Capability { with: Resource { domain: "perspective", pointers: ["*"] }, can: [${node.holds}] }], expected: x` } });
    answer({ result: [] });
  }
  close(): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    setTimeout(() => this.onclose?.());
  }
}

test('what a session may do is asked again when it is renewed and when the line is back', async () => {
  const was = globalThis.WebSocket;
  globalThis.WebSocket = Line as never;
  let told = 0;
  const source = await NodeSource.open('http://127.0.0.1:1', 'a', () => {}, { all: false, closed: false });
  source.onRights = () => told++;
  try {
    const may = () => { const v = source.records.may('u'); return v.open || v.kind; };
    assert.equal(may(), 'not-allowed');
    node.holds = '"READ", "CREATE", "UPDATE", "DELETE"';
    source.renew('b');
    await settle();
    assert.deepEqual([may(), told], [true, 1]);
    source.renew('c');
    await settle();
    assert.equal(told, 1, 'the same as before is nothing to tell');
    node.holds = '"READ"';
    source.rpc.cut();
    await settle(700);
    assert.match(Line.all.at(-1)!.url, /token=c$/);
    assert.deepEqual([may(), told], ['not-allowed', 2]);
    // A line that breaks while it is asked says nothing about rights.
    node.deaf = true;
    source.renew('d');
    await settle();
    assert.equal(may(), 'not-allowed');
    node.deaf = false;
    // The text is another one day.
    node.holds = undefined;
    node.forbid = NOUNS.Perspective.read;
    await settle(700);
    assert.deepEqual([unknown(source.caller), may()], [true, 'not-known']);
    source.open('Perspective');
    await settle();
    const no = part(source.open('Perspective')!, 'REFUSAL')!;
    assert.deepEqual([textOf(no, 'KIND'), textOf(no, 'WHAT')?.includes('could not be found out')], ['not-known', true]);
  } finally {
    source.close();
    globalThis.WebSocket = was;
  }
});

test('a space whose reads are refused while the rights are not known says that, and not that it is out of reach', async () => {
  const refusalOf = async (how: 'not-known' | 'not-allowed') => {
    const x = new Executor({ blind: how });
    x.silent = { code: 403, message: 'forbidden' };
    x.space.open('');
    await settle();
    x.space.open('Topic');
    await settle();
    const t = x.space.open('Topic') as Tree;
    x.space.dispose();
    assert.ok(has(t, 'REFUSAL'));
    return textOf(part(t, 'REFUSAL')!, 'KIND');
  };
  assert.deepEqual([await refusalOf('not-known'), await refusalOf('not-allowed')], ['not-known', 'not-allowed']);
  assert.ok(UNKNOWN);
});
