# What we use from WE, and why

[README](../README.md) · [Kinds and views](kinds-and-views.md) · [Node](node.md) · [Checks](checks.md) · **WE**

WE (`coasys/we`) is linked from a checkout in `.we` at one fixed commit (`scripts/setup.sh`). This page says what is used from it, through which
file, and why. Whose each piece is stands in [NOTICE.md](../NOTICE.md).

1. [By group](#by-group)
2. [Doors](#doors)
3. [Workarounds](#workarounds)

## By group

Line counts are of the source (`.ts`, `.tsx`, `.scss`, `.css`, without tests) at the pinned commit. They say how much we would have to write and keep.

| Group | What it is, and which packages | The only door | Why we use it and do not write our own | What breaks without it |
|---|---|---|---|---|
| **Design system** | The elements (`we-button`, `we-icon`, …), the larger components (rows, columns, cards, menus), the tokens and the code that puts a theme on. `@we/primitives`, `@we/components`, `@we/tokens`, `@we/themes`; `@we/design-utils` comes with them | Parts: `web/src/components/libraries/we.ts`. Theming: `web/src/appearance/we-theme.ts` | About 50,000 lines. Views name these parts (`we:Row`, `we:Column`), our own panels draw with the elements, our CSS reads the `--we-` variables, and the themes in `trees/themes` set WE's roles | The page has no buttons, fields, icons or layout, no theme goes on, and no view that names a `we:` part is drawn |
| **Block editor** | Writing and showing a document of blocks: `BlockComposer`, `BlockRenderer`. `@we/block-solid` | `web/src/components/libraries/we.ts`; what it is given is read first by `web/src/engine/blocks.ts` | About 7,900 lines. What somebody wrote in WE is stored as this editor's document, and is shown here as WE shows it | A view that names one of the two shows nothing there. The chat and comments stay: they are our own |
| **Graph view** | Points and lines that can be panned and zoomed: `GraphView`. `@we/graph-solid`, with the graph packages below it | `web/src/components/libraries/we.ts`; what data it gets is made in `web/src/map/graph.tsx` | About 23,000 lines with its core, layouts and protocol. It draws the tree canvas and the graphs of a view. The map and its arrangements are our own | The tree canvas and every `we:GraphView` is empty. The map stays |
| **Formula functions** | What an expression in a view may call. `@we/expressions`, and the functions WE's program lends (app-shell's source). The language itself is a copy in Rust, `crates/we-expr` | `web/src/engine/we-functions.ts` | A view means the same as in WE. The trees call 17 of these functions (`involvement`, `placedValues`, `recordForm`, `workflowLanes`, …): 16 only in `trees/ported/coasys.tree`, and `today` in `trees/examples/books.tree` | Those places of a view have no value, and the console says the function is not in this host |
| **Data names and shapes** | The names WE's records are written with, and the shapes and flows of the Coasys app as WE's own code makes them (`web/src/ad4m/coasys.json`, `web/src/ad4m/discussion.json`, written by `scripts/coasys-shapes.mjs`). No package in the page | `web/src/ad4m/we.ts` for how records are read and written. 14 other files also write `we://` names | Both programs read and write the same records, so a space, a chat and a call are shared with people who use WE | Calls, chats and comments made in one program are not found by the other, and a space made here is not the one WE expects |
| **Copied pieces** | Code of WE that is now a file of ours. See [below](#copied-pieces) | None: they are our files | Small, and each needed without the package around it | That function: the strip of a call, speech detection, the tiling, the tree layout, the node's AI sentences, the desktop program's start of the node and its ID window |

The build also takes two source files of WE's app-shell (`dsInterop`, for how components react to a pointer and to the width of the window, and the function
catalog), by an alias in `web/vite.config.ts`: the package only exports the whole program. `scripts/setup.sh` names the packages that are built
(`WE_PACKAGES`). `WE_CHECK_PACKAGES` are built for the unit tests only.

### Copied pieces

| Where | From | Lines |
|---|---|---|
| `web/src/calls/strip.ts`, `web/src/calls/vad.ts`, `web/src/calls/workletSource.ts`, `web/src/calls/tiling.ts`, `web/src/map/treeLayout.ts`, `web/src/map/spanningForest.ts` | modules, design utilities, graph layouts, schema system | 932 |
| `web/src/node/ai.ts` | the model adapter and AI stores, joined into one file | 316 |
| `crates/we-expr` | WE's expression language in Rust. 183 of the 256 cases in WE's examples for functions agree (`crates/engine/tests/vectors.rs`) | |
| `desktop/electron/we` | how WE's desktop program starts the node and its windows | 1,081 |
| `desktop/identity/portal` | the screens of the ID window. It is a page of its own, and imports `@we/tokens` and `@we/themes` itself | |
| `trees/ported`, `trees/themes` | templates and themes, translated once | |

## Doors

The page imports WE in three files: the parts, the theming and the functions. `scripts/check-names.mjs` fails for any other import of WE in
`web/src` and `desktop` (the ID window apart; `web/src/env.d.ts` only declares types). CI runs that part (`--we`); other parts of that script are red and not in CI.

## Workarounds

| What | Where | Why it is there |
|---|---|---|
| Two selectors of one style rule of WE's Canvas are cut out when the page is built | `web/vite.config.ts` | With them in the page, every change of a `style` attribute restyles all that is below: about 90 ms with 8,000 elements (as noted there; not measured again) |
| Two files of app-shell are imported from its source | `web/vite.config.ts`, `web/src/env.d.ts` | The package only exports the whole program. It also makes the `calendar` package a build need |
| Documents are read before WE's block components get them | `web/src/engine/blocks.ts` | The components put addresses on frames, pictures and players as they are |
| A component is wrapped in a `div` that takes no room | `web/src/engine/renderer.tsx` | So that it can be given to a slot of its parent |
| Event names of a view are turned into Solid's property names | `web/src/engine/solidEvent.ts` | Solid's naming |
| In a view from a space WE's overlays, its picture field and its sound are drawn by the browser, or given what the browser fetched | `web/src/components/libraries/theirs.tsx` | WE's go into the top layer, over the browser's own questions, and fetch any address as the page |
| Addresses and styles that reach a part are filtered | `web/src/engine/safe.ts` | A view from a space is not trusted |
| Two elements that fill themselves with points are told a size no larger than a large window | `web/src/components/libraries/we.ts` | On a map, a level further out is many times the window, and the page stood still |
| WE's `RecordForm` shows a sentence where no program draws the form | `web/src/components/libraries/we.ts` | WE leaves the form to the program around it, and this browser has none for a view yet |
| One copy of `solid-js` for all linked packages | `web/vite.config.ts` (`dedupe`) | A second copy loses reactivity |
| Icons, theme presets and tokens are read by their path inside `.we` | `web/vite.config.ts`, `desktop/vite.identity.config.mjs`, `desktop/identity/portal/vite.js` | The packages do not export them in the form needed |
| The speech worklet is cut out of a TypeScript string when the page is built | `web/vite.config.ts` | It runs on the thread of the sound and has to be a file of its own; the copy keeps WE's form |
| The camera of the map is held by an animation, not by `style` | `web/src/workspace/plane.ts` | The same style rule as the first row |
