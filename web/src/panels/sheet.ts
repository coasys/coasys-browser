/**
 * Three places, one press each: Me, My host and This app. What the host and the program around this page say of themselves (their
 * description and the CAN) is sorted here by whose it is: who I am and my keys to Me, what the host has or does to My host, and what
 * only this browser remembers to This app. Each has a first page to read at a glance, and pages one deep. They stand in a layer over
 * the page (`me/layer.ts`); this draws what is in it.
 *
 * A field or a list that is new at the host is here by itself. A kind of thing that no page is for stands under “More”. Nothing
 * stands here that can not be used: what is done elsewhere says where.
 */
import { BEGIN } from '../app/brand';
import type { Inside } from '../kinds/describe';
import { display } from '../appearance/display';
import { Connection } from '../calls/ice';
import type { Ask } from '../workspace/hands';
import { icon, iconName } from '../appearance/icon';
import { type About, type Levels, split } from '../workspace/levels';
import { Lines } from './lines';
import { clip, titleOf, waiting } from '../kinds/names';
import { el } from './panel';
import { part, textOf, type Tree } from '../engine/tree';

export interface SheetHost {
  open(source: string, address: string): Tree | null;
  /** Draw a question into a box. */
  ask(ask: Ask | undefined, box: HTMLElement, over: () => void): void;
  /** The view for a kind of thing, and a way to draw it over one thing. */
  view(kind: string): string | undefined;
  mount(view: string, source: string, address: string, el: HTMLElement, go: (name: string) => void): { look(): void; dispose(): void };
  /** The browser's own light-or-dark, when the page can offer it. */
  mode?: { chosen(): string; choose(id: string): void };
  /** The themes this browser has, for the choice in This app. */
  themes?: { list: { id: string; label: string }[]; chosen(): string; choose(id: string): void };
  /** Sign out of the session this page is on: set only where there is one to leave. */
  leave?(): void;
  /** Log out of the program around this page, which carries the host. It asks by itself. */
  leaveProgram?(): void;
  /** The door: where one signs in, and what is said about the sign-in there is. */
  door?(): void;
  /** The way in, for who is not signed in. */
  begin?(): void;
  /** Sign out, forget which host it was, and ask for another one. */
  change?(): void;
  /** Why the AI of the host can not be used with this connection. */
  noAi?: () => string;
  /** Set where no host is connected: what there is then is an example, and none of it is shown as one's own. */
  offline?(): { going?: string } | undefined;
  /** The host one is at, and how it is doing. */
  at?(): { name: string; says: string } | undefined;
  /** Whose host it is to this sign-in: somebody else's, one's own over the web, or the one the program around this page runs. */
  whose?(): 'guest' | 'own' | 'program' | undefined;
  /** Whether a thing of the host can be read, or one deed done with it, and else the true reason. */
  can?(noun: string, deed?: string): Can | undefined;
  /** What anybody may know of the host, once it said so. */
  who?(): { name?: string; byCoasys: boolean; url: string } | undefined;
  /** Whose theme is worn is another matter now: what lies under this is drawn anew. */
  redraw?(): void;
  /** A new sign-in with all that this page asks for now. */
  anew?(): void;
  /** What this browser keeps, in words, and how it is let go. */
  kept?: { list(): string[]; forget(): void };
}
export interface Can { open: boolean; because?: 'local' | 'runs' | 'page' | 'right' | 'unknown' | 'none'; /** At a host of one's own it could be done with a sign-in like this one. */ own: boolean }
/** Asked again this often while it is looked at, for what grows. */
const AGAIN = 1500;

// ─── what stands where ───────────────────────────────────────
export type Place = 'me' | 'host' | 'app';
interface Page { place: Place; key: string; label: string; icon: string; sum: string; /** Words that find it, beside the label and the line under it. */ words?: string; /** The nouns of the host, and of the program around this page, that stand on it. */ holds: string[] }
export const PAGES: Page[] = [
  { place: 'me', key: 'keys', label: 'Sign-in and recovery', icon: 'key', sum: 'Your key, your master key, your devices', holds: ['Agent', 'Identity', 'Request', 'Person', 'Device'] },
  { place: 'me', key: 'profile', label: 'Your profile, field by field', icon: 'identification-card', sum: 'Every name you have here, and this sign-in', holds: ['Profile', 'Session'] },
  { place: 'host', key: 'ai', label: 'AI models', icon: 'sparkle', sum: 'Which it has, where they run, what they are for', holds: ['Model', 'Standard', 'Endpoint', 'LocalAi', 'Task', 'AiSetup', 'Offered', 'Found', 'Prompt'] },
  { place: 'host', key: 'apps', label: 'Apps that may use it', icon: 'plugs', sum: 'Who has access, and who asks for it', holds: ['App', 'Asking'] },
  { place: 'host', key: 'calls', label: 'Calls through it', icon: 'phone', sum: 'A relay, for when a call finds no way', holds: ['Relay'] },
  { place: 'host', key: 'backup', label: 'Backup', icon: 'archive', sum: 'Your data as a file, and a sealed copy of everything', holds: ['Data', 'Copy'] },
  { place: 'host', key: 'hosting', label: 'Hosting, and the people on it', icon: 'users-three', sum: 'Who may have their agent here, and who has', holds: ['Host', 'Policy', 'Invite', 'Tenant', 'Account', 'Reach'] },
  { place: 'host', key: 'credits', label: 'Credits', icon: 'lightning', sum: 'What it costs, what was used, the wallet', holds: ['Hosting', 'Used', 'Wallet'] },
  { place: 'host', key: 'languages', label: 'Languages', icon: 'translate', sum: 'What it can read and say', holds: ['Language', 'Tongue'] },
  { place: 'host', key: 'network', label: 'Network and trust', icon: 'globe', sum: 'How it finds others, and whom it takes at their word', holds: ['Network', 'Trusted'] },
  { place: 'host', key: 'start', label: 'How it starts', icon: 'sliders-horizontal', sum: 'Ports, folders, and what runs from the beginning', holds: ['Settings', 'Setup'] },
  { place: 'host', key: 'log', label: 'Version and log', icon: 'scroll', sum: 'For when something is wrong', holds: ['Runtime', 'Log', 'Diary'] },
  { place: 'host', key: 'machine', label: 'The program on this computer', icon: 'laptop', sum: 'Whether it runs, and what it wrote down', holds: [] },
  { place: 'host', key: 'more', label: 'More', icon: 'dots-three', sum: 'What it says beside all this', holds: [] },
  { place: 'app', key: 'look', label: 'Themes and reading', icon: 'text-aa', sum: 'Contrast, size of the text, density, motion', holds: [] },
  { place: 'app', key: 'shortcuts', label: 'Shortcuts', icon: 'keyboard', sum: 'What the keys do', holds: [] },
  { place: 'app', key: 'servers', label: 'Calls: STUN and TURN servers', icon: 'phone', sum: 'ICE, on this device only', words: 'STUN TURN ICE', holds: [] },
  { place: 'app', key: 'kept', label: 'What is kept here', icon: 'hard-drive', sum: 'What this browser remembers of you', holds: [] },
];
const TITLES: Record<Place, [string, string]> = {
  me: ['Me', ''], host: ['My host', 'It carries your perspectives and speaks for you.'], app: ['This app', 'Only for this browser, and on no other device.'],
};
/** Where one thing stands: a noun, or a page by its key. */
export function homeOf(name: string): { place: Place; page: string; focus?: string } {
  if (name === 'Sound') return { place: 'app', page: '', focus: name };
  const page = PAGES.find((p) => p.key === name) ?? PAGES.find((p) => p.holds.includes(name));
  return page ? { place: page.place, page: page.key, ...(page.key === name ? {} : { focus: name }) } : name === 'host' || name === 'app' || name === 'me' ? { place: name, page: '' } : { place: 'host', page: 'more', focus: name };
}
/**
 * What a host can do that one may not get at from here. Each is asked of the host's own guards. `runs`: the sentence for a guest. `machine`:
 * only the program around this page has it, whatever the sign-in.
 */
