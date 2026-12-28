# AI setup

Settings > AI & connections mounts WE's aiSection through web/src/ai/mount.tsx. The schema, ModelAdminStore, defaults, validation, wording and AD4M model administration adapter remain WE source. The Connected apps card stays in the area, as WE AppSettingsPanel.schema.ts groups ai, connections and bots there.

The Settings dependency is merged from feat/settings-we at 65fc28fae. Only Sheet.ai() is changed relative to that branch. It uses the sheet view lifecycle to dispose on navigation, redraw or close, including imports that finish after disposal.

NodeSource lends its existing authenticated RPC through the SDK AIClient and a narrow ApiClient subclass. There is no second connection and no token lookup or storage. NodeSource's event watch includes AI subscriptions alongside its original interests and restores them on reconnect. Access comes from the executor's caller role and grants. Unknown grants become an empty capability list. Local-install controls require the verified credential operator source, not a loopback URL.

The mount is TSX and is covered by pnpm typecheck. Renderer/reactivity use published declaration outputs; schema and backend use source path mappings. we-shell.d.ts declares only the consumed ModelAdminStore and template bag factory boundary because their upstream declaration graph pulls missing generated view/seed bundles. It uses unknown, not any; no ts-ignore is used.

The production ai-setup.html entry and Vite input are removed. A standalone bootstrap remains under web/test/ for reference captures only. Run scripts/check-ai.cjs for base and isolated schema screenshots; run scripts/check-ai-settings.cjs for the integrated Settings area, external form and navigation disposal. Both use a mock SDK client with empty lists and test hardware. The comparison harness renders WE's original aiSection with the same mock, operator facts, Glow theme and viewport; only its brand is WE. API-key fields remain empty.

## Real executor blocker
The latest darwin arm64 executor asset was downloaded from coasys/ad4m v0.13.1-staging.33. Its published SHA-256 verified and --help ran successfully. No source build was attempted. The standing human-only secrets rule prohibits this agent from provisioning the random admin credential required by the requested test. No executor was initialized or started, no executor home was created, and no existing node was touched. A human must provision and start an isolated throwaway node and perform credential entry outside agent messages/tools. Endpoint/model persistence and real Local AI status remain unverified. Keep the PR draft until that test runs.
