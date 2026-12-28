/**
 * The host layer as a tree of elements: the rail, and one page. The sentences are WE's (`hostCopy`).
 * Money buttons are drawn and marked held. They do not name a call.
 */
import { COPY } from './hostCopy';
import { HELD, MARKER, railFor, type WizardStep } from './hostMode';
import type { HostPicture, HostUser } from './hostRead';

export interface VNode {
  tag: string;
  attrs: Record<string, string>;
  children: VNode[];
}

type Kid = VNode | string | false | null | undefined | Kid[];

function h(tag: string, attrs: Record<string, string | undefined> | null, ...kids: Kid[]): VNode {
  const children: VNode[] = [];
  const flat = (list: Kid[]) => {
    for (const kid of list) {
      if (kid == null || kid === false) continue;
      if (Array.isArray(kid)) flat(kid);
      else if (typeof kid === 'string') children.push({ tag: '#text', attrs: { text: kid }, children: [] });
      else children.push(kid);
    }
  };
  flat(kids);
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(attrs ?? {})) if (v != null && v !== '') clean[k] = v;
  return { tag, attrs: clean, children };
}

export interface HostLocal {
  page: string;
  editing: WizardStep | null;
  historyOpen: boolean;
  creditsFor: string;
}

/** The page a target lands on, after the free rail has dropped Prices and Wallet. */
export function shownPage(picture: HostPicture, page: string): string {
  if (picture.free === true && (page === 'prices' || page === 'wallet')) return 'dashboard';
  return page;
}

function railButton(id: string, label: string, on: boolean): VNode {
  return h('button', { type: 'button', 'data-go': id, class: on ? 'is-on' : '', 'aria-current': on ? 'page' : undefined }, label);
}

function rail(picture: HostPicture, page: string): VNode {
  const names = railFor(picture.free);
  const main = names.filter((n) => n !== 'Settings' && n !== 'Stop hosting');
  const idOf: Record<string, string> = { Dashboard: 'dashboard', Users: 'users', Prices: 'prices', Wallet: 'wallet', Node: 'node', Settings: 'settings', 'Stop hosting': 'stop' };
  const paid = picture.free !== true;
  const marker = paid ? MARKER.paid : MARKER.free;
  return h('nav', { class: 'rail', 'data-host-rail': 'true', 'aria-label': 'Host pages' },
    h('div', { class: `marker ${paid ? 'paid' : 'free'}`, role: 'img', 'aria-label': marker, 'data-host-marker': marker },
      h('span', { class: 'face', 'aria-hidden': 'true' }, paid ? '◈' : '♡'),
      h('span', { class: 'marker-name' }, paid ? 'Paid hosting' : 'Free hosting'),
      h('span', { class: 'marker-detail' }, paid ? 'HoloFuel' : 'Free for everyone'),
    ),
    h('div', { class: 'rail-pages' }, main.map((label) => railButton(idOf[label], label, page === idOf[label]))),
    h('div', { class: 'rail-foot' },
      railButton('settings', 'Settings', page === 'settings'),
      railButton('stop', 'Stop hosting', page === 'stop'),
    ),
  );
}

function header(): VNode {
  return h('header', { class: 'head' },
    h('h1', { id: 'host-title' }, COPY.title),
    h('p', { class: 'muted' }, COPY.lede),
  );
}

function card(title: string, ...kids: Kid[]): VNode {
  return h('section', { class: 'card' }, title ? h('h2', {}, title) : false, ...kids);
}

function held(label: string): VNode {
  return h('button', { type: 'button', class: 'held', 'data-held': '1', 'aria-disabled': 'true' }, label);
}

function heldNote(): VNode {
  return h('p', { class: 'held-note', 'data-held-note': '1' }, HELD);
}

function stat(label: string, value: string, note?: string): VNode {
  return h('section', { class: 'stat' }, h('p', { class: 'kicker' }, label), h('p', { class: 'stat-value' }, value), note ? h('p', { class: 'muted' }, note) : false);
}

function userLine(u: HostUser): string {
  const seen = u.online ? '● Online' : `○ Last seen ${u.lastSeen}`;
  return [seen, u.standing, u.perspectives, u.paid ? `paid ${u.paid}` : ''].filter(Boolean).join(' · ');
}

