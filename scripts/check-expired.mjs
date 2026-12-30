/**
 * A host whose token runs out while the page is open: it closes every line with 1008, and each new one too. The page is to
 * open no socket after that, but the one try to renew, and to say one sentence with Continue with Coasys ID.
 * Between the page and the throwaway executor stands a line of this script, which is what runs out.
 *
 *   PORT=… AD4M_WORLD=… [PROXY_PORT=…] node scripts/check-expired.mjs [folder for pictures]     the world of `ad4m-world.mjs`
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';

import { counter, launch, port } from './lib.mjs';

const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const to = new URL(world.url);
const own = Number(process.env.PROXY_PORT ?? 14188);
const WHY = 'the token has expired';
/** So long the token holds, from the moment the page is loaded, and so long it is watched after that. */
const HOLDS = 8000;
const WATCHED = 20_000;

/** A close frame with 1008 and the reason, as a server sends it. */
const closing = Buffer.concat([Buffer.from([0x88, 2 + WHY.length, 0x03, 0xf0]), Buffer.from(WHY)]);
let over = false;
let opened = 0;
const lines = new Set();
const host = http.createServer((req, res) => {
  const on = http.request({ host: to.hostname, port: to.port, path: req.url, method: req.method, headers: req.headers }, (got) => { res.writeHead(got.statusCode, got.headers); got.pipe(res); });
  on.on('error', () => res.destroy());
  req.pipe(on);
});
const refuse = (socket) => { socket.end(closing); setTimeout(() => socket.destroy(), 500); };
host.on('upgrade', (req, socket, head) => {
  opened++;
  socket.on('error', () => {});
  if (over) {
    const accept = createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    return refuse(socket);
  }
  const on = net.connect(Number(to.port), to.hostname, () => {
    const headers = Object.entries({ ...req.headers, 'sec-websocket-extensions': undefined }).filter(([, v]) => v !== undefined);
    on.write(`GET ${req.url} HTTP/1.1\r\n${headers.map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
    on.write(head);
    socket.pipe(on);
    on.pipe(socket);
  });
  on.on('error', () => socket.destroy());
  const line = { socket, on };
  lines.add(line);
  socket.on('close', () => (lines.delete(line), on.destroy()));
});
const expire = () => {
  over = true;
  for (const { socket, on } of lines) { on.unpipe(socket); socket.unpipe(on); on.destroy(); refuse(socket); }
};
/** The network, gone for a moment: every line breaks, with no word from the host. */
const blip = () => { for (const { socket, on } of lines) on.destroy(), socket.destroy(); };
await new Promise((ok) => host.listen(own, '127.0.0.1', ok));
const url = `http://127.0.0.1:${own}`;

const { ok, end } = counter();
const browser = await launch();
const session = { url, token: world.admin, grantId: 'check', state: 'check', expiresAt: Math.floor(Date.now() / 1000) + 3600 };
// After the lines broke once, the sign-in's own client has no line any more: only the page's can hear that the token is over.
for (const [name, kept, scheme, broke] of [['a kept sign-in', true, 'light'], ['a kept sign-in', true, 'dark'], ['a kept sign-in, lines broken once before', true, 'light', true], ['a token in the address', false, 'light']]) {
  over = false;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
  // Nothing outside this computer: no sign-in page is opened.
  await context.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => r.abort());
  if (kept) await context.addInitScript((s) => { try { sessionStorage.setItem('ad4m-session', JSON.stringify(s)); } catch { /* another page */ } }, session);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port()}/${kept ? '' : `#ad4m=${url}&token=${world.admin}`}`);
  await page.waitForFunction(() => /spaces|AD4M ·/.test(document.querySelector('.ad4m .open')?.textContent ?? ''), null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(HOLDS);
  ok(`${name}: connected, with lines open`, lines.size > 0, { lines: lines.size, button: await page.locator('.ad4m .open').textContent() });
  if (broke) blip(), await page.waitForTimeout(HOLDS);
  const before = opened;
  expire();
  await page.waitForTimeout(WATCHED);
  const after = opened - before;
  ok(`${name}: ${kept ? 'no socket but the one try to renew' : 'no socket'} in ${WATCHED / 1000} s after the token ran out`, after <= (kept ? 1 : 0), after);
  const quiet = page.locator('.ad4m > .quiet');
  const said = (await quiet.count()) ? await quiet.evaluate((e) => ({ hidden: e.hidden, said: e.querySelector('.said')?.textContent, buttons: [...e.querySelectorAll('button')].map((b) => b.textContent) })) : undefined;
  ok(`${name}: one sentence, with Continue with Coasys ID`, said && !said.hidden && said.said === 'The renewal was refused.' && said.buttons.join() === 'Continue with Coasys ID', said);
  ok(`${name}: nothing broke`, !errors.length, errors);
  if (process.argv[2]) await page.screenshot({ path: `${process.argv[2]}/expired-${kept ? 'signin' : 'address'}-${scheme}.png` });
  await context.close();
}
await browser.close();
host.close();
for (const { socket, on } of lines) socket.destroy(), on.destroy();
await end();
