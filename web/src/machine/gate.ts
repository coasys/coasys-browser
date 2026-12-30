/**
 * What the browser says while its own node is not there: all of the window at the start and when it could not start, with
 * its last lines; once, that there is no keyring, as a page to be read; one line at the top while it starts again or is off, for what is on the screen can still be read.
 */
import './gate.css';

import { el } from '../panels/panel';
import type { Host } from './host';

const NOTE = 'This system has no keyring that answers. The passphrase of your agent is in a file that only you can read.';
const READ = 'no-keyring-read';

export function gate(host: Host): HTMLElement {
  const box = el('div', 'gate');
  box.setAttribute('role', 'status');
  let been = false;
  let shown = '';
  const press = (text: string, run: () => void) => {
    const b = el('button', '', text);
    b.type = 'button';
    b.dataset.gate = text;
    b.onclick = run;
    return b;
  };
  const quietly = (f: () => Promise<void>) => () => void f().catch(() => {});
  /** How long it takes already: somebody who waits wants to see that it goes on. */
  let since = Date.now();
  const clock = el('p', 'for');
  const tick = () => { const s = Math.round((Date.now() - since) / 1000); clock.textContent = s < 4 ? '' : `${s} seconds so far. ${host.now.first ? (s < 60 ? 'On a slow disk the first time can take a minute; from then on it is a few seconds.' : 'This disk is slow. It goes on, and it is only the first time.') : 'It mostly takes a few seconds.'}`; };
  setInterval(tick, 1000);
  let phased = '';
  const look = (): void => {
    const { phase, words, lines, first, facts } = host.now;
    const now = JSON.stringify([phase, words, lines, facts.key, been, host.now.note]);
    if (now === shown) return;
    shown = now;
    if (phase !== phased) (phased = phase), (since = Date.now());
    tick();
    // Said until it was read once: at the start it is there for a second only.
    const note = phase === 'running' && !host.now.note && facts.key === 'file' && !localStorage.getItem(READ);
    box.hidden = phase === 'running' && !note && !host.now.note;
    if (phase === 'running') been = true;
    const whole = note || phase === 'failed' || (!been && phase !== 'running');
    box.dataset.whole = String(whole);
    if (phase === 'running' && host.now.note) box.replaceChildren(el('span', '', host.now.note), press('Open its folder', host.openFolder));
    else if (note) box.replaceChildren(el('h1', '', 'Where your key is'), el('p', '', NOTE), el('p', 'for', 'Whoever can read your files can use your agent. With a keyring, such as the one of GNOME or KDE, this app seals it by itself at its next start.'), press('Got it', () => (localStorage.setItem(READ, 'yes'), (shown = ''), look())));
    else if (phase === 'failed') {
      const log = el('pre', '', lines.join('\n'));
      box.replaceChildren(el('h1', '', been ? 'Your host stopped' : 'Your host did not start'), el('p', '', words), ...(lines.length ? [el('p', 'for', 'The last it said:'), log] : []), press('Try again', quietly(host.start)), press('Open its folder', host.openFolder));
      log.scrollTop = log.scrollHeight;
    } else if (whole) {
      box.replaceChildren(el('i'), el('h1', '', phase === 'off' ? 'Your host is off' : first ? 'One moment, the first time' : 'One moment'), el('p', '', `${words || 'Starting'}…`),
        el('p', 'for', first ? 'This app has a host of its own, with an agent of its own. Both are being made now. After that you say who you are.' : ''), clock,
        ...(facts.key === 'file' ? [el('p', 'note', NOTE)] : []), ...(phase === 'off' ? [press('Start', quietly(host.start))] : []));
    } else {
      const text = phase === 'off' ? 'Your host is off: nothing new comes, and nothing can be written.' : phase === 'stopping' ? 'Your host stops…' : `${words || 'Your host starts'}…`;
      box.replaceChildren(el('span', '', text), ...(lines.length ? [el('code', '', lines.at(-1))] : []), ...(phase === 'off' ? [press('Start', quietly(host.start))] : []));
    }
  };
  host.changed(look);
  look();
  return box;
}
