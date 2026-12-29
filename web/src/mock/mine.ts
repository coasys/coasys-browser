/**
 * What is inside me, inside a device of mine and inside this app, for the second mock-up. Me is what the page of Coasys ID shows
 * (identity-services, `apps/identity-site/src/screens/me.ts`, `keyLog.ts`, `remove.ts`, `restore.ts`), with its words and in its order,
 * and as a browser shows it: it reads all and changes only its own part. What needs the master key goes on on the phone.
 */
import mark from '../mark.svg?raw';
import { icon } from '../icon';
import { el } from '../panel';
import { LOOKS, type Look } from '../theme';
import { ME } from './data';
import { card, orbOf, pill, row, segments, side, tag } from './inside';

export type Opened = '' | 'me' | 'host' | 'laptop' | 'app';
export interface Can { open(o: Opened): void; say(t: string): void; look: Look; again(): void; away: boolean; host: HTMLElement }

const ID = 'did:scid:mira…7f3q';
/** The key log in words, the newest first: as the page of Coasys ID says it. What is gone from the list has no name there any more. */
const LOG: [string, string, string][] = [
  ['hard-drives', 'You added dev.ad4m.dev', '12 Dec 2026'], ['browser', 'You added this browser', '12 Dec 2026'], ['minus', 'You removed a browser', '2 Dec 2026'],
  ['laptop', 'You added Laptop', '3 Nov 2026'], ['minus', 'You removed a device', '1 Nov 2026'], ['key', 'You replaced your master key', 'with your recovery phrase, 1 Nov 2026'],
  ['browser', 'You added a browser', '14 Sep 2026'], ['device-mobile', 'You added a device', '2 Aug 2026'], ['minus', 'You removed a browser', '20 Jul 2026'], ['browser', 'You added a browser', '6 Jul 2026'], ['user', 'You created your ID', '6 Jul 2026'],
];
const FIRST = 5;

/** What goes on on the phone: what one does there, and the screen that is there then. */
interface There { title: string; steps: string[]; screen: { name: string; says: string[]; careful?: string; field?: string; yes: string; bad?: boolean; no: string } }
const remove = (name: string, all: boolean): There => ({ title: `Remove ${name}`, steps: ['Open Coasys ID on your phone.', `Choose “${name}”.`, 'Choose “Remove it”.'], screen: { name, says: [all ? 'Once removed, it can’t do everything in your name. It stops working for you until you add it again.' : 'Once removed, it can’t sign in as you.', 'Apps on it can take several minutes to sign out.'], yes: 'Remove it', bad: true, no: 'Keep it' } });
const THERE: Record<string, There> = {
  add: { title: 'Add a device', steps: ['Open Coasys ID on your phone.', 'Choose “Add a device”.', 'Scan the code the other device shows.'], screen: { name: 'Is the computer in front of you?', says: ['Point the camera at the code on the computer.', 'Your master key stays on this phone.'], yes: 'Scan the code', no: 'Back' } },
  laptop: remove('Laptop', true),
  host: remove('dev.ad4m.dev', true),
  key: { title: 'Replace master key', steps: ['Take your paper with the recovery phrase.', 'Open Coasys ID on your phone.', 'Choose “Recovery phrase”, then “Replace master key”.'], screen: { name: 'Replace your master key', says: ['Enter the 12 words from your paper, in order.'], field: 'Recovery phrase', careful: 'Enter it only on your own phone. We never ask for it in a message.', yes: 'Continue', no: 'Back' } },
  id: { title: 'Remove this ID', steps: ['Open Coasys ID on your phone.', 'Choose “This phone”.', 'Choose “Remove this ID from this phone”.'], screen: { name: 'Remove this ID from this phone?', says: ['This removes your ID from this phone. Your ID itself isn’t deleted.'], careful: 'If no other device has your master key, you need your recovery phrase to restore your ID.', yes: 'Continue', bad: true, no: 'Keep it' } },
};

