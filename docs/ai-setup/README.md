# AI setup

`web/src/ai/mount.jsx` mounts WE's AI settings without copying the component, schema, form state or executor adapter. Call `mountAiSetup(element, authenticatedClient, options)` from trusted Settings chrome. Dispose on close and before changing clients. Pass connector-proven access facts. Never infer operator access from a loopback address. WE gates model writes, endpoint administration and local install independently.

The Settings branch `feat/settings-we` was absent from origin at implementation time. The temporary `/ai-setup.html` entry exports `connectAi(client, options)` from `web/src/ai/page.ts`. It accepts an existing client, does not request or store credentials, and does not yet have a connection control. Remove this page after Settings supplies the hook.

WE AI source at `0e712f95e` matches fetched `origin/dev` (`9f8a2f31a`) for the schema, store, draft logic and executor adapter. Existing `scripts/setup.sh` installs that revision in an isolated worktree. The original WE and AD4M checkout files are not changed.

The inventory is in `parity.md`. Browser locations point to imports because the implementation is shared. No API key appears in fixtures. Real executor configuration remains unverified.

## Theme and visual reference
The temporary page loads browser fonts, component CSS, design-system interop styles and icons. It applies the same Glow theme trees through Look and applyThemeVars as the main browser. Only its scroll and content-width rules differ from the canvas.
Run scripts/check-ai.cjs with Vite on port 4188. It captures the unchanged main browser, the browser AI mount, and an independent WE aiSection harness (web/test/ai-reference.jsx). Both AI captures use identical mock hardware, empty model lists, no keys, the same theme and viewport. The harness changes only the brand to WE. It is not the full WE application.
The mount body remains JSX. A TSX trial with direct source aliases pulled in unrelated WE app-shell modules with missing generated bundledViews, seedExamples and seedBundles files and unresolved app-shell aliases/packages. The browser typecheck still checks the caller contract in mount.d.ts; it does not check the JSX body. No TypeScript errors were suppressed.
