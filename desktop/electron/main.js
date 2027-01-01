/**
 * Coasys Browser as a program: the page of `web/`, and a node of its own that runs while the window is open.
 *
 * The page is served from the package at `coasys-browser://app/`, with the content policy of the web build. It has no Node
 * and no way out: it stays where it is, and links go to the browser of the system.
 */
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, Menu, net, powerMonitor, protocol, safeStorage, session, shell } from 'electron';

import { freeAt, LITTLE, size } from './care.js';
import { bring, logs as saveLogs, save } from './copy.js';
import { asideName, ownFolder, setAside, wishAside } from './folder.js';
import { ask } from './line.js';
import { keyringOnBus, passphrase } from './key.js';
import { devices, MAC, macMenu } from './mac.js';
import { Models } from './models.js';
import { Node } from './node.js';
import { createIdentity, IDENTITY_PAGE, IDENTITY_SCHEME, identityFile, isIdentityPage } from './we/identityWindow.js';
import { runningUniverse, universe } from './universes.js';
import { handleFromWindow } from './we/ipcSender.js';

const HERE = import.meta.dirname;
const packed = (name, else_) => (app.isPackaged ? path.join(process.resourcesPath, name) : path.join(HERE, '..', else_));
const PAGE = packed('page', '../web/dist');
const EXECUTOR = packed('ad4m-executor', '.executor/ad4m-executor');
const pack = JSON.parse(readFileSync(path.join(HERE, '..', 'package.json'), 'utf8'));
/** A release brings the executor of its own version (`executorVersion`, written when it is packed): that one is not the one of `executor.json`. */
const { commit, version: pinned } = JSON.parse(readFileSync(path.join(HERE, '..', 'executor.json'), 'utf8'));
const version = pack.executorVersion ?? pinned;
/**
 * Where neighbourhoods are looked for. A packaged app has the universe it was built for, and the environment can not change it.
 * From source it is `COASYS_BROWSER_UNIVERSE`, or `development`; `local` is for tests: nothing leaves the machine.
 */
const UNIVERSE = runningUniverse({ packaged: app.isPackaged, stamped: pack.universe, env: process.env });
/** For checks: an identity store on this machine. Only in the universe `local`. */
const extra = UNIVERSE === 'local' && process.env.COASYS_BROWSER_STORE ? { AD4M_IDENTITY_STORE_URL: process.env.COASYS_BROWSER_STORE.split(' ')[0], AD4M_IDENTITY_STORE_KEYS: process.env.COASYS_BROWSER_STORE.split(' ')[1] } : {};
const ORIGIN = 'coasys-browser://app';
const ours = (url) => url === ORIGIN || url.startsWith(`${ORIGIN}/`);

// Somebody logged out: their folder is set aside before anything in it is opened.
const { failed: notAside } = setAside(UNIVERSE);
let folder;
try {
  folder = ownFolder(UNIVERSE);
} catch (e) {
  dialog.showErrorBox('Coasys Browser can not start', e.message);
  app.exit(1);
  throw e;
}
// The name keys the system keyring's entry for `safeStorage` (`key.js`). Development keeps the name of v0.2.0-dev.1, whose installs
// have their passphrase sealed under it; staging and production have a keyring entry of their own.
app.setName(UNIVERSE === 'development' || UNIVERSE === 'local' ? 'Coasys Browser' : universe(UNIVERSE).product);
app.setPath('userData', folder.window);
app.setPath('sessionData', folder.window);
if (process.platform === 'linux' && !app.commandLine.hasSwitch('password-store') && keyringOnBus()) app.commandLine.appendSwitch('password-store', 'gnome-libsecret');
protocol.registerSchemesAsPrivileged([{ scheme: 'coasys-browser', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }, { scheme: IDENTITY_SCHEME, privileges: { standard: true, secure: true } }]);
if (!app.requestSingleInstanceLock()) app.exit(0);

