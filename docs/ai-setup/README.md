# Tree-based AI setup

Nico decided on 2026-12-28: do not add the WE JSON renderer for AI; translate the view to trees.

Settings > AI & connections mounts trees/node/ai-setup.tree through the existing host.mount engine path. Sheet.ai() is the only changed Settings method relative to origin/feat/settings-we. No plane, levels, map, main, world or bar tree file was edited in this round.

The tree follows fetched WE origin/dev 9f8a2f31a: appSettings/ai.ts determines Models, Where models run and Prompts apps use; AiSettings.schema.ts provides setup choices and local/server content. The engine renders connected-apps.tree below it. The sheet checks permissions and asks for confirmation. Pure WE status-formatting and draft-validation helpers are reused in node/own.ts. No RenderSchema, ModelAdminStore, template bag, WhileDrawn or @we-ai alias remains in the AI production path.

## Port boundary

NodeSource exposes a view-only AiSetup singleton at AiSetup/-. Its settings JSON is a public whitelist: models, defaults, endpoint health, prompts, device/plan/progress strings, permissions, pending state and errors. The synthetic noun is not another navigation row. Endpoint keys never enter it. Deeds and executor methods belong to node/source.ts, node/own.ts and node/description.ts.

The tree calls only page.go with a native deed request. Sheet.ai() resolves that request against the current CAN. Secrets and consent are handled by the existing native hands. The endpoint key parameter is SECRET with guard secret; it is not view/local state. Save returns true, not the RPC payload, and masks the submitted key across all failure paths. Empty key keeps the stored key; explicit removal clears it. Moving a bound-key URL requires a replacement key. Local removal keeps downloads unless explicitly selected.

## Reproduce the translation

Do not import the WE working tree: it differs from fetched dev. Fetch that checkout, then archive packages/templates/shell/src from origin/dev into a scratch directory. Add a scratch package.json containing type=module and a node_modules symlink to the existing isolated .we/packages/templates/shell/node_modules. Neither original checkout is changed.

Run WE_AI_SOURCE=<absolute archived shell src> .we/packages/templates/cartridges/node_modules/.bin/tsx scripts/port.mts --ai.

The command writes two drafts and their reports under .openclaw/ai-port, then writes the live tree. The schema source fingerprint is 8dc55cd0ccd44f303e8e918eae7d1c582a724115; the area fingerprint is 75c2f4a6649431ef2fe72be480869074b5334d24. Both match the fetched source. The raw porter reports no unsupported syntax for either input. See porting.md for the runtime bindings and guarded forms completed outside the raw translation.

## Verification

- cd web && pnpm typecheck
- node scripts/test-ai.mjs
- node scripts/units.mjs
- cargo test -p engine -p ui-tree
- cargo test -p ui-tree --test repository_trees -- --nocapture (all repository trees parse)
- cd web && pnpm build
- VITE_CHECKS=1 PORT=4188 web/node_modules/.bin/vite --config web/vite.config.ts web, then node scripts/check-ai-tree.cjs

The visual check uses a mocked source through the engine, not a mocked SDK mount. It covers Local AI, External endpoint, Skip, and populated model/default/server rows. tree-*-mock.png are the current browser captures. we-area-*-reference.png are the exact WE area rendered in a scratch-only original-WE harness with identical data, viewport and theme. Older screenshots are historical, not current tree evidence.

The parity inventory identifies native-form presentation differences and the inline model discovery/pull gap. The Real-node QA section of the PR remains for Marvin's packaged desktop run. The empty-token browser entry was not changed or bypassed. No real account, key or model download was used for this round.
