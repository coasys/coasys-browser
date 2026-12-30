// First: after a log out, what starts with what is kept finds nothing.
import './app/logout';
import '@we/tokens/css';
import '@we/tokens/css/fonts';
import '@we/themes';
import '@we/components/styles';
import '@we/block-solid/styles';
import '@we/primitives';
import './workspace/plane.css';
import './panels/agent.css';
import './panels/ask.css';

import { injectDSInteropStyles } from '@we-src/dsInterop';

import mark from './mark.svg?raw';
import { Ask, type Tab } from './panels/ask';
import { addPort, engine, engineCosts, pokeAll, send, trust, hold, missingFunctions, mountView, open as openAt, refused, watch } from './engine/engine';
import { packIcons } from './appearance/icons';
import { TemplateGraph, TreeCanvas, treeCost } from './map/graph';
import { DnaMap } from './dna/dna-board';
import { handWorld } from './workspace/hand';
import { coded, EXAMPLES, split } from './workspace/levels';
import { CHECKS } from './app/build';
import { Calls, type Media, type MediaSession } from './calls/call';
import { files, Hands } from './workspace/hands';
import { icon } from './appearance/icon';
import { door } from './ad4m/door';
import { doorway } from './workspace/way';
import { BEGIN } from './app/brand';
import { CONNECT } from './app/universe';
import type { Ad4mSpaces } from './ad4m/spaces';
import { traffic, trial } from './ad4m/reader';
import { calibrate, motions, screenInterval, stats } from './workspace/meter';
import { Hints, Horizon, Rail } from './panels/chrome';
import { Ground } from './workspace/ground';
import { Home } from './home/home';
import './home/home.css';
import './how/ring.css';
import './how/how.css';
import './me/me.css';
import { Listing, turn } from './panels/listing';
import { SOURCE, viewFact } from './map/mapviews';
import { Ways, type Way } from './panels/viewswitch';
import { Strip } from './panels/sift';
import './panels/list.css';
import './map/map.css';
import './dna/dna.css';
import { MapCall } from './calls/mapcall';
import { MemorySpace } from './workspace/memory';
import { type Device, MySide, type Opens, SAYS } from './home/myside';
import { MapView } from './map/mapview';
import { appLink, askToJoin, followed, forgetWhere, keepWhere, takeLink, wanted, whereWas } from './workspace/goto';
import { JOIN } from './node/description';
import { takesPart } from './kinds/takes';
import { CallNodes, nameOfCall } from './calls/callnodes';
import { CallPage } from './calls/callpage';
import { Maybes } from './calls/maybes';
import { Suggest } from './calls/suggest';
import { allowed, arranging, el, Panel } from './panels/panel';
import { showCard, whoFrom } from './people/profile';
import './people/profile.css';
import { tintOf } from './appearance/look';
import { hueOf, plainly, titleOf } from './kinds/names';
import { Inspector } from './panels/inspector';
import { Outline } from './panels/outline';
import { Look } from './appearance/theme';
import { Ties } from './map/ties';
import { HEAD, node, part, textOf, type Tree } from './engine/tree';
import { Unread } from './panels/unread';
import { SinceLine } from './panels/sinceline';
import { Plane, type World } from './workspace/plane';
import { coverWindow, lists, MACHINES, mountDna, sheets } from './workspace/mount';
import { type Aim, asideOf } from './dna/aside';
import { Flip } from './dna/flip';
import { AI_BY_CONNECT, ASK_AI, NO_AI } from './node/byConnect';
import { provide } from './engine/renderer';
import { MachineSource } from './machine';
import { fakeMachine } from './machine/fake';
import { offered } from './engine/can';
import { cssOf } from './kinds/stand';
import { bindDeed, bindTold, change, DnaPages, drafted, helper, install, line as askSeat, living, showing, sets, bringIn } from './dna/dna-page';
import { draftIn, sketch } from './agent/sketch';
import { kindShapes } from './agent/use';
import { treeOf } from './workspace/preview';
import { factsOf, labelsOf, whoOf, questionsOf, setOf } from './dna/dna-map';
import { EmptyPlace } from './dna/empty';
import { AgentPanel, NAME, type Spot } from './agent/panel';
import type { Known } from './agent/words';
import { Preview } from './workspace/preview';
import { Others } from './people/around';
import { tieOfMap } from './map/connect';
import { askBelow, Drag, pinPart } from './map/drag';
import { Joins } from './map/joins';
import { Fly } from './calls/fly';
import { gate } from './machine/gate';
import { Host } from './machine/host';
import { Sound } from './machine/sound';
import { Guide } from './home/guide';
import { EXAMPLE, BEGINNINGS } from './workspace/scenario';
import { linkLine } from './panels/linkpick';
import { lookLine } from './appearance/looking';
import { dressNext } from './ad4m/dress';
import { known as knownLinks } from './node/links';
import { bundleDna, type Dna, dnaOf, joined, makeSpace, READY, WE_KEPT } from './ad4m/dna';
import { ofBundle } from './dna/dna';
import type { Rpc } from './node/rpc';
import { named, readMe } from './node/meRead';
import { Flows } from './how/flow';
import { HowShared } from './how/how';
import type { LogLine } from './how/page';
import type { Status as HowStatus } from './how/words';
import { type Layer, layer, layerOpen } from './me/layer';
import { byHand, canHere, desktopStep, identityPage, keyUrl, thisHand, whenSeen, type Holder, type IdentityPage, type KeyAct } from './me/id';
import { mePage, type KeyPlan, type Part, PARTS } from './me/page';
import { askDraft, draftBar } from './me/draft';
import { hostSaid, SAYS as PUBLIC } from './me/public';
import { openPublicDraft, publishPublic, reviewPublic, seePublic, throwPublic } from './node/publicDraft';
import type { Change, MeKnown } from './me/words';
import { file, names } from './engine/trees';
import { onHostSettings, openHostPages } from './panels/hostOpen';
import { homeOf, PAGES, type Place, Sheet } from './panels/sheet';
import { remembered } from './app/remembered';
import { peopleIn, Side } from './panels/side';
import { atOnce, Hang } from './kinds/hang';
import { leadsToPerson, WE_WHO, WE_WORDS } from './ad4m/words';
import { Tools } from './panels/tools';
import './panels/tools.css';
import { DELETED } from './panels/undo';
import { type Mode, ONE, Shown } from './workspace/world';

const q = new URLSearchParams(location.search);
const num = (name: string, fallback: number) => (q.has(name) ? Number(q.get(name)) : fallback);

injectDSInteropStyles();
packIcons();
provide('TreeCanvas', TreeCanvas);
provide('GraphView', TemplateGraph);
provide('DnaMap', DnaMap);

// `?cards=0`: things without the views for their kind, to measure what these cost.
/** The program around this page, with a node of its own: then no example of one is shown. */
const host = await Host.find();
const world = await Shown.load(num('copies', 0), q.get('cards') !== '0', host && MACHINES[0]);
// The machine below the node. A web page can not see it; the checks have one that is not real.
const machine: MachineSource = new MachineSource(host ?? (CHECKS && q.has('machine') ? fakeMachine() : undefined), () => pokeAll(MACHINES[0]), () => [sound.thing()]);
const sound = new Sound(() => machine.tell());
addPort(MACHINES[0], machine);
if (host) files.pick = host.file;
const look = new Look((id) => world.theme(id));
const shown: World = q.get('scene') === 'hand' ? handWorld(num('copies', 7), num('nodes', 300)) : world;
const ground = new Ground(world);
const top = el('div', 'bar');
const stage = el('div', 'stage');
/** What a flight cost, for the measurement. */
const meter = el('div', 'meter');
meter.hidden = !q.has('meter');
document.getElementById('app')!.append(ground.el, stage, top, meter);
/** What there is to say, one below the other, and how much room it takes from the page under it. */
const sayings = el('div', 'sayings');
document.body.append(sayings);
if (host) sayings.append(gate(host));
new ResizeObserver(() => {
  const h = sayings.offsetHeight;
  document.documentElement.style.setProperty('--said', h ? `${h + 20}px` : '0px');
}).observe(sayings);
/** What did not work, in words: a line for some seconds. */
const saying = el('div', 'saying');
saying.setAttribute('role', 'status');
saying.hidden = true;
let quiet = 0;
const say = (text: string, ...acts: { label: string; run: () => void }[]): void => {
  saying.textContent = text;
  for (const act of acts) {
    const b = el('button', '', act.label);
    b.type = 'button';
    b.onclick = () => (say(''), act.run());
    saying.append(b);
  }
  saying.hidden = !text;
  clearTimeout(quiet);
  quiet = window.setTimeout(() => (saying.hidden = true), DELETED);
};

// ---- beside a level: one panel, with Talk, About and Agent ----

/** The connection that is there: what carries the sound and pictures of a call, and the agent. */
let carrier: Pick<Ad4mSpaces, 'media' | 'sources' | 'hears' | 'transcribe' | 'agents' | 'spaceOf' | 'addressOf' | 'placeAt' | 'faceNow' | 'how' | 'host' | 'url'> | undefined;

