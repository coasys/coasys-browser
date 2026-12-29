/**
 * The page behind the gear, the way WE's Settings has it: WE's areas in WE's order (those that hold
 * something to use), and every noun
 * the description gives a home in one. Without a node: the example, which is only a tree, and a
 * machine that is not real. With one (AD4M_WORLD): the executor itself, for its operator and for
 * somebody with a few rights.
 *
 *   PORT=… [AD4M_WORLD=…] node scripts/check-sheet.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { choose, counter, launch, person, poll } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const fresh = () => browser.newContext({ viewport: { width: 1600, height: 900 } });
// Notifications is not among them: nothing here can be heard about yet.
const AREAS = 'Overview,Account,Appearance,AI & connections,Devices,Advanced';
const tools = (p) => {
  const main = p.page.locator('.frame.current .sheet main');
  return {
    main, text: async () => (await main.innerText()).replace(/\s+/g, ' '),
    nav: () => p.page.locator('.frame.current .sheet nav button').evaluateAll((l) => l.map((b) => b.querySelector('.blabel')?.textContent.trim() ?? '')),
    go: async (name) => { await choose(p.page, name); await p.page.waitForTimeout(400); },
    row: (label) => main.locator('.srow').filter({ has: p.page.locator('.sname', { hasText: new RegExp(`^${label}$`) }) }),
    deed: (label) => main.locator('.deeds :is(button, we-button)').filter({ hasText: label }),
  };
};

/** Every area, one after another: nothing in any of them only says that it will come. */
const nothingPromised = async (who, t) => {
  const found = [];
  for (const area of ['', 'account', 'appearance', 'ai', 'devices', 'advanced']) {
    await t.go(area);
    const said = `${await t.text()} ${(await t.nav()).join()}`;
    if (/coming soon/i.test(said)) found.push([area || 'overview', said.slice(Math.max(0, said.search(/coming soon/i) - 60), said.search(/coming soon/i) + 20)]);
  }
  ok(`${who}: no “Coming soon” anywhere in Settings`, found.length === 0, found);
};

// ---- no node: the example ----
const p = await person(await fresh(), { query: 'machine=1', shots });
await p.page.locator('.bar [data-node]').click();
await p.settle(500);
const t = tools(p);
ok('the gear opens a page over the example and its machine: WE’s areas, and what no area holds as rows of its own', (await t.nav()).join() === `${AREAS},Settings,Log,Languages,This machine`, await t.nav());
await p.shot('01-example');
await nothingPromised('the example', t);
await t.go('appearance');
const themes = await t.row('Your theme').locator('we-select').evaluate((e) => e.options.map((o) => o.label));
ok('every theme in the list has a name of its own', themes.length > 1 && new Set(themes).size === themes.length, themes);
await t.go('Setup');
ok('its settings by section, each with its sentence, and what needs a restart', /Access.*Files.*Network.*Port needs restart.*Where it listens/is.test(await t.text()), await t.text());
await t.row('port').locator('button.value').click();
await t.main.locator('.edit input, .edit textarea').fill('13000');
await p.page.keyboard.press('Enter');
ok('a number is written where it stands', await p.until(() => /13000/.test(document.querySelector('.sheet main').innerText)));
ok('a choice is a select of the field’s own options', (await t.row('level').locator('we-select').evaluate((e) => e.options.map((o) => o.value).join(','))) === 'quiet,normal,chatty', await t.row('level').innerText());
ok('a yes or no is a switch', (await t.row('open').locator('we-switch').count()) === 1, await t.row('open').innerText());
await t.row('key').locator('button.value').click();
ok('a secret is a field that does not show it', (await t.main.locator('.edit input[type=password]').count()) === 1);
await t.main.locator('.edit input').fill('hunter2');
await p.page.keyboard.press('Enter');
await p.page.waitForTimeout(300);
ok('and it is not shown after', !/hunter2/.test(await p.page.content()) && /hidden/.test(await t.row('key').innerText()), await t.row('key').innerText());
await p.shot('02-example-settings');

