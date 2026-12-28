import assert from 'node:assert/strict';
import { test } from 'node:test';
import { after, type Going, together, wayWords } from '../src/ways';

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
  assert.deepEqual(wayWords('relay', ['signals', 'relay'], false), { via: true, viaFixed: false, viaSays: 'Through the node.', viaNo: '' });
  assert.match(wayWords('mesh', ['signals'], false).viaSays, /Not everybody/);
  assert.equal(wayWords('mesh', ['signals'], false).viaFixed, true);
  assert.equal(wayWords('mesh', ['signals', 'shut'], false).viaFixed, false);
  assert.match(wayWords('mesh', ['signals', 'shut'], false, 'mine').viaNo, /stays direct/);
  assert.equal(wayWords('relay', ['relay'], false).viaFixed, true);
});