const phone = (): boolean => innerWidth < 700;
// A link to one thing is taken out of the address bar before anything else reads it, and kept till it was followed.
takeLink(sessionStorage);
/** What somebody wants beside a level: at the right the place itself (`about`), at the left the outline. `talk` is what was said, over the line at the bottom or, pinned, at the left. Shut at first, and kept. */
const asked = new Set((localStorage.getItem('dock') ?? '').split(',').filter(Boolean).map((w) => (w === 'agent' ? 'talk' : w)));
/** The talk and the agent stand at the left instead of over the line at the bottom. A phone has no room for that. */
const PIN = 'ask-pin';
const pinned = (): boolean => !phone() && localStorage.getItem(PIN) === 'yes';
/** The outline dropped down over the canvas, until one has found something. With a pin it is a column (`outline` in `asked`). */
let dropped = false;
type Left = 'outline' | 'talk' | 'agent';
let panel: Panel | undefined;
/** Where something was said while I was elsewhere. The head of a space says it, and nobody is asked for more. */
const unread = new Unread(localStorage, (source) => openAt(source, '', HEAD));
const newsChanged = (): void => void queueMicrotask(() => { side.heard(); if (!plane.moving) plane.sync(), tell(); ask.look(); });
/** The space one is in, and those at home. */
const lookForNews = (): void => { let other = false; for (const s of new Set([split(plane.current).source, ...(carrier?.sources() ?? [])])) if (carrier?.spaceOf(s)) other = unread.look(s) || other; if (other) newsChanged(); };
addEventListener('storage', (e) => { if (e.key === 'talk-read') unread.again(), lookForNews(); });
let tools: Tools | undefined;
let maybes: Maybes | undefined;
let callNodes: CallNodes | undefined;
let callPage: CallPage | undefined;
/** The call whose page somebody shut. */
let pageShut = '';
/** Whether the page of a call stands beside its canvas. */
const callBeside = (id: string): boolean => shown === world && world.modeOf(id) === 'data' && Boolean(callPage?.is(id)) && (pageShut !== id || asked.has('about'));
let showPerson = (_did: string): void => {};
const side = new Side((id) => (shown === world ? world.at(id) : undefined), q.has('why'), (did) => showPerson(did), () => calls, (source, address, at) => { if (unread.saw(source, address, at)) newsChanged(); }, (source, id) => {
  // On a phone the talk lies over the map: it gives way to what one goes to.
  if (phone()) shut('talk');
  if (world.allOf(source)) return maybes?.begin(source, id);
  void plane.go(world.wayTo(`${source}|`, `${source}|${coded(id)}`));
});
/** Whether the place itself is shown at the right of a level. */
const docked = (id: string): boolean => asked.has('about') && shown === world && id !== world.root && id !== world.node && world.modeOf(id) !== 'raw' && Boolean(world.panel(id));
/** What stands at the left of a level: the talk where one can talk, the agent where there is one, or the outline. */
const west = (id: string): '' | Left => {
  if (shown !== world || id === world.node || world.modeOf(id) === 'raw') return '';
  if (dropped) return 'outline';
  if (asked.has('talk') && pinned() && writesAt(id)) {
    if (ask.target === 'agent' && agent.offers(spotOf(id))) return 'agent';
    if (side.offers(talksAt(id))) return 'talk';
  }
  return asked.has('outline') ? 'outline' : '';
};
/** To where this is set up: a kind of thing of the host, or a page of one of the three places. */
const toSetup = (name: string): void => toPlace(name);
const preview = new Preview();
const agentsOf = (source: string) => (carrier?.spaceOf(source) ? carrier.agents : undefined);
helper.ready = async (source) => (await agentsOf(source)?.ready())?.open ?? false;
helper.propose = async (source, text, stop) => { const [port, space] = [agentsOf(source), carrier?.spaceOf(source)]; return port && space ? sketch(port, space, text, treeOf, kindShapes(source), stop) : 'This place is on no host one is connected to'; };
/** The space one can write to at a level: there the line at the bottom is. Not at home, at the examples or at the node. */
const writesAt = (id: string): string | undefined => {
  if (shown !== world || id === world.root || id === world.node) return undefined;
  const { source } = split(id);
  return world.isSpace(`${source}|`) && world.has(`${source}|`) ? source : undefined;
};
/** The level whose chat one writes to: the thing one is at, or the place it is in where nothing can be said about the thing itself. */
const talksAt = (id: string): string => (side.chats(id) || !writesAt(id) ? id : `${split(id).source}|`);
/** The agent of the node, for the space a level is in. */
const agent = new AgentPanel(agentsOf, world.brings, preview, {
  setup: toSetup,
  show: (source, kind) => void plane.go(world.wayTo(`${source}|`, `${source}|${coded(kind)}`)),
  connect: () => document.querySelector<HTMLButtonElement>('.ad4m > .open')?.click(),
  thing: (source, address) => void lead(source, address),
  hangs: (parent, kind) => hang.way(hang.idOf(parent), kind),
  sees: (source) => {
    const m = world.allOf(source);
    const address = (id: string) => split(id).address;
    const known = (i: number): Known => { const t = m!.things[i]!; const up = m!.by[i]!; return { id: address(t.id), name: t.name, kind: t.kind, ...(t.state ? { state: t.state } : {}), ...(up >= 0 && up !== m!.heap ? { up: address(m!.things[up]!.id) } : {}) }; };
    const id = hands.chosen && split(hands.chosen).source === source ? hands.chosen : split(plane.current).address ? plane.current : undefined;
    const i = id ? m?.at.get(id) : undefined;
    const t = id ? world.tree(id) : undefined;
    const chosen = i !== undefined ? known(i) : t?.[0] === 'RECORD' ? { id: address(id!), name: titleOf(t), kind: textOf(t, 'OF') ?? '' } : undefined;
    const fields = t ? t[3].filter((c) => /^[a-z]/.test(c[0]) && typeof c[1] !== 'object' && !/^data:/.test(String(c[1]))).map((c) => `${c[0]}: ${JSON.stringify(String(c[1]).slice(0, 200))}`).join(', ') : '';
    // The newest first is what one asks about most; what hangs on them says so.
    const all = m ? m.things.map((_, k) => k).filter((k) => k !== m.heap) : [];
    return {
      // On the back one looks at what the place is made of, all of it or one word of it.
      as: flip.at ? `the DNA of the place (its other side, not the map)${flip.at.word ? `, at ${/^@/.test(flip.at.word) ? 'the module' : 'the kind'} ${JSON.stringify(flip.at.word.replace(/^@/, ''))}` : ''}` : world.modeOf(plane.current) === 'list' ? 'a list' : 'a map',
      ...(chosen ? { chosen: { ...chosen, fields } } : {}), ...(m ? { things: all.slice(0, 200).map(known), many: all.length } : {}),
    };
  },
  form: (source, shape) => { const d = draftIn(shape); if (d) drafted(source, d); },
});
/** To a thing that was named: it is chosen where it stands. On a phone the sheet gives way. */
const lead = async (source: string, address: string): Promise<void> => {
  const level = `${source}|`;
  const id = `${source}|${coded(address)}`;
  if (phone()) shut('talk');
  // It is shown on the map: a row of the list is not where one is led.
  if (world.modeOf(plane.current) === 'list') mode('data'), await rest();
  if (flip.at) await flip.close();
  if (split(plane.current).source !== source) await plane.go(world.wayTo(level)), await rest();
  if (plane.where(id) || !ONE) return void showThing(id);
  if (await choose(id, 4000, () => split(plane.current).source === source)) return;
  await plane.go(world.wayTo(level)), await rest();
  if (!(await choose(id, 6000, () => plane.current === level))) say('It is not among those that have room here.');
};
const spotOf = (id: string): Spot | undefined => {
  if (shown !== world || id === world.root || id === world.node || !world.has(id)) return undefined;
  const { source } = split(id);
  const space = carrier?.spaceOf(source);
  return space ? { source, space, place: world.label(`${source}|`).name, at: world.label(id).name } : undefined;
};
/** Whether something can be read over the line there: what the people said, or the agent. In a private example there is neither. */
const readsAt = (id: string): boolean => Boolean(writesAt(id)) && (side.offers(talksAt(id)) || agent.offers(spotOf(id)));
/** The one line at the bottom: to the people here, or to the agent. */
const ask: Ask = new Ask({
  place: () => writesAt(plane.current),
  chat: () => {
    if (!side.line) return undefined;
    const where = side.where.map((w) => ({ name: w.name, at: w.at, on: w.on, news: unread.is(w.source, w.address) }));
    return { ...side.line, where, news: where.some((w) => w.news) || unread.is(split(plane.current).source, split(talksAt(plane.current)).address) };
  },
  aim: (whole) => side.aim(whole),
  agent: () => {
    const [hint, brief] = ['Ask the agent: what is here, a new kind, a view …', 'Ask the agent'];
    if (agent.offers(spotOf(plane.current))) return { ...agent.state, hint, brief };
    // In a place of the page itself there is nobody who could answer. Where one can talk there, nothing more is said about it.
    return side.line?.may ? undefined : { ready: false, busy: false, hint, brief, why: 'The agent works in the places of a host, and this one is an example.', way: carrier ? undefined : offline() ? { text: BEGIN, go: () => doorway.begin() } : { text: 'Connect', go: () => document.querySelector<HTMLButtonElement>('.ad4m > .open')?.click() } };
  },
  type: (text) => side.type(text),
  send: (to, text) => (to === 'chat' ? (side.turn('chat'), side.send()) : void agent.say(text)),
  stop: () => void agent.stop(),
  tabs: () => [...(side.line ? ['chat' as const] : []), ...(agent.offers(spotOf(plane.current)) ? ['agent' as const] : []), ...(called.live || (side.reads && !side.line) ? ['transcript' as const] : [])],
  tab: () => (ask.target === 'agent' ? 'agent' : side.reads ? 'transcript' : 'chat'),
  turn: (tab: Tab) => { if (tab !== 'agent') side.turn(tab); ask.choose(tab === 'agent' ? 'agent' : 'chat'); },
  open: () => asked.has('talk') && readsAt(plane.current),
  setOpen: (on) => (on ? asked.has('talk') || raise() : shut('talk')),
  pinned,
  pin: (on) => { localStorage.setItem(PIN, on ? 'yes' : 'no'); raise(); },
  phone,
  // On the back nothing is made on the map.
  makes: () => Boolean(!flip.at && tools?.makes),
  undo: () => tools?.undo,
  changed: () => (beside(), tell()),
});
/** The line at the bottom and the air around it. */
const LINE = 66;
const wide = (): number => (innerWidth >= 2000 ? 440 : 360);
const column = (): number => (innerWidth >= 2000 ? 400 : 320);
/** How high the bar is: with a big screen it is bigger, as everything the browser says is. */
const nav = (): number => (phone() ? 52 : innerWidth >= 2000 ? 72 : 60);
/** What is kept free around the things of a level, the same on every one: so that nothing changes its size on the way. */
const edges = () => (phone() ? { left: 12, right: 12, top: 46, bottom: 84 } : innerWidth < 1100 ? { left: 96, right: 24, top: 46, bottom: 86 } : { left: 136, right: 136, top: 46, bottom: 86 });
world.window = () => ({ w: innerWidth, h: innerHeight - nav(), ...edges() });
/** The window of a call stands at the left, under the tool bar, and its strip under the bar: the things of a level stand beside it, and not behind. */
const besideCall = (): number => (!phone() && calls?.where && calls.size === 'middle' ? 392 : 0);
const STRIP = 84;
/** The row under the bar, with the switch in its middle: a page that fills a level begins below it. */
const ROW = 46;
const underRow = (id: string): number => (id !== world.node && split(id).word === undefined && world.hasContent(id) ? ROW : 0);
const underCall = (): number => (calls?.where && calls.size === 'small' ? STRIP : 0);
let calls: Calls | undefined;
let mySide: MySide | undefined;
let sinceLine: SinceLine | undefined;
/** The line that says what a place is for has its own room above the things of the level, until it is read. */
const GREETING = 88;
const KNOWN = 'been-in';
const been = new Set(JSON.parse(localStorage.getItem(KNOWN) ?? '[]') as string[]);
let greeted: string | undefined;
const greets = (id?: string): boolean => {
  if (!id || phone() || shown !== world || world.hasContent(id)) return false;
  if (greeted === id) return true;
  const it = world.intro(id);
  return Boolean(it && !been.has(it.key));
};
let besideNow = '';
/** Something is chosen, and the inspector shows it. */
let pickedNow = false;
const plane: Plane = new Plane(stage, shown, {
  liveCap: num('cap', 5),
  previewCap: num('previews', 10),
  forceLive: q.has('live') ? num('live', 1) : undefined,
  layers: (q.get('layers') as 'always') ?? 'always',
  nav,
  side: (id) => (!phone() && (docked(id) || callBeside(id) || (pickedNow && id === plane?.current)) ? wide() : 0),
  // What only drops down for a moment takes no room from a view or a list: these would be laid out again for it.
  left: (id) => (id === world.root ? 0 : (!phone() && west(id) && (!dropped || world.modeOf(id) === 'data') ? column() + (dropped ? 12 : 0) : 0) + besideCall()),
  top: (id) => (id === world.root ? 0 : underCall()) + underRow(id),
  // Only a page that fills a level ends above the line. On the others it is the same everywhere: so nothing is measured anew on the way into a place.
  // On a phone why one can not write takes a line more, beside me there is no room for it.
  foot: (id) => (!writesAt(id) && world.hasContent(id) ? 0 : writesAt(id) && phone() && document.documentElement.hasAttribute('data-why') ? 134 : LINE),
  said: (id) => (greets(id) ? GREETING : id === plane?.current ? (sinceLine?.high ?? 0) : 0),
  edges,
});
/** What is on the other side of the space one is in: its DNA. Made before all that hears keys, so that on the back none of them is for the map. */
const flip: Flip = new Flip({
  front: [ground.el, stage], mount: mountDna,
  still: (on) => map.still(on),
  before: () => keepHere(),
  changed: (stepped) => { if (stepped && !moving) step(); tell(); ask.look(); },
  // Nothing beside the map is another for it: only what waited meanwhile is drawn, and people stand on the map or in the window of the call.
  over: () => { catchUp(); callers?.look(); },
  // What was said lies over the back too, and is put away first.
  escape: () => {
    if (calls?.escape()) return true;
    const read = asked.has('talk') && !pinned() && readsAt(plane.current);
    if (read) shut('talk');
    return read;
  },
  // My side comes up over the back too, and sinks before the back turns; and one begins to write from here.
  leaves: (key) => key === 'm' || key === '/' || (key === 'Escape' && Boolean(mySide?.lifted)),
  link: (source, dna) => { const to = carrier?.addressOf(source); return to ? () => copied(appLink({ to, dna })) : undefined; },
  button: () => document.querySelector<HTMLElement>('.bar [data-dna]'),
  room: () => ({ left: (!phone() && west(plane.current) && !dropped ? column() : 0) + besideCall(), top: underCall() }),
});
document.getElementById('app')!.append(flip.el);
/** Over the map, or from the thing one is in: the DNA of its space, and what is said there about that thing. */
const dnaHere = async (word = ''): Promise<void> => { if (plane.moving) await rest(); const { source, address } = split(plane.current); return flip.open(source, { word, ...(address && !word ? { of: address } : {}) }); };
// Whatever leads somewhere on the map turns it up first. A word of the DNA is no place on it: it is on the back.
const flies = plane.go.bind(plane);
plane.go = async (path) => {
  // The host has no level of its own: it is one of the three places. A way to it can be kept from before.
  if (path.includes(world.node)) return toPlace('host');
  const aside = asideOf(path);
  if (aside) {
    if (aside.path.join('/') !== plane.currentPath.join('/')) await plane.go(aside.path);
    return flip.open(aside.source, aside.aim);
  }
  if (flip.at) await flip.close(path.join('/') !== plane.currentPath.join('/'));
  return flies(path);
};
onHostSettings(() => toPlace('hosting'));
const dock = el('aside', 'dock');
const left = el('aside', 'west');
const tabs = el('div', 'tabs');
left.append(tabs);
document.body.append(saying, dock, left);

const alone: MediaSession = { relay: false, unheard: () => [], others: () => [], changed: () => {}, send: async () => {}, say: () => {}, over: () => '', leave: () => Promise.resolve() };
const media: Media = (source, room, carries, own) => (carries.includes('self') ? Promise.resolve(alone) : (carrier?.media(source, room, carries, own) ?? Promise.reject(new Error('nothing here carries a call'))));
let others: Others | undefined;
let callers: MapCall | undefined;
const ears = { hears: () => carrier?.hears() ?? Promise.resolve({ why: 'No host is connected.' }), transcribe: (...a: Parameters<Ad4mSpaces['transcribe']>) => carrier!.transcribe(...a) };
const called = new Calls(media, ears, () => {
  others?.inCall(called.where);
  side.heard();
  callers?.look();
  maybes?.look();
  tell();
  const now = `${besideCall()} ${underCall()}`;
  if (besideNow === now) return;
  besideNow = now;
  // At once, and not when the level is drawn again: what stands at the top makes room for it.
  document.documentElement.toggleAttribute('data-strip', underCall() > 0);
  document.documentElement.style.setProperty('--beside-call', `${besideCall()}px`);
  if (!plane.moving) plane.settle();
}, (why) => (say(why), tell()), {
  setup: () => toSetup('ai'),
  read: () => void toTranscript(),
  has: (source) => Boolean(carrier?.sources().includes(source)),
  place: (source, way) => world.at(way.length ? `${source}|${coded(way.at(-1)!)}` : `${source}|`),
  // A phone has room for one of them: the sheet at the bottom, or the call.
  grown: () => { if (phone() && asked.size) asked.clear(), keepWants(); },
  writes: (why) => say(why, { label: 'Read it', run: () => void toTranscript() }),
  kept: (ids) => say('Kept. They are on the place now, and in this call.', { label: 'Only in the call', run: () => { for (const i of ids) world.onlyInCall(i); } }),
  round: (source, id) => maybes?.begin(source, id),
  reads: (why) => say(why),
  // The node says which of its things helps a call. Who may not change it is not sent there.
  relay: () => {
    const at = shown === world && world.node ? split(world.node).source : '';
    const thing = (at ? openAt(at, '') : null)?.[3].find((g) => textOf(g, 'HELPS') === 'calls');
    if (!thing) return undefined;
    const name = textOf(thing, 'NAME')!;
    return (part(openAt(at, name) ?? thing, 'CAN')?.[3] ?? []).some((a) => a[0] === 'ACTION') ? () => toPlace(name) : undefined;
  },
  to: (source, address) => void plane.go(world.wayTo(`${source}|`, `${source}|${coded(address)}`)),
}, {
  seen: () => others?.seen ?? true,
  see: (on) => others?.see(on),
  // Another space, or none: within the space of a call one is at it.
  back: () => { const w = calls?.where; return !w || shown !== world || split(plane?.current ?? '').source === w.source ? undefined : () => void plane.go(world.wayTo(`${w.source}|`, ...w.path.map((a) => `${w.source}|${coded(a)}`))); },
});
calls = called;
doorway.inCall = () => called.joined;
/** To where the call was that the page was loaded out of, and into it. */
async function backToCall(): Promise<void> {
  const was = called.lost;
  if (!was) return;
  await plane.go(world.wayTo(`${was.source}|`, ...was.way.map((a) => `${was.source}|${coded(a)}`)));
  await called.back();
}
/** The transcript of the call I am in, at the side. On the first level nothing stands there: then the place of the call is gone to. */
async function toTranscript(): Promise<void> {
  const { live } = called;
  if (!live) return;
  if (!side.offers(plane.current) || plane.current === world.root) await plane.go(world.wayTo(...new Set([`${live.source}|`, live.place])));
  if (phone()) called.hush();
  side.read();
  open('talk');
}
document.body.append(called.el);
new ResizeObserver(() => document.documentElement.style.setProperty('--strip', `${called.el.offsetHeight}px`)).observe(called.el);
others = new Others(plane, world, () => (carrier && shown === world ? carrier.sources() : []), () => shown === world, (t) => say(t));
document.body.append(others.el, others.row);
flip.with(others.el);
others.behind = () => ({ back: Boolean(flip.at), still: flip.turning || flip.away });
others.turns = (source, back) => (back ? flip.open(source) : flip.close());
const ties = new Ties(plane, world.connections, (id) => world.label(id).name, (did) => world.nameFor(plane.current, did), (text) => say(text));
world.connections.refused = (text) => say(text);
let linking: Joins | undefined;
/** Until then the stage stays as it is. */
let resting = 0;
/** The button that connects a thing with another one, where that can be. */
function connecting(id: string): HTMLElement | undefined {
  if (world.map(plane.current)) {
    if (!phone() || !linking?.can) return undefined;
    const b = el('button', '', 'Connect');
    b.type = 'button';
    b.dataset.connect = 'yes';
    // The sheet gives way: the other one is pressed on the map.
    b.onclick = () => { hands.choosing(); linking!.begin(id); };
    return b;
  }
  if (!ties.can || !plane.where(id) || world.label(id).form !== 'card') return undefined;
  const b = el('button', '', 'Connect');
  b.type = 'button';
  b.dataset.connect = 'yes';
  b.onclick = () => ties.begin(id);
  return b;
}
/** Under a chosen thing that holds others: how many levels of it are open here. */
function opening(id: string): HTMLElement | undefined {
  const level = plane.current;
  const kids = world.kids(level, id);
  const deep = kids ? world.branch(level, id) : [];
  if (!deep.length) return undefined;
  const box = el('span', 'opening', 'Open');
  const press = (text: string, title: string, run: () => void, key: string) => {
    const b = el('button', '', text);
    b.type = 'button';
    b.title = title;
    b.dataset.levels = key;
    b.onclick = run;
    box.append(b);
  };
  deep.forEach((n, i) => press(deep.length > 1 ? `${i + 1}` : `${n}`, `${i + 1} level${i ? 's' : ''}: ${n} thing${n === 1 ? '' : 's'}`, () => {
    const go = () => plane.ease(() => world.openTo(level, id, i + 1));
    // More than one can read at once is asked about first.
    if (n > world.readable) say(`This opens ${n} things, and about ${world.readable} can be read here at once.`, { label: 'Open them', run: go });
    else go();
  }, String(i + 1)));
  if (kids!.beside) press('Close all', 'Everything back into it', () => plane.ease(() => world.openTo(level, id, 0)), '0');
  return box;
}
world.onFull = (id, n, room) => say(room ? `No room here to show ${n} more so that one can read them.` : 'Also with room made they can not be read here.',
  // Asked for, the others make way. What somebody placed does not.
  ...(room ? [{ label: 'Make room', run: () => { plane.ease(room); plane.unveil(); } }] : []), { label: 'Go in', run: () => void plane.enter(id) });
