/** The program, driven by Playwright in a home of its own: another HOME, universe local, so nothing leaves the machine. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const here = path.resolve(import.meta.dirname, '..');
const { _electron } = createRequire(path.join(here, '../web/package.json'))('playwright');
export const HOME = process.env.TEST_HOME;
if (!HOME || !/^\/(var\/)?tmp\/./.test(HOME)) throw new Error('TEST_HOME names a throwaway folder below /tmp or /var/tmp');
mkdirSync(HOME, { recursive: true });
export const FOLDER = path.join(HOME, '.coasys-browser-dev');

export async function launch(more = {}, args = []) {
  const env = { ...process.env, HOME, COASYS_BROWSER_UNIVERSE: 'local', XDG_CONFIG_HOME: '', XDG_DATA_HOME: '', XDG_CACHE_HOME: '', ...more };
  const packed = process.env.APP;
  const at = Date.now();
  // Playwright turns the sandbox off unless it is told otherwise, and nobody starts it like that.
  const app = await _electron.launch({ chromiumSandbox: true, executablePath: packed ?? path.join(here, 'node_modules/electron/dist/electron'), args: [...(packed ? [] : [here]), ...args], env, timeout: 90_000 });
  const page = await app.firstWindow({ timeout: 60_000 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { app, page, errors, at };
}
/** Every process that has the throwaway home in its environment or its command line, but for this one. */
export function left() {
  const out = [];
  for (const pid of readdirSync('/proc').filter((p) => /^\d+$/.test(p) && Number(p) !== process.pid)) {
    try {
      const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ');
      if (/ad4m-executor|electron|coasys-browser/i.test(cmd) && (cmd.includes(HOME) || readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').includes(`HOME=${HOME}`))) out.push(`${pid} ${cmd.slice(0, 140)}`);
    } catch { /* gone, or somebody else's */ }
  }
  return out;
}
/** Where programs on this machine listen now. The node does not let others see which are its. */
export const listens = () => spawnSync('ss', ['-lntH'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean).map((l) => l.split(/\s+/)[3]);
/** Go into the place with this name, as a person does. */
export async function into(page, name) {
  const box = await page.evaluate((n) => { const f = [...document.querySelectorAll('.frame')].filter((x) => x.querySelector(':scope > .cap, :scope > .face')?.textContent.includes(n)).at(-1); const r = (f?.querySelector('.disc') ?? f?.querySelector('.face'))?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height * 0.2]; }, name);
  if (!box) throw new Error(`no place ${name}`);
  await page.mouse.dblclick(...box);
  await page.waitForTimeout(1500);
}
export async function make(page, kind, name) {
  await page.click(`.tray [data-kind="${kind}"]`);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
}
/** Ask the node itself, past the page. */
export const rpc = (page, type, params = {}) => page.evaluate(async ([type, params]) => {
  const { access } = await window.coasysHost.state();
  return new Promise((ok, no) => {
    const ws = new WebSocket(`${access.url.replace(/^http/, 'ws')}/api/v1/ws?token=${access.token}`);
    ws.onopen = () => ws.send(JSON.stringify({ id: 'check', type, params }));
    ws.onerror = () => no(new Error('no line'));
    ws.onmessage = (m) => { const f = JSON.parse(m.data); if (f.id === 'check') ws.close(), f.error ? no(new Error(f.error.message)) : ok(f.result); };
  });
}, [type, params]);
