/** All the page gets of this program: the node it carries, and how to reach it. See `web/src/machine/host.ts`. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('coasysHost', {
  /** `{ phase, words, lines, first, access, facts }`. `access` is the address of the node and the key to it, for this start. */
  state: () => ipcRenderer.invoke('state'),
  onState: (f) => void ipcRenderer.on('state', (_e, s) => f(s)),
  lines: (many) => ipcRenderer.invoke('lines', many),
  start: () => ipcRenderer.invoke('start'),
  stop: () => ipcRenderer.invoke('stop'),
  restart: () => ipcRenderer.invoke('restart'),
  openFolder: () => ipcRenderer.invoke('folder'),
});
