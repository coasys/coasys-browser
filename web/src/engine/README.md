The engine on the page: it loads the wasm, holds the trees, and runs one session for each mounted view.
Start at engine.ts. tree.ts is one tree, renderer.tsx draws it with what is in components/registry.ts, and trees.ts reads the trees in this repo.
hostPaint.js paints a host from the wasm bytes on disk, with no page around it.
answers.ts, asked.tsx: the question in the place of a part, and what was answered. over.tsx, presses.ts: the sheet of the browser's for what a view puts over the page.
we-functions.ts is the only file that imports the functions of WE.
Main wires features, then domain, then this core. It imports nothing from the UI.
Left as it is: trust.ts imports dna.
