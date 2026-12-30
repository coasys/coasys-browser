What a view can be made of. A view names a library by its address, and the renderer finds the part in registry.ts and nowhere else.
libraries/we.ts is the only file that imports the parts of WE; coasys.tsx has our own, html.ts the elements of HTML. index.ts registers them.

A part of our own:
1. Write it as a Solid component. Inside it `useSource()` says which place it stands in. It sends nothing by itself.
2. Import it in libraries/coasys.tsx and put it into `parts`.
3. Describe it in libraries/coasys.list.ts: one sentence, its properties, events and slots, and an example. If it needs something around it,
   say so in `needs` and draw a sentence without it. If it can change a place or belongs to one window, it is `trusted`, with the reason.
   If it can lie over the browser, load something or use the camera, the person is asked first: `asks` and, for what lies over it, `theirs`, as in libraries/we.asks.ts and theirs.tsx.
Then every view has it as `coasys:Name`, it stands on the page "Components" in the examples, and the agent knows it. Other agents read of it in the documents a node of AD4M
serves (`agent/docs.ts`, `scripts/agent-docs.mjs`), as soon as AD4M is moved to a commit of this repository that has it.

A new version of WE's packages: node scripts/describe-parts.mjs writes libraries/we.parts.json again. A part that is new there needs a sentence, an
example and a verdict in libraries/we.list.ts (the units say which).
we.asks.ts has the questions for the parts a view from a space gets after a yes, theirs.tsx draws those of them that would lie over the browser.
page.ts makes the page "Components", words.ts the list for the agent, say.ts writes the examples, around.ts lends parts there is only one of.