/** From a thing to what its kind is: on the back, at that kind. */
const toKind = (id: string): (() => void) | undefined => { const kind = split(id).address && world.tree(id)?.[0] === 'RECORD' ? world.kindOf(id) : undefined; return kind ? () => void flip.open(split(id).source, { word: kind }) : undefined; };
const hands = new Hands(plane, world, (id) => {
  if (shown !== world) return undefined;
  const tie = connecting(id);
  const some = shown === world && plane.current !== world.root ? opening(id) : undefined;
  if (some) {
    const all = el('span', 'opens');
    all.append(some, ...(tie ? [tie] : []));
    if (!phone() || !plane.hasInside(id)) return all;
  }
  if (!phone() || !plane.hasInside(id)) return tie;
  // A finger has no double click one could know of: a chosen thing says that it can be opened.
  const go = el('button', '', 'Open');
  go.type = 'button';
  go.dataset.open = 'yes';
  go.onclick = () => void plane.enter(id);
  const both = el('span', 'opens');
  const of = toKind(id);
  const kind = of && el('button', '', 'Its kind');
  if (kind) (kind.type = 'button'), (kind.dataset.kindOf = 'yes'), (kind.onclick = of);
  both.append(go, ...(some ? [some] : []), ...(kind ? [kind] : []), ...(tie ? [tie] : []));
  return both;
});
/** A field of a place is written in its row beside the plane. */
const inRow = (id: string, row: HTMLElement) => {
  const box = el('div', 'edit');
  row.append(box);
  row.classList.add('writing');
  hands.askIn(world.ask([id]), box, () => (box.remove(), row.classList.remove('writing'), panel?.look()));
};
/** Where each thing of the level is on the screen now, on the canvas or in the list. */
const standing = (): Map<string, DOMRect> => {
  if (world.modeOf(plane.current) === 'list') return Listing.rects(plane.element(plane.currentPath)?.querySelector<HTMLElement>('.list-box') ?? undefined);
  return new Map(world.links(plane.current).flatMap((l) => { const d = plane.element([...plane.currentPath, l.child])?.querySelector('.disc'); return d ? [[l.child, d.getBoundingClientRect()] as const] : []; }));
};
const mode = (m: Mode) => {
  if (flip.at) return void flip.close().then(() => mode(m));
  const was = world.modeOf(plane.current);
  if (was === m) return;
  keepHere();
  const both = [was, m].every((x) => x === 'data' || x === 'list');
  const from = both ? standing() : undefined;
  world.setMode(plane.current, m);
  if (from) {
    plane.swap();
    home.look();
    const to = standing();
    void turn(from, to, (id) => world.label(id), Math.max(from.size, to.size));
  } else plane.refresh();
  if (!moving) step();
  beside();
  tell();
};
// ---- the switch at the top: the only place where one chooses how to look at a level ----

