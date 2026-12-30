import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { builtInOf } from '../src/dna/builtin-models';
import { setOf } from '../src/dna/dna-map';
import { tree } from './text';

const talk = () => setOf(tree(readFileSync(`${process.cwd()}/trees/bundles/talk.tree`, 'utf8')));
const names = ['Call', 'Chat message', 'Person'];

test('the built-in section is closed at first, names Call, Chat message and Person, and nothing in it can be changed', () => {
  const section = builtInOf([talk()]);
  assert.equal(section.closed, true);
  assert.equal(section.may, false);
  assert.deepEqual(section.models.map((m) => m.label), names);
  assert.ok(section.models.every((m) => m.may === false));
});

test('Call and a chat message are the shapes the talk set brings, and a person has no shape', () => {
  const [call, message, person] = builtInOf([talk()]).models;
  assert.equal(call!.shaped, true);
  assert.deepEqual(call!.fields.map((f) => [f.name, f.type, f.many, f.needed]), [['started', 'time', false, false], ['ended', 'time', false, false], ['present', 'ref', true, false], ['place', 'ref', false, false]]);
  assert.equal(call!.flows.length, 0);
  assert.equal(message!.shaped, true);
  assert.deepEqual(message!.fields.map((f) => [f.name, f.type, f.needed]), [['text', 'string', true], ['on', 'ref', false]]);
  assert.equal(person!.shaped, false);
  assert.deepEqual(person!.fields.map((f) => f.name), ['name', 'about', 'DID']);
  assert.match(person!.missing ?? '', /no shape/);
});

test('a flow that takes a call is read with that call, and the input is the call', () => {
  const bundle = setOf(tree(`BUNDLE x
  NAME "X"
  SHAPE
    NAME Call
    LABEL "call"
    IS "https://coasys.org/sdna/talk#CallShape"
    PROPERTY ( NAME started, TYPE time )
  FLOW
    NAME Held
    FOR Call
    WHAT_FOR "While people are in it"
    STATE ( NAME on )
`));
  const call = builtInOf([bundle]).models[0]!;
  assert.deepEqual(call.flows, [{ name: 'Held', input: 'Call', whatFor: 'While people are in it' }]);
});

test('with no talk set the three names stay, and Call and Chat message say they have no shape', () => {
  const section = builtInOf([]);
  assert.deepEqual(section.models.map((m) => m.label), names);
  assert.deepEqual(section.models.slice(0, 2).map((m) => m.shaped), [false, false]);
  assert.equal(section.models[2]!.shaped, false);
  assert.ok(section.models[2]!.fields.length > 0);
});
