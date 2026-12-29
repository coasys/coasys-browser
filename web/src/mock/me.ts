/**
 * A mock-up: the home begins with me. `?mock=me&layout=a|b&scene=1…9`, only in the build for the checks. The land, the places on it, the
 * bar and the way into a place are those of the page; who I am, my devices and what they hold is invented (`data.ts`).
 *
 *   a  "me on the shore": I stand on the line between what is only mine and what I share, my devices close round me
 *   b  "me at the bottom": a harbour at the lower edge, with me and my nodes in a row
 *
 * More for the pictures: `still` (nothing moves), `bare` (without the switch in the bar), `many=30` (so many more places).
 */
import './me.css';
import { icon } from '../icon';
import type { Home } from '../home';
import { lineAt, reserved, type Shore } from '../land';
import { EXAMPLES } from '../levels';
import { el } from '../panel';
import type { Plane } from '../plane';
import type { Look } from '../theme';
import type { Shown } from '../world';
import { type At, LAPTOP, many, ME, nodeTree, type Place, PLACES, treeOf } from './data';
import { mocked } from './hook';
import { inside, pill } from './inside';
import { first, ICONS, NAMES, type Node, SCENES, type State } from './state';

interface Page { app: HTMLElement; stage: HTMLElement; plane: Plane; world: Shown; home: Home; look: Look; say(t: string): void; tell(): void; nav(): number; phone(): boolean }
/** Where something of the layer stands: its middle, how big its ring is, where its words are and how wide. */
interface Spot { x: number; y: number; d: number; words: 'under' | 'right' | 'none'; w?: number }
/** How long the way to a node takes here; `slow` in the address: longer, for the film. */
const GOING = new URLSearchParams(location.search).has('slow') ? 5200 : 2600;