/** One view, or the map, round or as a tree. What is shown now is kept for back and forward, as with every other way. */
const lookAt = (tree: boolean, view?: string): void => {
  // Another way than the list was is one step already.
  const other = world.modeOf(plane.current) !== 'data';
  const was = [world.asTree(plane.current), map.viewing].join();
  if (other) mode('data');
  else keepHere();
  if (view === undefined) world.setTree(plane.current, tree, plane.chosen);
  // Also the one that was open last: it is there at once then, and does not wait for the camera.
  map.view(view);
  map.soon();
  if (!other && !moving && was !== [world.asTree(plane.current), map.viewing].join()) step();
  tell();
};
/** How the level one is at can be looked at, in the order they stand: map, tree, its record, the list, and what other views there are. */
let stood = '';
const waysHere = (): Way[] => {
  const id = plane.current;
  if (shown !== world || flip.at || id === world.node) return [];
  const modes = world.modes(id);
  if (!modes.length) return [];
  const now = world.modeOf(id);
  // On a node the map can be gone for a moment while it is read once more: the switch stays what it was, and so does what it does.
  const mapped = world.standsOnMap(id) || (ONE && stood === id);
  stood = mapped ? id : '';
  const open = now === 'data' ? map.viewing : undefined;
  const tree = mapped && world.asTree(id);
  const views: Way[] = (mapped || modes.includes('view') ? map.offers(id) : []).map((o) => ({
    key: `view:${o.view}`, label: o.name, icon: o.view === 'record' ? 'article' : 'layout', on: mapped ? open === o.view : now === 'view' && world.viewOf(id) === o.view,
    ...(o.source === 'browser' ? {} : { from: SOURCE[o.source] }), title: `${o.name}, ${SOURCE[o.source]}`,
    go: () => (mapped ? lookAt(tree, o.view) : mode('view')),
  })).filter((w) => mapped || w.key === `view:${world.viewOf(id)}`);
  return [
    { key: 'map', label: ONE || mapped ? 'Map' : 'Canvas', icon: ONE || mapped ? 'share-network' : 'circles-three', on: now === 'data' && !open && !tree, go: () => (mapped ? lookAt(false) : mode('data')) },
    ...(mapped ? [{ key: 'tree', label: 'Tree', icon: 'tree-structure', on: now === 'data' && !open && tree, go: () => lookAt(true) }] : []),
    ...views.filter((w) => w.key === 'view:record'),
    ...(modes.includes('list') ? [{ key: 'list', label: 'List', icon: 'list-bullets', on: now === 'list', go: () => mode('list') }] : []),
    ...views.filter((w) => w.key !== 'view:record'),
    ...(now === 'raw' ? [{ key: 'raw', label: 'As it is', icon: 'code', on: true, go: () => {} }] : []),
  ];
};
const ways = new Ways(phone, () => { const [west, east] = ['--west', '--east'].map((n) => parseFloat(document.documentElement.style.getPropertyValue(n)) || 0) as [number, number]; return { left: west + besideCall(), right: innerWidth - (phone() ? 0 : east) }; });
function switching(): void { ways.look(waysHere()); }
/** The tree of a place as it is, for who wants to know: it is not one of the ways to look at a place. */
const raw = () => {
  const b = el('button', 'dna', 'Show it as a tree');
  b.type = 'button';
  b.dataset.raw = 'yes';
  b.onclick = () => mode('raw');
  return world.modes(plane.current).includes('raw') ? [b] : [];
};
panel = new Panel(() => (shown === world ? world.panel(plane.current) : undefined), inRow, () => void dnaHere(), () => (shown === world ? [...arranging(world, plane, () => rail.think()), ...(world.connections.why(plane.current) && world.arrangement(plane.current) ? [el('p', 'for', world.connections.why(plane.current))] : []), ...allowed(trust, world.at(plane.current)?.source, () => panel?.look()), ...raw()] : []));
/** A thing is shown where it stands: on this level, or on the one of its kind. */
const showThing = async (id: string): Promise<void> => {
  // One sheet at a time.
  if (phone()) (dropped = false), beside();
  await flip.close();
  const { source } = split(id);
  if (!plane.where(id) && world.has(id) && plane.current !== world.root) {
    // It may be in something that is closed: then that one is shown, and nothing is opened for it.
    for (let up = world.above(plane.current, id), n = 0; up && n < 20; up = world.above(plane.current, up), n++) if (plane.where(up)) { hands.choosing(up); plane.reveal(up, over()); return say(`It is in “${world.label(up).name}”.`); }
    const base = plane.currentPath.slice(0, plane.currentPath.indexOf(`${source}|`) + 1);
    const of = ONE ? undefined : world.groupOf(id);
    if (!base.length || (!of && !ONE)) return;
    await plane.go(plane.current !== base[base.length - 1] && world.links(base[base.length - 1]).some((l) => l.child === id) || !of ? base : [...base, of]);
    if (!plane.where(id)) for (let up = world.above(plane.current, id), n = 0; up && n < 20; up = world.above(plane.current, up), n++) if (plane.where(up)) { hands.choosing(up); return say(`It is in “${world.label(up).name}”.`); }
  }
  if (!plane.where(id)) return say('It is not among those that have room here.');
  keepHere();
  if (map.on && !moving) step();
  hands.choosing(id);
  if (map.on) map.show(id); else plane.reveal(id, over());
};
/** What lies over the edges of the canvas now. */
const over = () => ({ right: phone() ? 0 : wide() });
const outline = new Outline(world, plane, (id) => void showThing(id), (path) => { dropped = false; void plane.go(path).then(beside); });
left.append(outline.el);
document.body.append(ask.el);
askSeat.sit = (seat) => { const to = seat ?? document.body; if (ask.el.parentElement !== to) to.append(ask.el); };
askSeat.ask = (text) => { ask.focus('agent'); if (!ask.field.hidden && !ask.field.value) ask.field.value = text, ask.field.dispatchEvent(new Event('input')); };
living.lead = (source, id) => void lead(source, split(id).address);
living.of = (source) => {
  const out: ReturnType<typeof living.of> = new Map();
  const m = world.allOf(source);
  // The newest first: these are what one knows.
  for (const t of [...(m?.things ?? [])].sort((a, b) => (b.made ?? '').localeCompare(a.made ?? ''))) {
    const [flow, state] = t.stage ? [t.stage.flow, t.stage.state] : [t.flow === undefined ? undefined : m!.flows[t.flow]!.name, t.state];
    if (flow === undefined || !state) continue;
    const at = out.get(flow) ?? {};
    const here = (at[state] ??= { n: 0, some: [] });
    here.n++;
    if (here.some.length < 3) here.some.push({ id: t.id, name: t.name, css: cssOf(m!.marks[t.mark], t.mark) });
    out.set(flow, at);
  }
  return out;
};
showing.of = (source) => {
  const map = (m: 'data' | 'list') => () => void plane.go(world.wayTo(`${source}|`)).then(() => mode(m));
  return [
    { name: 'Map', from: 'browser', how: 'map', fits: [], open: map('data') }, { name: 'List', from: 'browser', how: 'list', fits: [], open: map('list') },
    ...world.brings.list(source).map((b) => ({ name: b.name, from: b.from, how: 'view' as const, fits: b.fits, tree: world.brings.treeOf(b), bad: b.bad, key: b.version?.key, open: () => void plane.go(world.wayTo(`${source}|`, `${source}|${coded(b.fits[0] ?? '')}`)) })),
  ];
};
side.told = agent.told = () => ask.look();
side.news = (source) => [...unread.places(source)].filter(Boolean).sort((a, b) => (unread.last(source, a) < unread.last(source, b) ? 1 : -1)).map((address) => ({ address, many: unread.many(source, address) }));
side.leads = (source, address) => void (async () => {
  await lead(source, address);
  if (hands.chosen !== `${source}|${coded(address)}`) return;
  side.aim(false);
  if (!asked.has('talk')) raise();
})();
agent.back = (text) => ask.again(text);
/** The kinds that can be made here, and what hangs on what. */
const hang: Hang = new Hang(world, () => plane.current, () => [...engine.fits('chat'), ...engine.fits('call')]);
/** Whether a thing says itself what it hangs on: then that is one of its fields, and is changed there. */
const namesIts = (id: string): boolean => Boolean(world.allOf(split(id).source)?.rels?.some((r) => !r.down && r.kind === world.kindOf(id)));
/** Out of which call a thing came, with the way there. */
const cameFrom = (id: string): HTMLElement | undefined => {
  const { source, address } = split(id);
  const call = [...world.cameOut(source)].find(([, of]) => of.includes(address))?.[0];
  const c = call === undefined ? undefined : called.heldAt(source, call, [world.at(`${source}|`)]);
  if (!c) return undefined;
  const b = el('button', '', `From: ${nameOfCall(c)}`);
  b.type = 'button';
  b.dataset.fromCall = c.id;
  b.prepend(icon('phone'));
  b.onclick = () => void plane.go(world.wayTo(`${source}|`, `${source}|${coded(c.id)}`));
  return b;
};
/** Whether it stands where it does by what somebody drew. */
const drawnBelow = (id: string): boolean => Boolean(world.allOf(split(id).source)?.hung?.has(split(id).address));
const inspector = new Inspector({
  world, level: () => plane.current, pick: (id) => void showThing(id), enter: (id) => void plane.go([...plane.currentPath, id]), person: (did) => void showPerson(did), lookers: (id) => map.lookers(id),
  ask: (ask, box, done) => hands.askIn(ask, box, done), shut: () => hands.choosing(), extra: (id) => [opening(id), connecting(id), cameFrom(id)].filter((e) => e !== undefined), link: copying,
  adds: (id, offered) => hang.onePerKind(id, offered),
  field: (id) => tools?.field(id),
  words: (id) => { const d = world.about(split(id).source, hang.kindOf(id) ?? ''); return fieldWords.get((d?.each ?? d)?.cls ?? ''); },
  kind: (id) => toKind(id),
  lines: (id) => { const m = world.map(plane.current); const i = m?.at.get(id); return !m || i === undefined ? [] : m.named.filter((n) => n.a === i || n.b === i).map((n) => tieOfMap(m, n)); },
  line: (key) => linking?.show(key),
  up: (id) => { if (namesIts(id) && !drawnBelow(id)) return undefined; const m = world.map(plane.current); const p = m?.by[m.at.get(id) ?? -1]; return m && p !== undefined && p >= 0 && p !== m.heap ? m.things[p]!.id : undefined; },
  below: (id) => (ONE ? askBelow(world, id, say) : undefined),
  follows: (id, field) => hang.lists(hang.kindOf(id) ?? '', field),
  views: (id) => viewFact(map.offers(id)),
});
const aboutX = el('button', 'x', '×');
aboutX.type = 'button';
aboutX.setAttribute('aria-label', 'Close');
aboutX.onclick = () => { if (callBeside(plane.current)) (pageShut = plane.current), asked.delete('about'), keepWants(); else shut('about'); };
dock.append(aboutX, panel.el, inspector.el);
// Its own page is made below, where all it needs is there.
hands.told = (id) => !phone() && shown === world && world.modeOf(plane.current) === 'data' && inspector.fits(id);
hands.onPick = (id) => {
  if (id && phone() && asked.delete('talk')) localStorage.setItem('dock', [...asked].join());
  tools?.picked(id);
  side.look(talksAt(plane.current), chosenThing());
  beside();
  tell();
  map.soon();
  if (!id) plane.unveil();
};
for (const kind of ['keydown', 'pointerdown']) addEventListener(kind, (e) => { if (!(e instanceof KeyboardEvent && e.key === 'Escape')) hands.since(); }, true);
// One thing after the other: what lies over the canvas, then what is chosen, then the level.
addEventListener('keydown', (e) => {
  // The settings of a call lie over everything: WE's sheet is no dialog that would be seen below.
  if (e.key === 'Escape' && !e.composedPath().some((n) => n instanceof Element && n.getAttribute('aria-expanded') === 'true') && calls?.escape()) return void (e.preventDefault(), e.stopImmediatePropagation());
  if (e.key === 'Escape' && !document.querySelector('dialog[open], :popover-open') && linking?.escape()) return void (e.preventDefault(), e.stopImmediatePropagation());
  if (e.key !== 'Escape' || document.querySelector('dialog[open], :popover-open') || (e.target instanceof Element && e.target.closest('.edit')) || e.target === ask.field) return;
  if (dropped) drop(false);
  // What is beside a thing that is alone on its map goes with it: one press is enough to be out.
  else if (hands.chosen && inspector.id && !(ONE && hands.chosen === plane.current && world.map(plane.current)?.things.length === 1)) hands.choosing();
  // Pressed for a box that closed by itself just now: it does not lead out of the place.
  else if (hands.justShut) void 0;
  else return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
// What was said goes before the level does, and after whatever takes the key for itself.
plane.before = () => { const on = asked.has('talk') && !pinned() && readsAt(plane.current); if (on) shut('talk'); return on; };
addEventListener('keydown', (e) => {
  if (e.key?.toLowerCase() !== 'o' || e.ctrlKey || e.metaKey || e.altKey || e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable))) return;
  e.preventDefault();
  drop(west(plane.current) !== 'outline');
});
addEventListener('pointerdown', (e) => { if (dropped && e.target instanceof Element && !e.target.closest('.west, .bar [data-here]')) drop(false); });
const home = new Home(document.getElementById('app')!, stage, plane, world, {
  ask: (ask, box, over) => hands.askIn(ask, box, over),
  door: () => document.querySelector<HTMLButtonElement>('.ad4m > .open')?.click(),
  way: doorway,
  begins: () => offline(),
  call: (id) => void plane.enter(id).then(() => called.press(callPlace(), [])),
  say, nav,
  unveil: () => mySide?.unveil(),
  app: () => opens('app'),
});
doorway.heard = () => (home.look(), mySide?.look(), newHost(), Sheet.lookAll());
const strip = new Strip(world, plane, mode);
document.body.append(strip.el);
/** What is chosen in the list, which keeps that itself. */
let listed: string | undefined;
const chosenThing = (): string | undefined => (world.modeOf(plane.current) === 'list' ? listed : hands.chosen);
lists.mount = (id, el) => new Listing(id, el, {
  world, current: () => plane.current, out: () => void plane.out(), watch, say,
  chose: (row) => ((listed = row), side.look(talksAt(plane.current), chosenThing()), ask.look()),
  enter: (to, box) => { plane.comesFrom(to, box); void plane.go([...plane.currentPath, to]); },
  ask: (ask, box, over) => hands.askIn(ask, box, over),
  type: (letter) => strip.open(letter),
  over: (id) => home.over(id, world.seen(id).side === 'mine' ? { u: 0.45, t: 0.3 } : { u: 0.45, t: -0.4 }),
  make: (name, by) => home.make(name, by),
  counted: () => strip.counted(),
});
const rail = new Rail(world, plane);
const horizon = new Horizon(world, plane);
const hints = new Hints();
/** Filled in once the line to the host exists. A press never lands before that. */
let publishDraft = (): void => {};
let throwDraft = (): void => {};
const drafts = draftBar({ publish: () => publishDraft(), throwAway: () => throwDraft() });
document.body.append(rail.el, rail.line, horizon.el, drafts.el, hints.el);
ways.mount(document.body, horizon.el.querySelector('b')!, strip.el);
agent.changed = () => pokeAll(split(plane.current).source);
const dna = new DnaPages(world.brings, (source, did) => world.at(`${source}|`)?.person(did) ?? plainly(did), preview, say);
world.pages = dna;
// The bundles in the order they say, and then what a place can begin with: where a kind of one of these came from is known by its address.
sets.push(...names('bundles/').map((f) => JSON.parse(engine.tree(file(f))) as Tree).sort((a, b) => Number(part(a, 'ORDER')?.[1] ?? 99) - Number(part(b, 'ORDER')?.[1] ?? 99)).map(setOf));
for (const { from, label, icon, kinds } of BEGINNINGS) {
  const t = JSON.parse(engine.tree(file(`data/${from}`))) as Tree;
  sets.push({ key: `from-${from}`, name: label, icon, hue: Number(part(t, 'COLOUR')?.[1] ?? 90), kinds: kinds ? WE_KEPT : (part(t, 'DNA')?.[3] ?? []).filter((s) => s[0] === 'SHAPE').map((s) => `${from}://${textOf(s, 'NAME')}`) });
}
world.questions = questionsOf(sets);
world.takers = { said: new Map([...WE_WHO, ...whoOf(sets)]), person: leadsToPerson };
const fieldWords = new Map([...WE_WORDS, ...labelsOf(sets)]);
world.wordFor = (cls, field) => fieldWords.get(cls)?.[field]?.toLowerCase();
hang.coming = { kinds: (source) => atOnce(sets, world.about(source, '')?.inside ?? []), take: (source, set) => bringIn(source, set, true) };
/** Where one brings in more: the page that says what the place is. For the place itself, and for who may. */
const moreKinds = (): (() => void) | undefined => {
  const at = shown === world && plane.current ? world.at(plane.current) : undefined;
  // Read from the tree that is here already: this is asked with every change of a level, and a place can hold thousands of things.
  // Who comes for more gets there, and not to what is here already.
  return at?.tree && !at.address && offered(at.tree).some((a) => a.name === 'bring') ? () => void dnaHere('@+') : undefined;
};
// The first thing of a place is written in the middle, any other one at the tool bar.
dna.make = (source, kind) => void plane.go(world.wayTo(`${source}|`)).then(() => (!world.links(plane.current).length && begins.write({ source, level: plane.current }, kind)) || tools?.start(kind));
world.onDeed = (source, what) => void dna.press(source, what);
// SEAM(map-m5): the map shows these sentences, and a deed on it is the one this page already runs.
bindTold((source, word, of = '') => { const id = world.wordOf(`${source}|${coded(of)}`, word); return id ? world.page(id) : undefined; });
bindDeed((source, what) => world.onDeed?.(source, what));
/** Why a level is not drawn by the view somebody made for it. */
const wrong = el('div', 'wrong');
wrong.setAttribute('role', 'status');
document.body.append(preview.el, wrong);
sheets.ask = (ask, box, over) => hands.askIn(ask, box, over);
sheets.noAi = () => {
  if (!AI_BY_CONNECT) return NO_AI;
  if (!carrier?.agents?.allowed?.()) return ASK_AI;
  return 'You are a guest on this host: its models are set up by whoever runs it. What it has you can use, for the agent and to have a call written down.';
};
// The boxes it draws are the browser's own questions: they keep the person's theme also when a space themes the window.
hands.chrome = (box) => look.scope(box);
// Chosen elsewhere, behind my face or in another window: an open Appearance says so too.
look.heard.add(() => pokeAll(MACHINES[0]));
sheets.mode = { chosen: () => look.chosen, choose: (id) => look.choose(id) };
sheets.themes = {
  list: [{ id: 'system', label: 'As the system' }, ...names('themes').map((t) => ({ id: t.replace(/^themes\//, ''), label: /^\s*NAME "([^"]+)"/m.exec(file(t))?.[1] ?? t.replace(/^themes\//, '') }))],
  chosen: () => look.chosen,
  choose: (id) => look.choose(id),
};
sheets.begin = () => { layerOpen()?.close(); doorway.begin(); };
sheets.door = () => { layerOpen()?.close(); document.querySelector<HTMLButtonElement>('.ad4m > .open')?.click(); };
// The program around this page runs its host itself. Else a guest has an agent of their own at somebody's host, and all others act for the host's own.
sheets.whose = () => (offline() || !carrier?.host ? undefined : host || (CHECKS && q.has('machine')) ? 'program' : carrier.host.caller.role === 'tenant' ? 'guest' : 'own');
sheets.can = (noun, deed) => carrier?.host?.verdictOn(noun, deed);
let hostIs: { of: string; name?: string; byCoasys: boolean; url: string } | undefined;
sheets.who = () => {
  const url = carrier?.url;
  if (!url || !carrier?.host) return undefined;
  if (hostIs?.of !== url) {
    hostIs = { of: url, url, byCoasys: false };
    void carrier.host.who().then((it) => { if (hostIs?.of === url) hostIs = { of: url, url, ...it }, Sheet.lookAll(); }, () => {});
  }
  return hostIs;
};
sheets.redraw = () => { plane.swap(); tell(); };
sheets.anew = () => { layerOpen()?.close(); void doorway.anew(); };
sheets.at = () => { const d = device(); return d && { name: d.name, says: SAYS[d.state] }; };
sheets.kept = { list: () => remembered(localStorage), forget: () => { localStorage.clear(); sessionStorage.clear(); doorway.logOut(false, true); } };
world.live = (id) => { const at = world.at(id); return Boolean(at && called.at(at)?.live); };
world.unread = (id) => { const { source, address, field, make, word } = split(id); return !field && !make && word === undefined && (address ? unread.is(source, address) : plane.current === world.root && unread.places(source).size > 0); };
world.unreadIn = unread.places;
const keepWants = (): void => (localStorage.setItem('dock', [...asked].join()), beside(), tell());
/** One of them is opened; nothing shuts all of them. On a phone there is room for one. */
const open = (which: '' | 'about' | Left): void => {
  if (which === 'agent' || which === 'talk') return void (raise(), ask.choose(which === 'agent' ? 'agent' : 'chat'));
  if (!which || phone()) asked.clear();
  if (which === 'outline' && pinned()) asked.delete('talk');
  if (which) asked.add(which);
  dropped = false;
  keepWants();
};
/** What was said comes up, that of the people or that of the agent: whichever one writes to here. */
const raise = (): void => {
  // On a phone one sheet at a time: what is beside the chosen thing waits, and it stays the chosen one.
  if (phone()) asked.clear();
  if (pinned()) asked.delete('outline');
  asked.add('talk');
  dropped = false;
  keepWants();
};
const shut = (which: 'about' | Left): void => { asked.delete(which === 'agent' ? 'talk' : which); if (which === 'outline') dropped = false; keepWants(); };
/** The outline, over the canvas. */
function drop(on: boolean): void {
  if (!on && asked.has('outline')) return shut('outline');
  dropped = on;
  beside();
  tell();
  if (on) outline.focus();
}
const fly = new Fly();
const empty = el('div', 'emptycall');
document.body.append(empty);
/** On the canvas of a call: what comes there, and that nothing has come yet. */
/** A place with nothing in it says so in the middle, with what one can begin with. */
const begins = new EmptyPlace({
  at: () => {
    const at = shown === world && ['data', 'list'].includes(world.modeOf(plane.current)) ? world.at(plane.current) : undefined;
    return at?.tree && !at.address && !part(at.tree, 'PENDING') && moreKinds() ? { source: at.source, level: plane.current } : undefined;
  },
  sets: () => sets,
  facts: (source) => factsOf((a, ask) => openAt(source, a, ask)),
  kinds: (level) => world.tray(level)?.make ?? [],
  take: bringIn,
  all: () => moreKinds()?.(),
  talk: (level) => (level !== world.root && side.offers(level) ? () => (open('talk'), ask.focus('chat')) : undefined),
  ask: (ask, box, over) => hands.askIn(ask, box, over),
  made: (address) => tools?.goOn(hang.idOf(address)),
  // What one can begin with stands where the sheet with the talk is.
  asks: () => { if (!pinned()) shut('talk'); },
});
document.body.append(begins.el);
const canvas = (): void => {
  begins.look();
  const id = plane.current;
  const at = shown === world && world.modeOf(id) === 'data' ? world.at(id) : undefined;
  const found = at?.tree && part(at.tree, 'FOUND');
  empty.hidden = !found || world.links(id).length > 0;
  if (!found) return fly.look('', '', [], () => null, () => undefined);
  if (!empty.hidden) {
    const back = el('button', '', 'Back to the place');
    back.type = 'button';
    back.onclick = () => void plane.out();
    empty.replaceChildren(el('b', '', 'Nothing here yet'), called.interprets(at!.address) ? 'What is found in what you say comes here, as suggestions to keep or skip.' : 'Switch on “Interpret” in the call: what is found in what you say comes here, as suggestions to keep or skip.', back);
  }
  const items = world.links(id).map((l) => split(l.child).address);
  const frame = (a: string) => [...document.querySelectorAll<HTMLElement>('.frame')].find((f) => f.dataset.path === `${plane.currentPath.join('/')}/${at!.source}|${coded(a)}`);
  requestAnimationFrame(() => fly.look(id, called.where?.id === at!.address ? at!.address : '', items, (a) => openAt(at!.source, a), frame));
};
world.trouble = (why) => say(why);
world.onKept = (id) => { const at = called.where; const n = at && maybes ? maybes.waiting(at.source, at.id).length : 0; say(`Kept. It is on the place now, and in this call.${n ? ` ${n} other suggestion${n === 1 ? ' waits' : 's wait'}.` : ''}`, { label: 'Only in the call', run: () => world.onlyInCall(id) }); };
/** Somebody waits for an answer: said wherever one is, with the way there. */
const urgent = el('div', 'urgent');
urgent.setAttribute('role', 'status');
urgent.hidden = true;
sayings.append(urgent);
const attend = (): void => {
  const [w] = shown === world && !guide?.open ? world.waits() : [];
  urgent.hidden = !w || Boolean(sheetNow()?.shows(w.name));
  if (!w || urgent.dataset.for === w.name) return;
  urgent.dataset.for = w.name;
  const go = el('button', '', 'Look');
  go.type = 'button';
  go.onclick = () => {
    urgent.dataset.for = '';
    toPlace(w.name);
    attend();
  };
  urgent.replaceChildren(el('span', '', w.say), go);
};
/** A space that has nothing to offer yet says why. */
const wants = el('div', 'wants');
wants.setAttribute('role', 'status');
wants.dataset.wants = 'yes';
wants.hidden = true;
sayings.append(wants);
const wanting = (): void => {
  const at = shown === world ? world.at(plane.current) : undefined;
  const t = at && world.tree(`${at.source}|`);
  const why = (t && (textOf(t, 'KEYWAIT') || textOf(t, 'WAITS'))) ?? ''; // SEAM(key-wait)
  if (wants.textContent !== why) wants.textContent = why;
  wants.hidden = !why;
};
let guide: Guide | undefined;
/** The bar of the public draft, once the place one is in is that draft. */
let seeDraft = (): void => {};
/** What is around the level now, and whether the plane has another room. */
const beside = (): void => {
  attend();
  wanting();
  host?.holding(called.on ? 'You are in a call. The others stay in it.' : '');
  const id = plane.current;
  const [about, at] = [docked(id), west(id)];
  const list = shown === world && ['data', 'list'].includes(world.modeOf(id));
  const level = shown === world && world.modeOf(id) === 'data';
  flip.look();
  const over = !pinned() && asked.has('talk') && readsAt(id);
  // On a phone one sheet at a time: under what was said, or under the outline, what is chosen waits.
  inspector.look(list && level && !(phone() && (at || over)) ? hands.chosen : undefined);
  const picked = Boolean(inspector.id);
  const inCall = !picked && callBeside(id);
  callPage?.look(inCall ? id : undefined);
  // The stage gets its new room a moment later: a second press goes in, and must find the thing where it was.
  const other = picked !== pickedNow;
  pickedNow = picked;
  if (other) (resting = Date.now() + 380), setTimeout(() => !plane.moving && plane.settle(), 400);
  const agents = ask.target === 'agent';
  // They stand in the sheet over the line, or pinned in the column. Moved only when that changes: a list that is moved loses where it was.
  const into = pinned() ? left : ask.body;
  if (side.el.parentElement !== into) into.append(side.el, agent.el);
  side.over = !pinned();
  side.open(at === 'talk' || (over && !agents));
  panel!.toggle(about && !picked && !inCall);
  outline.el.hidden = at !== 'outline';
  outline.look(at === 'outline');
  side.el.hidden = !(at === 'talk' || (over && !agents));
  agent.look(spotOf(id), agents, at === 'agent' || (over && agents));
  aboutX.hidden = picked;
  dock.hidden = !about && !picked && !inCall;
  left.hidden = !at;
  // Beside the window of a call and these the things would be too small to be read: then the call is its strip.
  if (phone()) calls?.fold(Boolean((at && !dropped) || over || about || picked || inCall || mySide?.lifted), true);
  else calls?.fold(Boolean(mySide?.lifted) || (level && innerWidth - 392 - (at && !dropped ? column() : 0) - (about || picked || inCall ? wide() : 0) < 620));
  const root = document.documentElement;
  // How much of the window is under them: the call and what is said stand between.
  root.style.setProperty('--west', at && !dropped && !phone() ? `${column()}px` : '0px');
  root.toggleAttribute('data-strip', underCall() > 0);
  root.style.setProperty('--east', (about || picked || inCall) && !phone() ? `${wide()}px` : '0px');
  root.style.setProperty('--beside-call', `${besideCall()}px`);
  // Next to an open sheet there is not always room for what stands in the corners of the map.
  const free = innerWidth - besideCall() - (at && !dropped ? column() : 0) - (about || picked || inCall ? wide() : 0);
  if (over && free < 1240) root.dataset.tight = free < 900 ? 'very' : 'some';
  else delete root.dataset.tight;
  root.toggleAttribute('data-narrow', free < 500);
  root.toggleAttribute('data-over', over);
  root.toggleAttribute('data-dock', about);
  root.toggleAttribute('data-picked', picked || inCall);
  root.toggleAttribute('data-west', Boolean(at) && !dropped);
  root.toggleAttribute('data-dropped', dropped);
  root.toggleAttribute('data-home', id === world.root);
  const button = (cls: string, text: string, label: string, run: () => void, on?: boolean) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    if (on !== undefined) b.setAttribute('aria-pressed', String(on));
    b.onclick = run;
    return b;
  };
  const tab = (which: Left, text: string) => { const b = button('tab', text, text, () => open(which), at === which); b.dataset.tab = which; return b; };
  const pin = button('pin', '', asked.has('outline') ? 'Do not keep it beside the canvas' : 'Keep it beside the canvas', () => { if (asked.has('outline')) asked.delete('outline'), (dropped = true), keepWants(); else open('outline'); }, asked.has('outline'));
  pin.append(icon('push-pin'));
  const loose = button('pin', '', 'Put it over the line at the bottom', () => { localStorage.setItem(PIN, 'no'); keepWants(); }, true);
  loose.append(icon('push-pin'));
  tabs.replaceChildren(...(at ? [tab('outline', 'Outline')] : []), ...(pinned() && side.line ? [tab('talk', 'Talk')] : []), ...(pinned() && agent.offers(spotOf(id)) ? [tab('agent', NAME)] : []), ...(at === 'outline' && !phone() ? [pin] : at && !phone() ? [loose] : []), button('x', '×', 'Close', () => shut(at || 'outline')));
  wrong.textContent = shown === world ? world.wrong(id) || map.wrong : '';
  wrong.hidden = !wrong.textContent;
  tools?.look();
  ask.look();
  maybes?.look();
  mySide?.look();
  callNodes?.look();
  home.look();
  strip.look(shown === world);
  sinceLine?.saw(hands.chosen);
  if (plane.current !== `${split(plane.current).source}|`) sinceLine?.saw(plane.current);
  sinceLine?.look();
  ground.look(plane.currentPath, shown === world);
  horizon.look(shown === world);
  seeDraft();
  // One way for all to stand: there is nothing to choose.
  rail.look(level && !(ONE && map.on));
  hints.look(id === world.root, shown === world && ((level && !world.hasContent(id)) || id === world.root) && !phone() && !at && !picked);
  if (!plane.moving && Date.now() > resting) plane.settle();
};
/** The first time somebody comes into a place: one line that says what it is for. */
const hello = el('div', 'hello');
hello.hidden = true;
document.body.append(hello);
const greet = (): void => {
  const it = shown === world ? world.intro(plane.current) : undefined;
  if (!it || been.has(it.key)) return;
  greeted = plane.current;
  been.add(it.key);
  localStorage.setItem(KNOWN, JSON.stringify([...been].slice(-200)));
  hello.dataset.tint = ground.tint;
  const got = el('button', '', 'Got it');
  got.type = 'button';
  got.onclick = () => { hello.hidden = true; greeted = undefined; if (!plane.moving) plane.settle(); };
  hello.replaceChildren(el('b', '', world.label(plane.current).name), el('span', 'say', it.text), got);
  hello.hidden = false;
};
// A letter alone is no name: a finger has nothing to rest with, so a press says it, and opens the same card as any other face.
stage.addEventListener('click', (e) => {
  const d = e.target instanceof Element ? e.target.closest<HTMLElement>('.faces .dot') : null;
  if (!d?.title || d.classList.contains('more')) return;
  say(d.title);
  const id = d.closest<HTMLElement>('.frame')?.dataset.path?.split('/').pop();
  if (d.dataset.person && id) openWho(id, d.dataset.person);
});
const map: MapView = new MapView(stage, plane, world, (id) => hands.choosing(id), () => { keepHere(); step(); });
tools = new Tools({
  world, plane, hands, map, stage, say, nav, phone,
  hang,
  shown: () => shown === world,
  kinds: moreKinds,
  joins: () => ({ can: Boolean(linking?.can), on: Boolean(linking?.busy), begin: () => linking!.begin() }),
});
tools.mount(document.body);
map.column.between(tools.el, called.el);
/** What is new in a place since one was last in it. */
sinceLine = new SinceLine({
  world,
  at: () => {
    if (shown !== world || plane.current === world.root || plane.current === world.node) return undefined;
    const { source } = split(plane.current);
    return carrier?.spaceOf(source) ? { source, level: plane.current } : undefined;
  },
  open: openAt,
  me: (source) => world.me(source),
  go: async (source, id) => {
    const level = `${source}|`;
    if (plane.current !== level) await plane.go(world.wayTo(level));
    await rest();
    if (world.modeOf(level) !== 'data') mode('data'), await rest();
    map.shut();
    await choose(id, 5000, () => plane.current === level);
  },
  talk: (source) => { if (side.offers(`${source}|`)) void (plane.current === `${source}|` ? Promise.resolve() : plane.go(world.wayTo(`${source}|`))).then(() => open('talk')); },
  changed: () => { map.soon(); if (!plane.moving) plane.settle(); },
});
document.body.append(sinceLine.el);
map.shines = () => sinceLine!.shines();
strip.fresh = (level) => sinceLine!.filter(level);
/** A thing in the hand: it stays where it is let go, or goes below another one. */
/** Two things are connected: from the dot of one to another, or with C. The kind for that comes with the first line in one's own words. */
world.bringLines = (source) => { const set = sets.find((s) => s.bundle?.[3].some((k) => k[0] === 'SHAPE' && part(k, 'CONNECTS'))); const space = world.tree(`${source}|`); return set && space && offered(space).some((a) => a.name === 'bring') && !world.connections.kindOf(source) ? () => bringIn(source, set.key, true) : undefined; };
linking = new Joins({ world, plane, map, hands, stage, say, phone, bring: () => (moreKinds() ? world.bringLines?.(split(plane.current).source) : undefined) });
linking.mount(document.body);
const drag = new Drag({ world, plane, map, hands, stage, say, tell: (id, at) => others?.carries(split(id).address, world.asTree(plane.current) ? 'tree' : 'round', at) });
drag.mount(document.body);
world.onDeleted = (_, step) => say(`Deleted “${step.title.replace(/ deleted$/, '')}”.`, { label: 'Undo', run: () => void tools!.back('undo', step) });
plane.listeners.moving.add((on) => { if (!on) tools!.look(), map.soon(); });
// Whose theme is on the window goes by it.
map.onOpen = () => tell();
// SEAM(call): with its window away the people of a call stand on the map, at what they look at.
const mapGround = map.ground();
callers = new MapCall(stage, Object.create(mapGround, { on: { get: () => mapGround.on && !flip.away } }) as typeof mapGround, {
  of: (did) => { const at = called.where; return at && split(plane.current).source === at.source ? others!.of(at.source, did) : undefined; },
  here: () => wayIn(),
  seen: () => Boolean(others?.seen) && called.where?.source === split(plane.current).source,
  // Seen from a map both are on: from the thing I am in to theirs.
  towards: (path, on) => {
    const mine = wayIn();
    const { source } = split(plane.current);
    let n = 0;
    while (n < mine.length && mine[n] === path[n]) n++;
    const m = world.map(n ? `${source}|${coded(mine[n - 1]!)}` : `${source}|`);
    const [a, b] = [mine[n], path[n] ?? on].map((x) => (x === undefined ? undefined : m?.at.get(`${source}|${coded(x)}`)));
    return m && a !== undefined && b !== undefined ? Math.atan2(m.y[b]! - m.y[a]!, m.x[b]! - m.x[a]!) : (world.towards(plane.current) ?? -Math.PI / 2);
  },
  go: (did) => { const at = called.where; if (at) void others!.goTo(at.source, did).then((there) => say(there ? `This is what ${world.nameFor(`${at.source}|`, did)} looks at.` : 'Where they look is not said.', ...(there ? [{ label: 'Go along', run: () => others!.along(at.source, did) }] : []))); },
  along: (did) => { const at = called.where; if (at) others!.along(at.source, did), callers?.look(); },
  follows: () => others?.follows,
}, called);
/** What is suggested in the call, at its place on the map. */
maybes = new Maybes({
  world, plane, map, calls: called, stage, phone, say,
  suggest: new Suggest({ tree: (id) => world.tree(id), about: (source, address) => world.about(source, address), allOf: (source) => world.allOf(source), open: openAt, does: (...a) => world.does(...a), lines: (source) => world.connections.lines(source), bring: (source) => world.bringLines?.(source) }),
  to: async (source) => { if (split(plane.current).source !== source || !world.map(plane.current) || plane.current !== `${source}|`) await plane.go(world.wayTo(`${source}|`)); if (world.modeOf(plane.current) === 'list') mode('data'); map.shut(); },
  clear: () => { if (phone()) shut('talk'), called.hush(); },
  stood: () => callers!.look(),
});
world.goes = maybes.goes;
world.goesElse = maybes.goesElse;
world.judges = maybes.judge;
const personOf = (source: string, did: string) => { const t = openAt(source, did); const picture = t && textOf(t, 'PICTURE'); return { name: world.at(`${source}|`)?.person(did) ?? plainly(did), hue: hueOf(did), ...(picture ? { picture } : {}) }; };
const toCall = (): void => void called.press(world.at(plane.current), []);
/** The calls stand beside the tree, and each has an inside. */
callNodes = new CallNodes({ world, plane, map, calls: called, stage, phone, person: personOf, enter: (id) => void plane.go([...plane.currentPath, id]), join: toCall });
callPage = new CallPage({
  world, side, person: personOf, held: (id) => { const { source, address } = split(id); return called.heldAt(source, address, [world.at(`${source}|`)]); },
  toPerson: (_, did) => void showPerson(did),
  toThing: (id) => void (async () => { const { source } = split(id); await plane.go(world.wayTo(`${source}|`)); if (world.modeOf(plane.current) === 'list') mode('data'); hands.choosing(id); map.show(id); })(),
  round: (source, id) => maybes?.begin(source, id),
  join: (id) => (called.where?.id === split(id).address ? undefined : () => void plane.go(world.wayTo(`${split(id).source}|`)).then(toCall)),
});
dock.append(callPage.el);
world.heard.add(() => (callNodes?.soon(), callPage?.soon()));
world.callRows = (source, listed) => {
  const known = () => called.known(world.at(`${source}|`));
  const first = known();
  if (!first?.list.length || listed.includes(first.of)) return undefined;
  return { hue: 295, columns: [{ key: 'who', label: 'who was there', type: 'string' }, { key: 'out', label: 'kept of it', type: 'number' }, { key: 'now', label: 'how it is', type: 'string' }], rows: () => { const out = world.cameOut(source); return (known()?.list ?? []).map((c) => node('RECORD', c.id, node('OF', first.of), node('NAME', nameOfCall(c)), node('who', peopleIn(c, (did) => personOf(source, did).name)), ...(out.get(c.id)?.length ? [node('out', out.get(c.id)!.length)] : []), ...(c.live ? [node('now', 'runs now')] : []), node('BY', c.who[0] ?? ''), node('AT', c.since))); } };
};
map.drawn = () => (callNodes!.drawn(), maybes!.drawn(), callers!.drawn(), linking!.drawn());
// Who takes a thing: the faces of the people of the place, beside the chosen one.
map.strip.add(takesPart((id) => world.takes(id), (refused) => { if (refused) say(refused); map.soon(); }, (did) => showPerson(did)));
map.strip.add(pinPart(world, plane, say));
map.skips(callers.has);
others.skips = callers.has;
others.looks = () => (!flip.at && split(plane.current).source && map.on ? map.looked() : undefined);
others.lookAt = (source, address) => { if (!map.on) return; if (address) map.show(`${source}|${coded(address)}`); else void plane.look(undefined); };
others.moved = () => { callers!.look(); for (const s of called.tiles.shown.values()) called.tiles.behind(s.id, Boolean(!s.own && called.where && others!.of(called.where.source, s.did)?.back)); if (map.on) map.theirs(others!.carried(world.asTree(plane.current) ? 'tree' : 'round', (id, x, y) => ({ id, x: x * world.field.w, y: y * world.field.h }))); };
// SEAM(map-m3): a press on a view at its place is not a press on the map under it.
plane.drawnAt = (e, near) => { const on = e.target instanceof Element ? e.target.closest<HTMLElement>('.map-near button') : null; if (on) return on.dataset.id; const r = stage.getBoundingClientRect(); return map.faceUnder(e)?.id ?? (e.target instanceof Element && e.target.closest('.over, .landed, .map-place, .call-people') ? undefined : map.idAt(e.clientX - r.left, e.clientY - r.top, near)); };
world.press = (path) => { plane.chosen = path[path.length - 1]; world.touch(plane.chosen); return maybes!.pressed(plane.chosen) || hands.press(path); };
// Who made a place for others or joined one stands in it, if nothing else was begun meanwhile.
world.onCome = (id) => void setTimeout(() => { if (shown === world && (plane.current === world.root || mySide?.lifted) && !document.querySelector('dialog[open], .edit')) void plane.go(world.wayTo(id)); });
world.onGone = (id) => void (plane.current === id && plane.out());
world.onRefused = (id, values, params) => hands.keep(id, values, params);
addEventListener('pagehide', () => world.close());
// Back and forward as in any browser. Where somebody writes the keys are for the text.
addEventListener('keydown', (e) => {
  if (layerOpen()) { if (e.altKey && e.key === 'ArrowLeft') e.preventDefault(), layerOpen()!.back(); return; }
  if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea)$/i.test(n.tagName) || n.isContentEditable))) return;
  e.preventDefault();
  void walk(e.key === 'ArrowLeft' ? -1 : 1);
});
addEventListener('mouseup', (e) => { if (e.button !== 3 && e.button !== 4) return; e.preventDefault(); if (layerOpen()) e.button === 3 && layerOpen()!.back(); else void walk(e.button === 3 ? -1 : 1); });

