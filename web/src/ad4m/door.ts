/**
 * The door: how somebody gets in. Coasys Connect does it (`@coasys/connect`): the person signs in on
 * their own page, picks the machine, and this page gets a session with exactly what it asked for, to
 * read only or to write too. No key, passphrase or code is ever typed here.
 *
 * For a check, or a node without an identity, an address and a token may stand in the address bar's
 * fragment, `#ad4m=http://127.0.0.1:12000&token=…`. They are taken out of it at once. Somebody else may have
 * made that link, and would have the page show their node as one's own: so it asks first, with the name of the
 * machine. In the build of the checks it does not ask, and keeps them for the tab. In the build for people they are not kept.
 *
 * A session of Connect is kept for the tab, so that a reload stays connected (`kept.ts` says where, and why there). It is kept as soon
 * as it is there, before the node is asked for anything: a slow node is waited for, and is no reason to sign in again.
 * Which node it was stays on this device: then one press is enough, and the sign-in page asks nothing it was told before.
 */
import { ASK } from './asks';
import { AI_BY_CONNECT, NO_AI } from '../node/byConnect';
import { PopupSigner, type SignInRequest } from '@coasys/connect';

import { APP, BEGIN } from '../app/brand';
import { CONNECT } from '../app/universe';
import { addPort, dropPort, pokeAll } from '../engine/engine';
import { onHostBack } from '../panels/hostOpen';
import { closeHosting, mountHosting } from '../node/hostSurface';
import { followHosting, type Follow } from '../node/hostFollow';
import { layerOpen } from '../me/layer';
import { SPACES } from '../node/description';
import { UNKNOWN, unknown } from '../node/caller';
import type { Rpc } from '../node/rpc';
import { NodeSource } from '../node/source';
import { JOIN, MAKE, PASSING } from '../node/description';
import { DRAFT_NAME } from '../me/public';
import { Making } from './making';
import { CHECKS } from '../app/build';
import { askLogOut, left, startAnew } from '../app/logout';
import { doorway } from '../workspace/way';
import type { Host } from '../machine/host';
import { renewed } from './connectClient';
import { Kept, LastHost, type Session } from './kept';
import { Due, REFUSED, quietly, showQuiet } from './quiet';
import { connect as lineTo, readAddress } from './reader';
import { Ad4mSpaces, sourceOf } from './spaces';
import { Staying } from './staying';

/** The executor itself, as a source beside its spaces: `<executor>/node`. `?node=all` and `?closed=1` in the address choose what it shows. */
const NODE = 'node';
const KEEP = 'ad4m';
/** Which of the two was asked for, for a sign-in that left the page and comes back to it. */
const ASKED = 'ad4m-asked';
/** The page people sign in on: the identity site of the universe this browser is built for (`universe.ts`). It has to know the address of this page. Set when the browser is built, never by an address: a link could name another. */
const DOOR = CONNECT;
/** After so long without an answer it is said what the other window may be waiting for. */
const QUIET = 15_000;
/** After so long it is said that the node does not answer. */
const SLOW = 3000;

type Kind = keyof typeof ASK;

/**
 * A node on this computer, named by the program that runs it: `#node=http://127.0.0.1:23456`. An address and no key: the
 * person signs in to it as to any other. The page of Coasys Connect shows it as a proposal and picks it for nobody.
 * One elsewhere is not taken from a link.
 */
