/**
 * Two people and a bot, on three hosts, and what the page says about the bot.
 * The bot is made the way the rehearsal makes one: one key log, a holder for the person,
 * `identity.claimOffer` on the bot's host. Ports 19200–19299. The page is the one `serve.sh` serves.
 *
 *   PORT=4561 node scripts/check-botof.mjs [folder for pictures]
 *
 * A missing piece of this box's executor is reported as MISSING and the page is not asked to
 * pretend. The unit tests keep the recorded verdicts.
 */
import { mkdirSync } from 'node:fs';
import { makeWorld, poll, PORTS } from './botof-world.mjs';
import { counter, launch, person, sourceOf } from './lib.mjs';
import { shape, TALK } from './shapes.mjs';

const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const { ok, end } = counter();
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const WRITE = [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE'])];
const app = { appName: 'Coasys Browser', appDesc: 'Test', appDomain: 'browser.coasys.org', capabilities: WRITE };

const valid = (l) => l?.verdict?.kind === 'valid';
const short = (e) => String(e?.message ?? e).replace(/did:\S+/g, '…').replace(/coasys:offer:\S+/g, '…').slice(0, 200);

/** What the rehearsal refuses, and a host that has no such call at all. */
async function refused(what, f, re) {
  try {
    await f();
    ok(what, false, 'it was not refused');
    return '';
  } catch (e) {
    const m = short(e);
    if (/not found|unknown method|unrecognized|no such|method not/i.test(m)) throw new Error(`MISSING: identity.claimOffer on ad4m 0.13.1-staging.31 (${m})`);
    ok(what, re.test(m), m);
    return m;
  }
}

let world;
let browser;
let keep = false;
try {
  world = await makeWorld();
  const { say } = world;
  const [mira, eve, bot] = await Promise.all([
    world.person('Mira', PORTS.mira),
    world.person('Eve', PORTS.eve),
    world.bot(PORTS.bot),
  ]);
  const open = (p, isBot = true) => p.ask({ cmd: 'open', did: p.did, store: p.storeUrl, bot: isBot });

  await refused('without an operator the bot\'s host refuses the link', async () => bot.client.identity.claimOffer((await open(mira)).link), /no-operator/);
  world.operator(bot.data, mira.did);
  await refused('a stranger\'s link is refused', async () => bot.client.identity.claimOffer((await open(eve)).link), /first-link/);

  const garden = await world.place(mira, async (p) => {
    await p.registerShapes([shape('Message', { text: 'text!', on: '>!' }, [TALK])]);
    await p.mutate([{ op: 'create', class: 'Message', id: 'work://morning', values: { text: 'Good morning.', on: 'ad4m://self' } }]);
  });
  const miraDid = (await mira.client.agent.me()).did;
  await eve.client.runtime.addTrustedAgents([miraDid]);
  await bot.client.runtime.addTrustedAgents([miraDid]);
  const eveJoined = await eve.client.neighbourhood.joinFromUrl(garden.url);
  const botJoined = await bot.client.neighbourhood.joinFromUrl(garden.url);
  const synced = await poll(async () => {
    const there = async (client, uuid) => (await client.perspective.queryLinks(uuid, { predicate: 'work://text' })).some((l) => String(l.data?.target ?? '').includes('morning') || /Good%20morning|Good morning/.test(String(l.data?.target ?? '')));
    return (await there(eve.client, eveJoined.uuid)) && (await there(bot.client, botJoined.uuid));
  }, 90_000, 400);
  ok('both other hosts have the garden', Boolean(synced), synced ? '' : 'the morning line did not arrive');

  const says = (client, uuid, id) => client.perspective.addLink(uuid, { source: id, predicate: 'test://says', target: id });
  await says(bot.client, botJoined.uuid, 'test://before');
  const before = await poll(async () => (await mira.client.perspective.queryLinks(garden.uuid, { predicate: 'test://says' })).find((l) => l.data.target === 'test://before'), 40_000, 300);
  ok('before the join a link of the bot has no person', Boolean(before) && !before.person && before.byBot !== true, before ? `verdict ${JSON.stringify(before.verdict)} byBot ${before.byBot === true}` : 'the link did not arrive');
  if (before && (before.person || before.byBot === true)) throw new Error('MISSING: a link from before the bot joined already carried person or byBot, so a later mark would not be the join');

  const offer = await open(mira);
  const claim = await bot.client.identity.claimOffer(offer.link, 'Data (made up)');
  const held = await mira.ask({ cmd: 'waitClaim' });
  ok('both sides show the same code', claim.matchCode && claim.matchCode === held.matchCode);
  ok('the claim is of a bot and needs no accept', claim.kind === 'bot' && !claim.needsAccept, `kind ${claim.kind} needsAccept ${claim.needsAccept}`);
  const added = await mira.ask({ cmd: 'confirm', name: 'Data', kind: 'server', keepMaster: false });
  const joined = await poll(async () => { const j = await bot.client.identity.joinStatus(claim.offerId); return j.state === 'spent' && j; }, 30_000, 200);
  ok('after the confirm the bot has joined', Boolean(joined?.keyId), joined ? `state ${joined.state}` : 'it did not spend');
  ok('its key has the bot mark', (await bot.client.identity.devices()).find((d) => d.thisDevice)?.bot === true);

  const wrote = await poll(async () => {
    try {
      const p = await bot.client.perspective.byUUID(botJoined.uuid);
      await p.mutate([{ op: 'create', class: 'Message', id: 'work://beans', values: { text: 'The beans are ready.', on: 'ad4m://self' } }]);
      return true;
    } catch { return false; }
  }, 40_000, 500);
  ok('the bot writes a line in the garden', Boolean(wrote));
  const after = await poll(async () => (await mira.client.perspective.queryLinks(garden.uuid, { predicate: 'work://text' })).find((l) => /beans/.test(String(l.data?.target ?? '')) && l.author === bot.did), 40_000, 300);
  const fields = after ? `verdict ${JSON.stringify(after.verdict)} person ${after.person ? 'set' : 'absent'} byBot ${after.byBot === true}` : 'the line did not arrive';
  if (after && valid(after) && (after.person === undefined || after.byBot === undefined)) {
    throw new Error(`MISSING: ad4m 0.13.1-staging.31 queryLinks did not give person and byBot on a valid link from a confirmed bot (${fields})`);
  }
  ok('the person\'s host says: by bot of the person', after?.person === mira.did && after?.byBot === true && valid(after), fields);

  // ---- the page ----
  const pageUp = await poll(() => fetch(`http://127.0.0.1:${process.env.PORT}/`).then((r) => r.ok).catch(() => false), 180_000, 500);
  if (!pageUp) throw new Error(`the page is not served on port ${process.env.PORT}`);
  const auth = app;
  const requestId = await mira.client.agent.requestCapability(auth);
  const token = await mira.client.agent.generateJwt(requestId, await mira.client.agent.permitCapability(JSON.stringify({ requestId, auth })));
  browser = await launch();
  const wide = { viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] };
  const context = await browser.newContext(wide);
  await context.addInitScript(() => localStorage.setItem('look', 'glow-dark'));
  const miraPage = await person(context, { url: mira.url, token, shots, name: 'mira-' });
  const at = `${sourceOf(mira, garden.uuid)}|`;
  await miraPage.go(at);
  const lines = () => miraPage.page.evaluate(() => [...document.querySelectorAll('.side [data-line]')].map((row) => ({
    text: row.innerText,
    who: row.querySelector('[data-by]')?.innerText?.trim() ?? '',
    did: row.querySelector('[data-by]')?.getAttribute('data-by') ?? '',
    bot: row.querySelector('[data-bot]')?.getAttribute('data-bot') ?? '',
    mark: row.querySelector('.bot-of')?.innerText?.replace(/\s+/g, ' ')?.trim() ?? '',
    label: row.querySelector('.bot-of svg')?.getAttribute('aria-label') ?? '',
    drawn: Boolean(row.querySelector('.bot-of svg[role="img"]')),
  })));
  const beans = async () => (await lines()).find((l) => l.text.includes('The beans are ready.'));
  ok('the chat shows the bot as itself, with the sign and bot of the person', await miraPage.until(() => {
    const row = [...document.querySelectorAll('.side [data-line]')].find((r) => r.innerText.includes('The beans are ready.'));
    const mark = row?.querySelector('.bot-of');
    return row?.querySelector('[data-by]')?.innerText?.trim() === 'Data' && mark?.innerText?.includes('bot of Mira') && mark?.querySelector('svg[role="img"]')?.getAttribute('aria-label') === 'bot of Mira';
  }, null, 40_000), await beans());
  ok('the place counts the bot apart', await miraPage.until(() => (document.querySelector('.horizon b')?.textContent ?? '').includes('2 people, 1 bot'), null, 15_000), await miraPage.page.locator('.horizon').innerText().catch(() => ''));
  const morning = (await lines()).find((l) => l.text.includes('Good morning.'));
  ok('a person\'s line has no such words', morning && !morning.mark && !morning.bot, morning);

  const seen = () => miraPage.page.evaluate(() => {
    const bits = [document.body.innerText];
    for (const e of document.querySelectorAll('[aria-label], [title]')) bits.push(e.getAttribute('aria-label'), e.getAttribute('title'));
    return bits.filter(Boolean).join('\n');
  });
  await miraPage.go();
  ok('the home counts people without the bot', await miraPage.until(() => {
    const bits = [document.body.innerText, ...[...document.querySelectorAll('[aria-label], [title]')].flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('title')])];
    return bits.some((t) => t && t.includes('2 people, 1 bot'));
  }, null, 30_000), await seen());
  if (shots) await miraPage.page.screenshot({ path: `${shots}/home-1440x900-dark.png` });

  await miraPage.go(at);
  await miraPage.settle();
  const botRow = miraPage.page.locator('.side [data-line]', { hasText: 'The beans are ready.' }).first();
  await botRow.scrollIntoViewIfNeeded().catch(() => {});
  if (shots) await miraPage.page.screenshot({ path: `${shots}/chat-1440x900-dark.png` });

  const sign = miraPage.page.locator('.bar [data-how]');
  if (await poll(async () => (await sign.count()) > 0, 20_000)) {
    await sign.click();
    await miraPage.page.waitForTimeout(400);
    const people = () => miraPage.page.locator('[data-part=people]').innerText().catch(() => '');
    ok('who is here names the bot apart', await poll(async () => /bot of Mira/.test(await people()) && /1 person, 1 bot/.test(await people()), 25_000), await people());
    if (shots) await miraPage.page.screenshot({ path: `${shots}/who-1440x900-dark.png` });
    await miraPage.page.keyboard.press('Escape');
    await miraPage.page.waitForTimeout(200);
  } else ok('who is here names the bot apart', false, 'there was no sign for the shared place');

  await miraPage.page.locator('.side [data-by]', { hasText: 'Data' }).first().click();
  await miraPage.settle();
  const card = () => miraPage.page.locator('.who-card').innerText().catch(() => '');
  ok('the profile card says bot of the person, and the bot\'s own name', await poll(async () => /bot of Mira/.test(await card()) && /Data/.test(await card()), 10_000), await card());
  if (shots) await miraPage.page.screenshot({ path: `${shots}/card-1440x900-dark.png` });
  await miraPage.page.keyboard.press('Escape');

  /** The same place, in the other look and on a phone. A later init script wins over the dark one. */
  const again = async (look, w, h, which) => {
    await miraPage.page.addInitScript((l) => localStorage.setItem('look', l), look);
    await miraPage.page.setViewportSize({ width: w, height: h });
    await miraPage.page.reload();
    const worn = await miraPage.until((l) => document.documentElement.dataset.look === l, look, 25_000);
    await miraPage.until(() => window.browser?.world?.node?.endsWith('/node|'), null, 25_000);
    await miraPage.settle(600);
    await miraPage.go();
    const home = await miraPage.until(() => [...document.querySelectorAll('[aria-label], [title]')].some((e) => (e.getAttribute('aria-label') ?? e.getAttribute('title') ?? '').includes('2 people, 1 bot')) || document.body.innerText.includes('2 people, 1 bot'), null, 25_000);
    if (shots) await miraPage.page.screenshot({ path: `${shots}/home-${w}x${h}-${which}.png` });
    await miraPage.go(at);
    await miraPage.settle(400);
    const line = await miraPage.until(() => {
      const row = [...document.querySelectorAll('.side [data-line]')].find((r) => r.innerText.includes('The beans are ready.'));
      const horizon = document.querySelector('.horizon b')?.textContent ?? '';
      return Boolean(row?.querySelector('.bot-of')?.innerText?.includes('bot of Mira') && horizon.includes('2 people, 1 bot'));
    }, null, 25_000);
    if (shots) await miraPage.page.screenshot({ path: `${shots}/chat-${w}x${h}-${which}.png` });
    return worn && home && line;
  };
  const light = await again('glow-light', 1440, 900, 'light');
  const phone = await again('glow-dark', 390, 844, 'dark');
  const phoneLight = await again('glow-light', 390, 844, 'light');
  ok('light and a phone still say bot of the person', light && phone && phoneLight);

  // A revoked key's new line does not get the words. The line from before keeps them.
  // The holder's line goes quiet while the page is looked at, and the host closes it after a minute.
  const revoke = () => mira.ask({ cmd: 'revoke', did: mira.did, keyIds: [added.keyId] });
  try {
    await revoke();
  } catch (e) {
    if (!/WebSocket connection closed|503/.test(String(e?.message ?? e))) throw e;
    await mira.ask({ cmd: 'connect', url: mira.url, token: mira.admin });
    await revoke();
  }
  let refusedWrite = '';
  const later = await bot.client.perspective.byUUID(botJoined.uuid).then((p) => p.mutate([{ op: 'create', class: 'Message', id: 'work://later', values: { text: 'This one is after.', on: 'ad4m://self' } }])).catch((e) => { refusedWrite = short(e); return undefined; });
  const l2 = later === undefined ? undefined : await poll(async () => (await mira.client.perspective.queryLinks(garden.uuid, { predicate: 'work://text', includeUnverified: true })).find((l) => /after/.test(String(l.data?.target ?? '')) && l.author === bot.did), 12_000, 300);
  ok('after the revoke a new link does not count', Boolean(refusedWrite) || !l2 || (!valid(l2) && !l2.person), refusedWrite || (l2 ? `verdict ${JSON.stringify(l2.verdict)} person ${l2.person ? 'set' : 'absent'}` : 'not written'));
  if (!refusedWrite && l2) {
    await miraPage.page.reload();
    await miraPage.until(() => window.browser?.world?.node?.endsWith('/node|'), null, 25_000);
    await miraPage.go(at);
    // A link the host does not count may never be drawn. Drawn or not, it must not say bot of.
    let last = { old: false, row: null };
    await poll(async () => {
      last = await miraPage.page.evaluate(() => {
        const row = [...document.querySelectorAll('.side [data-line]')].find((r) => r.innerText.includes('This one is after.'));
        const old = [...document.querySelectorAll('.side [data-line]')].find((r) => r.innerText.includes('The beans are ready.'));
        return { old: Boolean(old?.querySelector('.bot-of')?.innerText?.includes('bot of Mira')), row: row ? Boolean(row.querySelector('.bot-of')) : null };
      });
      return last.row !== null;
    }, 12_000, 300);
    ok('the new line has no bot of, and the earlier one keeps it', last.old && last.row !== true, await lines());
  }
  say('done');
} catch (e) {
  keep = true;
  const m = short(e);
  if (/^MISSING:/.test(String(e?.message ?? ''))) console.log(e.message);
  ok('the check ran through', false, m);
  if (e?.stack && !/^MISSING:/.test(String(e.message ?? ''))) console.log(String(e.stack).split('\n').slice(0, 8).join('\n'));
} finally {
  await browser?.close().catch(() => {});
  if (world) {
    if (keep) world.say(`logs stay at ${world.dir}`);
    await world.stop({ keep });
  }
}
end();