/** Who I am: as a space that knows me says it, or as the node does. */
const me = (): { name: string; did: string; hue: number; picture?: string } => {
  const did = (carrier && shown === world && world.me(split(world.node).source)) || '';
  // What the node says of its own agent, then what a space knows.
  const own = carrier && shown === world ? sheets.open(split(world.node).source, '') : null;
  if (own && textOf(own, 'CALLED')) return { name: textOf(own, 'CALLED')!, did, hue: hueOf(did || 'me'), picture: textOf(own, 'PICTURE') };
  const known = did ? world.known(did) : undefined;
  return { name: known?.name || 'Me', did, hue: hueOf(did || 'me'), picture: known?.picture };
};
/** Whether the picture can be chosen from here. */
const canPicture = (): boolean => {
  if (offline()) return false;
  const { source } = split(world.node);
  const one = sheets.open(source, 'Profile')?.[3].find((r) => r[0] === 'RECORD');
  return Boolean(one && world.panel(`${source}|${coded(String(one[1]))}`)?.fields.some((f) => f.name === 'picture' && f.write));
};
/** No node is connected, and there is no machine under the page: what stands for a node then is an example. */
const offline = (): boolean => !host && !(CHECKS && q.has('machine')) && split(world.node).source === EXAMPLE;
sheets.offline = () => (offline() ? { going: doorway.way.now === 'going' ? doorway.way.host : undefined } : undefined);
/** Whether this sign-in may write who I am, as the host says. Nothing while that is not known. */
const mayMe = (): boolean | undefined => {
  if (offline()) return undefined;
  const { source } = split(world.node);
  const one = sheets.open(source, 'Profile')?.[3].find((r) => r[0] === 'RECORD');
  return one ? canPicture() : undefined;
};
/** Changes my name, my picture or the line about me where everybody reads them: why not, or nothing. */
const saveMe = async (change: Change): Promise<string> => {
  const { source } = split(world.node);
  const one = sheets.open(source, 'Profile')?.[3].find((r) => r[0] === 'RECORD');
  if (!one) return 'Your host does not answer. Nothing was changed.';
  const { name, ...rest } = change;
  const no = await world.does(source, String(one[1]), 'edit', { ...rest, ...(name === undefined ? {} : named(name, Boolean(textOf(one, 'last')))) });
  if (no) return `It was not changed: ${no.replace(/\.$/, '')}.`;
  await carrier?.faceNow().catch((e) => console.warn('my face', e));
  hearMe(joins);
  return '';
};
/** A part of me that waits for a sign-in that may change it: one comes back to it, and to the place one was in. */
const AGAIN = 'me-again';
const waitsFor = (): Part | undefined => PARTS.find((p) => p === sessionStorage.getItem(AGAIN));
// ---- three places, one press each from my side: Me, My host, This app ----

