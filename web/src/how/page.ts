/**
 * How a perspective is shared, as a page that slides up over it (`me/layer.ts`): how it stands now, over what, who is reached, what is
 * sealed, and folded below that what a developer wants to know. It asks nobody but `HowAsks`, and only while it is open.
 */
import { botMark, countWords } from '../kinds/botof';
import { el, layer, press } from '../me/layer';
import { tintOf } from '../appearance/look';
import { hide } from './hide';
import type { Face } from './ring';
import { kindOf, type Over, signOf } from './signs';
import { clock, type How, howOf, openOf, runs, type Status } from './words';

export interface HowNow { /** Which perspective. */ id: string; name: string; over?: Over; sync: string; me: string; people: Face[] }
export interface LogLine { seq: number; at: number; level: string; text: string }
export interface HowAsks {
  now(): HowNow | undefined;
  /** What the host last said, and whether this sign-in may ask it. */
  status(): { said?: Status; may: boolean };
  /** Ask again, and tell the page. */
  again(): Promise<void>;
  online(id: string): Promise<string[] | undefined>;
  log(id: string, after?: number): Promise<{ lines: LogLine[]; next: number; dropped: boolean } | undefined>;
  /** What Holochain says of its network at the host. `no`: a sentence why not. */
  holochain(id: string): Promise<{ metrics: string; infos: string[] } | { no: string }>;
}