const LACKS: { label: string; noun: string; deed?: string; runs: string; machine?: boolean }[] = [
  { label: 'Add and change AI models', noun: 'Model', deed: 'add', runs: 'Only who runs this host chooses its models.' },
  { label: 'A relay for calls', noun: 'Relay', runs: 'Only who runs this host sets up a relay.' },
  { label: 'Your data as a file', noun: 'Data', deed: 'export', runs: 'Only who runs this host can write files there.' },
  { label: 'Read a data file back in', noun: 'Data', deed: 'import', runs: 'Only who runs this host can read files there.' },
  { label: 'Hosting, and the people on it', noun: 'Host', runs: 'Only who runs this host takes people in.' },
  { label: 'What it costs, and what you have left', noun: 'Hosting', runs: 'Only who runs this host sees this.' },
  { label: 'Prices', noun: 'Hosting', deed: 'prices', runs: 'Only who runs this host sets the prices.' },
  { label: 'Wallet', noun: 'Wallet', runs: 'Only who runs this host sees its wallet.' },
  { label: 'Network', noun: 'Network', runs: 'Only who runs this host sees how it finds others.' },
  { label: 'How it starts', noun: 'Settings', runs: 'Only who runs this host sees its ports and folders.' },
  { label: 'Log', noun: 'Log', runs: 'Only who runs this host sees its log.' },
  { label: 'Start it again', noun: 'Runtime', deed: 'restart', runs: 'Only who runs this host can start it again.' },
  { label: 'Start and stop, folder and live log', noun: '', runs: '', machine: true },
  { label: 'A sealed copy of everything, with your keys', noun: 'Copy', deed: 'save', runs: '', machine: true },
];
/** The keys, as `main.tsx`, `myside.ts` and `hands.ts` read them. */
const KEYS: [string, string][] = [
  ['Enter', 'Open what is chosen'], ['Esc', 'One step back or out'], ['Arrows', 'From one thing to the next'], ['/', 'Write in the line at the bottom'], ['M', 'My side comes up, or sinks'],
  ['O', 'The outline'], ['Tab', 'In the line: the people, or the agent'], ['Ctrl or ⌘ and Z', 'Take back what you did last'], ['Alt and ←, Alt and →', 'Back and forward'],
];

/** Private perspectives and shared ones are made, shared and left at home, where they are. */
const ELSEWHERE = new Set(['Perspective']);

type Noun = { source: string; name: string; inside: Inside };

export class Sheet {
  private head = el('header');
  private box = el('div', 'sheet');
  private main = el('main');
  private at = '';
  /** A noun somebody asked for by name: it stands open and in view. */
  private focus = '';
  /** What one was sent to, for as long as one is on that page. */
  private wanted = '';
  private plain = new Set<string>();
  private lines = new Map<string, Lines>();
  /** What somebody has open in a list: it stays so when the list is drawn again. */
  private opened = new Set<string>();
  private met = new Set<string>();
  private drawn = '';
  private views = new Map<string, { look(): void; dispose(): void }>();
  private timer = 0;
  private words = '';
  private held = false;
  /** What was refused of what was sent from here, by what it was for: it stands until that is taken, or one goes elsewhere. */
  private refused = new Map<string, { title: string; no: string }>();
  private up = (): void => {
    this.held = false;
    setTimeout(() => this.look());
  };
  /** The pages there are now. */
  private static here = new Set<Sheet>();
  static lookAll(): void {
    for (const s of Sheet.here) s.look();
  }

  /** `sources`: the host, and the program around this page. `to`: another page of the three places. */
  constructor(private world: Levels, private host: SheetHost, private sources: string[], private place: Place, el_: HTMLElement, private to: (name: string) => void) {
    this.box.append(this.head, this.main);
    // While a finger or the mouse is down nothing may be drawn away under it, or the press is lost: what came in is drawn when it lets go.
    this.box.addEventListener('pointerdown', () => (this.held = true));
    document.addEventListener('pointerup', this.up);
    el_.append(this.box);
    Sheet.here.add(this);
    world.heard.add(this.look);
    this.timer = window.setInterval(() => (this.lines.size || this.views.size) && !document.hidden && this.look(), AGAIN);
  }
  /** The one form for one's own servers. It lives as long as this sheet, and is opened once. */
  private serversForm?: Connection;
  private serversShown = false;
  dispose(): void {
    clearInterval(this.timer);
    this.world.heard.delete(this.look);
    Sheet.here.delete(this);
    document.removeEventListener('pointerup', this.up);
    this.serversForm?.stop();
    this.serversForm = undefined;
    this.leave();
    this.box.remove();
  }
  private leave(): void {
    this.lines.clear();
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
  }
  /** Which nouns are asked after now: a question that waits is not said again on its own page. */
  shows = (name: string): boolean => this.nouns(this.page()).some((n) => n.name === name);
  go(page: string, focus = ''): void {
    this.at = page;
    this.focus = this.wanted = focus;
    if (focus) this.opened.add(`fold ${focus}`);
    this.drawn = this.last = this.words = '';
    this.refused.clear();
    this.leave();
    this.main.replaceChildren();
    this.look();
  }

  look = (): void => {
    if (this.held) return;
    // What somebody writes in stays until that is over.
    if (this.main.querySelector('.edit')) return;
    const off = this.host.offline?.();
    const nouns = this.nouns(this.page());
    const trees = nouns.map((n) => this.host.open(n.source, n.name));
    const about = [this.host.mode?.chosen(), this.host.themes?.chosen(), off, this.host.at?.(), this.host.whose?.(), this.host.who?.(), !this.at && this.place === 'host' && LACKS.map((l) => this.host.can?.(l.noun, l.deed)), [...this.opened].filter((k) => k.startsWith('fold ')), [...this.plain], this.words, this.world.pending, this.at ? '' : this.pages().map((p) => p.key), Boolean(this.host.leave), Boolean(this.host.leaveProgram), this.at === 'machine' && this.machine()];
    const now = JSON.stringify([about, trees]);
    // Only the lines are others: nothing else is drawn again.
    if (now !== this.drawn) {
      // A view of its own follows by itself: only what can be done under it, and how that went, is drawn again.
      const flat = (tree: Tree | null, name: string) => (tree && this.views.has(name) ? tree[3].map((r) => (r[0] === 'RECORD' ? [part(r, 'CAN'), part(r, 'LAST')] : 0)) : tree && strip(tree));
      const growing = JSON.stringify([about, trees.map((t, i) => flat(t, nouns[i]!.name))]);
      if (growing !== this.last) this.draw(), this.unsaid();
      // The views that were drawn just now are known from here on.
      this.last = JSON.stringify([about, trees.map((t, i) => flat(t, nouns[i]!.name))]);
      this.drawn = now;
    }
    for (const [key, l] of this.lines) {
      const [a, f] = key.split('/.');
      const { source: s, address } = split(a);
      const t = this.host.open(s, address);
      const v = t && part(t, f);
      if (v) l.set(v[3].map((x) => String(x[1])));
    }
    for (const v of this.views.values()) v.look();
  };
  private last = '';

