/**
 * Coasys Browser as a program: the page of `web/`, and a node of its own that runs while the window is open.
 *
 * The page is served from the package at `coasys-browser://app/`, with the content policy of the web build. It has no Node
 * and no way out: it stays where it is, and links go to the browser of the system.
 */
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, Menu, protocol, safeStorage, session, shell } from 'electron';

import { ownFolder } from './folder.js';
import { keyringOnBus, passphrase } from './key.js';
import { Node } from './node.js';
import { handleFromWindow } from './we/ipcSender.js';

const HERE = import.meta.dirname;
const packed = (name, else_) => (app.isPackaged ? path.join(process.resourcesPath, name) : path.join(HERE, '..', else_));
const PAGE = packed('page', '../web/dist');
const EXECUTOR = packed('ad4m-executor', '.executor/ad4m-executor');
const { commit } = JSON.parse(readFileSync(path.join(HERE, '..', 'executor.json'), 'utf8'));
/** Where neighbourhoods are looked for. `local` is for tests: nothing leaves the machine. */
const UNIVERSE = process.env.COASYS_BROWSER_UNIVERSE === 'local' ? 'local' : 'development';
const ORIGIN = 'coasys-browser://app';
const ours = (url) => url === ORIGIN || url.startsWith(`${ORIGIN}/`);

let folder;
try {
  folder = ownFolder(UNIVERSE);
} catch (e) {
  dialog.showErrorBox('Coasys Browser can not start', e.message);
  app.exit(1);
  throw e;
}
app.setName('Coasys Browser');
app.setPath('userData', folder.window);
app.setPath('sessionData', folder.window);
if (process.platform === 'linux' && !app.commandLine.hasSwitch('password-store') && keyringOnBus()) app.commandLine.appendSwitch('password-store', 'gnome-libsecret');
protocol.registerSchemesAsPrivileged([{ scheme: 'coasys-browser', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.exit(0);

let win;
let how = '';
const node = new Node({
  folder, bin: EXECUTOR, universe: UNIVERSE,
  secret: () => { const p = passphrase(folder.key, safeStorage); how = p.how; return p; },
  tell: () => win && !win.isDestroyed() && win.webContents.send('state', state()),
});
const state = () => ({
  ...node.state, access: node.access,
  facts: { browser: app.getVersion(), executor: node.version?.ad4mExecutorVersion ?? '', commit, universe: UNIVERSE, folder: folder.root, key: how },
});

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

function open() {
  const own = session.defaultSession;
  own.protocol.handle('coasys-browser', serve);
  // Camera, microphone and screen for calls, and the clipboard to give an address away: for this page, and no frame in it.
  const may = (what, url) => ['media', 'display-capture', 'clipboard-sanitized-write', 'fullscreen'].includes(what) && ours(String(url ?? ''));
  own.setPermissionRequestHandler((_c, what, answer, d) => answer(d.isMainFrame !== false && may(what, d.securityOrigin || d.requestingUrl)));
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

  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 380, minHeight: 500, show: false, title: 'Coasys Browser', backgroundColor: '#1b1a17', autoHideMenuBar: true,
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
  win.on('closed', () => { win = undefined; });
  void win.loadURL(`${ORIGIN}/`);
}

// ---- what the page may ask ----

const answer = (channel, f) => handleFromWindow(ipcMain, () => win, ours, channel, (_e, ...args) => f(...args));
/** What goes wrong is in the state: the page hears it there. */
const quietly = (f) => () => f().then(() => {}, () => {});
answer('state', state);
answer('lines', (many) => node.lines(Math.min(2000, Number(many) || 200)));
answer('start', quietly(node.start));
answer('stop', quietly(node.stop));
answer('restart', quietly(node.restart));
answer('folder', () => shell.openPath(folder.root));

// ---- from the first to the last ----

app.on('second-instance', () => win && (win.isMinimized() && win.restore(), win.focus()));
app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'editMenu' }, { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'quit' }] }]));
  open();
  node.start().catch((e) => console.error(e.message));
});
app.on('window-all-closed', () => app.quit());
let ending = false;
app.on('before-quit', (e) => {
  if (ending) return;
  e.preventDefault();
  ending = true;
  win?.hide();
  void node.end().catch(() => {}).then(() => app.exit(0));
});
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => app.quit());
