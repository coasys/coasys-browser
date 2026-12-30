/**
 * The app for Macs with Apple silicon, put together on any machine but Windows and not signed yet: `mac/finish.sh` does that on a Mac.
 *
 * A release (`COASYS_RELEASE=1`, set by `scripts/release.sh electron-mac`) makes the dmg and the zip on a Mac. It signs with
 * the hardened runtime, and sends the app to Apple to be notarised, when electron-builder's own variables are all set:
 * `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`. With none of them it is not signed.
 */
import linux from '../electron-builder.config.js';
import { fileName, releaseUniverse } from '../electron/universes.js';

const { linux: _, artifactName: __, ...base } = linux;
const beside = (what) => (what.from.startsWith('.executor/') ? { ...what, from: what.from.replace('.executor/', '.executor/mac/') } : what);
const SIGNING = ['CSC_LINK', 'CSC_KEY_PASSWORD', 'APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID'];
const release = Boolean(process.env.COASYS_RELEASE);
const signed = release && SIGNING.every((name) => process.env[name]);
const universe = releaseUniverse(process.env.COASYS_UNIVERSE || 'development');
export default {
  ...base,
  electronDist: process.env.ELECTRON_MAC,
  directories: { output: process.env.COASYS_OUT || 'out-mac' },
  artifactName: `${fileName(universe)}-\${version}-mac-\${arch}.\${ext}`,
  // The same place as on Linux, with the node of this system in it. `executor.json` in the app says which that is.
  files: ['electron/**/*', 'models.json', 'package.json', '!node_modules', { from: 'mac', to: '.', filter: ['executor.json'] }],
  // Not the empty database: it is made by the node it is for, and the one here is of the Linux node.
  extraResources: base.extraResources.filter((what) => !what.from.endsWith('empty.sqlite')).map(beside),
  mac: {
    target: release ? [{ target: 'dmg', arch: 'arm64' }, { target: 'zip', arch: 'arm64' }] : [{ target: 'dir', arch: 'arm64' }],
    // Without the signing variables there is no identity to look for in the keychain.
    ...(signed ? { hardenedRuntime: true, gatekeeperAssess: false, entitlements: 'mac/entitlements.plist', entitlementsInherit: 'mac/entitlements.plist', notarize: true } : { identity: null }),
    category: 'public.app-category.social-networking', darkModeSupport: true,
    extendInfo: {
      NSCameraUsageDescription: 'So that others see you in a call, when you switch your camera on.',
      NSMicrophoneUsageDescription: 'So that others hear you in a call, and for what you dictate.',
      NSScreenCaptureUsageDescription: 'So that you can show your screen or a window in a call.',
      NSAudioCaptureUsageDescription: 'So that others hear the sound of what you show in a call.',
      NSLocalNetworkUsageDescription: 'So that your node reaches other people and AI servers in the same network directly.',
    },
  },
};
