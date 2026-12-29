/**
 * What the browser itself says around a level, the same in every place: the horizon (whose place this is), the rail (how
 * things stand), the line at the top (what came, what Tidy up would do), the hints, and what is mine. None
 * of it knows a certain place, and no view can draw over it.
 */
import { SHOWN } from './arrange';
import { EXAMPLES, type Levels, split } from './levels';
import { tintOf } from './look';
import { el } from './panel';
import type { Plane } from './plane';
import { type Look, LOOKS } from './theme';
import { textOf } from './tree';

const svg = (d: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  private: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/>'),
  shared: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3.2 3.2 0 0 1 0 5.8M18 14c2 .8 3 2.700 3 5"/>'),
  read: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.800"/>'),
  grow: svg('<circle cx="12" cy="12" r="3"/><circle cx="5" cy="6" r="1.800"/><circle cx="19" cy="6" r="1.800"/><circle cx="5" cy="18" r="1.800"/><circle cx="19" cy="18" r="1.800"/><path d="M6.500 7.200 9.700 10M17.500 7.200 14.300 10M6.500 16.800 9.700 14M17.500 16.800 14.300 14"/>'),
  tree: svg('<rect x="3" y="9.500" width="5" height="5" rx="1"/><rect x="15" y="4" width="5" height="5" rx="1"/><rect x="15" y="15" width="5" height="5" rx="1"/><path d="M8 12h4M15 6.500h-3v11h3"/>'),
  free: svg('<path d="M3 16c3-9 6 3 9-4s5-6 9-5"/>'),
  map: svg('<circle cx="12" cy="12" r="3.4"/><circle cx="12" cy="12" r="8.600" stroke-dasharray="2.600 3.400"/><circle cx="5" cy="7" r="1.500"/><circle cx="19.500" cy="9" r="1.500"/><circle cx="10" cy="20.300" r="1.500"/>'),
  tidy: svg('<path d="M4 6h16M7 12h10M10 18h4"/>'),
};

