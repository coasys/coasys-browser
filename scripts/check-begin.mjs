/**
 * Signed out: one green way in, with the Coasys ID. The round on the line and the button below it are one thing, at home and in the
 * examples, on a computer and on a phone, and a press on either is the sign-in: nothing is asked before it. The page of coasys.id is
 * answered by this script, so what is asked of it is read here and nobody signs in (`check-door.mjs` does). The page has to be served.
 *
 *   PORT=… node scripts/check-begin.mjs [folder for pictures]
 */
import { base, counter, launch, person, poll, toApp } from './lib.mjs';
import { written } from './written.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const WORD = 'Continue with Coasys ID';
const SIZES = { d: { width: 1440, height: 900 }, m: { width: 390, height: 844 } };
const HOST = 'http://127.0.0.1:19999';

/** Somebody who was never here, or with `was` at that host. `asked`: what the sign-in page was asked. */
const open = async (size, scheme, name, { was, hash = '', blocked = false } = {}) => {
  const context = await browser.newContext({ viewport: SIZES[size], colorScheme: scheme, ...(size === 'm' ? { hasTouch: true, isMobile: true } : {}) });
  const asked = [];
  await context.exposeBinding('heard', (_, m) => void asked.push(m));
  await context.route('https://dev.coasys.id/**', (route) => route.fulfill({ contentType: 'text/html', body: `<title>ID</title><script>addEventListener('message', (e) => heard(e.data)); opener?.postMessage({ type: 'ready' }, '*')</script>` }));
  await context.addInitScript(([scheme, was, blocked]) => {
    if (!location.origin.startsWith('http://127')) return;
    localStorage.setItem('look', `glow-${scheme}`);
    if (was) localStorage.setItem('ad4m-host', JSON.stringify({ url: was, kind: 'write' }));
    if (blocked) window.open = () => null;
  }, [scheme, was, blocked]);
  const p = await person(context, { shots, name: `${name}-`, shut: true });
  if (hash) { await p.page.goto('about:blank'); await p.page.goto(`${base}/${hash}`); }
  await p.until(() => window.browser && !/One moment/.test(document.querySelector('.land-words')?.innerText ?? ''));
  await p.settle(700);
  return { ...p, asked, context };
};
const boxOf = (page, q) => page.evaluate((q) => { const e = document.querySelector(q); if (!e?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, mid: r.x + r.width / 2, low: r.bottom, right: r.right }; }, q);
/** What is green all over and can be pressed. */
const greens = (page) => page.evaluate(() => {
  const probe = document.body.appendChild(document.createElement('i'));
  probe.style.background = 'var(--we-role-accent)';
  const green = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return [...document.querySelectorAll('button, we-button')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && getComputedStyle(e).backgroundColor === green && e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim());
});
/** A press opens the page of the ID, and it is asked at once. Then its window is shut and the page is as before. */
const signsIn = async (p, press) => {
  const n = p.asked.length;
  const [popup] = await Promise.all([p.page.waitForEvent('popup', { timeout: 5000 }).catch(() => null), press().catch(() => {})]);
  const heard = popup && (await poll(async () => p.asked.length > n, 5000));
  const at = popup?.url() ?? '';
  await popup?.close();
  await p.until(() => !document.querySelector('.ad4m').hasAttribute('data-busy'));
  await p.page.evaluate(() => { document.querySelector('.ad4m dialog').close(); document.querySelector('.layer[open]')?.close(); });
  return heard && /^https:\/\/dev\.coasys\.id\/connect/.test(at) ? p.asked.at(-1) : undefined;
};

