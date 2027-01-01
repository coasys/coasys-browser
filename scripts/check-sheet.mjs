/**
 * Three places, one press each: Me, My host and This app. All that the one settings page had, which they came for, is in one of them:
 * `old-settings.json` was written from that page the day before it went, for four people. Then what each of them can do. Without a host:
 * the example, which is only a tree, and a machine that is not real. With one (AD4M_WORLD): the executor itself, for its operator and
 * for somebody with a few rights.
 *
 *   PORT=… [AD4M_WORLD=…] [PART=1|2] node scripts/check-sheet.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { choose, counter, launch, person, poll, toApp, toMe, toSettings } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const fresh = () => browser.newContext({ viewport: { width: 1600, height: 900 } });
const KEYS = ['host', 'app', 'keys', 'profile', 'ai', 'apps', 'calls', 'backup', 'hosting', 'credits', 'languages', 'network', 'start', 'log', 'machine', 'more', 'look', 'shortcuts', 'servers', 'kept'];
const tools = (p) => {
  const main = p.page.locator('.layer[open] .sheet main');
  return {
    main, text: async () => (await main.innerText()).replace(/\s+/g, ' '),
    ways: () => main.locator('.way .sname').allInnerTexts(),
    title: () => p.page.locator('.layer[open] .sheet h1').innerText(),
    go: async (name) => { await choose(p.page, name); await p.page.waitForTimeout(400); },
    row: (label) => main.locator('.srow').filter({ has: p.page.locator('.sname', { hasText: new RegExp(`^${label}$`) }) }),
    deed: (label) => main.locator('.deeds :is(button, we-button)').filter({ hasText: label }),
  };
};
const old = JSON.parse(readFileSync(new URL('old-settings.json', import.meta.url), 'utf8'));
/** What the old page had only to lead from one of its parts to another, or said in other words than now. */
const LED = /^(Change picture|Account|Appearance|AI & connections|Devices|Advanced|Overview|View profile|Edit|Edit profile|Change|Open|Coasys Glow|Profile|Security|Hosting|Host other people on this computer|Space themes|Network|Your other devices|Settings|Access|Files|Copies|Your ID|Dashboard|Backup|Runtime)$/;
const NOW = { 'Connect to your node': 'Nobody is signed in', Connect: 'Continue with Coasys ID', 'Let spaces theme the whole window': 'Let perspectives theme the whole window', 'Camera & microphone': 'Camera and microphone', 'Unlocked on this computer': 'Unlocked on this host', 'New trusted agents': 'Trust somebody', 'New relay for calls': 'Add a relay', 'Relay for calls': 'A relay, for when a call finds no way', Invitations: 'Invites', 'New invitation': 'Create invite' };
/** The words as they are read now: “host” for what was a node, or an executor. */
const read = (t) => (NOW[t] ?? t).replace(/\b(ad4m )?executor\b/gi, 'host').replace(/\bnode\b/g, 'host').toLowerCase();
/** Everything that stands on every page of the three places, all of it opened. */
const collect = async (p, t) => {
  const seen = { rows: new Set(), presses: new Set(), nouns: new Set(), pages: {} };
  for (const key of KEYS) {
    await t.go(key);
    // Each that opens may bring others, and is drawn anew: one after the other, as somebody presses them.
    for (let i = 0; i < 30; i++) { const more = await p.page.evaluate(() => { const d = document.querySelector('.layer[open] .sheet main details:not([open])'); if (d) d.open = true; return Boolean(d); }); await p.page.waitForTimeout(more ? 60 : 250); if (!more) break; }
    if (key === 'hosting') await p.until(() => !document.querySelector('[data-card=Reach]') || /last check/.test(document.querySelector('[data-card=Reach]').innerText), null, 6000);
    const at = await p.page.evaluate(() => {
      const main = document.querySelector('.layer[open] .sheet main');
      const all = (q) => [...main.querySelectorAll(q)].map((e) => (e.getAttribute('label') || e.textContent).replace(/\s+/g, ' ').trim()).filter(Boolean);
      return { rows: [...all('.sname'), ...all('h2, h3, h4, summary')], presses: all('button, we-button'), nouns: window.browser.sheet() ? ['Profile', 'Agent', 'Session', 'Sound', ...window.browser.sheet().nouns(window.browser.sheet().page()).map((n) => n.name)].filter((n) => window.browser.sheet().shows(n)) : [], text: main.innerText };
    });
    for (const k of ['rows', 'presses', 'nouns']) for (const x of at[k]) seen[k].add(k === 'nouns' ? x : x.toLowerCase());
    seen.pages[key] = at.text;
  }
  return seen;
};
const nothingLost = async (who, p, t) => {
  const { nouns, pages } = old[who];
  const now = await collect(p, t);
  const rows = [...new Set(Object.values(pages).flatMap((x) => [...x.rows, ...x.heads]))].filter((x) => !LED.test(x));
  const presses = [...new Set(Object.values(pages).flatMap((x) => x.presses))].filter((x) => !LED.test(x) && !/^(Account|Appearance|AI & connections|Devices|Advanced)[A-Z]/.test(x));
  const text = Object.values(now.pages).join(' ').replace(/\s+/g, ' ').toLowerCase();
  const has = (set, x) => set.has(read(x)) || [...set].some((y) => y.startsWith(read(x))) || text.includes(read(x));
  // A figure moves on, and a name one gave oneself is another today.
  const lost = { rows: rows.filter((x) => !has(now.rows, x)), presses: presses.filter((x) => !/\d/.test(x) && !has(now.presses, x)), nouns: nouns.map((n) => n.name).filter((n) => n !== 'Perspective' && !now.nouns.has(n)) };
  ok(`${who}: nothing of the old settings is lost: ${nouns.length} kinds, ${rows.length} rows, ${presses.length} presses`, !Object.values(lost).flat().length, lost);
  const bad = Object.entries(now.pages).filter(([k]) => !['log', 'machine', 'network'].includes(k)).flatMap(([k, v]) => (v.match(/[^\n]*\b([Nn]odes?|executor)\b[^\n]*/g) ?? []).map((l) => `${k}: ${l}`));
  ok(`${who}: “host” and “device”, and never node or executor`, !bad.length, bad);
  const soon = Object.entries(now.pages).filter(([, v]) => /coming soon/i.test(v)).map(([k]) => k);
  ok(`${who}: no “Coming soon” anywhere`, !soon.length, soon);
  return now;
};
/** Pressed where it is there. What it was for is asked after it. */
const press = (loc) => loc.click().catch(() => {});
// Its two halves can run beside each other: PART=1 without a host, PART=2 with one.
const errors = [];
if (process.env.PART !== '2') {
// ---- no node: the example ----
const p = await person(await fresh(), { query: 'machine=1', shots });
const t = tools(p);
// The example has no device beside me: its host is opened by name.
await t.go('host');
await p.settle(300);
ok('one press on my host, and it is there, with a line for each thing it has', (await t.title()) === 'My host' && (await t.ways()).join() === 'AI models,Backup,Languages,How it starts,Version and log,The program on this computer', await t.ways());
ok('the camera did not move, and the home is under it', (await p.at()) === 'home');
await p.shot('01-example');
await nothingLost('example', p, t);
await t.go('app');
const themes = await t.row('Your theme').locator('we-select').evaluate((e) => e.options.map((o) => o.label));
ok('every theme in the list has a name of its own', themes.length > 1 && new Set(themes).size === themes.length, themes);
await t.go('Setup');
ok('its settings by section, each with its sentence, and what needs a restart', /key.*level.*port needs restart/is.test(await t.text()), await t.text());
await t.row('port').locator('button.value').click();
await t.main.locator('.edit input, .edit textarea').fill('13000');
await p.page.keyboard.press('Enter');
ok('a number is written where it stands', await p.until(() => /13000/.test(document.querySelector('.layer[open] .sheet main').innerText)));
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
const fill = (sel, v) => t.main.locator(sel).fill(v).catch(() => {});
const editText = async () => ((await t.main.locator('.edit').count()) ? t.main.locator('.edit').innerText() : '');
const rowText = async (label) => ((await t.row(label).count()) ? t.row(label).innerText() : '');
await t.go('keys');
await press(t.row('Master key').locator('.send we-button'));
ok('the master key row runs the machine’s own deed, not a page of words', await poll(async () => (await ran('Identity/-')) === 'Replace master key'), await ran('Identity/-'));
await press(t.row('Recovery phrase').locator('.send we-button'));
ok('the recovery row runs restore', await poll(async () => (await ran('Identity/-')) === 'Restore your ID'), await ran('Identity/-'));
ok('without a session there is no log out: to remove this computer is not called that', (await t.row('Log out').count()) === 0 && (await (async () => { await t.go('app'); const n = await t.row('Log out').count(); await t.go('keys'); return n; })()) === 0, await t.text());
await t.go('keys');
await press(t.row('Remove this computer').locator('.send we-button'));
ok('to remove this computer is asked about first, in the deed’s own words', await poll(async () => /Remove this computer from your ID\?/.test(await t.text())) && (await ran('Person/-')) === null, await t.text());
await press(t.main.locator('.edit button', { hasText: 'No' }));
ok('and No leaves it as it is', (await ran('Person/-')) === null, await ran('Person/-'));
await press(t.row('Remove this computer').locator('.send we-button'));
await press(t.main.locator('.edit button.danger'));
ok('and a second press removes it', await poll(async () => (await ran('Person/-')) === 'Remove this computer from your ID'), await ran('Person/-'));
await t.go('keys');
ok('no 12 words, no master key, no password is ever drawn into the page', !/sekrit|hunter2/i.test(await p.page.content()), 'the page held a secret');
await p.shot('02-example-account');

// ---- the backup card: what is in the file and what is not ----
await t.go('backup');
ok('it says plainly what each file holds — keys and the recovery phrase are named', /does not hold your keys|without your keys/i.test(await t.text()) && /sealed/i.test(await t.text()), await t.text());
ok('a file the node cannot write is not offered, and the row says where it is', /Not on this host/.test(await rowText('Your data as a file')) && (await t.row('Your data as a file').locator('.send we-button').count()) === 0, await rowText('Your data as a file'));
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
await p.page.keyboard.press('Escape');
await p.page.keyboard.press('Escape');
ok('Esc goes one step back, and then out', (await p.page.locator('.layer[open]').count()) === 0);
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
await toSettings(p.page);
await p.settle(500);
await t.go('Setup');

// ---- proof: a setting that was not there ----
const node = readFileSync(new URL('../trees/data/node.tree', import.meta.url), 'utf8');
const more = node.replace('      PROPERTY ( NAME level,', '      PROPERTY ( NAME nap, TYPE time, SECTION "Rest", RESTART, WHAT_FOR "When it goes to sleep" )\n      PROPERTY ( NAME mood, TYPE string, SECTION "Rest", ONE_OF ( VALUE calm, VALUE eager ), WHAT_FOR "How it answers" )\n      PROPERTY ( NAME naps, TYPE boolean, SECTION "Rest", WHAT_FOR "Whether it sleeps at all" )\n      PROPERTY ( NAME level,');
await p.page.evaluate((s) => window.browser.world.hold('node', s), more);
await p.page.waitForTimeout(400);
ok('settings that are new in the description are there, and no code was changed', /nap/.test(await t.text()) && /mood/.test(await t.text()) && /naps/.test(await t.text()), await t.text());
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
await t.go('machine');
await p.page.waitForTimeout(400);
ok('the machine answers in the same form: running, version, data folder, the last lines', (await t.row('running').locator('.value').innerText()).trim() === 'yes' && /0\.0\.0-fake/.test(await t.text()) && (await t.main.locator('.lines pre').innerText()).includes('3 opened'), await t.text());
await p.shot('04-machine');
await t.deed('Stop the host').click();
ok('stopping it is asked about', /Your spaces do not answer until it runs again/.test(await t.text()), await t.text());
await t.main.locator('.edit button.danger').click();
ok('and done: its log is still there, and it can be started', await p.until(() => { const m = document.querySelector('.layer[open] .sheet main'); const r = [...m.querySelectorAll('.srow')].find((x) => x.querySelector('.sname')?.textContent === 'running'); return r?.querySelector('.value')?.textContent.trim() === 'no' && /node: stopped/.test(m.querySelector('.lines pre').textContent) && [...m.querySelectorAll('.deeds :is(button, we-button)')].some((b) => b.textContent.trim() === 'Start the host'); }), await t.text());
// ---- who one is, field by field: there as soon as the host says it, and each is changed by itself (`check-self.mjs` has the picture and the name in Me) ----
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
await y.go('host');
await u.settle(300);
await y.go('profile');
const value = (label) => y.row(label).locator('.send').innerText().then((x) => x.trim(), () => '');
await say('did "did:key:zMira", name "Mira", about "Roofs"');
ok('a profile that comes late is there without going anywhere', await poll(async () => (await value('name')) === 'Mira' && (await value('about')) === 'Roofs', 2500), await y.text());
await say('did "did:key:zMira", name "Mira B.", about "Roofs and gutters"');
ok('and so is a change of it', await poll(async () => (await value('name')) === 'Mira B.' && /gutters/.test(await value('about')), 2500), await y.text());
const box = y.main.locator('.edit');
const picture = () => y.row('picture').locator('img').getAttribute('src', { timeout: 800 }).catch(() => null);
const file = async (colour) => ({ name: `${colour}.png`, mimeType: 'image/png', buffer: Buffer.from((await u.page.evaluate((c) => { const e = document.createElement('canvas'); e.width = e.height = 8; const g = e.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 8, 8); return e.toDataURL('image/png'); }, colour)).split(',')[1], 'base64') });
await y.row('picture').locator('button.value').click();
await box.locator('input[type=file]').setInputFiles(await file('teal'));
await u.page.waitForTimeout(500);
const first = await picture();
ok('a picture chosen there keeps the name', /^data:image\/jpeg/.test(first ?? '') && (await value('name')) === 'Mira B.' && (await box.count()) === 0, [first?.slice(0, 30), await value('name')]);
await y.row('name').locator('button.value').click();
await box.locator('textarea, input').first().fill('Mira');
await u.page.keyboard.press('Enter');
await u.page.waitForTimeout(300);
ok('and changing the name keeps the picture', (await value('name')) === 'Mira' && (await picture()) === first, await value('name'));
await u.shot('01-profile');
await say('did "did:key:zMira", name "Mira", about "Roofs", picture "data:image/png;base64,iVBORw0KGgo="', ', FIXED');
await u.page.waitForTimeout(500);
ok('a picture the host does not let one write is shown and not offered', (await y.row('picture').locator('button.value').count()) === 0 && /^data:image/.test((await picture()) ?? ''), await y.text());
await say('did "did:key:zMira", name "Mira of the roof", about "Roofs"');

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
await u.until(() => /14000/.test(document.querySelector('.layer[open] .sheet main').innerText));
ok('both are still there after the page was drawn again', (await refusal('open')) !== '' && no !== '' && (await refusal('level')) === no, [await refusal('level'), await refusal('open')]);
await u.shot('02-refused');
await choose1('chatty');
await u.page.evaluate(() => (window.shutTight = false));
await y.row('open').locator('we-switch').click();
await u.page.waitForTimeout(200);
ok('and go when it is taken', (await refusal('level')) === '' && (await refusal('open')) === '' && (await y.row('open').locator('we-switch').evaluate((e) => e.checked)) === true, [await refusal('level'), await refusal('open')]);
const q = await person(await fresh(), { shots, name: 'web-' });
const w = tools(q);
ok('the round of who is not signed in says what a press does', /^Continue with Coasys ID$/.test(await q.page.locator('[data-my=me]').getAttribute('aria-label')), await q.page.locator('[data-my=me]').getAttribute('aria-label'));
await toApp(q.page);
await q.page.locator('.layer[open] .sheet').waitFor();
ok('This app has a sign of its own, with the way to sign in on top', (await w.title()) === 'This app' && /Nobody is signed in/.test(await w.text()) && (await w.main.locator('we-button', { hasText: 'Continue with Coasys ID' }).count()) === 1, await w.text());
await q.shot('05-no-node');
ok('the camera, the microphone and the look work without a host', (await w.row('camera').count()) === 1 && (await w.row('microphone').count()) === 1 && (await w.row('Your theme').locator('we-select').count()) === 1, await w.text());
const onApp = await nothingLost('nobody', q, w);
ok('nothing of the example stands there as one’s own', !/Example|example/.test(Object.values(onApp.pages).join()), Object.values(onApp.pages).join().match(/.{40}xample.{40}/)?.[0]);
await w.go('host');
ok('My host says what it needs', /Nobody is signed in/.test(await w.text()) && (await w.ways()).length === 0, await w.text());
await w.go('kept');
ok('what this browser keeps is said in words, and no value of it', /How this app looks|What was open/.test(await w.text()) && !/127\.0\.0\.1|token/.test(await w.text()), await w.text());
errors.push(...p.errors, ...u.errors, ...q.errors);
}

