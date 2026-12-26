# Coasys Browser

A prototype of a zoomable browser for Coasys spaces. Circles hold circles, and any circle can be entered. Each level can
be shown through a view, as its data, or as the raw tree.

    ./start.sh            # http://127.0.0.1:4177

Needs Rust with the `wasm32-unknown-unknown` target, `wasm-bindgen` 0.2.127, Node, pnpm, and a checkout of
[coasys/we](https://github.com/coasys/we) in `.we` (`scripts/setup.sh`).

## How it works

    view tree  ─┐
                ├─ engine (Rust, wasm) ─ resolved tree, then patches ─ web renderer (We's components) ─ frame on the plane
    data trees ─┘

- `crates/ui-tree`: the tree, its text form, and every word of it (`vocab.rs`, `FORMAT 1`).
- `crates/engine`: reads a `VIEW`, resolves loops, conditions, state, routes and expressions, and answers what changed.
  `source.rs` is the port to where data comes from: `open(address)`, `act(action)`, `changes(since)`, all in trees.
- `crates/we-expr`: We's expression language, copied (MIT, see its `NOTICE.md`).
- `crates/engine-wasm`: the engine for a page.
- `web/src/plane.ts`: the zoom plane. One transform on one element, written per frame, outside any UI framework.
- `web/src/renderer.tsx`: resolved nodes to components. `web/src/world.ts`: which level is where, and which view it gets.
- `trees/`: the views. `ported/` is made from We's templates by `scripts/port.sh` (`LEFT-OUT.md` says what is missing),
  `bar.tree`, `polls.tree`, `habits.tree`, `canvas.tree`, `record.tree` and `raw.tree` are written by hand.

- `web/src/ad4m/`: the source for a real AD4M executor, read only. `space.ts` answers the engine's port from what it knows
  and asks for what is missing; `reader.ts` is the only file that knows the client (`@coasys/ad4m`, CAL-1.0).

## Your own AD4M spaces, read only

"Connect AD4M", bottom right: the executor's address, then "Ask for read access" and the code your AD4M app shows, or a token
under "I have a token". Or `#ad4m=http://127.0.0.1:12000&token=…` after the address; it is taken out of the address bar at once.
The token is kept for the tab. Every perspective and neighbourhood is then a circle at level 0.

Nothing is written, for three reasons that do not depend on each other: `act` refuses every action, the socket under the client
sends only the read calls listed in `reader.ts`, and the token that is asked for may only read.

## The executor itself, as "This node"

Once connected, the executor is one more circle at level 0. Its tree is made from the executor's own handler map
(`web/src/node/map.json`, written by `scripts/node-map.mjs <ad4m checkout> <commit>`) and a short overlay written by hand
(`web/src/node/overlay.ts`), for the caller who asks: what they may list, and a `CAN` with what they may do. `trees/record.tree`
draws any `CAN` as buttons and forms and sends back the action the tree gave. No file outside `web/src/node` and `web/src/ad4m`
names a method of the executor. The token decides what is offered: with the read token nothing can be written here either.
`?closed=1` also shows what the caller may not do, with the reason. `?node=all` offers every write the map has for a perspective.

    AD4M_WORLD=… PORT=4179 node scripts/check-node.mjs      # two callers, create, rename, remove, lock, unlock
    AD4M_WORLD=… node scripts/check-can.mjs                 # the forecast of every guard against the executor
    node scripts/node-sort.mjs                              # every method, sorted by what it is to an interface

## Use

Double click a circle to go in. `Esc`, or a double click beside it, goes out. The wheel moves the camera; inside a view
it scrolls what is under it, and Ctrl+wheel or a pinch still moves the camera.

## Check and measure

    cargo test
    scripts/serve.sh; node scripts/check.mjs; scripts/serve.sh stop
    node scripts/measure.mjs --rounds=2 "--case=5 live=live=5&tick=250"
    node scripts/treecost.mjs

With a real executor, a throwaway one with its own data (`AD4M_WORLD` is an empty folder, outside the repo):

    export AD4M_WORLD=/tmp/ad4m-world
    AD4M_EXECUTOR=/path/to/ad4m-executor node scripts/ad4m-world.mjs start    # 688 records in three spaces, AD4M_BIG=n for more
    node scripts/check-ad4m.mjs
    node scripts/measure.mjs "--case=a group=river|Observation;"
    node scripts/ad4m-world.mjs stop

`PORT` serves and checks the page elsewhere than on 4177.

The page shows the frame times of the last zoom at the bottom. Address options: `live=N` (keep N frames live),
`cap=N`, `copies=N`, `tick=ms` (data changes that often), `hold=0` (views change while the camera moves),
`scene=hand` (frames mounted by hand, without the engine).
