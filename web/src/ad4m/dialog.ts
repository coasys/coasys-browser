/**
 * Connecting to an executor: its address, and a token that may only read. The token comes from the
 * executor's owner (ask, then type the code shown there), is pasted, or stands in the address bar's
 * fragment, `#ad4m=http://127.0.0.1:12000&token=…`, and is taken out of it at once. It is kept for this
 * tab only.
 */
import { askForAccess, readAddress } from './reader';
import { addPort, dropPort, pokeAll } from '../engine';
import { SPACES } from '../node/overlay';
import { NodeSource } from '../node/source';
import { Ad4mSpaces } from './spaces';

/** The executor itself, as a source beside its spaces. `?node=all` and `?closed=1` in the address choose what it shows. */
const NODE = 'node';

const KEEP = 'ad4m';

export function connectDialog(use: (spaces?: Ad4mSpaces, beside?: string[], origin?: string) => void | Promise<void>): HTMLElement {
  const box = document.createElement('div');
  box.className = 'ad4m';
  box.innerHTML = `
    <button type="button" class="open"></button>
    <dialog>
      <form method="dialog">
        <h2>Your AD4M spaces</h2>
        <p>Shows the perspectives and neighbourhoods of an AD4M executor beside the test data. This page reads and never writes.</p>
        <label>Address <input name="url" required spellcheck="false" autocomplete="off"></label>
        <div class="ask"><button type="button" name="ask">Ask for read access</button></div>
        <div class="code" hidden><label>Code shown by AD4M <input name="code" inputmode="numeric" autocomplete="off"></label><button type="button" name="finish">Connect</button></div>
        <details><summary>I have a token</summary><label>Token <input name="token" type="password" autocomplete="off"></label><button type="button" name="paste">Connect</button></details>
        <output role="status"></output>
        <div class="end"><button type="button" name="leave" hidden>Disconnect</button><button name="shut">Close</button></div>
      </form>
    </dialog>`;
  const $ = <T extends HTMLElement>(q: string) => box.querySelector(q) as T;
  const dialog = $<HTMLDialogElement>('dialog');
  const field = (name: string) => $<HTMLInputElement>(`input[name=${name}]`);
  const button = (name: string) => $<HTMLButtonElement>(`button[name=${name}]`);
  const say = (text: string) => ($('output').textContent = text);
  let spaces: Ad4mSpaces | undefined;
  let node: NodeSource | undefined;
  let pairing: Awaited<ReturnType<typeof askForAccess>> | undefined;

  const show = () => {
    $('.open').textContent = spaces ? `AD4M · ${spaces.list().length} spaces${node ? ` · asking as ${node.caller.role}` : ''}` : 'Connect AD4M';
    Object.assign(window, { node });
    button('leave').hidden = !spaces;
  };
  /** One thing at a time, and what went wrong in words. */
  const run = async (doing: string, work: () => Promise<string>) => {
    box.toggleAttribute('data-busy', true);
    say(doing);
    try {
      say(await work());
    } catch (e) {
      say(e instanceof Error ? e.message : String(e));
    }
    box.toggleAttribute('data-busy', false);
    show();
  };
  const leave = async () => {
    const old = spaces;
    spaces = undefined;
    await use(undefined);
    old?.close();
    node?.close();
    if (node) dropPort(NODE);
    node = undefined;
  };
  const join = async (url: string, token: string) => {
    if (spaces) await leave();
    let ready = false;
    // The node first: records are written over its line.
    const q = new URLSearchParams(location.search);
    node = await NodeSource.open(url, token, () => pokeAll(NODE), { all: q.get('node') === 'all', closed: q.has('closed') }).catch((e) => (console.warn('node', e), undefined));
    const now = await Ad4mSpaces.open(url, token, () => {
      if (!ready || spaces !== now) return;
      show();
      void use(now, node ? [NODE] : [], node && `${NODE}|${SPACES}`);
    }, node?.records);
    if (node) addPort(NODE, node);
    ready = true;
    spaces = now;
    await use(now, node ? [NODE] : [], node && `${NODE}|${SPACES}`);
    sessionStorage.setItem(KEEP, JSON.stringify({ url, token }));
    field('token').value = field('code').value = '';
    $('.code').hidden = true;
    dialog.close();
    return `Connected to ${url}`;
  };

  $('.open').onclick = () => dialog.showModal();
  button('ask').onclick = () =>
    void run('Asking…', async () => {
      pairing?.cancel();
      pairing = await askForAccess(readAddress(field('url').value));
      $('.code').hidden = false;
      field('code').focus();
      return 'AD4M shows a request from “Coasys Browser”. Allow it there, then type the code it shows.';
    });
  button('finish').onclick = () =>
    void run('Connecting…', async () => {
      const token = await pairing!.finish(field('code').value.trim());
      return join(readAddress(field('url').value), token);
    });
  button('paste').onclick = () => void run('Connecting…', () => join(readAddress(field('url').value), field('token').value.trim()));
  button('leave').onclick = () =>
    void run('', async () => {
      sessionStorage.removeItem(KEEP);
      await leave();
      return 'Disconnected';
    });

  const inBar = new URLSearchParams(location.hash.slice(1));
  const kept = JSON.parse(sessionStorage.getItem(KEEP) ?? 'null') as { url: string; token: string } | null;
  const from = inBar.has('ad4m') ? { url: inBar.get('ad4m')!, token: inBar.get('token') ?? '' } : kept;
  if (inBar.has('ad4m')) history.replaceState(null, '', location.pathname + location.search);
  field('url').value = from?.url ?? 'http://127.0.0.1:12000';
  show();
  if (from?.token) void run('Connecting…', () => join(readAddress(from.url), from.token)).then(() => spaces || dialog.showModal());
  else if (from) dialog.showModal();
  return box;
}