// ---- the account rows: one click for the machine's own deeds, and a question before it leaves ----
const ran = async (address) => { const t = String(await p.tree('machine', address)); const m = /LAST\s[\s\S]*?\bACTION (?:"([^"]*)"|(\S+))/.exec(t); return m ? (m[1] ?? m[2]) : null; };
const press = (loc) => loc.click().catch(() => {});
const fill = (sel, v) => t.main.locator(sel).fill(v).catch(() => {});
const editText = async () => ((await t.main.locator('.edit').count()) ? t.main.locator('.edit').innerText() : '');
const rowText = async (label) => ((await t.row(label).count()) ? t.row(label).innerText() : '');
await t.go('account');
await press(t.row('Master key').locator('.send we-button'));
ok('the master key row runs the machine’s own deed, not a page of words', await poll(async () => (await ran('Identity/-')) === 'Replace the master key'), await ran('Identity/-'));
await press(t.row('Recovery phrase').locator('.send we-button'));
ok('the recovery row runs restore', await poll(async () => (await ran('Identity/-')) === 'Bring one back'), await ran('Identity/-'));
ok('without a session there is no log out: to remove this computer is not called that', (await t.row('Log out').count()) === 0, await t.text());
await t.go('devices');
await press(t.row('Remove this computer').locator('.send we-button'));
ok('to remove this computer is asked about first, in the deed’s own words', await poll(async () => /Remove this computer from your identity\?/.test(await t.text())) && (await ran('Person/-')) === null, await t.text());
await press(t.main.locator('.edit button', { hasText: 'No' }));
ok('and No leaves it as it is', (await ran('Person/-')) === null, await ran('Person/-'));
await press(t.row('Remove this computer').locator('.send we-button'));
await press(t.main.locator('.edit button.danger'));
ok('and a second press removes it', await poll(async () => (await ran('Person/-')) === 'Remove this computer from your identity'), await ran('Person/-'));
await t.go('account');
ok('no 12 words, no master key, no password is ever drawn into the page', !/sekrit|hunter2/i.test(await p.page.content()), 'the page held a secret');
await p.shot('02-example-account');

// ---- the backup card: what is in the file and what is not ----
await t.go('advanced');
ok('it says plainly what each file holds — keys and the recovery phrase are named', /does not hold your keys|without your keys/i.test(await t.text()) && /sealed/i.test(await t.text()), await t.text());
ok('a file the node cannot write is not offered, and the row says where it is', /Not on this node/.test(await rowText('Your data as a file')) && (await t.row('Your data as a file').locator('.send we-button').count()) === 0, await rowText('Your data as a file'));
await press(t.row('A sealed copy of everything').locator('.send we-button', { hasText: 'Save' }));
await fill('.edit input', 'a.copy');
await p.page.keyboard.press('Enter');
ok('saving a sealed copy asks for the password it is sealed with', (await t.main.locator('.edit input[type=password]').count()) === 1, await editText());
await fill('.edit input', 'sekrit-canary');
await p.page.keyboard.press('Enter');
ok('Enter does not run it: a last question, in the deed’s own words, comes first', /Seal a copy of everything/i.test(await editText()) && (await ran('Copy/-')) === null, await editText());
ok('and the password is not written into the question', !/sekrit-canary/.test(await editText()), await editText());
await press(t.main.locator('.edit button', { hasText: 'No' }));
await press(t.row('Put a sealed copy back').locator('.send we-button'));
await fill('.edit input', 'a.copy');
await p.page.keyboard.press('Enter');
await fill('.edit input', 'sekrit-canary');
await p.page.keyboard.press('Enter');
ok('a question that names a secret shows it as dots, never the secret', !/sekrit-canary/.test(await editText()) && /•••/.test(await editText()), await editText());
await p.page.keyboard.press('Escape');
await p.shot('02-example-backup');

// ---- a space's theme covers the window's own page, never the browser itself ----
const accent = () => p.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--we-role-accent').trim());
const appAccent = () => p.page.evaluate(() => { const a = document.getElementById('app'); return a ? getComputedStyle(a).getPropertyValue('--we-role-accent').trim() : ''; });
const own = await accent();
await p.page.evaluate(() => localStorage.setItem('theme-scope', 'global'));
await p.go('tool-library|');
await p.settle(400);
const covered = await appAccent();
ok('a space’s theme covers the window’s own page and leaves the document alone', own !== '' && (await accent()) === own && covered !== '' && covered !== own, [await accent(), covered]);
const boxAccent = await p.page.evaluate(() => {
  const ask = window.browser.world.deeds('machine|Person/-')[0];
  const box = document.createElement('div');
  box.className = 'edit';
  document.getElementById('app')?.append(box);
  try { window.browser.hands?.askIn(ask, box, () => box.remove()); } catch { return ''; }
  return box.isConnected ? getComputedStyle(box).getPropertyValue('--we-role-accent').trim() : '';
});
ok('a question inside it keeps the person’s own theme', boxAccent === own && boxAccent !== covered && covered !== '', [boxAccent, covered, own]);
await p.go();
await p.settle(300);
ok('and leaving the space leaves the window clean again', (await appAccent()) === own, await appAccent());
await p.page.evaluate(() => localStorage.removeItem('theme-scope'));
await p.page.locator('.bar [data-node]').click();
await p.settle(500);
await t.go('Setup');

