/**
 * Host mode is the whole page, or it is not on. Fails until `web/src/hostMode.ts` exports
 * `hostSurface` and `setHostingFromSettings`, and `plane.ts` or `main.tsx` consults `hostSurface`.
 *
 * There is no executor and no checks build in this step: the worktree has no `.we` and no
 * `web/node_modules`, so the gate is the function the page, the fake node and `?hosting=1` share.
 * Node 24 loads the module with type stripping once it exists.
 *
 *   PATH=/home/marvin/.nvm/versions/node/v24.24.0/bin:$PATH node scripts/check-hosting.mjs
 *
 * `hostSurface({ hosting, free, fromSettings, go })` answers:
 *   { mode: 'personal' | 'host', page: string, rail: string[], blocked: boolean }
 * Hosting off: mode `personal`, blocked false, rail [], page is `go` unchanged.
 * Hosting on: mode `host`. Personal targets (home, space, canvas, chat, agent, call, guide,
 * node-sheet) are blocked and land on `dashboard`. Rail, paid:
 *   Dashboard, Users, Prices, Wallet, Node, Settings, Stop hosting
 * Rail, free (`runtime.freeHostingEnabled`): Prices and Wallet are absent, and `prices` / `wallet`
 * are blocked back to `dashboard`. `users`, `node`, `settings`, `stop` open. `go: 'turn-on'`
 * with `fromSettings` opens `node`; without it, `dashboard`.
 * `setHostingFromSettings(on)` is the only function Settings may call.
 */
import { readFileSync } from 'node:fs';

const PERSONAL = ['home', 'space', 'canvas', 'chat', 'agent', 'call', 'guide', 'node-sheet'];
const RAIL_PAID = ['Dashboard', 'Users', 'Prices', 'Wallet', 'Node', 'Settings', 'Stop hosting'];
const RAIL_FREE = ['Dashboard', 'Users', 'Node', 'Settings', 'Stop hosting'];

/** What the page does today: the flag is ignored and every target stays personal. */
const today = (go) => ({ mode: 'personal', page: go, rail: [], blocked: false, missing: true });

let hostSurface = null;
let setHostingFromSettings = null;
try {
  ({ hostSurface, setHostingFromSettings } = await import('../web/src/hostMode.ts'));
} catch {
  /* the gate is not in the tree yet */
}

const ask = (input) => (typeof hostSurface === 'function' ? hostSurface(input) : today(input.go));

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
  ok(`hosting off: ${go} stays as it is`, s.missing !== true && s.mode === 'personal' && s.blocked === false && s.rail.length === 0 && s.page === go, s);
}

for (const go of PERSONAL) {
  const s = ask({ hosting: true, free: false, go });
  ok(`hosting on: ${go} is not reachable`, s.missing !== true && s.blocked === true && s.mode === 'host' && s.page === 'dashboard', s);
}

const paid = ask({ hosting: true, free: false, go: 'dashboard' });
ok('hosting on, paid: the rail names the WE pages', paid.missing !== true && JSON.stringify(paid.rail) === JSON.stringify(RAIL_PAID), paid.rail ?? paid);

const free = ask({ hosting: true, free: true, go: 'dashboard' });
ok('hosting on, free: Prices and Wallet are off the rail', free.missing !== true && JSON.stringify(free.rail) === JSON.stringify(RAIL_FREE), free.rail ?? free);

for (const go of ['users', 'node', 'settings', 'stop']) {
  const s = ask({ hosting: true, free: true, go });
  ok(`hosting on: ${go} opens`, s.missing !== true && s.blocked === false && s.mode === 'host' && s.page === go, s);
}

for (const go of ['prices', 'wallet']) {
  const s = ask({ hosting: true, free: true, go });
  ok(`hosting free: ${go} is not a page`, s.missing !== true && s.blocked === true && s.page === 'dashboard', s);
}

const fromSettings = ask({ hosting: true, free: false, fromSettings: true, go: 'turn-on' });
ok('turned on from Settings: the Node page', fromSettings.missing !== true && fromSettings.mode === 'host' && fromSettings.page === 'node' && fromSettings.blocked === false, fromSettings);

const fromStart = ask({ hosting: true, free: false, fromSettings: false, go: 'turn-on' });
ok('already on at start: the dashboard', fromStart.missing !== true && fromStart.mode === 'host' && fromStart.page === 'dashboard' && fromStart.blocked === false, fromStart);

ok('Settings plugs in at setHostingFromSettings', typeof setHostingFromSettings === 'function', setHostingFromSettings == null ? 'missing' : typeof setHostingFromSettings);

const page = `${readFileSync(new URL('../web/src/plane.ts', import.meta.url), 'utf8')}\n${readFileSync(new URL('../web/src/main.tsx', import.meta.url), 'utf8')}`;
ok('the page consults hostSurface', page.includes('hostSurface'), 'plane.ts and main.tsx do not name hostSurface');

console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} passed`);
process.exit(bad ? 1 : 0);