  // ─── what there is ───────────────────────────────────────
  private page = (): Page | undefined => PAGES.find((p) => p.place === this.place && p.key === this.at);
  /** A noun by name, on whichever source says it. */
  private noun(name: string): Noun | undefined {
    for (const source of this.sources) {
      const i = this.world.about(source, '')?.inside.find((x) => x.name === name);
      if (i) return { source, name, inside: i };
    }
  }
  /** What a page holds that is there. On the first page of This app: the camera and the microphone. */
  private nouns(page: Page | undefined): Noun[] {
    if (!page) return this.place === 'app' ? [this.noun('Sound')].filter((n) => n !== undefined) : [];
    if (page.key !== 'more') return page.holds.flatMap((name) => this.sources.flatMap((source) => (this.world.about(source, '')?.inside ?? []).filter((i) => i.name === name).map((inside) => ({ source, name, inside }))));
    return this.sources.flatMap((source) => (this.world.about(source, '')?.inside ?? []).filter((i) => i.name !== 'Sound' && (!ELSEWHERE.has(i.name) || i.name === this.wanted) && !PAGES.some((p) => p.holds.includes(i.name))).map((inside) => ({ source, name: inside.name, inside })));
  }
  /** The program around this page, where there is one that says more than its camera. */
  private machine(): Tree | null {
    const source = this.sources.find((s) => s !== this.sources[0]);
    const p = source ? this.world.panel(`${source}|`) : undefined;
    return p?.fields.length ? this.host.open(source!, '') : null;
  }
  /** Whether any file can be written or read from here. */
  private writes(): boolean {
    const { can } = this.host;
    return !can || Boolean(this.noun('Copy') || can('Data', 'export')?.open || can('Data', 'import')?.open);
  }
  private pages(): Page[] {
    const off = Boolean(this.host.offline?.());
    return PAGES.filter((p) => p.place === this.place && (p.place === 'app' ? p.key !== 'kept' || this.host.kept : !off && (p.key === 'machine' ? this.machine() : (p.key === 'backup' ? this.writes() : ['ai', 'keys'].includes(p.key) || this.nouns(p).length))));
  }
  /** The records a group has said already. */
  private records(source: string, name: string): Tree[] {
    this.host.open(source, name.split('/')[0]!);
    return this.host.open(source, name)?.[3].filter((r) => r[0] === 'RECORD') ?? [];
  }
  /** The id of a noun's only or first record, or of the noun itself for a source's own ''. */
  private idOf(source: string, name: string): string {
    const one = this.records(source, name)[0];
    return `${source}|${coded(String(one?.[1] ?? name))}`;
  }
  /** The actions of a group's head and of its records, in one list. */
  private deedsOf(source: string, name: string): (Ask & { danger: boolean })[] {
    const ofGroup = this.world.deeds(`${source}|${coded(name)}`);
    const ofRecords = this.records(source, name).flatMap((r) => this.world.deeds(`${source}|${coded(String(r[1]))}`));
    return [...ofGroup, ...ofRecords];
  }

  // ─── the pages ───────────────────────────────────────
  private draw(): void {
    // What had the focus is made anew.
    const at = document.activeElement;
    const key = this.main.contains(at) ? at?.closest<HTMLElement>('[data-row]')?.dataset.row : undefined;
    this.leave();
    this.top();
    const page = this.page();
    this.main.replaceChildren(...(page ? this.second(page) : this.place === 'host' ? this.hostFirst() : this.appFirst()));
    if (this.focus) {
      const to = this.main.querySelector<HTMLElement>(`[data-card="${this.focus}"]`);
      if (to) (this.focus = ''), setTimeout(() => to.scrollIntoView({ block: 'nearest' }));
    }
    if (key) this.main.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"] :is(button, we-button, we-select, we-switch, summary), button[data-row="${CSS.escape(key)}"]`)?.focus();
  }
  private top(): void {
    const page = this.page();
    const [name, sum] = page ? [page.label, page.sum] : TITLES[this.place];
    const now = `${name}|${sum}`;
    if (now === this.headed) return;
    this.headed = now;
    const h = el('h1', '', name);
    h.id = `${this.place}-title`;
    this.head.replaceChildren(h, el('p', 'lead', sum && `${sum}.`.replace(/\.\.$/, '.')));
  }
  private headed = '';
  /** A line that leads one deeper. */
  private way(page: Page): HTMLElement {
    const b = el('button', 'way');
    b.type = 'button';
    b.dataset.go = b.dataset.row = page.key;
    b.dataset.find = [page.label, page.sum, page.words].filter(Boolean).join(' ');
    const text = el('span', 'btext');
    text.append(el('span', 'sname', page.key === 'log' && !this.noun('Log') && !this.noun('Diary') ? 'Version' : page.label), el('span', 'ssub', page.sum));
    b.append(icon(page.icon, 'nic'), text, icon('caret-right', 'caret'));
    b.onclick = () => this.to(page.key);
    return b;
  }
  private ways(): HTMLElement {
    const box = el('nav', 'ways');
    box.setAttribute('aria-label', TITLES[this.place][0]);
    box.append(...this.pages().map((p) => this.way(p)));
    return box;
  }