let win;
let how = '';
const node = new Node({
  folder, bin: EXECUTOR, empty: packed('empty.sqlite', '.executor/empty.sqlite'), keeper: packed('ad4m-custody', '.executor/ad4m-custody'), version, commit, universe: UNIVERSE, extra,
  secret: () => { const p = passphrase(folder.key, safeStorage); how = p.how; return p; },
  tell: () => tell(),
  browse: (url) => outside(url),
});
const models = new Models({ list: JSON.parse(readFileSync(path.join(HERE, '..', 'models.json'), 'utf8')).models, node, get: (url, how) => net.fetch(url, how), tell: () => tell() });
const tell = () => win && !win.isDestroyed() && win.webContents.send('state', state());
const state = () => ({
  ...node.state, access: node.access, person, was, model: models.now, note: low,
  facts: { browser: app.getVersion(), executor: node.version?.ad4mExecutorVersion ?? '', commit, universe: UNIVERSE, folder: folder.root, key: how },
});

// ---- the person: what the keeper of the master key says in public, and its window ----

/** The public profile of the identity this computer is about to join, as it is before: with joining, this computer publishes its own over it. */
let was = null;
async function remember(screen) {
  if (!['restore-devices', 'device-match'].includes(screen?.screen) || !screen.did || was?.did === screen.did) return;
  const links = (await ask(node.access, 'agent.byDid', { did: screen.did }, 15_000).catch(() => null))?.perspective?.links;
  was = { did: screen.did, links: (links ?? []).map((l) => ({ source: l.data.source, predicate: l.data.predicate ?? '', target: l.data.target })) };
}
/** `null` while it is not known. No word, passphrase or key is ever in it. */
let person = null;
const identity = createIdentity({ custody: node.custody, openWindow: identityWindow });
async function look() {
  try {
    person = await identity.publicState();
    // The key of an identity this computer left: deleted once the log says that it left.
    if (person.masterLeft) await identity.forgetUnlinked().catch(() => {}), (person = await identity.publicState());
  } catch {
    person = null;
  }
  tell();
}
node.onKeeper = (on) => { if (on) return void look(); identity.window()?.destroy(); person = null; };

let quietSession;
/** Its own session in memory, its own scheme and preload. Nothing of the browser is in it, and nothing in it goes to the browser. */
function identityWindow({ onClosed }) {
  if (!quietSession) {
    quietSession = session.fromPartition('identity');
    const dir = packed('identity', '.identity');
    quietSession.protocol.handle(IDENTITY_SCHEME, async (request) => {
      const file = identityFile(request.url, dir);
      const body = file && (await readFile(file).catch(() => null));
      return body ? new Response(body, { headers: { 'Content-Type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' } }) : new Response('Not found', { status: 404 });
    });
    const may = (what) => what === 'clipboard-sanitized-write';
    quietSession.setPermissionRequestHandler((_c, what, answer) => answer(may(what)));
    quietSession.setPermissionCheckHandler((_c, what) => may(what));
  }
  const box = new BrowserWindow({
    title: 'Coasys Browser: your ID', icon: packed('icon.png', 'build/icon.png'), width: 520, height: 720, center: true, parent: win, backgroundColor: '#131533',
    webPreferences: { preload: path.join(HERE, 'we', 'identityPreload.cjs'), session: quietSession, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, spellcheck: false, devTools: !app.isPackaged },
  });
  if (!MAC) box.removeMenu();
  box.on('page-title-updated', (e) => e.preventDefault());
  const stay = (e) => isIdentityPage(e.url) || e.preventDefault();
  box.webContents.on('will-navigate', stay);
  box.webContents.on('will-redirect', stay);
  box.webContents.on('will-attach-webview', (e) => e.preventDefault());
  box.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  box.on('closed', onClosed);
  void box.loadURL(IDENTITY_PAGE);
  return box;
}

