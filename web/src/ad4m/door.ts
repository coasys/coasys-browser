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
 * A session of Connect is kept for the tab, so that a reload stays connected (`kept.ts` says where, and why there).
 */
import { AI_BY_CONNECT, NO_AI } from '../node/byConnect';
import { PopupSigner, type SignInRequest } from '@coasys/connect';

import { APP } from '../brand';
import { addPort, dropPort, pokeAll } from '../engine';
import { onHostBack } from '../hostOpen';
import { closeHosting, mountHosting } from '../node/hostSurface';
import { SPACES } from '../node/description';
import { UNKNOWN, unknown } from '../node/caller';
import type { Rpc } from '../node/rpc';
import { NodeSource } from '../node/source';
import { JOIN, MAKE, PASSING } from '../node/description';
import { Making } from './making';
import { CHECKS } from '../build';
import type { Host } from '../machine/host';
import { renewed } from './connectClient';
import { Kept, type Session } from './kept';
import { readAddress } from './reader';
import { Ad4mSpaces, sourceOf } from './spaces';
import { Staying } from './staying';

/** The executor itself, as a source beside its spaces: `<executor>/node`. `?node=all` and `?closed=1` in the address choose what it shows. */
const NODE = 'node';
const KEEP = 'ad4m';
/** Which of the two was asked for, for a sign-in that left the page and comes back to it. */
const ASKED = 'ad4m-asked';
/** The page people sign in on: the test site for as long as coasys.id is not up. It has to know the address of this page. Set when the browser is built, never by an address: a link could name another. */
const DOOR = (import.meta.env.VITE_CONNECT as string | undefined) ?? 'dev.coasys.id';
/** After so long without an answer it is said what the other window may be waiting for. */
const QUIET = 15_000;
/** After so long it is said that the node does not answer. */
const SLOW = 3000;

const may = (domain: string, can: string[]) => ({ with: { domain, pointers: ['*'] }, can });
/**
 * `expression` is for the pictures of people, which are files of a language, and to keep the text of a view as one; `language` to
 * find which. `artificial intelligence` is for the agent of the node: to begin a conversation and read it,
 * and to write down what is said in a call.
 */
const ASK = {
  read: [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])],
  write: [may('agent', ['READ']), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']),
    // To share a space the node makes a link language for it, from a template it knows.
    may('language', ['READ', 'CREATE']), may('runtime.known_link_languages', ['READ']), ...(AI_BY_CONNECT ? [may('artificial intelligence', ['READ', 'CREATE', 'PROMPT', 'TRANSCRIBE'])] : [])],
};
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
/** The window of Connect, told which node is meant. */
class Proposing extends PopupSigner {
  node?: string;
  override connect(request: SignInRequest) {
    return super.connect(this.node ? Object.assign({}, request, { host: this.node }) : request);
  }
}

