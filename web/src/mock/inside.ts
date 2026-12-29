/** What is inside me, inside a node and inside this app: opened as a place is, with the cards the settings have. */
import mark from '../mark.svg?raw';
import { icon } from '../icon';
import { el } from '../panel';
import { LOOKS, type Look } from '../theme';
import { ME } from './data';
import { ICONS, NAMES, type State } from './state';

export interface Does { set(s: Partial<State>): void; say(t: string): void; look: Look; connect(n: 'host' | 'laptop'): void; signOut(): void }
const pill = (text: string, run: () => void, cls = '', sign = ''): HTMLButtonElement => {
  const b = el('button', `pill ${cls}`.trim());
  b.type = 'button';
  if (sign) b.append(icon(sign));
  b.append(el('span', '', text));
  b.onclick = run;
  return b;
};
export const row = (sign: string, name: string, sub: string, ...end: HTMLElement[]): HTMLElement => {
  const r = el('div', 'srow divided');
  const t = el('span', 'me-tile');
  t.append(icon(sign));
  const b = el('div', 'sbody');
  b.append(el('span', 'sname', name), el('span', 'ssub', sub));
  const e = el('div', 'send');
  e.append(...end);
  r.append(t, b, e);
  return r;
};
export const card = (title: string, sub: string, ...kids: HTMLElement[]): HTMLElement => {
  const c = el('section', 'card');
  const h = el('div', 'chead');
  const w = el('div', 'cwords');
  const t = el('div', 'ctitle');
  t.append(el('h3', '', title));
  w.append(t, el('p', 'csub', sub));
  h.append(w);
  c.append(h, ...kids);
  return c;
};
export const tag = (t: string, cls = ''): HTMLElement => el('span', `me-tag ${cls}`.trim(), t);
export const segments = (all: { label: string; on: boolean; run(): void }[]): HTMLElement => {
  const s = el('div', 'segments me-seg');
  for (const a of all) { const b = el('button', '', a.label); b.type = 'button'; b.setAttribute('aria-pressed', String(a.on)); b.onclick = a.run; s.append(b); }
  return s;
};
export const side = (orb: HTMLElement, name: string, line: string, ...acts: HTMLElement[]): HTMLElement => {
  const s = el('header', 'me-side');
  const bt = el('div', 'me-acts');
  bt.append(...acts);
  s.append(orb, el('h1', '', name), el('p', '', line), bt);
  return s;
};
export const orbOf = (kind: string, fill: HTMLElement | string): HTMLElement => {
  const o = el('div', 'me-big');
  o.dataset.kind = kind;
  const i = el('div', 'in');
  if (typeof fill === 'string') i.style.backgroundImage = `url("${fill}")`;
  else i.append(fill);
  o.append(i);
  return o;
};

