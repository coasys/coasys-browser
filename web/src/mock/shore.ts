/**
 * The second mock-up: the home begins with me, and the shore moves. `?mock=me`, only in the build for the checks; the first round is
 * behind `&layout=a|b`, and Shift + B goes to its layout B. What is mine is one piece of land with the green line as its upper edge.
 *
 *   home      I stand on the line, my device beside me; the land is the one the page draws
 *   out       in a shared place: the land has gone down, I am small at the upper right with my device as a sign
 *   mine      in a place of my own: the land has come up and is the ground of it, the line has gone out at the top
 *   glance    over any place: the land comes up a third
 *   full      all of my side; what I was in stays as a strip above the line
 *
 * More for the pictures: `still` (nothing moves), `many=32`, `call`, `away` (the host does not answer).
 */
import './me.css';
import './shore.css';
import { icon } from '../icon';
import { type Home, sigil, SIGNS } from '../home';
import { boxOf, lineAt, reserved, type Shore } from '../land';
import { tintOf } from '../look';
import { el } from '../panel';
import type { Plane } from '../plane';
import type { Look } from '../theme';
import type { Shown } from '../world';
import { LAPTOP, many, ME, nodeTree, type Place, PLACES, treeOf } from './data';
import { mocked } from './hook';
import { pill } from './inside';
import { type Can, inner, onPhone, type Opened } from './mine';

interface Page { app: HTMLElement; stage: HTMLElement; plane: Plane; world: Shown; home: Home; look: Look; say(t: string): void; tell(): void; nav(): number; phone(): boolean }
type Base = 'home' | 'out' | 'mine';
type Lift = '' | 'glance' | 'full';
type Dev = 'host' | 'laptop' | 'phone' | 'browser';
interface Spot { x: number; y: number; d: number; words?: 'under' | 'right'; w?: number; off?: boolean }

/** The way into a place, in ms: longer than the 460 of today, for more is to be followed with the eyes. */
const WAY = 820;
/** So long the pointer has to rest at the upper right before the land comes up, and so long it may be away from both. */
const REST = 320;
const GRACE = 650;
/** How far below the top of the piece of land its line is, at the edges. */
const EDGE = 60;

