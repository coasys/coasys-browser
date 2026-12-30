import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Description, Field } from '../src/kinds/describe';
import { setOf, whoOf } from '../src/dna/dna-map';
import { takerOf, whoField, writtenFor } from '../src/kinds/takes';
import { tree } from './text';

const people = [{ did: 'did:key:a', name: 'Ines Moor', hue: 1 }, { did: 'did:key:b', name: 'Ines Vale', hue: 2 }, { did: 'did:key:c', name: 'Bruno Ash', hue: 3 }, { did: 'did:key:d', name: '', hue: 4 }];
const hue = () => 9;

test('what a field holds is that person: by DID, by name, or by a first name one alone has', () => {
  assert.equal(takerOf('did:key:d', people, hue)?.did, 'did:key:d');
  assert.equal(takerOf('ines vale', people, hue)?.did, 'did:key:b');
  assert.equal(takerOf('Bruno', people, hue)?.did, 'did:key:c');
  assert.deepEqual(takerOf('Ines', people, hue), { name: 'Ines', hue: 9 }, 'two are called so: nobody is guessed');
  assert.deepEqual(takerOf('James', people, hue), { name: 'James', hue: 9 });
  assert.equal(takerOf('  ', people, hue), undefined);
});

test('a name is written where it is one person’s, else the DID, which says who it is', () => {
  assert.equal(writtenFor(people[2]!, people, false), 'Bruno Ash');
  assert.equal(writtenFor(people[2]!, people, true), 'did:key:c');
  assert.equal(writtenFor(people[3]!, people, false), 'did:key:d');
  assert.equal(writtenFor(people[0]!, [...people, { did: 'did:key:e', name: 'Ines Moor', hue: 5 }], false), 'did:key:a');
});

test('the field that says who takes it: one that leads to a person, else the one a set says, else none', () => {
  const f = (name: string, more: Partial<Field> = {}): Field => ({ name, label: name, type: 'string', whatFor: '', of: '', required: false, many: false, secret: false, restart: false, fixed: false, section: '', options: [], ...more });
  const kind = (fields: Field[], cls = 'x://Job'): Description => ({ cls, fields } as unknown as Description);
  const person = (of: string) => of === 'person';
  const said = new Map([['x://Job', 'who']]);
  assert.equal(whoField(kind([f('who'), f('owner', { type: 'ref', of: 'person' })]), person, said)?.name, 'owner');
  assert.equal(whoField(kind([f('who')]), person, said)?.name, 'who');
  assert.equal(whoField(kind([f('who')], 'x://Other'), person, said), undefined);
  assert.equal(whoField(kind([f('who', { many: true })]), person, said), undefined);
});

test('the sets say it in their trees', () => {
  const sets = ['affairs', 'tasks', 'notes'].map((n) => setOf(tree(readFileSync(`${process.cwd()}/trees/bundles/${n}.tree`, 'utf8'))));
  assert.deepEqual([...whoOf(sets)], [['we://bundle/project-management/StateOfAffair', 'assignee'], ['coasys://dna/tasks/Task', 'who']]);
});