/** Whose place it is: a line under the bar in its colour, and a word. */
export class Horizon {
  readonly el = el('div', 'horizon');
  private shown = '';
  constructor(private world: Levels, private plane: Plane) {
    this.el.append(el('i'), el('b'));
  }
  look(on: boolean): void {
    const { source } = split(this.plane.current);
    const home = `${source}|`;
    const top = on && this.plane.current !== this.world.root && this.plane.current !== EXAMPLES && home !== this.world.node ? this.world.at(home)?.tree : undefined;
    const kind = !top || !['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(top[0]) ? '' : top[0] === 'PERSPECTIVE' ? 'private' : this.world.readOnly(home) ? 'read' : 'shared';
    const label = kind ? this.world.label(home) : undefined;
    const people = label?.faces?.length ?? 0;
    // A place of my own says where it is kept: on a host it is with somebody else.
    const kept = this.world.carrier();
    const text = { private: !kept || (!kept.here && !kept.host) ? 'Only me' : `Only me · on ${kept.here ? 'this computer' : kept.host}`, read: 'Read only', shared: people > 1 ? `Shared · ${people} people` : 'Shared', '': '' }[kind]!;
    this.el.hidden = !kind;
    // A view that fills the place has its own words at the top.
    this.el.toggleAttribute('data-view', this.world.hasContent(this.plane.current));
    const now = `${kind} ${text} ${label?.hue}`;
    if (now === this.shown) return;
    this.shown = now;
    this.el.dataset.kind = kind;
    this.el.dataset.tint = label ? tintOf(label.hue) : '';
    const b = this.el.querySelector('b')!;
    b.innerHTML = kind ? ICONS[kind as 'private'] : '';
    b.append(text);
  }
}

const press = (text: string, run: () => void, cls = '', icon = ''): HTMLButtonElement => {
  const b = el('button', cls);
  b.type = 'button';
  b.innerHTML = icon;
  b.append(text);
  b.onclick = run;
  return b;
};

/** At the left edge: how the things of a level stand, and Tidy up. Only where there is something to arrange. */
export class Rail {
  readonly el = el('div', 'rail');
  /** The line at the top. */
  readonly line = el('div', 'saybar');
  private shown = '';
  private told = '';
  /** What is thought about, and what was done and can be undone. */
  private plan?: { id: string; all: boolean };
  private done?: { id: string; moved: number; timer: number };
  constructor(private world: Levels, private plane: Plane) {
    this.el.setAttribute('aria-label', 'How things stand here');
    this.line.setAttribute('role', 'status');
    world.planned = () => (this.plan?.id === plane.current ? world.plan(this.plan.id, this.plan.all).moves : []);
  }
  /** Shows what it would do, and does nothing yet. */
  think(all = false): void {
    this.done = undefined;
    const id = this.plane.current;
    this.plan = { id, all };
    this.plane.sync();
    this.look(true);
  }
  look(on: boolean): void {
    const id = this.plane.current;
    const it = on ? this.world.arrangement(id) : undefined;
    if (this.plan && this.plan.id !== id) this.plan = undefined;
    if (this.done && this.done.id !== id) this.done = undefined;
    // Only where some things belong to others there are ways to lay them out.
    this.el.hidden = !it || it.things < 2 || !it.ties;
    const now = JSON.stringify(it && [id, it.mode, it.only, it.size, it.map]);
    if (now !== this.shown) {
      this.shown = now;
      this.el.replaceChildren();
      if (it) {
        this.el.append(el('h4', '', 'Arrange'));
        for (const m of SHOWN) {
          // A map is of things that belong to each other by one field.
          if (m === 'map' && !it.map) continue;
          const b = press({ grow: 'Grow', tree: 'Tree', free: 'Free', map: 'Map' }[m], () => this.plane.ease(() => this.world.setArrange(id, { MODE: m })), it.mode === m ? 'on' : '', ICONS[m]);
          b.dataset.mode = m;
          b.setAttribute('aria-pressed', String(it.mode === m));
          this.el.append(b);
        }
        const say = (what: string, value: string) => { const e = el('span', 'v', what); e.append(el('b', '', value)); return e; };
        this.el.append(el('hr'), ...(it.size && it.mode !== 'map' ? [say('Size', it.size === 'count' ? 'by what is inside' : `by ${it.size}`)] : []), say('For', it.only ? 'only me' : 'everybody'), el('hr'));
        if (it.mode === 'map') return void this.say(on);
        const tidy = press('Tidy up', () => this.think(), '', ICONS.tidy);
        tidy.dataset.tidy = 'yes';
        this.el.append(tidy);
      }
    }
    this.say(on);
  }
  private say(on: boolean): void {
    const id = this.plane.current;
    const news = on ? this.world.news(id) : 0;
    const { folded, waits, loose } = on ? this.world.left(id) : { folded: 0, waits: 0, loose: 0 };
    const plan = this.plan && this.world.plan(id, this.plan.all);
    const now = JSON.stringify([id, plan && [plan.moves.length, plan.of, plan.pinned, this.plan!.all], this.done?.moved, news, folded, waits, loose]);
    if (now === this.told) return;
    this.told = now;
    this.line.className = `saybar${plan ? ' plan' : ''}`;
    const over = () => { this.plan = undefined; this.plane.sync(); this.look(true); };
    const things = (n: number) => `${n} thing${n === 1 ? '' : 's'}`;
    if (plan) {
      const n = plan.moves.length;
      const stay = plan.pinned && !this.plan!.all ? ` ${plan.pinned} placed by hand stay${plan.pinned === 1 ? 's' : ''}.` : '';
      this.line.replaceChildren(el('span', '', n ? `Tidy up would move ${n} of ${things(plan.of)}.${stay}` : `Everything is in its place.${stay}`), ...(n ? [press('Do it', () => { const { all } = this.plan!; this.plan = undefined; this.plane.ease(() => this.world.tidy(id, all)); this.done = { id, moved: n, timer: window.setTimeout(() => { this.done = undefined; this.look(true); }, 12_000) }; this.look(true); }, 'pri')] : []),
        ...(plan.pinned && !this.plan!.all && this.world.arrangement(id)?.only ? [press('Also what was placed by hand', () => this.think(true))] : []), press(n ? 'No' : 'Good', over));
    } else if (this.done) this.line.replaceChildren(el('span', '', `Tidied: ${this.done.moved} moved.`), press('Undo', () => { clearTimeout(this.done?.timer); this.done = undefined; this.plane.ease(() => this.world.untidy(id)); this.look(true); }));
    else if (news) this.line.replaceChildren(el('span', '', `${news} came in while you were away`), press('Show them', () => this.world.showNews(id, true), 'pri'), press('Fine', () => this.world.showNews(id, false)));
    else this.line.replaceChildren(...(folded || waits || loose ? [el('span', 'quiet', [loose ? `${loose} not placed yet, at the lower edge: drag them where they belong` : '', folded ? `${folded} more have no room here` : '', waits ? `${waits} wait${waits === 1 ? 's' : ''} for what ${waits === 1 ? 'it belongs' : 'they belong'} to` : ''].filter(Boolean).join(' · '))] : []));
    this.line.hidden = !this.line.childElementCount;
  }
}

/** Three keys at a time, each gone when it was used once. */
export class Hints {
  readonly el = el('div', 'hints');
  private used = new Set(JSON.parse(localStorage.getItem('hints-used') ?? '[]') as string[]);
  use(what: string): void {
    if (this.used.has(what)) return;
    this.used.add(what);
    localStorage.setItem('hints-used', JSON.stringify([...this.used]));
  }
  look(home: boolean, on: boolean): void {
    const all: [string, string, string][] = home ? [['in', 'Press', 'light a perspective, again to open it'], ['move', 'Drag', 'nearer or further']] : [['kids', 'Space', 'beside / inside'], ['turn', 'Y', 'turn'], ['out', 'Esc', 'go out']];
    const list = on ? all.filter(([k]) => !this.used.has(k)) : [];
    this.el.hidden = !list.length;
    this.el.replaceChildren(...list.map(([, key, what]) => { const s = el('span'); s.append(el('kbd', '', key), ` ${what}`); return s; }));
  }
}

/** Behind my face: who I am here, how the browser looks, and the ways to my profile, my host, all settings and the connection. */
export class Mine {
  readonly el = el('dialog', 'mine');
  constructor(private look: Look, private who: () => { name: string; did: string; node: string; picture?: string; canPicture?: boolean }, private ways: { text: string; run: () => void; /** Shown only then. */ when?: () => boolean }[], private profile: (then?: 'picture') => void) {
    this.el.setAttribute('aria-label', 'Me and this app');
    this.el.onclick = (e) => e.target === this.el && this.el.close();
    look.heard.add(() => this.el.open && this.draw());
  }
  private app = false;
  /** `app`: only how it looks and works, and nothing of me. */
  open(app = false): void {
    this.app = app;
    this.draw();
    this.el.showModal();
  }
  private draw(): void {
    const { name, did, node, picture, canPicture } = this.who();
    const seg = el('div', 'seg');
    for (const l of LOOKS) {
      const b = press(l.label, () => this.look.choose(l.id));
      b.dataset.look = l.id;
      b.setAttribute('aria-pressed', String(this.look.chosen === l.id));
      seg.append(b);
    }
    const id = el('p', 'mono', did || 'Nobody is signed in');
    // Who one is here, with the picture large, and the ways to that.
    const face = document.createElement('we-avatar');
    if (picture) face.setAttribute('image', picture);
    face.setAttribute('initials', name);
    face.setAttribute('hash', did || 'me');
    const acts = el('div', 'acts');
    const to = (label: string, then?: 'picture') => { const b = press(label, () => (this.el.close(), this.profile(then))); b.dataset.way = label.toLowerCase(); return b; };
    acts.append(to('Your profile'), ...(canPicture ? [to('Change picture', 'picture')] : []));
    const mine = el('div');
    mine.append(el('h2', '', name), acts);
    const top = el('div', 'who');
    top.append(face, mine);
    const about = [top, id, el('p', 'for', node ? `Signed in at ${node}` : 'Not connected to a host. Your perspectives are there once you connect.')];
    const ways = this.ways.filter((w) => (w.when?.() ?? true) && ((node && !this.app) || !w.text.startsWith('My '))).map((w) => { const b = press(node || w.text !== 'Connection' ? w.text : 'Connect', () => (this.el.close(), w.run())); b.dataset.way = w.text.toLowerCase(); return b; });
    this.el.replaceChildren(...(this.app ? [el('h2', '', 'This app')] : about), el('h3', '', 'How the browser looks'), seg, ...ways, press('Close', () => this.el.close(), 'shut'));
  }
}

export const nameOf = (t: Parameters<typeof textOf>[0] | null | undefined): string | undefined => (t ? textOf(t, 'NAME') : undefined);
