import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { after, type Going, together, wayWords } from '../src/calls/ways';

const at = (how: Going['how'], turn = 0): Going => ({ how, turn });
test('without a choice one who goes directly takes all along', () => {
  assert.deepEqual(together(at('relay'), [at('relay')], true), at('relay'));
  assert.deepEqual(together(at('relay'), [at('relay'), at('mesh')], true), at('mesh'));
});
test('the last choice counts, for who is in it and who comes later', () => {
  const off = after('mesh', at('relay'), [at('relay')]);
  assert.deepEqual(off, at('mesh', 1));
  assert.deepEqual(together(at('relay'), [off], true), off);
  const on = after('relay', off, [off]);
  assert.deepEqual(together(off, [on], true), on);
  assert.deepEqual(together(at('relay'), [on, on], true), on, 'who joins has made no choice');
});
test('two press at once: the same is the same, and otherwise it is direct for both', () => {
  const [a, b] = [after('mesh', at('relay'), [at('relay')]), after('mesh', at('relay'), [at('relay')])];
  assert.deepEqual(together(a, [b], true), together(b, [a], true));
  const [on, off] = [at('relay', 3), at('mesh', 3)];
  assert.deepEqual(together(on, [off], true), off);
  assert.deepEqual(together(off, [on], true), off);
});
test('who can not go through the node takes the choice and stays, and then all do', () => {
  const on = at('relay', 4);
  const stays = together(at('mesh', 3), [on], false);
  assert.deepEqual(stays, at('mesh', 4));
  assert.deepEqual(together(on, [stays], true), stays);
});
test('the words at the switch', () => {
  const on = wayWords('relay', ['signals', 'relay'], false);
  assert.equal(on.via, true);
  assert.equal(on.viaFixed, false);
  assert.equal(on.viaSays, 'Through the host.');
  assert.equal(on.viaNo, '');
  const grey = wayWords('mesh', ['signals'], false);
  assert.equal(grey.viaFixed, true);
  assert.match(grey.viaSays, /Only when everybody in the call is at the same host/);
  assert.equal(wayWords('mesh', ['signals', 'shut'], false).viaFixed, false);
  assert.match(wayWords('mesh', ['signals', 'shut'], false, 'mine').viaNo, /stays direct/);
  assert.equal(wayWords('relay', ['relay'], false).viaFixed, true);
  assert.match(wayWords('relay', ['relay'], false).viaSays, /no signals/);
});
test('the call bar says through the host, and why that line is grey', () => {
  const here = new URL('.', import.meta.url);
  let text = '';
  for (const rel of ['../../../trees/callbar.tree', '../../../../trees/callbar.tree', '../../trees/callbar.tree']) {
    const p = new URL(rel, here);
    if (existsSync(p)) { text = readFileSync(p, 'utf8'); break; }
  }
  assert.ok(text, 'callbar.tree was not found from the unit');
  assert.equal(text.includes('Through the host'), true);
  assert.equal(text.includes('Only when everybody in the call is at the same host'), true);
  assert.equal(text.includes('Turn on relay'), false);
});
test('one from another host takes everybody to the direct way, and it stays so when they have left', () => {
  const on = at('relay', 0);
  // My node says that it does not serve all who are in the call now: I can not go through it.
  const direct = together(on, [], false);
  assert.deepEqual(direct, at('mesh', 0));
  // They have gone, my node serves all again: nothing leads back by itself.
  assert.deepEqual(together(direct, [direct], true), direct);
  // Also from a choice of the node's way.
  assert.deepEqual(together(at('relay', 2), [at('mesh', 0)], false), at('mesh', 2));
});
test('the switch is grey as long as the node does not serve everybody in the call', () => {
  const grey = wayWords('mesh', ['signals', 'relay'], false, undefined, false);
  assert.equal(grey.viaFixed, true);
  assert.equal(grey.viaGrey, 'Only when everybody in the call is at the same host');
  assert.equal(wayWords('mesh', ['signals', 'relay'], false, undefined, true).viaFixed, false);
});
