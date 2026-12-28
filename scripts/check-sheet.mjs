/**
 * The page behind the gear. Without a node: the example, which is only a tree, and a machine that is not real. With one
 * (AD4M_WORLD): the executor itself, for its operator and for somebody with a few rights.
 *
 *   PORT=… [AD4M_WORLD=…] node scripts/check-sheet.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { choose, counter, launch, person, poll } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const fresh = () => browser.newContext({ viewport: { width: 1600, height: 900 } });
const tools = (p) => {
  const main = p.page.locator('.frame.current .sheet main');
  return {
    main, text: async () => (await main.innerText()).replace(/\s+/g, ' '),
    nav: () => p.page.locator('.frame.current .sheet nav button').evaluateAll((l) => l.map((b) => b.dataset.go.split('|').pop() || b.childNodes[0].textContent)),
    go: async (name) => { await choose(p.page, name); await p.page.waitForTimeout(400); },
    row: (label) => main.locator('.row').filter({ has: p.page.locator('.what', { hasText: new RegExp(`^${label}$`) }) }),
  };
};

// ---- no node: the example ----
const p = await person(await fresh(), { query: 'machine=1', shots });
await p.page.locator('.bar [data-node]').click();
await p.settle(500);
const t = tools(p);
ok('the gear opens a page, also without a node: the example', (await t.nav()).join() === 'Example node,Setup,Diary,Tongue,This machine,Sound', await t.nav());
await p.shot('01-example');
await t.go('Setup');
ok('its settings by section, each with its sentence, and what needs a restart', /Access.*Files.*Network.*Port needs restart.*Where it listens/is.test(await t.text()), await t.text());
await t.row('port').locator('button.value').click();
await t.main.locator('.edit input, .edit textarea').fill('13000');
await p.page.keyboard.press('Enter');
ok('a number is written where it stands', await p.until(() => /13000/.test(document.querySelector('.sheet main').innerText)));
await t.row('level').locator('button.value').click();
ok('a choice is picked', (await t.main.locator('.edit .picks button').allInnerTexts()).join() === 'quiet,normal,chatty,–', await t.main.locator('.edit').innerText());
await t.main.locator('.edit .picks button', { hasText: 'chatty' }).click();
await p.page.waitForTimeout(200);
await t.row('open').locator('button.value').click();
ok('a yes or no', (await t.main.locator('.edit .picks button').allInnerTexts()).join() === 'yes,no,–');
await p.page.keyboard.press('Escape');
await t.row('key').locator('button.value').click();
ok('a secret is a field that does not show it', (await t.main.locator('.edit input[type=password]').count()) === 1);
await t.main.locator('.edit input').fill('hunter2');
await p.page.keyboard.press('Enter');
await p.page.waitForTimeout(300);
ok('and it is not shown after', !/hunter2/.test(await p.page.content()) && /hidden/.test(await t.row('key').innerText()), await t.row('key').innerText());
await p.shot('02-example-settings');

// ---- proof: a setting that was not there ----
const node = readFileSync(new URL('../trees/data/node.tree', import.meta.url), 'utf8');
const more = node.replace('      PROPERTY ( NAME level,', '      PROPERTY ( NAME nap, TYPE time, SECTION "Rest", RESTART, WHAT_FOR "When it goes to sleep" )\n      PROPERTY ( NAME mood, TYPE string, SECTION "Rest", ONE_OF ( VALUE calm, VALUE eager ), WHAT_FOR "How it answers" )\n      PROPERTY ( NAME naps, TYPE boolean, SECTION "Rest", WHAT_FOR "Whether it sleeps at all" )\n      PROPERTY ( NAME level,');
await p.page.evaluate((s) => window.browser.world.hold('node', s), more);
await p.page.waitForTimeout(400);
ok('settings that are new in the description are there, with their section and sentence, and no code was changed', /Rest/i.test(await t.text()) && /When it goes to sleep/.test(await t.text()), await t.text());
await t.row('nap').locator('button.value').click();
const time = await t.main.locator('.edit input[type=datetime-local]').count();
await p.page.keyboard.press('Escape');
await t.row('mood').locator('button.value').click();
const mood = (await t.main.locator('.edit .picks button').allInnerTexts()).join();
await p.page.keyboard.press('Escape');
await t.row('naps').locator('button.value').click();
const naps = (await t.main.locator('.edit .picks button').allInnerTexts()).join();
await p.page.keyboard.press('Escape');
ok('each with the control for its type', time === 1 && mood === 'calm,eager,–' && naps === 'yes,no,–', [time, mood, naps]);
await p.shot('03-new-settings');

// ---- lines that grow, the same component for the example and for the machine ----
await t.go('Diary');
ok('a list of lines has a component of its own', (await t.main.locator('.lines pre').innerText()).split('\n').length === 3);
await t.main.locator('.lines input[aria-label]').fill('warn');
ok('one can look for something in it', (await t.main.locator('.lines pre').innerText()) === '12:00:05 WARN nobody is here' && /1 of 3 lines/.test(await t.text()));
await p.page.locator('.frame.current .sheet nav button', { hasText: 'This machine' }).click();
await p.page.waitForTimeout(400);
ok('the machine answers in the same form: running, version, data folder, the last lines', /running yes/i.test(await t.text()) && /0\.0\.0-fake/.test(await t.text()) && (await t.main.locator('.lines pre').innerText()).includes('3 opened'), await t.text());
await p.shot('04-machine');
await t.main.locator('.deeds button', { hasText: 'Stop the node' }).click();
ok('stopping it is asked about', /Your spaces do not answer until it runs again/.test(await t.text()), await t.text());
await t.main.locator('.edit button.danger').click();
ok('and done: its log is still there, and it can be started', await p.until(() => { const m = document.querySelector('.sheet main'); return /running\s*no/i.test(m.innerText) && /node: stopped/.test(m.querySelector('.lines pre').textContent) && [...m.querySelectorAll('.deeds button')].some((b) => b.textContent === 'Start the node'); }), await t.text());
const q = await person(await fresh(), { shots, name: 'web-' });
await q.page.locator('.bar [data-node]').click();
await q.settle(500);
await q.page.locator('.frame.current .sheet nav button', { hasText: 'This machine' }).click();
await q.page.waitForTimeout(300);
ok('in a web page there is no machine, and it says why', /Not available in a web page/.test(await tools(q).text()) && (await tools(q).main.locator('.deeds button').count()) === 0, await tools(q).text());
await q.shot('05-no-machine');
const errors = [...p.errors, ...q.errors];

// ---- a real node ----
if (process.env.AD4M_WORLD) {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const config = () => JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/config.json`, 'utf8'));
  const o = await person(await fresh(), { ...world, token: world.admin, shots, name: 'node-' });
  const n = tools(o);
  await o.page.locator('.bar [data-node]').click();
  await o.settle(900);
  ok('the operator sees all it says of itself, by section', (await n.nav()).join() === 'This node,Host,Profile,Person,Asking,Perspective,Language,App,Trusted,Model,Standard,Endpoint,Offered,Found,LocalAi,Prompt,Agent,Settings,Relay,Log,Runtime,Data,Network,Session,This machine,Sound', await n.nav());
  await n.go('Host');
  ok('what is about a host stands on a page of its own', (await n.nav()).join() === '‹ This node,Host,Policy,Invite,Tenant,Account,Reach,Hosting,Wallet,Used' && (await o.until(() => document.querySelectorAll('.sheet main [data-number]').length === 9, null, 9000)), await n.nav());
  await o.shot('01-host');
  await o.shot('01-start');
  await n.go('Settings');
  await o.page.waitForTimeout(400);
  ok('settings: types, choices, sentences and restart come from the description', /How this node starts/.test(await n.text()) && /Port for MCP HTTP server/.test(await n.text()) && /Calls/i.test(await n.text()), (await n.text()).slice(0, 600));
  await o.shot('02-settings');
  await n.row('start local AI with the node').locator('button.value').click();
  await n.main.locator('.edit .picks button', { hasText: 'yes' }).click();
  ok('one is changed in the config file of the executor', await poll(async () => config().local_ai_autostart === true), config());
  await n.main.locator('.find').fill('mcp');
  ok('one finds a setting by a word', (await n.main.locator('.row').count()) === 2, await n.text());
  await n.main.locator('.find').fill('');
  ok('what a flag of its start holds can be read and not written', (await n.row('port').locator('button.value').count()) === 0 && (await n.row('port').count()) === 1);
  await n.go('Log');
  ok('its log, from the node itself', await o.until(() => (document.querySelector('.sheet main .lines pre')?.textContent ?? '').split('\n').length > 20), await n.text());
  const before = await n.main.locator('.lines pre').evaluate((e) => e.textContent.length);
  // Anything that is written down: a call from outside.
  await o.page.evaluate(() => window.node.rpc.call('perspective.create', { name: 'For a line in the log' }).then((x) => window.node.rpc.call('perspective.remove', { uuid: x.uuid ?? x })));
  ok('and it grows while one looks', await o.until((b) => (document.querySelector('.sheet main .lines pre')?.textContent.length ?? 0) !== b, before, 9000));
  await o.shot('03-log');
  await n.go('Language');
  await o.page.waitForTimeout(300);
  ok('a language says what is known of it, and what is not', /Not said here: which trees it accepts/.test(await n.text()), await n.text());
  await o.shot('04-languages');
  await n.go('App');
  await o.page.waitForTimeout(300);
  await n.main.locator('summary').first().click();
  await n.main.locator('.thing .deeds').first().waitFor({ timeout: 3000 });
  ok('an app can have its access taken away, after a question', (await n.main.locator('.thing button', { hasText: 'Take its access away' }).count()) === 1);
  await o.shot('05-apps');
  await n.go('Model');
  await n.main.locator('.deeds button', { hasText: 'New model' }).click();
  ok('a model is made by its fields: choices, and an endpoint from the list', /New model: Name|New model: name/i.test(await n.text()), await n.text());
  await o.shot('06-models');
  await o.page.keyboard.press('Escape');

  // ---- hosting and wallet: read, and shown by a view that is a tree. Nothing of it is sent. ----
  await n.go('Hosting');
  ok('hosting has a view of its own', await o.until(() => Boolean(document.querySelector('.sheet main .own [data-who]')), null, 9000), await n.text());
  await o.page.waitForTimeout(500);
  await o.shot('07-hosting');
  await n.go('Wallet');
  ok('the wallet too, also when there is none', await o.until(() => /No wallet yet|not joined/.test(document.querySelector('.sheet main .own')?.innerText ?? ''), null, 15000), await n.text());
  await o.page.waitForTimeout(500);
  await o.shot('08-wallet');
  await n.main.locator('[data-plain]').click();
  ok('and without the view the plain page does', (await n.main.locator('.own').count()) === 0 && (await n.main.locator('.row').count()) > 8, await n.text());
  await o.shot('09-wallet-plain');
  const deeds = await n.main.locator('.deeds button').allInnerTexts();
  ok('what can be done with it is offered', ['Send HOT', 'Join the network', 'Begin again'].every((x) => deeds.includes(x)), deeds);
  await n.main.locator('.deeds button', { hasText: 'Begin again' }).click();
  ok('with the question of the node', /What is in it is lost/.test(await n.text()), await n.text());
  await o.shot('10-asked');
  await n.main.locator('.edit button.danger').click();
  await o.page.waitForTimeout(300);
  ok('and not sent from here, which it says', /does not send it/.test(await n.text()), await n.text());
  const money = o.wire.map((w) => w.type).filter((x) => /unyt(Send|Join|Reset|Reinstall|Commit|Initialize)|requestPayment|setHotWallet|setHostRates|setFreeHosting|setUnyt/.test(x));
  ok('no payment, transfer, join, reset or reinstall went over the line', money.length === 0, money);

  const few = await person(await fresh(), { ...world, token: world.token, shots, name: 'few-' });
  await few.page.locator('.bar [data-node]').click();
  await few.settle(900);
  ok('somebody with a few rights sees what those are for', (await tools(few).nav()).join() === 'This node,Profile,Person,Asking,Perspective,App,Agent,Runtime,Data,Session,Used,This machine,Sound', await tools(few).nav());
  await few.shot('01-start');
  errors.push(...o.errors, ...few.errors);
}
ok('no errors in the pages', errors.length === 0, errors);
await browser.close();
end();
