/**
 * "Link this computer" end to end, with the phone's flow, on this machine and local services only: a fresh ID is
 * made on the local Coasys ID site (a phone-sized headless browser, the master key stays in that browser), a fresh
 * desktop executor with its custody sidecar shows the code of `show-code` (`identity.prepareDevice`), the site's `/d`
 * scans it (the phone's camera is a video of the QR code), asks "Do everything in your name?", the person types the
 * match code the computer shows, and the computer ends as a device of the ID. The same screens, calls and steps the
 * desktop window uses; no Electron window.
 *
 *   AD4M_REPO=/path/to/ad4m SITE_REPO=/path/to/identity-services node desktop/scripts/check-phone-link.mjs
 *
 * Needs:
 *  - an ad4m checkout with `scripts/local-universe/` and built `ad4m-executor`, `ad4m-custody` and `identity-store`
 *    (`target/release`, or AD4M_EXECUTOR / AD4M_CUSTODY / AD4M_IDENTITY_STORE) and `pnpm install` in `bootstrap-store-gateway`;
 *  - an identity-services checkout of dev with `pnpm install` done (Worker, site; the launcher builds the site);
 *  - Playwright with its Chromium (web/node_modules);
 *  - free ports 8080, 8082, 8083, 8025, 8787 (the `local` universe) and nothing else from Coasys running.
 * What it does not prove: `--universe local` runs ad4m's local agent language, not the published one that carries the
 * claim to the store in a real universe. A published one older than the executor passes here and fails for a person
 * (30 Dec: it dropped the claim's `reveal`, and the phone said "Not linked").
 *
 * Nothing leaves 127.0.0.1. State goes to a folder below the system temp folder, which is kept for the logs.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const { AD4M_REPO: ad4m, SITE_REPO: repo } = process.env;
if (!ad4m || !repo) throw new Error('AD4M_REPO and SITE_REPO are needed, see the head of this file');
const root = path.resolve(import.meta.dirname, '../..');
const { chromium } = createRequire(path.join(root, 'web/package.json'))('playwright');
const { Custody, codeFor, findProgram, startExecutor, startUniverse } = await import(path.join(ad4m, 'scripts/local-universe/stack.mjs'));
const { rpcCall } = await import(path.join(ad4m, 'scripts/local-universe/rpc.mjs'));

let [good, bad] = [0, 0];
const ok = (what, is, more) => {
  is ? good++ : bad++;
  console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more).slice(0, 900)}`}`);
};
const until = async (f, ms = 30_000) => {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 200))) {
    const v = await Promise.resolve().then(f).catch(() => undefined);
    if (v || Date.now() > end) return v;
  }
};

const work = mkdtempSync(path.join(os.tmpdir(), 'phone-link-'));
console.log(`state: ${work}`);
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const ends = [];
let universe;
let browser;
let failure;
const pages = [];
const problems = [];
try {
  universe = await startUniverse({ stateDir: path.join(work, 'universe'), captcha: 'local', identityServices: repo, skip: ['hosting-index', 'link-server'], ports: { store: Number(process.env.STORE_PORT ?? 8080) } });
  ends.push(() => universe.stop());
  const { services } = universe;
  const site = services['identity-site'].url;
  console.log(`site ${site}, store ${services.store.url}`);

  // ── The phone: a browser whose camera is a file we write.
  const camera = path.join(work, 'camera.y4m');
  const showCamera = (size, rgba) => {
    const luma = Buffer.alloc(size * size);
    for (let i = 0; i < luma.length; i++) luma[i] = 16 + ((rgba[i * 4] * 66 + rgba[i * 4 + 1] * 129 + rgba[i * 4 + 2] * 25) >> 8);
    writeFileSync(camera, Buffer.concat([Buffer.from(`YUV4MPEG2 W${size} H${size} F10:1 Ip A1:1 C420jpeg\nFRAME\n`), luma, Buffer.alloc((size * size) / 2, 128)]));
  };
  showCamera(720, new Uint8ClampedArray(720 * 720 * 4).fill(200));
  browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chromium' }), args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${camera}`] });
  ends.push(() => browser.close());
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: IPHONE, isMobile: true, hasTouch: true, permissions: ['camera'] });

  // ── 1. A fresh ID on the site, as a person: email, the captcha, the mailed code, the 12 words.
  const page = await phone.newPage();
  pages.push(page);
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`${site}/create`);
  const email = `phone-${Date.now()}@example.test`;
  await page.getByLabel('Email address').fill(email);
  const solved = await until(async () => {
    for (const frame of page.frames()) {
      const button = frame.locator('button:visible').first();
      if (frame !== page.mainFrame() && (await button.count())) await button.click().catch(() => {});
    }
    return page.getByText('Check complete.').isVisible();
  }, 30_000);
  ok('the captcha of the local universe is answered', solved === true);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page.getByRole('heading', { name: 'Enter the code' }).waitFor({ timeout: 20_000 });
  await page.getByLabel('Code').fill(await codeFor(services.mail.url, email));
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('ol.words li').first().waitFor({ timeout: 20_000 });
  const words = await page.locator('ol.words li').allTextContents();
  ok('the site made 12 words', words.length === 12);
  await page.getByRole('button', { name: 'I wrote them down' }).click();
  for (const group of await page.locator('.pick').all()) {
    const position = Number(/\d+/.exec(await group.getAttribute('aria-label'))[0]);
    await group.getByRole('button', { name: words[position - 1], exact: true }).click();
  }
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('heading', { name: 'Your ID is ready' }).waitFor({ timeout: 30_000 });
  ok('a fresh ID is ready on the site', true);
  await page.goto(`${site}/me`);
  await page.getByRole('heading', { name: 'Your devices' }).waitFor({ timeout: 30_000 });
  const scid = (await page.evaluate(() => document.body.innerText)).match(/did:scid:\S+|Qm[1-9A-HJ-NP-Za-km-z]{40,}/)?.[0];
  console.log(`devices before: ${(await page.locator('.strand li').allTextContents()).join(' | ')}`);

  // ── 2. The desktop: a fresh executor and custody, no identity, and the code `Link this computer` shows.
  const credential = randomUUID();
  const executor = await startExecutor(universe.ctx, { name: 'desktop', custodyCredential: credential, multiUser: false, holochain: false });
  const custody = new Custody({ binary: findProgram('ad4m-custody'), executorPort: executor.port, credential });
  ends.push(() => custody.stop());
  const status = () => rpcCall(executor.url, executor.adminCredential, 'identity.status');
  const before = await status();
  ok('the desktop has no ID before', !before.did, before);
  const shown = await until(async () => {
    const answer = await custody.call('start', { step: { kind: 'show-code' } });
    return answer.screen.screen === 'device-code' ? answer : answer.screen.screen === 'failed' && /still starting/.test(answer.screen.message) ? undefined : (() => { throw new Error(JSON.stringify(answer)); })();
  }, 120_000);
  const code = shown?.screen.code;
  ok('the desktop shows a bare coasys:device:1: string', /^coasys:device:1:\S+$/.test(code ?? ''), shown);
  console.log(`code: ${code?.slice(0, 40)}… (${code?.length} chars)`);
  const number = [...code.slice('coasys:device:1:'.length)].reduce((n, c) => n * 58n + BigInt('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.indexOf(c)), 0n);
  const hex = number.toString(16);
  const body = JSON.parse(Buffer.from(hex.length % 2 ? `0${hex}` : hex, 'hex').toString());
  console.log(`code says kind=${body.kind} store=${body.store} hint=${body.hint}`);
  ok('the code names kind device and the local store', body.kind === 'device' && body.store.replace(/\/$/, '') === services.store.url.replace(/\/$/, ''), body);

  // The desktop waits for the claim, as its window does.
  const waited = custody.call('step', { input: { kind: 'wait-link' } }, 240_000);
  waited.catch(() => {});

  // ── 3. The phone's camera sees the QR code the desktop shows.
  const canvas = await phone.newPage();
  await canvas.setContent(`<body style="margin:0"><img id="qr" src="data:image/svg+xml;base64,${Buffer.from(shown.screen.qrSvg).toString('base64')}" width="600" height="600">`);
  const png = (await canvas.locator('#qr').screenshot()).toString('base64');
  const rgba = await canvas.evaluate(async (b64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${b64}`;
    await image.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 720;
    const x = c.getContext('2d');
    x.fillStyle = '#ccc';
    x.fillRect(0, 0, 720, 720);
    x.drawImage(image, 60, 60, 600, 600);
    return [...x.getImageData(0, 0, 720, 720).data];
  }, png);
  await canvas.close();
  showCamera(720, Uint8ClampedArray.from(rgba));

  // ── 4. The phone's /d: scan, the app warning, the tick, Allow.
  const scan = await phone.newPage();
  scan.on('pageerror', (e) => problems.push(e.message));
  scan.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  pages.push(scan);
  await scan.goto(`${site}/d`);
  await scan.getByRole('button', { name: 'Scan the code' }).click();
  await scan.getByRole('heading', { name: 'Do everything in your name?' }).waitFor({ timeout: 30_000 });
  ok('/d read the desktop’s code and asks "Do everything in your name?"', true);
  await scan.getByLabel('The app is open in front of me, and I chose “Link this computer” in it').check();
  await scan.getByRole('button', { name: 'Allow this app' }).click();
  // "Look at the computer" may be gone again at once: the desktop claims within a poll, and the page goes on to the code.
  await scan.getByRole('heading', { name: /Look at the computer|Type the code from the computer/ }).waitFor({ timeout: 30_000 });
  ok('the phone put the offer and ticket in the device’s inbox (past "Allow this app")', true);

  // ── 5. The desktop claims it and shows the match code.
  const matched = await waited;
  ok('the desktop claimed the ticket and shows a match code and the ID', matched.screen.screen === 'device-match' && !!matched.screen.code && !!matched.screen.did, matched);
  const did = matched.screen.did;
  console.log(`match code: ${matched.screen.code}, did ${did}, needsAccept ${matched.screen.needsAccept}`);
  ok('the ID the desktop was offered is the one made on the site', !scid || did.includes(scid) || did.split(':').at(-1) === scid, { did, scid });
  const joined = custody.call('step', { input: { kind: 'wait-join' } }, 240_000);
  joined.catch(() => {});

  // ── 6. The person types the match code on the phone.
  await scan.getByLabel('Code on the computer').waitFor({ timeout: 30_000 });
  await scan.getByLabel('Code on the computer').fill(matched.screen.code);
  await scan.getByLabel('Name in your list').fill('Check computer');
  await scan.getByRole('button', { name: 'Add this app' }).click();
  await scan.getByRole('heading', { name: 'App added' }).waitFor({ timeout: 40_000 });
  ok('the phone took the match code and appended the add event ("App added")', true);

  // ── 7. The desktop follows to the end (it asks to accept the ID when the executor needs it).
  let end = await joined;
  if (end.screen.screen === 'device-match' && end.screen.needsAccept && !end.screen.accepted) end = await custody.call('step', { input: { kind: 'accept' } }, 120_000);
  ok('the desktop’s custody ends on "joined"', end.screen.screen === 'joined' && end.outcome === 'done', end);
  const after = await until(async () => {
    const s = await status();
    return s.did === did ? s : undefined;
  }, 60_000);
  ok('the desktop executor’s status shows the site’s DID', after?.did === did, after);
  const pub = await custody.call('publicState');
  console.log(`custody publicState: ${JSON.stringify(pub).slice(0, 300)}`);

  // ── 8. The site's "Your devices" lists it.
  await page.goto(`${site}/me`);
  await page.getByText('Check computer').waitFor({ timeout: 40_000 }).catch(() => {});
  const listed = await page.locator('.strand li').allTextContents();
  console.log(`devices after: ${listed.join(' | ')}`);
  ok('the key log on the site says "You added Check computer"', listed.some((t) => t.includes('Check computer')), listed);
  const text = await page.evaluate(() => document.body.innerText);
  const devices = text.slice(text.indexOf('Your devices'), text.indexOf('Keep it safe'));
  console.log(`Your devices: ${devices.replaceAll('\n', ' / ')}`);
  ok('"Your devices" on the site lists "Check computer"', devices.includes('Check computer'), devices);
  await page.screenshot({ path: path.join(work, 'devices.png') });
  ok('no page error on the phone', problems.length === 0, problems);
} catch (error) {
  failure = error;
  bad++;
  console.log(`FAIL ${error.stack ?? error}`);
  console.log(`page problems: ${JSON.stringify(problems)}`);
  for (const [i, p] of pages.entries()) console.log(`page ${i} ${p.url()}: ${(await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 600).replaceAll('\n', ' / ')}`);
}
for (const stop of ends.reverse()) await Promise.resolve().then(stop).catch(() => {});
console.log(`${good} ok, ${bad} failed. state kept in ${work}`);
process.exit(failure || bad ? 1 : 0);
