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
      if (/ad4m-executor|ad4m-custody|electron|coasys-browser/i.test(cmd) && !/^\/bin\/bash/.test(cmd) && (cmd.includes(HOME) || readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').some((v) => v.startsWith(`HOME=${HOME}`)))) out.push(`${pid} ${cmd.slice(0, 140)}`);
    } catch { /* gone, or somebody else's */ }
  }
  return out;
}
/** Where programs of this user listen that do not let others see who they are: the node is one of these. */
export const listens = () => spawnSync('ss', ['-lntpeH'], { encoding: 'utf8' }).stdout.split('\n').filter((l) => l.includes(`uid:${process.getuid()} `) && !l.includes('users:')).map((l) => l.split(/\s+/)[3]);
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
/** The window of the identity, walked through as a person does. `words` are given for bringing one back; answers the words and how it ended. */
export async function ceremony(app, page, act, { words, phrase = 'a long passphrase of mine', shot = async () => {} } = {}) {
  const [box] = await Promise.all([app.waitForEvent('window', { timeout: 15_000 }), page.locator(`[data-act="${act}"]`).first().click()]);
  const seen = [];
  let last = '';
  for (const end = Date.now() + 90_000; Date.now() < end && !box.isClosed(); await new Promise((r) => setTimeout(r, 150))) {
    try {
      const busy = await box.locator('button:disabled').count() && !(await box.locator('input[type=checkbox]:not(:checked)').count());
      const text = await box.locator('body').innerText();
      if (busy || !text.trim() || text === last) continue;
      last = text;
      seen.push(text.split('\n').filter((l) => l.trim() && l !== 'Coasys Browser')[0]);
      await shot(box, seen.length);
      const [plain, secret] = [box.locator('input[type=text]'), box.locator('input[type=password]')];
      const go = (name) => box.locator('button', { hasText: name }).first().click();
      const shown = await box.locator('div.word').allInnerTexts();
      if (shown.length === 12) { words = shown.map((w) => w.replace(/^\s*\d+\s*/, '').trim()); await box.locator('input[type=checkbox]').check(); await go('Continue'); }
      else if ((await plain.count()) === 12) { for (let i = 0; i < 12; i++) await plain.nth(i).fill(words[i]); await box.locator('button.primary').first().click(); }
      else if ((await plain.count()) === 2 && /Word \d+/.test(text)) { const l = (await box.locator('label').allInnerTexts()).map((t) => Number(/\d+/.exec(t)[0])); for (const i of [0, 1]) await plain.nth(i).fill(words[l[i] - 1]); await go('Confirm'); }
      else if (await secret.count()) { for (let i = 0; i < (await secret.count()); i++) await secret.nth(i).fill(phrase); await box.locator('button.primary').first().click(); }
      else await box.locator('button.primary').first().click({ timeout: 2000 });
    } catch (e) {
      if (box.isClosed()) break;
      if (!/Timeout|closed|detached/.test(e.message)) throw e;
    }
  }
  return { words, seen };
}
/** What the window of the system would answer, when a file is chosen or a question is asked. */
export const answers = (app, given) => app.evaluate(({ dialog }, given) => {
  globalThis.asked = [];
  dialog.showSaveDialog = async () => ({ filePath: given.save });
  dialog.showOpenDialog = async () => ({ filePaths: given.open ? [given.open] : [] });
  dialog.showMessageBox = async (...a) => (globalThis.asked.push(a.at(-1).detail ?? ''), { response: given.button ?? 0 });
}, given);
