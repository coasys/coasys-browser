/** A machine for the checks: nothing is started and nothing is stopped. */
import type { Machine, Param, Thing } from './index';

export function fakeMachine(): Machine {
  const look = new Set<() => void>();
  const say = () => look.forEach((f) => f());
  const lines = ['12:00:01 INFO  node: started', '12:00:02 INFO  spaces: 3 opened'];
  let running = true;
  const soon = (on: boolean, line: string) => new Promise<void>((done) => setTimeout(() => ((running = on), lines.push(line), say(), done()), 60));
  const secret: Param = { name: 'password', label: 'Password for this copy', type: 'string', secret: true, whatFor: 'At least 12 characters. Without it nobody can open the copy, and nobody can tell you what it was' };
  const things = (): Thing[] => [
    {
      name: 'Identity', label: 'Your ID', oneLabel: 'ID', section: 'You', one: true, whatFor: 'Who you are on all your devices. Its recovery phrase and keys are shown and typed in a window of its own, and never on this page',
      fields: [{ name: 'state', label: 'state' }, { name: 'did', label: 'address' }, { name: 'master', label: 'master key' }],
      all: [{ id: '-', title: 'Your ID', values: { state: 'made', did: 'did:fake:me', master: 'kept here, sealed with your passphrase' }, deeds: [
        { name: 'rotate-master', label: 'Replace master key', run: async () => 'The ID window answered' },
        { name: 'restore', label: 'Restore your ID', whatFor: 'With the recovery phrase you wrote down', run: async () => 'Restored' },
      ] }],
    },
    {
      name: 'Person', label: 'You', oneLabel: 'person', section: 'You', one: true, whatFor: 'Who you are here',
      fields: [{ name: 'did', label: 'address' }, { name: 'holdsMaster', label: 'master key' }],
      all: [{ id: '-', title: 'You', values: { did: 'did:fake:me', holdsMaster: 'yes' }, deeds: [
        { name: 'leave', label: 'Remove this computer from your ID', kind: 'delete', confirm: 'Remove this computer from your ID? It can’t write in your name any more. What you wrote stays yours.', run: async () => 'This computer left your ID' },
      ] }],
    },
    {
      name: 'Copy', label: 'Copies', oneLabel: 'copy', one: true, whatFor: 'A copy of everything of this app: your agent with its keys, your spaces, your settings. Without the models, which can be downloaded again',
      fields: [{ name: 'about', label: 'what it is' }],
      all: [{ id: '-', title: 'Copies', values: { about: 'One file, sealed with a password. It is the only way to have this agent on another computer, or again after the disk broke' }, deeds: [
        { name: 'save', label: 'Save a copy of everything', params: [{ name: 'file', label: 'Where', type: 'file', file: 'coasys-browser.copy' }, secret], confirm: 'Seal a copy of everything — your agent with its keys, your spaces and settings — into {file}?', run: async (v) => `Saved: ${String(v.file)}` },
        { name: 'bring', label: 'Restore a copy', params: [{ name: 'file', label: 'Which file', type: 'file', file: 'open' }, { ...secret, whatFor: 'The one it was saved with' }], confirm: 'Put this copy in the place of what is here now, sealed with {password}?', run: async () => 'Restored' },
        { name: 'logs', label: 'Save the logs', params: [{ name: 'file', label: 'Where', type: 'file', file: 'coasys-browser-logs.tar.gz' }], run: async (v) => `Saved: ${String(v.file)}` },
      ] }],
    },
  ];
  return {
    state: () => ({ running, version: '0.0.0-fake', folder: '/nowhere/ad4m' }),
    start: () => soon(true, '12:01:00 INFO  node: started'),
    stop: () => soon(false, '12:00:30 INFO  node: stopped'),
    lines: (many) => lines.slice(-many),
    things,
    changed: (f) => void look.add(f),
  };
}