/** What stands in a layer is made when it opens, and let go when it closes. `body`: where the pages one deep of Me go. */
let sheet: { it: Sheet; of: string; stop: () => void } | undefined;
const sheetNow = (): Sheet | undefined => sheet?.it;
/** What of a page somebody was sent to. */
let aim = '';
const noSheet = (): void => { sheet?.stop(); sheet?.it.dispose(); sheet = undefined; };
const inSheet = (place: Place, page: string, body: HTMLElement): void => {
  const sources = [...new Set([split(world.node).source, ...MACHINES])];
  const of = `${place} ${sources.join()}`;
  if (sheet?.of !== of) {
    noSheet();
    const it = new Sheet(world, sheets, sources, place, body, toPlace);
    const stops = sources.map((x) => watch(x, () => it.look()));
    sheet = { it, of, stop: () => stops.forEach((f) => f()) };
  }
  sheet!.it.go(page, aim);
  aim = '';
};
const layers = Object.fromEntries((['host', 'app'] as const).map((place) => {
  const it: Layer = layer(place, `${place}-title`, (page) => inSheet(place, page, it.body), noSheet);
  document.body.append(it.el);
  return [place, it];
})) as Record<'host' | 'app', Layer>;
/** To one thing of the host or of this app, by its name, or to a place itself. */
function toPlace(name: string): void {
  // The pages of who hosts others lie over all of the window.
  if (name === 'host-pages') return layerOpen()?.close(), openHostPages();
  const { place, page, focus = '' } = homeOf(name);
  aim = focus;
  if (place === 'me' && offline()) return layers.app.open();
  const it = place === 'me' ? meLayer : layers[place];
  if (it.opened && it.page === page) sheet?.it.go(page, focus), (aim = '');
  else it.open(page);
}
/** The host is another, or none is there any more: what is open is drawn of that one. */
const newHost = (): void => {
  const now = layerOpen();
  if (!now || !sheet) return;
  if (now === layers.host || now === layers.app) inSheet(now === layers.host ? 'host' : 'app', now.page, now.body);
};
/** The same host the sign-in page uses. A universe can name its own identity page: see `identityPage`. */
const SIGN_IN = CONNECT;
let meKnown: MeKnown = {};
let meTicket = 0;
/** Filled in once Me exists. A press never lands before that. */
let hearMe = (_line?: Rpc): void => {};
const identityOf = async (): Promise<IdentityPage | undefined> => {
  let universe: { identityServices?: string | null } | null | undefined;
  if (joins) {
    try {
      const info = await joins.call('runtime.info') as { universe?: { identityServices?: string | null } | null };
      universe = info?.universe;
    } catch { /* the sign-in host remains */ }
  }
  return identityPage(universe, SIGN_IN, import.meta.env.DEV || CHECKS);
};
/** The identity page, asked for when Me is read: a press on a phone can not wait for the host. */
let idAt: IdentityPage | undefined;
/** The line it was asked over. */
let idLine: Rpc | undefined;
/** The devices the program listed for a removal, as the names were shown. */
let toRemove: NonNullable<Holder['devices']> = [];
/** The program around this page, when it has an identity window. */
const keeper = () => {
  const bridge = (window as { coasysHost?: { step?: (step: object) => Promise<{ no?: string } | void>; person?: () => Promise<unknown>; state?: () => Promise<{ person?: Holder | null }> } }).coasysHost;
  return bridge?.step ? bridge : undefined;
};
/** The web page for an act, for a phone or as a code. A page that is not known says so, and gets no recovery phrase. */
const toPage = (page: IdentityPage, act: KeyAct): KeyPlan | undefined => {
  if (!page.known && act === 'phrase') return undefined;
  return { where: byHand(thisHand()) ? 'phone' : 'computer', url: keyUrl(page.origin, act), ...(page.known ? {} : { unknown: new URL(page.origin).host }) };
};
const inProgram = async (bridge: NonNullable<ReturnType<typeof keeper>>, page: IdentityPage, act: KeyAct, index?: number): Promise<KeyPlan | undefined> => {
  await bridge.person?.();
  const holder = (await bridge.state?.())?.person;
  // Where this computer can not do it, the phone can: the same code as on any computer.
  const phone = (): KeyPlan | undefined => { const plan = toPage(page, act); return plan && { ...plan, where: 'computer', inProgram: true }; };
  const url = keyUrl(page.origin, act);
  if (!canHere(act, holder, meKnown.id)) return phone();
  if (act === 'remove' && index === undefined) {
    toRemove = holder!.devices ?? [];
    return { where: 'choose', url, names: toRemove.map((d) => d.name || 'A device') };
  }
  const step = desktopStep(act, index === undefined ? undefined : toRemove[index]?.keyId);
  if (!step) return phone();
  try { if ((await bridge.step!(step))?.no !== undefined) return phone(); }
  finally { if (joins) hearMe(joins); }
  return { where: 'program', url };
};
/** A master-key act. In the program it is the identity window. Otherwise the identity page, for a phone or as a code. */
const onKey = (act: KeyAct, index?: number): KeyPlan | undefined | Promise<KeyPlan | undefined> => {
  const bridge = keeper();
  if (!bridge && idAt) return toPage(idAt, act);
  return identityOf().then((page) => (!page ? undefined : bridge ? inProgram(bridge, page, act, index) : toPage(page, act)));
};
/** Me: my picture, my name, my Coasys ID, my devices and my key log. */
let editTheDraft = (): void => {};
const meLayer = mePage(() => (offline() ? [] : PAGES).filter((p) => p.place === 'me').map((p) => ({ text: p.label, sub: p.sum, icon: p.icon, run: () => toPlace(p.key) })), { save: saveMe, out: () => (host || !carrier ? [] : [{ text: 'Log out', run: () => doorway.logOut() }, { text: 'Use another Coasys ID', run: () => doorway.logOut(true) }]), again: (what) => { sessionStorage.setItem(AGAIN, what); meLayer.close(); void doorway.anew().then((yes) => yes || sessionStorage.removeItem(AGAIN)); }, turn: (page, body) => (page ? inSheet('me', page, body) : noSheet()), key: onKey, editPublic: () => editTheDraft() });
document.body.append(meLayer.el);
/** What is known of me, with whether this sign-in may change it: the host says that a moment later. */
let mayNow: boolean | undefined;
/** The domain of an identity page that is not known. */
const otherPage = (): string | undefined => (idAt && !idAt.known ? new URL(idAt.origin).host : undefined);
const meTold = (): void => { mayNow = mayMe(); meLayer.show({ ...meKnown, ...(mayNow === undefined ? {} : { may: mayNow }), ...(otherPage() ? { otherPage: otherPage() } : {}) }); };
/** Here again with a new sign-in: the part one wanted to change is open. */
const backToMe = async (): Promise<void> => {
  const what = waitsFor();
  if (!what || !(await soon(() => mayMe() !== undefined, 20_000))) return;
  sessionStorage.removeItem(AGAIN);
  opens('me');
  meTold();
  meLayer.edit(what);
};
hearMe = (line?: Rpc): void => {
  const turn = ++meTicket;
  const tell = (known: MeKnown): void => { if (turn === meTicket) (meKnown = known), meTold(); };
  // What one host named says nothing of another.
  if (line !== idLine) (idLine = line), (idAt = undefined);
  if (!line) return meLayer.close(), tell({});
  // Drawn anew only where that changes what Me shows: what was read before could stand over a change just made.
  void identityOf().then((page) => { if (turn !== meTicket) return; const was = otherPage(); idAt = page; if (otherPage() !== was) meTold(); });
  void readMe(line).then(tell, () => {});
};
// Coming back from the identity page, or to this one, reads the key log again. A message from that window is not a way in.
whenSeen(() => { if (meLayer.opened && joins) hearMe(joins); });
/** Where I, my device and this app are opened. All ways there lead over this, so that they can lead to other pages. */
const opens = (what: Opens): void => {
  // What was read of me at the sign-in is shown at once, and asked for again.
  if (what === 'me' && !offline()) return meTold(), meLayer.open(), void (joins && hearMe(joins));
  toPlace(what === 'device' ? 'host' : 'app');
};
/** The device I am connected to, or on the way to. */
const device = (): Device | undefined => {
  const [kept, { way }] = [shown === world ? world.carrier() : undefined, doorway];
  if (kept) return { name: kept.here ? 'This computer' : kept.host || way.host || 'My host', here: kept.here, state: way.away ? 'away' : 'on' };
  return way.now === 'going' ? { name: way.host ?? 'My host', here: false, state: way.slow ? 'slow' : 'going' } : undefined;
};
mySide = new MySide(stage, plane, world, home, { me: () => { if (!device()) return undefined; const { name, hue, picture } = me(); return { name: name === 'Me' ? '' : name, hue, picture }; }, device, open: opens, begins: offline, begin: () => doorway.begin(), nav, phone, east: () => (phone() || flip.at ? 0 : parseFloat(document.documentElement.style.getPropertyValue('--east')) || 0), shares: () => called.shares, veiled: () => world.reveil(), enter: (id) => void plane.go(world.wayTo(id)), write: () => ask.focus(), changed: () => beside() });
mySide.givesWay(ask.el);
world.veils = () => Boolean(mySide?.hides);