  private hostFirst(): Node[] {
    const off = this.host.offline?.();
    if (off) return [this.connectCard('Your host carries your perspectives, your AI models, your calls and your backup. Sign in to see and change them.', off)];
    const at = this.host.at?.();
    const [whose, who] = [this.host.whose?.(), this.host.who?.()];
    const card = this.card({ name: 'connection', children: [
      this.srow(at?.name ?? 'Your host', { icon: 'hard-drives', divided: false, sub: at?.says, end: this.host.door && this.host.leave ? [this.sbtn('Connection', () => this.host.door!())] : [] }),
      ...(who ? [this.srow('Address', { icon: 'link', end: [el('span', 'value', who.url)] })] : []),
      ...(whose ? [this.srow('Who runs it', { icon: 'user-circle', end: [el('span', 'value', whose === 'guest' ? (who?.byCoasys ? 'Coasys' : who?.name ?? 'Somebody else: you are a guest here') : whose === 'own' ? 'You: it is your own host' : 'You: this app runs it, on this computer')] })] : []),
      ...(this.host.change ? [this.srow('Change host', { icon: 'arrows-left-right', sub: 'Signs you out of this host. Then pick another, or add one by its address. Your perspectives stay on this one.', end: [this.sureBtn('Change host', () => this.host.change!(), { confirm: 'Change host? You are signed out of this host. Your perspectives stay on it.' })] })] : []),
    ] });
    return [card, this.ways(), ...this.lacking()];
  }
  /** What can not be done here now, by when one would have it, each with the true reason. It is said to a screen reader too. */
  private lacking(): Node[] {
    const { can } = this.host;
    if (!can) return [];
    const sets: Record<'right' | 'own' | 'app', HTMLElement[]> = { right: [], own: [], app: [] };
    const guest = this.host.whose?.() === 'guest';
    for (const it of LACKS) {
      if (it.machine) {
        if (this.host.whose?.() !== 'program') sets.app.push(this.grey(it.label, 'Only on the computer the host runs on. The app runs one there.'));
        continue;
      }
      const c = can(it.noun, it.deed);
      if (!c || c.open) continue;
      if (c.because === 'right') sets.right.push(this.grey(it.label, 'This sign-in has no right to it.'));
      else if (c.because === 'none') sets.app.push(this.grey(it.label, 'This host is of a version that can not do it.'));
      else if (c.because === 'unknown') sets.right.push(this.grey(it.label, 'The host did not say what this sign-in may do.'));
      else if (c.because === 'runs') sets[c.own ? 'own' : 'app'].push(this.grey(it.label, `${it.runs} ${c.own ? 'At your own you can.' : 'In the desktop app you have your own.'}`));
      else if (c.because === 'local') sets.app.push(this.grey(it.label, 'Only on the computer the host runs on.'));
      else sets.app.push(this.grey(it.label, guest ? 'A sign-in in a browser does not get this from a host.' : 'A sign-in in a browser does not get this from a host, your own either.'));
    }
    const group = (title: string, lead: string, all: HTMLElement[], end: Node[] = []): Node[] => {
      if (!all.length) return [];
      const list = el('ul', 'greyed');
      list.append(...all);
      return [this.card({ name: `lacks ${title}`, title, sub: lead, children: [list, ...end] })];
    };
    return [
      ...group('With a new sign-in', 'You signed in before this page asked for these, or to look only.', sets.right, this.host.anew ? [this.sbtn('Sign in again to use this', () => this.host.anew!(), { variant: 'solid' })] : []),
      ...group('With a host of your own', 'Not at this one: you are a guest here.', sets.own),
      ...group('In the desktop app', guest ? 'It runs a host of your own, on your computer.' : 'It runs the host on your computer, and may do all of it there.', sets.app),
    ];
  }
  /** A row whose doing is on another device: it says where, and is grey here. */
  private far(here: boolean, row: HTMLElement): HTMLElement {
    if (here) return row;
    row.classList.add('lacks');
    row.querySelector('.sname')?.after(el('span', 'unseen', 'Not available here. '));
    return row;
  }
  /** One of them. */
  private grey(label: string, why: string): HTMLElement {
    const row = el('li');
    row.append(el('span', 'sname', label), el('span', 'unseen', '. Not available now. '), el('span', 'ssub', why));
    return row;
  }
  private appFirst(): Node[] {
    const off = this.host.offline?.();
    const { themes } = this.host;
    return [
      ...(off ? [this.connectCard('Your perspectives are there once you sign in. How this app looks, the camera and the microphone work without.', off)] : []),
      this.card({ name: 'look', title: 'How it looks', children: [
        this.srow('Light or dark', { divided: false, sub: 'For every theme that has both sides', end: [this.segments()] }),
        this.srow('Your theme', { sub: 'In every perspective that sets none', end: themes ? [this.selectEl(themes.list.map((t) => ({ value: t.id, label: t.label })), themes.chosen(), (v) => (themes.choose(v), this.anew()), 'Your theme')] : [this.pill('Built in')] }),
      ] }),
      ...this.sound(),
      this.ways(),
      ...(this.host.leaveProgram ? [this.card({ name: 'leave', children: [this.srow('Log out', { icon: 'sign-out', divided: false, sub: 'Sets your agent aside on this computer, and asks for a Coasys ID again.', end: [this.sbtn('Log out', () => this.host.leaveProgram!(), { tone: 'danger' })] })] })] : []),
      ...(this.host.leave ? [this.card({ name: 'leave', children: [this.srow('Log out', { icon: 'sign-out', divided: false, sub: 'Signs you out in this browser. Your perspectives stay on your host.', end: [this.sureBtn('Log out', () => this.host.leave!(), { tone: 'danger', confirm: 'Log out of this session? Your perspectives stay on your host. What this browser keeps of them is removed, and you leave a call you are in.' })] })] })] : []),
    ];
  }
  private anew(): void {
    this.last = this.drawn = '';
    this.look();
  }

  private second(page: Page): Node[] {
    const off = this.host.offline?.();
    if (off && page.place !== 'app') return [this.connectCard(TITLES.host[1], off)];
    const nouns = this.nouns(page);
    const rest = (skip: string[]): Node[] => this.folds(nouns.filter((n) => !skip.includes(n.name)));
    switch (page.key) {
      case 'keys': return [...this.security(), ...rest(['Agent'])];
      case 'ai': return [...this.models(), ...rest(['Model', 'Standard', 'Endpoint', 'LocalAi', 'Task', 'AiSetup'])];
      case 'apps': return [...this.connected(), ...rest(['App'])];
      case 'backup': return [...this.backup(), ...rest(['Data'])];
      case 'machine': return this.programme();
      case 'look': return this.appearance();
      case 'shortcuts': return [this.card({ children: KEYS.map(([k, what], i) => this.srow(what, { divided: i > 0, end: [el('kbd', '', k)] })) })];
      case 'servers': return [this.servers()];
      case 'kept': return this.remembered();
      default: return rest([]);
    }
  }
  /** The same form as before a call and in it. Opened once, so a later draw does not wipe what was typed. */
  private servers(): HTMLElement {
    if (!this.serversForm) {
      const ice = this.serversForm = new Connection();
      queueMicrotask(() => {
        if (this.serversForm !== ice || this.serversShown) return;
        this.serversShown = true;
        ice.show();
      });
    }
    return this.serversForm.el;
  }
  /** Each noun of a page: one or two stand open, of more the first, and the others open in place. */
  private folds(nouns: Noun[]): Node[] {
    return nouns.map((n, i) => {
      const { name, inside } = n;
      // The only one is what the page is about, and needs no name of its own.
      if (nouns.length === 1) return this.card({ name, ...(this.nouns(this.page()).length > 1 ? { title: inside.label, sub: `${inside.whatFor}.`.replace(/\.\.$/, '.') } : {}), children: this.body(n) });
      const box = el('details', 'card folded');
      box.dataset.card = box.dataset.row = name;
      const key = `fold ${name}`;
      if (!this.met.has(key)) { this.met.add(key); if (i === 0 || nouns.length === 2) this.opened.add(key); }
      const head = el('summary');
      const words = el('span', 'btext');
      const count = !inside.one && part(this.host.open(n.source, name) ?? ['', null, false, []], 'COUNT');
      words.append(el('span', 'sname', inside.label), el('span', 'ssub', `${inside.whatFor}.`.replace(/\.\.$/, '.')));
      head.append(words, ...(count ? [el('span', 'num', String(count[1]))] : []));
      box.append(head);
      box.open = this.opened.has(key);
      if (box.open) box.append(...this.body(n));
      box.addEventListener('toggle', () => {
        if (!box.isConnected || box.open === this.opened.has(key)) return;
        if (box.open) this.opened.add(key); else this.opened.delete(key);
        this.anew();
      });
      return box;
    });
  }