function dashboard(p: HostPicture): VNode {
  const paid = p.free !== true;
  const online = p.users.filter((u) => u.online);
  return h('div', { class: 'page', 'data-host-page': 'dashboard' },
    h('h2', {}, COPY.dashboard),
    h('p', { class: 'muted' }, COPY.dashboardLede),
    card('',
      h('div', { class: 'mode' },
        h('span', { class: `face ${paid ? 'paid' : 'free'}`, 'aria-hidden': 'true' }, paid ? '◈' : '♡'),
        h('div', {},
          h('h3', {}, paid ? COPY.paidTitle : COPY.freeTitle),
          paid
            ? [h('p', { class: 'muted' }, `Network: ${p.network}`), h('p', { class: 'muted' }, p.rates.length ? `${p.rates.length} operations priced in ${p.unit}` : 'No prices set yet'), h('p', { class: 'muted' }, p.balance ? `Balance: ${p.balance}` : 'Balance not read yet')]
            : h('p', { class: 'muted' }, COPY.freeBody),
        ),
        h('button', { type: 'button', 'data-edit': 'mode', 'data-go': 'node' }, COPY.changeMode),
      ),
    ),
    p.wizard !== 'dashboard' && p.wizard !== 'off'
      ? h('section', { class: 'alert' }, h('strong', {}, COPY.finish), h('p', {}, COPY.finishBody), h('button', { type: 'button', 'data-go': 'node' }, COPY.openSetup))
      : false,
    h('div', { class: 'stats' },
      p.usersRead ? stat(COPY.hostedUsers, String(p.users.length)) : false,
      p.usersRead ? stat(COPY.onlineNow, String(online.length)) : false,
      paid && p.earned ? stat(COPY.earned, p.earned, p.earnedScope || 'Loaded wallet page only.') : false,
      paid && p.balance ? stat(COPY.walletStat, p.balance) : false,
    ),
    card(COPY.onlineNow,
      p.usersRead && online.length === 0 ? h('p', { class: 'muted' }, COPY.nobodyOnline) : false,
      online.map((u) => h('div', { class: 'row' }, h('span', {}, u.name), h('span', { class: 'muted' }, u.standing))),
    ),
    card(COPY.needs,
      !p.usersRead ? h('p', { class: 'muted' }, COPY.reading) : false,
      p.usersRead && p.attention.length === 0 ? h('p', { class: 'muted' }, COPY.nothingNeeds) : false,
      p.attention.map((item) => h('div', { class: 'row' }, h('span', {}, item.text), h('button', { type: 'button', 'data-go': item.page }, 'Open'))),
    ),
  );
}

function usersPage(p: HostPicture, creditsFor: string): VNode {
  const online = p.users.filter((u) => u.online).length;
  const metered = p.users.filter((u) => !u.freeAccess).length;
  return h('div', { class: 'page', 'data-host-page': 'users' },
    h('h2', {}, COPY.users),
    h('p', { class: 'muted' }, COPY.usersLede),
    card('',
      h('h3', {}, COPY.hostedUsers),
      p.users.length ? h('p', { class: 'muted' }, `${p.users.length} users · ${online} online · ${metered} metered`) : false,
      p.usersRead && p.users.length === 0 ? h('p', { class: 'muted' }, COPY.nobodySigned) : false,
      p.users.map((u) => h('div', { class: 'user' },
        h('div', {}, h('strong', {}, u.name), h('p', { class: 'muted' }, userLine(u))),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'held', 'data-held': '1', 'aria-disabled': 'true', 'aria-pressed': u.freeAccess ? 'true' : 'false' }, COPY.freeAccess),
          held(COPY.setCredits),
        ),
        creditsFor === u.id ? h('div', {}, h('label', {}, 'Credits'), held('Save credits'), heldNote()) : false,
      )),
      p.free === true && p.users.length ? h('p', { class: 'muted' }, COPY.freeModeFoot) : false,
      heldNote(),
      h('p', { class: 'muted' }, COPY.onlineFoot),
    ),
  );
}

function pricesPage(p: HostPicture): VNode {
  return h('div', { class: 'page', 'data-host-page': 'prices' },
    h('h2', {}, COPY.prices),
    h('p', { class: 'muted' }, COPY.pricesLede),
    heldNote(),
    card('',
      h('h3', {}, COPY.rates),
      h('p', { class: 'muted' }, COPY.ratesHint),
      p.rates.map((r) => h('div', { class: 'row' },
        h('span', {}, r.label),
        h('span', { class: 'muted' }, r.summary),
        held(COPY.saveRate),
      )),
      p.rates.length === 0 ? h('p', { class: 'muted' }, 'No prices set yet') : false,
    ),
  );
}