export function mockMe({ stage, plane, world, home, look, say, tell, nav, phone }: Page): void {
  const q = new URLSearchParams(location.search);
  const root = document.documentElement;
  const still = q.has('still');
  const extra = many(Number(q.get('many') ?? 0));
  const all = [...PLACES, ...extra];
  let s: State = { ...first, layout: q.get('layout') === 'a' ? 'a' : 'b', ...(SCENES[q.get('scene') ?? '1'] ?? SCENES[1]).s };
  if (q.has('two')) s.two = true;
  root.dataset.mock = 'me';
  root.style.setProperty('--me-pic', `url("${ME.picture}")`);
  root.toggleAttribute('data-still', still);

  // ---- the places, as sources of the page ----
  for (const p of [...all, ...LAPTOP]) world.hold(p.id, treeOf(p));
  for (const n of ['host', 'laptop'] as At[]) world.hold(`mock-${n}`, nodeTree(n));
  const known = (): Place[] => (s.id !== 'yes' || (s.link === 'none' && !back) ? [] : s.two ? [...all, ...LAPTOP] : all.filter((p) => p.at.includes(s.node)));
  /** Somebody was connected in this browser before: then the places stay, faint, as they were left. */
  let back = s.link === 'on';
  /** How many of them have answered, in the order they stand. */
  const awake = (p: Place): boolean => {
    if (s.link === 'none' || s.trouble === 'away' || s.trouble === 'ended' || !p.at.includes(s.node)) return false;
    const here = known().filter((x) => x.at.includes(s.node));
    const far = s.trouble === 'slow' ? 0.72 : s.link === 'on' ? 1 : Math.max(0, (s.far - 0.3) / 0.7);
    return here.indexOf(p) < Math.round(far * here.length);
  };
  let held = '';
  const connect = (): void => {
    const ids = known().map((p) => p.id);
    const now = `${ids} ${s.link}`;
    if (now === held) return;
    held = now;
    world.connect(ids, ids.length ? [`mock-${s.node}`] : [], '');
  };
  // The home offers to make and to join a place only while there is a node that can.
  world.makes = () => (s.link !== 'on' || s.trouble === 'away' || s.trouble === 'ended' ? [] : ([['join', 'Join with a link', 'out', true], ['new', 'New place, only me', 'mine', false]] as const).map(([name, label, side, link]) => ({ name, label, side, link, kits: [], ask: () => { throw new Error('mock'); } })));
  home.make = () => say('Making and joining a place is as it is today. It is not part of the mock-up.');

  // ---- what is drawn ----
  /** On the land, and with it: layout a. */
  const land = el('div', 'me-land');
  /** At the lower edge of the window: layout b. */
  const quay = el('div', 'me-quay');
  const NS = 'http://www.w3.org/2000/svg';
  const wires = document.createElementNS(NS, 'svg');
  const threads = document.createElementNS(NS, 'svg');
  threads.setAttribute('class', 'me-threads');
  wires.setAttribute('class', 'me-wires');
  const words = el('div', 'me-note');
  const news = el('div', 'saybar me-news');
  news.setAttribute('role', 'status');
  const card = el('div', 'land-card me-card');
  const level = el('div', 'me-level');
  const win = el('div', 'me-window');
  const button = (cls: string): HTMLButtonElement => { const b = el('button', cls); b.type = 'button'; return b; };
  const me = button('me-orb');
  me.append(el('span', 'ring'), el('span', 'words'));
  const nodes = Object.fromEntries((['host', 'laptop', 'phone', 'other'] as const).map((n) => {
    const b = el('div', 'me-node');
    b.dataset.n = n;
    const ring = button('ring');
    ring.append(icon(n === 'other' ? 'plus' : ICONS[n]));
    ring.onclick = () => (n === 'other' ? other() : set({ card: s.card === n ? '' : n }));
    b.append(ring, el('div', 'words'));
    return [n, b];
  })) as unknown as Record<Node | 'other', HTMLElement>;
  home.el.append(threads);
  document.body.append(quay, news, card, level, win);
  const other = (): void => say('Here one writes the address of another host. It is as it is today.');
  me.onclick = () => (s.id === 'yes' ? set({ open: 'me', card: '' }) : begin());
  /** An ID is created on a phone, and nowhere else: the window says so. */
  let making = false;
  const begin = (): void => set({ id: 'window' });

  const small = (): boolean => s.link !== 'none' || back;
  /** On a phone what is wrong is said in the harbour itself: at the top it would lie on the places. */
  const told = (): number => (s.layout === 'b' && phone() && s.trouble ? 92 : 0);
  const quayHigh = (): number => (s.layout === 'a' ? 0 : small() ? (phone() ? 78 + told() : 84) : s.id === 'yes' ? (phone() ? 452 : 300) : phone() ? 372 : 316);

  /** Where I and my devices stand, in px of the land (a) or of the harbour (b). */
  function spots(shore: Shore, low = small()): { me: Spot; host?: Spot; laptop?: Spot; phone?: Spot; other?: Spot; note?: { x: number; y: number; w: number } } {
    const { w } = shore;
    const mid = w / 2;
    if (s.layout === 'a') {
      const L = (x: number): number => lineAt(shore, x);
      if (!low && s.id !== 'yes') return { me: { x: mid, y: L(mid), d: phone() ? 116 : 148, words: 'none' }, note: { x: mid, y: L(mid) + (phone() ? 74 : 90), w: phone() ? 350 : 520 } };
      if (low) return phone()
        ? { me: { x: mid, y: L(mid), d: 60, words: 'under', w: 200 }, host: { x: mid + 27, y: L(mid) + 20, d: 30, words: 'none' } }
        : { me: { x: mid, y: L(mid), d: 76, words: 'under', w: 150 }, host: { x: mid + 176, y: L(mid + 176), d: 44, words: 'under', w: 150 }, laptop: { x: mid - 176, y: L(mid - 176), d: 44, words: 'under', w: 150 } };
      if (phone()) return { me: { x: mid, y: L(mid), d: 92, words: 'under', w: 170 }, host: { x: 102, y: L(mid) - 206, d: 64, words: 'under', w: 176 }, other: { x: w - 82, y: L(mid) - 186, d: 46, words: 'under', w: 130 }, laptop: { x: 92, y: L(mid) + 156, d: 60, words: 'under', w: 166 }, phone: { x: w - 92, y: L(mid) + 156, d: 60, words: 'under', w: 166 }, note: { x: 152, y: 18, w: 284 } };
      return { me: { x: mid, y: L(mid), d: 132, words: 'under', w: 220 }, host: { x: mid + 250, y: L(mid) - 176, d: 84, words: 'right', w: 230 }, other: { x: mid - 250, y: L(mid) - 176, d: 52, words: 'under', w: 170 }, laptop: { x: mid - 330, y: L(mid) + 86, d: 84, words: 'under', w: 230 }, phone: { x: mid + 330, y: L(mid) + 86, d: 84, words: 'under', w: 250 }, note: { x: mid, y: 96, w: 560 } };
    }
    const H = quayHigh();
    if (!low && s.id !== 'yes') return { me: { x: mid, y: 0, d: phone() ? 104 : 128, words: 'none' }, note: { x: mid, y: phone() ? 66 : 78, w: phone() ? 350 : 520 } };
    if (low) return phone()
      ? { me: { x: 40, y: 39 + told(), d: 50, words: 'none' }, host: { x: 116, y: 39 + told(), d: 38, words: 'right', w: 150 }, laptop: { x: w - 36, y: 39 + told(), d: 34, words: 'none' } }
      : { me: { x: mid - 300, y: 43, d: 58, words: 'right', w: 96 }, host: { x: mid - 20, y: 43, d: 44, words: 'right', w: 160 }, laptop: { x: mid + 236, y: 43, d: 44, words: 'right', w: 160 } };
    if (phone()) return { me: { x: 60, y: 62, d: 76, words: 'right', w: 230 }, host: { x: 60, y: 152, d: 54, words: 'right', w: 270 }, laptop: { x: 60, y: 248, d: 54, words: 'right', w: 270 }, phone: { x: 60, y: 330, d: 54, words: 'right', w: 270 }, other: { x: 60, y: 404, d: 38, words: 'right', w: 270 }, note: { x: mid, y: -(shore.view + 62 - H) + 146, w: 340 } };
    return { me: { x: mid - 440, y: 108, d: 116, words: 'under', w: 220 }, host: { x: mid - 170, y: 96, d: 80, words: 'under', w: 220 }, laptop: { x: mid + 70, y: 96, d: 80, words: 'under', w: 220 }, phone: { x: mid + 310, y: 96, d: 80, words: 'under', w: 230 }, other: { x: mid + 505, y: 96, d: 48, words: 'under', w: 130 }, note: { x: mid, y: -(shore.view + 68 - H) + 190, w: 560 } };
  }
  reserved.rects = (shore) => {
    // Also while I am large: or a place would stand elsewhere once I am small.
    if (s.layout !== 'a') return [];
    const sp = spots(shore, true);
    return [sp.me, sp.host, sp.laptop].filter((x): x is Spot => Boolean(x)).map((x) => { const half = Math.max(x.d, x.w ?? 0) / 2 + 2; return { left: x.x - half, right: x.x + half, top: x.y - x.d / 2 - 6, bottom: x.y + x.d / 2 + (x.words === 'none' ? 6 : 42) }; });
  };

  world.harbour = s.layout === 'b' ? (phone() ? 78 : 84) - 16 : 0;
  // Those that are always there get their spots first, so that a place stands at the same spot in every scene.
  world.connect(all.map((p) => p.id), ['mock-host'], '');
  world.links(world.root);

  function put(e: HTMLElement, at: Spot | undefined): void {
    e.hidden = !at;
    if (!at) return;
    e.style.left = `${at.x}px`;
    e.style.top = `${at.y}px`;
    e.style.setProperty('--d', `${at.d}px`);
    e.style.setProperty('--w', `${at.w ?? 0}px`);
    e.dataset.words = at.words;
  }
  const n = (many: number, one: string): string => `${many} ${one}${many === 1 ? '' : 's'}`;
  /** What is said of each: its name, how it is, and what one can do. */
  function saying(which: Node | 'other'): { name: string; line: string; tone?: string; act?: HTMLElement } {
    const big = !small();
    const linked = which === s.node && s.link !== 'none';
    const count = known().filter((p) => p.at.includes(s.node)).length;
    if (which === 'other') return { name: 'Another host', line: big ? 'Write its address' : '' };
    if (which === 'phone') return { name: 'Phone', line: 'Yours. It keeps your master key and has no places, so there is nothing to connect to.' };
    if (linked) {
      if (s.link === 'going') return { name: NAMES[which], line: s.far < 0.3 ? 'Connecting…' : `${known().filter(awake).length} of ${count} places`, tone: 'lit' };
      if (s.trouble === 'away') return { name: NAMES[which], line: 'Does not answer', tone: 'bad' };
      if (s.trouble === 'ended') return { name: NAMES[which], line: 'Signed out there', tone: 'bad' };
      if (s.trouble === 'slow') return { name: NAMES[which], line: `Slow · ${known().filter(awake).length} of ${count}${s.layout === 'a' && phone() ? '' : ' places'}`, tone: 'bad' };
      return { name: NAMES[which], line: s.two && !(s.layout === 'a' && phone()) ? `Connected · ${n(count, 'place')}` : 'Connected', tone: 'lit' };
    }
    if (which === 'host') return { name: NAMES.host, line: big ? 'A host: somebody else’s computer, where you have an account.' : 'Not connected', act: big ? pill('Connect', () => go('host'), 'fill') : undefined };
    if (s.two) return { name: 'Laptop', line: big ? 'Yours, and it answers.' : `Awake · ${n([...PLACES, ...LAPTOP].filter((p) => p.at.includes('laptop')).length, 'place')}`, act: big ? pill('Connect', () => go('laptop')) : undefined };
    return { name: 'Laptop', line: big ? 'Yours. It does not answer: it is asleep or off. Wake it up to connect.' : 'Asleep or off' };
  }
  function write(): void {
    const ring = me.querySelector<HTMLElement>('.ring')!;
    const who = s.id === 'yes' ? 'yes' : 'no';
    if (me.dataset.who !== who) {
      me.dataset.who = who;
      ring.replaceChildren(...(who === 'yes' ? [] : [icon('user')]));
      ring.style.backgroundImage = who === 'yes' ? `url("${ME.picture}")` : '';
    }
    me.setAttribute('aria-label', who === 'yes' ? `${ME.name}: your profile, devices and keys` : 'You are not here yet');
    const w = me.querySelector<HTMLElement>('.words')!;
    const aPhone = s.layout === 'a' && phone() && small();
    const host = saying(s.node);
    const line = aPhone ? `${host.name} · ${host.line.toLowerCase()}` : small() ? '' : 'Signed in';
    w.replaceChildren(el('b', '', ME.name), ...(line ? [el('span', '', line)] : []));
    for (const [k, e] of Object.entries(nodes) as [Node | 'other', HTMLElement][]) {
      const it = saying(k);
      e.dataset.tone = it.tone ?? '';
      e.dataset.can = k === 'other' ? 'other' : k === 'phone' ? 'never' : k === 'laptop' && !s.two ? 'asleep' : 'yes';
      e.toggleAttribute('data-chosen', s.card === k);
      e.toggleAttribute('data-linked', k === s.node && s.link !== 'none');
      e.querySelector('.ring')!.setAttribute('aria-label', `${it.name}. ${it.line}`);
      e.querySelector('.words')!.replaceChildren(el('b', '', it.name), ...(it.line ? [el('span', '', it.line)] : []), ...(it.act ? [it.act] : []));
    }
    // One thing is said at a time, and only while there is something to do.
    const p = (t: string): HTMLElement => el('p', '', t);
    const acts = (...b: HTMLElement[]): HTMLElement => { const r = el('div', 'row'); r.append(...b); return r; };
    words.replaceChildren(...(s.id !== 'yes' ? [el('h2', '', 'Begin with yourself.'), p('A Coasys ID is your name and your keys, the same in every place and on every device.'), acts(pill('Create your Coasys ID', () => { making = true; begin(); }, 'fill'), pill('I have one', begin)), el('small', '', 'Only looking? The examples are open to everybody.')]
      : !small() ? [el('h2', '', 'Where are your places?'), p('They are kept by a node: a program on a computer of yours, or at a host. Connect to one, and they stand here.')] : []));
    const tell = { away: ['dev.ad4m.dev does not answer. Your places stand here as you left them. This page tries again by itself.', 'Try now'], ended: ['Your session at dev.ad4m.dev has ended. You are still signed in with your Coasys ID.', 'Go on there'], slow: ['dev.ad4m.dev is slow. What has come can be opened.', 'Wait less: Laptop'] } as const;
    news.hidden = !s.trouble || Boolean(s.open);
    if (s.trouble) {
      const [text, act] = tell[s.trouble];
      const mend = (): void => { set({ trouble: '', link: 'going', far: 0 }); run(); };
      news.replaceChildren(el('span', '', text), ...(s.trouble === 'slow' ? [] : [Object.assign(el('button', '', act), { type: 'button', onclick: mend })]));
    }
  }

  // ---- lines ----
  const NSpath = (d: string, cls: string, more = ''): string => `<path d="${d}" class="${cls}" ${more}/>`;
  function lines(shore: Shore): void {
    const sp = spots(shore);
    const [w, h] = s.layout === 'a' ? [shore.w, shore.h] : [shore.w, quayHigh()];
    wires.setAttribute('viewBox', `0 0 ${w} ${h}`);
    wires.style.width = `${w}px`;
    wires.style.height = `${h}px`;
    const out: string[] = [];
    if (s.layout === 'a') {
      const y = lineAt(shore, 0);
      const arc = `M0 ${y.toFixed(1)}Q${w / 2} ${(y - 2 * shore.bow).toFixed(1)} ${w} ${y.toFixed(1)}`;
      out.push(NSpath(arc, 'shore'));
    }
    for (const k of ['host', 'laptop', 'phone'] as const) {
      const [a, b] = [sp.me, sp[k]];
      if (!b || (s.layout === 'a' && small())) continue;
      // From rim to rim, a little bent; in the harbour straight from one to the next.
      const row = s.layout === 'b' && !phone();
      const prev = row ? { host: sp.me, laptop: sp.host!, phone: sp.laptop! }[k] : a;
      if (row && k !== 'host' && !small()) continue;
      if (small() && k !== s.node) continue;
      const from = row && small() && k === 'laptop' ? sp.host! : prev;
      const [dx, dy] = [b.x - from.x, b.y - from.y];
      const len = Math.hypot(dx, dy) || 1;
      const start = from.d / 2 + 5 + (small() && from.words === 'right' ? (from.w ?? 0) + 8 : 0);
      const [x1, y1, x2, y2] = [from.x + (dx / len) * start, from.y + (dy / len) * start, b.x - (dx / len) * (b.d / 2 + 6), b.y - (dy / len) * (b.d / 2 + 6)];
      if (s.layout === 'b' && phone() && !small()) continue;
      const d = `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
      out.push(NSpath(d, 'way', `data-n="${k}"`));
      if (k === s.node && s.link !== 'none') out.push(NSpath(d, `lit${s.trouble ? ' bad' : ''}`, `pathLength="1" style="stroke-dasharray:${Math.min(1, s.far / 0.3)} 2"`));
    }
    wires.innerHTML = out.join('');
    // The line of the land itself lights up from me to both ends: that is what being connected looks like.
    const reach = s.link === 'none' || s.trouble === 'away' || s.trouble === 'ended' ? 0 : s.link === 'on' ? 1 : Math.min(1, s.far / 0.55);
    home.el.style.setProperty('--gap', `${((1 - reach) / 2) * shore.w * 1.01}px`);
    home.el.style.setProperty('--reach', `${Math.max(0.01, reach * shore.w * 1.01)}px`);
    home.el.dataset.lit = reach ? 'yes' : 'no';
    draw();
  }
  /** From a node to the places it holds: while they come, and while its card is open. */
  function draw(): void {
    const show = s.link === 'going' ? s.node : s.two && s.card === 'laptop' ? 'laptop' : '';
    const on = Boolean(show) && !nodes[(show || 'host') as At].hidden && plane.current === world.root && !s.open;
    if (!on) return void (threads.innerHTML = '');
    // In the px of the land, behind the places: from the node to the name of what stands above it, or to the rim of what is below.
    const box = home.el.getBoundingClientRect();
    const top = parseFloat(home.el.style.getPropertyValue('--top')) || 0;
    const at = nodes[show as At].querySelector('.ring')!.getBoundingClientRect();
    const [x0, y0, r0] = [at.x + at.width / 2 - box.x, at.y + at.height / 2 - box.y - top, at.width / 2 + 4];
    const { shore } = world.land!;
    threads.setAttribute('viewBox', `0 0 ${shore.w} ${shore.h}`);
    threads.style.height = `${shore.h}px`;
    threads.innerHTML = known().filter((p) => p.at.includes(show as At)).map((p) => {
      const f = plane.element([world.root, `${p.id}|`]);
      const o = f?.querySelector('.orb')?.getBoundingClientRect();
      const u = f?.querySelector('.under-it')?.lastElementChild?.getBoundingClientRect();
      if (!o?.width || !u) return '';
      const [x, y, r] = [o.x + o.width / 2 - box.x, o.y + o.height / 2 - box.y - top, o.width / 2 + 5];
      const end = u.bottom - box.y - top + 6;
      const d = end < y0 - r0
        ? `M${x0} ${y0 - r0}C${x0} ${y0 - r0 - 46} ${x} ${Math.min(y0 - 20, end + (y0 - end) * 0.75)} ${x} ${end}`
        : `M${x0} ${y0 + r0 + 44}C${x0} ${y0 + r0 + 84} ${x + Math.sign(x0 - x) * (r + 60)} ${y} ${x + Math.sign(x0 - x) * r} ${y}`;
      return `<path pathLength="1" d="${d}" data-on="${show === 'laptop' && s.link !== 'going' ? true : awake(p)}"/>`;
    }).join('');
  }

  // ---- the places: faint while their node is not there, with a word on which node they are when there are two ----
  function mark(): void {
    const list = known();
    for (const p of list) {
      const f = plane.element([world.root, `${p.id}|`]);
      if (!f) continue;
      f.toggleAttribute('data-faint', !awake(p));
      const under = f.querySelector<HTMLElement>(':scope > .under-it');
      const text = !s.two || !under ? '' : p.at.length === 2 ? 'Also on Laptop' : p.at[0] !== s.node ? `On ${NAMES[p.at[0]]}` : '';
      const had = under?.querySelector<HTMLElement>('.where');
      if (!text) had?.remove();
      else if (had?.textContent !== text || under!.lastElementChild !== had) { had?.remove(); const e = el('span', 'where'); e.title = text;
        e.append(icon(ICONS.laptop), el('em', '', text)); under!.append(e); }
    }
  }
  new MutationObserver(() => mark()).observe(stage, { childList: true, subtree: true });
  /** A faint place can not be opened, and says why. */
  stage.parentElement!.addEventListener('click', (e) => {
    const f = e.target instanceof Element ? e.target.closest<HTMLElement>('.frame[data-faint]') : null;
    const p = f && plane.current === world.root && known().find((x) => plane.element([world.root, `${x.id}|`]) === f);
    if (!p) return;
    e.stopImmediatePropagation();
    if (s.trouble || p.at.includes(s.node)) say(`“${p.name}” is on ${NAMES[s.node]}, which does not answer now.`);
    else say(`“${p.name}” is on ${NAMES[p.at[0]]}. Connect to it to open the place.`);
  }, true);

  // ---- the card of a node ----
  function tellCard(): void {
    const which = s.card;
    card.hidden = !which || which === 'other' || Boolean(s.open);
    if (card.hidden) return;
    const k = which as Node;
    const linked = k === s.node && s.link === 'on';
    const head = el('div', 'k', k === 'host' ? 'A host, not yours' : 'Yours');
    const rows: HTMLElement[] = [];
    const line = (sign: string, strong: string, text: string): void => { const r = el('div', 'r'); const t = el('span', 't'); t.append(el('strong', '', strong), text); r.append(icon(sign), t); rows.push(r); };
    const bt = el('div', 'bt');
    const close = (): void => set({ card: '' });
    if (k === 'phone') {
      line('key', 'Your master key', ' is here. It adds and removes your other devices.');
      line('prohibit', 'Nothing to connect to.', ' No node runs on a phone.');
      bt.append(pill('Devices and keys', () => set({ card: '', open: 'me' })), pill('Close', close, 'quiet'));
    } else if (linked) {
      line('plugs-connected', 'Connected', k === 'host' ? ' since 9:12. You may read and write.' : ' since a moment ago.');
      line('hard-drives', n(known().filter((p) => p.at.includes(k)).length, 'place'), ' are kept there.');
      bt.append(pill('Open', () => set({ open: 'node', into: k as At, card: '' }), 'fill'), pill('Disconnect', () => set({ link: 'none', far: 0, card: '' })), pill('Close', close, 'quiet'));
    } else if (k === 'laptop' && !s.two) {
      line('moon', 'No answer.', ' It is asleep or off. The places on it can be opened when it is awake.');
      line('info', 'Wake it up', ' to connect. This page can not do that.');
      bt.append(pill('Open', () => set({ open: 'node', into: 'laptop', card: '' })), pill('Close', close, 'quiet'));
    } else if (k === 'laptop') {
      const both = all.filter((p) => p.at.length === 2 && !extra.includes(p)).map((p) => p.name);
      line('laptop', 'Only there: ', `${LAPTOP.map((p) => p.name).join(' and ')}.`);
      line('users-three', 'On both: ', `${both.join(' and ')}. The same place, kept twice.`);
      line('arrows-left-right', 'If you change,', ' these four come alive and the others go faint. Nothing is moved or copied.');
      bt.append(pill('Change to Laptop', () => go('laptop'), 'fill'), pill('Open', () => set({ open: 'node', into: 'laptop', card: '' })), pill('Close', close, 'quiet'));
    } else {
      line('hard-drives', 'You have an account', ' there.');
      line('arrows-left-right', 'If you change,', ' what it keeps comes alive, and what only the other keeps goes faint.');
      bt.append(pill('Connect', () => go('host'), 'fill'), pill('Open', () => set({ open: 'node', into: 'host', card: '' })), pill('Close', close, 'quiet'));
    }
    card.replaceChildren(head, el('h3', '', NAMES[k]), ...rows, bt);
    if (phone()) return void (card.style.left = card.style.top = '');
    const r = nodes[k].querySelector('.ring')!.getBoundingClientRect();
    const [cw, ch] = [card.offsetWidth, card.offsetHeight];
    // At the right of the one that was pressed, where it covers the fewest places.
    const x = Math.max(8, Math.min(innerWidth - cw - 8, k === 'laptop' && small() ? innerWidth : r.x + r.width / 2 - cw / 2));
    const over = r.y - ch - 14;
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(over > nav() + 6 ? over : Math.min(innerHeight - ch - 8, r.bottom + 60))}px`;
  }

  // ---- gone into ----
  let opened = '';
  function open(): void {
    const now = s.open ? `${s.open} ${s.into} ${s.link} ${s.node} ${s.two} ${look.chosen}` : '';
    if (now === opened) return;
    const fresh = !opened || opened.split(' ')[0] !== s.open;
    opened = now;
    if (!s.open) return void level.classList.remove('on');
    const from = (s.open === 'me' ? me.querySelector('.ring')! : s.open === 'node' ? nodes[s.into].querySelector('.ring')! : document.querySelector('.bar [data-node]') ?? me).getBoundingClientRect();
    level.style.setProperty('--x', `${from.x + from.width / 2}px`);
    level.style.setProperty('--y', `${from.y + from.height / 2 - nav()}px`);
    level.replaceChildren(inside(s, { set, say, look, connect: (k) => { set({ open: '' }); go(k); }, signOut: () => { back = false; set({ ...first, layout: s.layout }); } }));
    level.style.top = `${nav()}px`;
    if (fresh) { level.classList.remove('on'); void level.offsetWidth; }
    level.classList.add('on');
  }

  // ---- the window of coasys.id, drawn ----
  function sign(): void {
    win.hidden = s.id !== 'window';
    if (win.hidden || win.childElementCount) return void (win.hidden && win.replaceChildren());
    const bar = el('div', 'me-winbar');
    bar.append(icon('lock-simple'), 'coasys.id');
    const pic = el('span', 'pic');
    pic.style.backgroundImage = `url("${ME.picture}")`;
    const no = pill('Not now', () => { making = false; win.replaceChildren(); set({ id: 'no' }); }, 'quiet');
    if (making) {
      const sign = el('span', 'pic key');
      sign.append(icon('device-mobile'));
      win.append(bar, sign, el('h3', '', phone() ? 'Create it on this phone' : 'Take your phone'), el('p', '', 'An ID begins on a phone, because the master key stays there. You check your e-mail and write down 12 words. Then this browser is added.'), pill('Go on as if that were done', () => { making = false; win.replaceChildren(); set({ id: 'yes' }); }, 'fill'), no);
      return;
    }
    const yes = pill('Yes, it is me', () => { win.replaceChildren(); set({ id: 'yes' }); }, 'fill');
    win.append(bar, pic, el('h3', '', 'Go on as Mira Okafor?'), el('p', '', 'Coasys Browser wants to know who you are and where your nodes are. It gets no key.'), yes, no);
  }

  // ---- all of it ----
  let ticking = 0;
  /** The way to a node: what is on it comes one after the other. */
  function run(): void {
    cancelAnimationFrame(ticking);
    const t0 = performance.now();
    const step = (): void => {
      const far = Math.min(1, (performance.now() - t0) / GOING);
      if (s.link !== 'going') return;
      if (far >= 1) return set({ link: 'on', far: 1 });
      s = { ...s, far };
      paint();
      ticking = requestAnimationFrame(step);
    };
    ticking = requestAnimationFrame(step);
  }
  function go(node: At): void {
    back = true;
    set({ node, link: 'going', far: 0, card: '', trouble: '', open: '' });
    run();
  }
  let layout = '';
  function paint(): void {
    const { shore } = (world.links(world.root), world.land!);
    Object.assign(root.dataset, { mockLayout: s.layout, mockId: s.id, mockLink: s.link, mockSize: small() ? 'small' : 'big', mockOpen: s.open });
    if (layout !== s.layout) {
      layout = s.layout;
      const to = s.layout === 'a' ? land : quay;
      to.append(wires, words, me, ...Object.values(nodes));
      if (s.layout === 'a') home.el.append(land);
      else land.remove();
      quay.hidden = s.layout === 'a';
    }
    land.style.height = `${shore.h}px`;
    quay.style.height = `${quayHigh()}px`;
    const sp = spots(shore);
    put(me, sp.me);
    for (const k of ['host', 'laptop', 'phone', 'other'] as const) put(nodes[k], sp[k]);
    words.hidden = !sp.note;
    if (sp.note) Object.assign(words.style, { left: `${sp.note.x}px`, top: `${sp.note.y}px`, width: `${sp.note.w}px` });
    write();
    mark();
    lines(shore);
  }
  function set(next: Partial<State>): void {
    s = { ...s, ...next };
    if (s.link === 'on') back = true;
    // The land goes on a little under the bent edge of the harbour.
    const high = s.layout === 'b' ? (phone() ? 78 + told() : 84) - 16 : 0;
    const other = world.harbour !== high || layout !== s.layout;
    world.harbour = high;
    connect();
    if (other) dispatchEvent(new Event('resize'));
    paint();
    tellCard();
    open();
    sign();
    switcher();
    tell();
  }
  const here = (): void => { const away = plane.current !== world.root; root.toggleAttribute('data-mock-away', away); if (away && s.card) set({ card: '' }); draw(); };
  plane.listeners.states.add(() => { paint(); here(); });
  plane.listeners.path.add(here);
  plane.listeners.moving.add((on) => root.toggleAttribute('data-mock-moving', on));
  addEventListener('resize', () => setTimeout(() => { paint(); tellCard(); }, 60));
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || (!s.open && !s.card)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    set(s.card ? { card: '' } : { open: '' });
  }, true);
  mocked.me = () => (s.id === 'yes' ? ME : { name: 'Me', did: '', hue: 0, picture: '' });
  mocked.crumb = () => (s.open === 'me' ? ME.name : s.open === 'node' ? NAMES[s.into] : s.open === 'app' ? 'This app' : '');
  mocked.press = {
    me: () => (s.id === 'yes' ? set({ open: s.open === 'me' ? '' : 'me', card: '' }) : begin()),
    gear: () => set({ open: s.open === 'app' ? '' : 'app', card: '' }),
    out: () => { const had = Boolean(s.open); if (had) set({ open: '' }); return had; },
  };

  // ---- the switch of the mock-up itself ----
  const sw = el('div', 'me-switch');
  if (!q.has('bare')) document.body.append(sw);
  function switcher(): void {
    if (q.has('bare')) return;
    const b = (text: string, title: string, on: boolean, run: () => void): HTMLElement => { const x = button(on ? 'on' : ''); x.textContent = text; x.title = title; x.onclick = run; return x; };
    const same = (x: Partial<State>): boolean => { const w: State = { ...first, ...x }; return (Object.keys(w) as (keyof State)[]).every((k) => k === 'layout' || k === 'far' || k === 'card' || (k === 'into' && s.open !== 'node') || w[k] === s[k]); };
    sw.replaceChildren(el('i', '', 'Mock-up'), b('A', 'Me on the shore', s.layout === 'a', () => set({ layout: 'a' })), b('B', 'Me at the bottom', s.layout === 'b', () => set({ layout: 'b' })), el('i', '', '·'),
      ...Object.entries(SCENES).sort(([a], [c]) => a.localeCompare(c)).map(([k, x]) => b(k, x.label, same(x.s), () => { void plane.go([world.root]); cancelAnimationFrame(ticking); back = x.s.link === 'on'; if (x.s.link === 'going') { set({ ...first, layout: s.layout, ...x.s, far: 0 }); return run(); } set({ ...first, layout: s.layout, ...x.s }); })));
  }
  set({});
  void EXAMPLES;
  Object.assign(window, { mock: { set, go, get state() { return s; }, SCENES } });
}