  /** Signing in and recovery. The master key and the recovery phrase are deeds of the program that holds them, found by name. */
  private security(): Node[] {
    const agent = this.noun('Agent');
    const ap = agent && this.world.panel(this.idOf(agent.source, 'Agent'));
    const did = this.world.me(this.sources[0]!) || '';
    const persons = this.noun('Person');
    const many = persons ? this.records(persons.source, 'Person').length > 1 : false;
    const unlocked = ap?.fields.find((f) => f.name === 'isUnlocked')?.value;
    const identity = this.noun('Identity');
    const ideeds = identity ? this.deedsOf(identity.source, 'Identity') : [];
    const rotate = ideeds.find((d) => /replace master key/i.test(d.title));
    const restore = ideeds.find((d) => /^restore your id/i.test(d.title));
    const lock = agent ? this.deedButtons(this.idOf(agent.source, 'Agent'), { keep: (a) => /lock|unlock/i.test(a.title) }) : [];
    const leave = persons && this.deedsOf(persons.source, 'Person').find((d) => /leave|unlink|remove this/i.test(d.title));
    const add = persons && this.deedsOf(persons.source, 'Person').find((d) => d !== leave && (d.makes || /add|link|creat/i.test(d.title)));
    const card = this.card({
      name: 'Agent', title: 'Sign-in and recovery', sub: 'Nobody can reset your key for you. Keep your recovery phrase somewhere safe.',
      children: [
        this.srow('Sign-in key', { icon: 'key', divided: false, sub: `${many ? 'The same on all your devices' : 'What you are known by at this host'}. Perspectives use it to identify you.`, end: did ? [this.sbtn('Copy', () => void navigator.clipboard?.writeText(did), { icon: 'copy' })] : [] }),
        ...(did ? [el('div', 'didline', did)] : []),
        this.far(Boolean(rotate), this.srow('Master key', { icon: 'shield-check', sub: `Links and removes your devices. Keep it on a device you trust.${rotate ? '' : ' It is replaced on the device that holds it: your phone, or the Coasys Browser app.'}`, end: rotate ? [this.askBtn('Replace master key', rotate)] : [] })),
        // The lock of the host's own keys: whether they are open, and the way to change that.
        ...(lock.length ? [this.srow(unlocked === 'yes' ? 'Unlocked on this host' : 'Unlock on this host', { icon: 'fingerprint', sub: unlocked === 'yes' ? 'The key is open while the host runs.' : 'With the passphrase it was started with', end: lock })] : []),
        this.far(Boolean(restore), this.srow('Recovery phrase', { icon: 'lock-key', sub: `Shown once when you made your ID. Use it to restore your ID on a new device or replace your master key.${restore ? '' : ' To restore, use “Restore your ID” in the Coasys Browser app, on a computer that has no ID yet.'}`, end: restore ? [this.askBtn('Restore with recovery phrase', restore)] : [] })),
        ...(leave ? [this.srow('Remove this computer', { icon: 'trash', sub: 'It leaves your ID and is signed out. What it did before stays yours.', end: [this.sbtn('Remove', () => this.ask(leave, card), { tone: 'danger' })] })] : []),
        ...(add ? [this.srow('Add a device', { icon: 'plus', sub: 'It gets a copy of your key.', end: [this.askBtn('Add a device', add)] })] : []),
        ...(agent && ap ? this.fields(this.idOf(agent.source, 'Agent'), ['did']) : []),
        ...(agent ? this.missing('Agent') : []),
      ],
    });
    return [card];
  }
  /** The program around this page: whether the host in it runs, and its last lines. */
  private programme(): Node[] {
    const source = this.sources.find((s) => s !== this.sources[0]);
    return source ? [this.card({ name: 'machine', title: this.world.about(source, '')?.name, children: this.thing(`${source}|`) })] : [];
  }
  private remembered(): Node[] {
    const { kept } = this.host;
    if (!kept) return [];
    const all = kept.list();
    return [this.card({ children: [
      ...(all.length ? all.map((text, i) => this.srow(text, { divided: i > 0 })) : [el('p', 'for', 'Nothing yet.')]),
      this.srow('Forget all of this', { icon: 'trash', sub: 'This browser begins as new. You are signed out, and nothing at your host is changed.', end: [this.sureBtn('Forget', () => kept.forget(), { tone: 'danger', confirm: 'Forget all of this in this browser?' })] }),
    ] })];
  }

  private connectCard(text: string, off: { going?: string }): HTMLElement {
    return this.card({
      name: 'offline',
      children: [
        this.srow(off.going ? `Connecting to ${off.going}…` : 'Nobody is signed in', {
          icon: 'plugs',
          divided: false,
          sub: text,
          end: off.going || !this.host.begin ? [] : [this.sbtn(BEGIN, () => this.host.begin!(), { variant: 'solid' })],
        }),
      ],
    });
  }

  /** Light, dark or the system's, as three segments — WE's themeModeSegments on the browser's Look. */
  private segments(): HTMLElement {
    const row = el('div', 'segments');
    const now = this.host.mode?.chosen() ?? 'glow-dark';
    for (const [id, label, glyph] of [
      ['glow-light', 'Light', 'sun'],
      ['glow-dark', 'Dark', 'moon'],
      ['system', 'System', 'circle-half'],
    ] as const) {
      const b = document.createElement('we-button');
      b.setAttribute('size', 'sm');
      b.setAttribute('variant', now === id ? 'soft' : 'ghost');
      b.setAttribute('aria-pressed', String(now === id));
      b.dataset.look = id;
      b.append(icon(glyph, ''));
      b.append(document.createTextNode(label));
      b.addEventListener('click', () => {
        this.host.mode?.choose(id);
        this.last = this.drawn = '';
        this.look();
      });
      row.append(b);
    }
    return row;
  }

  /** Whose theme a perspective shows, and what one needs to read comfortably: WE's own display choices, kept on this device. */
  private appearance(): Node[] {
    const prefs = display.get();
    /** A display choice is kept, then the page is drawn again. */
    const keep = (): void => {
      this.last = this.drawn = '';
      this.look();
    };
    const displayRow = (
      label: string,
      icon: string,
      hint: string,
      options: { value: string; label: string }[],
      now: string,
      send: (v: string) => void,
      divided: boolean,
    ) =>
      this.srow(label, {
        icon,
        divided,
        sub: hint,
        end: [this.selectEl(options, now, (v) => (send(v), keep()), label)],
      });
    return [
      this.card({
        title: 'Themes of perspectives',
        children: [
          this.srow('Let perspectives theme the whole window', {
            icon: 'planet',
            divided: false,
            sub: 'Off, a perspective themes its own content and the window keeps your theme. On, while you are in one with a theme of its own, the whole window wears it, the bar too. Your home and these pages keep yours.',
            end: [this.switchEl(display.themeScopeGlobal(), (v) => (display.setThemeScopeGlobal(v), this.host.redraw?.(), keep()), 'Let perspectives theme the whole window')],
          }),
          this.srow('Let templates bring their own theme', {
            icon: 'swatches',
            sub: 'On, switching to a template designed for a particular theme switches the look with it, and switching back restores what you had. Off, only you and the perspective decide the theme. A theme you pick for one always wins either way.',
            end: [this.switchEl(display.useTemplateTheme(), (v) => (display.setUseTemplateTheme(v), this.host.redraw?.(), keep()), 'Let templates bring their own theme')],
          }),
        ],
      }),
      this.card({
        title: 'Display',
        sub: 'What you need to read comfortably. These apply in every perspective, whatever its theme.',
        children: [
          displayRow(
            'Contrast',
            'circle-half',
            'More separates text, borders and controls from what is behind them.',
            [
              { label: 'Follow system', value: 'system' },
              { label: 'Standard', value: 'standard' },
              { label: 'More', value: 'more' },
            ],
            String(prefs.contrast ?? 'system'),
            (v) => display.set('contrast', v as 'standard' | 'more' | 'system'),
            false,
          ),
          this.srow('Recommended accessibility', {
            icon: 'person-simple',
            sub: 'Hold every theme to the recommended contrast, and underline links in running text, even in a theme designed otherwise.',
            end: [
              this.switchEl(
                prefs.recommendedAccessibility === true || prefs.contrast === 'more',
                (v) => (display.set('recommendedAccessibility', v), keep()),
                'Recommended accessibility',
                prefs.contrast === 'more',
              ),
            ],
          }),
          displayRow(
            'Text size',
            'text-aa',
            'Larger or smaller than the theme sets it.',
            [
              { label: '90%', value: '0.9' },
              { label: '100%', value: '1' },
              { label: '115%', value: '1.15' },
              { label: '130%', value: '1.3' },
              { label: '150%', value: '1.5' },
            ],
            String(prefs.textSize ?? '1'),
            (v) => display.set('textSize', Number(v)),
            true,
          ),
          displayRow(
            'Density',
            'rows',
            'How much room things take.',
            [
              { label: 'Compact', value: 'compact' },
              { label: 'Normal', value: 'normal' },
              { label: 'Roomy', value: 'roomy' },
            ],
            String(prefs.density ?? 'normal'),
            (v) => display.set('density', v as 'compact' | 'normal' | 'roomy'),
            true,
          ),
          displayRow(
            'Motion',
            'wind',
            'Reduced stops transitions and animations.',
            [
              { label: 'Follow system', value: 'system' },
              { label: 'Full', value: 'full' },
              { label: 'Reduced', value: 'reduced' },
            ],
            String(prefs.motion ?? 'system'),
            (v) => display.set('motion', v as 'full' | 'reduced' | 'system'),
            true,
          ),
        ],
      }),
    ];
  }