/** Said while there is little room on the disk. */
let low = '';
const watchRoom = () => {
  const free = freeAt(folder.root);
  const now = free < LITTLE ? `The disk is nearly full: ${size(free)} are free. A model can not be downloaded, and the node stops writing when nothing is left.` : '';
  if (now !== low) (low = now), tell();
};

// ---- the page ----

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm', svg: 'image/svg+xml', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', png: 'image/png', jpg: 'image/jpeg', json: 'application/json' };
async function serve(request) {
  const none = new Response('Not found', { status: 404 });
  if (!ours(request.url) || request.method !== 'GET') return none;
  let name;
  try {
    name = decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return none;
  }
  const file = path.join(PAGE, name === '/' ? 'index.html' : name);
  if (!file.startsWith(PAGE + path.sep)) return none;
  try {
    return new Response(await readFile(file), { headers: { 'Content-Type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'Content-Security-Policy': policy, 'X-Content-Type-Options': 'nosniff' } });
  } catch {
    return none;
  }
}
/** The one of `index.html`, and that no other page may hold this one in a frame: that can be said in a header only. */
const policy = existsSync(path.join(PAGE, 'index.html')) ? `${/Content-Security-Policy" content="([^"]*)"/.exec(readFileSync(path.join(PAGE, 'index.html'), 'utf8'))[1]}; frame-ancestors 'none'` : "default-src 'none'";

const outside = (url) => {
  try {
    if (['http:', 'https:', 'mailto:'].includes(new URL(url).protocol)) void shell.openExternal(url);
  } catch { /* not an address */ }
};

/** Once: what the page is served from, and what it may ask the system for. */
function prepare() {
  const own = session.defaultSession;
  own.protocol.handle('coasys-browser', serve);
  // Camera, microphone and screen for calls, and the clipboard to give an address away: for this page, and no frame in it.
  const may = (what, url) => ['media', 'display-capture', 'clipboard-sanitized-write', 'fullscreen'].includes(what) && ours(String(url ?? ''));
  own.setPermissionRequestHandler(async (_c, what, answer, d) => answer(d.isMainFrame !== false && may(what, d.securityOrigin || d.requestingUrl) && (what !== 'media' || (await devices(d.mediaTypes, win).catch(() => false)))));
  own.setPermissionCheckHandler((_c, what, from) => may(what, from));
  own.setDisplayMediaRequestHandler(async (request, answer) => {
    if (!request.frame || !ours(request.frame.url)) return answer({});
    // Under Wayland the system asks in between, and there is one answer.
    const all = await desktopCapturer.getSources({ types: ['screen', 'window'] }).catch(() => []);
    if (all.length < 2) return answer(all[0] ? { video: all[0] } : {});
    const list = all.slice(0, 10);
    const { response } = await dialog.showMessageBox(win, { message: 'What do you want to show?', buttons: [...list.map((s) => s.name.slice(0, 60)), 'Nothing'], cancelId: list.length });
    answer(list[response] ? { video: list[response] } : {});
  }, { useSystemPicker: true });
}

function open() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 380, minHeight: 500, show: false, title: 'Coasys Browser', backgroundColor: '#10132f', autoHideMenuBar: true,
    icon: packed('icon.png', 'build/icon.png'),
    webPreferences: { preload: path.join(HERE, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, webviewTag: false, spellcheck: false },
  });
  const page = win.webContents;
  page.setWindowOpenHandler(({ url }) => (outside(url), { action: 'deny' }));
  const stay = (e) => {
    if (!e.isMainFrame || ours(e.url)) return;
    e.preventDefault();
    outside(e.url);
  };
  page.on('will-frame-navigate', stay);
  page.on('will-redirect', stay);
  page.on('will-attach-webview', (e) => e.preventDefault());
  win.once('ready-to-show', () => win.show());
  // Closed by hand is the same as quitting, with the same question. On a Mac the app stays, with its node, until it is quit.
  win.on('close', (e) => { if (ending || leaving) return; e.preventDefault(); if (MAC) void closeOnly(); else app.quit(); });
  win.on('closed', () => { win = undefined; held = ''; });
  // What another device did meanwhile is read when somebody comes back.
  win.on('focus', () => node.custody() && !identity.window() && void look());
  void win.loadURL(`${ORIGIN}/`);
}

// ---- what the page may ask ----

const answer = (channel, f) => handleFromWindow(ipcMain, () => win, ours, channel, (_e, ...args) => f(...args));
/** What goes wrong is in the state: the page hears it there. */
const quietly = (f) => () => f().then(() => {}, () => {});
answer('state', state);
answer('lines', (many) => node.lines(Math.min(2000, Number(many) || 200)));
answer('load', () => node.load());
answer('start', quietly(node.start));
answer('stop', quietly(node.stop));
answer('restart', quietly(node.restart));
answer('folder', () => shell.openPath(folder.root));
/** What goes wrong here is said where it was asked for. */
const told = (f) => async (...args) => { try { return { ok: await f(...args) }; } catch (e) { return { no: String(e.message ?? e) }; } };
answer('person', () => look());
answer('step', told(async (step) => { const how = await identity.open(step); await look(); return how; }));
/** Where something is written to or read from is chosen by the person, in the window of the system. */
answer('file', async (how, name) => {
  if (how === 'open') return (await dialog.showOpenDialog(win, { properties: ['openFile'] })).filePaths[0] ?? '';
  return (await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), path.basename(String(name))) })).filePath ?? '';
});
const ownPath = (file) => { const at = path.resolve(String(file ?? '')); if (!path.isAbsolute(String(file ?? '')) || at === folder.root || at.startsWith(folder.root + path.sep)) throw new Error('Choose a place outside the folder of this app'); return at; };
/** Off while `work` runs, and on again: a folder that is written to can not be copied. */
const still = async (work) => { const on = node.state.phase === 'running'; await node.stop(); try { return await work(); } finally { if (on) await node.start().catch(() => {}); } };
answer('save-logs', told((file) => saveLogs(folder.root, ownPath(file))));
answer('save-copy', told((file, password) => { if (String(password).length < 12) throw new Error('Take a password of at least 12 characters: who has the file and the password is you'); const at = ownPath(file); return still(() => save(folder.root, at, String(password), passphrase(folder.key, safeStorage).passphrase)); }));
answer('bring-copy', told(async (file, password) => {
  const at = ownPath(file);
  await still(() => bring(folder.root, at, String(password)));
  // The passphrase in it is sealed for another keyring, or stands there as it is: see `key.js`.
  again();
}));
answer('choices', async () => models.choices((await ask(node.access, 'ai.localStatus')).storageDir));
answer('use-model', told((id, others) => models.use(String(id ?? ''), (others ?? []).map(String))));
answer('stop-model', () => models.stop());
answer('holding', (what) => void (held = String(what ?? '')));
/** When the person said yes to logging out. */
let loggedOut;
let asking = false;
/** Takes nothing from the page. */
answer('log-out', async () => {
  if (asking || leaving) return;
  asking = true;
  try {
    const when = new Date();
    const hosting = node.state.phase === 'running' && (await ask(node.access, 'user.multiUserEnabled', {}, 1500).catch(() => false)) === true;
    const what = [
      'Coasys Browser starts again and asks for a Coasys ID.',
      `\nEverything of the present one (spaces, keys, settings, downloaded models) is set aside on this computer, not deleted, in this folder:\n${asideName(folder.root, when)}`,
      ...(held || hosting || identity.window() ? [''] : []),
      ...(held ? ['You leave the call.'] : []),
      ...(hosting ? ['Hosting ends: the people who have their agent here can not reach it any more.'] : []),
      ...(identity.window() ? ['The step in the window of your ID is given up.'] : []),
    ];
    if (!(await sure('Log out?', what, 'Log out'))) return;
    loggedOut = when;
    again();
  } finally {
    asking = false;
  }
});
const again = () => { app.relaunch(process.env.APPIMAGE ? { execPath: process.env.APPIMAGE, args: process.argv.slice(1) } : {}); leaving = true; app.quit(); };
/** The four calls of the identity window, for that window only. */
for (const [channel, f] of [['start', () => identity.start()], ['step', async (input) => { const s = await identity.step(input); await remember(s); if (input?.kind === 'wait-email-check') identity.window()?.focus(); return s; }], ['cancel', () => identity.cancel()], ['finish', () => identity.finish()]]) handleFromWindow(ipcMain, () => identity.window(), isIdentityPage, `identity-flow-${channel}`, (_e, ...args) => f(...args));