for (const size of ['d', 'm']) for (const scheme of ['dark', 'light']) {
  const of = `${size}-${scheme}`;
  const p = await open(size, scheme, of);
  const { page } = p;
  await p.shot('home');
  const [ring, begin] = [await boxOf(page, '[data-my=me]'), await boxOf(page, '.begin')];
  ok(`${of}: the round and the button are one: in one middle, and they touch`, ring && begin && Math.abs(ring.mid - begin.mid) < 1.5 && ring.low >= begin.y && ring.low < begin.y + begin.h / 2, { ring, begin });
  ok(`${of}: the button is large, and says how one comes in`, begin?.h >= 48 && (await page.locator('.begin').innerText()).trim() === WORD, begin);
  ok(`${of}: the round has the sign of the Coasys ID`, (await page.locator('[data-my=me] svg.id-sign').count()) === 1 && (await page.locator('[data-my=me] we-icon').count()) === 0);
  const words = await page.locator('body').innerText();
  ok(`${of}: under it is said why, and nothing of before is left`, /You need a Coasys ID to use this app\. Make one or sign in on the next page\./.test(words) && !/Connect AD4M|Connect your host|Begin here|Use a certain host/.test(words), words);
  ok(`${of}: no other green button is in sight`, (await greens(page)).join() === WORD, await greens(page));
  const w = await written(page);
  const bad = w.filter((t) => t.size < 10.9 || (!t.off && t.contrast < (t.size >= 24 ? 3 : 4.5)));
  ok(`${of}: all of it can be read`, !bad.length, bad.slice(0, 4));
  const wide = await page.evaluate(() => [...document.querySelectorAll('.land-words .none, .land-words button')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map((e) => e.textContent));
  ok(`${of}: and is in the window`, !wide.length, wide);
  const lies = await page.evaluate(() => { const all = [...document.querySelectorAll('.land-words :is(.side, button, p), .under-it, .hints')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => [e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.width); return all.flatMap(([a, x], i) => all.slice(i + 1).filter(([, y]) => Math.min(x.right - y.left, y.right - x.left, x.bottom - y.top, y.bottom - x.top) > 1).map(([b]) => `${a} / ${b}`)); });
  ok(`${of}: and nothing lies on another`, !lies.length, lies);

  for (const [what, q] of [['round', '[data-my=me]'], ['button', '.begin']]) {
    const m = await signsIn(p, () => page.locator(q).click({ timeout: 4000 }));
    ok(`${of}: a press on the ${what} is the sign-in, and names no host`, m?.type === 'connect' && !m.host && m.capabilities.some((c) => c.can.includes('CREATE')), m);
  }
  await toApp(page).catch(() => {});
  ok(`${of}: This app has a sign of its own`, (await page.locator('.layer[open] [data-look]').count()) === 3 && (await page.locator('.layer[open] we-button', { hasText: WORD }).count()) === 1);
  await p.shot('app');
  const m1 = await signsIn(p, () => page.locator('.layer[open] we-button', { hasText: WORD }).click({ timeout: 4000 }));
  ok(`${of}: and the way in there is the same`, m1?.type === 'connect', m1);

  await page.locator('.land-words').getByRole('button', { name: 'Look around first' }).click({ timeout: 4000 }).catch(() => {});
  await p.settle(700);
  ok(`${of}: “Look around first” leads to the examples`, (await p.at()) === 'examples|', await p.at());
  await p.go('examples|', 'coasys|');
  await p.shot('place');
  ok(`${of}: in an example the corner says the same`, (await page.locator('.my-corner').getAttribute('aria-label')) === WORD && (await page.locator('[data-my=me] svg.id-sign').count()) === 1, await page.locator('.my-corner').getAttribute('aria-label'));
  const m2 = await signsIn(p, () => page.locator('.my-corner').click({ timeout: 4000 }));
  ok(`${of}: and is the same`, m2?.type === 'connect', m2);
  await p.page.evaluate(() => window.browser.ask.choose('agent'));
  await page.waitForTimeout(200);
  const line = page.locator('.ask-why button');
  ok(`${of}: the line of the agent has the same words, and no other green button is there`, (await line.innerText().catch(() => '')) === WORD && (await greens(page)).join() === WORD, await greens(page));
  await p.shot('agent');
  const m3 = await signsIn(p, () => line.click({ timeout: 4000 }));
  ok(`${of}: and leads to the same`, m3?.type === 'connect', m3);
  const [gear, corner] = [await boxOf(page, '.my-app-sign'), await boxOf(page, '.my-corner')];
  ok(`${of}: This app is there too, large enough for a finger`, gear && gear.w >= (size === 'm' ? 40 : 28) && gear.right <= SIZES[size].width && corner, gear);
  await toApp(page).catch(() => {});
  ok(`${of}: and opens there`, (await page.locator('.layer[open] [data-look]').count()) === 3);
  await page.evaluate(() => document.querySelector('.layer[open]')?.close());
  if (size === 'd') {
    await p.go();
    await page.evaluate(() => window.browser.mode('list'));
    await p.settle();
    await p.shot('list');
    const m4 = await signsIn(p, () => page.locator('.my-corner').click({ timeout: 4000 }));
    ok(`${of}: also where the home is a list`, m4?.type === 'connect', m4);
  }
  ok(`${of}: no errors`, !p.errors.length, p.errors);
  await p.context.close();
}

// ---- who was here before ----
{
  const p = await open('d', 'dark', 'back', { was: HOST });
  await p.shot('home');
  const words = await p.page.locator('.land-words').innerText();
  ok('who was here before reads the same button, and at which host', words.includes(WORD) && words.includes('127.0.0.1:19999'), words);
  const m = await signsIn(p, () => p.page.locator('.begin').click({ timeout: 4000 }));
  ok('and is not asked for it again', m?.host === HOST, m);
  await p.page.locator('.land-words').getByRole('button', { name: 'Use a certain host' }).click({ timeout: 4000 }).catch(() => {});
  await p.shot('host');
  const m2 = await signsIn(p, () => p.page.locator('.ad4m button[name=write]').click({ timeout: 4000 }));
  ok('“Use a certain host” lets one choose on the page of the ID', m2?.type === 'connect' && !m2.host, m2);
  await p.context.close();
}
// ---- while the other window is open, and when none may open ----
for (const size of ['d', 'm']) {
  const p = await open(size, 'dark', `wait-${size}`);
  const [popup] = await Promise.all([p.page.waitForEvent('popup', { timeout: 5000 }).catch(() => null), p.page.locator('.begin').click({ timeout: 4000 }).catch(() => {})]);
  await p.shot('open');
  const says = await p.page.locator('.ad4m dialog').innerText().catch(() => '');
  ok(`${size}: meanwhile this page says where to go on, and can stop`, /window/.test(says) && /dev\.coasys\.id/.test(says) && (await p.page.locator('.ad4m button[name=stop]').isVisible()), says);
  await popup?.close();
  ok(`${size}: a window that was shut is said, with the same button`, (await p.until(() => /was closed/.test(document.querySelector('.ad4m output').textContent))) && (await p.page.locator('.ad4m button[name=write]').innerText()).startsWith(WORD), await p.page.locator('.ad4m dialog').innerText());
  await p.shot('shut');
  await p.context.close();
  const q = await open(size, 'dark', `blocked-${size}`, { blocked: true });
  await q.page.locator('.begin').click({ timeout: 4000 }).catch(() => {});
  const gone = await q.page.waitForURL(/^https:\/\/dev\.coasys\.id\/connect\?/, { timeout: 5000 }).then(() => true, () => false);
  ok(`${size}: where no window may open this page itself goes there, and is told the way back`, gone && new URL(q.page.url()).searchParams.get('return')?.startsWith(base), q.page.url());
  await q.context.close();
}
// ---- a host on this computer, named by the program that runs it: as before ----
{
  const p = await open('d', 'dark', 'near', { hash: `#node=${HOST}` });
  ok('a host on this computer: its own words, and it is named to the sign-in page', /the node on this computer/.test(await p.page.locator('.ad4m dialog').innerText()) && (await p.page.locator('.ad4m button[name=write] b').innerText()) === 'Connect', await p.page.locator('.ad4m dialog').innerText().catch(() => ''));
  await p.shot('door');
  const m = await signsIn(p, () => p.page.locator('.ad4m button[name=write]').click({ timeout: 4000 }));
  ok('and that host is meant', m?.host === HOST, m);
  await p.context.close();
}
await browser.close();
end();
