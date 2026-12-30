/**
 * Logging out of this browser: what is asked before, and what goes. The door does the rest (`ad4m/door.ts`): it leaves the
 * call, ends the session at the host, and loads the page anew, so that nothing of the person is left in its memory either.
 * `main.tsx` imports this before all else: what reads a store as it starts finds it empty.
 */

/**
 * What belongs to the browser and stays: how it looks and lies, and which camera and microphone. All else that is kept is of
 * a person, also a key that nobody has thought of here yet.
 */
const BROWSERS = [
  'look', 'display', 'theme-scope', 'template-theme', 'own-audio', 'own-video',
  'dock', 'ask-pin', 'ask-size', 'call-size', 'call-said', 'call-check',
  // Of the app that carries its own host, and of the checks.
  'no-keyring-read', 'ways',
];

/** What the next load of this tab is to know. No name and nothing of the person: at most the host to sign in at again. */
export interface Left {
  said: string;
  /** Another ID is wanted at this host, or another host is. */
  then?: { another: { url: string; kind: 'read' | 'write' } } | 'host';
}
const LEFT = 'logged-out';

/** Everything of the person goes. Nothing is kept in IndexedDB or in a cache of this page. */
export function wipe(): void {
  try {
    for (const key of Object.keys(localStorage)) if (!BROWSERS.includes(key)) localStorage.removeItem(key);
    sessionStorage.clear();
  } catch { /* A browser that keeps nothing for this page. */ }
}

/** Wiped now, and once more as the page starts: what was still written while it went is gone then too. */
export function startAnew(left: Left): void {
  wipe();
  try { sessionStorage.setItem(LEFT, JSON.stringify(left)); } catch { /* the same */ }
  history.replaceState(null, '', location.pathname + location.search);
  location.reload();
}

/** Set when this load is the one after a log out. */
export const left: Left | undefined = (() => {
  try {
    const it = JSON.parse(sessionStorage.getItem(LEFT) ?? 'null') as Left | null;
    if (!it) return undefined;
    wipe();
    return it;
  } catch {
    return undefined;
  }
})();

/** The one question before. `another`: to sign in as somebody else afterwards. */
export function askLogOut(host: string | undefined, call: boolean, another: boolean): Promise<boolean> {
  document.querySelector('dialog.logout')?.remove();
  const box = document.createElement('dialog');
  box.className = 'trust logout';
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { textContent: text });
  const [no, yes] = [el('button', 'Stay'), el('button', another ? 'Log out and go on' : 'Log out')];
  no.type = yes.type = 'button';
  no.name = 'stay';
  yes.name = 'go';
  const row = el('div', '');
  row.className = 'row';
  row.append(no, yes);
  box.setAttribute('aria-label', another ? 'Use another Coasys ID' : 'Log out');
  box.append(el('h2', another ? 'Use another Coasys ID?' : 'Log out?'), el('p', `${call ? 'You leave the call. ' : ''}Your perspectives stay on ${host ?? 'your host'}. What this browser keeps of them is removed.`), row);
  document.body.append(box);
  return new Promise((done) => {
    yes.onclick = () => box.close('go');
    no.onclick = () => box.close();
    box.onclose = () => { box.remove(); done(box.returnValue === 'go'); };
    box.showModal();
    no.focus();
  });
}