// ---- how the perspective one is in is shared: the sign in the bar, and the page behind it ----
const flows = new Flows(async (id) => (await carrier?.how(id)?.status()) as HowStatus | undefined, (id) => home.sees(id) || split(plane.current).source === id);
home.flows = flows;
flows.on((id) => (home.stirs(id), split(plane.current).source === id && tell()));
const how = new HowShared({
  flows,
  now: () => {
    const { source } = split(plane.current);
    const p = shown === world && source && world.at(plane.current) ? world.seen(`${source}|`) : undefined;
    return p && p.address ? { id: source, name: p.name, over: p.over, sync: p.state || (p.order ? 'in-order' : ''), me: p.me, people: p.faces } : undefined;
  },
  status: async (id) => (await carrier?.how(id)?.status()) as HowStatus | undefined,
  online: async (id) => carrier?.how(id)?.online(),
  log: async (id, after) => (await carrier?.how(id)?.wrote(after)) as { lines: LogLine[]; next: number; dropped: boolean } | undefined,
  holochain: async (id) => (await carrier?.how(id)?.holochain()) ?? { no: 'Your host does not answer.' },
  changed: () => tell(),
});

// ---- the bar: a tree like any other view, with the way through the levels as its host value ----

/** The addresses from the space to the level one is in. */
const wayIn = (): string[] => plane.currentPath.map(split).filter((s) => s.source === split(plane.current).source && s.address && !s.field && !s.make && s.word === undefined).map((s) => s.address);
/** Where a call would be: here, or in the space one is in. */
const callPlace = () => {
  const here = world.at(plane.current);
  return !here || !here.address || called.at(here) ? here : (world.at(`${here.source}|`) ?? here);
};
/** “Copy link” at a thing of a shared place: whoever opens it is led there. */
function copying(id: string): (() => void) | undefined {
  const { source, address } = split(id);
  const to = carrier?.addressOf(source);
  if (!to || !address) return undefined;
  const url = appLink({ to, thing: address });
  return () => copied(url);
}
function copied(url: string): void { void navigator.clipboard.writeText(url).then(() => say('The link is copied. Whoever has it can join this place.'), () => say(url)); }
/** Where somebody was: the place, as a map or a list, from where they looked at it, and what was chosen; or its other side, at a word. */
interface Was { path: string[]; back?: Aim; mode: Mode; /** The view that was open over the map. */ view?: string; eye?: { x: number; y: number; k: number }; chosen?: string }
const now = (): Was => { const had = plane.eye(); const eye = had && had.k >= 0.95 ? had : undefined; return { path: plane.currentPath, mode: world.modeOf(plane.current), ...(world.modeOf(plane.current) === 'data' && map.viewing ? { view: map.viewing } : {}), ...(eye ? { eye } : {}), ...(hands.chosen ? { chosen: hands.chosen } : {}), ...(flip.at ? { back: { word: flip.at.word, ...(flip.at.of ? { of: flip.at.of } : {}) } } : {}) }; };
const sideOf = (w: Was): string => (w.back ? `${w.back.word} ${w.back.of ?? ''}` : '');
/** Every place somebody was, as a browser's back and forward. Out is another thing: that is one level up, wherever one came from. */
let went: Was[] = [now()];
let at = 0;
let moving = false;
/** What is so where one is now is kept with it, before one leaves. */
const keepHere = (): void => { const here = now(); if (!moving && went[at].path.join('/') === here.path.join('/') && sideOf(went[at]) === sideOf(here)) went[at] = here; };
/** One is somewhere else from here on. */
const step = (): void => {
  went = [...went.slice(0, at + 1), now()].slice(-200);
  at = went.length - 1;
};
/** The camera is at rest: what is pressed while it moves waits for that. */
const rest = async (): Promise<void> => { while (plane.moving) await new Promise((r) => requestAnimationFrame(r)); };
const visit = async (to: Was, still = () => true): Promise<void> => {
  await rest();
  const same = to.path.join('/') === plane.currentPath.join('/');
  // Only the side is another, or the word on the back: the map is as it was left.
  if (same && to.back) return flip.open(split(plane.current).source, to.back, true);
  if (same && flip.at) return flip.close(true);
  if (hands.chosen) hands.choosing();
  if (to.path.join('/') !== plane.currentPath.join('/')) await plane.go(to.path);
  await rest();
  // What was there may be gone since: then one is where the way there ended.
  if (plane.currentPath.join('/') !== to.path.join('/') || !still()) return;
  if ((['data', 'list'].includes(to.mode) || (to.mode === 'view' && world.modes(plane.current).includes('view'))) && world.modeOf(plane.current) !== to.mode) mode(to.mode), await rest();
  if (to.mode === 'data' && (to.view || map.viewing)) map.view(to.view);
  if (to.mode !== 'list') await plane.look(to.eye);
  if (to.chosen && plane.where(to.chosen)) hands.choosing(to.chosen);
  await rest();
  if (to.back) await flip.open(split(plane.current).source, to.back, true);
};
/** Where the last press wants to be: pressed three times one goes three steps, and not through each of them. */
let goal: number | undefined;
const walk = async (by: number): Promise<void> => {
  const to = Math.max(0, Math.min(went.length - 1, (goal ?? at) + by));
  if (goal !== undefined) return void (goal = to);
  if (to === at) return;
  goal = to;
  keepHere();
  moving = true;
  try {
    while (goal !== at) (at = goal), await visit(went[at]);
  } finally {
    goal = undefined;
    moving = false;
  }
  tell();
};
/** What “Invite” in the bar gives away: the link of the place one is in, where it has one. */
const inviting = () => (shown === world && world.at(plane.current) ? world.invite(split(plane.current).source) : undefined);
/** The box with that link hangs under the bar, so it is there over the map, the list and the other side. A second press puts it away. */
function invite(): void {
  const [had, ask] = [document.querySelector('.bar-ask'), inviting()];
  if (had || !ask) return void hands.askIn(undefined, el('div'), () => {});
  const box = el('div', 'edit bar-ask');
  document.body.append(box);
  hands.askIn(ask, box, () => {});
}
// Over a space of its own with nothing in it: a press in the bar is no change of another one, for which its map would be worked out anew.
const BAR = 'the-bar';
addPort(BAR, new MemorySpace(['PERSPECTIVE', BAR, false, []], () => {}));
const bar = mountView(top, 'bar', BAR, '', '', {
  'zoom.go': (i: number) => void plane.go(plane.currentPath.slice(0, i + 1)),
  'zoom.back': () => void walk(-1),
  'zoom.forward': () => void walk(1),
  'zoom.call': () => void (called.button(callPlace())?.back ? backToCall() : called.press(callPlace(), callPlace()?.address ? wayIn() : [])),
  'zoom.dna': () => void (flip.at ? flip.close() : dnaHere()),
  'zoom.about': () => (docked(plane.current) && !flip.at ? shut('about') : (void flip.close(), open('about'))),
  'zoom.talk': () => (asked.has('talk') ? shut('talk') : (raise(), phone() || ask.focus())),
  // From the back the name of the place leads to the place.
  'zoom.outline': () => void (flip.at ? flip.close() : drop(west(plane.current) !== 'outline')),
  'zoom.how': () => how.page.open(),
  'zoom.invite': () => invite(),
  'zoom.person': (did: string) => void showPerson(did),
});
bar.session.provide('brand', { mark: `data:image/svg+xml,${encodeURIComponent(mark)}` });
bar.setLive(true);

/** A person of this space: the same card, wherever their face was pressed. */
let faceOpen = '';
const openWho = (space: string, did: string): void => {
  const { source } = split(space);
  const tree = did && source ? world.tree(`${source}|${coded(did)}`) : null;
  const nameOf = (of: string): string => textOf(world.tree(`${source}|${coded(of)}`) ?? node(''), 'NAME') ?? '';
  if (tree?.[0] === 'RECORD') {
    faceOpen = did;
    showCard(whoFrom(tree, nameOf), () => { faceOpen = ''; });
    return;
  }
  // The place already says their name. What the agent language did not write is left out, and a key is never the heading.
  const known = source ? world.label(`${source}|`).faces?.find((f) => f.did === did) : undefined;
  if (known?.name || known?.picture || known?.ofName) {
    faceOpen = did;
    showCard({ name: known?.name, picture: known?.picture, ...(known?.ofName ? { ofName: known.ofName } : {}) }, () => { faceOpen = ''; });
    return;
  }
  say('Nothing more is known about them here.');
};
showPerson = (did: string): void => openWho(plane.current, did);
called.tiles.who = (did) => showPerson(did);
map.onPeople = () => inspector.look(inspector.id);
let lastMotion = '';
function tell(): void {
  if (faceOpen) {
    const { source } = split(plane.current);
    const tree = source ? world.tree(`${source}|${coded(faceOpen)}`) : null;
    const nameOf = (of: string): string => textOf(world.tree(`${source}|${coded(of)}`) ?? node(''), 'NAME') ?? '';
    if (tree?.[0] === 'RECORD') showCard(whoFrom(tree, nameOf));
  }
  const id = plane.current;
  if (shown === world) coverWindow(world, (t) => world.theme(t), plane.currentPath, map.opened);
  const c = plane.counts();
  const call = shown === world ? called.button(callPlace()) : null;
  bar.session.provide('zoom', {
    path: plane.currentPath.map((level, i, all) => ({ key: all.slice(0, i + 1).join('>'), id: level, name: shown.label(level).name.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), orb: shown === world && world.isSpace(level), picture: shown === world ? (world.label(level).picture ?? '') : '', hash: shown.label(level).face ?? level })),
    call,
    callWhy: call?.no || called.why,
    dna: shown === world && id !== world.node && world.wordOf(id) !== undefined,
    behind: Boolean(flip.at),
    about: docked(id),
    outline: west(id) === 'outline',
    hasOutline: shown === world && world.modeOf(id) !== 'raw' && outline.here,
    talk: readsAt(id),
    talking: asked.has('talk') && readsAt(id),
    news: shown === world && Boolean(world.at(id)) && !side.shows(talksAt(id)) && unread.is(split(id).source, split(talksAt(id)).address),
    faces: shown === world ? (world.at(id) ? (world.label(`${split(id).source}|`).faces ?? []) : []).slice(0, 4).map((f) => ({ name: plainly(f.name), did: f.did ?? '', initial: f.picture ? '' : ([...f.name][0] ?? '?').toUpperCase(), tint: tintOf(f.hue), picture: f.picture ?? '' })) : [],
    more: Math.max(0, (shown === world && world.at(id) ? (world.label(`${split(id).source}|`).faces ?? []).length : 0) - 4),
    how: how.bar() ?? null,
    invite: Boolean(inviting()),
    phone: phone(),
    place: shown === world && id !== world.node && Boolean(world.at(id)),
    back: at > 0,
    forward: at < went.length - 1,
  });
  switching();
  mySide?.look();
  if (meLayer.opened && mayMe() !== mayNow) meTold();
  if (!meter.hidden) meter.textContent = `${lastMotion} · ${c.live} live, ${c.preview} preview, ${c.label} label · ${(1000 / screenInterval()).toFixed(0)} Hz`;
}
plane.listeners.path.add((path) => {
  hints.use(path.length > went[at].path.length ? 'in' : 'out');
  if (!moving && path.join('/') !== went[at].path.join('/')) step();
  tell();
});
plane.listeners.states.add(tell);
plane.listeners.bound.add((path) => { keepHere(); ground.look(path, shown === world); });
// `?hold=0`: views change while the camera moves, to measure what that costs.
if (q.get('hold') !== '0') plane.listeners.moving.add(hold);
plane.listeners.motion.add((m) => {
  motions.push(m);
  const s = stats(m.frames);
  lastMotion = `zoom: median ${s.median.toFixed(1)}, p95 ${s.p95.toFixed(1)}, worst ${s.worst.toFixed(1)} ms, ${s.dropped} of ${s.n + s.dropped} dropped`;
  tell();
});
// What an executor answers can come while the camera moves: it is drawn when it stops.
let late = false;
/** Draw it as it is now: in one movement when somebody moved something, or something came. */
const draw = (): void => {
  world.links(plane.current);
  const glide = world.gliding;
  world.gliding = false;
  if (glide) plane.ease(() => {});
  else plane.sync();
};
world.onChange = () => {
  lookForNews();
  if (plane.moving || flip.turning) late = true;
  else {
    draw();
    hands.look();
    side.look(talksAt(plane.current), chosenThing());
    beside();
    canvas();
    tell();
  }
};
const catchUp = (): void => {
  if (!late || plane.moving || flip.turning) return;
  late = false;
  draw();
  hands.look();
  side.look(talksAt(plane.current), chosenThing());
  beside();
  canvas();
  tell();
};
plane.listeners.moving.add((on) => { if (!on) setTimeout(catchUp); });
plane.listeners.path.add((path) => {
  world.arrived(path);
  listed = undefined;
  others.arrived();
  side.look(talksAt(plane.current), chosenThing());
  hello.hidden = true;
  if (greeted !== plane.current) greeted = undefined;
  beside();
  canvas();
  greet();
  // A thing with nothing on it is alone on its map: what there is to know about it is beside it.
  const alone = plane.current;
  if (ONE && !moving && !phone() && map.on && world.map(alone)!.things.length === 1) void Promise.resolve().then(rest).then(() => { if (plane.current === alone && map.on && !(hands.chosen && plane.where(hands.chosen))) hands.choosing(alone); });
});
// ---- to where a link leads, and back to where one was ----

