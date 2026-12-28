# AI setup

`web/src/ai/mount.jsx` mounts WE's AI settings without copying the component, schema, form state or executor adapter. Call `mountAiSetup(element, authenticatedClient, options)` from trusted Settings chrome. Dispose on close and before changing clients. Pass connector-proven access facts. Never infer operator access from a loopback address. WE gates model writes, endpoint administration and local install independently.

The Settings branch `feat/settings-we` was absent from origin at implementation time. The temporary `/ai-setup.html` entry exports `connectAi(client, options)` from `web/src/ai/page.ts`. It accepts an existing client, does not request or store credentials, and does not yet have a connection control. Remove this page after Settings supplies the hook.

WE AI source at `0e712f95e` matches fetched `origin/dev` (`9f8a2f31a`) for the schema, store, draft logic and executor adapter. Existing `scripts/setup.sh` installs that revision in an isolated worktree. The original WE and AD4M checkout files are not changed.

The inventory is in `parity.md`. Browser locations point to imports because the implementation is shared. No API key appears in fixtures. Real executor configuration remains unverified.