// ---- proof: a setting that was not there ----
const node = readFileSync(new URL('../trees/data/node.tree', import.meta.url), 'utf8');
const more = node.replace('      PROPERTY ( NAME level,', '      PROPERTY ( NAME nap, TYPE time, SECTION "Rest", RESTART, WHAT_FOR "When it goes to sleep" )\n      PROPERTY ( NAME mood, TYPE string, SECTION "Rest", ONE_OF ( VALUE calm, VALUE eager ), WHAT_FOR "How it answers" )\n      PROPERTY ( NAME naps, TYPE boolean, SECTION "Rest", WHAT_FOR "Whether it sleeps at all" )\n      PROPERTY ( NAME level,');
await p.page.evaluate((s) => window.browser.world.hold('node', s), more);
await p.page.waitForTimeout(400);
ok('settings that are new in the description are there, with their section and sentence, and no code was changed', /Rest/i.test(await t.text()) && /When it goes to sleep/.test(await t.text()), await t.text());
await t.row('nap').locator('button.value').click();
const time = await t.main.locator('.edit input[type=datetime-local]').count();
await p.page.keyboard.press('Escape');
const mood = await t.row('mood').locator('we-select').evaluate((e) => e.options.map((o) => o.value).join(',')).catch(() => '');
const naps = await t.row('naps').locator('we-switch').count();
ok('each with the control for its type', time === 1 && mood === 'calm,eager' && naps === 1, [time, mood, naps]);
await p.shot('03-new-settings');

// ---- lines that grow, the same component for the example and for the machine ----
await t.go('Diary');
ok('a list of lines has a component of its own', (await t.main.locator('.lines pre').innerText()).split('\n').length === 3);
await t.main.locator('.lines input[aria-label]').fill('warn');
ok('one can look for something in it', (await t.main.locator('.lines pre').innerText()) === '12:00:05 WARN nobody is here' && /1 of 3 lines/.test(await t.text()));
await p.page.locator('.frame.current .sheet nav button', { hasText: 'This machine' }).click();
await p.page.waitForTimeout(400);
ok('the machine answers in the same form: running, version, data folder, the last lines', (await t.row('running').locator('.value').innerText()).trim() === 'yes' && /0\.0\.0-fake/.test(await t.text()) && (await t.main.locator('.lines pre').innerText()).includes('3 opened'), await t.text());
await p.shot('04-machine');
await t.deed('Stop the node').click();
ok('stopping it is asked about', /Your spaces do not answer until it runs again/.test(await t.text()), await t.text());
await t.main.locator('.edit button.danger').click();
ok('and done: its log is still there, and it can be started', await p.until(() => { const m = document.querySelector('.sheet main'); const r = [...m.querySelectorAll('.srow')].find((x) => x.querySelector('.sname')?.textContent === 'running'); return r?.querySelector('.value')?.textContent.trim() === 'no' && /node: stopped/.test(m.querySelector('.lines pre').textContent) && [...m.querySelectorAll('.deeds :is(button, we-button)')].some((b) => b.textContent.trim() === 'Start the node'); }), await t.text());
// ---- the overview says who one is as soon as the node does, and each of its two buttons does what it says ----
const u = await person(await fresh(), { query: 'machine=1', shots, name: 'you-' });
const y = tools(u);
const who = (fields, fixed = '') => readFileSync(new URL('../trees/data/node.tree', import.meta.url), 'utf8')
  .replace('    SHAPE\n      NAME Setup', `    SHAPE\n      NAME Profile\n      LABEL "Profile"\n      ONE\n      WHAT_FOR "Who you are here"\n      PROPERTY ( NAME did, TYPE string, FIXED, WHAT_FOR "Your address" )\n      PROPERTY ( NAME name, TYPE string, WHAT_FOR "What others call you" )\n      PROPERTY ( NAME about, TYPE string, WHAT_FOR "A line about you" )\n      PROPERTY ( NAME picture, TYPE picture${fixed}, WHAT_FOR "How you are seen" )\n    SHAPE\n      NAME Setup`)
  .replace('  GROUP\n    OF Setup', `  GROUP\n    OF Profile\n${fields ? `    RECORD profile ( ${fields} )\n` : ''}  GROUP\n    OF Setup`);