/** The node's line, over which a place is joined: there is one where this sign-in may write. */
let joins: Rpc | undefined;
/** After a reload, and after nothing else: where one stood when the page was left. */
let before = (sessionStorage.getItem('me-again') !== null || performance.getEntriesByType('navigation').some((e) => (e as PerformanceNavigationTiming).type === 'reload')) && !wanted(sessionStorage) ? whereWas<Was>(sessionStorage) : undefined;
/** Whoever does something meanwhile is left where they are. */
for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => (before = undefined), { capture: true });
addEventListener('pagehide', () => { if (carrier && shown === world && !before) keepWhere(sessionStorage, now()); });
/** Asks again and again for something that takes a moment to be there. */
const soon = async <T,>(get: () => T | undefined | false, ms: number): Promise<T | undefined> => {
  for (const until = performance.now() + ms; performance.now() < until; await new Promise((ok) => setTimeout(ok, 120))) { const it = get(); if (it) return it; }
  return undefined;
};
/** The sentence on the draft bar. Asked again only when the place changes, or a moment has passed. */
let draftHome = '';
let draftAt = 0;
let draftTicket = 0;
const refreshDraft = (force = false): void => {
  const id = plane.current;
  const home = `${split(id).source}|`;
  const t = shown === world ? world.tree(home) : undefined;
  if (!t || !part(t, 'DRAFT') || !joins) {
    draftHome = '';
    drafts.look(undefined);
    return;
  }
  const now = performance.now();
  if (!force && draftHome === home && now - draftAt < 1500) return;
  draftHome = home;
  draftAt = now;
  const ticket = ++draftTicket;
  const line = joins;
  void seePublic(line).then((seen) => {
    if (ticket !== draftTicket) return;
    const still = `${split(plane.current).source}|`;
    const tree = world.tree(still);
    if (still !== home || !tree || !part(tree, 'DRAFT')) return void drafts.look(undefined);
    drafts.look(seen);
  }, () => { if (ticket === draftTicket) drafts.look(undefined); });
};
seeDraft = () => refreshDraft();
let drafting = false;
editTheDraft = (): void => {
  if (drafting) return;
  if (!joins) return say(PUBLIC.missing);
  const line = joins;
  drafting = true;
  meLayer.close();
  void openPublicDraft(line).then(async ({ uuid }) => {
    const level = `${new URL(line.url).host}/${uuid}|`;
    if (!(await soon(() => world.has(level), 20_000))) return say(PUBLIC.missing);
    await plane.go(world.wayTo(level));
    refreshDraft(true);
    hearMe(line);
  }, (e) => say(hostSaid(e))).finally(() => { drafting = false; });
};
publishDraft = (): void => {
  if (!joins || drafting) return;
  const line = joins;
  drafting = true;
  void reviewPublic(line).then((review) => {
    drafting = false;
    if (review.merged) return (refreshDraft(true), say(PUBLIC.meanwhile));
    askDraft({
      added: review.added, gone: review.gone, protect: review.protect, unsigned: review.unsigned, tooBig: review.tooBig,
      onYes: () => {
        if (drafting) return;
        drafting = true;
        void publishPublic(line, review.protect, review.shown).then((why) => {
          if (why) say(why);
          hearMe(line);
          refreshDraft(true);
        }, (e) => say(hostSaid(e))).finally(() => { drafting = false; });
      },
    });
  }, (e) => { drafting = false; say(hostSaid(e)); });
};
throwDraft = (): void => {
  if (!joins || drafting) return;
  const line = joins;
  const go = (said: boolean): void => {
    drafting = true;
    void throwPublic(line, said).then((why) => {
      if (why === PUBLIC.protect) {
        askDraft({ title: PUBLIC.throw, added: [], gone: [], protect: true, unsigned: false, tooBig: false, confirm: PUBLIC.away, onYes: () => go(true) });
        return;
      }
      if (why) say(why);
      refreshDraft(true);
    }, (e) => say(hostSaid(e))).finally(() => { drafting = false; });
  };
  go(false);
};
/** A thing of the level one is in comes a moment after the level: then it is chosen. */
const choose = async (id: string, ms: number, still: () => boolean): Promise<boolean> => {
  const there = await soon(() => still() && !plane.moving && Boolean(plane.where(id)), ms);
  if (!there) return false;
  if (map.on) map.show(id);
  hands.choosing(id);
  return true;
};
let following = false;
const follow = async (): Promise<void> => {
  const link = wanted(sessionStorage);
  if (!link || following || !carrier || shown !== world) return;
  following = true;
  before = undefined;
  try {
    let source = await soon(() => carrier?.placeAt(link.to), 8000);
    if (!source) {
      if (!joins) return say('This link leads into a place you are not in, and this sign-in may only read. Sign in so that it may write as well: then it can join.');
      if (!(await askToJoin(link))) return followed(sessionStorage);
      try {
        await joins.call(JOIN, { url: link.to });
      } catch (e) {
        followed(sessionStorage);
        return say(`That place could not be joined: ${(e as { message?: string }).message ?? String(e)}`);
      }
      source = await soon(() => carrier?.placeAt(link.to), 120_000);
    }
    if (!source) return say('The place the link leads to has not arrived yet. Open the link again later.');
    followed(sessionStorage);
    const level = `${source}|`;
    const id = `${source}|${coded(link.thing ?? '')}`;
    if (!(await soon(() => world.has(level), 30_000))) return;
    await plane.go(world.wayTo(level));
    await rest();
    if (link.dna !== undefined) return void (await flip.open(source, { word: link.dna }));
    // A link to the place itself ends here.
    if (!link.thing) return;
    if (await choose(id, 30_000, () => plane.current === level)) return;
    // Not everything stands on the map of a place: then one goes to the thing itself.
    if (plane.current !== level) return;
    // Of an address nothing is known of there is a record too, of no kind.
    const t = world.tree(id);
    if (t?.[0] === 'RECORD' && textOf(t, 'OF')) await plane.go(world.wayTo(level, id));
    else say('The thing the link leads to is not here: it may have been deleted, or it has not arrived yet.');
  } finally {
    following = false;
  }
};
/** After a reload: the level, as a map or a list, seen from where it was, with what was chosen. Once: the door tells of the same spaces more than once. */
let restoring = false;
const restore = async (): Promise<void> => {
  const was = before;
  if (restoring) return;
  if (!was || was.path.length < 2 || shown !== world) return void (before = undefined);
  restoring = true;
  const still = () => before === was;
  try {
    if (!(await soon(() => still() && world.has(was.path[1]!), 30_000))) return;
    await visit({ ...was, chosen: undefined }, still);
    if (was.chosen && still()) await choose(was.chosen, 20_000, still);
    if (still()) before = undefined;
  } finally {
    restoring = false;
  }
};
addEventListener('hashchange', () => { if (takeLink(sessionStorage)) void follow(); });
// A link that waits for a sign-in says so, where one signs in.
if (wanted(sessionStorage)) setTimeout(() => {
  const box = document.querySelector('.ad4m');
  // Who is signed in only waits for the node, and is taken there then.
  if (carrier || !box || box.hasAttribute('data-busy') || doorway.way.now === 'going') return;
  const line = el('p', 'waiting', 'A link into a shared place was opened. Sign in, and you are taken there.');
  box.querySelector('dialog')?.prepend(line);
  box.querySelector<HTMLButtonElement>('.open')?.click();
}, 3000);

/** What a new space can begin with, once there is a node that lets one make it. */
const begin = (line: Rpc) => BEGINNINGS.map(({ from, label, icon, share, kinds: known }) => {
  const tree = JSON.parse(engine.tree(file(`data/${from}`))) as Tree;
  const kinds = known ?? (part(tree, 'DNA')?.[3] ?? []).filter((s) => s[0] === 'SHAPE').map((s) => textOf(s, 'LABEL') ?? textOf(s, 'NAME'));
  const dna = () => (known ? READY[from]! : dnaOf(tree));
  const make = (name: string, more: Dna[] = []) => makeSpace(line, more.reduce(joined, dna()), name, Boolean(share));
  return { key: from, label, icon, share, hue: Number(part(tree, 'COLOUR')?.[1] ?? 90), name: label, whatFor: `It begins with ${kinds.slice(0, -1).join(', ')} and ${kinds.at(-1)}.`, make, ...(from === 'coasys' ? { open: () => withAffairs(make) } : {}) };
});
/** State of affairs beside what one begins with, with one press. */
const withAffairs = (make: (name: string, more: Dna[]) => Promise<void>) => {
  const set = sets.find((s) => s.key === 'affairs')!;
  const extra = el('div', 'picks also');
  const b = el('button', '', `Also ${set.name}`);
  b.type = 'button';
  b.setAttribute('aria-pressed', 'false');
  b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
  extra.append(b);
  const also = () => (b.getAttribute('aria-pressed') === 'true' ? [bundleDna(ofBundle(set.bundle!, 'SHAPE'), ofBundle(set.bundle!, 'FLOW'), () => undefined)] : []);
  return { extra, make: (name: string) => make(name, also()) };
};
if (shown === world)
  document.body.append(
    door(async (spaces, beside, origin, line) => {
      // Who logs out is heard and seen no more: the microphone stops at once, and the call is left while there is still a line to say so.
      if (!spaces) await Promise.race([called.leave(), new Promise((ok) => setTimeout(ok, 3000))]).catch((e) => console.warn('leaving the call', e));
      world.beginnings = line ? begin(line) : [];
      world.linking = line ? () => linkLine(() => knownLinks(line)) : undefined;
      world.dressing = line ? (name) => { const it = lookLine(name); return { el: it.el, take: () => dressNext(it.change()) }; } : undefined;
      joins = line;
      hearMe(line);
      // Who logs out leaves no trace of where they were.
      // Who only signs in anew, to change who they are, comes back to it.
      if (!spaces && carrier) waitsFor() ? (before = now()) : (forgetWhere(sessionStorage), (before = undefined));
      const before_ = world.links(world.root).length;
      carrier = spaces;
      if (spaces) spaces.stated = (source, said) => how.stated(source, said as HowStatus);
      flows.keep(new Set(spaces?.sources()));
      if (spaces) spaces.passed = (source, author) => { const mine = author === world.seen(`${source}|`).me; flows.passed(source, mine ? undefined : author); how.passed(source, mine); };
      // A session the door can sign out of: not the node this page carries (the door hides Disconnect there).
      // Settings asks in its own words before it calls this.
      sheets.leave = spaces && !host ? () => doorway.logOut(false, true) : undefined;
      sheets.change = spaces && !host ? doorway.change : undefined;
      world.connect(spaces?.sources(), beside, origin);
      // The place one was in before the page was loaded comes first, and then who is where in all the others.
      if (before?.path[1]) world.warm(split(before.path[1]).source);
      others.arrived();
      // The level one is in goes with the space it is of. At the start all circles are to be seen.
      if (!world.has(plane.current)) await plane.go([world.root]);
      else if (plane.current === world.root && before_ !== world.links(world.root).length) plane.ease(() => {});
      tell();
      if (spaces) {
        document.querySelector('.ad4m dialog .waiting')?.remove();
        void (wanted(sessionStorage) ? follow() : restore());
        void backToMe();
      }
    }, host),
  );
setInterval(() => plane.moving || world.leave(plane.currentPath), 30_000);
// Who is in a call is asked for only while somebody looks at it: the bar does.
setInterval(() => plane.moving || tell(), 20_000);
refused.add((what) => {
  // Only what somebody asked for: some views call their host while they are being set up.
  if (!navigator.userActivation.isActive) return;
  say(what);
});
// Load for the measurement: one record of every source changes this often (`?tick=250`).
if (q.has('tick')) setInterval(world.disturb, num('tick', 250));
setTimeout(() => void calibrate().then(tell), 1200);
if (host) {
  guide = new Guide(world, sheets, [MACHINES[0], 'Setup'], () => (split(world.node).source === MACHINES[0] ? undefined : split(world.node).source), () => (beside(), tell()));
  document.body.append(guide.el);
  guide.look();
}
beside();
tell();

// Start somewhere else, for the measurement: `?at=coasys|&mode=data`.
if (q.has('at')) {
  if (q.has('mode')) world.setMode(q.get('at')!, q.get('mode') as Mode);
  await plane.go(world.wayTo(...q.get('at')!.split(' > ')));
  motions.length = 0;
}

if (CHECKS) Object.assign(window, { browser: { ask, mySide, look, sets, map, outline, maybes, callNodes, callPage, inspector, home, flows, strip, mode, open, agent, preview, dna, install, change, send, pokeAll, rail, others, calls: called, callers, flip, side, tools, panel, since: () => sinceLine, traffic, tryWrite: () => trial.write?.(), cutLine: () => trial.cut(), plane, motions, stats, screenInterval, world: shown, engine, engineCosts, treeCost, missingFunctions, hands, me: meLayer, layers, toPlace, sheet: sheetNow, fly: flies } });
if (q.get('me') === 'page') meLayer.open();