const EVERY = { status: 2000, log: 2000, online: 10_000 };
const KEPT = 1000;
const LEVELS = ['error', 'warn', 'info', 'debug', 'trace'];
/** Only what changed is written: who reads or has marked something is not disturbed. */
const set = (e: HTMLElement, text: string): void => { if (e.textContent !== text) e.textContent = text; e.hidden = !text; };
const size = (n: number): string => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function howPage(asks: HowAsks): { el: HTMLDialogElement; readonly opened: boolean; open(): void; close(): void; draw(): void } {
  let timers: number[] = [];
  let online: string[] | undefined;
  let of = '';
  let lines: LogLine[] = [];
  let next: number | undefined;
  let reading = false;
  let noLog = false;

  const it = layer('how', 'how-title', () => {}, () => { for (const t of timers) clearInterval(t); timers = []; });
  it.el.classList.add('how-page');
  const main = el('main', 'how');
  it.body.append(main);

  const head = el('header');
  const sign = el('span', 'how-big');
  const title = el('h1', '', 'How it is shared');
  title.id = 'how-title';
  const where = el('p', 'how-where');
  const words = el('div');
  words.append(title, where);
  head.append(sign, words);

  const part = (name: string, titled: string): [HTMLElement, HTMLElement] => {
    const box = el('section');
    box.dataset.part = name;
    const h = el('h2', '', titled);
    h.id = `how-${name}`;
    box.setAttribute('aria-labelledby', h.id);
    const inner = el('div');
    box.append(h, inner);
    return [box, inner];
  };
  const [state, stateIn] = part('state', 'Now');
  const say = el('p', 'how-say');
  say.setAttribute('role', 'status');
  const more = el('ul', 'how-more');
  stateIn.append(say, more);
  const [over, overIn] = part('over', 'Over what');
  const [people, peopleIn] = part('people', 'Who is reached now');
  const [open, openIn] = part('open', 'What is sealed, and what is seen');

  // ---- for developers ----
  const dev = el('details', 'how-dev');
  dev.append(el('summary', '', 'For developers'));
  const facts = el('dl', 'how-facts');
  const warn = el('p', 'how-warn', 'What follows is written by the link language. Tokens, keys and invitations are taken out, but it can hold names and addresses of people. Look before you give it to somebody.');
  const tools = el('div', 'how-tools');
  const filter = el('input');
  filter.type = 'search';
  filter.placeholder = 'Filter';
  filter.setAttribute('aria-label', 'Filter the log');
  const level = el('select');
  level.setAttribute('aria-label', 'From which level on');
  for (const [v, t] of [['trace', 'All of it'], ['info', 'Info and above'], ['warn', 'Warnings and errors'], ['error', 'Errors only']]) { const o = el('option', '', t); o.value = v; level.append(o); }
  const shownLines = (): LogLine[] => { const [q, most] = [filter.value.trim().toLowerCase(), LEVELS.indexOf(level.value)]; return lines.filter((l) => LEVELS.indexOf(l.level) <= most && (!q || l.text.toLowerCase().includes(q))); };
  const asText = (): string => shownLines().map((l) => `${l.at ? new Date(l.at).toISOString() : ''} ${l.level.toUpperCase().padEnd(5)} ${l.text}`.trim()).join('\n');
  const told = el('span', 'how-told');
  told.setAttribute('role', 'status');
  const tell = (text: string): void => { told.textContent = text; setTimeout(() => (told.textContent === text && (told.textContent = '')), 2500); };
  const copy = press('Copy', () => void navigator.clipboard.writeText(asText()).then(() => tell('Copied'), () => tell('This browser does not let the page copy')));
  const save = press('Save as a file', () => {
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([asText()], { type: 'text/plain' }));
    a.download = 'link-language-log.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  tools.append(filter, level, copy, save, told);
  const log = el('pre', 'how-log');
  log.tabIndex = 0;
  log.setAttribute('aria-label', 'What the link language wrote');
  const net = el('div', 'how-net');
  dev.append(facts, el('h3', '', 'What the link language wrote'), warn, tools, log, net);

  const drawLog = (): void => {
    const low = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
    const list = shownLines();
    log.replaceChildren(...(list.length ? list.map((l) => { const row = el('span', 'l'); row.dataset.level = l.level; row.append(el('i', '', l.at ? new Date(l.at).toLocaleTimeString('en-GB') : ''), el('b', '', l.level), ` ${l.text}\n`); return row; }) : [el('span', 'none', noLog ? 'This sign-in may not read the log, or your host has none.' : lines.length ? 'Nothing in it has these letters.' : 'Nothing is in it yet. It fills while the language works.')]));
    if (low) log.scrollTop = log.scrollHeight;
  };
  filter.oninput = level.onchange = drawLog;
  const readLog = async (): Promise<void> => {
    const { id } = asks.now() ?? {};
    if (!id || reading || !dev.open || !it.opened) return;
    reading = true;
    const got = await asks.log(id, next).catch(() => undefined);
    reading = false;
    if (id !== of) return;
    if (!got) return void (!lines.length && !noLog && ((noLog = true), drawLog()));
    noLog = false;
    if (got.dropped && lines.length) lines.push({ seq: 0, at: 0, level: 'warn', text: '— lines are missing here: it wrote faster than it was read, or began anew —' });
    next = got.next;
    if (!got.lines.length && !got.dropped && log.childElementCount) return;
    lines = [...lines, ...got.lines.map((l) => ({ ...l, text: hide(l.text) }))].slice(-KEPT);
    drawLog();
  };
  const readNet = async (): Promise<void> => {
    const { id, over: o } = asks.now() ?? {};
    net.replaceChildren();
    if (!id || o?.way !== 'holochain') return;
    const got = await asks.holochain(id);
    if (id !== of) return;
    net.append(el('h3', '', 'What Holochain says of its network at your host'));
    if ('no' in got) return void net.append(el('p', '', got.no));
    // It is of the whole host, and not of this perspective.
    net.append(el('p', '', 'This is about all that Holochain does at your host, and not only this perspective.'));
    for (const [name, text] of [['Network', got.metrics], [`Hosts it knows (${got.infos.length})`, got.infos.join('\n')]]) {
      const d = el('details');
      let laid = text;
      try { laid = JSON.stringify(JSON.parse(text), null, 1); } catch { /* It is shown as it came. */ }
      d.append(el('summary', '', name), el('pre', 'how-log', hide(laid) || 'Nothing.'));
      net.append(d);
    }
    net.append(press('Read it again', () => void readNet()));
  };
  dev.addEventListener('toggle', () => { if (dev.open) void readLog(), void readNet(); });

  main.append(head, state, over, people, open, dev);

  const drawPeople = (n: HowNow): void => {
    const here = new Set(online ?? n.people.filter((p) => p.on).map((p) => p.did));
    const others = n.people.filter((p) => p.did !== n.me);
    // Somebody can be here before the list of members has them.
    const all = [...others, ...[...here].filter((d) => d !== n.me && !others.some((p) => p.did === d)).map((did) => ({ did, name: '', hue: 0 }) as Face)].map((p) => ({ ...p, on: here.has(p.did) })).sort((a, b) => Number(b.on) - Number(a.on));
    const now = JSON.stringify([all, n.over?.way, Boolean(online)]);
    if (peopleIn.dataset.now === now) return;
    peopleIn.dataset.now = now;
    const on = all.filter((p) => p.on).length;
    const bots = all.filter((p) => p.ofName).length;
    const list = el('ul', 'how-people');
    for (const p of all.slice(0, 60)) {
      const row = el('li');
      row.toggleAttribute('data-on', p.on);
      const dot = el('span', 'dot', p.picture ? '' : ([...p.name][0] ?? '?').toUpperCase());
      dot.dataset.tint = tintOf(p.hue);
      if (p.picture) dot.style.backgroundImage = `url(${JSON.stringify(p.picture)})`;
      row.append(dot, el('span', '', p.name || 'Somebody without a name'), ...(p.ofName ? [botMark(p.ofName)] : []), el('em', '', p.on ? 'here now' : 'not here'));
      list.append(row);
    }
    const counted = bots ? countWords(all.length - bots, bots) : '';
    peopleIn.replaceChildren(el('p', '', !all.length ? (n.people.length || online ? 'Nobody else is in it, as far as your host knows.' : 'Not known: this sign-in may not ask who is in it.') : counted || (on ? (all.length === 1 ? 'The only other one.' : on === all.length ? `All ${on} others.` : `${on} of ${all.length} others.`) : n.over?.way === 'holochain' ? 'Nobody else now. What you write goes to them when they and you are here at the same time.' : n.over?.way === 'server' ? 'Nobody else now. What you write waits for them at the server.' : 'Nobody else now.')), list);
    if (all.length > 60) peopleIn.append(el('p', '', `and ${all.length - 60} more`));
  };
  const row = (box: HTMLElement, k: string, v: string): void => { if (v) box.append(el('dt', '', k), el('dd', '', v)); };
  function draw(): void {
    const n = asks.now();
    if (!n || !it.opened) return;
    if (n.id !== of) {
      of = n.id;
      [online, lines, next, noLog] = [undefined, [], undefined, false];
      delete peopleIn.dataset.now;
      log.replaceChildren();
    }
    const { said, may } = asks.status();
    const how: How = howOf(said, n.over, n.sync);
    if (n.over?.way === 'holochain' && how.mood === 'ok' && online && !online.some((d) => d !== n.me)) how.more.unshift('That is as far as your host can see: nobody else is here now who could have more.');
    if (!may && how.mood !== 'off') how.more.push('More than that this sign-in may not read.');
    main.dataset.mood = how.mood;
    const drawn = signOf(n.over?.way ?? 'unknown');
    if (sign.dataset.now !== drawn) (sign.dataset.now = drawn), (sign.innerHTML = drawn);
    set(where, n.name);
    set(say, how.say);
    if (more.dataset.now !== how.more.join('|')) (more.dataset.now = how.more.join('|')), more.replaceChildren(...how.more.map((t) => el('li', '', t)));
    const o = n.over;
    const facts1 = JSON.stringify([o]);
    if (overIn.dataset.now !== facts1) {
      overIn.dataset.now = facts1;
      const list = el('dl', 'how-facts');
      row(list, 'By', !o ? 'Not known: your host does not say it to this sign-in.' : kindOf(o.way) === 'server' ? 'A server in the middle' : o.way === 'holochain' ? 'Holochain, from host to host: there is no server' : 'A way this browser does not know');
      if (o && kindOf(o.way) === 'server') row(list, 'Server', [o.host, runs(o)].filter(Boolean).join(' · '));
      row(list, 'Link language', o?.name ?? '');
      overIn.replaceChildren(list);
      const { shut, seen, note } = openOf(o);
      const ul = (items: string[]): HTMLElement => { const u = el('ul'); u.append(...items.map((t) => el('li', '', t))); return u; };
      openIn.replaceChildren(...(shut.length ? [el('p', '', o?.way === 'server' ? 'Sealed:' : 'On the way:'), ul(shut)] : []), el('p', '', note), ...(seen.length ? [ul(seen)] : []));
      if (dev.open) void readNet();
    }
    drawPeople(n);
    const l = said?.language;
    const now = JSON.stringify([said?.sync, said?.outbound, said?.store, l, said?.state]);
    if (facts.dataset.now !== now) {
      facts.dataset.now = now;
      facts.replaceChildren();
      const at = (t?: number): string => (t ? clock(t) : '');
      row(facts, 'State', said?.state ?? 'not known');
      row(facts, 'Last sync', at(said?.sync?.lastAt));
      row(facts, 'Next sync', at(said?.sync?.nextAt));
      row(facts, 'Last error', said?.sync?.lastError ? `${at(said.sync.lastErrorAt)} ${hide(said.sync.lastError)}` : '');
      row(facts, 'Last error of sending', hide(said?.outbound?.lastCommitError ?? ''));
      row(facts, 'Links', said?.store ? `${said.store.links ?? 0}, shared ${said.store.sharedLinks ?? 0}` : '');
      row(facts, 'Language', l?.address ? `${l.address}${l.loaded ? '' : ' (not running now)'}` : '');
      row(facts, 'Calls into it', l?.loaded ? `${l.calls ?? 0}, ${l.errors ?? 0} failed, ${l.inFlight ?? 0} running, ${(l.meanCallMs ?? 0).toFixed(1)} ms each` : '');
      row(facts, 'Its memory', l?.heap?.usedBytes ? size(l.heap.usedBytes) : '');
      row(facts, 'On disk', l?.storageBytes ? size(l.storageBytes) : '');
      for (const [k, v] of Object.entries(l?.report ?? {})) row(facts, `Says: ${k}`, /At$/.test(k) && typeof v === 'number' ? at(v) : hide(String(v)));
    }
  }
  const whoIsOn = async (): Promise<void> => { const { id } = asks.now() ?? {}; if (!id) return; const got = await asks.online(id).catch(() => undefined); if (got && id === of) (online = got), draw(); };
  return {
    el: it.el,
    get opened() { return it.opened; },
    open() {
      if (it.opened || !asks.now()) return;
      dev.open = false;
      it.open();
      draw();
      void asks.again().then(draw);
      void whoIsOn();
      const every = (ms: number, f: () => unknown): number => window.setInterval(() => document.hidden || f(), ms);
      timers = [every(EVERY.status, () => asks.again().then(draw)), every(EVERY.log, readLog), every(EVERY.online, whoIsOn)];
    },
    close: () => it.close(),
    draw,
  };
}