/** A small window over what is open. */
function over(can: Can, ...kids: (HTMLElement | string)[]): HTMLElement {
  can.host.querySelector('.sh-over')?.remove();
  const back = el('div', 'sh-over');
  const box = el('div', 'sh-box');
  box.setAttribute('role', 'dialog');
  box.append(...kids);
  back.append(box);
  back.onclick = (e) => { if (e.target === back) back.remove(); };
  can.host.append(back);
  box.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  return box;
}
const shut = (can: Can) => (): void => can.host.querySelector('.sh-over')?.remove();
const acts = (...b: HTMLElement[]): HTMLElement => { const r = el('div', 'sh-acts'); r.append(...b); return r; };
const p = (t: string, cls = ''): HTMLElement => el('p', cls, t);

export function onPhone(can: Can, what: string): void {
  const it = THERE[what];
  const words = el('div', 'sh-words');
  const steps = el('ol');
  steps.append(...it.steps.map((s) => el('li', '', s)));
  words.append(el('span', 'me-tag', 'On your phone'), el('h3', '', it.title), steps, p('Only your phone has the master key. This page changes by itself when it’s done.', 'dim'), acts(pill('Close', shut(can))));
  const phone = el('div', 'sh-phone');
  const { screen } = it;
  phone.append(el('i', '', 'Coasys ID'), el('h4', '', screen.name), ...screen.says.map((s) => p(s)), ...(screen.field ? [el('span', 'sh-field', screen.field)] : []), ...(screen.careful ? [p(screen.careful, 'careful')] : []), el('b', screen.bad ? 'bad' : 'yes', screen.yes), el('b', '', screen.no));
  phone.setAttribute('aria-label', `What your phone shows: ${screen.name}`);
  over(can, words, phone).classList.add('two');
}
function save(can: Can): void {
  over(can, el('h3', '', 'Save my key log'), p('It proves your ID’s history up to today. Keep it somewhere safe.'), p('It contains no secrets and can’t restore your ID yet.', 'dim'),
    acts(pill('Save the file', () => check(can, p('Your browser saved the file.', 'dim')), 'fill'), pill('Check a file I saved', () => check(can)), pill('Back', shut(can), 'quiet')));
}
function check(can: Can, result?: HTMLElement): void {
  const good = el('p', 'good');
  good.append(el('b', '', 'This file is good.'), ` It has ${LOG.length} lines and proves your log up to 29 Dec 2026, 09:14.`);
  over(can, el('h3', '', 'Check your file'), p('This page checks every signature. The file stays on this device.'), ...(result ? [result] : []), acts(pill('Your saved file', () => check(can, good), '', 'file')),
    acts(pill('Done', shut(can), 'fill'), pill('Save it again', () => save(can), 'quiet')));
}
function paper(can: Can): void {
  over(can, el('h3', '', 'Your recovery phrase'), p('It’s only on your paper. It can’t be shown again.'), p('If you lose the paper and your phone, your ID is gone.', 'careful'),
    acts(pill('Back', shut(can)), pill('Replace master key', () => onPhone(can, 'key'), 'quiet', 'device-mobile')));
}
function removeHere(can: Can): void {
  over(can, el('h3', '', 'Remove your ID from this browser?'), p('This browser can no longer sign in as you. Your places stay where they are.'), acts(pill('Remove it', () => can.say('In the mock-up it stays.'), 'danger'), pill('Keep it', shut(can))));
}

const group = (title: string, ...rows: HTMLElement[]): HTMLElement => { const g = el('div', 'sh-group'); g.append(el('h4', '', title), ...rows); return g; };