export function inside(s: State, does: Does): HTMLElement {
  const box = el('div', 'sheet me-cols');
  const main = el('main');
  const later = (): void => does.say('This leads to a window of coasys.id. It is not part of the mock-up.');
  const no = (): void => does.say('This is not part of the mock-up.');
  if (s.open === 'me') {
    const orb = orbOf('me', ME.picture);
    orb.append(pill('Change picture', no, 'on-orb', 'camera'));
    box.append(side(orb, ME.name, 'Gardens, letters, and a workshop that is never tidy.', pill('Edit name and about', no, '', 'pencil-simple')), main);
    main.append(
      card('Devices and keys', 'Whoever has one of these keys counts as you. Adding or removing one takes the master key, so it is done in Coasys ID, on your phone.',
        row('device-mobile', 'Phone', 'Keeps the master key, which adds and removes the others. No node runs on it.', tag('Master key', 'lit')),
        row('laptop', 'Laptop', 'Has a key since 3 November. A node of yours runs on it.', pill('Open its node', () => does.set({ open: 'node', into: 'laptop' }), 'small')),
        row('browser', 'This browser', 'Has a key since 12 December. It only signs you in.', tag('You are here')),
        row('hard-drives', 'dev.ad4m.dev', 'A host, not a device of yours. It has a key since 12 December, to write in your name.', pill('Open it', () => does.set({ open: 'node', into: 'host' }), 'small')),
        end('The names are a list only you can read. Others see keys and dates.', pill('Add or remove in Coasys ID', later, 'small', 'arrow-square-out'))),
      history(),
      card('If you lose your phone', 'Nobody can reset your ID, not even we.',
        row('lock-key', 'Recovery phrase', 'You wrote down 12 words when you created your ID. With them you make a new master key on another phone.', pill('Recover in Coasys ID', later, 'small', 'arrow-square-out'))),
      card('Name, picture and about', 'They are kept on the node you are connected to, dev.ad4m.dev. This browser remembers them, so your face is here before a node is.',
        row('sign-out', 'Sign out', 'This browser forgets who you are. Your places stay where they are.', pill('Sign out here', does.signOut, 'small'))));
  } else if (s.open === 'node') {
    const own = s.into === 'laptop';
    const here = s.link === 'on' && s.node === s.into;
    const sign = icon(ICONS[s.into]);
    box.append(side(orbOf(own ? 'own' : 'host', sign), NAMES[s.into], own ? `A node on your own computer. ${here ? 'You are connected.' : s.two ? 'It answers. You are not connected.' : 'It does not answer.'}` : `A host: somebody else’s computer, where you have an account. ${here ? 'You are connected.' : 'Not connected.'}`,
      ...(here ? [pill('Disconnect', () => does.set({ link: 'none', far: 0, open: '' }), '', 'plugs')] : own && !s.two ? [] : [pill(own ? 'Change to Laptop' : 'Connect', () => does.connect(s.into), 'fill', 'plugs-connected')]),
      ...(here ? [pill('Connect to another', () => does.set({ link: 'none', far: 0, open: '' }), 'quiet')] : [])), main);
    main.append(
      card('How it is', own ? 'Your node: the program on this laptop that keeps places.' : 'The node: the program at the host that keeps your places.',
        row('heartbeat', here || !own || s.two ? 'It answers' : 'It does not answer', here || !own || s.two ? 'In a fifth of a second. AD4M 0.13.1.' : 'The laptop is asleep or off, or the program is not running.', tag(here ? 'Connected' : 'Not connected', here ? 'lit' : '')),
        ...(here ? [row('key', 'Your session', 'In this browser, since 9:12. You may read and write. It lasts an hour, then one press goes on.', pill('End it', () => does.set({ link: 'none', far: 0, open: '' }), 'small'))] : [])),
      card('AI', own ? 'What thinks for you when you are connected here.' : 'What the host lets you use.',
        row('sparkle', own ? 'Writes and proposes' : 'Writes and proposes', own ? 'A model on this laptop. Nothing leaves it.' : 'A model of the host. What you ask it goes to the host.', pill('Change', no, 'small')),
        row('microphone', 'Hears calls', own ? 'A small model on this laptop.' : 'The host has none.', ...(own ? [pill('Change', no, 'small')] : [tag('None')]))),
      card('Connected apps', 'Other programs that may use this node in your name.',
        row('app-window', 'Pocket notes', `Reads ${own ? 'Drafts' : 'Recipes'}. Since 14 December.`, pill('Take it back', no, 'small'))),
      card('Storage and backup', own ? '4 places, 96 MB.' : '8 places, 212 MB.',
        row('download-simple', 'Backup', own ? 'Last on 21 December.' : 'Save a copy of your places to this computer. The last was on 14 December.', pill('Make a backup', no, 'small'))),
      own ? card('Hosting', 'This node is yours, so you may let others keep places on it.',
        row('users-three', 'Host other people', 'Off. Nobody but you has an account here.', pill('Turn on', no, 'small')),
        row('power', 'Start with the computer', 'On. The node sleeps when the laptop does.', pill('Change', no, 'small')))
        : card('Hosting', 'Who runs dev.ad4m.dev decides about accounts, prices and the network. You see what is yours.',
          row('gauge', 'What you used', '212 MB of 1 GB, and 40 questions to its AI this month.')),
      card('When something is wrong', own ? 'What runs underneath your places.' : 'Most of it only who runs the host can change.',
        row('wrench', 'Network, trust and the log', 'Peers, trusted agents, languages, version, the last lines of the log.', pill('Open', no, 'small'))));
  } else {
    const m = el('div', 'me-mark');
    m.innerHTML = mark;
    box.append(side(orbOf('app', m), 'This app', 'Only in this browser, on this computer. It works without an ID and without a node.'), main);
    const { look } = does;
    main.append(
      card('Appearance', 'How the browser looks to you. Places may bring a theme of their own.',
        row('palette', 'Light or dark', 'Also the theme of places that set none.', segments(LOOKS.map((l) => ({ label: l.label, on: look.chosen === l.id, run: () => { look.choose(l.id); does.set({}); } })))),
        row('text-aa', 'Size of the words', 'In the whole browser.', segments(['90%', '100%', '115%', '130%'].map((t) => ({ label: t, on: t === '100%', run: no })))),
        row('wind', 'Movement', 'How much moves when you go in and out.', segments(['As the system', 'Full', 'Less'].map((t) => ({ label: t, on: t === 'As the system', run: no }))))),
      card('Camera and microphone', 'Used in calls, and only while you are in one.',
        row('video-camera', 'Camera', 'The one in the lid', pill('Try it', no, 'small')),
        row('microphone', 'Microphone', 'Headset', pill('Try it', no, 'small')),
        row('share-network', 'Own call servers', 'None. Calls go straight from one to the other.', pill('Add one', no, 'small'))),
      card('What this app remembers', 'So that your home opens at once when you come back.',
        row('user-circle', 'Who you are', `${ME.name}, with your picture.`, pill('Forget', no, 'small')),
        row('hard-drives', 'Where you were last', 'dev.ad4m.dev', pill('Forget', no, 'small')),
        row('map-trifold', 'How your home is laid out', 'Where you put each place.', pill('Begin anew', no, 'small'))));
  }
  return box;

  function end(text: string, ...acts: HTMLElement[]): HTMLElement { const e = el('div', 'me-end'); e.append(el('p', '', text), ...acts); return e; }
  function history(): HTMLElement {
    const list = el('ol', 'me-log');
    for (const [when, what] of [['12 December', 'You added dev.ad4m.dev.'], ['12 December', 'You added this browser.'], ['3 November', 'You added Laptop.'], ['1 November', 'You removed Old tablet. Its key counts no more.'], ['30 October', 'You created your ID, on Phone.']]) { const li = el('li'); li.append(el('b', '', when), el('span', '', what)); list.append(li); }
    return card('What happened with your keys', 'The key log. Everybody can check it, nobody can change what is in it.', list);
  }
}
export { pill };