  /** Camera & microphone: what calls capture with on this computer. */
  private sound(): Node[] {
    const out: Node[] = [];
    const sound = this.noun('Sound');
    if (sound) {
      const w = this.words.toLowerCase();
      const all = this.records(sound.source, 'Sound');
      const rows: Node[] = [];
      // Microphone and camera stand open: there is no list of them to choose from first.
      if (all.length) for (const r of all.filter((r) => !w || titleOf(r).toLowerCase().includes(w))) rows.push(...this.thing(`${sound.source}|${coded(String(r[1]))}`));
      else {
        const id = this.idOf(sound.source, 'Sound');
        rows.push(...this.fields(id, [], this.words));
        if (!w) rows.push(...this.deedButtons(id));
      }
      if (rows.length || !w) {
        out.push(this.card({ name: 'Sound', title: 'Camera and microphone', sub: 'What calls take you with, on this device.', children: rows }));
      }
    }
    return out;
  }

  /** Backup: two different files, each named for what it holds. */
  private backup(): Node[] {
    const out: Node[] = [];
    // The data layer writes your data and nothing else — no keys, no recovery phrase; the machine writes a sealed copy
    // of everything, keys and all, for a restore or a move. Its deeds are found by name, so the row can not bind to a
    // file that holds more than it says.
    const data = this.noun('Data');
    const ddeeds = data ? this.deedsOf(data.source, 'Data') : [];
    const copies = this.noun('Copy');
    const cdeeds = copies ? this.deedsOf(copies.source, 'Copy') : [];
    const exportDeed = ddeeds.find((d) => d.id.endsWith('/!export'));
    const importDeed = ddeeds.find((d) => d.id.endsWith('/!import'));
    const saveCopy = cdeeds.find((d) => d.id.endsWith('/!save'));
    const bringCopy = cdeeds.find((d) => d.id.endsWith('/!bring'));
    // Where a row's deed is not offered here, its line says where it is.
    const files = (deed: unknown) => (deed ? '' : ' Not on this host: it is done on one that can write files.');
    const inApp = (deed: unknown) => (deed ? '' : ' Done in the Coasys Browser app, for the host it runs itself.');
    out.push(
      this.card({
        name: 'Data',
        title: 'Backup',
        sub: 'Two different files, written only when you ask for them.',
        children: [
          this.srow('Your data as a file', {
            icon: 'archive',
            divided: false,
            sub: `The data layer writes what it holds into one file, as text another host can read. It does not hold your keys or your recovery phrase.${files(exportDeed)}`,
            end: exportDeed ? [this.askBtn('Export…', exportDeed, { icon: 'export' })] : [],
          }),
          this.srow('Read a data file back in', {
            icon: 'upload-simple',
            sub: `What is in the file comes beside what is here. Only take a file you wrote yourself.${files(importDeed)}`,
            end: importDeed ? [this.askBtn('Choose file…', importDeed)] : [],
          }),
          this.srow('A sealed copy of everything', {
            icon: 'key',
            sub: `Written by the machine: your agent with its keys, your perspectives and your settings, in one file sealed with a password you give it. The only way to have this agent on another computer, or again after the disk broke.${inApp(saveCopy)}`,
            end: saveCopy ? [this.askBtn('Save a copy…', saveCopy, { icon: 'export' })] : [],
          }),
          this.srow('Put a sealed copy back', {
            icon: 'upload-simple',
            sub: `The copy replaces what is here now; what is here now is kept in a folder beside.${inApp(bringCopy)}`,
            end: bringCopy ? [this.askBtn('Choose file…', bringCopy)] : [],
          }),
        ],
      }),
    );
    return out;
  }
  /** The models the host has, and where they run. */
  private models(): Node[] {
    const out: Node[] = [];
    const host = el('div', 'we-ai-setup');
    out.push(host);
    const source = this.sources.find(source => this.host.open(source, 'AiSetup'));
    const settings = source ? { source } : undefined;
    if (settings) {
      // The prompts are read when somebody looks: here one does, and “remove” is on the one that is read.
      this.host.open(settings.source, 'Prompt');
      const address = this.records(settings.source, 'AiSetup')[0]?.[1] ?? 'AiSetup/-';
      if (address) this.views.set('AiSetup', this.host.mount('node/ai-setup', settings.source, String(address), host, route => {
        const [address_, action, detectedUrl, detectedKind] = route.split('|');
        const noun = address_.split('/')[0];
        if (!['AiSetup', 'Model', 'Endpoint', 'LocalAi', 'Prompt'].includes(noun) || !action) return;
        const at = ['LocalAi', 'AiSetup'].includes(noun) ? this.idOf(settings.source, noun) : `${settings.source}|${coded(address_)}`;
        const deeds = this.world.deeds(at);
        const deed = deeds.find(d => d.id.endsWith(`/!${action}`)) ?? (noun === 'LocalAi' && action === 'install' ? deeds.find(d => d.id.endsWith('/!choose')) : undefined);
        if (!deed) { host.after(el('p', 'note', 'This action is not available for this connection.')); return; }
        if (noun === 'Endpoint' && action === 'add' && detectedUrl) {
          const service = ['ollama', 'llama-server', 'vllm', 'anthropic', 'openai'].includes(detectedKind) ? detectedKind : 'custom';
          this.ask({ ...deed, now: { ...deed.now, baseUrl: detectedUrl, service, protocol: detectedKind } }, host);
          return;
        }
        if (!deed.params.length && !deed.confirm && !deed.secret) this.send(deed, {});
        else this.ask(action === 'settingsEdit' ? { ...deed, fresh: true } : deed, host);
      }));
      else host.textContent = 'Loading AI settings…';
    } else host.textContent = !this.noun('App') && !this.noun('Profile') ? 'Connect to your host to set up AI.' : this.host.noAi?.() ?? 'This connection may not use the AI of your host.';
    return out;
  }
  /** The apps that act as you, with what each may do. */
  private connected(): Node[] {
    const apps = this.noun('App');
    if (!apps) return [];
    const box = el('div', 'we-connected-apps');
    box.dataset.card = 'App';
    this.views.set('App', this.host.mount('node/connected-apps', apps.source, 'ConnectedApps/-', box, route => {
      const split = route.lastIndexOf('|');
      if (!route.startsWith('App/') || split < 5) return;
      const id = `${apps.source}|${coded(route.slice(0, split))}`;
      const deed = this.world.deeds(id).find(d => d.id === `${id}/!${route.slice(split + 1)}`);
      if (deed) this.ask(deed, box);
    }));
    return [box];
  }

