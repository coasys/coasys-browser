import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shut } from '../src/node/passes';

test('a node that listens on its own computer alone passes no call on for a page elsewhere', () => {
  assert.equal(shut({ bindAddress: '127.0.0.1:40000' }, 'https://node.example.org'), true);
  assert.equal(shut({ bindAddress: '[::1]:40000' }, 'https://node.example.org'), true);
  assert.equal(shut({ bindAddress: '127.0.0.1:40000' }, 'http://127.0.0.1:12000'), false, 'the page is at the same computer');
  assert.equal(shut({ bindAddress: '127.0.0.1:40000' }, 'http://localhost:12000'), false);
  assert.equal(shut({ bindAddress: '192.168.1.5:40000' }, 'https://node.example.org'), false, 'it may be the same house: the call finds out');
  assert.equal(shut({ bindAddress: '127.0.0.1:40000', advertisedAddress: '198.51.100.7:40000' }, 'https://node.example.org'), false);
  assert.equal(shut(undefined, 'https://node.example.org'), false);
});