// The node says of a picture that it is one (`node/description.json`); a space in memory calls every such field a text.
await u.page.evaluate(() => {
  const { port } = window.browser.world;
  const open = port.open.bind(port);
  const typed = ([kind, value, ref, kids]) => [kind, value, ref, kids.some((c) => c[0] === 'NAME' && c[1] === 'picture') ? kids.map((c) => (c[0] === 'TYPE' ? ['TYPE', 'picture', c[2], c[3]] : typed(c))) : kids.map(typed)];
  port.open = (source, ...rest) => { const t = open(source, ...rest); return source === 'node' && t ? typed(t) : t; };
});
const say = (fields, fixed) => u.page.evaluate((s) => window.browser.world.hold('node', s), who(fields, fixed));
await say('');
await u.page.locator('.bar [data-node]').click();
await u.settle(500);
const yname = () => y.main.locator('.youcard .yname').innerText();
ok('before the node said who one is, the overview does not know it', (await yname()) === 'You', await yname());
await say('did "did:key:zMira", name "Mira", about "Roofs"');
ok('a profile that comes late is on the overview without going anywhere', await poll(async () => (await yname()) === 'Mira' && /Roofs/.test(await y.main.locator('.youcard').innerText()), 2500), await yname());
await say('did "did:key:zMira", name "Mira B.", about "Roofs and gutters"');
ok('and so is a change of it', await poll(async () => (await yname()) === 'Mira B.' && /gutters/.test(await y.main.locator('.youcard').innerText()), 2500), await yname());
await u.shot('01-overview');
const here = () => u.page.locator('.frame.current .sheet nav [aria-current=true] .blabel').innerText();
await y.main.locator('.youcard we-button', { hasText: 'View profile' }).click();
await u.page.waitForTimeout(300);
ok('View profile shows it: the card in Account, with nothing asked', (await here()) === 'Account' && /Mira B\./.test(await y.main.locator('[data-card=Profile]').innerText()) && (await y.main.locator('.edit').count()) === 0, [await here(), await y.main.locator('.edit').count()]);
await y.go('');
await y.main.locator('.youcard we-button', { hasText: 'Edit' }).click();
await u.page.waitForTimeout(300);
const box = y.main.locator('.edit');
const asked = async () => ((await box.count()) ? (await box.locator('.what').innerText()).trim() : '');
const typed = () => box.locator('textarea, input:not([type=file])').inputValue({ timeout: 1000 }).catch(() => '');
const fillIn = async (text) => { await box.locator('textarea, input:not([type=file])').fill(text, { timeout: 1000 }).catch(() => {}); };
const enter = async () => { await u.page.keyboard.press('Enter'); await u.page.waitForTimeout(150); };
/** A picture of one colour, as a file somebody chooses. */
const file = async (colour) => ({ name: `${colour}.png`, mimeType: 'image/png', buffer: Buffer.from((await u.page.evaluate((c) => { const e = document.createElement('canvas'); e.width = e.height = 8; const g = e.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 8, 8); return e.toDataURL('image/png'); }, colour)).split(',')[1], 'base64') });
const chooseFile = async (colour) => { await box.locator('input[type=file]').setInputFiles(await file(colour), { timeout: 1000 }).catch(() => {}); await u.page.waitForTimeout(400); };
const card = y.main.locator('[data-card=Profile]');
const image = () => card.locator('we-avatar').getAttribute('image');
const named = () => card.locator('.yname').innerText();
ok('Edit opens the editor of it: the first of every field that can be written, with what is there now', (await here()) === 'Account' && /· 1 of 3$/.test(await asked()) && (await typed()) === 'Mira B.', [await here(), await asked()]);
await fillIn('Mira of the roof');
await enter();
ok('then the next', /· 2 of 3$/.test(await asked()) && (await typed()) === 'Roofs and gutters', await asked());
await enter();
ok('and the picture, chosen as everywhere in the browser', /· 3 of 3$/.test(await asked()) && (await box.locator('input[type=file]').count()) === 1, await asked());
await chooseFile('teal');
await u.page.waitForTimeout(300);
const first = await image();
ok('what was written in all of them is taken at once', (await named()) === 'Mira of the roof' && /^data:image\/jpeg/.test(first ?? '') && (await box.count()) === 0, [await named(), first?.slice(0, 30)]);
await y.go('');
ok('and it is on the overview, picture and name', (await yname()) === 'Mira of the roof' && (await y.main.locator('.youcard we-avatar').getAttribute('image')) === first, await yname());

