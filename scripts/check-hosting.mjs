/**
 * Host mode is the whole page, or it is not on.
 *
 * (a) The pure rule in `web/src/node/hostMode.ts`: hosting on or off from `user.multiUserEnabled` and the
 * operator session, which targets are reachable, the free and paid rails, and stop hosting.
 * (b) The mounted surface, in a DOM: hosting on puts a full-window layer up and makes the app root
 * inert; the rail names WE's pages and the pages say WE's sentences. Hosting off mounts nothing.
 *
 * Hosting switched while the page is open (`hostFollow.ts`): host mode is there or gone within 2 s, without a reload.
 *
 * No executor. The Rpc is a fake. Node 24.
 *
 *   node scripts/check-hosting.mjs
 *
 * `hostSurface({ hosting, free, fromSettings, go })` answers:
 *   { mode: 'personal' | 'host', page: string, rail: string[], blocked: boolean }
 * Hosting off: mode `personal`, blocked false, rail [], page is `go` unchanged.
 * Hosting on: mode `host`. Personal targets are blocked and land on `dashboard`. Rail, paid:
 *   Dashboard, Users, Prices, Wallet, Node, Settings, Stop hosting
 * Rail, free (`runtime.freeHostingEnabled` true): Prices and Wallet are absent, and `prices` / `wallet`
 * land on `dashboard`. `users`, `node`, `settings`, `stop` open. `go: 'turn-on'` with `fromSettings`
 * opens `node`; without it, `dashboard`.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { register } from 'node:module';

await register('./ts-ext.mjs', { parentURL: import.meta.url });

const PERSONAL = ['home', 'space', 'canvas', 'chat', 'agent', 'call', 'guide', 'node-sheet'];
const RAIL_PAID = ['Dashboard', 'Users', 'Prices', 'Wallet', 'Node', 'Settings', 'Stop hosting'];
const RAIL_FREE = ['Dashboard', 'Users', 'Node', 'Settings', 'Stop hosting'];

const {
  hostSurface,
  setHostingFromSettings,
  hostingOn,
  settle,
  stopHostingCall,
  railFor,
  hostingRequested,
  deriveWizardStep,
  takeFromSettings,
  HELD,
} = await import('../web/src/node/hostMode.ts');

const ask = (input) => hostSurface(input);

let bad = 0;
let good = 0;
const ok = (what, yes, seen = '') => {
  const tail = yes ? '' : `  saw: ${typeof seen === 'string' ? seen : JSON.stringify(seen)}`;
  console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${tail}`);
  if (yes) good += 1;
  else bad += 1;
};

for (const go of ['home', 'space', 'canvas', 'chat', 'agent', 'call', 'guide']) {
  const s = ask({ hosting: false, free: false, go });
  ok(`hosting off: ${go} stays as it is`, s.mode === 'personal' && s.blocked === false && s.rail.length === 0 && s.page === go, s);
}

for (const go of PERSONAL) {
  const s = ask({ hosting: true, free: false, go });
  ok(`hosting on: ${go} is not reachable`, s.blocked === true && s.mode === 'host' && s.page === 'dashboard', s);
}

const paid = ask({ hosting: true, free: false, go: 'dashboard' });
ok('hosting on, paid: the rail names the WE pages', JSON.stringify(paid.rail) === JSON.stringify(RAIL_PAID), paid.rail);

const free = ask({ hosting: true, free: true, go: 'dashboard' });
ok('hosting on, free: Prices and Wallet are off the rail', JSON.stringify(free.rail) === JSON.stringify(RAIL_FREE), free.rail);

ok('a free read that has not answered keeps the paid rail', JSON.stringify(railFor(null)) === JSON.stringify(RAIL_PAID), railFor(null));

for (const go of ['users', 'node', 'settings', 'stop']) {
  const s = ask({ hosting: true, free: true, go });
  ok(`hosting on: ${go} opens`, s.blocked === false && s.mode === 'host' && s.page === go, s);
}

for (const go of ['prices', 'wallet']) {
  const s = ask({ hosting: true, free: true, go });
  ok(`hosting free: ${go} is not a page`, s.blocked === true && s.page === 'dashboard', s);
}

const fromSettings = ask({ hosting: true, free: false, fromSettings: true, go: 'turn-on' });
ok('turned on from Settings: the Node page', fromSettings.mode === 'host' && fromSettings.page === 'node' && fromSettings.blocked === false, fromSettings);

const fromStart = ask({ hosting: true, free: false, fromSettings: false, go: 'turn-on' });
ok('already on at start: the dashboard', fromStart.mode === 'host' && fromStart.page === 'dashboard' && fromStart.blocked === false, fromStart);

ok('Settings plugs in at setHostingFromSettings', typeof setHostingFromSettings === 'function');

ok('operator, and the node open: hosting is on', hostingOn({ role: 'operator', multiUserEnabled: true }) === true);
ok('a tenant stays in the personal app', hostingOn({ role: 'tenant', multiUserEnabled: true }) === false);
ok('an operator whose node is closed: hosting is off', hostingOn({ role: 'operator', multiUserEnabled: false }) === false);
ok('a guest stays out', hostingOn({ role: 'anonymous', multiUserEnabled: true }) === false);

const waiting = settle({ multiUserEnabled: null, role: null, freeHostingEnabled: null });
ok('until the read settles, hosting stays off', waiting.ready === false && waiting.hosting === false && waiting.free === null, waiting);

const settled = settle({ multiUserEnabled: true, role: 'operator', freeHostingEnabled: null });
ok('settled operator with it on, free still unread: hosting on, paid rail', settled.ready === true && settled.hosting === true && settled.free === null, settled);

const settledFree = settle({ multiUserEnabled: true, role: 'operator', freeHostingEnabled: true });
ok('settled free read: the free rail', settledFree.hosting === true && settledFree.free === true);

const stop = stopHostingCall();
ok('stop hosting writes user.setMultiUserEnabled false', stop.type === 'user.setMultiUserEnabled' && stop.params.enabled === false, stop);

const wrote = [];
await setHostingFromSettings(true, { call: async (type, params) => { wrote.push({ type, params }); } });
const turned = ask({ hosting: true, free: false, go: 'turn-on' });
ok('setHostingFromSettings writes the node and opens the Node page', wrote.length === 1 && wrote[0].type === 'user.setMultiUserEnabled' && wrote[0].params.enabled === true && turned.page === 'node', { wrote, turned });

ok('?hosting=1 is only the checks build', hostingRequested('?hosting=1') === false && hostingRequested('?hosting=1', true) === true && hostingRequested('') === false && hostingRequested('?hosting=0', true) === false);

const step = deriveWizardStep({ enabled: true, joined: false, free: false, modeConfirmed: true, pricesConfirmed: false, ratesUnsaved: false, editing: null, reachabilityVerified: false });
ok('the paid wizard opens on Join HoloFuel before the node has joined', step === 'join', step);
const joinedStep = deriveWizardStep({ enabled: true, joined: true, free: false, modeConfirmed: true, pricesConfirmed: false, ratesUnsaved: true, editing: null, reachabilityVerified: false });
ok('a joined node goes on to the prices', joinedStep === 'prices', joinedStep);

const { joinNeedsId, joinNeedsReplace, joinRefusal } = await import('../web/src/node/hostAct.ts');
const { joinRefused } = (await import('../web/src/node/hostCopy.ts')).COPY;
ok('a known refusal of identity services gets our sentence', joinRefusal({ code: 403, message: 'x', data: { code: 'email-not-vouched' } }) === joinRefused['email-not-vouched'] && joinRefusal({ code: 429, message: 'x', data: { code: 'RATE_LIMITED' } }) === joinRefused.RATE_LIMITED && joinRefusal({ code: 403, message: 'x', data: { code: 'agent-signature-invalid' } }) === joinRefused['agent-signature-invalid']);
ok('any other refusal keeps the executor’s sentence', joinRefusal({ code: 403, message: 'must join a Coasys ID first' }) === 'must join a Coasys ID first' && joinRefusal({ code: 502, message: 'y', data: { code: 'something-new' } }) === 'y');
ok('a code that names a property of every object keeps the executor’s sentence', ['toString', '__proto__', 'constructor', 'hasOwnProperty'].every((code) => joinRefusal({ code: 403, message: 'said by the executor', data: { code } }) === 'said by the executor'), ['toString', '__proto__'].map((code) => typeof joinRefusal({ code: 403, message: 'said by the executor', data: { code } })));
ok('a 403 with no code is a node with no Coasys ID', joinNeedsId({ code: 403, message: 'x' }) === true);
ok('a refused membrane is a node with no Coasys ID', joinNeedsId({ code: 401, message: 'x', data: { code: 'membrane-invalid' } }) === true && joinNeedsId({ code: 401, message: 'x', data: { code: 'membrane-required' } }) === true);
ok('another refusal is not about the ID', joinNeedsId({ code: 403, message: 'x', data: { code: 'email-not-vouched' } }) === false && joinNeedsId({ code: 429, message: 'x', data: { code: 'RATE_LIMITED' } }) === false && joinNeedsId(new Error('x')) === false && joinNeedsId(null) === false);

ok('a held money action keeps its sentence', HELD === 'This browser shows it and does not send it');

// The page must not be asked to name hostSurface: plane.ts and main.tsx stay as they are.
const page = `${readFileSync(new URL('../web/src/workspace/plane.ts', import.meta.url), 'utf8')}\n${readFileSync(new URL('../web/src/main.tsx', import.meta.url), 'utf8')}`;
ok('plane.ts and main.tsx are not the gate', !page.includes('hostSurface'));

// The pure test above leaves the Settings flag set. The surface reads consume it.
takeFromSettings();

const { COPY } = await import('../web/src/node/hostCopy.ts');
const { installDom } = await import('./mini-dom.mjs');
const { paintHost } = await import('../web/src/engine/hostPaint.js');
const { mountHosting } = await import('../web/src/node/hostSurface.ts');

const treeNames = ['dashboard.tree', 'users.tree', 'prices.tree', 'wallet.tree', 'node.tree', 'stop.tree', 'rail.tree'];
const treeFiles = Object.fromEntries(treeNames.map((name) => [name, readFileSync(new URL(`../trees/host/${name}`, import.meta.url), 'utf8')]));
const treeText = Object.values(treeFiles).join('\n');
const trees = treeNames.map((name) => ({ name: `host/${name.replace(/\.tree$/, '')}`, text: treeFiles[name] }));
const surfaceSrc = readFileSync(new URL('../web/src/node/hostSurface.ts', import.meta.url), 'utf8');
const viewSrc = readFileSync(new URL('../web/src/panels/hostView.ts', import.meta.url), 'utf8');

function fake(state) {
  const sent = [];
  const rpc = {
    async call(type, params = {}) {
      sent.push(type);
      if (type === 'user.currentSession') return { role: state.role ?? 'operator', did: 'did:op' };
      if (type === 'user.multiUserEnabled') return state.enabled;
      if (type === 'user.setMultiUserEnabled') {
        if (state.failStop) throw { message: 'The node refused' };
        state.enabled = params.enabled === true;
        return null;
      }
      if (type === 'user.freeAccess') {
        (state.freeCalls ??= []).push(params);
        const user = (state.users ?? []).find((u) => u.did === params.did);
        if (user) user.freeAccess = params.enabled === true;
        return null;
      }
      if (type === 'runtime.freeHostingEnabled') return state.free ?? null;
      if (type === 'user.list') return state.users ?? [];
      if (type === 'runtime.hostRates') return state.rates ?? [];
      if (type === 'runtime.unytStatus') return state.status ?? { joined: false };
      // `walletHeld`: each wallet read waits until the check lets its resolver go.
      if (type === 'runtime.unytWalletBalance') return state.walletHeld ? new Promise((done) => state.walletHeld.push(() => done(state.balance ?? null))) : state.balance ?? null;
      if (type === 'runtime.unytWalletHistory') return state.walletHeld ? new Promise((done) => state.walletHeld.push(() => done(state.history ?? []))) : state.history ?? [];
      if (type === 'runtime.config') return state.config ?? { values: {} };
      if (type === 'host.policy') return state.policy ?? { signup: 'no_one' };
      if (type === 'runtime.unytJoin') {
        (state.joins ??= []).push(params);
        const refused = typeof state.joinRefusal === 'function' ? state.joinRefusal(params) : state.joinRefusal;
        if (refused) throw refused;
        state.status = { joined: true, agentKey: 'uhCAk-host', ledger: { currency: 'HoloFuel', unit: 'HF' } };
        return { agentKey: 'uhCAk-host', networkSeed: 'seed', dnaHash: 'uhC0k-dna', reinstalling: false };
      }
      if (type === 'runtime.unytSendHot' || type === 'runtime.setHostRates' || type === 'runtime.setFreeHostingEnabled') throw new Error(`money was sent: ${type}`);
      return null;
    },
  };
  return { rpc, sent, state };
}

const document = installDom();
const fresh = (words) => {
  document.body.children = [];
  const app = document.createElement('div');
  app.setAttribute('id', 'app');
  app.textContent = words;
  document.body.append(app);
  return app;
};

const offApp = fresh('personal home');
const off = await mountHosting(document.body, fake({ enabled: false, role: 'operator', free: false }).rpc, { search: '', trees, paint: paintHost });
ok('hosting off: nothing is mounted', off.mounted === false && document.body.querySelector('[data-host-layer]') == null, off.mounted);
ok('hosting off: the page is unchanged', offApp.inert === false && offApp.getAttribute('aria-hidden') == null && offApp.textContent === 'personal home', { inert: offApp.inert, hidden: offApp.getAttribute('aria-hidden'), text: offApp.textContent });

const now = Date.parse('2026-12-28T12:00:00Z');
const paidState = {
  enabled: true,
  role: 'operator',
  free: false,
  users: [
    { did: 'did:ada', email: 'ada@example.com', lastSeen: new Date(now - 60_000).toISOString(), perspectiveCount: 2, remainingCredits: '0', freeAccess: false },
    { did: 'did:bob', email: null, lastSeen: new Date(now - 86_400_000).toISOString(), perspectiveCount: 1, remainingCredits: '4', freeAccess: true },
  ],
  rates: [{ description: 'llm', label: 'LLM', priceInHOT: '0.05' }],
  status: { joined: true, agentKey: 'uhCAk-host', ledger: { currency: 'HoloFuel', unit: 'HF' } },
  balance: { balance: { '0': 1020 } },
  history: [
    { id: 'a', tx_type: 'Accept', amount: { '0': 1000 }, counterparty: 'ada@example.com', timestamp: Date.parse('2026-12-14T18:05:00Z') * 1000, history: [{ id: 'p', tx_type: 'Proposal', amount: { '0': 1000 } }] },
    { id: 'b', tx_type: 'Accept', amount: { '0': '-0.5' }, counterparty: 'did:pay', timestamp: Date.parse('2026-12-13T10:15:00Z') * 1000, history: [{ id: 'q', tx_type: 'Proposal', amount: { '0': '-0.5' } }] },
    { id: 'q', tx_type: 'Proposal', amount: { '0': '-0.5' }, counterparty: 'did:pay', timestamp: Date.parse('2026-12-13T10:14:00Z') * 1000, history: [] },
    { id: 'c', tx_type: 'Proposal', amount: { '0': 20 }, counterparty: 'did:other', timestamp: Date.parse('2026-12-14T17:40:00Z') * 1000, history: [] },
  ],
  config: { values: { public_origins: ['https://host.example:12001'] } },
  policy: { signup: 'anyone' },
};
const paidApp = fresh('personal home');
const paidFake = fake(paidState);
const mountOpts = { search: '', now, trees, paint: paintHost };
const paidMount = await mountHosting(document.body, paidFake.rpc, mountOpts);
const layer = document.body.querySelector('[data-host-layer]');
ok('hosting on: the layer is up', paidMount.mounted === true && layer != null);
ok('hosting on: the app root is inert and hidden', paidApp.inert === true && paidApp.getAttribute('aria-hidden') === 'true', { inert: paidApp.inert, hidden: paidApp.getAttribute('aria-hidden') });
const labels = [...(layer?.querySelectorAll('[data-host-rail] [data-go]') ?? [])].map((el) => el.getAttribute('aria-label'));
ok('the rail shows WE’s page names', RAIL_PAID.every((name) => labels.includes(name)), labels);
ok('the marker says paid hosting', layer?.querySelector('[data-host-marker]')?.getAttribute('data-host-marker') === COPY.markerPaid, layer?.querySelector('[data-host-marker]')?.getAttribute('data-host-marker'));
ok('the dashboard says WE’s sentences', layer.textContent.includes(COPY.title) && layer.textContent.includes(COPY.lede) && layer.textContent.includes(COPY.dashboard) && layer.textContent.includes(COPY.dashboardLede) && layer.textContent.includes(COPY.paidTitle) && layer.textContent.includes(COPY.outOfCredits('ada@example.com')) && layer.textContent.includes('Loaded wallet page only. Loaded wallet entries: 3.') && layer.textContent.includes('1,020.00 HF'), layer.textContent.slice(0, 500));
ok('the sentences are not written in the layer', !surfaceSrc.includes(COPY.lede) && !viewSrc.includes(COPY.lede) && treeText.includes(COPY.lede));

const go = (id) => layer.querySelector(`[data-go="${id}"]`).click();
go('users');
ok('users says WE’s sentences', layer.textContent.includes(COPY.usersLede) && layer.textContent.includes(COPY.hostedUsers) && layer.textContent.includes('● Online · Metered · 0.00 credits · 2 spaces · paid 1,000.00 HF') && layer.textContent.includes('○ Last seen 24 h ago · Free access · 1 space') && layer.textContent.includes('Paid to this host on the loaded wallet page: 1,000.00 HF in 1 payment') && layer.textContent.includes(COPY.onlineFoot) && layer.textContent.includes(COPY.setCredits) && !layer.textContent.includes('perspective'), layer.textContent.slice(0, 700));
go('prices');
ok('prices says WE’s sentences', layer.textContent.includes(COPY.pricesLede) && layer.textContent.includes(COPY.rates) && layer.textContent.includes(HELD));
go('wallet');
ok('wallet says WE’s sentences', layer.textContent.includes(COPY.walletLede) && layer.textContent.includes(COPY.noPayout) && layer.textContent.includes(COPY.sendNow) && layer.textContent.includes(COPY.receive) && layer.textContent.includes(HELD) && layer.textContent.includes('1,020.00 HF') && layer.textContent.includes('In: 1,000.00 HF (1) · Out: 0.50 HF (1)') && !layer.textContent.includes('No balance yet'));
const before = paidFake.sent.length;
layer.querySelector('[data-held]').click();
ok('a held action is muted and is not sent', layer.querySelector('.held') != null && !paidFake.sent.slice(before).some((type) => type === 'runtime.unytSendHot' || type === 'runtime.setHostRates' || type === 'runtime.setFreeHostingEnabled'));

go('stop');
ok('stop hosting asks first', layer.textContent.includes(COPY.stopAsk) && layer.textContent.includes(COPY.stopBody) && !paidFake.sent.includes('user.setMultiUserEnabled'));
layer.querySelector('[data-stop]').click();
await Promise.resolve();
await Promise.resolve();
ok('stop hosting writes the close and takes the layer down', paidFake.sent.includes('user.setMultiUserEnabled') && paidState.enabled === false && document.body.querySelector('[data-host-layer]') == null && paidApp.inert === false && paidApp.getAttribute('aria-hidden') == null, { enabled: paidState.enabled, inert: paidApp.inert, sent: paidFake.sent });

const freeApp = fresh('still personal');
const freeMount = await mountHosting(document.body, fake({ ...paidState, enabled: true, free: true, status: { joined: false } }).rpc, mountOpts);
const freeLayer = document.body.querySelector('[data-host-layer]');
const freeLabels = [...(freeLayer?.querySelectorAll('[data-host-rail] [data-go]') ?? [])].map((el) => el.getAttribute('aria-label'));
ok('free hosting: the layer is up and Prices and Wallet are absent', freeMount.mounted === true && freeApp.inert === true && RAIL_FREE.every((name) => freeLabels.includes(name)) && !freeLayer.querySelector('[data-go="prices"]') && !freeLayer.querySelector('[data-go="wallet"]'), freeLabels);
ok('free hosting says the free sentences', freeLayer.textContent.includes(COPY.freeTitle) && freeLayer.textContent.includes(COPY.freeBody) && freeLayer.querySelector('[data-host-marker]')?.getAttribute('data-host-marker') === COPY.markerFree);
freeMount.close();
ok('closing restores the page', document.body.querySelector('[data-host-layer]') == null && freeApp.inert === false && freeApp.textContent === 'still personal');

const quietApp = fresh('query off');
const quietFake = fake({ enabled: false, role: 'operator', free: null, status: { joined: false }, config: { values: {} } });
const quietMount = await mountHosting(document.body, quietFake.rpc, { ...mountOpts, search: '?hosting=1' });
ok('?hosting=1 does not turn hosting on outside the checks build', quietMount.mounted === false && quietFake.state.enabled !== true && document.body.querySelector('[data-host-layer]') == null && quietApp.inert === false);

const asked = fresh('before');
const askedFake = fake({ enabled: false, role: 'operator', free: null, status: { joined: false }, config: { values: {} } });
const askedMount = await mountHosting(document.body, askedFake.rpc, { ...mountOpts, search: '?hosting=1', checks: true });
const askedLayer = document.body.querySelector('[data-host-layer]');
ok('?hosting=1 turns it on and opens the Node page in the checks build', askedFake.state.enabled === true && askedMount.page() === 'node' && askedLayer?.textContent.includes(COPY.how) && !askedLayer?.textContent.includes('Hosting-index account'), { page: askedMount.page(), text: askedLayer?.textContent?.slice(0, 400) });
ok('the Node page says how hosting is chosen', askedLayer.textContent.includes(COPY.switchLabel) && askedLayer.textContent.includes(COPY.freeEveryone) && askedLayer.textContent.includes(HELD));
askedMount.close();

const tenant = fresh('tenant home');
const tenantMount = await mountHosting(document.body, fake({ enabled: true, role: 'tenant', free: false }).rpc, { ...mountOpts, search: '?hosting=1', checks: true });
ok('a tenant is not given the layer, even with ?hosting=1', tenantMount.mounted === false && document.body.querySelector('[data-host-layer]') == null && tenant.inert === false && tenant.textContent === 'tenant home');

const railButtons = () => [...document.body.querySelectorAll('[data-host-rail] [data-go]')];
const keys = fresh('keys');
await mountHosting(document.body, fake({ ...paidState, enabled: true }).rpc, mountOpts);
const buttons = railButtons();
buttons[0].focus();
buttons[0].dispatchEvent({ type: 'keydown', key: 'ArrowDown' });
ok('the rail moves with the arrow keys', document.activeElement === buttons[1], document.activeElement?.getAttribute?.('aria-label'));
buttons[1].dispatchEvent({ type: 'keydown', key: 'End' });
ok('End lands on Stop hosting', document.activeElement?.getAttribute?.('aria-label') === 'Stop hosting', document.activeElement?.getAttribute?.('aria-label'));

const have = readdirSync(new URL('../trees/host/', import.meta.url)).filter((name) => treeNames.includes(name));
ok('the host trees are the seven pages', have.length === treeNames.length, have);
ok('the rail is 72px, opens to 240px, and draws its own edge', treeFiles['rail.tree'].includes('72px') && treeFiles['rail.tree'].includes('240px') && treeFiles['rail.tree'].includes('borderRight') && treeFiles['rail.tree'].includes('chrome') && treeFiles['rail.tree'].includes('VALUE "sm"'));
for (const name of ['dashboard.tree', 'users.tree', 'prices.tree', 'wallet.tree', 'node.tree', 'stop.tree']) {
  ok(`${name} sits in the centred column`, treeFiles[name].includes('maxWidth') && treeFiles[name].includes('1120px') && treeFiles[name].includes('mx'));
}
ok('dashboard stats share one row', treeFiles['dashboard.tree'].includes('VALUE "1"') && treeFiles['dashboard.tree'].includes('160px') && treeFiles['dashboard.tree'].includes('pill'));
ok('users is one card of rows, without a visible Free access label', treeFiles['users.tree'].includes('we:Card') && treeFiles['users.tree'].includes('we:switch') && !treeFiles['users.tree'].includes('TEXT "Free access"'));
ok('prices keeps its rates in one card', treeFiles['prices.tree'].includes('we:Card') && treeFiles['prices.tree'].includes('TEXT "Rates"'));
for (const sentence of [COPY.join, COPY.joinBody, COPY.joinEmail, COPY.joinWait, COPY.joinNoId, COPY.joinReplaceYes, COPY.step1, COPY.step2, COPY.step3, COPY.title, COPY.lede, COPY.dashboardLede, COPY.usersLede, COPY.pricesLede, COPY.walletLede, COPY.noBalance, COPY.stopAsk, COPY.noAddress, COPY.markerPaid, COPY.markerFree, HELD]) {
  ok(`the trees quote “${sentence.slice(0, 42)}”`, treeText.includes(sentence));
}

const doorSrc = readFileSync(new URL('../web/src/ad4m/door.ts', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const beforeLabel = (file, label) => {
  const at = file.lastIndexOf(`TEXT "${label}"`);
  return at < 0 ? '' : file.slice(Math.max(0, at - 500), at);
};
const mainSrc = readFileSync(new URL('../web/src/main.tsx', import.meta.url), 'utf8');
ok('the page opens Your host when Settings asks', mainSrc.includes('onHostSettings(') && !mainSrc.includes('hostSurface') && !mainSrc.includes("'Host'") && !mainSrc.includes('"Host"'));
ok('leave and again close the host layer', doorSrc.includes('closeHosting()'));
ok('the door mounts the node this browser carries, or a local one', /carried:/.test(doorSrc) && /url: node\.rpc\.url/.test(doorSrc));
ok('the mark is served from /mark.svg', indexHtml.includes('href="/mark.svg"') && treeFiles['rail.tree'].includes('VALUE "/mark.svg"') && !indexHtml.includes('/src/mark.svg') && !treeFiles['rail.tree'].includes('/src/mark.svg'));
ok('set credits does not look live', treeFiles['users.tree'].includes('VALUE "credits"') && !/ARG "credits"/.test(treeFiles['users.tree']));
ok('prices Edit does not look live', beforeLabel(treeFiles['prices.tree'], 'Edit').includes('data-held'));
ok('the mode choices do not look live', beforeLabel(treeFiles['node.tree'], 'Free for everyone').includes('data-held') && beforeLabel(treeFiles['node.tree'], 'Paid with HoloFuel').includes('data-held'));
const continueTails = treeFiles['node.tree'].split('TEXT "Continue"').slice(0, -1).map((chunk) => chunk.slice(-400));
ok('no Continue is left without a handler', continueTails.every((tail) => !tail.includes('data-held')), continueTails.map((tail) => tail.includes('data-held')));
ok('the trees name no hosting index', !/hosting.index|the index/i.test(treeText) && !treeText.includes('Account · edit') && !treeText.includes('Email · edit'));
ok('Join HoloFuel is not held', !beforeLabel(treeFiles['node.tree'], 'Join HoloFuel').includes('data-held') && /ARG "join", ARG \( OBJECT \( ENTRY \( NAME email, VALUE <local\/email> \) \) \)/.test(treeFiles['node.tree']));

// Join HoloFuel: only the email goes, and the executor's sentence is shown as it said it.
const joinRefusals = {
  noId: { code: 403, message: 'this executor must join a Coasys ID first (`ad4m-executor claim` or `ad4m-executor link-code`): its main agent has no identity whose membrane identity services accept' },
  notVouched: { code: 403, message: 'that email is not the one this Coasys ID was vouched with: join with the email address you vouched with', data: { code: 'email-not-vouched', correlationId: 'c-1' } },
};
async function joinPage(state, opts = {}) {
  closeHostingNow();
  fresh('join');
  const f = fake({ enabled: true, role: 'operator', free: false, status: { joined: false }, config: { values: {} }, ...state });
  const mount = await mountHosting(document.body, f.rpc, { ...mountOpts, ...opts });
  const el = document.body.querySelector('[data-host-layer]');
  el.querySelector('[data-go="node"]').click();
  return { f, mount, el };
}
const { closeHosting: closeHostingNow } = await import('../web/src/node/hostSurface.ts');
const typeEmail = (el, text) => el.querySelector('[data-host-join] [aria-label="Email"]').dispatchEvent({ type: 'input', detail: text });
const settleJoin = () => new Promise((done) => setTimeout(done, 60));

const j1 = await joinPage({});
ok('the Node page opens on Join HoloFuel with an email field', j1.el.querySelector('[data-host-join]') != null && j1.el.textContent.includes(COPY.joinBody) && j1.el.textContent.includes(COPY.step1), j1.el.textContent.slice(0, 600));
j1.el.querySelector('[data-join]').click();
await settleJoin();
ok('an empty email is not sent and says what to do', !j1.f.sent.includes('runtime.unytJoin') && j1.el.querySelector('[data-join-error]')?.textContent.includes(COPY.joinNoEmail), j1.el.querySelector('[data-host-join]')?.textContent);
typeEmail(j1.el, '  ada@example.com ');
j1.el.querySelector('[data-join]').click();
await settleJoin();
ok('join sends only the email', JSON.stringify(j1.f.state.joins) === JSON.stringify([{ email: 'ada@example.com' }]), j1.f.state.joins);
ok('a joined node leaves the join step', !j1.el.querySelector('[data-host-join]') && !j1.el.querySelector('[data-join-error]') && j1.el.textContent.includes(COPY.reach), j1.el.textContent.slice(0, 600));
j1.mount.close();

const j2 = await joinPage({ joinRefusal: joinRefusals.notVouched }, { url: 'http://127.0.0.1:12000', carried: true });
typeEmail(j2.el, 'bob@example.com');
j2.el.querySelector('[data-join]').click();
await settleJoin();
ok('a refused join shows what the refusal means', j2.el.querySelector('[data-join-error]')?.textContent.includes(COPY.joinRefused['email-not-vouched']) && j2.el.querySelector('[data-host-join]') != null, j2.el.querySelector('[data-host-join]')?.textContent);
ok('a refusal that is not about the ID gives no ID guidance', !j2.el.querySelector('[data-join-needs-id]') && !j2.el.textContent.includes(COPY.joinNoId));
ok('the join stays offered after a refusal', j2.el.querySelector('[data-join]')?.getAttribute('disabled') == null);
j2.mount.close();

const j3 = await joinPage({ joinRefusal: joinRefusals.noId }, { url: 'http://127.0.0.1:12000', carried: true });
typeEmail(j3.el, 'ada@example.com');
j3.el.querySelector('[data-join]').click();
await settleJoin();
ok('no Coasys ID, in the desktop program: the sentence and where to make the ID', j3.el.querySelector('[data-join-error]')?.textContent.includes(joinRefusals.noId.message) && j3.el.querySelector('[data-join-needs-id]')?.textContent.includes(COPY.joinNoId), j3.el.querySelector('[data-host-join]')?.textContent);
j3.mount.close();

const j4 = await joinPage({ joinRefusal: joinRefusals.noId });
typeEmail(j4.el, 'ada@example.com');
j4.el.querySelector('[data-join]').click();
await settleJoin();
ok('no Coasys ID, in a browser that does not carry the node: the sentence only', j4.el.querySelector('[data-join-error]')?.textContent.includes(joinRefusals.noId.message) && !j4.el.querySelector('[data-join-needs-id]'), j4.el.querySelector('[data-host-join]')?.textContent);
j4.mount.close();

let letGo;
const j5 = await joinPage({});
const slowCall = j5.f.rpc.call;
j5.f.rpc.call = (type, params) => (type === 'runtime.unytJoin' ? new Promise((done) => (letGo = () => done(slowCall(type, params)))) : slowCall(type, params));
typeEmail(j5.el, 'ada@example.com');
j5.el.querySelector('[data-join]').click();
await settleJoin();
ok('while it joins: the wait line, and the button is off', j5.el.textContent.includes(COPY.joinWait) && j5.el.querySelector('[data-join]')?.getAttribute('disabled') != null, j5.el.querySelector('[data-host-join]')?.textContent);
j5.el.querySelector('[data-join]').click();
await settleJoin();
letGo?.();
await settleJoin();
ok('a second press while it joins is not sent twice', (j5.f.state.joins ?? []).length === 1, j5.f.state.joins);
j5.mount.close();

// The wallet answers after the first picture: its late picture and the port's pictures wait on it.
let letGoLate;
const lateWallet = [];
const j6 = await joinPage({ walletHeld: lateWallet, joinRefusal: joinRefusals.notVouched });
const lateCall = j6.f.rpc.call;
j6.f.rpc.call = (type, params) => (type === 'runtime.unytJoin' ? new Promise((done, fail) => (letGoLate = () => lateCall(type, params).then(done, fail))) : lateCall(type, params));
typeEmail(j6.el, 'bob@example.com');
j6.el.querySelector('[data-join]').click();
await settleJoin();
ok('the wallet not read yet: the wait line and the button off, at once', j6.el.textContent.includes(COPY.joinWait) && j6.el.querySelector('[data-join]')?.getAttribute('disabled') != null, j6.el.querySelector('[data-host-join]')?.textContent);
letGoLate?.();
await settleJoin();
ok('the wallet not read yet: a refusal shows at once', j6.el.querySelector('[data-join-error]')?.textContent.includes(COPY.joinRefused['email-not-vouched']) && !j6.el.textContent.includes(COPY.joinWait), j6.el.querySelector('[data-host-join]')?.textContent);
// The port's pictures first, then the late wallet picture of the first one.
for (const go of lateWallet.splice(2)) go();
await settleJoin();
for (const go of lateWallet.splice(0)) go();
await settleJoin();
for (const go of lateWallet.splice(0)) go();
await settleJoin();
ok('a refusal stays after the late wallet picture', j6.el.querySelector('[data-join-error]')?.textContent.includes(COPY.joinRefused['email-not-vouched']) && j6.el.querySelector('[data-join]')?.getAttribute('disabled') == null, j6.el.querySelector('[data-host-join]')?.textContent);
j6.mount.close();

// A join that would remove the wallet of another network: the page asks, and Yes sends `replace: true`.
const replaceNeeded = { code: 409, message: 'an alliance cell for DNA uhC0k-old is installed and this provision is for uhC0k-new: joining removes it and its local source chain. Pass replace: true to do that', data: { code: 'replace-needed' } };
ok('the executor’s ReplaceNeeded asks for the replace', joinNeedsReplace?.(replaceNeeded) === true, typeof joinNeedsReplace);
ok('another 409 does not', joinNeedsReplace?.({ code: 409, message: 'Holochain is not running' }) === false && joinNeedsReplace?.({ code: 409, message: 'x replace: true', data: { code: 'agent-limit' } }) === false && joinNeedsReplace?.({ code: 409, message: 'Pass replace: true' }) === false && joinNeedsReplace?.(null) === false);
const j7 = await joinPage({ joinRefusal: (params) => (params.replace === true ? null : replaceNeeded) });
ok('no replace is offered before a join', !j7.el.querySelector('[data-join-replace]'));
typeEmail(j7.el, 'ada@example.com');
j7.el.querySelector('[data-join]').click();
await settleJoin();
ok('a join that would remove the old wallet says so and asks', j7.el.querySelector('[data-join-error]')?.textContent.includes(COPY.joinRefused['replace-needed']) && j7.el.querySelector('[data-join-replace]')?.textContent.includes(COPY.joinReplaceYes) && !j7.el.textContent.includes('uhC0k'), j7.el.querySelector('[data-host-join]')?.textContent);
j7.el.querySelector('[data-join-replace]')?.click();
await settleJoin();
ok('Yes sends the email with replace', JSON.stringify(j7.f.state.joins) === JSON.stringify([{ email: 'ada@example.com' }, { email: 'ada@example.com', replace: true }]), j7.f.state.joins);
ok('the replaced join leaves the join step', !j7.el.querySelector('[data-host-join]'), j7.el.textContent.slice(0, 400));
j7.mount.close();

const j8 = await joinPage({ joinRefusal: { code: 409, message: 'x', data: { code: 'agent-limit' } } });
typeEmail(j8.el, 'ada@example.com');
j8.el.querySelector('[data-join]').click();
await settleJoin();
ok('another refusal offers no replace', j8.el.querySelector('[data-join-error]') != null && !j8.el.querySelector('[data-join-replace]'), j8.el.querySelector('[data-host-join]')?.textContent);
j8.mount.close();

const told = fresh('policy');
const toldFake = fake({ ...paidState, enabled: true });
const toldMount = await mountHosting(document.body, toldFake.rpc, { ...mountOpts, url: 'http://127.0.0.1:12000', carried: true });
const toldLayer = document.body.querySelector('[data-host-layer]');
toldLayer.querySelector('[data-go="node"]').click();
ok('the node sentence follows the join policy', toldLayer.textContent.includes('Everybody who has the address may join') && !toldLayer.textContent.includes('Other people can create hosted accounts here'), toldLayer.textContent.slice(0, 900));
ok('the rail shows this node’s address and Disconnect', toldLayer.textContent.includes('http://127.0.0.1:12000') && toldLayer.querySelector('[data-go="leave"]') != null, toldLayer.textContent.slice(-400));
const said = [];
const settingsMount = await mountHosting(document.body, fake({ ...paidState, enabled: true }).rpc, { ...mountOpts, onSettings() { said.push('settings'); } });
document.body.querySelector('[data-host-layer] [data-go="settings"]').click();
ok('Settings closes the layer and opens Your host', said[0] === 'settings' && settingsMount.page() !== 'node' && document.body.querySelector('[data-host-layer]') == null, said);
toldMount.close();

const refused = fresh('refused');
const refusedState = { ...paidState, enabled: true, failStop: true };
const refusedFake = fake(refusedState);
await mountHosting(document.body, refusedFake.rpc, mountOpts);
const refusedLayer = document.body.querySelector('[data-host-layer]');
refusedLayer.querySelector('[data-go="stop"]').click();
refusedLayer.querySelector('[data-stop]').click();
await new Promise((done) => setTimeout(done, 40));
ok('a failed stop stays up and says why', document.body.querySelector('[data-host-layer]') != null && refusedLayer.textContent.includes('The node refused'), refusedLayer.textContent.slice(-300));

const remote = fresh('remote');
const remoteMount = await mountHosting(document.body, fake({ ...paidState, enabled: true }).rpc, { ...mountOpts, url: 'https://host.example:12001', carried: false });
ok('a remote host that only claims the operator does not cover the window', remoteMount.mounted === false && document.body.querySelector('[data-host-layer]') == null && remote.inert === false);

const sayings = document.createElement('div');
sayings.className = 'sayings';
sayings.textContent = 'Your node stopped';
const stopped = fresh('stopped');
document.body.append(sayings);
await mountHosting(document.body, fake({ ...paidState, enabled: true }).rpc, mountOpts);
const over = document.body.querySelector('[data-host-layer]');
ok('the layer leaves Your node stopped visible', sayings.inert !== true && sayings.getAttribute('aria-hidden') == null && over?.querySelector('style')?.textContent.includes('body>.sayings') && stopped.inert === true, { inert: sayings.inert, hidden: sayings.getAttribute('aria-hidden') });

const phoneApp = fresh('phone');
await mountHosting(document.body, fake({ ...paidState, enabled: true }).rpc, { ...mountOpts, narrow: true });
const phoneLayer = document.body.querySelector('[data-host-layer]');
const phoneCol = () => {
  const all = [];
  const walk = (el) => {
    for (const child of el?.children ?? []) {
      if (child.getAttribute?.('height')) all.push(child);
      walk(child);
    }
  };
  walk(phoneLayer.querySelector('[data-host-rail]'));
  return all[0];
};
phoneLayer.querySelector('[aria-label="Menu"]').click();
phoneLayer.querySelector('[data-go="users"]').click();
ok('a phone menu closes after a choice', phoneCol()?.getAttribute('height') === '56px', phoneCol()?.getAttribute('height'));

const accessApp = fresh('access');
const accessState = { ...paidState, enabled: true, users: paidState.users.map((u) => ({ ...u })) };
const accessFake = fake(accessState);
await mountHosting(document.body, accessFake.rpc, mountOpts);
const accessLayer = document.body.querySelector('[data-host-layer]');
accessLayer.querySelector('[data-go="users"]').click();
const findTag = (root, tag) => {
  const walk = (el) => {
    for (const child of el?.children ?? []) {
      if (child.tag === tag) return child;
      const hit = walk(child);
      if (hit) return hit;
    }
    return null;
  };
  return walk(root);
};
const sw = findTag(accessLayer, 'switch');
if (!sw) throw new Error('no switch');
sw.dispatchEvent({ type: 'change', detail: false });
await new Promise((done) => setTimeout(done, 40));
ok('free access sends the value the switch reports', accessState.freeCalls?.at(-1)?.enabled === false, accessState.freeCalls);
findTag(accessLayer, 'switch').dispatchEvent({ type: 'change', detail: true });
await new Promise((done) => setTimeout(done, 40));
ok('free access reads the node again', /ada@example\.com[\s\S]{0,80}Free access/.test(accessLayer.textContent) && !/ada@example\.com[\s\S]{0,40}Metered/.test(accessLayer.textContent), accessLayer.textContent.slice(accessLayer.textContent.indexOf('ada@'), accessLayer.textContent.indexOf('ada@') + 120));
accessApp.inert = false;

// Hosting is switched while the page is open: host mode follows, with no reload.
const { followHosting } = await import('../web/src/node/hostFollow.ts');
const { closeHosting } = await import('../web/src/node/hostSurface.ts');
const until = async (is, ms = 2000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((done) => setTimeout(done, 20))) if (is()) return true;
  return is();
};
const hostLayer = () => document.body.querySelector('[data-host-layer]');
async function live({ url = 'http://127.0.0.1:12000', role = 'operator' } = {}) {
  closeHosting();
  const app = fresh('home');
  const says = document.createElement('div');
  says.className = 'sayings';
  document.body.append(says);
  const node = fake({ enabled: false, role, free: null, status: { joined: false }, config: { values: {} } });
  let heard;
  let busy = false;
  let cleared = 0;
  node.rpc.on = (f) => (heard = f);
  const follow = followHosting(node.rpc, { url, carried: false, mount: () => mountHosting(document.body, node.rpc, { ...mountOpts, url, carried: false }), unmount: closeHosting, clear: () => (cleared += 1), inCall: () => busy, sayings: () => says, every: 50 });
  await new Promise((done) => setTimeout(done, 40));
  /** As the page does it: the follower sees the call go out. */
  const press = (on) => follow.asked('user.setMultiUserEnabled', { enabled: on }, node.rpc.call('user.setMultiUserEnabled', { enabled: on }));
  return { app, says, node, follow, press, busy: (is) => (busy = is), cleared: () => cleared, told: () => heard?.('config-changed') };
}