function nodeHere(text: string | null): string | undefined {
  try {
    const url = new URL(text ?? '');
    return url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ? url.origin : undefined;
  } catch {
    return undefined;
  }
}
/** The window of Connect, told which node is meant. The person approves each node once for this page: one they have approved is taken without a question. */
class Proposing extends PopupSigner {
  node?: string;
  /** Another ID is wanted: the sign-in page is to ask which, also where it would sign in by itself. An older page does not read this. */
  chooseId?: boolean;
  /** The sign-in page signed a renewal on this try. */
  signed = false;
  /** A renewal that failed for a reason other than a blocked window. */
  failed?: (e: Error) => void;
  override async renew(request: { state: string; executor: string; challenge: object; grantId: string }): Promise<{ proof: object }> {
    try {
      const proof = await super.renew(request);
      this.signed = true;
      return proof;
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      if (error.name !== 'PopupBlocked') this.failed?.(error);
      throw e;
    }
  }
  override redirectUrl(request: Omit<SignInRequest, 'signal'>, back: string) {
    const url = new URL(super.redirectUrl(request, back));
    if (this.node) url.searchParams.set('host', this.node);
    return url.href;
  }
  override connect(request: SignInRequest) {
    return super.connect(Object.assign({}, request, this.node ? { host: this.node } : {}, this.chooseId ? { chooseId: true } : {}));
  }
}

const nameOf = (url: string): string => new URL(url).host;

