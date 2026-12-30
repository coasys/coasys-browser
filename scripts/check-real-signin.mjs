/**
 * Signed in as people are: the real page of coasys.id, AD4M's identity store and a node that takes guests, all on this machine
 * (`signin-world.mjs`), a phone that holds the key and a computer that was linked. The other checks of the door play that page themselves.
 * What somebody sees when they load the page again: with a node that is quick, slow, away or new, and when the session is over.
 *
 *   IDENTITY_SERVICES=/path/to/identity-services AD4M_TOOLS=… AD4M_WORLD=/empty/folder PORT=4395 AD4M_PORT=14395 AD4M_STORE_PORT=14399 \
 *     node scripts/check-real-signin.mjs [folder for pictures]
 *
 * IDENTITY_SERVICES is a checkout with its packages installed. The page for this is built here, with that sign-in page in it, and served on
 * PORT + 1. PART=1 (the sign-in, and one press after a session), PART=2 (a node that starts again or is away) or PART=3 (one that needs 15 s
 * for each answer: some two minutes) runs a part of it: with folders and ports of their own they can run at the same time.
 */
import { execFileSync, spawn } from 'node:child_process';
if (!Number(process.env.PORT)) throw new Error('PORT is not set');
process.env.PORT = String(Number(process.env.PORT) + 1);
const { base, counter, launch, person, poll } = await import('./lib.mjs');
const { signInWorld } = await import('./signin-world.mjs');
const part = process.env.PART;
if (await fetch(base).then(() => true, () => false)) throw new Error(`${base} is taken by another server: this check serves its own build on PORT + 1`);
const { ok, end } = counter();
const w = await signInWorld({ [base]: 'Coasys Browser' });
const web = new URL('../web/', import.meta.url).pathname;
const dist = `${process.env.AD4M_WORLD}/dist`;
const env = { ...process.env, VITE_CHECKS: '1', VITE_CONNECT: w.site };
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--bypass-lock', '--outDir', dist, '--logLevel', 'error'], { cwd: web, env, stdio: 'inherit' });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--bypass-lock', '--outDir', dist], { cwd: web, env, stdio: 'ignore' });
process.on('exit', () => server.kill());
await poll(() => fetch(base).then(() => true, () => false), 20_000);
const browser = await launch();
const at = new URL(w.url).host;
const shots = process.argv[2];

// ---- what is on the page ----
const isIn = (p, ms = 15_000) => p.until(() => window.node?.caller && window.browser.world.node.endsWith('/node|'), null, ms);
const words = (p) => p.page.locator('.land-words').innerText().then((t) => t.replace(/\s+/g, ' '), () => '');
const box = (p) => p.page.locator('.ad4m output').textContent();
const token = (p) => p.page.evaluate(() => window.node?.rpc.token);
const home = (p, text) => p.page.locator('.land-words button', { hasText: text });
/** All that the home said since the page was loaded. */
const listen = (context) => context.addInitScript(() => {
  window.told = [];
  const look = () => { const t = document.querySelector('.land-words')?.innerText.replace(/\s+/g, ' '); if (t && window.told.at(-1) !== t) window.told.push(t); requestAnimationFrame(look); };
  look();
});
const told = (p) => p.page.evaluate(() => window.told);
const never = async (p) => !(await told(p)).some((t) => /Continue with Coasys ID/.test(t));
const windows = (p) => { const all = []; p.page.on('popup', (x) => all.push(x)); return all; };
const reload = async (p) => { await p.page.reload(); await p.page.waitForFunction(() => window.browser, null, { timeout: 30_000 }); };
const leave = (p) => p.page.evaluate(() => { document.querySelector('.ad4m button[name=leave]').click(); document.querySelector('dialog.logout button[name=go]').click(); });
const errors = [];
const visit = async (context, name) => { const p = await person(context, { url: w.url, shots, name }); errors.push(p.errors); return p; };
/** Signs in where nothing is known yet: in the window the host is named, or picked. */
const first = async (p, named) => {
  const [popup] = await Promise.all([p.page.waitForEvent('popup'), home(p, 'Continue with Coasys ID').click()]);
  if (named) {
    const [field, other] = [popup.getByLabel('Host address'), popup.getByRole('button', { name: 'Use another address' })];
    await field.or(other).first().waitFor();
    if (await other.isVisible()) await other.click();
    await field.fill(w.url);
    await popup.getByRole('button', { name: 'Sign in', exact: true }).click();
    await popup.getByRole('checkbox', { name: 'I know this address' }).check();
    await popup.getByRole('button', { name: 'Add this host' }).click();
  } else {
    await popup.getByRole('radio', { name: 'Test Host' }).waitFor();
    await popup.getByRole('button', { name: 'Sign in', exact: true }).click();
  }
  return popup;
};