  // ─── one noun ───────────────────────────────────────
  /** A noun: the view it has of its own, its fields, or the records it lists. */
  private body({ source, name }: Noun): Node[] {
    const d = this.world.about(source, name);
    const tree = this.host.open(source, name);
    if (!d || !tree) return [el('p', 'for', 'loading')];
    const out: Node[] = [];
    // The views for things of a host are those that came with this browser, and only for one's own host.
    const foreign = this.world.foreign(source);
    if (foreign) out.push(el('p', 'note', 'This is not your host: it can only be read here.'));
    const why = waiting(tree);
    const view = !foreign ? this.host.view(name) : undefined;
    const records = tree[3].filter((r) => r[0] === 'RECORD');
    if (view && records.length) {
      const b = el('button', 'link', this.plain.has(name) ? 'As its own view' : 'As a plain list');
      b.type = 'button';
      b.dataset.plain = name;
      b.onclick = () => (this.plain.has(name) ? this.plain.delete(name) : this.plain.add(name), this.look());
      out.push(b);
    }
    if (why) out.push(el('p', why === 'loading' ? 'for' : 'note', why === 'loading' ? 'loading' : `${why}.`));
    if (view && records.length && !this.plain.has(name)) {
      const box = el('div', 'own');
      this.views.set(name, this.host.mount(view, source, String(records[0]![1]), box, (to) => this.to(to)));
      return [...out, box, ...this.deedButtons(`${source}|${coded(String(records[0]![1]))}`), ...this.said(records[0]!)];
    }
    const one = this.world.about(source, '')?.inside.find((i) => i.name === name)?.one;
    if (d.kind !== 'GROUP') out.push(...this.thing(`${source}|${coded(name)}`));
    else if (one) for (const r of records) out.push(...this.thing(`${source}|${coded(String(r[1]))}`));
    else {
      out.push(...this.deedButtons(`${source}|${coded(name)}`), ...this.said(tree));
      // The only one there is stands open, until somebody shuts it.
      const only = records.length === 1 ? String(records[0]![1]) : '';
      if (only && !this.met.has(only)) this.met.add(only), this.opened.add(only);
      for (const r of records) out.push(this.recordRow(source, r));
      if (!records.length && !why) out.push(el('p', 'for', 'There is none.'));
    }
    if (d.kept) out.push(el('p', 'for', `The rules are kept by ${this.world.panel(`${source}|`)?.kept?.who ?? d.kept.by}. ${d.kept.what}`));
    const missing = (d.each ?? d).missing;
    if (missing.length) out.push(el('p', 'for', `Not said here: ${missing.join('; ')}.`));
    return out;
  }

  // ─── WE's pieces, in the browser's DOM ─────────────────────────────────────
  /** A card of an area: on the surface, bordered, with its head when it has a title. */
  private card(opts: { name?: string; title?: string; sub?: string; action?: Node; children?: Node[] }): HTMLElement {
    const card = el('section', 'card');
    if (opts.name) card.dataset.card = opts.name;
    if (opts.title !== undefined || opts.action) {
      const head = el('div', 'chead');
      const words = el('div', 'cwords');
      const top = el('div', 'ctitle');
      if (opts.title) top.append(el('h3', '', opts.title));
      words.append(top);
      if (opts.sub) words.append(el('p', 'csub', opts.sub));
      head.append(words);
      if (opts.action) head.append(opts.action);
      card.append(head);
    }
    card.append(...(opts.children ?? []));
    return card;
  }
  /** A small badge in its tone: "Built in", "Ready", "Running". */
  private pill(label: string, opts: { icon?: string; tone?: string } = {}): HTMLElement {
    const b = document.createElement('we-badge');
    b.setAttribute('size', 'xs');
    if (opts.tone) b.setAttribute('tone', opts.tone);
    if (opts.icon) b.append(icon(opts.icon, ''));
    b.append(document.createTextNode(label));
    return b;
  }
  /** A glyph on a soft square, leading a row. */
  private tile(name: string, tone = '', size = 'sm'): HTMLElement {
    const t = document.createElement('we-icon-tile');
    t.setAttribute('name', iconName(name));
    t.setAttribute('size', size);
    if (tone) t.setAttribute('tone', tone);
    return t;
  }
  /** A small button for a row or a card's head: outlined unless variant says otherwise. */
  private sbtn(label: string, onClick: () => void, opts: { icon?: string; variant?: string; tone?: string } = {}): HTMLElement {
    const b = document.createElement('we-button');
    b.setAttribute('variant', opts.variant ?? 'outline');
    b.setAttribute('size', 'sm');
    if (opts.tone) b.setAttribute('tone', opts.tone);
    if (opts.icon) b.append(icon(opts.icon, ''));
    b.append(document.createTextNode(label));
    b.addEventListener('click', onClick);
    return b;
  }
  /** A switch of a row's end: what the field is now, sent when it moves. */
  private switchEl(on: boolean, send: (value: boolean) => void, label = '', off = false): HTMLElement {
    const s = document.createElement('we-switch');
    (s as HTMLElement & { checked: boolean }).checked = on;
    if (off) s.setAttribute('disabled', '');
    if (label) s.setAttribute('label', label);
    s.addEventListener('change', (e) => send((e as CustomEvent).detail === true));
    return s;
  }
  /** A pick of a row's end: the field's own options, sent when one is chosen. */
  private selectEl(options: { value: string; label: string }[], value: string, send: (value: string) => void, label = ''): HTMLElement {
    const s = document.createElement('we-select') as HTMLElement & { options: { value: string; label: string }[] };
    s.setAttribute('size', 'sm');
    if (label) s.setAttribute('label', label);
    s.options = options;
    s.setAttribute('value', value);
    s.addEventListener('change', (e) => send(String((e as CustomEvent).detail)));
    return s;
  }
  /** Send a field write or a deed straight, no form. The page is drawn again, so that a control shows what holds; a refusal is drawn with it. */
  private send(ask: Ask, values: Record<string, unknown>, _by?: HTMLElement): void {
    const no = ask.send(values);
    if (no) this.refused.set(ask.id, { title: ask.title, no });
    else this.refused.delete(ask.id);
    this.last = this.drawn = '';
    this.look();
  }
  /** A refusal of what has no row that says it, a deed's, stands above everything. */
  private unsaid(): void {
    const said = new Set([...this.main.querySelectorAll<HTMLElement>('[data-refused]')].map((e) => e.dataset.refused));
    for (const [id, { title, no }] of this.refused) if (!said.has(id)) this.main.prepend(this.refusal(id, `${title}: ${no}`));
  }
  private refusal(id: string, text: string): HTMLElement {
    const e = el('span', 'note refused', text);
    e.dataset.refused = id;
    e.setAttribute('role', 'alert');
    return e;
  }
  /** A button that asks once inside its own row's end before it does the thing. */
  private sureBtn(label: string, run: () => void, opts: { icon?: string; tone?: string; confirm?: string } = {}): HTMLElement {
    const b = this.sbtn(label, () => {
      const end = b.parentElement;
      if (!end) return;
      const yes = this.sbtn(label, run, { tone: 'danger' });
      const stay = this.sbtn('Stay', () => end.replaceChildren(b));
      end.replaceChildren(el('span', 'note', opts.confirm ?? `${label}?`), yes, stay);
    }, opts);
    return b;
  }
  /** A row of a settings card: its tile, its name and the line under it, and what ends it. */
  private srow(name: string, opts: { icon?: string; sub?: string; end?: Node[]; divided?: boolean } = {}): HTMLElement {
    const row = el('div', 'srow');
    if (opts.divided !== false) row.classList.add('divided');
    if (opts.icon) row.append(this.tile(opts.icon));
    const body = el('div', 'sbody');
    body.append(el('span', 'sname', name));
    if (opts.sub) body.append(el('span', 'ssub', opts.sub));
    row.append(body);
    const end = el('div', 'send');
    if (opts.end?.length) end.append(...opts.end);
    row.append(end);
    return row;
  }
  /** A field as a row: its name and what it is for, and its value or control at the end. */
  private fieldRow(f: About['fields'][0]): Node {
    const row = el('div', 'srow');
    row.classList.add('divided');
    const body = el('div', 'sbody');
    const head = el('div', 'stop');
    head.append(el('span', 'sname', f.label));
    if (f.restart) head.append(el('span', 'tag', 'needs restart'));
    if (f.secret) head.append(el('span', 'tag', 'asks each time'));
    body.append(head);
    if (f.whatFor) body.append(el('span', 'ssub', f.whatFor));
    if (f.note) body.append(el('span', 'note', f.note));
    const no = this.refused.get(f.id);
    if (no) body.append(this.refusal(f.id, no.no));
    row.append(body);
    const end = el('div', 'send');
    if (f.write) {
      const ask = this.world.ask([f.id]);
      const p = ask?.params[0];
      const now = ask?.now[f.name];
      if (ask && p?.type === 'boolean') {
        end.append(this.switchEl(now === true || now === 'true' || now === 'yes', (v) => this.send(ask, { [f.name]: v }, end), p.label));
      } else if (ask && p?.options?.length) {
        end.append(this.selectEl(p.options, String(now ?? ''), (v) => this.send(ask, { [f.name]: v }, end), p.label));
      } else {
        const b = el('button', 'value', f.value || 'not set');
        if (!f.value) b.classList.add('none');
        if (f.type === 'picture' && /^data:image\//i.test(f.value)) {
          const img = el('img', 'pic');
          img.src = f.value;
          img.alt = f.label;
          b.replaceChildren(img);
        }
        b.type = 'button';
        b.title = 'Change it';
        b.onclick = () => this.write(f.id, row);
        end.append(b);
      }
    } else {
      const v = el('span', 'value', f.value || 'not set');
      if (!f.value) v.classList.add('none');
      if (f.type === 'picture' && /^data:image\//i.test(f.value)) {
        const img = el('img', 'pic');
        img.src = f.value;
        img.alt = f.label;
        v.replaceChildren(img);
      }
      end.append(v);
    }
    row.append(end);
    return row;
  }
  /** A noun's fields as rows, its lines fields as log boxes. `words` filters when somebody asked. */
  private fields(id: string, skip: string[] = [], words = ''): Node[] {
    const p = this.world.panel(id);
    if (!p) return [];
    const out: Node[] = [];
    const w = words.toLowerCase();
    for (const f of p.fields) {
      if (skip.includes(f.name) || (w && !`${f.label} ${f.whatFor} ${f.section}`.toLowerCase().includes(w))) continue;
      if (f.type === 'lines') {
        const l = new Lines();
        this.lines.set(`${id}/.${f.name}`, l);
        out.push(el('span', 'sname', f.label), l.el);
      } else out.push(this.fieldRow(f));
    }
    return out;
  }
  /** What the description says it does not say. */
  private missing(name: string): Node[] {
    const d = this.noun(name) && this.world.about(this.noun(name)!.source, name);
    const missing = d ? (d.each ?? d).missing : [];
    return missing.length ? [el('p', 'for', `Not said here: ${missing.join('; ')}.`)] : [];
  }
  /** What can be done with a thing, as small outlined buttons; what it needs is asked under the box. */
  private deedButtons(id: string, opts: { keep?: (a: Ask) => boolean } = {}): Node[] {
    const row = el('div', 'deeds');
    for (const act of this.world.deeds(id)) {
      if (opts.keep && !opts.keep(act)) continue;
      const b = this.sbtn(act.title, () => {
        const box = el('div', 'edit');
        row.after(box);
        this.host.ask(act, box, () => (box.remove(), (this.last = this.drawn = ''), this.look()));
      }, { tone: act.danger ? 'danger' : undefined });
      b.dataset.act = act.title;
      row.append(b);
    }
    const note = this.world.noteOf(id);
    if (note) row.append(el('span', 'note', note));
    return row.childElementCount ? [row] : [];
  }
  /** A record of a group, folded open on press: its fields and what can be done with it. */
  private recordRow(source: string, r: Tree): HTMLElement {
    const box = el('details', 'thing');
    box.append(el('summary', '', clip(titleOf(r), 120)));
    box.open = this.opened.has(String(r[1]));
    box.addEventListener('toggle', () => (box.open ? this.opened.add(String(r[1])) : box.isConnected && this.opened.delete(String(r[1])), box.open && box.childElementCount === 1) && box.append(...this.thing(`${source}|${coded(String(r[1]))}`)));
    return box;
  }
  /** Open an action's question under the node given. */
  private ask(act: Ask, near: HTMLElement): void {
    const box = el('div', 'edit');
    near.after(box);
    this.host.ask(act, box, () => (box.remove(), (this.last = this.drawn = ''), this.look()));
    // What asks may stand far from what was pressed, under a whole view: it is brought to where one looks.
    box.scrollIntoView({ block: 'nearest' });
  }
  /** A small button that opens an action's question right under itself. */
  private askBtn(label: string, act: Ask, opts: { icon?: string; variant?: string; tone?: string } = {}): HTMLElement {
    const b = this.sbtn(label, () => this.ask(act, b), opts);
    return b;
  }