/** With a `host` the node is the one it carries: nobody signs in, and its start is what connects. */
export function door(use: (spaces?: Ad4mSpaces, beside?: string[], origin?: string, line?: Rpc) => void | Promise<void>, host?: Host): HTMLElement {
  const box = document.createElement('div');
  box.className = 'ad4m';
  box.innerHTML = `
    <p class="making" role="status" hidden></p>
    <p class="quiet" role="status" hidden></p>
    <p class="why" hidden></p>
    <button type="button" class="open"></button>
    <dialog>
      <form method="dialog">
        <h2></h2>
        <p class="lead"></p>
        <details class="asks"><summary>What this app asks for</summary>
        <p>“Connect” also asks for this: Change your name and picture. Everybody who meets you sees them.</p>
        <p>${AI_BY_CONNECT ? 'It also asks for the AI and the files of your node: with the AI the agent at the bottom of a place can answer you, and a call can be written down. A file keeps the text of a view you put into a space. The agent itself only gets to read the space you ask it in.' : `It also asks for the files of your node: one keeps the text of a view you put into a space. ${NO_AI}`}</p></details>
        <p class="near" hidden>It is about the node on this computer, <b></b>. Choose that address in the window. Your browser may ask if the page may reach programs on this computer: allow it.</p>
        <div class="ways">
          <button type="button" name="write" autofocus><b></b><span>See your spaces, write and talk in them</span></button>
          <button type="button" name="read"><b></b><span>Nothing can be changed from here</span></button>
        </div>
        <div class="ways last" hidden>
          <button type="button" name="again" autofocus><b></b><span></span></button>
          <button type="button" name="other"><b>Use a certain host</b></button>
        </div>
        <div class="link" hidden>
          <p>A link asks this page to connect to <b></b>. Its spaces would be shown here as yours, and what you write would go there. Go on only if you know who made the link.</p>
          <button type="button" name="yes">Connect to it</button><button type="button" name="no">No</button>
        </div>
        <div class="another" hidden>
          <p>If <b class="door"></b> signs you in with the old ID again, first remove it from this browser at <a target="_blank" rel="noopener"></a>, then sign in here.</p>
          <div class="ways"><button type="button" name="signother" autofocus><b>${BEGIN}</b><span></span></button></div>
        </div>
        <output role="status"></output>
        <div class="end"><button type="button" name="stop" hidden>Stop waiting</button><button type="button" name="anew" hidden>Sign in anew</button><button type="button" name="leave" hidden>Log out</button><button name="shut">Close</button></div>
      </form>
    </dialog>`;
  const $ = <T extends HTMLElement>(q: string) => box.querySelector(q) as T;
  const dialog = $<HTMLDialogElement>('dialog');
  const button = (name: string) => $<HTMLButtonElement>(`button[name=${name}]`);
  const say = (text: string) => ($('output').textContent = text);
  let spaces: Ad4mSpaces | undefined;
  let node: NodeSource | undefined;
  /** There before the spaces are, while its node is waited for. */
  let session: Staying | undefined;
  /** The timer could not open the window. The next press renews, and nothing is said until that is refused. */
  const due = new Due();
  const ears = new WeakMap<Staying, Proposing>();
  const clearQuiet = () => showQuiet($<HTMLElement>('.quiet'), { sentence: null, action: null }, () => {});
  const sayRefused = (go: () => void) => showQuiet($<HTMLElement>('.quiet'), { sentence: REFUSED, action: BEGIN }, () => { clearQuiet(); go(); });
  /** The session is over: nothing of it stays, no line is open, and one sentence says why. */
  const ended = async (mine: Staying) => {
    if (session !== mine) return;
    dialog.close();
    await run('', async () => (await leave(), `Your session ended. ${last.get() ? 'One press signs you in again.' : 'Connect again.'}`));
    // Unless somebody signed in meanwhile.
    if (!session && !signing) sayRefused(() => doorway.signIn());
  };
  /** The session whose renewal was tried after a refusal: once is all. */
  let tried: Staying | undefined;
  /** A line was closed for the token. The lines have stopped by themselves. */
  const tokenOver = async () => {
    const mine = session;
    if (host) return;
    // A token from the address has nothing to renew it.
    if (!mine) return void (signing || sayRefused(() => doorway.begin()));
    if (tried === mine) return;
    tried = mine;
    const token = mine.token;
    await mine.renewNow().catch((e) => console.warn('not renewed:', e instanceof Error ? e.message : e));
    // Renewed: the lines were given the new token, and open again.
    if (mine.token && mine.token !== token) return void (tried = undefined);
    await ended(mine);
  };
  /** That node has let one wait. */
  let slow = false;
  /** It was there, and its line has been down for a while. */
  let away = false;
  let gone = 0;
  /** A sign-in on its way, beside the session there may be. */
  let signing: Staying | undefined;
  /** Another node is asked for than the last one. */
  let choosing = false;
  let looking = false;
  const last = new LastHost(() => localStorage);
  const kept = new Kept(sessionStorage, host ? undefined : new BroadcastChannel('ad4m-session'));
  /** What is being made or joined, over any way there is: said until it is here. */
  const making = new Making({
    has: (uuid) => Boolean(spaces?.has(uuid)), again: () => spaces?.again(),
    say: (text) => { $('.making').textContent = text; $('.making').hidden = !text; },
  });

  box.toggleAttribute('data-own', Boolean(host));
  const show = () => {
    const was = host ? undefined : last.get();
    const going = session && !spaces ? nameOf(session.baseUrl) : undefined;
    const out = !(spaces || session || host);
    const again = Boolean(out && was && !near && !choosing);
    // Who is signed in has the device they are connected to on the page: this button is for who is not.
    box.toggleAttribute('data-in', Boolean(spaces || session));
    doorway.way = spaces ? { now: 'in', host: nameOf(spaces.url), ...(away ? { away } : {}) } : going ? { now: 'going', host: going, slow } : looking ? { now: 'looking' } : { now: 'out', host: was && nameOf(was.url) };
    $('.open').textContent = host ? 'Your own node' : spaces ? `AD4M · ${spaces.sources().length} spaces${node ? ` · asking as ${node.caller.role}` : ''}` : going ? `Connecting to ${going}…` : BEGIN;
    // A host on this computer that a program named has words of its own.
    const first = out && !near;
    $('h2').textContent = first ? 'Your Coasys ID' : 'Your spaces';
    if (!host) $('.lead').textContent = signing ? `Go on in the window of ${DOOR}: make a Coasys ID there, or sign in with yours. Then this page goes on by itself.` : first && choosing ? `You choose the host on the next page, ${DOOR}, or write its address there.` : first ? `You need a Coasys ID to use this app. Make one or sign in on the next page, ${DOOR}.` : 'Sign in with Coasys Connect. A window opens where you choose your device and see what this browser asks for.';
    $('button[name=write] b').textContent = near ? 'Connect' : BEGIN;
    $('button[name=read] b').textContent = near ? 'Connect to look only' : 'Only look';
    // Said where it is seen: otherwise a page without a way to write looks like a mistake.
    const blind = Boolean(node && unknown(node.caller));
    $('.why').hidden = !blind;
    $('.why').textContent = blind ? `For reading only: ${UNKNOWN}.` : '';
    if (CHECKS) Object.assign(window, { node, door: session, renewed, quietly, showQuiet });
    button('leave').hidden = !(spaces || session) || Boolean(host);
    button('anew').hidden = !(going && slow) || Boolean(signing);
    $('.ways').hidden = !out || again || Boolean(signing) || !$('.another').hidden;
    for (const p of box.querySelectorAll<HTMLElement>('.asks')) p.hidden = !out;
    $('.last').hidden = !again || Boolean(signing);
    if (was) {
      $('.last b').textContent = BEGIN;
      $('.last span').textContent = `At ${nameOf(was.url)}${was.kind === 'read' ? ', to look only' : ''}, as the last time`;
    }
    doorway.heard();
  };
  /** One thing at a time, and what went wrong in words. Who leaves does not wait for what is on its way: the last that began has the say. */
  let turn = 0;
  const run = async (doing: string, work: () => Promise<string>) => {
    const mine = ++turn;
    const tell = (text: string) => mine === turn && say(text);
    box.toggleAttribute('data-busy', true);
    say(doing);
    try {
      tell(await work());
    } catch (e) {
      tell(e instanceof Error ? e.message : String(e));
    }
    if (mine === turn) box.toggleAttribute('data-busy', false);
    show();
  };
  /** Forgotten here first, whatever the node says. `false`: it did not answer, so it does not know yet. */
  let hosting: Follow | undefined;
  const unhost = () => (hosting?.stop(), closeHosting());
  const leave = async (): Promise<boolean> => {
    unhost();
    kept.forget();
    const [old, by] = [spaces, session];
    spaces = session = undefined;
    making.close();
    due.forget();
    clearQuiet();
    await use(undefined);
    old?.close();
    node?.close();
    if (node) dropPort(sourceOf(node.rpc.url, NODE));
    node = undefined;
    // Ends it at the executor too.
    return Promise.race([by?.disconnect().then(() => true) ?? true, new Promise<boolean>((ok) => setTimeout(ok, SLOW, false))]);
  };
  /** The same node with another key, after it started again: nobody has to leave the level they are in. */
  const again = () => {
    unhost();
    spaces?.close();
    node?.close();
    if (node) dropPort(sourceOf(node.rpc.url, NODE));
    spaces = node = undefined;
  };
  onHostBack(() => {
    const live = node;
    if (!live) return;
    void mountHosting(document.body, live.rpc, { url: live.rpc.url, carried: Boolean(host), onLeave: () => doorway.logOut() });
  });
  /**
   * `wanted`: somebody can leave while it is on its way. Then what comes is closed, and nothing of the page is touched.
   * `patient`: it is one's own session, so a slow answer is no failure, and half a connection is none.
   */
  const join = async (url: string, token: string, wanted = () => true, patient = false) => {
    const over = () => new Error('Disconnected');
    const back = Boolean(host) && spaces?.url === url;
    if (!back && spaces) await leave();
    let listed = () => {};
    const list = new Promise<void>((ok) => (listed = ok));
    let ready = false;
    // The node first: records are written over its line.
    const q = new URLSearchParams(location.search);
    const itself = sourceOf(url, NODE);
    // Both lines at once: neither waits for what the other is told.
    const line = lineTo(url, token, patient);
    const drop = () => void line.then((l) => l.close(), () => {});
    line.catch(() => {});
    const beside = await NodeSource.open(url, token, () => pokeAll(itself), { all: q.get('node') === 'all', closed: q.has('closed'), load: host?.load, chooser: host?.chooser }).catch((e) => {
      console.warn('node', e);
      // A line that broke says nothing about what this session may do.
      if (patient && ![403, 404].includes((e as { code?: number }).code ?? 0)) throw (drop(), e);
      return undefined;
    });
    if (!wanted()) throw (beside?.close(), drop(), over());
    // The new one is there before the old one goes: its page stays while this is on its way.
    if (back) {
      again();
      if ((node = beside)) addPort(itself, node);
    }
    const here = () => use(spaces, node ? [itself] : [], node && `${itself}|${SPACES}`, node && !unknown(node.caller) ? node.rpc : undefined);
    const now = await Ad4mSpaces.open(url, token, () => {
      listed();
      if (!ready || spaces !== now) return;
      making.look();
      show();
      void here();
    }, beside?.records, line).catch((e) => {
      beside?.close();
      if (back && node) dropPort(itself), (node = undefined);
      throw e;
    });
    if (!wanted()) throw (now.close(), beside?.close(), over());
    node = beside;
    now.agents = beside?.agents;
    now.host = beside;
    if (node) {
      const { rpc } = node;
      away = false;
      clearTimeout(gone);
      // A line that breaks is opened again, often at once: only a longer silence is said.
      rpc.onLine((up) => { if (node?.rpc !== rpc) return; clearTimeout(gone); if (up) (away = false), show(); else gone = window.setTimeout(() => node?.rpc === rpc && ((away = true), show()), SLOW); });
      if (!back) addPort(itself, node);
      node.onRights = () => (show(), now.rights());
    }
    if (node) {
      const { rpc } = node;
      const at = { url: node.rpc.url, carried: Boolean(host) };
      const mount = () => mountHosting(document.body, rpc, { ...at, onLeave: () => doorway.logOut() });
      hosting?.stop();
      hosting = followHosting(rpc, { ...at, mount, unmount: closeHosting, clear: () => layerOpen()?.close(), inCall: () => Boolean(doorway.inCall?.()), sayings: () => document.querySelector('body > .sayings') });
      void mount();
    }
    ready = true;
    spaces = now;
    now.onRefused(() => spaces === now && void tokenOver());
    node?.rpc.onRefused(() => node === beside && void tokenOver());
    if (node) node.rpc.asked = (type, params, answer) => { hosting?.asked(type, params, answer); if (type === JOIN || (type === MAKE.space && params.name !== PASSING && params.name !== DRAFT_NAME)) making.asked(type === JOIN ? 'join' : 'make', params, answer); };
    making.look();
    // Which spaces there are, before it is asked whether the one somebody is in is one of them.
    if (back) await Promise.race([list, new Promise((ok) => setTimeout(ok, 5000))]);
    await here();
    dialog.close();
    return `Connected to ${url}`;
  };

  let near: string | undefined;
  /** From “Use another Coasys ID” until somebody is signed in: whichever way is taken, the page of the ID is to ask. */
  let chooseId = false;
  const asking = (kind: Kind, at?: string) => {
    const signer = new Proposing(DOOR, 'coasys-browser');
    signer.node = at;
    signer.chooseId = chooseId;
    const mine = new Staying({
      appId: 'coasys-browser', signer, capabilities: ASK[kind],
      appInfo: { name: APP, description: kind === 'read' ? 'Shows your spaces. Reads only.' : 'Shows your spaces, and writes in them what you write.' },
    });
    ears.set(mine, signer);
    return mine;
  };
  /** What becomes of the session one is in. */
  const follow = (mine: Staying) => {
    mine.addEventListener('renewblocked', () => {
      if (session === mine) due.blocked(mine);
    });
    mine.addEventListener('authstatechange', (e) => {
      if ((e as CustomEvent).detail !== 'unauthenticated' || session !== mine) return;
      void ended(mine);
    });
  };
  /** To the node of the session one has. It may be slow or away: then it is waited for, and nothing is forgotten. */
  const go = async (mine: Staying) => {
    const at = nameOf(mine.baseUrl);
    const tell = () => {
      // Who signs in meanwhile reads about that.
      if (session === mine && !spaces && !signing) say(slow ? `${at} is slow to answer. You are still signed in, and this page goes on trying.` : `Connecting to ${at}…`);
      show();
    };
    slow = false;
    tell();
    const late = setTimeout(() => session === mine && !spaces && ((slow = true), tell()), SLOW);
    while (session === mine && !spaces) {
      // Asked with each try: the session may have ended since the last one, and only this says so.
      const up = mine.reached();
      const done = await join(mine.baseUrl, mine.token, () => session === mine, true).catch((e) => console.warn('not connected yet:', e instanceof Error ? e.message : e));
      if (session !== mine) break;
      if (done) {
        // The old session was the faster one: the window that asks for a new one goes.
        void signing?.disconnect();
        say(done);
      } else if (await up) await new Promise((ok) => setTimeout(ok, SLOW));
      else break;
    }
    clearTimeout(late);
    show();
  };
  /** A session that was there before this page was. */
  const resume = (from: Session) => {
    const mine = (session = asking('read'));
    follow(mine);
    kept.save(from);
    mine.take(from);
    return go(mine);
  };
  /** Inside the press: the window has to be opened before anything is waited for. `at`: the node that is meant, else it is asked there. */
  const connect = (kind: Kind, at = near) => {
    const mine = (signing = asking(kind, at));
    sessionStorage.setItem(ASKED, kind);
    const client = mine.connect();
    button('stop').hidden = false;
    button('stop').onclick = () => void mine.disconnect();
    // What the other window says can not be read from here. If it refuses this page nothing comes back.
    const hint = setTimeout(() => say(`Still waiting for the window of ${DOOR}. If it says that it does not know this page (${location.origin}), then ${DOOR} has to allow that address first: close it, or stop waiting here.`), QUIET);
    show();
    return run('Waiting for the other window…', async () => {
      await client.finally(() => (clearTimeout(hint), (signing = undefined), (button('stop').hidden = true))).catch((e: Error) => {
        throw /cancelled/.test(e.message) ? new Error(spaces ? `Connected to ${spaces.url}` : 'Stopped. Nothing was changed.') : /was closed/.test(e.message) ? new Error('The window was closed before you were signed in.') : /did not load/.test(e.message) ? new Error(`${DOOR} did not answer. Is it up, and does it allow this page (${location.origin})?`) : e;
      });
      const held = mine.held()!;
      try {
        held.url = readAddress(held.url);
      } catch (e) {
        await mine.disconnect();
        throw e;
      }
      if (spaces) await leave();
      // Kept before the node is asked for anything: a reload while it is slow is still signed in.
      session?.let();
      session = mine;
      $('.another').hidden = true;
      chooseId = false;
      follow(mine);
      kept.save(held);
      last.save({ url: held.url, kind });
      choosing = false;
      dialog.close();
      void go(mine);
      return `Connecting to ${nameOf(held.url)}…`;
    });
  };
  renewed.add((token) => {
    spaces?.renew(token);
    node?.renew(token);
    due.forget();
    clearQuiet();
    const held = session?.held();
    if (held) kept.save(held);
  });
  kept.renewed = (now) => session?.renewedElsewhere(now);
  kept.left = () => void run('', async () => (await leave(), 'Logged out in another tab.'));

  /**
   * Out of this browser, in all its tabs: the call is left, the session is ended at the host, and the page starts anew with
   * nothing of the person. `told`: another tab said so, and it is not said back.
   */
  const tabs = host ? undefined : new BroadcastChannel('ad4m-out');
  let ending = false;
  const logOut = async (then?: 'another' | 'host', told = false) => {
    if (ending) return;
    ending = true;
    const url = session?.baseUrl ?? spaces?.url ?? last.get()?.url;
    const kind = last.get()?.kind ?? 'write';
    // Said first: the other tabs are not to take this for a session that only ended.
    if (!told) tabs?.postMessage('out');
    void signing?.disconnect();
    box.toggleAttribute('data-busy', true);
    say('Logging out…');
    const heard = await leave().catch((e) => (console.warn('log out', e), false));
    const said = told ? 'Logged out in another tab.' : heard ? 'Logged out.' : 'Logged out here. Your host did not answer, so it may not know: there the session ends by itself within the hour.';
    startAnew({ said, then: then === 'another' ? (url ? { another: { url, kind } } : undefined) : then });
  };
  if (tabs) tabs.onmessage = () => void logOut(undefined, true);
  doorway.logOut = (another = false, asked = false) => {
    const url = session?.baseUrl ?? spaces?.url;
    void (asked ? Promise.resolve(true) : askLogOut(url && nameOf(url), doorway.inCall(), another)).then((yes) => { if (yes) void logOut(another ? 'another' : undefined); });
  };

  $('.open').onclick = () => dialog.showModal();
  button('write').onclick = () => void connect('write');
  button('read').onclick = () => void connect('read');
  const open = () => dialog.open || dialog.showModal();
  doorway.begin = () => {
    open();
    if (host || session || signing) return;
    const was = near ? undefined : last.get();
    void connect(was?.kind ?? 'write', was?.url ?? near);
  };
  doorway.signIn = () => {
    const was = last.get();
    open();
    if (session || was) void connect(was?.kind ?? 'write', session?.baseUrl ?? was!.url);
  };
  // A sign-in from before this page asked for a right is made anew, at the same host, with all the page asks for now.
  doorway.anew = async () => {
    const [was, at] = [session, session?.baseUrl ?? last.get()?.url];
    open();
    if (!at) return false;
    await connect('write', at);
    return Boolean(session) && session !== was;
  };
  doorway.other = () => ((choosing = true), say(''), show(), open());
  doorway.change = () => void logOut('host');
  button('again').onclick = button('anew').onclick = doorway.signIn;
  button('other').onclick = doorway.other;
  dialog.addEventListener('close', () => choosing && ((choosing = false), show()));
  // Inside the press, so the window may open. Nothing is said unless the renewal is refused.
  document.addEventListener('click', (event) => {
    const mine = session;
    const ear = mine && ears.get(mine);
    const held = mine?.held();
    if (!mine || !ear || !held) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('button[name=leave], button[name=continue], dialog.logout')) return;
    if (!due.take(mine)) return;
    void quietly({
      expiresAt: held.expiresAt,
      renew: () => {
        ear.signed = false;
        let error: Error | undefined;
        ear.failed = (e) => { error = e; };
        const pending = mine.renewNow();
        return pending.then(() => {
          ear.failed = undefined;
          if (error) throw error;
          const now = mine.held();
          if (ear.signed && (!now || now.expiresAt <= held.expiresAt)) throw new Error('refused');
        });
      },
    }).then((result) => {
      if (session !== mine) return;
      if (result.sentence) due.refused(mine);
      // begin() does nothing while a session is held. signIn opens the identity window inside this press.
      showQuiet($<HTMLElement>('.quiet'), result, () => { clearQuiet(); doorway.signIn(); });
    });
  }, true);
  button('leave').onclick = () => doorway.logOut();

  show();
  if (host) {
    $('.lead').textContent = 'This browser is connected to the node it carries. How that is doing stands in My side, under This computer.';
    let key = '';
    let who: string | undefined;
    const follow = () => {
      const { phase, access, person } = host.now;
      if (phase !== 'running' || !access) return;
      // Who somebody is can become another while the node runs: everything is asked again then. Not known yet, as after each start, is not another.
      const now = person ? (person.did ?? '') : who;
      const same = access.token === key && (who === undefined || now === who);
      [key, who] = [access.token, now];
      if (same) return;
      void run('Connecting…', () => join(access.url, access.token)).then(() => spaces || dialog.showModal());
    };
    host.changed(follow);
    follow();
    return box;
  }
  const inBar = new URLSearchParams(location.hash.slice(1));
  const before = () => { const from = kept.get(); if (from && !session && !spaces && !box.hasAttribute('data-busy')) void resume(from); };
  if (left) {
    say(left.said);
    const then = left.then;
    if (then && then !== 'host') {
      const { url, kind } = then.another;
      const page = new URL('/me', /^https?:/.test(DOOR) ? DOOR : `https://${DOOR}`);
      Object.assign($<HTMLAnchorElement>('.another a'), { href: page.href, textContent: `${page.host}${page.pathname}` });
      $('.another .door').textContent = page.host;
      $('.another span').textContent = `At ${nameOf(url)}`;
      $('.another').hidden = false;
      chooseId = true;
      button('signother').onclick = () => void connect(kind, url);
      show();
    }
    if (then === 'host') (choosing = true), show();
    // The box is put on the page after this.
    if (then) setTimeout(() => dialog.showModal());
  }
  // Back from the sign-in, when the browser did not let a window open.
  else if (inBar.has('coasys-connect')) void connect(sessionStorage.getItem(ASKED) === 'write' ? 'write' : 'read').then(before);
  else if (inBar.has('node')) {
    near = nodeHere(inBar.get('node'));
    history.replaceState(null, '', location.pathname + location.search);
    $('.near').hidden = !near;
    $<HTMLDetailsElement>('.asks').open = Boolean(near);
    $('.near b').textContent = near ?? '';
    show();
    // The box is put on the page after this. Who shuts it stays with the node they were on.
    if (near) dialog.addEventListener('close', before, { once: true }), setTimeout(() => dialog.showModal());
    else before();
  } else {
    const own = kept.get();
    const test = CHECKS ? (JSON.parse(sessionStorage.getItem(KEEP) ?? 'null') as { url: string; token: string } | null) : null;
    const from = inBar.has('ad4m') ? { url: inBar.get('ad4m')!, token: inBar.get('token') ?? '' } : own ? null : test;
    if (inBar.has('ad4m')) history.replaceState(null, '', location.pathname + location.search);
    const enter = () =>
      void run('Connecting…', async () => {
        const url = readAddress(from!.url);
        const done = await join(url, from!.token);
        // The node of the link is the one now, also after a reload.
        kept.drop();
        if (CHECKS) sessionStorage.setItem(KEEP, JSON.stringify({ url, token: from!.token }));
        return done;
      }).then(() => spaces || dialog.showModal());
    if (from?.token && CHECKS) enter();
    else if (from?.token) {
      const ask = $('.link');
      let host = from.url;
      try {
        host = new URL(readAddress(from.url)).host;
      } catch (e) {
        say(e instanceof Error ? e.message : String(e));
        button('yes').hidden = true;
      }
      $('.link b').textContent = host;
      const asked = (yes: boolean) => () => ((ask.hidden = true), yes ? enter() : dialog.close());
      button('yes').onclick = asked(true);
      button('no').onclick = asked(false);
      dialog.addEventListener('close', () => ((ask.hidden = true), before()), { once: true });
      ask.hidden = false;
      // The box is put on the page after this.
      setTimeout(() => (dialog.showModal(), button('no').focus()));
    } else if (own) void resume(own);
    // A new tab, beside one that is connected.
    else {
      looking = true;
      show();
      void kept.ask().then((from) => {
        looking = false;
        if (from && !session && !spaces && !box.hasAttribute('data-busy')) void resume(from);
        else show();
      });
    }
  }
  return box;
}
