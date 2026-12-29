/**
 * What everybody can read, and the draft place it is edited in. Two hosts, one local universe, the same
 * profile store: the other host reads what Publish wrote. A host keeps another host's profile for five
 * minutes, so a first read and the read straight after are both timed.
 *
 *   PORT=… node scripts/check-me-public.mjs [folder for pictures]
 *
 * The page is the one `scripts/serve.sh` is serving. The two hosts are started here and stopped at the end.
 */
import { createHash, randomBytes } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Ad4mClient, counter, launch, person, poll, toMe } from './lib.mjs';

const { ok, end } = counter();
const root = new URL('..', import.meta.url).pathname;
const meDir = path.join(root, 'web/src/me');
const said = readdirSync(meDir).filter((n) => n.endsWith('.ts')).map((n) => readFileSync(path.join(meDir, n), 'utf8')).join('\n');
const once = [
  'What everybody can read about me',
  'Everybody can read this.',
  'Nothing is written there yet.',
  'Edit as a place',
  'This is a draft.',
  'Others see: the version of',
  'Others see: nothing yet.',
  'The public one changed. Those links were taken in. Nothing you changed was overwritten.',
  'Throw away changes',
  'Nothing is added and nothing goes.',
  'The host needs this. Throw it away only if you mean to.',
  'Throw them away and publish',
  'Throw them away',
  'This one has no signature the host can check. Others will not trust it.',
  'This is larger than a host will keep. Take something away, then publish.',
  'The host did not keep it.',
  'The draft place has not arrived yet.',
];
for (const line of once) {
  const n = said.split(`'${line}'`).length - 1;
  ok(`“${line}” is written once`, n === 1, n);
}
ok('the layer does not say node or executor', !/\b(node|executor)\b/i.test(said));

const bin = process.env.AD4M_EXECUTOR || '/tmp/ids25-app/squashfs-root/resources/ad4m-executor';
if (!existsSync(bin)) {
  ok('a throwaway host is on this computer', false, bin);
  end();
}

const dir = path.join('/tmp/mea2-worlds', `public-${process.pid}`);
const shots = process.argv[2] || '/tmp/mea2-shots';
mkdirSync(shots, { recursive: true });
const PORTS = [19120, 19130];
const children = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58(bytes) {
  let n = BigInt(`0x${Buffer.from(bytes).toString('hex')}`);
  let out = '';
  for (; n; n /= 58n) out = BASE58[Number(n % 58n)] + out;
  return out;
}
const bundled = (text) => `Qmz${base58(Buffer.concat([Buffer.from([1, 0, 0x12, 0x20]), createHash('sha256').update(text, 'utf8').digest()]))}`;
function share(data) {
  const seed = JSON.parse(readFileSync(path.join(data, 'mainnet_seed.seed'), 'utf8'));
  for (const [address, what] of [[bundled(seed.languageLanguageBundle), 'languages'], [seed.neighbourhoodLanguage, 'neighbourhoods'], [seed.agentLanguage, 'profiles']]) {
    const shared = path.join(dir, 'shared', what);
    mkdirSync(shared, { recursive: true });
    const at = path.join(data, 'ad4m', 'languages', address);
    mkdirSync(at, { recursive: true });
    writeFileSync(path.join(at, 'settings.json'), JSON.stringify({ storagePath: shared }));
  }
  return seed.agentLanguage;
}

