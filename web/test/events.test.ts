import assert from 'node:assert/strict';
import { test } from 'node:test';
import { solidEvent } from '../src/engine/solidEvent';

test('a tree event reaches Solid under the name Solid listens for', () => {
  assert.equal(solidEvent('click'), 'onClick');
  assert.equal(solidEvent('input'), 'onInput');
  assert.equal(solidEvent('mouseenter'), 'onMouseEnter');
  assert.equal(solidEvent('mouseleave'), 'onMouseLeave');
  assert.equal(solidEvent('MouseEnter'), 'onMouseEnter');
  assert.equal(solidEvent('keydown'), 'onKeyDown');
  assert.equal(solidEvent('pointerdown'), 'onPointerDown');
});