export function mockShore({ stage, plane, world, home, look, say, tell, nav, phone }: Page): void {
  const q = new URLSearchParams(location.search);
  const root = document.documentElement;
  const all = [...PLACES, ...many(Number(q.get('many') ?? 0))];
  const own = all.filter((p) => !p.people);
  const asleep = LAPTOP.filter((p) => !p.people);
  const away = q.has('away');
  root.dataset.mock = 'me';
  root.dataset.shore = '';
  root.style.setProperty('--me-pic', `url("${ME.picture}")`);
  root.style.setProperty('--gap', '0px');
  root.style.setProperty('--reach', '99999px');
  root.style.setProperty('--way', `${WAY}ms`);
  root.toggleAttribute('data-still', q.has('still'));
  root.toggleAttribute('data-sh-away', away);
  mocked.enter = q.has('still') ? 1 : WAY;

  // ---- what the page reads from a node ----
  for (const p of all) world.hold(p.id, treeOf(p));
  world.hold('mock-host', nodeTree('host'));
  world.makes = () => ([['join', 'Join with a link', 'out', true], ['new', 'New place, only me', 'mine', false]] as const).map(([name, label, side, link]) => ({ name, label, side, link, kits: [], ask: () => { throw new Error('mock'); } }));
  home.make = () => say('Making and joining a place is as it is today. It is not part of the mock-up.');
  home.el.dataset.lit = 'yes';

  // ---- where one is ----
  let base: Base = 'home';
  let lift: Lift = '';
  let focus = false;
  let open: Opened = '';
  let call = q.has('call');
  let list = false;
  const idOf = (path: string[]): string => (path[1] ?? '').split('|')[0];
  const baseOf = (path: string[]): Base => (path.length < 2 ? 'home' : own.some((p) => p.id === idOf(path)) ? 'mine' : 'out');
  /** Where one is, or is on the way to. */
  let here: string[] = [];
  const nameHere = (): string => all.find((p) => p.id === idOf(here))?.name ?? (base === 'home' ? 'Home' : 'Examples');
  const shoreNow = (): Shore => { if (!world.land) world.links(world.root); return world.land!.shore; };
  const scrolled = (): number => (home as unknown as { up: number }).up;
  const H = (): number => innerHeight;
  const W = (): number => innerWidth;
  /** Where the line of the home is in the window, at its edges. */
  const homeLine = (): number => { const s = shoreNow(); return nav() + s.line - (s.h - s.view) + scrolled(); };
  const field = (): number => (phone() ? 65 : 72);
  const callRow = (): number => (call ? (phone() ? 66 : 72) : 0);
  /** Where the line is now, at its edges. */
  function line(): number {
    if (lift === 'full') return nav() + callRow() + (phone() ? 66 : 92);
    if (lift === 'glance') return phone() ? H() - field() - 236 : Math.round(Math.min(H() * 0.66, H() - field() - 232));
    return base === 'home' ? homeLine() : H() + EDGE + 40;
  }
  const bow = (): number => shoreNow().bow;

  // ---- the land that moves ----
  const land = el('div', 'sh-land');
  const slab = el('div', 'sh-slab');
  /** The same ground behind the things of a place that is only mine. */
  const under = el('div', 'sh-under');
  const strip = el('button', 'sh-strip');
  strip.type = 'button';
  const words = el('div', 'sh-words-on');
  const wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wires.setAttribute('class', 'sh-wires');
  const grounds = [document.createElementNS('http://www.w3.org/2000/svg', 'svg'), document.createElementNS('http://www.w3.org/2000/svg', 'svg')];
  slab.append(grounds[0], wires, words);
  under.append(grounds[1]);
  land.append(slab);
  stage.prepend(under);

  let drawn = '';
  function ground(): void {
    const s = shoreNow();
    const now = JSON.stringify([s, H()]);
    if (now === drawn) return;
    drawn = now;
    const [w, h] = [s.w, H() + s.ground + 400];
    const arc = (y: number, b: number): string => `M0 ${y.toFixed(1)}Q${w / 2} ${(y - 2 * b).toFixed(1)} ${w} ${y.toFixed(1)}`;
    grounds.forEach((svg, n) => {
      const id = `sh${n}`;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('class', 'sh-ground');
      svg.style.height = `${h}px`;
      const mine = `${arc(EDGE, s.bow)}L${w} ${EDGE + s.ground}L0 ${EDGE + s.ground}Z`;
      svg.innerHTML = `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient><radialGradient id="${id}-l" cx=".5" cy="0" r=".9" gradientTransform="scale(1 .55)"><stop offset="0" class="lit"/><stop offset="1" class="none"/></radialGradient><linearGradient id="${id}-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g2"/><stop offset="1" class="g3"/></linearGradient><filter id="${id}-s" x="-10%" y="-300%" width="120%" height="700%"><feGaussianBlur stdDeviation="5"/></filter></defs>
        <rect class="deep" x="0" y="${EDGE + s.ground - 1}" width="${w}" height="${H()}" fill="url(#${id}-d)"/><path class="top" d="${mine}" fill="url(#${id}-g)"/><path class="top" d="${mine}" fill="url(#${id}-l)"/>
        ${[0.36, 0.7, 1.15, 1.7, 2.3].map((k) => `<path class="far" d="${arc(EDGE + s.ground * k, s.bow * (1 + k * 1.4))}" opacity=".45"/>`).join('')}
        <path class="glow" d="${arc(EDGE, s.bow)}" filter="url(#${id}-s)"/><path class="line" d="${arc(EDGE, s.bow)}"/>`;
    });
  }

  // ---- my places on it ----
  const orbs = new Map<string, HTMLElement>();
  for (const p of [...own, ...asleep]) {
    const e = el('div', 'onland sh-place');
    Object.assign(e.dataset, { kind: 'private', tint: tintOf(p.hue), tier: 'near', side: 'mine', id: p.id });
    const orb = el('button', 'orb');
    orb.setAttribute('type', 'button');
    orb.setAttribute('aria-label', `${p.name}, only me`);
    const inside = el('div', 'inner');
    inside.innerHTML = sigil(p.name);
    orb.append(inside);
    const tag = el('div', 'under-it');
    const kind = el('span', 'kind');
    kind.innerHTML = SIGNS.private;
    kind.append(el('em', '', 'Only me'));
    tag.append(el('b', '', p.name), kind, el('span', 'for', p.what));
    e.append(orb, tag);
    if (asleep.includes(p)) e.dataset.faint = '';
    orb.onclick = (ev) => {
      ev.stopPropagation();
      if (asleep.includes(p)) return say(`“${p.name}” is on Laptop, which is asleep or off.`);
      go([world.root, `${p.id}|`]);
    };
    orbs.set(p.id, e);
    slab.append(e);
  }
  const heads = { title: el('button', 'sh-head title'), host: el('div', 'sh-head'), laptop: el('div', 'sh-head'), more: el('button', 'sh-head more'), fresh: pill('New place, only me', () => home.make?.('new', undefined as never), 'sh-new', 'plus'), app: pill('This app', () => show('app'), 'sh-this', 'gear') };
  heads.title.append(el('span', '', 'My private places'), icon('caret-right'));
  heads.host.append(icon('hard-drives'), el('span', '', 'On dev.ad4m.dev'));
  heads.laptop.append(icon('laptop'), el('span', '', 'On Laptop, asleep or off'));
  heads.title.onclick = (e) => { e.stopPropagation(); focus = !focus; paint(); };
  heads.more.onclick = (e) => { e.stopPropagation(); if (lift === 'glance') setLift('full'); else { focus = true; paint(); } };
  heads.fresh.addEventListener('click', (e) => e.stopPropagation());
  heads.app.addEventListener('click', (e) => e.stopPropagation());
  slab.append(...Object.values(heads));

  type Seat = { x: number; y: number; d: number } | undefined;
  /** Where each of my places stands on the piece of land, from its line at the edges. */
  function seats(): { at: Map<string, Seat>; head: Record<keyof typeof heads, [number, number] | undefined>; left: number } {
    const at = new Map<string, Seat>();
    const head: Record<keyof typeof heads, [number, number] | undefined> = { title: undefined, host: undefined, laptop: undefined, more: undefined, fresh: undefined, app: undefined };
    const w = W();
    const small = phone();
    if (!lift) {
      const s = shoreNow();
      for (const p of own) { const spot = world.land!.at.get(`${p.id}|`); if (spot) { const b = boxOf(s, spot); at.set(p.id, { x: b.x, y: b.y - s.line, d: b.d }); orbs.get(p.id)!.style.setProperty('--wide', `${Math.round(b.w)}px`); } }
      return { at, head, left: 0 };
    }
    const list = [...own, ...asleep];
    if (lift === 'glance') {
      const cell = small ? (w - 20) / 4 : 138;
      const fits = Math.min(list.length, Math.floor((w - (small ? 8 : 60)) / cell));
      const n = fits < list.length ? fits - 1 : fits;
      const [y, d] = small ? [142, 60] : [150, 74];
      const x0 = w / 2 - ((n < list.length ? n : n - 1) * cell) / 2;
      const top = n < list.length ? own.slice(0, n) : list;
      top.forEach((p, i) => at.set(p.id, { x: x0 + i * cell, y, d }));
      if (n < list.length) head.more = [x0 + n * cell, y];
      return { at, head, left: list.length - n };
    }
    const room = H() - line();
    const y0 = focus ? (small ? 96 : 104) : small ? 322 : 366;
    const [cell, high, d] = focus ? (small ? [w / 3, 126, 76] : own.length > 6 ? [156, 176, 100] : [180, 220, 130]) : small ? [w / 4, 104, 58] : own.length > 6 ? [132, 134, 76] : [170, 180, 112];
    const pad = small ? 14 : Math.max(40, (w - 1180) / 2);
    const most = Math.max(1, Math.floor((w - 2 * pad - cell - 50) / cell));
    const rows0 = Math.max(1, Math.floor((room - y0 - 70) / high));
    const cols0 = Math.min(most, Math.max(own.length > most * rows0 ? most : Math.ceil(own.length / rows0), Math.min(own.length, 4)));
    const total = small ? w - 2 * pad : cols0 * cell + 50 + Math.max(cell, 180);
    const x0 = small ? pad : (w - total) / 2;
    head.title = [x0, y0];
    if (focus || !small) head.fresh = small ? [w - 14, y0] : [x0 + total, y0];
    if (!focus) head.app = small ? [w - 14, y0] : [w - 24, room - 34];
    let hidden = 0;
    const block = (ps: Place[], x: number, y: number, cols: number, rows: number): void => ps.forEach((p, i) => {
      if (i >= cols * rows - (ps.length > cols * rows ? 1 : 0)) { hidden++; head.more = [x + ((cols - 0.5) * cell), y + (rows - 0.5) * high]; return; }
      at.set(p.id, { x: x + ((i % cols) + 0.5) * cell, y: y + Math.floor(i / cols) * high + d / 2 + 8, d });
    });
    if (small) {
      const cols = focus ? 3 : 4;
      const rows = Math.min(Math.ceil(own.length / cols), Math.max(1, Math.floor((room - y0 - 76 - high - 34) / high)));
      head.host = [pad, y0 + 38];
      block(own, 0, y0 + 56, cols, rows);
      const next = y0 + 56 + rows * high + 6;
      head.laptop = [pad, next];
      block(asleep, 0, next + 16, cols, 1);
    } else {
      head.host = [x0, y0 + 48];
      block(own, x0 - 10, y0 + 70, cols0, rows0);
      const next = x0 + cols0 * cell + 50;
      head.laptop = [next, y0 + 48];
      block(asleep, next - 10, y0 + 70, 1, rows0);
    }
    return { at, head, left: hidden };
  }

  // ---- me and my devices: one of each, wherever they are ----
  const me = el('button', 'me-orb sh-me');
  me.type = 'button';
  me.dataset.who = 'yes';
  const ring = el('span', 'ring');
  ring.style.backgroundImage = `url("${ME.picture}")`;
  const said = el('span', 'words');
  me.append(ring, said);
  const devs = Object.fromEntries((['host', 'laptop', 'phone', 'browser'] as Dev[]).map((n) => {
    const e = el('div', 'me-node sh-dev');
    e.dataset.n = n;
    const b = el('button', 'ring');
    b.setAttribute('type', 'button');
    b.append(icon({ host: 'hard-drives', laptop: 'laptop', phone: 'device-mobile', browser: 'browser' }[n]), el('i', 'state'));
    b.onclick = (ev) => { ev.stopPropagation(); if (n === 'phone') onPhone(can(), 'add'); else show(n === 'browser' ? 'me' : n); };
    const [name, sub] = { host: ['dev.ad4m.dev', away ? 'Doesn’t answer' : 'Connected'], laptop: ['Laptop', 'Asleep or off'], phone: ['Phone', phone() ? 'Master key' : 'Has your master key'], browser: ['This browser', 'You are here'] }[n];
    b.setAttribute('aria-label', `${name}. ${sub}`);
    const w = el('div', 'words');
    w.append(el('b', '', name), el('span', '', sub));
    e.append(b, w);
    e.dataset.tone = n === 'host' ? (away ? 'bad' : 'lit') : '';
    e.dataset.can = n === 'laptop' ? 'asleep' : n === 'phone' ? 'never' : 'yes';
    if (n === 'host') e.toggleAttribute('data-linked', !away);
    return [n, e];
  })) as unknown as Record<Dev, HTMLElement>;
  me.onclick = (e) => { e.stopPropagation(); if (small()) toShore(); else if (lift === 'glance') setLift('full'); else show('me'); };

  /** At home, with the line out of the window: then I am at the upper right too. */
  const gone = (): boolean => base === 'home' && (list || homeLine() > H() - 24);
  const small = (): boolean => !lift && (base !== 'home' || gone());
  function spots(): { me: Spot } & Record<Dev, Spot> {
    const w = W();
    const p = phone();
    const L = line();
    const top = L - bow();
    const off = (at: Spot): Spot => ({ ...at, d: Math.min(at.d, 20), off: true });
    if (small()) {
      const c: Spot = { x: w - (p ? 27 : 34), y: nav() / 2, d: p ? 36 : 38 };
      return { me: c, host: { x: c.x - 14, y: c.y + 13, d: 20 }, laptop: off(c), phone: off(c), browser: off(c) };
    }
    const mid = w / 2;
    if (lift !== 'full' || focus) {
      const at = lineAt(shoreNow(), mid) - shoreNow().line + L;
      const side = (dx: number): number => lineAt(shoreNow(), mid + dx) - shoreNow().line + L;
      const m: Spot = { x: mid, y: at, d: p ? 62 : 78, words: 'under', w: 170 };
      if (p) return { me: m, host: { x: mid + 28, y: at + 20, d: 30 }, laptop: off(m), phone: off(m), browser: off(m) };
      return { me: m, host: { x: mid + 108, y: side(108), d: 42, words: 'under', w: 116 }, laptop: { x: mid - 108, y: side(108), d: 42, words: 'under', w: 116 }, phone: off(m), browser: off(m) };
    }
    if (p) {
      const m: Spot = { x: mid, y: top + 74, d: 104, words: 'under', w: 220 };
      const y = top + 218;
      return { me: m, host: { x: w * 0.375, y, d: 48, words: 'under', w: 92 }, laptop: { x: w * 0.125, y, d: 48, words: 'under', w: 92 }, phone: { x: w * 0.625, y, d: 48, words: 'under', w: 92 }, browser: { x: w * 0.875, y, d: 48, words: 'under', w: 92 } };
    }
    const m: Spot = { x: mid, y: top + 158, d: 164, words: 'under', w: 260 };
    return { me: m, host: { x: mid + 236, y: top + 108, d: 84, words: 'under', w: 190 }, laptop: { x: mid - 236, y: top + 108, d: 84, words: 'under', w: 190 }, browser: { x: mid + 436, y: top + 176, d: 62, words: 'under', w: 170 }, phone: { x: mid - 436, y: top + 176, d: 62, words: 'under', w: 170 } };
  }
  function put(e: HTMLElement, at: Spot): void {
    e.style.left = `${at.x}px`;
    e.style.top = `${at.y}px`;
    e.style.setProperty('--d', `${at.d}px`);
    e.style.setProperty('--w', `${at.w ?? 0}px`);
    e.dataset.words = at.words ?? 'none';
    e.toggleAttribute('data-off', Boolean(at.off));
  }

  // ---- the upper right ----
  const corner = el('button', 'sh-corner');
  corner.type = 'button';
  corner.setAttribute('aria-label', `${ME.name}, on dev.ad4m.dev, ${away ? 'which doesn’t answer' : 'connected'}. My side: me, my devices, my private places (M)`);
  const label = el('span', 'sh-label');
  label.append(el('i', 'state'), el('span', '', 'dev.ad4m.dev'));
  corner.append(label, el('i', 'socket'));

  // ---- the line one writes in, and the row of a call: as they are being built, drawn here ----
  const ask = el('form', 'sh-ask');
  const to = el('div', 'ask-to');
  const input = el('input');
  let who: 'chat' | 'agent' = 'chat';
  const toWhom = (): void => {
    [...to.children].forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.to === who)));
    input.placeholder = who === 'agent' ? 'Ask the agent' : base === 'mine' ? 'Write a note to yourself' : `Write to ${nameHere()}`;
  };
  for (const [k, sign, text] of [['chat', 'chat-circle', 'Chat'], ['agent', 'sparkle', 'Agent']] as const) { const b = el('button'); b.type = 'button'; b.dataset.to = k; b.append(icon(sign), el('span', '', text)); b.onclick = () => { who = k; toWhom(); }; to.append(b); }
  const plus = el('button', 'plus');
  plus.type = 'button';
  plus.setAttribute('aria-label', 'Make something');
  plus.append(icon('plus'));
  const send = el('button', 'send');
  send.append(icon('arrow-up'));
  send.setAttribute('aria-label', 'Send');
  input.setAttribute('aria-label', 'What you want to say');
  ask.append(plus, to, input, el('kbd', '', '/'), send);
  ask.onsubmit = (e) => { e.preventDefault(); if (input.value) say('Nothing is sent from the mock-up.'); input.value = ''; };
  // Whoever begins to write has the lower edge for it.
  input.onfocus = () => lift === 'glance' && setLift('');
  const calls = el('div', 'sh-call');
  calls.setAttribute('role', 'toolbar');
  calls.setAttribute('aria-label', 'Your call in Garden plan');
  const mine = el('span', 'who');
  mine.style.backgroundImage = `url("${ME.picture}")`;
  calls.append(mine, ...['microphone', 'video-camera', 'monitor-arrow-up', 'text-aa', 'dots-three'].map((n) => { const b = el('button'); b.type = 'button'; b.append(icon(n)); b.onclick = () => say('The call is drawn. It is not part of the mock-up.'); return b; }));
  const end = el('button', 'end');
  end.type = 'button';
  end.setAttribute('aria-label', 'Leave the call');
  end.append(icon('phone-x'));
  end.onclick = () => setCall(false);
  calls.append(end);
  const setCall = (on: boolean): void => { call = on; paint(); tell(); };
  mocked.call = () => (base === 'out' && idOf(plane.currentPath) !== '~examples' ? { label: call ? 'In a call' : 'Call', live: call, mine: call } : null);

  const level = el('div', 'me-level sh-level');
  document.body.append(strip, land, ask, calls, ...Object.values(devs), me, corner, level);

  // ---- what is opened of it ----
  const can = (): Can => ({ open: show, say, look, again: () => fillLevel(), away, host: level.classList.contains('on') ? level : document.body });
  let from: HTMLElement = me;
  function fillLevel(): void {
    const y = level.querySelector('.me-cols')?.scrollTop ?? 0;
    const bar = el('div', 'sh-out');
    bar.append(pill('Back', () => show(''), '', 'arrow-left'), el('span', '', base === 'home' ? 'to Home' : lift === 'full' ? 'to my side' : `to ${nameHere()}`));
    level.replaceChildren(bar, inner(open, can()));
    level.querySelector('.me-cols')!.scrollTop = y;
  }
  /** What one was in before, so that one way back leads there. */
  let before: Opened = '';
  function show(what: Opened): void {
    if (!what && before && open) { what = before; before = ''; } else if (what && open && what !== open) before = open === 'app' ? '' : open;
    else if (!what) before = '';
    const fresh = !open;
    open = what;
    document.querySelector('body > .sh-over')?.remove();
    if (what) {
      if (fresh) {
        from = what === 'host' || what === 'laptop' ? devs[what] : what === 'app' ? heads.app : me;
        const r = (from.querySelector('.ring') ?? from).getBoundingClientRect();
        level.style.setProperty('--x', `${r.x + r.width / 2}px`);
        level.style.setProperty('--y', `${r.y + r.height / 2 - nav()}px`);
        level.style.top = `${nav()}px`;
        level.classList.remove('on');
        void level.offsetWidth;
      }
      fillLevel();
      level.querySelector('.me-cols')!.scrollTop = 0;
      level.classList.add('on');
    } else level.classList.remove('on');
    paint();
    tell();
  }

  // ---- all of it ----
  let sail: '' | 'out' | 'mine' | 'through' = '';
  let timer = 0;
  /** My places are put where the home has them, though one is not there yet. */
  let homely = false;
  const jump = (f: () => void): void => { root.setAttribute('data-sh-now', ''); f(); void land.offsetWidth; void me.offsetWidth; getComputedStyle(slab).translate; getComputedStyle(me).left; root.removeAttribute('data-sh-now'); };
  function paint(): void {
    ground();
    const L = line();
    Object.assign(root.dataset, { shBase: base, shLift: lift, shFocus: focus ? 'mine' : '', shSmall: small() ? 'yes' : 'no', shOpen: open, shSail: sail, mockOpen: open, mockSize: 'small', mockLink: 'on', mockId: 'yes', mockLayout: 'shore', shCall: call ? 'yes' : '', shAsk: base !== 'home' && lift !== 'full' && !open ? 'yes' : '' });
    root.toggleAttribute('data-strip', call);
    slab.style.translate = `0 ${(sail === 'through' ? -EDGE - 80 : L - EDGE).toFixed(1)}px`;
    under.style.translate = `0 ${((base === 'mine' ? -EDGE - 60 : homeLine() - EDGE)).toFixed(1)}px`;
    const { at, head, left } = seats();
    // Gone down with the land they stay where they stood on it.
    if (lift || base === 'home' || homely) for (const [id, e] of orbs) {
      const s = at.get(id);
      e.toggleAttribute('data-gone', !s);
      if (!s) continue;
      e.style.left = `${s.x}px`;
      e.style.top = `${s.y + EDGE}px`;
      e.style.setProperty('--d', `${s.d}px`);
      if (lift) e.style.setProperty('--wide', `${Math.round(Math.max(phone() ? 88 : 126, s.d * 1.3))}px`);
    }
    for (const [k, e] of Object.entries(heads) as [keyof typeof heads, HTMLElement][]) {
      const s = head[k];
      e.toggleAttribute('data-gone', !s);
      if (s) Object.assign(e.style, { left: `${s[0]}px`, top: `${s[1] + EDGE}px` });
    }
    heads.more.textContent = `+${left}`;
    heads.more.setAttribute('aria-label', `${left} more`);
    const sp = spots();
    put(me, sp.me);
    for (const k of Object.keys(devs) as Dev[]) put(devs[k], sp[k]);
    said.replaceChildren(el('b', '', ME.name), ...(phone() && lift !== 'full' ? [el('span', '', away ? 'dev.ad4m.dev · doesn’t answer' : 'dev.ad4m.dev · connected')] : lift === 'full' && !focus ? [el('span', '', 'You: picture, devices, keys')] : []));
    me.setAttribute('aria-label', `${ME.name}: your picture, devices and keys`);
    me.tabIndex = small() ? -1 : 0;
    // Drawn from rim to rim, only where they stand round me.
    const round = lift === 'full' && !focus;
    wires.style.height = `${H()}px`;
    wires.setAttribute('viewBox', `0 0 ${W()} ${H()}`);
    wires.innerHTML = !round || phone() ? '' : (['host', 'laptop', 'phone', 'browser'] as Dev[]).map((k) => {
      const a = k === 'phone' ? sp.laptop : k === 'browser' ? sp.host : sp.me;
      const b = sp[k];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const n = Math.hypot(dx, dy);
      const y = EDGE - L;
      return `<path class="${k === 'host' && !away ? 'lit' : ''}" d="M${a.x + (dx / n) * (a.d / 2 + 9)} ${a.y + y + (dy / n) * (a.d / 2 + 9)}L${b.x - (dx / n) * (b.d / 2 + 7)} ${b.y + y - (dy / n) * (b.d / 2 + 7)}"/>`;
    }).join('');
    strip.replaceChildren(icon('arrow-up'), el('span', '', phone() && focus ? 'Back' : `Back to ${nameHere()}`));
    strip.style.top = `${nav()}px`;
    strip.style.height = `${lift === 'full' ? L - nav() : 0}px`;
    strip.style.setProperty('--row', `${callRow()}px`);
    strip.setAttribute('aria-label', `Back to ${nameHere()}`);
    strip.tabIndex = lift === 'full' ? 0 : -1;
    heads.title.querySelector('we-icon')!.setAttribute('name', focus ? 'caret-left' : 'caret-right');
    toWhom();
  }
  /** What was on its way is there. */
  function rest(): void {
    sail = '';
    if (base !== 'home' || lift) root.dataset.shSail = '';
    jump(paint);
  }
  /** One goes to another place: from here on all of it moves together, for as long as the camera does. */
  function leave(path: string[]): void {
    const next = baseOf(path);
    here = path;
    const was = base;
    clearTimeout(timer);
    clearTimeout(resting);
    if (next === was && !lift) return;
    if (lift && next !== 'home') {
      // From my side straight into a place: into one of my own the land goes on up, into a shared one it goes down.
      sail = next === 'mine' ? 'through' : 'out';
    } else {
      sail = next === 'home' ? (was === 'mine' && !lift ? 'mine' : 'out') : next;
      // It begins exactly where the home has it, or ends there.
      if (!lift) jump(() => { homely = true; paint(); homely = false; });
    }
    base = next;
    lift = '';
    focus = false;
    if (open) { open = ''; level.classList.remove('on'); }
    paint();
    timer = window.setTimeout(rest, q.has('still') ? 0 : WAY + 40);
  }
  const go = (path: string[]): void => {
    // The same place again: only my side goes.
    if (path.at(-1) === plane.current) return setLift('');
    void plane.go(path);
  };
  function setLift(to: Lift): void {
    if (to === lift || (to && sail)) return;
    if (to && base === 'home') return;
    clearTimeout(timer);
    clearTimeout(resting);
    clearTimeout(leaving);
    const was = lift;
    // For a glance I do not fly across the window: I am on the land when it comes, and my seat above stays empty.
    if (!was && to === 'glance') jump(() => { lift = 'glance'; root.dataset.shLift = 'glance'; paint(); slab.style.translate = `0 ${H() + EDGE}px`; for (const e of [me, ...Object.values(devs)]) e.style.top = `${parseFloat(e.style.top) + H() + EDGE - (line() - EDGE)}px`; });
    root.dataset.shHaste = to === 'glance' || (was === 'glance' && !to) ? 'yes' : '';
    if (was === 'glance' && !to) {
      const down = H() + EDGE - (line() - EDGE);
      slab.style.translate = `0 ${H() + EDGE}px`;
      for (const e of [me, ...Object.values(devs)]) e.style.top = `${parseFloat(e.style.top) + down}px`;
      root.dataset.shLift = '';
      root.dataset.shSail = 'down';
      root.dataset.shAsk = 'yes';
      lift = '';
      focus = false;
      timer = window.setTimeout(rest, 340);
      tell();
      return;
    }
    if (!was && to === 'full') jump(() => {
      const c = spots();
      lift = 'full';
      paint();
      slab.style.translate = `0 ${H() + EDGE}px`;
      put(me, c.me);
      for (const k of Object.keys(devs) as Dev[]) put(devs[k], c[k]);
      root.dataset.shLift = '';
    });
    lift = to;
    focus = false;
    if (!to) sail = 'out';
    paint();
    if (!to) root.dataset.shSail = 'down';
    timer = window.setTimeout(rest, WAY + 40);
    tell();
    if (to === 'full') (document.activeElement as HTMLElement | null)?.blur();
  }
  strip.onclick = () => setLift('');
  slab.onclick = () => lift === 'glance' && setLift('full');
  corner.onclick = () => {
    if (base === 'home') return toShore();
    if (phone()) return setLift(lift ? (lift === 'glance' ? 'full' : '') : 'glance');
    setLift(lift === 'full' ? '' : 'full');
  };
  /** At home the line, and I with it, may be scrolled out of the window: then this leads back to it. */
  function toShore(): void {
    if (list) return void document.querySelector<HTMLElement>('.bar [data-mode="data"]')?.click();
    const h = home as unknown as { up: number; scroll(to: number): void };
    const [a, t0] = [h.up, performance.now()];
    const step = (): void => { const p = Math.min(1, (performance.now() - t0) / 420); h.scroll(a * (1 - p) ** 3); if (p < 1) requestAnimationFrame(step); };
    step();
  }

  // ---- the pointer: it has to rest first, and it may go down to the land ----
  let resting = 0;
  let leaving = 0;
  let last = { x: 0, y: 0 };
  let low = 0;
  const writes = (): boolean => document.activeElement === input || Boolean(document.activeElement?.closest('input, textarea, [contenteditable]'));
  corner.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || lift || base === 'home' || e.buttons || writes() || sail || open) return;
    if (resting && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 3) return;
    last = { x: e.clientX, y: e.clientY };
    clearTimeout(resting);
    resting = window.setTimeout(() => { resting = 0; setLift('glance'); }, REST);
  });
  corner.addEventListener('pointerleave', () => { clearTimeout(resting); resting = 0; });
  addEventListener('pointermove', (e) => {
    if (lift !== 'glance' || e.pointerType !== 'mouse') return;
    const on = (e.target instanceof Element && Boolean(e.target.closest('.sh-corner, .sh-slab, .sh-me, .sh-dev'))) || e.clientY > line() - 24;
    // As long as it goes down it is on its way to the land.
    const down = e.clientY > low + 2;
    low = e.clientY;
    if (on) return void (clearTimeout(leaving), (leaving = 0));
    if (down) clearTimeout(leaving), (leaving = 0);
    leaving ||= window.setTimeout(() => { leaving = 0; if (lift === 'glance') setLift(''); }, GRACE);
  });
  document.documentElement.addEventListener('pointerleave', () => { if (lift === 'glance' && !phone()) leaving ||= window.setTimeout(() => { leaving = 0; if (lift === 'glance') setLift(''); }, GRACE); });
  // A finger: up from the lower edge brings it, up again all of it, down sends it away. A press beside it too.
  let pull: { x: number; y: number; from: string } | undefined;
  addEventListener('pointerdown', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (lift === 'glance' && t && !t.closest('.sh-slab, .sh-corner, .sh-me, .sh-dev, .sh-ask, .sh-call, .bar')) { setLift(''); e.preventDefault(); e.stopPropagation(); return; }
    pull = e.pointerType === 'mouse' || open ? undefined : t?.closest('.sh-slab, .sh-me, .sh-dev') && lift ? { x: e.clientX, y: e.clientY, from: 'land' } : !lift && base !== 'home' && e.clientY > H() - field() - 14 ? { x: e.clientX, y: e.clientY, from: 'edge' } : undefined;
  }, true);
  const pulled = (x: number, y: number): void => {
    if (!pull) return;
    const [dx, dy] = [x - pull.x, y - pull.y];
    if (Math.abs(dy) < 34 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
    const was = pull;
    pull = undefined;
    if (was.from === 'edge' && dy < 0) input.blur(), setLift('glance');
    else if (was.from === 'land') setLift(dy < 0 ? 'full' : lift === 'full' ? '' : '');
    swallow = Date.now() + 350;
  };
  let swallow = 0;
  addEventListener('touchmove', (e) => { const t = e.touches[0]; pulled(t.clientX, t.clientY); }, { passive: true });
  addEventListener('click', (e) => { if (Date.now() < swallow) e.preventDefault(), e.stopPropagation(), (swallow = 0); }, true);

  addEventListener('keydown', (e) => {
    const typing = e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable));
    const stop = (): void => { e.preventDefault(); e.stopImmediatePropagation(); };
    const box = document.querySelector('.sh-over');
    if (e.key === 'Escape' && (box || open || lift || typing)) {
      stop();
      if (box) box.remove(); else if (open) show(''); else if (typing) (e.target as HTMLElement).blur(); else if (focus) focus = false, paint(); else setLift('');
      return;
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'B' && e.shiftKey) { stop(); location.search = '?mock=me&layout=b&scene=4'; }
    else if (e.key === 'm') { stop(); if (open) show(''); else if (base === 'home') { if (gone()) toShore(); else show('me'); } else setLift(lift === '' ? 'glance' : lift === 'glance' ? 'full' : ''); }
    else if (e.key === '/' && base !== 'home' && !lift) { stop(); input.focus(); }
  }, true);

  // ---- with the page ----
  plane.listeners.bound.add(leave);
  let sure = '';
  plane.listeners.path.add((path) => { const b = baseOf(path); if (b !== base) leave(path); toWhom(); });
  const again = (): void => { list = world.modeOf(world.root) !== 'data'; if (!plane.moving && !sail) { const now = JSON.stringify([shoreNow(), scrolled(), list, base, lift, small()]); if (now !== sure) { const was = root.dataset.shSmall; sure = now; if (was === (small() ? 'yes' : 'no')) jump(paint); else paint(); } } };
  plane.listeners.states.add(again);
  plane.listeners.camera.add(again);
  // The page takes the room of its own call's row away, where it knows of no call.
  new MutationObserver(() => { if (root.hasAttribute('data-strip') !== call) root.toggleAttribute('data-strip', call); }).observe(root, { attributes: true, attributeFilter: ['data-strip'] });
  addEventListener('resize', () => setTimeout(() => { drawn = ''; sure = ''; again(); }, 60));

  reserved.gap = 178;
  reserved.rects = (s) => {
    const mid = s.w / 2;
    const at = (dx: number): number => lineAt(s, mid + dx);
    const box = (dx: number, half: number, up: number, down: number) => ({ left: mid + dx - half, right: mid + dx + half, top: at(dx) - up, bottom: at(dx) + down });
    return s.phone ? [box(0, 36, 40, 36), box(0, 92, 0, 74)] : [box(0, 46, 48, 66), box(108, 64, 28, 62), box(-108, 64, 28, 62)];
  };
  mocked.me = () => ME;
  mocked.crumb = () => (open === 'me' ? ME.name : open === 'host' ? 'dev.ad4m.dev' : open === 'laptop' ? 'Laptop' : open === 'app' ? 'This app' : lift === 'full' ? 'My side' : '');
  mocked.press = { me: () => undefined, gear: () => undefined, out: () => { const had = Boolean(open) || Boolean(lift); if (open) before = '', show(''); if (lift && plane.currentPath.length > 1) setLift(''); return had; } };
  world.connect(all.map((p) => p.id), ['mock-host'], '');
  world.links(world.root);
  jump(paint);
  tell();
  Object.assign(window, { mock: { go, show, setLift, setCall, focus: (on: boolean) => { focus = on; paint(); }, phone: (w: string) => onPhone(can(), w), get state() { return { base, lift, focus, open, call, sail, small: small() }; } } });
}