async function call(url, token, type, params = {}) {
  const ws = new WebSocket(`${url.replace('http', 'ws')}/api/v1/ws${token ? `?token=${encodeURIComponent(token)}` : ''}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error(`${type}: no line`)); });
  const answer = await new Promise((resolve) => {
    ws.onmessage = (m) => { const a = JSON.parse(m.data); if (a.id === '1') resolve(a); };
    ws.send(JSON.stringify({ id: '1', type, params }));
  });
  ws.close();
  if (answer.error) throw new Error(`${type}: ${answer.error.message ?? JSON.stringify(answer.error)}`);
  return answer.result;
}

function up(port) {
  try { return execFileSync('ss', ['-H', '-ltn', `sport = :${port}`], { encoding: 'utf8' }).trim(); } catch { return ''; }
}

async function host(name, port) {
  if (up(port) || up(port + 1)) throw new Error(`port ${port} is in use`);
  const data = path.join(dir, name);
  mkdirSync(data, { recursive: true });
  const admin = randomBytes(24).toString('hex');
  const env = { ...process.env, HOME: data, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: path.join(data, 'xdg'), AD4M_ADMIN_CREDENTIAL: admin };
  for (const k of ['AD4M_PORT', 'AD4M_WORLD', 'PORT']) delete env[k];
  execFileSync(bin, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
  const language = share(data);
  const log = openSync(path.join(dir, `${name}.log`), 'w', 0o600);
  const args = ['run', '--app-data-path', data, '--port', String(port), '--language-language-only', 'false', '--run-dapp-server', 'false', '--run-holochain', 'false', '--enable-mcp', 'false', '--sfu-bind-addr', '127.0.0.1', '--sfu-udp-port', String(port + 1)];
  const child = spawn(bin, args, { cwd: dir, env, stdio: ['ignore', log, log], detached: true });
  child.unref();
  children.push(child.pid);
  const file = path.join(dir, `${name}.log`);
  for (let i = 0; ; i++) {
    if (child.exitCode !== null || i > 1200) throw new Error(`${name} did not start, see ${file}`);
    if (existsSync(file) && readFileSync(file, 'utf8').includes('API server starting on')) break;
    await wait(100);
  }
  const url = `http://127.0.0.1:${port}`;
  const client = new Ad4mClient(url, admin);
  await client.agent.generate('throwaway');
  return { url, admin, client, language, data };
}

const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
async function grant(client) {
  const auth = { appName: 'check', appDesc: 'check', appDomain: 'check.localhost', capabilities: [may('agent', ['READ', 'UPDATE']), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('language', ['READ', 'CREATE'])] };
  const requestId = await client.agent.requestCapability(auth);
  return client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth })));
}

const linksOf = (agent) => agent?.perspective?.links ?? [];
const has = (agent, predicate, target) => linksOf(agent).some((l) => l.data?.predicate === predicate && l.data?.target === target);
const MARK = 'ad4m://public-draft';