function me(can: Can): HTMLElement {
  const box = el('div', 'sheet me-cols');
  const main = el('main');
  const orb = orbOf('me', ME.picture);
  orb.append(pill('Change picture', () => can.say('Choosing a picture is not part of the mock-up.'), 'on-orb', 'camera'));
  const id = el('p', 'sh-id', ID);
  const left = side(orb, ME.name, 'Your Coasys ID', id, pill('Change name', () => can.say('Changing the name is not part of the mock-up.'), 'small', 'pencil-simple'));
  const app = pill('This app', () => can.open('app'), 'sh-app', 'gear');
  app.append(el('small', '', 'Light or dark, camera, microphone'));
  left.append(app);
  const there = (what: string): HTMLElement => pill('Remove on your phone', () => onPhone(can, what), 'small', 'device-mobile');
  const log = card('What happened with your keys', 'Your key log. Everybody can check it, and nobody can change what is in it.');
  const list = el('ol', 'me-log sh-log');
  const fill = (n: number): void => list.replaceChildren(...LOG.slice(0, n).map(([sign, what, when]) => { const li = el('li'); li.append(icon(sign), el('span', '', what), el('b', '', when)); return li; }));
  fill(FIRST);
  const all = pill(`Show all ${LOG.length} entries`, () => { fill(LOG.length); all.remove(); }, 'small');
  log.append(list, acts(all));
  main.append(
    card('Where you are signed in', 'Your devices. Adding or removing one is done on your phone.',
      group('Phone', row('device-mobile', 'Phone', 'Since 6 July. It has your master key, so it adds and removes the others.', tag('Master key', 'lit'))),
      group('Computers', row('laptop', 'Laptop', 'Since 3 November. It can do everything in your name.', pill('Open', () => can.open('laptop'), 'small'), there('laptop'))),
      group('Browsers', row('browser', 'This browser', 'Since 12 December. It can sign in to apps.', tag('You are here'))),
      group('Hosts', row('hard-drives', 'dev.ad4m.dev', 'Since 12 December. It can do everything in your name.', pill('Open', () => can.open('host'), 'small'), there('host'))),
      acts(pill('Add a device', () => onPhone(can, 'add'), 'small', 'plus'))),
    log,
    card('Keep it safe', 'Nobody can reset your ID. The paper is the way back.',
      row('note', 'Recovery phrase', 'Only on paper', pill('Open', () => paper(can), 'small')),
      row('floppy-disk', 'Save my key log', 'And check a file you saved', pill('Open', () => save(can), 'small'))),
    card('Remove this ID', 'Your ID itself isn’t deleted. It stops being used there.',
      row('browser', 'From this browser', 'This browser can no longer sign in as you.', pill('Remove', () => removeHere(can), 'small')),
      row('device-mobile', 'From your phone', 'Then you need your recovery phrase to restore it.', there('id'))));
  box.append(left, main);
  return box;
}

