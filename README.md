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

## Use

Double click a circle to go in. `Esc`, or a double click beside it, goes out. The wheel moves the camera; inside a view
it scrolls what is under it, and Ctrl+wheel or a pinch still moves the camera.

## Check and measure

    cargo test
    scripts/serve.sh; node scripts/check.mjs; scripts/serve.sh stop
    node scripts/measure.mjs --rounds=2 "--case=5 live=live=5&tick=250"
    node scripts/treecost.mjs

The page shows the frame times of the last zoom at the bottom. Address options: `live=N` (keep N frames live),
`cap=N`, `copies=N`, `tick=ms` (data changes that often), `hold=0` (views change while the camera moves),
`scene=hand` (frames mounted by hand, without the engine).