function walletPage(p: HostPicture, historyOpen: boolean): VNode {
  return h('div', { class: 'page', 'data-host-page': 'wallet' },
    h('h2', {}, COPY.wallet),
    h('p', { class: 'muted' }, COPY.walletLede),
    heldNote(),
    p.payoutSupported
      ? card(COPY.payAuto, h('p', { class: 'muted' }, COPY.payAutoHint), held(COPY.payAuto))
      : card('Payout', h('p', { class: 'muted' }, COPY.noPayout), h('label', {}, COPY.payoutAddress), h('input', { type: 'text', 'aria-label': COPY.payoutAddress, 'data-held': '1' }), held(COPY.sendNow), h('p', { class: 'muted' }, COPY.sendReview)),
    card(COPY.wallet,
      h('p', { class: 'balance' }, p.balance || COPY.noBalance),
      p.historyRead ? h('p', {}, `In: ${p.incoming} · Out: ${p.outgoing}`) : false,
      h('p', { class: 'muted' }, 'Incoming payments may include gifts or refunds. This is not a lifetime hosting-earnings statement.'),
      p.receive ? h('div', {}, h('h3', {}, COPY.receive), h('p', { class: 'muted' }, COPY.receiveHint), h('p', {}, p.receive)) : false,
      h('button', { type: 'button', 'data-history': '1' }, COPY.showHistory),
      historyOpen ? p.history.map((entry) => h('div', { class: 'row' }, h('span', {}, entry.label), h('span', { class: 'muted' }, entry.hint))) : false,
      historyOpen && p.history.length === 0 ? h('p', { class: 'muted' }, 'No transactions on the loaded page.') : false,
    ),
  );
}

function switchRow(p: HostPicture): VNode {
  return h('section', { class: 'card switch' },
    h('div', {},
      h('strong', {}, COPY.switchLabel),
      h('p', { class: 'muted' }, p.hosting ? COPY.switchOn : COPY.switchOff),
    ),
    h('button', { type: 'button', role: 'switch', 'aria-checked': p.hosting ? 'true' : 'false', 'aria-label': COPY.switchLabel, 'data-go': 'stop' }, p.hosting ? 'On' : 'Off'),
  );
}

function reachNotice(p: HostPicture): VNode | false {
  if (p.address) return h('div', {}, h('p', {}, p.address), h('button', { type: 'button', 'data-edit': 'reachability' }, COPY.verifyNow));
  return h('section', { class: 'alert' }, h('p', {}, COPY.noAddress), h('button', { type: 'button', 'data-edit': 'reachability' }, COPY.addAddress));
}

