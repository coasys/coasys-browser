# AI setup

Settings > AI & connections mounts WE's aiSection through web/src/ai/mount.tsx. The schema, ModelAdminStore, defaults, validation, wording and AD4M model administration adapter remain WE source. The Connected apps card stays in the area, as WE AppSettingsPanel.schema.ts groups ai, connections and bots there.

The Settings dependency is merged from feat/settings-we at 65fc28fae. Only Sheet.ai() is changed relative to that branch. It uses the sheet view lifecycle to dispose on navigation, redraw or close, including imports that finish after disposal.

NodeSource lends its existing authenticated RPC through the SDK AIClient and a narrow ApiClient subclass. There is no second connection and no token lookup or storage. NodeSource's event watch includes AI subscriptions alongside its original interests and restores them on reconnect. Access comes from the executor's caller role and grants. Unknown grants become an empty capability list. Local-install controls require the verified credential operator source, not a loopback URL.

The mount is TSX and is covered by pnpm typecheck. Renderer/reactivity use published declaration outputs; schema and backend use source path mappings. we-shell.d.ts declares only the consumed ModelAdminStore and template bag factory boundary because their upstream declaration graph pulls missing generated view/seed bundles. It uses unknown, not any; no ts-ignore is used.

The production ai-setup.html entry and Vite input are removed. A standalone bootstrap remains under web/test/ for reference captures only. Run scripts/check-ai.cjs for base and isolated schema screenshots; run scripts/check-ai-settings.cjs for the integrated Settings area, external form and navigation disposal. Both use a mock SDK client with empty lists and test hardware. The comparison harness renders WE's original aiSection with the same mock, operator facts, Glow theme and viewport; only its brand is WE. API-key fields remain empty.

## Real executor test-mode attempt
The latest darwin arm64 executor asset was downloaded from coasys/ad4m v0.13.1-staging.33. Its published SHA-256 verified and --help ran successfully. No source build was attempted.

A new mktemp home was initialized with init --universe local --data-path. The release ran with --insecure-no-admin-credential --run-holochain false --localhost true, dedicated RPC/TLS ports, MCP and the dapp server disabled, --sfu-bind-addr 127.0.0.1, and isolated HOME, local-AI and log directories. Local-AI autostart was disabled. The listener was confirmed on 127.0.0.1:24671. No admin credential, account, passphrase or real AI key was supplied.

The test stopped at the browser entry, as requested. Opening the normal browser entry with an empty token left the button at Connect AD4M, no connected node and no executor WebSocket. The source in ad4m/door.ts guards the entry with from?.token, so the empty-token test mode never calls join. The failure screenshot is empty-token-entry.png. Do not treat the mock-backed Local AI and endpoint screenshots as real-executor evidence.

No mock endpoint server was started after this blocker. Real Local AI status, a local model entry, external endpoint/model persistence and sign-in with a real credential remain untested. The executor and preview server were stopped and the disposable executor home was moved to the trash. Keep the PR draft. Nico or Josh decides the next entry-path change.
