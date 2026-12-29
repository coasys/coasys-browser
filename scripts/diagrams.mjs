/**
 * The four diagrams of the README and `docs/bridge.md`, written as SVG into `docs`, and looked at: no text may be wider than its place, with
 * a tenth to spare, for the font is the one of whoever looks. They bring their own dark ground, so they read the same on a light and on a dark page.
 *
 *   node scripts/diagrams.mjs [folder for pictures of them, on both grounds]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const docs = path.resolve(import.meta.dirname, '../docs');
const [TREE, RUST, AD, WE, PAST] = ['#8fc4ff', '#ffab73', '#86e3b6', '#b9a2ff', '#f3a6e4'];
const FILL = { [TREE]: '#1c2a55', [RUST]: '#33253f', [AD]: '#18343f', [WE]: '#262357', [PAST]: '#351f45' };
const W = 1000;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let out;
/** Text. `most`: how wide it may be. */
const text = (x, y, s, { size = 16, c = '#d5d9fb', w = 400, a = 'start', most = W - x - 20, mono = false } = {}) => out.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${c}" font-weight="${w}" text-anchor="${a}" data-most="${Math.round(most)}"${mono ? ' class="m" xml:space="preserve"' : ''}>${esc(s)}</text>`);
const box = (x, y, w, h, c, title = '', lines = [], { size = 16, dash = false, fill = FILL[c], lh = 23 } = {}) => {
  out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${c}" stroke-width="2"${dash ? ' stroke-dasharray="7 6"' : ''}/>`);
  if (title) text(x + 14, y + 27, title, { size: 18, c: '#fff', w: 700, most: w - 24 });
  lines.forEach((l, i) => text(x + 14, y + (title ? 53 : 26) + i * lh, l, { size, most: w - 24 }));
};
const code = (x, y, w, lines, c, { size = 14, lh = 20 } = {}) => { out.push(`<rect x="${x}" y="${y}" width="${w}" height="${lines.length * lh + 18}" rx="10" fill="#0a0c26" stroke="${c}" stroke-width="1.5"/>`); lines.forEach((l, i) => text(x + 14, y + 24 + i * lh, l, { size, mono: true, most: w - 24, c: '#e6e9ff' })); return lines.length * lh + 18; };
const arrow = (points, c, { both = false, dash = false } = {}) => out.push(`<path d="M${points.map((p) => p.join(',')).join(' L')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"${dash ? ' stroke-dasharray="7 6"' : ''} marker-end="url(#a${c.slice(1)})"${both ? ` marker-start="url(#a${c.slice(1)})"` : ''}/>`);
const number = (x, y, n, c) => out.push(`<circle cx="${x}" cy="${y}" r="13" fill="${c}"/><text x="${x}" y="${y + 5}" font-size="15" font-weight="700" fill="#10122c" text-anchor="middle">${n}</text>`);
const files = {};
/** `make` answers how high it is. */
function draw(name, what, make) {
  out = [];
  const h = make();
  const marks = [TREE, RUST, AD, WE, PAST].map((c) => `<marker id="a${c.slice(1)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join('');
  files[name] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="${esc(what)}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"><style>.m{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace}</style><defs>${marks}</defs><rect width="${W}" height="${h}" rx="16" fill="#0f1130"/>\n${out.join('\n')}\n</svg>\n`;
}

// ---- the parts, and who may talk to whom ----
draw('architecture', 'The parts of the browser: the page, the engine, the port, four sources, and AD4M below them', () => {
  text(30, 42, 'The parts, and who may talk to whom', { size: 24, c: '#fff', w: 700 });
  box(30, 66, 640, 112, TREE, 'The page · web/src · TypeScript', ['Map, list and camera, chat, calls, forms, questions to the person.', 'renderer.tsx draws a finished view with the components of WE.']);
  arrow([[180, 262], [180, 184]], RUST); text(192, 229, 'patches', { c: RUST, w: 600, most: 80 });
  arrow([[330, 184], [330, 262]], TREE); text(342, 229, 'presses', { c: TREE, w: 600, most: 80 });
  box(30, 268, 440, 136, RUST, 'The engine · crates · Rust', ['Reads a view, fills it with data,', 'keeps its state, says what changed.', 'It does not know AD4M.']);
  arrow([[590, 184], [590, 446]], TREE, { both: true }); text(580, 340, 'the page’s own', { c: TREE, a: 'end', most: 104, size: 14 }); text(580, 358, 'map and forms', { c: TREE, a: 'end', most: 104, size: 14 });
  arrow([[250, 410], [250, 446]], RUST, { both: true });
  out.push(`<rect x="30" y="452" width="640" height="46" rx="23" fill="#0a0c26" stroke="${TREE}" stroke-width="2.5"/>`);
  text(350, 481, 'The port: open · act · changes. Only trees pass.', { size: 18, c: '#fff', w: 700, a: 'middle', most: 600 });
  const four = [['Spaces', ['web/src/ad4m'], AD], ['The node', ['web/src/node'], AD], ['Computer', ['web/src/machine'], AD], ['Examples', ['trees/data'], TREE]];
  four.forEach(([t, l, c], i) => { box(30 + i * 163, 542, 151, 74, c, t, l, { size: 14 }); arrow([[105 + i * 163, 504], [105 + i * 163, 536]], c, { both: true }); });
  arrow([[181, 590], [190, 590]], AD);
  arrow([[90, 622], [90, 712]], AD, { both: true }); text(102, 655, 'reads,', { size: 14, c: AD, most: 90 }); text(102, 673, 'link events', { size: 14, c: AD, most: 90 });
  arrow([[268, 622], [268, 712]], AD, { both: true }); text(280, 655, 'writes of the spaces,', { size: 14, c: AD, most: 190 }); text(280, 673, 'settings, signals', { size: 14, c: AD, most: 190 });
  box(30, 718, 940, 70, AD, 'AD4M executor (“the node”)', ['Decides what a session may do. Keeps signed links, answers model queries, shares them with other nodes.'], { fill: '#122b33' });
  // right
  box(700, 66, 270, 112, TREE, 'Views are trees', ['trees/*.tree, or a text that', 'somebody put into a space']);
  arrow([[835, 184], [835, 224], [440, 224], [440, 262]], TREE);
  box(700, 268, 270, 158, WE, 'Taken from WE', ['Components, themes, icons.', 'The rules of its expressions.', 'Three templates, turned into', 'trees by a script.']);
  arrow([[694, 300], [630, 300], [630, 184]], WE); arrow([[694, 390], [476, 390]], WE);
  box(700, 460, 270, 156, PAST, 'Past the port', ['Not trees, on purpose:', '· the sign-in', '· sound and picture of a call', '· sound for the speech model']);
  arrow([[835, 622], [835, 712]], PAST, { both: true });
  return 812;
});

// ---- in time: a read, somebody else, a write ----
draw('live', 'In time: a view is opened, somebody else writes, a button is pressed', () => {
  text(30, 42, 'A read, a change from elsewhere, a write', { size: 24, c: '#fff', w: 700 });
  const at = [110, 370, 640, 890];
  const heads = [['The page', 'renderer.tsx', TREE], ['The engine', 'session.rs', RUST], ['The space', 'ad4m/space.ts', AD], ['AD4M', 'the executor', AD]];
  heads.forEach(([t, f, c], i) => { out.push(`<rect x="${at[i] - 80}" y="62" width="160" height="54" rx="10" fill="${FILL[c]}" stroke="${c}" stroke-width="2"/>`); text(at[i], 84, t, { size: 17, c: '#fff', w: 700, a: 'middle', most: 150 }); text(at[i], 105, f, { size: 14, a: 'middle', most: 150 }); out.push(`<line x1="${at[i]}" x2="${at[i]}" y1="116" y2="1240" stroke="${c}" stroke-width="1.5" stroke-dasharray="3 6" opacity=".55"/>`); });
  let y = 150;
  let n = 0;
  const part = (s) => { out.push(`<rect x="20" y="${y - 20}" width="960" height="30" rx="8" fill="#20255c"/>`); text(34, y + 1, s, { size: 16, c: '#fff', w: 700 }); y += 50; };
  const say = (from, to, s) => { n++; const c = heads[from][2]; const [a, b] = [at[from] + (to > from ? 4 : -4), at[to] + (to > from ? -6 : 6)]; arrow([[a, y], [b, y]], c); const m = (a + b) / 2; number(to > from ? a + 16 : a - 16, y, n, c); text(m + (to > from ? 12 : -12), y - 9, s, { size: 14, c: '#e6e9ff', a: 'middle', most: Math.abs(b - a) - 26 }); y += 42; };
  const note = (i, s) => { text(at[i] + (i > 1 ? -14 : 14), y - 12, s, { size: 14, c: heads[i][2], a: i > 1 ? 'end' : 'start', most: 330 }); y += 26; };
  part('A view is opened');
  say(1, 2, 'open("Poll", ASK …)');
  say(2, 1, 'GROUP ( …, PENDING )');
  note(1, 'draws what does not depend on it');
  say(2, 3, 'perspective.modelQuery');
  say(3, 2, 'rows');
  say(2, 1, 'poke: look again');
  say(1, 2, 'changes(11)');
  say(2, 1, 'something at "Poll"');
  say(1, 2, 'open("Poll", ASK …)');
  say(2, 1, 'GROUP ( RECORD … )');
  say(1, 0, 'patches');
  y += 8;
  part('Somebody else writes');
  say(3, 2, 'link-added, some');
  note(2, 'waits 60 to 200 ms, takes what comes together');
  say(2, 3, 'modelQuery, these ids only');
  say(3, 2, 'rows');
  note(2, 'then on as from step 5');
  y += 8;
  part('A button is pressed');
  say(0, 1, 'fire(handler)');
  say(1, 2, 'act( EMIT … )');
  say(2, 1, 'RECEIPT ( TICKET 1 )');
  note(2, 'and shows it at once, over what the node said');
  say(2, 3, 'perspective.mutate');
  say(3, 2, 'done, or why not');
  say(2, 1, 'LAST ( TICKET 1, OK )');
  note(1, 'now it runs THEN, or ELSE');
  return 1260;
});

// ---- who keeps what ----
draw('state', 'Who keeps what in memory, and until when', () => {
  text(30, 42, 'Who keeps what, and until when', { size: 24, c: '#fff', w: 700 });
  for (const [x, s] of [[44, 'WHO'], [330, 'KEEPS'], [730, 'UNTIL']]) text(x, 78, s, { size: 14, c: '#aeb4e8', w: 700, most: 200 });
  const rows = [
    [TREE, 'The camera', 'plane.ts', ['where I am, what is mounted'], ['the page is closed']],
    [TREE, 'The levels', 'levels.ts', ['how each place is shown,', 'the map worked out from its trees'], ['the trees change;', 'my choices: on the device']],
    [TREE, 'The renderer', 'renderer.tsx', ['one small cell for each', 'element on the screen'], ['the element is gone']],
    [RUST, 'The engine', 'session.rs, one for each view', ['the state of the view (LOCAL),', 'the rows of its questions,', 'what was sent and has no answer'], ['the view is closed;', 'rows: not asked for any more']],
    [AD, 'The space', 'ad4m/space.ts', ['records as trees, answers by', 'question, a numbered log'], ['stays; past 20,000 in all,', 'the longest left goes']],
    [PAST, 'The tab', 'sessionStorage', ['the session of the sign-in'], ['the tab is closed, or it ends']],
    [WE, 'This device', 'localStorage', ['look, panels, my own views, what', 'I allowed, when I was where'], ['I clear it']],
    [AD, 'AD4M', 'the executor', ['everything else: this is the data'], ['somebody deletes it']],
  ];
  let y = 92;
  for (const [c, who, file, keeps, until] of rows) {
    const h = Math.max(58, 24 + Math.max(keeps.length, until.length) * 21);
    out.push(`<rect x="30" y="${y}" width="940" height="${h}" rx="10" fill="${FILL[c]}" stroke="${c}" stroke-width="1.5"/>`);
    text(44, y + 25, who, { size: 17, c: '#fff', w: 700, most: 260 }); text(44, y + 46, file, { size: 14, most: 270 });
    keeps.forEach((l, i) => text(330, y + 26 + i * 21, l, { size: 16, most: 385 }));
    until.forEach((l, i) => text(730, y + 26 + i * 21, l, { size: 16, most: 232 }));
    y += h + 10;
  }
  text(30, y + 22, 'There is no store that all share. What the page forgets it can read again; what is typed and not sent is lost.', { size: 15 });
  return y + 44;
});

// ---- one question in every form ----
draw('bridge', 'One question of a view, in each form it takes on its way to AD4M and back', () => {
  text(30, 42, 'One question, in each form it takes', { size: 24, c: '#fff', w: 700 });
  text(30, 68, 'trees/polls.tree over a place with two polls. Real values, shortened.', { size: 15 });
  let y = 92;
  const steps = [
    [TREE, 'The view', 'trees/polls.tree', ['ASK ( NAME polls, OF ( VALUE Poll ),', '      ORDER ( OBJECT ( ENTRY ( NAME createdAt, VALUE desc ) ) ) )']],
    [RUST, 'The question', 'session.rs', ['open("Poll",', '  ASK ( ORDER ( OBJECT ( ENTRY ( NAME createdAt, VALUE desc ) ) ) ))']],
    [AD, 'The first answer', 'space.ts', ['GROUP ( NAME Poll, OF Poll, CAN <Poll> ( … ), COUNT 2, PENDING )']],
    [AD, 'The model query', 'ask.ts, reader.ts', ['perspective.modelQuery  class_name: work://Poll', '{ "order": [["timestamp","DESC"]], "limit": 1000, …, "count": true }']],
    [AD, 'The rows', 'the executor', ['{ "instances": [ { "id": "work://bench", "status": "open",', '    "question": "A bench under the lime tree?", … }, … ], "totalCount": 2 }']],
    [AD, 'The records', 'space.ts, toTree', ['GROUP ( NAME Poll, …, COUNT 2,', '  RECORD work://bench ( OF Poll, status open,', '    question "A bench under the lime tree?", CAN <work://bench> ), … )']],
    [RUST, 'The patches', 'session.rs, diff', ['["new", 20, { "type": "builtin:we#text", "props": { … }, "kids": [21] }]', '["new", 21, { "text": "A bench under the lime tree?" }]', '["kids", 3, [4, 9, 18]]']],
    [TREE, 'The page', 'renderer.tsx', ['<we-text variant="heading-sm">A bench under the lime tree?</we-text>']],
  ];
  const how = ['the engine reads the view', 'the port: at once', 'the space asks AD4M, once for each question', 'over the reading line', 'each row becomes a tree', 'a poke, changes(11), the same open again', 'one cell for each element'];
  steps.forEach(([c, t, f, lines], i) => {
    number(48, y + 20, i + 1, c); text(72, y + 19, t, { size: 17, c: '#fff', w: 700, most: 165 }); text(72, y + 40, f, { size: 14, most: 165 });
    const h = Math.max(58, code(240, y, 730, lines, c, { size: 14 }));
    if (how[i]) { arrow([[600, y + h + 4], [600, y + h + 40]], steps[i + 1][0]); text(616, y + h + 27, how[i], { size: 14, c: steps[i + 1][0], most: 350 }); }
    y += h + 46;
  });
  return y - 22;
});

for (const [name, svg] of Object.entries(files)) writeFileSync(`${docs}/${name}.svg`, svg);
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium' });
const page = await browser.newPage({ viewport: { width: W + 60, height: 800 } });
let bad = 0;
for (const [name, svg] of Object.entries(files)) {
  for (const font of ['', 'Liberation Sans']) {
    await page.setContent(`<style>body{margin:0}${font ? `svg text:not(.m){font-family:'${font}'}` : ''}</style>${svg}`);
    const wide = await page.evaluate(() => [...document.querySelectorAll('text[data-most]')].filter((t) => t.getComputedTextLength() * 1.1 > Number(t.dataset.most)).map((t) => `${t.textContent} (${Math.round(t.getComputedTextLength())} of ${t.dataset.most})`));
    for (const w of wide) bad++, console.log(`FAIL ${name}, ${font || 'the font here'}: too wide: ${w}`);
  }
  if (process.argv[2]) { mkdirSync(process.argv[2], { recursive: true }); for (const [ground, c] of [['light', '#fff'], ['dark', '#0d1117']]) { await page.setContent(`<body style="margin:0;background:${c}"><img style="width:880px;padding:20px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`); await page.waitForTimeout(100); await page.locator('img').screenshot({ path: `${process.argv[2]}/${name}-${ground}.png` }); } }
}
await browser.close();
console.log(bad ? `${bad} texts are too wide` : 'ok: every text has its place, with a tenth to spare');
process.exit(bad ? 1 : 0);