// ---- Account shows name and picture, and each is changed by itself ----
await y.go('account');
ok('Account has the picture large, with “Change picture” on it, beside the name’s row', (await y.row('name').locator('button.value').count()) === 1 && (await card.locator('.myface we-button', { hasText: 'Change picture' }).count()) === 1, await card.innerText());
await card.locator('.myface we-button').click({ timeout: 1000 }).catch(() => {});
await chooseFile('orange');
const second = await image();
ok('changing the picture there keeps the name', /^data:image\/jpeg/.test(second ?? '') && second !== first && (await named()) === 'Mira of the roof', [await named(), second?.slice(0, 30)]);
await u.shot('01-account');
await y.row('name').locator('button.value').click();
await fillIn('Mira');
await enter();
await u.page.waitForTimeout(200);
ok('and changing the name keeps the picture', (await named()) === 'Mira' && Boolean(second) && (await image()) === second, [await named()]);
await card.locator('we-button', { hasText: 'Edit profile' }).click();
await enter();
await enter();
await box.locator('button', { hasText: 'Keep this one' }).click({ timeout: 1000 }).catch(() => {});
await u.page.waitForTimeout(300);
ok('somebody who goes through the editor can keep the picture there is', (await box.count()) === 0 && Boolean(second) && (await image()) === second && (await named()) === 'Mira', [await asked(), await named()]);
await say('did "did:key:zMira", name "Mira", about "Roofs", picture "data:image/png;base64,iVBORw0KGgo="', ', FIXED');
await u.page.waitForTimeout(500);
ok('a picture the node does not let one write is shown and not offered', (await card.locator('.myface we-button').count()) === 0 && /^data:image/.test((await image()) ?? ''), await card.innerText());
await card.locator('we-button', { hasText: 'Edit profile' }).click();
ok('and the editor does not ask for it', /· 1 of 2$/.test(await asked()), await asked());
await u.page.keyboard.press('Escape');
await say('did "did:key:zMira", name "Mira of the roof", about "Roofs"');
await y.go('');

// ---- a refusal stays where it was asked, also when the page is drawn again ----
// A switch only sends yes or no: what refuses it here, while `shutTight`, is the space.
await u.page.evaluate(() => { const { world } = window.browser; const ask = world.ask.bind(world); world.ask = (path) => { const a = ask(path); return a && /open$/.test(path.at(-1)) ? { ...a, send: (v) => (window.shutTight ? 'Not while others are here' : a.send(v)) } : a; }; window.shutTight = true; });
await y.go('Setup');
const refusal = async (label) => ((await y.row(label).locator('[role=alert]').count()) ? y.row(label).locator('[role=alert]').innerText() : '');
const choose1 = (v) => y.row('level').locator('we-select').evaluate((e, x) => e.dispatchEvent(new CustomEvent('change', { detail: x })), v);
await choose1('deafening');
await u.page.waitForTimeout(200);
const no = await refusal('level');
ok('a choice that is refused says why, in its row, and shows what still holds', no !== '' && (await y.row('level').locator('we-select').getAttribute('value')) === 'normal', [no, await y.row('level').innerText()]);
await y.row('open').locator('we-switch').click();
await u.page.waitForTimeout(200);
ok('so does a switch, and it goes back', (await refusal('open')) === 'Not while others are here' && (await y.row('open').locator('we-switch').evaluate((e) => e.checked)) === false, [await refusal('open'), await y.row('open').innerText()]);
await say('did "did:key:zMira", name "Somebody else"');
await y.row('port').locator('button.value').click();
await y.main.locator('.edit input, .edit textarea').fill('14000');
await u.page.keyboard.press('Enter');
await u.until(() => /14000/.test(document.querySelector('.sheet main').innerText));
ok('both are still there after the page was drawn again', (await refusal('open')) !== '' && no !== '' && (await refusal('level')) === no, [await refusal('level'), await refusal('open')]);
await u.shot('02-refused');
await choose1('chatty');
await u.page.evaluate(() => (window.shutTight = false));
await y.row('open').locator('we-switch').click();
await u.page.waitForTimeout(200);
ok('and go when it is taken', (await refusal('level')) === '' && (await refusal('open')) === '' && (await y.row('open').locator('we-switch').evaluate((e) => e.checked)) === true, [await refusal('level'), await refusal('open')]);
const q = await person(await fresh(), { shots, name: 'web-' });
await q.page.locator('.bar [data-me]').click();
await q.page.locator('.mine button', { hasText: 'Your profile' }).click();
await q.settle(500);
const w = tools(q);
const current = () => q.page.locator('.frame.current .sheet nav [aria-current=true] .blabel').innerText();
ok('without a node “Your profile” opens Account, which says what it needs', (await current()) === 'Account' && /Connect to your node/.test(await w.text()) && (await w.main.locator('we-button', { hasText: 'Connect' }).count()) === 1, await w.text());
ok('nothing of the example stands there as one’s own', (await w.nav()).join() === AREAS && !/Example|example/.test(await q.page.locator('.frame.current .sheet').innerText()) && !/Example/.test(await q.page.locator('.bar').innerText()), await w.nav());
ok('the round sign says who one is', (await q.page.locator('.bar [data-me]').getAttribute('aria-label')) === 'You: not connected', await q.page.locator('.bar [data-me]').getAttribute('aria-label'));
await q.shot('05-no-node');
await nothingPromised('a web page without a node', w);
await w.go('appearance');
ok('appearance works without one', (await w.row('Your theme').locator('we-select').count()) === 1 && (await w.row('Text size').count()) === 1, await w.text());
await w.go('advanced');
ok('and so does the camera', (await w.row('camera').count()) === 1 && (await w.row('microphone').count()) === 1 && /hosting are your node’s/.test(await w.text()), await w.text());
await w.go('');
ok('and the overview', /Connect to your node/.test(await w.text()) && /Coasys Glow/.test(await w.text()), await w.text());
const errors = [...p.errors, ...u.errors, ...q.errors];

