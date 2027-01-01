/** All the page gets of this program: the node it carries, and how to reach it. See `web/src/machine/host.ts`. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('coasysHost', {
  /** `{ phase, words, lines, first, access, facts }`. `access` is the address of the node and the key to it, for this start. */
  state: () => ipcRenderer.invoke('state'),
  onState: (f) => void ipcRenderer.on('state', (_e, s) => f(s)),
  lines: (many) => ipcRenderer.invoke('lines', many),
  /** What the node takes of this machine now. */
  load: () => ipcRenderer.invoke('load'),
  start: () => ipcRenderer.invoke('start'),
  stop: () => ipcRenderer.invoke('stop'),
  restart: () => ipcRenderer.invoke('restart'),
  openFolder: () => ipcRenderer.invoke('folder'),
  /** The person: reads again what is public of them, and opens the identity window on a step. How it ended comes back, and nothing of what was in it. */
  person: () => ipcRenderer.invoke('person'),
  step: (step) => ipcRenderer.invoke('step', step),
  /** The person chooses a file in the window of the system: `open` or `save`. */
  file: (how, name) => ipcRenderer.invoke('file', how, name),
  saveLogs: (file) => ipcRenderer.invoke('save-logs', file),
  saveCopy: (file, password) => ipcRenderer.invoke('save-copy', file, password),
  bringCopy: (file, password) => ipcRenderer.invoke('bring-copy', file, password),
  /** Models for writing: which there are, have one fetched and used (beside those for `others`), and stop that. How far it is stands in the state. */
  choices: () => ipcRenderer.invoke('choices'),
  useModel: (id, others) => ipcRenderer.invoke('use-model', id, others),
  stopModel: () => ipcRenderer.invoke('stop-model'),
  /** Asks, and on yes sets everything of this agent aside and starts the program again (`main.js`). */
  logOut: () => ipcRenderer.invoke('log-out'),
  /** What is going on in the page that quitting would cut off. */
  holding: (what) => ipcRenderer.invoke('holding', what),
});
