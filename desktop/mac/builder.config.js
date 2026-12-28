/** The app for Macs with Apple silicon, put together on any machine but Windows and not signed yet: `mac/finish.sh` does that on a Mac. */
import linux from '../electron-builder.config.js';

const { linux: _, artifactName: __, ...base } = linux;
const beside = (what) => (what.from.startsWith('.executor/') ? { ...what, from: what.from.replace('.executor/', '.executor/mac/') } : what);
export default {
  ...base,
  electronDist: process.env.ELECTRON_MAC,
  directories: { output: 'out-mac' },
  // The same place as on Linux, with the node of this system in it. `executor.json` in the app says which that is.
  files: ['electron/**/*', 'models.json', 'package.json', '!node_modules', { from: 'mac', to: '.', filter: ['executor.json'] }],
  // Not the empty database: it is made by the node it is for, and the one here is of the Linux node.
  extraResources: base.extraResources.filter((what) => !what.from.endsWith('empty.sqlite')).map(beside),
  mac: {
    target: [{ target: 'dir', arch: 'arm64' }], identity: null, category: 'public.app-category.social-networking', darkModeSupport: true,
    extendInfo: {
      NSCameraUsageDescription: 'So that others see you in a call, when you switch your camera on.',
      NSMicrophoneUsageDescription: 'So that others hear you in a call, and for what you dictate.',
      NSScreenCaptureUsageDescription: 'So that you can show your screen or a window in a call.',
      NSAudioCaptureUsageDescription: 'So that others hear the sound of what you show in a call.',
      NSLocalNetworkUsageDescription: 'So that your node reaches other people and AI servers in the same network directly.',
    },
  },
};