function wizard(p: HostPicture, editing: WizardStep | null): VNode {
  const step = editing && editing !== 'off' ? editing : p.wizard;
  const paid = p.free !== true;
  const body: Kid[] = [];
  if (step === 'mode') {
    body.push(h('p', { class: 'kicker' }, ''), h('h3', {}, COPY.how), h('p', { class: 'muted' }, COPY.howBody),
      h('div', { class: 'actions' }, held(COPY.freeEveryone), held(COPY.paidWith)), heldNote());
  } else if (step === 'account') {
    body.push(h('p', { class: 'kicker' }, COPY.step1), h('h3', {}, COPY.account), h('p', { class: 'muted' }, COPY.accountBody),
      h('label', {}, 'Email'), h('input', { type: 'email', 'aria-label': 'Email' }),
      h('label', {}, 'Index password'), h('input', { type: 'password', 'aria-label': 'Index password' }),
      h('p', {}, 'I accept the beta terms (for sign-up)'),
      h('div', { class: 'actions' }, h('button', { type: 'button' }, 'Sign up'), h('button', { type: 'button' }, 'Log in')));
  } else if (step === 'verify') {
    body.push(h('p', { class: 'kicker' }, COPY.step2), h('h3', {}, COPY.verify),
      h('p', { class: 'muted' }, `Enter the code sent to ${p.email || 'your email'}. The index needs it before it can invite this computer to HoloFuel.`),
      h('label', {}, 'Email verification code'), h('input', { type: 'text', 'aria-label': 'Email verification code' }),
      h('div', { class: 'actions' }, h('button', { type: 'button' }, 'Verify email'), h('button', { type: 'button' }, 'Send new code')));
  } else if (step === 'join') {
    body.push(h('p', { class: 'kicker' }, COPY.step3), h('h3', {}, COPY.join), h('p', { class: 'muted' }, COPY.joinBody), held(COPY.join), heldNote());
  } else if (step === 'prices') {
    body.push(h('p', { class: 'kicker' }, COPY.step4), h('h3', {}, COPY.setPrices), h('p', { class: 'muted' }, COPY.pricesLede),
      h('p', { class: 'muted' }, COPY.ratesHint),
      p.rates.map((r) => h('div', { class: 'row' }, h('span', {}, r.label), h('span', { class: 'muted' }, r.summary), held(COPY.saveRate))),
      p.rates.length === 0 ? h('p', { class: 'muted' }, 'No prices set yet') : false,
      heldNote());
  } else if (step === 'reachability') {
    body.push(h('h3', {}, COPY.reach), h('p', { class: 'muted' }, COPY.reachBody), reachNotice(p),
      h('label', {}, 'Public address'), h('input', { type: 'text', 'aria-label': 'Public address', value: p.address }),
      h('div', { class: 'actions' }, h('button', { type: 'button' }, COPY.verifyNow), h('button', { type: 'button' }, COPY.addAddress)));
  } else if (p.free === true) {
    body.push(h('h3', {}, COPY.freeReady), h('p', { class: 'muted' }, COPY.freeReadyBody), reachNotice(p), h('p', {}, `${p.users.length} hosted`));
  } else {
    body.push(h('p', { class: 'kicker' }, COPY.step5), h('h3', {}, COPY.hostDash), h('p', { class: 'muted' }, COPY.hostDashBody), reachNotice(p));
  }
  return h('div', { class: 'page', 'data-host-page': 'node', 'data-wizard': step },
    h('h2', {}, COPY.hosting),
    h('p', { class: 'muted' }, COPY.hostingLede),
    switchRow(p),
    h('p', { class: 'muted' }, paid ? `Current mode: Paid with ${p.network}` : 'Current mode: Free for everyone'),
    h('section', { class: 'card' }, ...body),
  );
}

function settingsPage(p: HostPicture): VNode {
  return h('div', { class: 'page', 'data-host-page': 'settings' },
    h('h2', {}, COPY.hosting),
    h('p', { class: 'muted' }, COPY.hostingLede),
    switchRow(p),
    p.policy ? h('p', {}, p.policy) : false,
    reachNotice(p),
  );
}

function stopPage(): VNode {
  return h('div', { class: 'page', 'data-host-page': 'stop' },
    h('h2', {}, COPY.stop),
    h('p', { class: 'muted' }, COPY.stopLede),
    h('section', { class: 'alert' },
      h('strong', {}, COPY.stopAsk),
      h('p', {}, COPY.stopBody),
      h('div', { class: 'actions' },
        h('button', { type: 'button', 'data-stop': '1' }, COPY.stop),
        h('button', { type: 'button', 'data-go': 'dashboard' }, COPY.cancel),
      ),
    ),
  );
}

function pageOf(p: HostPicture, local: HostLocal): VNode {
  const page = shownPage(p, local.page);
  if (page === 'users') return usersPage(p, local.creditsFor);
  if (page === 'prices') return pricesPage(p);
  if (page === 'wallet') return walletPage(p, local.historyOpen);
  if (page === 'node') return wizard(p, local.editing);
  if (page === 'settings') return settingsPage(p);
  if (page === 'stop') return stopPage();
  return dashboard(p);
}

/** The whole layer: rail and the open page, under the host header. */
export function hostTree(picture: HostPicture, local: HostLocal): VNode {
  const page = shownPage(picture, local.page);
  return h('div', { class: 'layer', 'data-host-layer': 'true', 'aria-label': COPY.title },
    rail(picture, page),
    h('main', { class: 'main', 'aria-labelledby': 'host-title' },
      h('div', { class: 'sheet' }, header(), pageOf({ ...picture }, { ...local, page })),
    ),
  );
}

export const hostHtmlEscape = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The layer as HTML. Used by the screenshots, which have no executor. */
export function hostHtml(picture: HostPicture, local: HostLocal): string {
  const write = (node: VNode): string => {
    if (node.tag === '#text') return hostHtmlEscape(node.attrs.text ?? '');
    const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${hostHtmlEscape(v)}"`).join('');
    const kids = node.children.map(write).join('');
    if (node.tag === 'input') return `<input${attrs}>`;
    return `<${node.tag}${attrs}>${kids}</${node.tag}>`;
  };
  return write(hostTree(picture, local));
}