// ---- from the first to the last ----

const come = () => (win ? (win.isMinimized() && win.restore(), win.focus()) : ready && !ending && open());
let ready = false;
app.on('second-instance', come);
app.on('activate', come);
// The system shuts down or the person logs out: asking or waiting would stop that. The node ends when its pipe closes.
let shutdown = false;
app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate(MAC ? macMenu(() => win) : [{ role: 'editMenu' }, { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'quit' }] }]));
  if (MAC) powerMonitor.on('shutdown', () => { shutdown = true; });
  prepare();
  open();
  ready = true;
  if (notAside) void dialog.showMessageBox(win, { type: 'warning', message: 'You are not logged out', detail: `${notAside}\n\nNothing was changed.` });
  watchRoom();
  setInterval(watchRoom, 30_000);
  node.start().catch((e) => console.error(e.message));
});
app.on('window-all-closed', () => MAC || app.quit());
let ending = false;
/** Said yes to, or not to be asked. And what the page says is going on in it. */
let leaving = false;
let held = '';
/** What would be cut off with the window, in a sentence each. */
const inWindow = () => [held, identity.window() && 'The window of your ID is open. The step in it is given up.'].filter(Boolean);
/** And with the program. */
async function goingOn() {
  const out = inWindow();
  if (node.state.phase === 'starting' && node.state.first) out.push('Your agent is being made.');
  if (models.now.phase) out.push('A model is being downloaded. What is here already is kept, and the download goes on when you ask for it again.');
  else if (node.state.phase === 'running' && (await ask(node.access, 'ai.localStatus', {}, 1500).catch(() => null))?.installing) out.push('A model is being downloaded. What is here already is kept, and the download goes on when you ask for it again.');
  return out;
}
const sure = async (message, what, yes) => {
  const box = { type: 'question', message, detail: what.join('\n'), buttons: [yes, 'Stay'], defaultId: 1, cancelId: 1 };
  return (await (win && !win.isDestroyed() ? dialog.showMessageBox(win, box) : dialog.showMessageBox(box))).response === 0;
};
async function closeOnly() {
  const what = inWindow();
  if (what.length && !(await sure('Close the window?', what, 'Close'))) return;
  identity.window()?.destroy();
  win?.destroy();
}
app.on('before-quit', (e) => {
  if (ending || shutdown) return;
  e.preventDefault();
  if (!leaving) return void goingOn().then(async (what) => {
    if (what.length && (MAC || (win && !win.isDestroyed())) && !(await sure('Quit Coasys Browser?', what, 'Quit'))) return;
    leaving = true;
    app.quit();
  });
  ending = true;
  win?.hide();
  identity.window()?.destroy();
  models.stop();
  // The wish to set the folder aside is written only once nothing uses the folder any more.
  void node.end()
    .then(() => loggedOut && wishAside(folder, loggedOut))
    .catch((e) => loggedOut && dialog.showErrorBox('You are not logged out', `${e.message}\n\nNothing was changed.`))
    .then(() => app.exit(0));
});
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { leaving = true; app.quit(); });