// ---- a real node ----
if (process.env.AD4M_WORLD && process.env.PART !== '1') {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const config = () => JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/config.json`, 'utf8'));
  const o = await person(await fresh(), { ...world, token: world.admin, shots, name: 'node-' });
  const n = tools(o);
  await toSettings(o.page);
  await o.settle(900);
  ok('My host has a line for each thing the operator can look at', (await n.ways()).join() === 'AI models,Apps that may use it,Calls through it,Backup,Hosting, and the people on it,Credits,Languages,Network and trust,How it starts,Version and log', await n.ways());
  ok('with where it is and how it is doing', /This computer Connected/.test(await n.text()) && (await n.row('Change host').count()) === 1, await n.text());
  await o.shot('01-start');
  await nothingLost('operator', o, n);
  await n.go('hosting');
  ok('hosting is one page: how it stands, and the rest of it opens in place', (await n.main.locator('details.folded > summary .sname').allInnerTexts()).join() === 'Dashboard,Who may join,Invites,Guests,Accounts,Address' && (await o.until(() => document.querySelectorAll('.layer[open] .sheet main [data-number]').length === 9, null, 9000)), await n.text());
  for (const open of [false, true]) if ((await n.main.locator('details.folded[data-card=Policy]').evaluate((d) => d.open)) !== open) await n.main.locator('details.folded[data-card=Policy] > summary').click(), await o.page.waitForTimeout(300);
  ok('a press opens one', await o.until(() => document.querySelector('.layer[open] details[data-card=Policy]')?.open && /who may join/.test(document.querySelector('.layer[open] details[data-card=Policy]').innerText)), await n.text());
  await o.shot('01-host');
  await n.go('Settings');
  await o.page.waitForTimeout(400);
  ok('settings: types, choices, sentences and restart come from the description', /How it starts/.test(await n.title()) && /Port for MCP HTTP server/.test(await n.text()) && /Calls/i.test(await n.text()), (await n.text()).slice(0, 600));
  await o.shot('02-settings');
  // It starts off, whatever an earlier run left: the click below turns it on.
  await o.page.evaluate(() => window.node.rpc.call('runtime.setConfig', { set: { local_ai_autostart: false }, unset: [] }));
  await o.until(() => [...document.querySelectorAll('.layer[open] .sheet main .srow')].some((r) => r.querySelector('.sname')?.textContent === 'start local AI with the host' && r.querySelector('we-switch')?.checked === false));
  await n.row('start local AI with the host').locator('we-switch').click();
  ok('one is changed in the config file of the executor', await poll(async () => config().local_ai_autostart === true), config());
  await n.main.locator('.find').first().fill('mcp');
  ok('one finds a setting by a word', (await n.main.locator('.srow').count()) === 2, await n.text());
  await n.main.locator('.find').first().fill('');
  ok('what a flag of its start holds can be read and not written', (await n.row('port').locator('button.value').count()) === 0 && (await n.row('port').count()) === 1);
  await n.go('Log');
  ok('its log, from the node itself', await o.until(() => (document.querySelector('.layer[open] .sheet main .lines pre')?.textContent ?? '').split('\n').length > 20), await n.text());
  const before = await n.main.locator('.lines pre').evaluate((e) => e.textContent.length);
  // Anything that is written down: a call from outside.
  await o.page.evaluate(() => window.node.rpc.call('perspective.create', { name: 'For a line in the log' }).then((x) => window.node.rpc.call('perspective.remove', { uuid: x.uuid ?? x })));
  ok('and it grows while one looks', await o.until((b) => (document.querySelector('.layer[open] .sheet main .lines pre')?.textContent.length ?? 0) !== b, before, 9000));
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
  ok('an app can have its access taken away, after a question', granted >= 1 && (await o.until(() => /Take the access of .* away\?/.test(document.querySelector('.layer[open] .sheet main .edit')?.innerText ?? ''))), [granted, await n.text()]);
  await o.shot('05-apps');
  await o.page.keyboard.press('Escape');
  await n.go('Model');
  await n.main.locator(':is(button, we-button)', { hasText: 'Add a model' }).first().click();
  ok('a model is made by its fields: what it is for is a choice', /Add a model: Used for · 1 of 5.*Chat.*Search.*Transcription.*Speech/is.test(await n.text()), await n.text());
  await o.page.waitForTimeout(600);
  const at = await o.page.locator('.layer[open] .sheet .edit').first().evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; });
  ok('and the question stands where it is seen', at[0] >= 0 && at[1] <= at[2], at);
  await o.shot('06-models');
  await o.page.keyboard.press('Escape');

  // ---- hosting and wallet: read, and shown by a view that is a tree. Nothing of it is sent. ----
  await n.go('Hosting');
  ok('hosting has a view of its own', await o.until(() => Boolean(document.querySelector('.layer[open] .sheet main .own [data-who]')), null, 9000), await n.text());
  await o.page.waitForTimeout(500);
  await o.shot('07-hosting');
  await n.go('Wallet');
  ok('the wallet too, also when there is none', await o.until(() => /No wallet yet|not joined/.test(document.querySelector('.layer[open] .sheet main [data-card=Wallet] .own')?.innerText ?? ''), null, 15000), await n.text());
  await o.page.waitForTimeout(500);
  await o.shot('08-wallet');
  await n.main.locator('[data-plain=Wallet]').click();
  ok('and without the view the plain page does', (await n.main.locator('[data-card=Wallet] .own').count()) === 0 && (await n.main.locator('[data-card=Wallet] .srow').count()) > 8, await n.text());
  await o.shot('09-wallet-plain');
  const deeds = await n.main.locator('.deeds :is(button, we-button)').allInnerTexts();
  ok('what can be done with it is offered', ['Send HOT', 'Join the network', 'Begin again'].every((x) => deeds.map((d) => d.trim()).includes(x)), deeds);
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
    // An open question, or a refusal said where it was asked, holds the page where it is: close it first.
    await o.page.evaluate(() => window.browser.hands.leave());
    await n.go(key);
    await o.until((h) => new RegExp(h).test(document.querySelector('.layer[open] .sheet main')?.innerText ?? ''), has, 9000);
  };
  await nav('backup', 'Backup');
  ok('the export that exists is bound, not “Coming soon”', (await n.row('Your data as a file').locator('.send we-button').count()) === 1 && (await n.row('Read a data file back in').locator('.send we-button').count()) === 1, await n.text());
  await press(n.row('Your data as a file').locator('.send we-button'));
  ok('and it asks where, in the deed’s own words', /Where/.test(await nText(n.main.locator('.edit'))), await n.text());
  await o.page.keyboard.press('Escape');
  ok('the card says what the file holds: no keys, no recovery phrase', /does not hold your keys|without your keys/i.test(await n.text()), await n.text());
  ok('a copy only the machine can write is not offered on the web, and the row says where', /in the Coasys Browser app/.test(await nText(n.row('A sealed copy of everything'))) && (await n.row('A sealed copy of everything').locator('.send we-button').count()) === 0, await nText(n.row('A sealed copy of everything')));
  const nPress = (loc) => loc.evaluate((b) => b.click()).catch(() => {});
  await o.page.keyboard.press('Escape');
  await o.page.keyboard.press('Escape');
  await o.page.locator('[data-my=me]').click();
  ok('my face opens Me, with the picture and the name to change, and the two pages behind it', await o.until(() => document.querySelectorAll('.me-page[open] [data-change]').length === 3 && document.querySelectorAll('.me-page[open] .me-way').length === 2, null, 9000), await o.page.locator('.me-page').innerText());
  await o.shot('11-me');
  await o.page.locator('.me-page .me-way', { hasText: 'Sign-in and recovery' }).click();
  ok('one of them stands in the same layer, with a way back', (await n.title()) === 'Sign-in and recovery' && (await o.page.locator('.me-page .layer-back').isVisible()), await n.title());
  await o.page.locator('.me-page .layer-back').click();
  ok('and back there is Me again', (await o.page.locator('.me-page h1').innerText()) !== 'Sign-in and recovery' && (await o.page.locator('.me-page [data-change=name]').count()) === 1);
  await nav('app', 'Log out');
  const changes = await (async () => { await n.go('host'); const c = await n.row('Change host').locator('.send we-button').count(); await n.go('app'); return c; })();
  ok('a web session offers to change the host and to log out', changes === 1 && (await n.row('Log out').locator('.send we-button').count()) === 1, await n.text());
  await nPress(n.row('Log out').locator('.send we-button'));
  ok('it is asked about first, with what it does in the question', /Log out of this session\?/.test(await n.text()), await n.text());
  await nPress(n.main.locator('.send we-button', { hasText: 'Stay' }));
  ok('and nothing is left while the question stands unanswered', /AD4M · /.test(await o.page.locator('.ad4m .open').innerText()), await o.page.locator('.ad4m .open').innerText());
  await nPress(n.row('Log out').locator('.send we-button'));
  await o.page.evaluate((url) => localStorage.setItem('ad4m-host', JSON.stringify({ url, kind: 'write' })), world.url);
  await nPress(n.row('Log out').locator('.send we-button').first());
  ok('a second press signs the session out at the door', await poll(async () => /Continue with Coasys ID/.test(await o.page.locator('.ad4m .open').innerText())), await o.page.locator('.ad4m .open').innerText());

  ok('and the host stays as a suggestion', await poll(async () => (await o.page.locator('.ad4m button[name=again] span').textContent()).startsWith(`At ${new URL(world.url).host}`)), await o.page.locator('.ad4m dialog').textContent());
  const other = await person(await fresh(), { ...world, token: world.token, shots, name: 'other-' });
  await other.page.evaluate((url) => localStorage.setItem('ad4m-host', JSON.stringify({ url, kind: 'write' })), world.url);
  await toSettings(other.page);
  await other.settle(900);
  await tools(other).go('host');
  const change = tools(other).row('Change host').locator('.send we-button');
  await nPress(change);
  await nPress(change.first());
  ok('who changes the host is out, asked for another one, and the old one is forgotten', await poll(() => other.page.evaluate(() => !window.node && !localStorage.getItem('ad4m-host') && document.querySelector('.ad4m dialog').open && !document.querySelector('.ad4m .ways').hidden)), await other.page.locator('.ad4m dialog').textContent());
  await other.page.context().close();

  const few = await person(await fresh(), { ...world, token: world.token, shots, name: 'few-' });
  await toSettings(few.page);
  await few.settle(900);
  ok('somebody with a few rights sees what those are for', (await tools(few).ways()).join() === 'AI models,Apps that may use it,Credits,Version', await tools(few).ways());
  await few.shot('01-start');
  await nothingLost('guest', few, tools(few));
  await tools(few).go('ai');
  const told = (await tools(few).text());
  ok('without the right to the AI of the node, “AI & connections” says so, and not that one is not connected', /AI of (the|your) host/.test(told) && !/Connect to your host to set up AI/.test(told), told);
  await few.shot('02-ai-without-the-right');
  errors.push(...o.errors, ...few.errors);
}
ok('no errors in the pages', errors.length === 0, errors);
await browser.close();
end();
