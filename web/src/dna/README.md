Changing what a space is made of: the views it brings, and the kinds of things it can hold.
Start at dna.ts. dna-board.tsx is the board a person edits. dna-map.ts reads a set back from a tree.
builtin-models.ts and modules.ts live here, with the dna they read.
The goal: it imports the engine and kinds, and nothing from the UI.
Not there yet: the pages in here (dna-page.ts, dna-form.ts, dna-board.tsx, models.tsx, flip.ts, empty.ts, aside.ts) import panels, workspace and appearance.