// ---- a real node ----
if (process.env.AD4M_WORLD) {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const config = () => JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/config.json`, 'utf8'));
  const o = await person(await fresh(), { ...world, token: world.admin, shots, name: 'node-' });
  const n = tools(o);
  await o.page.locator('.bar [data-node]').click();
  await o.settle(900);
  ok('the operator sees WE’s areas, the nouns no area holds, and its host’s page', (await n.nav()).join() === `${AREAS},Apps that ask,Models your servers have,Servers found here,Prompts of apps,Your host ›,This machine`, await n.nav());
  await n.go('Host');
  ok('what is about a host stands on a page of its own', (await n.nav()).join() === '‹ This node,Dashboard,Who may join,Invitations,Guests,Accounts,Address,Hosting,Wallet,What was used' && (await o.until(() => document.querySelectorAll('.sheet main [data-number]').length === 9, null, 9000)), await n.nav());
  await o.shot('01-host');
  await o.shot('01-start');
  await n.go('Settings');
  await o.page.waitForTimeout(400);
  ok('settings: types, choices, sentences and restart come from the description', /How this node starts/.test(await n.text()) && /Port for MCP HTTP server/.test(await n.text()) && /Calls/i.test(await n.text()), (await n.text()).slice(0, 600));
  await o.shot('02-settings');
  // It starts off, whatever an earlier run left: the click below turns it on.
  await o.page.evaluate(() => window.node.rpc.call('runtime.setConfig', { set: { local_ai_autostart: false }, unset: [] }));
  await o.until(() => [...document.querySelectorAll('.sheet main .srow')].some((r) => r.querySelector('.sname')?.textContent === 'start local AI with the node' && r.querySelector('we-switch')?.checked === false));
  await n.row('start local AI with the node').locator('we-switch').click();
  ok('one is changed in the config file of the executor', await poll(async () => config().local_ai_autostart === true), config());
  await n.main.locator('.find').fill('mcp');
  ok('one finds a setting by a word', (await n.main.locator('.srow').count()) === 2, await n.text());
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
  const away = n.main.locator('we-button[text="Take its access away"], we-button', { hasText: 'Take its access away' });
  const granted = await away.count();
  await away.first().click();
  ok('an app can have its access taken away, after a question', granted >= 1 && (await o.until(() => /Take the access of .* away\?/.test(document.querySelector('.sheet main .edit')?.innerText ?? ''))), [granted, await n.text()]);
  await o.shot('05-apps');
  await o.page.keyboard.press('Escape');
  await n.go('Model');
  await n.main.locator(':is(button, we-button)', { hasText: 'Add a model' }).first().click();
  ok('a model is made by its fields: what it is for is a choice', /Add a model: Used for · 1 of 5.*Chat.*Search.*Transcription.*Speech/is.test(await n.text()), await n.text());
  await o.page.waitForTimeout(600);
  const at = await o.page.locator('.frame.current .sheet .edit').first().evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; });
  ok('and the question stands where it is seen', at[0] >= 0 && at[1] <= at[2], at);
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
  ok('and without the view the plain page does', (await n.main.locator('.own').count()) === 0 && (await n.main.locator('.srow').count()) > 8, await n.text());
  await o.shot('09-wallet-plain');
  const deeds = await n.main.locator('.deeds :is(button, we-button)').allInnerTexts();
  ok('what can be done with it is offered', ['Send HOT', 'Join the network', 'Begin again'].every((x) => deeds.includes(x)), deeds);
  await n.deed('Begin again').click();
  ok('with the question of the node', /What is in it is lost/.test(await n.text()), await n.text());
  await o.shot('10-asked');
  await n.main.locator('.edit button.danger').click();
  await o.page.waitForTimeout(300);
  ok('and not sent from here, which it says', /does not send it/.test(await n.text()), await n.text());
  const money = o.wire.map((w) => w.type).filter((x) => /unyt(Send|Join|Reset|Reinstall|Commit|Initialize)|requestPayment|setHotWallet|setHostRates|setFreeHosting|setUnyt/.test(x));
  ok('no payment, transfer, join, reset or reinstall went over the line', money.length === 0, money);

  // ---- the five rows, on a real node over the web: the session's own way out, and the export that exists ----
  const nText = async (loc) => ((await loc.count()) ? loc.innerText() : '');
  const nav = async (key, has) => {
    const sel = `.frame.current .sheet nav button[data-go$="|${key}"]`;
    // An open question — a refusal said where it was asked — holds the page where it is: close it first.
    await o.page.evaluate(() => window.browser.hands.leave());
    await o.page.waitForTimeout(300);
    if (!(await o.page.locator(sel).count())) {
      await o.page.evaluate(() => document.querySelector('.frame.current .sheet nav button[data-go$="|"]')?.click());
      await o.page.waitForTimeout(500);
    }
    await o.until((s) => document.querySelector(s), sel, 9000);
    await o.page.evaluate((s) => document.querySelector(s)?.click(), sel);
    await o.until((h) => new RegExp(h).test(document.querySelector('.frame.current .sheet main')?.innerText ?? ''), has, 9000);
    await o.page.waitForTimeout(300);
  };
  await nav('advanced', 'Backup');
  ok('the export that exists is bound, not “Coming soon”', (await n.row('Your data as a file').locator('.send we-button').count()) === 1 && (await n.row('Read a data file back in').locator('.send we-button').count()) === 1, await n.text());
  await press(n.row('Your data as a file').locator('.send we-button'));
  ok('and it asks where, in the deed’s own words', /Where/.test(await nText(n.main.locator('.edit'))), await n.text());
  await o.page.keyboard.press('Escape');
  ok('the card says what the file holds: no keys, no recovery phrase', /does not hold your keys|without your keys/i.test(await n.text()), await n.text());
  ok('a copy only the machine can write is not offered on the web, and the row says where', /in the Coasys Browser app/.test(await nText(n.row('A sealed copy of everything'))) && (await n.row('A sealed copy of everything').locator('.send we-button').count()) === 0, await nText(n.row('A sealed copy of everything')));
  await nothingPromised('the operator', n);
  const nPress = (loc) => loc.evaluate((b) => b.click()).catch(() => {});
  await nav('account', 'Sign-in and recovery');
  // Name and picture, both written to the node and read back from it.
  const face = n.main.locator('[data-card=Profile]');
  const faceName = () => face.locator('.yname').innerText();
  const faceImage = () => face.locator('we-avatar').getAttribute('image');
  const chosen = async (colour) => {
    const data = await o.page.evaluate((c) => { const e = document.createElement('canvas'); e.width = e.height = 8; const g = e.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 8, 8); return e.toDataURL('image/png'); }, colour);
    await n.main.locator('.edit input[type=file]').setInputFiles({ name: `${colour}.png`, mimeType: 'image/png', buffer: Buffer.from(data.split(',')[1], 'base64') });
  };
  await face.locator('we-button', { hasText: 'Edit profile' }).click();
  for (const text of ['Mira', 'Roof', 'mira', 'Roofs']) {
    await n.main.locator('.edit textarea').fill(text);
    await o.page.keyboard.press('Enter');
  }
  await chosen('teal');
  ok('the node takes name and picture from the editor', await poll(async () => (await faceName()) === 'Mira' && /^data:image\/jpeg/.test((await faceImage()) ?? ''), 30000), [await faceName(), await n.text()]);
  const before8 = await faceImage();
  await face.locator('.myface we-button').click();
  await chosen('orange');
  ok('and a new picture alone, by “Change picture”, leaves the name', await poll(async () => (await faceImage()) !== before8 && (await faceName()) === 'Mira', 30000), [await faceName(), await n.text()]);
  await o.shot('11-account');
  await nav('', 'Light or dark');
  await o.page.locator('.bar [data-me]').click();
  ok('the menu of the round sign has the profile and the picture', (await o.page.locator('.mine button', { hasText: 'Your profile' }).count()) === 1 && (await o.page.locator('.mine button', { hasText: 'Change picture' }).count()) === 1, await o.page.locator('.mine').innerText());
  await o.shot('11-menu');
  await o.page.locator('.mine button', { hasText: 'Change picture' }).click();
  ok('“Change picture” there leads to the choice of one', await o.until(() => Boolean(document.querySelector('.frame.current .sheet main .edit input[type=file]')), null, 9000), await n.text());
  ok('and the round sign says who one is', (await o.page.locator('.bar [data-me]').getAttribute('aria-label')) === 'Mira · your profile', await o.page.locator('.bar [data-me]').getAttribute('aria-label'));
  await o.page.keyboard.press('Escape');
  await nav('account', 'Sign-in and recovery');
  ok('a web session offers to change the host and to log out', (await n.row('Change host').locator('.send we-button').count()) === 1 && (await n.row('Log out').locator('.send we-button').count()) === 1, await n.text());
  await nPress(n.row('Log out').locator('.send we-button'));
  ok('it is asked about first, with what it does in the question', /Log out of this session\?/.test(await n.text()), await n.text());
  await nPress(n.main.locator('.send we-button', { hasText: 'Stay' }));
  ok('and nothing is left while the question stands unanswered', /AD4M · /.test(await o.page.locator('.ad4m .open').innerText()), await o.page.locator('.ad4m .open').innerText());
  await nPress(n.row('Log out').locator('.send we-button'));
  await o.page.evaluate((url) => localStorage.setItem('ad4m-host', JSON.stringify({ url, kind: 'write' })), world.url);
  await nPress(n.row('Log out').locator('.send we-button').first());
  ok('a second press signs the session out at the door', await poll(async () => /Connect AD4M/.test(await o.page.locator('.ad4m .open').innerText())), await o.page.locator('.ad4m .open').innerText());

  ok('and the host stays as a suggestion', await poll(async () => (await o.page.locator('.ad4m button[name=again] b').textContent()) === `Sign in at ${new URL(world.url).host}`), await o.page.locator('.ad4m dialog').textContent());
  const other = await person(await fresh(), { ...world, token: world.token, shots, name: 'other-' });
  await other.page.evaluate((url) => localStorage.setItem('ad4m-host', JSON.stringify({ url, kind: 'write' })), world.url);
  await other.page.locator('.bar [data-node]').click();
  await other.settle(900);
  await tools(other).go('account');
  const change = tools(other).row('Change host').locator('.send we-button');
  await nPress(change);
  await nPress(change.first());
  ok('who changes the host is out, asked for another one, and the old one is forgotten', await poll(() => other.page.evaluate(() => !window.node && !localStorage.getItem('ad4m-host') && document.querySelector('.ad4m dialog').open && !document.querySelector('.ad4m .ways').hidden)), await other.page.locator('.ad4m dialog').textContent());
  await other.page.context().close();

  const few = await person(await fresh(), { ...world, token: world.token, shots, name: 'few-' });
  await few.page.locator('.bar [data-node]').click();
  await few.settle(900);
  // With only a few rights the front of the host's page is not said, so what may be read of it stands among the others.
  ok('somebody with a few rights sees what those are for', (await tools(few).nav()).join() === `${AREAS},Apps that ask,What was used,This machine`, await tools(few).nav());
  await few.shot('01-start');
  await nothingPromised('somebody with a few rights', tools(few));
  await tools(few).go('account');
  ok('who may not change the picture is told so, and not only left without the button', /This sign-in may not change it/.test(await tools(few).text()) && (await tools(few).main.locator('.myface we-button').count()) === 0, await tools(few).text());
  await tools(few).go('ai');
  const told = (await tools(few).text());
  ok('without the right to the AI of the node, “AI & connections” says so, and not that one is not connected', /AI of (the|your) node/.test(told) && !/Connect to your node to set up AI/.test(told), told);
  await few.shot('02-ai-without-the-right');
  errors.push(...o.errors, ...few.errors);
}
ok('no errors in the pages', errors.length === 0, errors);
await browser.close();
end();