  private write(field: string, row: HTMLElement): void {
    const box = el('div', 'edit');
    row.after(box);
    row.classList.add('writing');
    this.host.ask(this.world.ask([field]), box, () => (box.remove(), row.classList.remove('writing'), (this.last = this.drawn = ''), this.look()));
  }

  /** One thing: its fields by section, then what can be done with it. */
  private thing(id: string): Node[] {
    const p = this.world.panel(id);
    if (!p) return [];
    const by = new Map<string, About['fields']>();
    const out: Node[] = [];
    const many = p.fields.length > 12;
    const w = this.words.toLowerCase();
    if (many) {
      const find = el('input', 'find');
      find.placeholder = 'Find a setting';
      find.value = this.words;
      find.setAttribute('aria-label', 'Find');
      find.oninput = () => { this.words = find.value; this.last = this.drawn = ''; this.look(); this.main.querySelector<HTMLInputElement>('.find')?.focus(); };
      out.push(find);
    }
    for (const f of p.fields) if (!w || `${f.label} ${f.whatFor} ${f.section}`.toLowerCase().includes(w)) by.set(f.section, [...(by.get(f.section) ?? []), f]);
    for (const [section, fields] of [...by].sort(([a], [b]) => a.localeCompare(b))) {
      if (section) out.push(el('h4', 'subhead', section));
      for (const f of fields) {
        if (f.type === 'lines') {
          const l = new Lines();
          this.lines.set(`${id}/.${f.name}`, l);
          out.push(el('span', 'sname', f.label), l.el);
        } else out.push(this.fieldRow(f));
      }
    }
    const it = this.world.at(id)?.tree;
    return [...out, ...this.deedButtons(id), ...(it ? this.said(it) : [])];
  }
  /** What came of the last thing that was done here, when it has words. */
  private said(t: Tree): Node[] {
    const result = part(t, 'LAST') && textOf(part(t, 'LAST')!, 'RESULT');
    if (!result) return [];
    const p = el('p', 'result', result);
    p.setAttribute('role', 'status');
    // A link in it is there to be given away.
    const link = /\bhttps?:\/\/\S+/.exec(result)?.[0];
    if (!link) return [p];
    const copy = el('button', 'link', 'Copy the link');
    copy.type = 'button';
    copy.dataset.copy = link;
    copy.onclick = () => void navigator.clipboard?.writeText(link).then(() => (copy.textContent = 'Copied'));
    const open = el('button', 'link', 'Open it');
    open.type = 'button';
    open.dataset.open = link;
    open.onclick = () => void window.open(link, '_blank', 'noopener');
    return [p, copy, open];
  }
}
const coded = (a: string): string => a.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
/** A tree without its long lists of text: they are drawn by themselves. */
const strip = (t: Tree): Tree => [t[0], t[1], t[2], t[3].length > 20 && t[3].every((c) => c[0] === 'VALUE') ? [] : t[3].map(strip)];