let browser;
try {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const ada = await host('ada', PORTS[0]);
  const bea = await host('bea', PORTS[1]);
  ok('both hosts keep profiles in the one store', ada.language === bea.language, [ada.language, bea.language]);
  const me = await ada.client.agent.me();
  await ada.client.agent.mutatePublicPerspective({
    additions: [
      { source: 'we://profile', predicate: 'we://first_name', target: 'literal:string:Ada' },
      { source: 'we://profile', predicate: 'we://bio', target: 'literal:string:Gardens' },
      { source: me.did, predicate: 'ad4m://agent_kind', target: 'ad4m://bot' },
      { source: 'ad4m://self', predicate: 'test://keeps', target: 'literal:string:me' },
    ],
    removals: [],
  });
  const before = linksOf(await call(ada.url, ada.admin, 'agent.get'));
  const same = (later, l) => later.some((x) => x.timestamp === l.timestamp && x.proof?.signature === l.proof?.signature && JSON.stringify(x.data) === JSON.stringify(l.data));

  browser = await launch();
  const desk = { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' };
  const p = await person(await browser.newContext(desk), { url: ada.url, token: await grant(ada.client), one: true, shut: true });
  await p.go();
  await toMe(p.page);
  await p.until(() => /Everybody can read this/.test(document.querySelector('.me-page')?.textContent ?? ''), null, 20000);
  const section = await p.page.locator('.me-page').innerText();
  ok('Me says what everybody can read, in plain words', /What everybody can read about me/.test(section) && /Everybody can read this/.test(section) && /Name/.test(section) && /Ada/.test(section) && /A line about you/.test(section) && /Gardens/.test(section) && /This is a program/.test(section), section.slice(0, 500));
  const edit = p.page.locator('.me-page [data-public=edit]');
  ok('“Edit as a place” is not another page', (await edit.innerText()) === 'Edit as a place' && (await edit.getAttribute('data-way')) === null);
  const shoot = async (file) => p.page.screenshot({ path: path.join(shots, file) });
  const showPublic = () => p.page.locator('.me-page h2', { hasText: 'What everybody can read about me' }).evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await showPublic();
  await p.page.waitForTimeout(150);
  await shoot('public-me-dark-1440.png');
  await p.page.evaluate(() => window.browser.look.choose('glow-light'));
  await p.page.waitForTimeout(200);
  await showPublic();
  await shoot('public-me-light-1440.png');
  await p.page.locator('.me-page').evaluate((e) => e.scrollTo(0, 0));
  await p.page.setViewportSize({ width: 390, height: 844 });
  await p.page.waitForTimeout(200);
  await shoot('public-me-light-390.png');
  await p.page.evaluate(() => window.browser.look.choose('glow-dark'));
  await shoot('public-me-dark-390.png');
  const wide = await p.page.evaluate(() => { const d = document.querySelector('.me-page'); return d.scrollWidth - d.clientWidth; });
  ok('on a phone the section stays inside the page', wide <= 1, wide);
  await p.page.setViewportSize({ width: 1440, height: 900 });

  await edit.click();
  ok('the draft opens with its bar', await p.until(() => { const b = document.querySelector('.draft-bar'); return Boolean(b && !b.hidden && /This is a draft\. Others see: /.test(b.textContent ?? '')); }, null, 25000), await p.page.locator('body').innerText().then((t) => t.slice(0, 400)));
  const bar = await p.page.locator('.draft-bar').innerText();
  ok('the bar names the version others see', /This is a draft\. Others see: the version of \d/.test(bar) && /Publish/.test(bar) && /Throw away changes/.test(bar), bar);
  const box = await p.page.locator('.draft-bar button').first().boundingBox();
  ok('the buttons can be pressed', box && box.height >= 44 && box.width >= 44, box);
  const labelled = await p.page.locator('.draft-bar').getAttribute('aria-label');
  ok('the bar has a name', labelled === 'This is a draft.', labelled);
  const draft = (await ada.client.perspective.all()).find((s) => s.name === MARK);
  ok('the draft is made once, under its mark', Boolean(draft?.uuid), draft?.name);
  const listed = await p.page.evaluate(() => {
    const w = window.browser.world;
    w.links(w.root);
    return (w.land?.stays ?? []).filter((s) => s.side === 'mine').map((s) => s.id);
  });
  const draftId = `${new URL(ada.url).host}/${draft.uuid}|`;
  ok('and it is not among the private places', !listed.includes(draftId) && !(await p.page.locator('body').innerText()).includes(MARK), listed);
  await shoot('public-draft-dark-1440.png');
  await p.page.evaluate(() => window.browser.look.choose('glow-light'));
  await shoot('public-draft-light-1440.png');
  await p.page.setViewportSize({ width: 390, height: 844 });
  await shoot('public-draft-light-390.png');
  await p.page.evaluate(() => window.browser.look.choose('glow-dark'));
  await shoot('public-draft-dark-390.png');
  const barIn = await p.page.evaluate(() => { const r = document.querySelector('.draft-bar').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; });
  ok('on a phone the bar stays on the screen', barIn);
  await p.page.setViewportSize({ width: 1440, height: 900 });

  await ada.client.perspective.addLink(draft.uuid, { source: 'ad4m://self', predicate: 'test://extra', target: 'literal:string:one' }, 'shared');
  // The test runs in the page, so the pattern goes in as text. A function from here cannot see it.
  const ask = async (pattern) => {
    if (!(await p.page.locator('dialog.draft-ask').count())) await p.page.locator('.draft-bar button', { hasText: 'Publish' }).click();
    const yes = await p.until((re) => new RegExp(re).test(document.querySelector('dialog.draft-ask')?.textContent ?? ''), pattern, 20000);
    if (!yes) console.log('dialog:', await p.page.locator('dialog.draft-ask').innerText().catch(() => ''), 'said:', await p.page.locator('.saying').innerText().catch(() => ''));
    return yes;
  };
  ok('Publish says what is added', await ask('Added[\\s\\S]*test://extra'), await p.page.locator('dialog.draft-ask').innerText().catch(() => ''));
  await p.page.locator('dialog.draft-ask button', { hasText: /^Publish$/ }).click();
  ok('and then the host has it', await poll(async () => has(await call(ada.url, ada.admin, 'agent.get'), 'test://extra', 'literal:string:one'), 15000));
  const published = linksOf(await call(ada.url, ada.admin, 'agent.get'));
  ok('what was not changed keeps who signed it and when', before.filter((l) => l.data?.predicate !== 'test://extra').every((l) => same(published, l)), before.filter((l) => !same(published, l)).map((l) => l.data));

  const coldAt = Date.now();
  let cold;
  ok('the other host sees it on a first read', await poll(async () => { cold = await call(bea.url, bea.admin, 'agent.byDid', { did: me.did }); return has(cold, 'test://extra', 'literal:string:one'); }, 8000));
  const coldMs = Date.now() - coldAt;
  console.log(`     other host, first read: ${coldMs} ms`);

  await ada.client.perspective.addLink(draft.uuid, { source: 'ad4m://self', predicate: 'test://second', target: 'literal:string:two' }, 'shared');
  ok('a second publish says what is added', await ask('test://second'), await p.page.locator('dialog.draft-ask').innerText().catch(() => ''));
  await p.page.locator('dialog.draft-ask button', { hasText: /^Publish$/ }).click();
  ok('a second publish is on this host at once', await poll(async () => has(await call(ada.url, ada.admin, 'agent.get'), 'test://second', 'literal:string:two'), 15000));
  const warmAt = Date.now();
  const warm = await call(bea.url, bea.admin, 'agent.byDid', { did: me.did });
  const warmMs = Date.now() - warmAt;
  const sawSecond = has(warm, 'test://second', 'literal:string:two');
  console.log(`     other host, read again at once: ${warmMs} ms, saw the second publish: ${sawSecond}`);
  ok('that read is timed, whether or not the host still has the older profile', true, { ms: warmMs, sawSecond });

  const kind = async () => (await ada.client.perspective.queryLinks(draft.uuid, { predicate: 'ad4m://agent_kind', includeUnverified: true })).filter((l) => l.data?.predicate === 'ad4m://agent_kind');
  await ada.client.perspective.removeLinks(draft.uuid, await kind());
  ok('a link the host needs is named before it goes', await ask('The host needs this'), await p.page.locator('dialog.draft-ask').innerText().catch(() => ''));
  await p.page.locator('dialog.draft-ask [data-back]').click();
  await p.page.waitForTimeout(400);
  ok('Cancel leaves it', has(await call(ada.url, ada.admin, 'agent.get'), 'ad4m://agent_kind', 'ad4m://bot'));
  ok('the clear word is offered again', await ask('Throw them away and publish'), await p.page.locator('dialog.draft-ask').innerText().catch(() => ''));
  await p.page.locator('dialog.draft-ask button', { hasText: 'Throw them away and publish' }).click();
  ok('the clear word does throw it away', await poll(async () => !has(await call(ada.url, ada.admin, 'agent.get'), 'ad4m://agent_kind', 'ad4m://bot'), 15000));

  await ada.client.perspective.addLink(draft.uuid, { source: me.did, predicate: 'ad4m://agent_kind', target: 'ad4m://bot' }, 'shared');
  await p.page.locator('.draft-bar button', { hasText: 'Throw away changes' }).click();
  ok('throwing the draft away names the same link', await p.until(() => /The host needs this/.test(document.querySelector('dialog.draft-ask')?.textContent ?? '') && /Throw them away/.test(document.querySelector('dialog.draft-ask')?.textContent ?? ''), null, 20000), await p.page.locator('dialog.draft-ask').innerText().catch(() => ''));
  await p.page.locator('dialog.draft-ask [data-back]').click();
  ok('Cancel keeps it in the draft', (await kind()).length === 1, await kind());
  await p.page.locator('.draft-bar button', { hasText: 'Throw away changes' }).click();
  await p.until(() => /Throw them away/.test(document.querySelector('dialog.draft-ask button')?.textContent ?? ''), null, 20000);
  await p.page.locator('dialog.draft-ask button', { hasText: /^Throw them away$/ }).click();
  ok('the clear word throws the draft away, and the public one stays', await poll(async () => (await kind()).length === 0, 15000) && !has(await call(ada.url, ada.admin, 'agent.get'), 'ad4m://agent_kind', 'ad4m://bot'));

  await ada.client.perspective.addLink(draft.uuid, { source: 'ad4m://self', predicate: 'test://mine', target: 'literal:string:here' }, 'shared');
  await ada.client.agent.mutatePublicPerspective({ additions: [{ source: 'ad4m://self', predicate: 'test://theirs', target: 'literal:string:there' }], removals: [] });
  await p.page.locator('.draft-bar button', { hasText: 'Publish' }).click();
  ok('a public change meanwhile is said, and nothing is published over it', await p.until(() => /The public one changed/.test(document.querySelector('.draft-bar')?.textContent ?? '') && !document.querySelector('dialog.draft-ask'), null, 20000), await p.page.locator('.draft-bar').innerText().catch(() => ''));
  const during = linksOf(await call(ada.url, ada.admin, 'agent.get'));
  ok('the public one gained the new link, and not the one that was only in the draft', has({ perspective: { links: during } }, 'test://theirs', 'literal:string:there') && !has({ perspective: { links: during } }, 'test://mine', 'literal:string:here'));
  const held = await ada.client.perspective.queryLinks(draft.uuid, { includeUnverified: true });
  const heldHas = (predicate, target) => held.some((l) => l.data?.predicate === predicate && l.data?.target === target);
  ok('the draft kept what was written here and took the public link', heldHas('test://mine', 'literal:string:here') && heldHas('test://theirs', 'literal:string:there'));
  await p.until(() => document.querySelector('.saying')?.hidden !== false, null, 15000);
  ok('publishing after that names only what was added here', await ask('test://mine'), await p.page.locator('dialog.draft-ask').innerText().catch(() => ''));
  await p.page.locator('dialog.draft-ask button', { hasText: /^Publish$/ }).click();
  ok('and then the host has that too', await poll(async () => has(await call(ada.url, ada.admin, 'agent.get'), 'test://mine', 'literal:string:here'), 15000));

  await p.go();
  await toMe(p.page);
  ok('Me is open again', await p.until(() => Boolean(document.querySelector('.me-page[open] [data-public=edit]')), null, 10000));
  await p.page.locator('.me-page[open] [data-public=edit]').click();
  await p.until(() => { const b = document.querySelector('.draft-bar'); return Boolean(b && !b.hidden); }, null, 20000);
  const again = (await ada.client.perspective.all()).filter((s) => s.name === MARK);
  ok('opening it again is the same place', again.length === 1 && again[0].uuid === draft.uuid, again.map((s) => s.uuid));
  ok('no mistakes on the page', p.errors.length === 0, p.errors);
} catch (e) {
  ok('the check ran', false, e instanceof Error ? e.stack ?? e.message : e);
} finally {
  await browser?.close().catch(() => {});
  for (const pid of children) {
    try {
      if (existsSync(`/proc/${pid}`) && readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(dir)) process.kill(-pid, 'SIGTERM');
    } catch { /* already gone */ }
  }
  await wait(400);
  for (const pid of children) {
    try { if (existsSync(`/proc/${pid}`)) process.kill(-pid, 'SIGKILL'); } catch { /* already gone */ }
  }
}
end();