const a = await live();
a.press(true);
ok('turned on in this page: host mode is there within 2 s, without a reload', (await until(() => hostLayer())) && a.app.inert === true && a.cleared() === 1, a.cleared());
ok('turned on in this page: it opens on the Node page', await until(() => hostLayer()?.textContent.includes(COPY.how)), hostLayer()?.textContent.slice(0, 300));
a.press(false);
ok('turned off in this page: the home is back within 2 s', (await until(() => !hostLayer())) && a.app.inert === false && a.cleared() === 2);
a.follow.stop();

const b = await live();
b.node.state.enabled = true;
ok('turned on elsewhere: host mode comes up', await until(() => hostLayer()));
b.node.state.enabled = false;
ok('turned off elsewhere: the home is back', (await until(() => !hostLayer())) && b.app.inert === false);
b.busy(true);
b.node.state.enabled = true;
b.told();
ok('turned on elsewhere during a call: one line, and the screen stays', (await until(() => b.says.textContent.includes('Open the host pages'))) && !hostLayer() && b.cleared() === 1, b.says.textContent);
b.says.querySelector('button').click();
ok('the line opens the host pages', (await until(() => hostLayer())) && !b.says.textContent.includes('Open the host pages'));
b.follow.stop();

const c = await live();
const field = document.createElement('textarea');
document.body.append(field);
field.focus();
c.node.state.enabled = true;
ok('turned on elsewhere while somebody writes: the line, not the layer', (await until(() => c.says.textContent.includes('Open the host pages'))) && !hostLayer());
c.follow.stop();
document.activeElement = null;

for (const [who, facts] of [['a tenant', { role: 'tenant' }], ['a remote host', { url: 'https://host.example:12001' }]]) {
  const d = await live(facts);
  d.press(true);
  await new Promise((done) => setTimeout(done, 200));
  ok(`${who}: the switch brings no host mode`, !hostLayer() && d.cleared() === 0);
  d.follow.stop();
}

console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} passed`);
process.exit(bad ? 1 : 0);
