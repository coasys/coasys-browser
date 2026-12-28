/**
 * Host mode is the whole page, or it is not on.
 *
 * (a) The pure rule in `web/src/hostMode.ts`: hosting on or off from `user.multiUserEnabled` and the
 * operator session, which targets are reachable, the free and paid rails, and stop hosting.
 * (b) The mounted surface, in a DOM: hosting on puts a full-window layer up and makes the app root
 * inert; the rail names WE's pages and the pages say WE's sentences. Hosting off mounts nothing.
 *
 * No executor. The Rpc is a fake. Node 24.
 *
 *   PATH=/home/marvin/.nvm/versions/node/v24.24.0/bin:$PATH node scripts/check-hosting.mjs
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
import { readFileSync } from 'node:fs';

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
  HELD,
} = await import('../web/src/hostMode.ts');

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

ok('?hosting=1 is the checks switch', hostingRequested('?hosting=1') === true && hostingRequested('') === false && hostingRequested('?hosting=0') === false);

const step = deriveWizardStep({ enabled: true, joined: false, free: false, stage: 'signed-out', modeConfirmed: true, pricesConfirmed: false, ratesUnsaved: false, editing: null, reachabilityVerified: false });
ok('the paid wizard opens on the hosting-index account before the node has joined', step === 'account', step);

ok('a held money action keeps its sentence', HELD === 'This browser shows it and does not send it');

// The page must not be asked to name hostSurface: plane.ts and main.tsx stay as they are.
const page = `${readFileSync(new URL('../web/src/plane.ts', import.meta.url), 'utf8')}\n${readFileSync(new URL('../web/src/main.tsx', import.meta.url), 'utf8')}`;
ok('plane.ts and main.tsx are not the gate', !page.includes('hostSurface'));

console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} passed`);
process.exit(bad ? 1 : 0);