function device(can: Can, own: boolean): HTMLElement {
  const box = el('div', 'sheet me-cols');
  const main = el('main');
  const no = (): void => can.say('This is not part of the mock-up.');
  const on = !own && !can.away;
  box.append(side(orbOf(own ? 'own' : 'host', icon(own ? 'laptop' : 'hard-drives')), own ? 'Laptop' : 'dev.ad4m.dev', own ? 'A computer of yours. It’s asleep or off.' : on ? 'A host: somebody else’s computer, where you have an account. You are connected.' : 'A host. It doesn’t answer now.',
    ...(own ? [] : [pill('Disconnect', no, '', 'plugs'), pill('Use another', no, 'quiet')])), main);
  main.append(
    card('How it is', own ? 'It keeps places while it’s on.' : 'It keeps your places, and is there when your own computers are off.',
      row('heartbeat', on ? 'It answers' : 'It doesn’t answer', on ? 'In a fifth of a second. AD4M 0.13.1.' : own ? 'Wake it up to use it. This page can’t do that.' : 'This page tries again by itself.', tag(on ? 'Connected' : 'Not connected', on ? 'lit' : '')),
      ...(own ? [] : [row('key', 'Your session', 'In this browser since 9:12. It lasts an hour, then one press continues it.', pill('End it', no, 'small'))])),
    card('Your places there', own ? '4 places, 96 MB.' : '8 places, 212 MB.',
      row('lock-simple', 'Only you', own ? 'Drafts' : 'Letters to answer, Recipes, Workshop'),
      row('users-three', 'Shared', own ? 'Garden plan, Tool shed, Choir' : 'Garden plan, New ground, Riverside garden, Street questions, Tool shed'),
      row('download-simple', 'Backup', own ? 'Last on 21 December.' : 'The last was on 14 December.', pill('Make a backup', no, 'small'))),
    card('AI', own ? 'What thinks for you when you use this computer.' : 'What the host lets you use.',
      row('sparkle', 'Writes and proposes', own ? 'A model on this computer. Nothing leaves it.' : 'A model of the host. What you ask it goes to the host.', pill('Change', no, 'small')),
      row('microphone', 'Hears calls', own ? 'A small model on this computer.' : 'The host has none.', ...(own ? [pill('Change', no, 'small')] : [tag('None')]))),
    card('Apps that use it', 'Other programs that may read or write there in your name.',
      row('app-window', 'Pocket notes', `Reads ${own ? 'Drafts' : 'Recipes'}. Since 14 December.`, pill('Take it back', no, 'small'))),
    own ? card('Hosting', 'This computer is yours, so you may let others keep places on it.',
      row('users-three', 'Host other people', 'Off. Nobody but you has an account here.', pill('Turn on', no, 'small')))
      : card('Hosting', 'Who runs dev.ad4m.dev decides about accounts and prices.',
        row('gauge', 'What you used', '212 MB of 1 GB, and 40 questions to its AI this month.')),
    card('When something is wrong', own ? 'What runs underneath your places.' : 'Most of it only who runs the host can change.',
      row('wrench', 'Network, trust and the log', 'Peers, trusted agents, languages, the last lines of the log.', pill('Open', no, 'small'))),
    card('Remove it', 'It can’t do everything in your name then.',
      row('device-mobile', own ? 'Remove Laptop' : 'Remove dev.ad4m.dev', 'It takes the master key.', pill('Remove on your phone', () => onPhone(can, own ? 'laptop' : 'host'), 'small', 'device-mobile'))));
  return box;
}

function app(can: Can): HTMLElement {
  const box = el('div', 'sheet me-cols');
  const main = el('main');
  const no = (): void => can.say('This is not part of the mock-up.');
  const m = el('div', 'me-mark');
  m.innerHTML = mark;
  const { look } = can;
  box.append(side(orbOf('app', m), 'This app', 'Only in this browser, on this computer. It works without an ID too.'), main);
  main.append(
    card('Appearance', 'How the browser looks to you. Places may bring a theme of their own.',
      row('palette', 'Light or dark', 'Also for places that set none.', segments(LOOKS.map((l) => ({ label: l.label, on: look.chosen === l.id, run: () => { look.choose(l.id); can.again(); } })))),
      row('text-aa', 'Size of the words', 'In the whole browser.', segments(['90%', '100%', '115%', '130%'].map((t) => ({ label: t, on: t === '100%', run: no })))),
      row('wind', 'Movement', 'How much moves when you go in and out.', segments(['As the system', 'Full', 'Less'].map((t) => ({ label: t, on: t === 'As the system', run: no }))))),
    card('Camera and microphone', 'Used in calls, and only while you are in one.',
      row('video-camera', 'Camera', 'The one in the lid', pill('Try it', no, 'small')),
      row('microphone', 'Microphone', 'Headset', pill('Try it', no, 'small')),
      row('share-network', 'Own call servers', 'None. Calls go straight from one to the other.', pill('Add one', no, 'small'))),
    card('What this app remembers', 'So that your home opens at once when you come back.',
      row('user-circle', 'Who you are', `${ME.name}, with your picture.`, pill('Forget', no, 'small')),
      row('map-trifold', 'How your home is laid out', 'Where you put each place.', pill('Start over', no, 'small'))));
  return box;
}
export const inner = (what: Opened, can: Can): HTMLElement => (what === 'me' ? me(can) : what === 'app' ? app(can) : device(can, what === 'laptop'));