try {
  const phone = await w.phone(browser);
  const m = await visit(phone, 'phone-');
  await first(m, true);
  ok('on the phone that holds the key: signed in at a new host', await isIn(m, 30_000), await box(m));
  const holds = await m.page.evaluate(() => window.node.caller.holds?.filter((h) => h.domain === 'artificial intelligence').flatMap((h) => h.can));
  ok('the sign-in page lets the AI of the node through: the agent and the transcript may be used from the web', ['READ', 'CREATE', 'PROMPT', 'TRANSCRIBE'].every((c) => holds?.includes(c)), holds);
  await m.page.close();
  const computer = await w.computer(browser, phone);
  await listen(computer);
  let p = await visit(computer, 'signin-');
  let opened = windows(p);
  ok('on a computer that was linked: nothing is known of a node, so it says that a Coasys ID is needed', /You need a Coasys ID/.test(await words(p)), await words(p));

  if (!part || part === '1') {
    await first(p);
    ok('signed in there, at the host of the list', await isIn(p), await box(p));
    const kept = await p.page.evaluate(() => [JSON.parse(sessionStorage.getItem('ad4m-session')), localStorage.getItem('ad4m-host')]);
    ok('a session ends an hour from now, in seconds', Math.abs(kept[0].expiresAt - Date.now() / 1000 - 3600) < 120, kept[0].expiresAt);
    ok('on the device stay the address of the host and the kind of access, and nothing else', kept[1] === JSON.stringify({ url: w.url, kind: 'write' }), Object.keys(JSON.parse(kept[1] ?? '{}')));
    const holds = async (t) => (await p.page.evaluate(() => JSON.stringify({ ...localStorage }) + document.cookie)).includes(t);
    ok('no token in what all tabs share', !(await holds(await token(p))));
    const was = await token(p);
    await reload(p);
    ok('loaded again it is signed in, and nobody was asked', (await isIn(p)) && opened.length === 1 && (await token(p)) === was, await words(p));
    ok('and the home never said to connect a node', await never(p), await told(p));

    // ---- the tab is closed: one press ----
    await p.page.close();
    p = await visit(computer, 'again-');
    opened = windows(p);
    ok('a tab of another day: it names the host one was at', (await words(p)).includes(`You were at ${at} the last time`) && (await home(p, 'Use a certain host').count()) === 1, await words(p));
    await p.shot('1');
    await home(p, 'Continue with Coasys ID').click();
    ok('one press and one is in: the window asks nothing', (await isIn(p)) && opened.length === 1 && opened[0].isClosed(), [await box(p), await opened[0]?.locator('main').innerText().catch(() => 'closed')]);

    // ---- the session ended at the node ----
    await p.page.evaluate(() => void window.node.rpc.call('user.logout', {}).catch(() => {}));
    ok('a session that ended: it is said, with one button for the same host', (await p.until((h) => /Your session ended/.test(document.querySelector('.ad4m output').textContent) && document.querySelector('.ad4m > .quiet:not([hidden]) button[name=continue]') && document.querySelector('.ad4m button[name=again]').textContent.includes(h), at, 15_000)), await box(p));
    await p.shot('2-ended');
    await p.page.locator('.ad4m button[name=again]').click();
    ok('one press and one is in again', (await isIn(p)) && opened.length === 2, await box(p));

    // ---- its hour is over: the tab slept, or was left alone ----
    await p.page.evaluate(() => sessionStorage.setItem('ad4m-session', JSON.stringify({ ...JSON.parse(sessionStorage.getItem('ad4m-session')), expiresAt: Date.now() / 1000 - 1 })));
    await reload(p);
    ok('an hour later: the same one button', await p.until((h) => document.querySelector('.land-words')?.innerText.includes(`You were at ${h} the last time`), at), await words(p));
    await home(p, 'Continue with Coasys ID').click();
    ok('and one press', (await isIn(p)) && opened.length === 3, await box(p));

    // ---- log out, and another host ----
    await leave(p);
    ok('who logs out is out, and the host stays as a suggestion', await p.until((h) => document.querySelector('.land-words').innerText.includes(`You were at ${h} the last time`) && !window.node, at), await words(p));
    await home(p, 'Use a certain host').click();
    const [popup] = await Promise.all([p.page.waitForEvent('popup'), p.page.locator('.ad4m button[name=write]').click()]);
    ok('“Use a certain host” lets one choose in the window', await popup.getByRole('button', { name: 'Use another address' }).waitFor({ timeout: 10_000 }).then(() => true, () => false));
    await popup.close();
    ok('and a window that was shut changes nothing', await p.until(() => /closed before/.test(document.querySelector('.ad4m output').textContent)), await box(p));
    await p.page.locator('.ad4m button[name=shut]').click();

    // ---- no window may open ----
    await p.page.evaluate(() => { window.open = () => null; });
    await home(p, 'Continue with Coasys ID').click();
    ok('without a window it goes there and comes back signed in, and is asked nothing', (await isIn(p, 20_000)) && !p.page.url().includes('coasys-connect'), [p.page.url().split('#')[0], await box(p).catch(() => '')]);
  }

  if (part === '3') await first(p), await isIn(p);
  if (!part || part === '2') {
    if (part) {
      // ---- a sign-in while the node is slow ----
      const popup = await first(p);
      w.line.slow = 3000;
      await popup.waitForEvent('close', { timeout: 60_000 }).catch(() => {});
      await p.until(() => sessionStorage.getItem('ad4m-session'), null, 60_000);
      w.line.slow = 5000;
      await reload(p);
      ok('a page that is loaded again before a slow node said more is signed in all the same', (await isIn(p, 60_000)) && (await never(p)), await told(p));
      w.line.slow = 0;
    }
    opened = windows(p);

    // ---- the node starts again ----
    await w.restart();
    await reload(p);
    ok('a node that was started again takes the session', (await isIn(p)) && !opened.length, await words(p));

    // ---- it is away ----
    w.line.away = true;
    w.cut();
    await reload(p);
    ok('away: it says at once which node it goes to', await p.until((h) => document.querySelector('.land-words')?.innerText.includes(`Connecting to ${h}`), at, 3000), await words(p));
    ok('after a while that the node is slow, with a quiet button to sign in anew', (await p.until(() => /slow to answer/.test(document.querySelector('.land-words').innerText), null, 8000)) && (await home(p, 'Sign in anew').getAttribute('class')).includes('quiet') && (await p.page.locator('.land-words .fill').count()) === 0, await words(p));
    await p.shot('3-slow');
    const [anew] = await Promise.all([p.page.waitForEvent('popup'), home(p, 'Sign in anew').click()]);
    await anew.close();
    ok('a new sign-in that is broken off leaves the old session as it was', (await p.until(() => /closed before/.test(document.querySelector('.ad4m output').textContent))) && (await p.page.evaluate(() => Boolean(sessionStorage.getItem('ad4m-session')))), await box(p));
    await p.page.locator('.ad4m button[name=shut]').click();
    w.line.away = false;
    ok('when it is back one is in, without a sign-in', (await isIn(p, 40_000)) && opened.length === 1 && (await never(p)), await told(p));

  }

  if (!part || part === '3') {
    opened = windows(p);
    // ---- each answer takes 15 s ----
    w.line.slow = 15_000;
    const t0 = Date.now();
    await reload(p);
    ok('each answer takes 15 s: one is in after some of them', await isIn(p, 150_000), await words(p));
    console.log(`     in after ${Math.round((Date.now() - t0) / 1000)} s`);
    ok('nobody was told to connect a node, or asked to sign in', (await never(p)) && !opened.length, await told(p));
    w.line.slow = 0;
  }
  ok('no errors in the page', !errors.flat().length, errors.flat());
} catch (e) {
  ok('it ran to its end', false, String(e?.stack ?? e).replace(/token=[^\s'"&]+/g, 'token=…').slice(0, 500));
} finally {
  await browser.close();
  server.kill();
  await w.stop();
}
end();
