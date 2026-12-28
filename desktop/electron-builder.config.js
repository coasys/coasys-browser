/** One file for Linux. The page and the executor are beside the program, not in its archive: the one is served, the other run. */
export default {
  appId: 'org.coasys.browser.dev',
  productName: 'Coasys Browser',
  directories: { output: 'out' },
  publish: null,
  npmRebuild: false,
  files: ['electron/**/*', 'executor.json', 'models.json', 'package.json', '!node_modules'],
  extraResources: [{ from: '../web/dist', to: 'page' }, { from: '.identity', to: 'identity' }, { from: '.executor/ad4m-executor', to: 'ad4m-executor' }, { from: '.executor/ad4m-custody', to: 'ad4m-custody' }, { from: '.executor/empty.sqlite', to: 'empty.sqlite' }, { from: 'build/icon.png', to: 'icon.png' }, { from: '../NOTICE.md', to: 'NOTICE.md' }],
  electronLanguages: ['en-US', 'de'],
  icon: 'build/icon.png',
  artifactName: 'Coasys-Browser-${version}-x86_64.${ext}',
  linux: { target: ['AppImage'], category: 'Network', executableName: 'coasys-browser', syncDesktopName: true },
};
