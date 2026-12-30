import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installDom } from '../../scripts/mini-dom.mjs';
import { Due, quietly, showQuiet, type Quiet } from '../src/ad4m/quiet';

installDom();

const soon = (renew: () => Promise<void>) => ({ expiresAt: Date.now() / 1000 + 60, renew });
const notice = () => /end soon|will end|Stay connected/.test(document.body.textContent ?? '');

const paint = async (session: { expiresAt: number; renew: () => Promise<void> }, go = () => {}): Promise<Quiet & { box: HTMLElement; went: number }> => {
  const box = document.createElement('div');
  document.body.append(box);
  let went = 0;
  const result = await quietly(session);
  showQuiet(box, result, () => { went++; go(); });
  return { ...result, box, get went() { return went; } };
};

test('a session near its end is renewed without any notice shown', async () => {
  let n = 0;
  const shown = await paint(soon(async () => { n++; }));
  assert.equal(n, 1);
  assert.equal(shown.sentence, null);
  assert.equal(shown.action, null);
  assert.equal(shown.box.hasAttribute('hidden'), true);
  assert.equal(shown.box.textContent, '');
  assert.equal(notice(), false);
  shown.box.remove();
});

test('a refused renewal shows exactly the one sentence with the Continue with Coasys ID action', async () => {
  const shown = await paint(soon(async () => { throw new Error('not-approved'); }));
  const said = shown.box.querySelector('.said')?.textContent ?? '';
  assert.equal(said, 'The renewal was refused.');
  assert.equal((said.match(/[.!?]/g) ?? []).length, 1);
  assert.equal(shown.box.querySelectorAll('.said').length, 1);
  assert.equal(shown.box.querySelectorAll('button').length, 1);
  assert.equal(shown.box.querySelector('button')?.textContent, 'Continue with Coasys ID');
  assert.equal(shown.action, 'Continue with Coasys ID');
  assert.equal(shown.box.hasAttribute('hidden'), false);
  assert.equal(/end soon|will end|Stay connected/.test(shown.box.textContent ?? ''), false);
  shown.box.querySelector('button')?.click();
  assert.equal(shown.went, 1);
  shown.box.remove();
});

test('a window that did not open is not a notice', async () => {
  const blocked = new Error('The browser blocked the Connect window');
  blocked.name = 'PopupBlocked';
  let n = 0;
  const shown = await paint(soon(async () => { n++; throw blocked; }));
  assert.equal(n, 1);
  assert.equal(shown.sentence, null);
  assert.equal(shown.box.hasAttribute('hidden'), true);
  assert.equal(shown.box.textContent, '');
  assert.equal(notice(), false);
  shown.box.remove();
});

test('after a refusal a window that is found blocked again does not make the next press try', () => {
  const due = new Due();
  const [mine, next] = [{}, {}];
  due.blocked(mine);
  assert.equal(due.take(mine), true);
  assert.equal(due.take(mine), false, 'one press');
  due.refused(mine);
  due.blocked(mine);
  assert.equal(due.take(mine), false);
  due.blocked(next);
  assert.equal(due.take(next), true, 'another session is tried');
  due.forget();
  due.blocked(mine);
  assert.equal(due.take(mine), true);
});
