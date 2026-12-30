# What we use from WE, and why

[README](../README.md) · [Kinds and views](kinds-and-views.md) · [Node](node.md) · [Checks](checks.md) · **WE**

What we use of WE comes from npm, as the packages `@coasys/we-*`. They are built from [coasys/we-coasys](https://github.com/coasys/we-coasys), our fork
of WE (`coasys/we`): it shares WE's history, takes WE's changes over by a merge, and changes no names. `web/package.json` and
`desktop/package.json` give each its name in the source (`"@we/tokens": "npm:@coasys/we-tokens@^0.1.0"`), so an import says `@we/tokens`. The
two lockfiles hold the versions. No build, test or release needs a checkout of WE. This page says what is used, through which file, and why. Whose each piece is stands in [NOTICE.md](../NOTICE.md).

1. [By group](#by-group)
2. [Doors](#doors)
3. [A newer version](#a-newer-version)
4. [WE's own source, by hand](#wes-own-source-by-hand)
5. [Workarounds](#workarounds)

## By group

Line counts are of the source (`.ts`, `.tsx`, `.scss`, `.css`, without tests) at WE's commit `0e712f95e`, which version 0.1.0 is built from. They say how much we would have to write and keep.

| Group | What it is, and which packages | The only door | Why we use it and do not write our own | What breaks without it |
|---|---|---|---|---|
| **Design system** | The elements (`we-button`, `we-icon`, …), the larger components (rows, columns, cards, menus), the tokens and the code that puts a theme on. `@we/primitives`, `@we/components`, `@we/tokens`, `@we/themes`; `@we/design-utils` comes with them | Parts: `web/src/components/libraries/we.ts`. Theming: `web/src/appearance/we-theme.ts` | About 50,000 lines. Views name these parts (`we:Row`, `we:Column`), our own panels draw with the elements, our CSS reads the `--we-` variables, and the themes in `trees/themes` set WE's roles | The page has no buttons, fields, icons or layout, no theme goes on, and no view that names a `we:` part is drawn |
| **Block editor** | Writing and showing a document of blocks: `BlockComposer`, `BlockRenderer`. `@we/block-solid` | `web/src/components/libraries/we.ts`; what it is given is read first by `web/src/engine/blocks.ts` | About 7,900 lines. What somebody wrote in WE is stored as this editor's document, and is shown here as WE shows it | A view that names one of the two shows nothing there. The chat and comments stay: they are our own |
| **Graph view** | Points and lines that can be panned and zoomed: `GraphView`. `@we/graph-solid`, with the graph packages below it | `web/src/components/libraries/we.ts`; what data it gets is made in `web/src/map/graph.tsx` | About 23,000 lines with its core, layouts and protocol. It draws the tree canvas and the graphs of a view. The map and its arrangements are our own | The tree canvas and every `we:GraphView` is empty. The map stays |
| **Formula functions** | What an expression in a view may call. `@we/expressions`, and the functions WE's program lends (`@we/host/functions`). The language itself is a copy in Rust, `crates/we-expr` | `web/src/engine/we-functions.ts` | A view means the same as in WE. The trees call 17 of these functions (`involvement`, `placedValues`, `recordForm`, `workflowLanes`, …): 16 only in `trees/ported/coasys.tree`, and `today` in `trees/examples/books.tree` | Those places of a view have no value, and the console says the function is not in this host |
| **Data names and shapes** | The names WE's records are written with, and the shapes and flows of the Coasys app as WE's own code makes them (`web/src/ad4m/coasys.json`, `web/src/ad4m/discussion.json`, written by `scripts/coasys-shapes.mjs`). No package in the page | `web/src/ad4m/we.ts` for how records are read and written. 14 other files also write `we://` names | Both programs read and write the same records, so a space, a chat and a call are shared with people who use WE | Calls, chats and comments made in one program are not found by the other, and a space made here is not the one WE expects |
| **Copied pieces** | Code of WE that is now a file of ours. See [below](#copied-pieces) | None: they are our files | Small, and each needed without the package around it | That function: the strip of a call, speech detection, the tiling, the tree layout, the node's AI sentences, the desktop program's start of the node and its ID window |

`@we/host` is a package of the fork alone. WE has its two pieces inside of its program: the function catalog, and `dsInterop`, for how components react to
a pointer and to the width of the window (`@we/host/interop`, through `web/src/appearance/we-theme.ts`).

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

## A newer version

    (cd web && pnpm update '@we/*' && pnpm dedupe); (cd desktop && pnpm update '@we/*' && pnpm dedupe)
    node scripts/describe-parts.mjs          # writes down again what the parts take; a new part needs a sentence (the units say which)

All packages have one version, and are raised together. While it begins with 0, a change that breaks something raises the middle number, and
`^0.1.0` does not take it. What has to stay the same between WE and this browser stands in the fork's
[docs/contract.md](https://github.com/coasys/we-coasys/blob/main/docs/contract.md). A change to a part of WE is made in the fork; how to try it here before it is
published stands in its README.

## WE's own source, by hand

Four scripts compare with WE's source, or take something from it: `scripts/coasys-shapes.mjs` (writes `web/src/ad4m/coasys.json` and `discussion.json`),
`scripts/check-newplace.mjs`, `scripts/check-placelook.mjs` and `scripts/port-themes.mts`. A person runs them when WE's shapes change. They read a checkout
that `WE_DIR` names; `scripts/we-checkout.mjs` says how to get one. No other script and no CI job needs it.

## Workarounds

| What | Where | Why it is there |
|---|---|---|
| Two selectors of one style rule of WE's Canvas are cut out when the page is built | `web/vite.config.ts` | With them in the page, every change of a `style` attribute restyles all that is below: about 90 ms with 8,000 elements (as noted there; not measured again). The rule is still in version 0.1.0. When the fork has mended it, this goes |
| Documents are read before WE's block components get them | `web/src/engine/blocks.ts` | The components put addresses on frames, pictures and players as they are |
| A component is wrapped in a `div` that takes no room | `web/src/engine/renderer.tsx` | So that it can be given to a slot of its parent |
| Event names of a view are turned into Solid's property names | `web/src/engine/solidEvent.ts` | Solid's naming |
| In a view from a space WE's overlays, its picture field and its sound are drawn by the browser, or given what the browser fetched | `web/src/components/libraries/theirs.tsx` | WE's go into the top layer, over the browser's own questions, and fetch any address as the page |
| Addresses and styles that reach a part are filtered | `web/src/engine/safe.ts` | A view from a space is not trusted |
| Two elements that fill themselves with points are told a size no larger than a large window | `web/src/components/libraries/we.ts` | On a map, a level further out is many times the window, and the page stood still |
| WE's `RecordForm` shows a sentence where no program draws the form | `web/src/components/libraries/we.ts` | WE leaves the form to the program around it, and this browser has none for a view yet |
| One copy in the page of `solid-js` and of the packages the parts are made of | `web/vite.config.ts` (`dedupe`) | A lockfile can hold two versions after an update of one package. A second `solid-js` loses reactivity, and the page refuses a second set of the elements |
| The speech worklet is cut out of a TypeScript string when the page is built | `web/vite.config.ts` | It runs on the thread of the sound and has to be a file of its own; the copy keeps WE's form |
| The camera of the map is held by an animation, not by `style` | `web/src/workspace/plane.ts` | The same style rule as the first row |
