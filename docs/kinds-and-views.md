# Kinds, views, and what a view may do

[README](../README.md) · [Bridge](bridge.md) · [Map](map.md) · [Calls](calls.md) · **Kinds and views** · [Node](node.md) · [Checks](checks.md)

What a place is made of, who may change it, and why a view from a space can do no harm. File names without a folder are in `web/src`.

1. [What a view is](#what-a-view-is)
2. [What it is made of](#what-it-is-made-of) and [what a view can not do](#what-a-view-can-not-do), and the [parts the person is asked about](#parts-the-person-is-asked-about)
3. [What a button does](#what-a-button-does)
4. [What a place is](#what-a-place-is)
5. [Views in a space](#views-in-a-space)
6. [Kinds in a space](#kinds-in-a-space)
7. [The agent](#the-agent)

## What a view is

A view is a tree (`VIEW`). It says what is on the screen: components, loops, conditions, expressions, local state, questions (`ASK`) and what a press sends (`SEND`). It is
text, and there is no code in it. `trees/examples/books.tree` is a short one.

- `crates/ui-tree`: the tree, its text form, and every word of it (`vocab.rs`, `FORMAT 1`).
- `crates/engine`: reads a `VIEW`, resolves loops, conditions, state, routes and expressions, and answers what changed.
- `crates/we-expr`: WE's expression language, copied (MIT, see its `NOTICE.md`).
- `trees/`: the views of the browser. `ported/` was translated once from WE's templates and is edited by hand like the others. These three examples lack the enter and leave animations. `ported/coasys.tree` also has no question before a form is left, no settings panel, no panel for one page and no page of a call record, and a marker stands where the live transcript would be; `ported/field-guide.tree` has no translations.

A view can come from three places: from this browser, from a space, or from me alone (kept on this device). Only the first is trusted.

## What it is made of

A view takes its parts from libraries, by address (`USES ( PREFIX we, ADDRESS builtin:we )`): `builtin:we`, `builtin:coasys` (ours; `builtin:browser` is its name from before) and
`builtin:html`. They are registered in `components/libraries`, and the renderer knows only `components/registry.ts`. Each part has a description: a sentence, its properties
with their types and choices, its events and slots, and an example. The page "Components" in the examples is made from these and shows every part in the theme that is on. The agent's
list of parts is made from them too (`components/words.ts`). How to add one of our own: `components/README.md`.

## What a view can not do

Each wall stands by itself.

| Wall | File |
|---|---|
| It has no code. An event names steps of the engine, and nothing else | `crates/engine/src/view.rs` |
| It has no way to AD4M and none to the web: it can only ask the port of its own place, and call the few functions the page lends it | `crates/engine/src/session.rs` |
| Some actions the engine refuses to every view, also to the browser's own | `crates/engine/src/guard.rs` |
| For the others the browser asks the person, in its own words, when the view is not from the browser | `trust.ts`, `ask` in `engine.ts` |
| It can not use an element that runs or loads something, and it can not give one an address that is code, or a style that lies over the browser | `components/libraries/html.ts`, `safe.ts` |
| A part of the libraries that lies over the browser, loads something from elsewhere, or opens the camera or a file comes to it only when the person says yes; see [Parts the person is asked about](#parts-the-person-is-asked-about). A few parts it can not have at all (`trusted`), and reads why. Of all parts it can say only the properties that are described | `we.asks.ts`, `we.list.ts` and `coasys.list.ts` in `components/libraries` |
| What somebody wrote with WE's editor is read before WE's components get it | `blocks.ts` |
| It may use up only so many steps: 20 million for one expression, 60 million in one go. Then that part is left out, and the page says so | `STEPS` in `session.rs` |
| One from a space has 4,000 nodes at most, and may not be for a whole space, a person or the bar | `views.ts` |
| Code comes from the page alone, by the content policy of the page | `web/index.html` |

The preview server sends that policy as a header too, with `frame-ancestors 'none'`: whoever serves the page elsewhere has to do the same (`web/vite.config.ts`; `netlify.toml` does).

### Parts the person is asked about

In the place of such a part stands a line of the browser's: what the view wants, what follows from it, and "Allow once", "Always for this view", "No" (`asked.tsx`).
Before the yes the part is not made, so nothing of it is loaded or drawn. One answer counts for all of the same part in that view (`answers.ts`). For a film or a sound it counts for
the server that the sentence names.

- **Once** is as long as the view is there. **Always** is for this text of the view, in this place, on this device: a view that changed asks again, and it is taken back under About. **No** leaves
  a small line that can be pressed again.
- **The view can not press it.** The line has a root of its own, so no style, colour or label of the view reaches it. A yes on it counts only when the page is sure that it was seen as it is drawn:
  nothing over it, not faded, not shrunk, and for half a second at the same spot. Chromium can say that (`IntersectionObserver` with `trackVisibility`). When it says no, and in every other
  browser, the same question comes once more as a dialog over everything.
- **What lies over the page is the browser's own sheet** (`over.tsx`, `components/libraries/theirs.tsx`), and not WE's part, which would go into the top layer. Its head says which view it is
  from and has "Close"; the view is cut off below that. It stands between the bar and the line at the bottom, under every question and sentence of the browser. Esc closes it, whatever the view does.
- **It opens after a press in that view**, one for each press. One that wants to be open from the beginning waits behind a line with "Open".

| Part | What is asked for | After a yes |
|---|---|---|
| `modal`, `drawer`, `popover`, `ImageLightbox` | to lie over the page | in the browser's sheet |
| `EditableImage` | a picture from this device | it is cut in the browser's sheet. The view gets no file, only word that there is one |
| `iframe` | a film from YouTube or Vimeo; others the policy of the page does not let in, so nobody is asked | in its box, without rights of the page |
| `AudioVisualiser` | a sound from another server | the page fetches it, only by `https`, not from this machine, and not where that server sends it on to |
| `location-picker` | a map from OpenStreetMap | in its box, and not over the page |
| `CaptureBar`, `CapturePad` | the camera and files | as it is. The view gets no picture, sound or file |

Refused as before: `ToastContainer` (nothing sends messages to a view), `RecordForm` (there is no form behind it), `coasys:DnaMap` (it changes what a place is made of), `coasys:CallMedia` and
`coasys:CallConnection` (they live in the window of a call).

One thing is left: pictures may come from any address with TLS. So a view, or a record with a picture, tells the server of that picture that somebody looks. And a text
written with WE's editor can show a player of YouTube or Vimeo: the policy allows frames from these two.

## What a button does

A view may come from anybody. One that did not come with this browser sends nothing by itself: the browser says in one sentence, made
from the action, what it will do (`trust.ts`). Every text of others in it is marked and has its address, and every argument is shown whole. The
question is a dialog in the top layer, outside of every view, and no view changes while it is open. "Always" can be had only for adding something
that can be taken away again, for that text of the view and that space; each time it says "Added a task · Undo".

Some things no view may ask for at all, not even one of this repo: money, the wallet, taking data out, signing, secrets, rights, deleting a
space, installing something, and answering for the person. The engine refuses them (`crates/engine/src/guard.rs`), by `GUARD` on an action, by a
field that is a `SECRET`, or by its kind. They stand on the pages the browser draws itself.

## What a place is

Every address also answers `DESCRIBE`: a space, a group, a record, a language and the node, all in one form (`vocab.rs`). One sentence
that says what it is for, its own fields with type, choices and sentence, what can be in it, its actions, its flows as steps, and who
keeps the rules. `describe.ts` reads it and makes pages of sentences from it, in which every word can be opened, down to text and
number. The browser tells seven kinds apart (private space, neighbourhood, group, record, expression, node, language) and no others.
What a place does not say is named as missing. One that says nothing is read from what is in it, and the page says that too.

`shapes.ts` makes the `CAN` and the description of a space from its shapes and flows. `memory.ts` is a space in the page with a DNA of
its own: `trees/data/notes.tree`, `hall.tree` and `shelf.tree` differ in nothing but their trees. For AD4M the sentences are the hints
of the shapes, fields and flows; it has none for a space itself, and nobody who keeps its rules.

## Views in a space

A space can bring views (`dna.ts`, `views.ts`): records with a key and a version, the text as a file of the node's file language. A change is one
more version, so an earlier one can be brought back, on the page that says what the place is. Mine come first (kept on this device), then the
space's, then the browser's. A view from a space is never trusted; one that can not be read or drawn is left out, and the level says why.
What fits a thing is chosen at the switch at the top of the map, with whose view it is; a thing one is near to has a button of its own for that.
The page that says what a place is shows its modules; see [The DNA page](#the-dna-page). Kinds whose address the browser keeps are folded away behind "Built in: N" (`builtin.ts`), and a line of text (`we://TextBlock`) is among them.

## The other side of a space

The DNA page is the back of the space (`flip.ts`, `aside.ts`). "DNA" in the bar turns the whole ground with the map about its upright axis, and the same button
or Esc turns it back: the camera is not touched, so the map is as one left it, to the pixel. The page is no level of the map: the wheel only scrolls it. An address
with a word of the DNA in it (`place|/?Task`) opens the back at that word. "More kinds …" in the tool bar and "Its kind" at a chosen thing lead there too.

- **What stands still:** the bar, a call, the talk and who is here. The tools of the map are away until it is back.
- **It turns a picture that stands still.** From the press to the end nothing is drawn on the map (`still` in `mapview.ts`), and the browser turns the layers it has
  drawn already. What comes meanwhile is drawn when it is over. Who wants less motion gets a soft change.
- **Back and forward** of the browser's own bar lead through the sides and the words on the back. "Copy link" on the back of a shared place makes a link to it
  (`dna` beside `to` in `goto.ts`).
- **The others** see a small "DNA" at the face of who is on the back (`back` in `ad4m/around.ts`). Who follows somebody turns with them. The pictures of a call go from
  the map into the row of the call.

## The DNA page

First the name, the one line for the agent, and the modules that are installed (`dna-board.tsx`). The line is the one from the bottom of the window (`ask.ts`): it stands in the page while the
first view is up, and goes back when a module is opened. AD4M has no modules yet. One is the set its kinds came with (`groupsOf` in `dna-map.ts`), and what no set brought is "Made here".
"Add" opens the sets one can bring in. Above "About this perspective", "Built in" is closed at first (`builtin-models.ts`). It reads Call and Chat message from the talk set the browser brings (`trees/bundles/talk.tree`), with the same rows as any model. A person has no shape there: a space says a name, about and the DID, and each person writes those elsewhere. Nothing in the section can be renamed, taken away or given a field. What the place says about itself is behind "About this perspective".

An opened module shows, from top to bottom:

- **Its flows as a river** (`river/river.ts`: numbers only, `river/paint.tsx` draws them). The states are the stretches of the water, and the way back is an arm below it. A flow that only goes
  round is a ring, and one with many ways across is plain steps. A kind that no flow is about is a still disc. A module without any flow has no river. What is only worked out from the relations has a dotted edge. On
  a phone the river runs downwards. Over each stretch stand up to three of the space's own things that are in that state, the newest first, with their colour on the map, and how many more there
  are (`living` in `dna-page.ts`). A press on one leads to it on the map. Counted is what the map has. Rings, plain steps and states beside the way only say how many. Two modules whose colours are near each other are moved apart (`apart` in `modules.ts`), so a colour here can be another one than on the map.
- **Its models** as cards, or as an entity relationship diagram (`river/boxes.ts`, in layers, with few lines that cross; it can be saved as SVG).
- **Its views**, each with a small likeness. That is sketched from the tree of the view (`river/likeness.tsx`), and is no picture of it.

A flow names the kinds it takes by the end of their address (`Task`), for that is what AD4M compares. Sets taken before the end of 2026 have the whole address there:
they are read all the same, and their module offers to mend them.

A flow can say four more things, in a set or by who may change the DNA. All are optional:

| In a `FLOW` | What it says | Where AD4M holds it |
|---|---|---|
| `GIVES <kind>` | what comes out, when it is something new | `ad4m://outputTypes` of the flow, by the address of the kind |
| `MANY in`, `out` or `both` | many become one, one becomes many | a link of ours at the flow, `coasys://browser/flow_many` |
| `SAYS "…"` | one sentence for people | a link of ours at the flow, `coasys://browser/flow_says` |
| `BY <field>` | it follows a field of the thing, see [below](#a-flow-that-follows-a-field) | a link of ours at the flow, `coasys://browser/flow_reads`, as JSON |

A set in the browser can say more than the place that took it earlier. Then the module offers to add that: flows that are new, a new word of a choice, and what is said beside a
flow. Nothing that is made changes. A word somebody here gave another name keeps it: only the one the set had before (`WAS`) is replaced (`moreOf` in `dna.ts`).

### A flow that follows a field

In “State of affairs” the colour is the only answer to whether something is true. So its two flows do not keep a second one: where a thing stands is read from it (`stages.ts`).

| Colour | What it means | Where it stands |
|---|---|---|
| red, or none | uncertain, not broken down yet | Break down: **unclear**, or **parts proposed** |
| yellow | planned to the end, and big: at least two parts, and every branch below ends in leaves | Break down: **broken down** |
| leaf | small enough, about a day: here one stops planning | Build: **ready**; with somebody who carries it **being built**, or **to check** |
| green | true, and somebody else than the builder looked | Build: **true** |
| purple | it goes on | in none |

- **The colour has the last word.** “Parts proposed” and “to check” no field can say. They are kept in the run of the flow, signed by who said it, with a link or a line. They count while the
  colour fits, and only if the colour was not written after them. So a program that writes nothing but colours moves things as well, and an old word does not come back.
- **A step writes the thing first,** the colour or who carries it, and then the run, where only that knows it. A run that is behind is led along; when it can not be, the thing is still right.
- **Yellow is looked after, and nothing changes by itself.** A part may be a leaf, green, or yellow and itself broken down to its end. When one is red, or has no colour, all yellow ones above
  say so and offer to be made red. One with nothing below is offered to be a leaf, also all of them at once in the legend. A loop has no end, so it never holds (`lacks`).
- **AD4M holds one step of that:** the guard of “broken down” asks for two parts and none that is red. It can not ask for “no colour”, so a part without one passes it, and only the page says so.
- **Only a person makes green.** When all below is green it is offered. Whoever built it is told that somebody else looks. The page asks for that; AD4M does not hold it, for a colour is
  a field that everybody who writes here can write.
- **A call can suggest** a new part, “this is a leaf”, “this is broken down” and “this is not clear after all”, as a change that a person keeps. Green it can not suggest (`PERSON`).

A bot needs no page. It finds the flows with `describe_perspective`, takes a leaf by writing itself into `assignee`, and says the rest in the run: `scripts/flow-by-mcp.mjs` works out what to give
`execute_commands`, for AD4M has no tool yet that proposes a step.

### Changing a model in its row

What somebody changes is a draft on their page (`dna-draft.ts`) until they take all of it in. It goes through the action `shape` as `CHANGE`, `ORDER` and `GONE` (`dna-edit.ts`). Each change says what it was made from.
If somebody else changed the same thing meanwhile it is refused, with what it is now. Two who change different properties at the same moment both get theirs.

| One wants to | What is written | When it is refused |
|---|---|---|
| give another name | a word beside the shape. The name in the DNA stays, because views, flows and other programs know it | another property is called so |
| make it needed | `sh:minCount 1` | while a thing has no value there: AD4M would not find that thing any more |
| change the kind of value | the shape | while a thing has a value there. A text may become a choice, a picture or a person, and back |
| hold many instead of one | the shape | for a text that has values; back to one while a thing has several |
| change the words of a choice | the shape; the value in the things stays, the word one reads is another. The colour stands beside the shape | |
| hide it | a word beside the shape: this browser does not show it. Other programs do, and nothing is lost | when it is needed, or things are called by it |
| take it away | it goes out of the shape | while a thing has a value there |
| put them in an order | the list of names beside the shape | somebody else put them in another order meanwhile |

What stands beside a shape is in the note WE keeps there (`https://we.example/ns/records#annotations`): `order` at the shape, and `beside` at each property. In kinds that WE keeps itself (`we://…`) only these can be changed.

## How a place looks

A place can have an icon (one of those offered, a letter, or a picture) and something behind its map (one of six calm grounds, a colour, or a picture). It is
chosen where a new shared place gets its name ("Its look: choose"), and later from the page of the place ("Change how it looks", or a press on its name there
and on its card at home). Everybody in the place sees it: at home, in the way at the top, in the ring around it and behind its map. Who may not write there is
not offered to (AD4M has no narrower rule: every member who writes can change it).

It is kept at the record of the place (`we://Space`) as WE keeps it, so WE shows it too: `we://image`, `we://thumbnail` (both files of the node's file
language) and `we://hue`. WE has no word for an icon, a letter or a ground: `coasys://browser/look_icon` and `look_ground` stand beside them, and an icon or a
letter is also drawn into `we://image`. Pictures are made small in the page (256 px, 1600 px behind the map). A picture behind a map lies under the theme's
scrim, so words stay readable. Code: `ad4m/dress.ts`, `looking.ts`.

## The name of a place

On the page of a place, who made it can rename it: one field, and Rename. Enter saves. Esc puts the name back. A name is trimmed, from 1 to 60 characters, and has no control characters. Others see one sentence: only who made this place can rename it. Who only looks at a place of their own sees that they can not change its name (`place-name.ts`, `dna-board.tsx`).

Who made it is who shared it: the author of the neighbourhood's own signed expression. A place that is not shared is one's own. The same holds in the write (`callBy` in `ad4m/space.ts`), not only on the page. This is the rule of this browser: the space itself takes a `we://name` from any member, and another program can write one.

The page reads one name. On this host it is the perspective's own name, unless that name is the neighbourhood address: then it is the newest `we://name` on the place's `we://Space` record. A rename writes both, so who joined sees it. Who joined is left with the address as their local name, so later names on the record still arrive. The neighbourhood expression's meta is written once, when the place is shared. This host has no call to change that meta afterwards.

## Kinds in a space

![An empty place asks what one wants to work with](img/empty.jpg)

- **A set of kinds** is a tree in `trees/bundles`: kinds and flows that make sense together, each kind with an `ADDRESS`. That is what it is known by, so whoever
  takes the same set, twice or at the same moment as somebody else, gets the same kinds. What is here already stays as it is, also another kind of the same
  name. "State of affairs" has the address of WE's own.
- **The set "Coasys"** is the social DNA of the Coasys app as WE installs it: agenda items, topics, statements, questions and action items (`conv://`,
  `delivery://`), with the flows ConversationTopic and Delivery, and WE's texts and collections for chat and calls. Its tree (`trees/bundles/coasys.tree`) only
  says what is in it; what is written is made by WE's own code (`scripts/coasys-shapes.mjs` writes `ad4m/discussion.json`): the classes, each sentence, the
  field that is the name, the note WE keeps at each kind, and the flows as WE lowers them. WE's flows begin at a state `_entry` that nobody sees; a thing that
  stands there is shown where its flow begins, and the first step puts it there and moves it on (`ad4m/flows.ts`). A call is read for topics, action items,
  agenda items and questions; statements only when somebody switches them on. The set of topics has a "Question" of its own, so in a place that has one of the
  two the other one's question does not come.
- **An empty place** asks in its middle what one wants to work with (`empty.ts`): Coasys, State of affairs, Tasks, Notes, then all sets, and "Only talk
  for now", which only puts the cards away and opens the talk where there is one. Who takes a set writes the first thing right there. Only who joined and
  has nothing yet is told to wait for the others.
- **The name of a thing.** Each new kind marks one field as `identity` (`nameField`): AD4M then shows the model of an interpreted call the things that are
  there, and does not make a second one of the same name. By hand two of one name stay two. A line, a loan and what is said have no such field.
- **A kind** can get another name, icon, colour and sentence at any time, and more fields. The sentence is what the interpretation of a call goes by; a call
  that is being read is read for new kinds from then on. A shape is written whole, so whoever added a field looks a moment later whether it is still there.
- **A flow** gets more states and steps (`flowChange`). A new state stands after the one one comes from, and none before the first.
- **Not offered**, because it would lose what somebody wrote or stop a vote: taking away a field that has values, a state, a step or a kind, and how many have to
  agree to a state that is there. A field for one of WE's own kinds (`we://Topic`) neither: WE writes these anew whenever somebody opens the place there.

- **A kind from a sentence**, where the node has a model for writing (`agent/sketch.ts`): a session that may only read writes a `SHAPE`, the page checks it, and it
  opens as the form for a new kind. Only the person adds it. Without a model nothing of this is shown.

All of it is asked each time, and only the page of the browser can ask for it (`GUARD`). Who may not change it sees the page without a button, and why.

## The agent

In the line at the bottom of a place one writes to the people or to the agent (`ask.ts`). What it answers is a window on an AI session of the node
(`node/sessions.ts`, `agent/`): model, history, loop and tools are the node's, and a reply goes on when the page is closed. The session may read
this one space and write nothing. What it wants to change stands in its answer as a proposal; the browser checks it, sends it back up to
three times, and shows it piece by piece. The person takes all of it or leaves some out, and is then asked in the browser's own words.

| One can ask for | It answers with (`agent/words.ts`) | What one sees first |
|---|---|---|
| what is here | words, with each thing it names as a link; one that is not here is no link | |
| something to work with, "we want to plan the roof" | sets that are ready (`SET`) | what each set brings |
| a kind, or a field more | `SHAPE` | the kind and its fields; "Change it first" opens it as the form |
| how a kind moves on, or a step more | `FLOW` | the states and steps that are new |
| how a kind is drawn | `VIEW` | the view, drawn beside the level, and what each button in it writes |
| things out of a text, or a change | `CREATE`, `UPDATE`, `DELETE`, one a line; `BELOW` hangs one on another | each thing, below what it hangs on |

With each message it is told what the person looks at, what is chosen, the kinds and their flows, the sets that are ready, the views, and up to 80 things
of the place with their ids. The rest it finds with its tools. It can not write to others, call, invite, change rights, or take a kind, a field or a step
away: it is told so, and what is guarded is refused when it proposes it all the same (`agent/use.ts`).

The model is the one the node uses by default, or else its first for words. Without one the line says so in a sentence, with the way to set one up
for who may. Signed in from the web it works too, see [node.md](node.md#my-host-and-the-other-two-places).

An agent outside of this page writes views too, over the MCP tools of the node: a view is a record of the class `View`, with its text in the field `body`, and one with `draft` is only
proposed. What it has to know it reads there, a page at a time (`get_documentation`, topics `views` and `components`). These pages are made here, by `scripts/agent-docs.mjs` out of
`agent/docs.ts` and the descriptions of the parts, and AD4M carries them with the commit of this repository it is pinned to.

How this is checked: [checks.md](checks.md#kinds-views-and-the-agent).
