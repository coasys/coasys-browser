/**
 * Hosting is switched while the page is open: host mode comes up and goes away with it, without a reload.
 * What this page asked for itself takes the screen at once. A change by another window or client is read
 * from the node, and takes nobody out of a call or out of what they are writing: then one line says so.
 * The executor tells no event for this switch, so it is read again: after `config-changed`, on a line that
 * came back, when the window is looked at, and every few seconds.
 */
import { setHostingFromSettings, hostHere, type HostRpc } from './hostMode';

export interface FollowRpc extends HostRpc {
  on?(heard: (type: string) => void): void;
  onBack?(again: () => void): void;
}

export interface FollowOptions {
  url?: string;
  carried?: boolean;
  /** Put host mode up. */
  mount(): unknown;
  /** Take host mode down, and a mount that is still reading. */
  unmount(): void;
  /** Close what lies over the page: the settings. */
  clear(): void;
  inCall?(): boolean;
  /** Where the line is said. */
  sayings?(): Element | null;
  every?: number;
}

export interface Follow {
  /** Every call of this page, as it goes out. */
  asked(type: string, params: Record<string, unknown>, answer: Promise<unknown>): void;
  read(): Promise<void>;
  stop(): void;
}

/** Somebody is writing: the focus is where text goes, also inside a part of its own. */
function writing(): boolean {
  let at = typeof document === 'undefined' ? null : (document.activeElement as (HTMLElement & { type?: string }) | null);
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement as HTMLElement & { type?: string };
  const tag = String(at?.tagName ?? '').toLowerCase();
  if (tag === 'textarea' || at?.isContentEditable) return true;
  return tag === 'input' && !['button', 'checkbox', 'radio', 'range', 'submit'].includes(at?.type ?? 'text');
}

export function followHosting(rpc: FollowRpc, opts: FollowOptions): Follow {
  /** As it was last known. Unknown until the node has said it once: that first answer changes nothing. */
  let on: boolean | undefined;
  let line: HTMLElement | undefined;
  let over = false;
  let operator = false;
  /** Own switches on their way, and how many there were: a read that one of them crossed says nothing. */
  let flying = 0;
  let turns = 0;

  const unsay = () => {
    line?.remove();
    line = undefined;
  };
  const up = () => {
    unsay();
    opts.unmount();
    opts.clear();
    void opts.mount();
  };
  const down = () => {
    unsay();
    opts.unmount();
  };
  const offer = () => {
    const into = opts.sayings?.();
    if (!into || line) return;
    line = document.createElement('div');
    line.setAttribute('class', 'urgent');
    line.setAttribute('role', 'status');
    line.setAttribute('data-host-offer', 'true');
    const words = document.createElement('span');
    words.textContent = 'This computer is now open to other people';
    const go = document.createElement('button');
    go.setAttribute('type', 'button');
    go.textContent = 'Open the host pages';
    go.addEventListener('click', up);
    line.append(words, go);
    into.append(line);
  };

  const read = async () => {
    if (over || !operator || flying) return;
    const before = turns;
    const now = await rpc.call('user.multiUserEnabled').catch(() => null);
    if (over || flying || before !== turns || typeof now !== 'boolean') return;
    const was = on;
    on = now;
    if (was === undefined || was === now) return;
    if (!now) down();
    else if (opts.inCall?.() || writing()) offer();
    else up();
  };

  const asked: Follow['asked'] = (type, params, answer) => {
    if (type !== 'user.setMultiUserEnabled' || !operator || over) return;
    const to = params.enabled === true;
    flying += 1;
    turns += 1;
    void answer.then(
      () => {
        flying -= 1;
        if (over) return;
        const was = on;
        on = to;
        if (was === to) return;
        if (to) {
          void setHostingFromSettings(true);
          up();
        } else {
          down();
          opts.clear();
        }
      },
      () => void (flying -= 1),
    );
  };

  const looked = () => {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void read();
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    over = true;
    clearInterval(timer);
    if (typeof removeEventListener === 'function') removeEventListener('focus', looked);
    unsay();
  };

  // Nobody but the operator of a node on this computer hosts.
  if (hostHere({ carried: opts.carried, url: opts.url })) {
    void rpc.call('user.currentSession').then((s) => {
      if (over || (s as { role?: string } | null)?.role !== 'operator') return;
      operator = true;
      rpc.on?.((type) => type === 'config-changed' && void read());
      rpc.onBack?.(() => void read());
      if (typeof addEventListener === 'function') addEventListener('focus', looked);
      timer = setInterval(looked, opts.every ?? 5000);
      void read();
    }, () => {});
  }

  return { asked, read, stop };
}
