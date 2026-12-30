The engine on the page: it loads the wasm, holds the trees, and runs one session for each mounted view.
Start at engine.ts. tree.ts is one tree, renderer.tsx draws it with what is in components/registry.ts, and trees.ts reads the trees in this repo.
hostPaint.js paints a host from the wasm bytes on disk, with no page around it.
we-functions.ts is the only file that imports the functions of WE.
Main wires features, then domain, then this core. It imports nothing from the UI.
Left as they are: trust.ts imports dna and kinds, and engine.ts imports kinds.