/** With a `host` the node is the one it carries: nobody signs in, and its start is what connects. */
export function door(use: (spaces?: Ad4mSpaces, beside?: string[], origin?: string, line?: Rpc) => void | Promise<void>, host?: Host): HTMLElement {
  const box = document.createElement('div');
  box.className = 'ad4m';
  box.innerHTML = `
    <p class="making" role="status" hidden></p>
    <p class="why" hidden></p>
    <button type="button" class="open"></button>
    <dialog>
      <form method="dialog">
        <h2>Your spaces</h2>
        <p>Sign in with Coasys Connect. A window opens where you choose your device and see what this browser asks for.</p>
        <p class="asks">${AI_BY_CONNECT ? '“Connect” also asks for the AI and the files of your node: with the AI the tab Agent can answer you, and a call can be written down. A file keeps the text of a view you put into a space. The agent itself only gets to read the space you ask it in.' : `“Connect” also asks for the files of your node: one keeps the text of a view you put into a space. ${NO_AI}`}</p>
        <p class="near" hidden>It is about the node on this computer, <b></b>. Choose that address in the window. Your browser may ask if the page may reach programs on this computer: allow it.</p>
        <div class="ways">
          <button type="button" name="write"><b>Connect</b><span>See your spaces, write and talk in them</span></button>
          <button type="button" name="read"><b>Connect to look only</b><span>Nothing can be changed from here</span></button>
        </div>
        <div class="link" hidden>
          <p>A link asks this page to connect to <b></b>. Its spaces would be shown here as yours, and what you write would go there. Go on only if you know who made the link.</p>
          <button type="button" name="yes">Connect to it</button><button type="button" name="no">No</button>
        </div>
        <output role="status"></output>
        <div class="end"><button type="button" name="stop" hidden>Stop waiting</button><button type="button" name="renew" hidden>Stay connected</button><button type="button" name="leave" hidden>Disconnect</button><button name="shut">Close</button></div>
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
  const kept = new Kept(sessionStorage, host ? undefined : new BroadcastChannel('ad4m-session'));
  /** What is being made or joined, over any way there is: said until it is here. */
  const making = new Making({
    has: (uuid) => Boolean(spaces?.has(uuid)), again: () => spaces?.again(),
    say: (text) => { $('.making').textContent = text; $('.making').hidden = !text; },
  });

  box.toggleAttribute('data-own', Boolean(host));
  const show = () => {
    $('.open').textContent = host ? 'Your own node' : spaces ? `AD4M · ${spaces.sources().length} spaces${node ? ` · asking as ${node.caller.role}` : ''}` : session ? 'Waiting for your node…' : 'Connect AD4M';
    // Said where it is seen: otherwise a page without a way to write looks like a mistake.
    const blind = Boolean(node && unknown(node.caller));
    $('.why').hidden = !blind;
    $('.why').textContent = blind ? `For reading only: ${UNKNOWN}.` : '';
    if (CHECKS) Object.assign(window, { node, door: session, renewed });
    button('leave').hidden = !(spaces || session) || Boolean(host);
    $('.ways').hidden = Boolean(spaces || session || host);
    $('.asks').hidden = Boolean(spaces || session || host);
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
  const leave = async (): Promise<boolean> => {
    closeHosting();
    kept.forget();
    const [old, by] = [spaces, session];
    spaces = session = undefined;
    making.close();
    button('renew').hidden = true;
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
    closeHosting();
    spaces?.close();
    node?.close();
    if (node) dropPort(sourceOf(node.rpc.url, NODE));
    spaces = node = undefined;
  };
  onHostBack(() => {
    const live = node;
    if (!live) return;
    void mountHosting(document.body, live.rpc, { url: live.rpc.url, carried: Boolean(host), onLeave: () => { void leave(); } });
  });
  /** `wanted`: somebody can leave while it is on its way. Then what comes is closed, and nothing of the page is touched. */
  const join = async (url: string, token: string, wanted = () => true) => {
    const over = () => new Error('Disconnected');
    const back = Boolean(host) && spaces?.url === url;
    if (!back && spaces) await leave();
    let listed = () => {};
    const list = new Promise<void>((ok) => (listed = ok));
    let ready = false;
    // The node first: records are written over its line.
    const q = new URLSearchParams(location.search);
    const itself = sourceOf(url, NODE);
    const beside = await NodeSource.open(url, token, () => pokeAll(itself), { all: q.get('node') === 'all', closed: q.has('closed'), load: host?.load, chooser: host?.chooser }).catch((e) => (console.warn('node', e), undefined));
    if (!wanted()) throw (beside?.close(), over());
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
    }, beside?.records).catch((e) => {
      beside?.close();
      if (back && node) dropPort(itself), (node = undefined);
      throw e;
    });
    if (!wanted()) throw (now.close(), beside?.close(), over());
    node = beside;
    now.agents = beside?.agents;
    if (node) {
      if (!back) addPort(itself, node);
      node.onRights = () => (show(), now.rights());
    }
    if (node) void mountHosting(document.body, node.rpc, { url: node.rpc.url, carried: Boolean(host), onLeave: () => { void leave(); } });
    ready = true;
    spaces = now;
    if (node) node.rpc.asked = (type, params, answer) => { if (type === JOIN || (type === MAKE.space && params.name !== PASSING)) making.asked(type === JOIN ? 'join' : 'make', params, answer); };
    making.look();
    // Which spaces there are, before it is asked whether the one somebody is in is one of them.
    if (back) await Promise.race([list, new Promise((ok) => setTimeout(ok, 5000))]);
    await here();
    dialog.close();
    return `Connected to ${url}`;
  };

  let near: string | undefined;
  const asking = (kind: Kind) => {
    const signer = new Proposing(DOOR, 'coasys-browser');
    signer.node = near;
    return new Staying({
      appId: 'coasys-browser', signer, capabilities: ASK[kind],
      appInfo: { name: APP, description: kind === 'read' ? 'Shows your spaces. Reads only.' : 'Shows your spaces, and writes in them what you write.' },
    });
  };
  /** What becomes of the session one is in. */
  const follow = (mine: Staying) => {
    mine.addEventListener('renewblocked', () => {
      button('renew').hidden = false;
      say('Your session ends soon.');
      dialog.showModal();
    });
    mine.addEventListener('authstatechange', (e) => {
      if ((e as CustomEvent).detail !== 'unauthenticated' || session !== mine) return;
      void run('', async () => (await leave(), 'Your session ended. Connect again.')).then(() => dialog.showModal());
    });
  };
  /** A session that was there before this page was. The node may be away: then it is waited for, and nothing is forgotten. */
  const resume = async (from: Session) => {
    const mine = (session = asking('read'));
    follow(mine);
    kept.save(from);
    mine.take(from);
    show();
    const reached = () => {
      const slow = setTimeout(() => session === mine && say(`${new URL(from.url).host} does not answer. This page connects as soon as it does.`), SLOW);
      return mine.reached().finally(() => clearTimeout(slow));
    };
    // Asked before each try: the session may have ended since the last one, and only this says so.
    while ((await reached()) && session === mine && !spaces) {
      await run('Connecting…', () => join(mine.baseUrl, mine.token, () => session === mine));
      if (session !== mine) return;
      if (!spaces) await new Promise((ok) => setTimeout(ok, SLOW));
    }
  };
  /** Inside the press: the window has to be opened before anything is waited for. */
  const connect = (kind: Kind) => {
    const mine = asking(kind);
    sessionStorage.setItem(ASKED, kind);
    const client = mine.connect();
    button('stop').hidden = false;
    button('stop').onclick = () => void mine.disconnect();
    // What the other window says can not be read from here. If it refuses this page nothing comes back.
    const hint = setTimeout(() => say(`Still waiting for the window of ${DOOR}. If it says that it does not know this page (${location.origin}), then ${DOOR} has to allow that address first: close it, or stop waiting here.`), QUIET);
    void run('Waiting for the other window…', async () => {
      await client.finally(() => (clearTimeout(hint), (button('stop').hidden = true))).catch((e: Error) => {
        throw /cancelled/.test(e.message) ? new Error('Stopped. You are not signed in.') : /was closed/.test(e.message) ? new Error('The window was closed before you were signed in.') : /did not load/.test(e.message) ? new Error(`${DOOR} did not answer. Is it up, and does it allow this page (${location.origin})?`) : e;
      });
      const done = await join(readAddress(mine.baseUrl), mine.token).catch(async (e) => {
        await mine.disconnect();
        throw e;
      });
      session = mine;
      follow(mine);
      const held = mine.held();
      if (held) kept.save(held);
      show();
      return done;
    });
  };
  renewed.add((token) => {
    spaces?.renew(token);
    node?.renew(token);
    if (!button('renew').hidden) dialog.close();
    button('renew').hidden = true;
    const held = session?.held();
    if (held) kept.save(held);
  });
  kept.renewed = (now) => session?.renewedElsewhere(now);
  kept.left = () => void run('', async () => (await leave(), 'Disconnected in another tab.'));

  $('.open').onclick = () => dialog.showModal();
  button('write').onclick = () => connect('write');
  button('read').onclick = () => connect('read');
  button('renew').onclick = () => void session?.renewNow().then(() => dialog.close(), (e: Error) => say(e.message));
  button('leave').onclick = () =>
    void run('', async () => {
      sessionStorage.removeItem(KEEP);
      return (await leave()) ? 'Disconnected' : 'Disconnected here. Your node did not answer, so it may not know: there the session ends by itself within the hour.';
    });

  show();
  if (host) {
    $('dialog p').textContent = 'This browser is connected to the node it carries. How that is doing stands behind the gear, under This machine.';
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
  // Back from the sign-in, when the browser did not let a window open.
  if (inBar.has('coasys-connect')) connect(sessionStorage.getItem(ASKED) === 'write' ? 'write' : 'read');
  else if (inBar.has('node')) {
    near = nodeHere(inBar.get('node'));
    history.replaceState(null, '', location.pathname + location.search);
    $('.near').hidden = !near;
    $('.near b').textContent = near ?? '';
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
    else void kept.ask().then((from) => { if (from && !session && !spaces && !box.hasAttribute('data-busy')) void resume(from); });
  }
  return box;
}
