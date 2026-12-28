/** What is another way on macOS: the menu, what closing a window means, and what the system asks before a camera, a microphone. */
import { dialog, shell, systemPreferences } from 'electron';

export const MAC = process.platform === 'darwin';

/** The menu bar of the system. `window()` is the browser's: reloading must not reach the window of the identity, which has a step in it. */
export const macMenu = (window) => [
  { role: 'appMenu' },
  { role: 'fileMenu' },
  { role: 'editMenu' },
  { label: 'View', submenu: [
    { label: 'Reload', accelerator: 'Cmd+R', click: () => window()?.webContents.reload() },
    { label: 'Developer Tools', accelerator: 'Alt+Cmd+I', click: () => window()?.webContents.toggleDevTools() },
    { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' },
  ] },
  { role: 'windowMenu' },
];

const DEVICES = { video: ['camera', 'Privacy_Camera'], audio: ['microphone', 'Privacy_Microphone'] };
/** Whether the system gives the page these devices (`video`, `audio`). It asks once; after a no only its settings help, so they are offered. */
export async function devices(kinds = [], window) {
  if (!MAC) return true;
  for (const [device, pane] of kinds.map((k) => DEVICES[k]).filter(Boolean)) {
    if (await systemPreferences.askForMediaAccess(device)) continue;
    const box = { type: 'info', message: `macOS does not give Coasys Browser the ${device}`, detail: `Allow it in System Settings, Privacy & Security, ${device === 'camera' ? 'Camera' : 'Microphone'}. Then quit this app and open it again.`, buttons: ['Open System Settings', 'Not now'], defaultId: 0, cancelId: 1 };
    void (window && !window.isDestroyed() ? dialog.showMessageBox(window, box) : dialog.showMessageBox(box)).then(({ response }) => response === 0 && shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${pane}`));
    return false;
  }
  return true;
}
