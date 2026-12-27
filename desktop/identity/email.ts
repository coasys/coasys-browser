/**
 * The email check of a new identity runs on the page of Coasys ID, in the person's browser: there is the captcha, and only a
 * person solves it. Two screens of the keeper say so (AD4M #2339) that We's window does not know yet. They are drawn here, and
 * We's window gets the screen that comes after them. When We has them, this file goes.
 */
import type { IdentityTransport } from '../../.we/packages/identity-portal/src/index.ts';

type Screen = Awaited<ReturnType<IdentityTransport['start']>>;
type Mine = { screen: 'check-email-in-browser'; urlOpened: boolean; note: string | null; discard: boolean } | { screen: 'email-check-timed-out' };
const mine = (s: unknown): s is Mine => ['check-email-in-browser', 'email-check-timed-out'].includes((s as Mine | null)?.screen ?? '');

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { textContent: text, className });

export function withEmailPage(host: IdentityTransport): IdentityTransport {
  const send = (input: object) => host.step(input as never) as Promise<unknown>;

  /** Draws in the place of We's screen, and answers with the first one that is not ours. */
  const through = (first: Mine): Promise<Screen> =>
    new Promise((done, fail) => {
      const theirs = document.getElementById('screen');
      const box = make('main');
      box.setAttribute('aria-live', 'polite');
      // Taken away and not only hidden: two of the 12 words stand in it.
      if (theirs) theirs.replaceWith(box);
      else document.body.append(box);
      let over = false;
      const end = (f: () => void) => {
        if (over) return;
        over = true;
        if (theirs) box.replaceWith(theirs);
        else box.remove();
        f();
      };
      const next = (s: unknown) => (mine(s) ? draw(s, true) : end(() => done(s as Screen)));
      const wrong = (e: unknown) => end(() => fail(e));
      const press = (text: string, run: () => void, className = '') => {
        const b = make('button', text, className);
        b.type = 'button';
        b.onclick = run;
        return b;
      };
      /** Nothing is left when the step could be ended: the program closes the window. */
      const stop = () => void host.cancel().then((s) => s && next(s), wrong);
      let discarding = false;
      const draw = (s: Mine, fresh: boolean): void => {
        const row = make('div', '', 'row');
        const title = make('h1');
        title.tabIndex = -1;
        if (s.screen === 'email-check-timed-out') {
          title.textContent = 'The email check took too long';
          row.append(press('Start it again', () => void send({ kind: 'open-email-page' }).then(next, wrong), 'primary'), press('Not now', stop));
          box.replaceChildren(title, make('p', 'Nothing was lost: your 12 words stay the same.', 'lead'), row);
        } else {
          title.textContent = 'Go on in your browser';
          const lead = make('p', s.urlOpened ? 'A page of Coasys ID is open in your browser. It checks your email address, so that a person makes this identity and no machine. It speaks of “the Coasys app”: that is this one.' : 'Your browser did not open. Try it again.', 'lead');
          const list = make('ol');
          for (const t of ['Press “Continue” there, and type your email address.', 'Type the code from the email.', 'Come back here. This window goes on by itself.']) list.append(make('li', t));
          row.append(press('Open the page again', () => void send({ kind: 'open-email-page' }).then((n) => (mine(n) ? draw(n, false) : next(n)), wrong)), press('Not now', stop));
          if (s.discard) row.append(press('Give this identity up', () => { discarding = true; void send({ kind: 'discard' }).then(next, wrong); }));
          box.replaceChildren(title, ...(s.note ? [make('p', s.note, 'error')] : []), lead, list, make('p', 'One address is good for one identity. The page waits half an hour.', 'lead'), row);
          // Held until the page answers. One is enough, also when the page is opened again.
          if (fresh) void send({ kind: 'wait-email-check' }).then(next, (e) => discarding || wrong(e));
        }
        title.focus();
      };
      draw(first, true);
    });
  const see = async (screen: Promise<Screen>): Promise<Screen> => { const s = await screen; return mine(s) ? through(s) : s; };
  return { ...host, start: () => see(host.start()), step: (input) => see(host.step(input)) };
}
