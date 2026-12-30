# The map, the list and the home

[README](../README.md) · [Bridge](bridge.md) · **Map** · [Calls](calls.md) · [Kinds and views](kinds-and-views.md) · [Node](node.md) · [Checks](checks.md)

What one sees and does in a place, and which file does it. File names without a folder are in `web/src`. How data gets here: [bridge.md](bridge.md).

1. [Which file does what](#which-file-does-what)
2. [Use](#use)
3. [What belongs to what, and how it stands](#what-belongs-to-what-and-how-it-stands)
4. [Connections](#connections)
5. [With the hand](#with-the-hand)
6. [What stands around the map](#what-stands-around-the-map)
7. [Writing, with no form](#writing-with-no-form)
8. [Since I was here](#since-i-was-here)
9. [Map or list](#map-or-list)
10. [Home](#home)
11. [Levels from before the one map](#levels-from-before-the-one-map)

![A garden plan as a tree, with a colour for each state and the faces of who took it](img/tree.jpg)

## Which file does what

- `web/src/map/map.ts`, `treeplace.ts`: where each thing of a place stands, round or as a tree. `mapview.ts` draws it on one canvas.
- `web/src/workspace/plane.ts`: the zoom plane. One transform on one element, written per frame, outside any UI framework.
- `web/src/panels/viewswitch.ts`: the switch for how one looks at a level. `mapside.ts`: what the colours of a map say, and the tilt, at the left.
- `web/src/panels/chrome.ts`: what the browser says around a level, the same everywhere: whose place it is, how things stand, what came.
- `web/src/appearance/theme.ts`, `trees/themes/glow-dark.tree` and `glow-light.tree`: the look, Coasys Glow and its light side, as themes over We's
  roles, written once from coasys/we#880 (`scripts/port-themes.mts`, by hand). Dark unless somebody chose behind my face, or under
  “This app”. No size or colour of a component is set by hand.
- `web/src/workspace/ground.ts`: what is behind a level. It is the space's: its `COVER`, or light in its colour, a little dimmer with each level.
- `web/src/workspace/levels.ts`: which level is where, what can be done there and which view it gets. Trees in, no DOM. `scenario.ts`: the test
  data and what is at the start. `mount.ts`: a view in a circle, and what the host lends it. `world.ts` puts the three together.
- `trees/`: the views. `ported/` was translated once from We's templates ([what the examples lack](kinds-and-views.md)),
  `bar.tree`, `polls.tree`, `habits.tree`, `canvas.tree`, `record.tree` and `raw.tree` are written by hand.

## Use

Double click a thing to go in, or press it and Enter. `Space` brings what a thing holds out beside it or puts it back, `Y` turns a card, and `T` tilts the map. `Esc`, or a double click beside it, goes out. On a map a double click beside everything does nothing: there the way out is `Esc`, the wheel or the names at the top. The wheel moves the camera; inside a view
it scrolls what is under it, and Ctrl+wheel or a pinch still moves the camera. A view opened from a thing fills the page, under the bar, and stays open whatever the camera does, with what is typed in it. Back on that view returns to the map where one was. The view of the place one is in fills the same page, and Map at the top closes it. Going to another place closes either. A thing that has a view says so in its panel: the name of the view, and whether it is the kind's, the space's or the browser's. Nothing is drawn above it on the map for that. Each level can also be shown as the
tree it is: About, "Show it as a tree".

## What belongs to what, and how it stands

The map of a space goes by the links its kinds have, from either end and to one or many (`hanging.ts`): a task that names what it is part of, or a
goal that names all it requires. Where a kind is linked to itself that is the tree, and things of other kinds hang on it by a field that leads into
it. What hangs on several stands at the first, and has a line to the others; a circle is opened. Only the tree is laid out (`place.ts`): a note
beside a thing is a slip at it, and what hangs on nothing waits in a heap at the right edge, so none of them moves anything. A call is no thing here: it stands beside the tree ([calls.md](calls.md#calls-on-the-map)).

How a thing stands is said by its flow, or by a field with a few words (`stand.ts`). Where a flow follows such a field the colours stay, and beside the chosen thing
stands where it is and what comes next ([more](kinds-and-views.md#a-flow-that-follows-a-field)). A word that names a colour is drawn in it; besides red, yellow
and green another colour is not counted. A leaf is one more word that has a colour, with a sign beside it, for who does not tell it from another by the colour. A field whose words name no colour is not painted red, yellow and green by the order of
the words: the dot stays neutral, and the word says which. What has others below it that say how they stand takes it from them, as a ring, and is asked itself only
when all of these agree. One press beside the chosen thing says it (`strip.ts`; another part of the page puts something there with
`map.strip.add({ key, make })`). As a tree (`treeplace.ts`) each thing is a box with its name in it. `scripts/check-affairs.mjs`, `check-read.mjs`.
Who takes a thing (`takes.ts`) is a field of its kind that leads to a person, else the one its set names with `WHO`: beside the chosen thing the
faces of the people of the place take it with one press, and a name is written, as We writes it. A link (`goto.ts`) names a place, and
where it is about one thing also the thing, in the fragment of the page's address, and holds no token. "Copy link" gives the one to a thing,
"Invite" and "Copy the link" at home the one to the place. Who is not in the place is asked to join first; who is in it goes there. The link
begins with the page it was copied on, and with `https://app.coasys.app/` where others could not open that one (the desktop program, a page of
one's own computer). "Join with a link" takes the link or the bare `neighbourhood://` address.

## Connections

A kind may say that its records connect two others: `CONNECTS ( FROM source, TO target, WORDS label )`, with the names of its fields
(`vocab.rs`). On AD4M that is read from the anchors of We's `Relationship`. Such a record stands nowhere: `ties.ts` draws it as a line with
its words and an arrow. The relations a shape declares are drawn too, quietly. Press a line to read it, write its words or take it away.
Pull the dot at the lower edge of a card to another card, or choose one and press Connect: the relations their shapes have come first, then
one's own words. Where a space has no kind for that, About says so. `connect.ts` asks the CAN for all of it.

## With the hand

A thing that is pulled somewhere stays there, for everybody, with all that hangs on it; nothing else moves, and
what comes later goes round it (`byhand.ts`). Its spot is a record of a kind of our own, `coasys://browser/Spot`, which comes into a space with
the first of them: one for each thing and each way the map can stand, as parts of the free window (`spots.ts`). Held over another thing it is
asked whether it goes below that one (`drag.ts`, `below.ts`). Held over one that cannot take it, it says why at the pointer. Any thing can go below any other: by a field of their kinds where one says it,
and else by a connection with the words its kind has for that, `CONNECTS ( …, BELOW includes )`. That is how We says it: its canvas read as
a tree goes from the source of a `Relationship` to the target, and "includes" is the word it gives a model for a part. Its `children` are only
for collections. So We draws the same tree under "Any connection"; a connection with other words is a line here, and part of the tree there.
A place without a kind for connections gets one with the first of them. "Put it below" in the panel does it by name, and takes it off again;
the List nests the same (`scripts/check-below.mjs`). From the dot of a chosen thing, or with C, two things are connected (`joins.ts`).
Ctrl+Z takes back what I did last in a place, and with Shift does it again (`undo.ts`): a deleted thing comes back with the statements it was made
of, as they were signed, and what somebody else changed since stays.

## What stands around the map

- **In the middle under the bar, how one looks at it** (`viewswitch.ts`, what there is: `waysHere` in `main.tsx`): Map, Tree, Record, List, and then the other
  views there are at this point. It is the only place for that, on every level the same. Of more than five the last are behind More. Where it has no room
  between the place at its left and the people at its right, and on a phone, it is one button that opens. Back, forward and a reload know what was open. In
  the row below stand what is said for a moment, the greeting, what is new, and the open filter. On the back of a place there is no switch.
- **Left, under the tools, what the colours say** (`mapside.ts`): each state with how many there are, and Tilt, as wide as the tools. In a lower window its words
  go first, and then all but one button. That button shows all of it wide: the words of each flow, what is worked out, Tidy up. On a phone there is only the button.
- **At the lower edge, the line** (`ask.ts`, `ask.css`): in every place, on the map, in the list and on the page that says what the place is. A switch at its left
  says to whom one writes, the people here or the agent of the node; Tab turns it, and what was chosen is kept for each place on this device. "/" brings the
  cursor there, Enter sends, Shift+Enter begins a new line, Esc gives the keys back to the map. What was said opens over it as a sheet: closed, the last
  lines, or large, with the transcript of a call as a third tab. A pin puts it into the column at the left instead. Where a thing has no chat of its own
  one writes to the place it is in, and the line says which. What else stands at the lower edge of the map stands above it.
- **Left, the outline** (`outline.ts`): press the last name in the bar, or O. On the one map it is the tree the map has. A thing stands
  under the parent the map uses, and nowhere else. Levels 0, 1 and 2 are open; what is deeper is folded, with a count of what is inside.
  A kind, a person, and a message the browser brings are not rows. Where the one map is off, it is the rows of the list (`things.ts`).
  Folds and the filter are its own: nothing opens or hides on the canvas. A press shows the thing where it stands, two go in. A pin makes it a column.
- **Right, what is chosen** (`inspector.ts`): made from the description of its kind, always in the same order. What the browser can do with it
  on the canvas (open it there, connect it) is there too. About the place itself opens at the same side.
- **Under the bar, the call** ([calls.md](calls.md)), as one row: faces, what one sends, the transcript, “more”, the window, leave. The row, the menu behind “more”
  and the window are drawn as We draws them (`callwin.ts`, `tiles.ts`, `trees/callbar.tree`), with the devices, the way of the sound, one's
  own servers and “Show where I am” in one sheet. What was said and found opens beside it (`trees/call.tree`). `call-size` keeps the size.
- **With the window away the people of a call stand on the map** (`mapcall.ts`, `seats.ts`), each one's own live picture at the thing they
  look at: far a dot, nearer a face, near a window with the name; at the edge in its direction when that is not in the window; in the row when
  it is not known, or not said, and on the list. It is one video element, carried and never made again, and the sound is an element of its own.
  A press on a face flies there, “Go along” follows until one moves. What somebody looks at is what is chosen, or else what is in the middle
  once they are nearer than at first; it goes with the signal of where they are (`ad4m/around.ts`).

Whatever opens takes room from the stage, and moves nothing on it: a level is worked out for the window, and `Plane.stage` puts all of it into the
part that is free, smaller when it has to be. No card is under a panel at rest.

Esc puts these away one after the other, and then leaves the level. What was said over the line comes last before that.

A page that fills a level, like the list, a view or the page that says what a place is, goes up and down with the wheel, a finger and the keys. The wheel
never leaves it, also not at its end: out is Esc, back, and the way at the top. On the map the wheel goes nearer and further:
outwards past all of the place it leads out, one level at a time: from a thing to its place, and from there home. The rest of that turn does nothing.

At home the camera stays. The wheel scrolls the land when not all of it fits, and I and my host go with it. A pinch, minus and plus do nothing there,
and no turn of the wheel leads into a place: that is a press.

## Writing, with no form

What can be done comes from the `CAN` of the node, made from the space's shapes (`Offers` in `shapes.ts`) and what the caller may do (`node/caller.ts`);
`can.ts` reads it. Nothing counts as done before the executor has answered: also a call takes no sound before it. How that goes, with the ticket and `UNKNOWN`:
[bridge.md](bridge.md#one-write-tickets-and-last).

- What makes something new stands in the tool bar at the left, on a phone behind the plus in the row at the bottom (`tools.ts`): choose a kind, then press the ground or a thing. What
  can take it lights up. With the keys it is written at once, under what is chosen (`write.ts`). It asks for what is
  needed, one after the other. What goes wrong later is said there too, and what was typed is kept.
- A field is written where it stands on the sheet of its record: press it. Enter keeps it, Esc leaves it. An empty one has a plus.
- Other actions stand under the thing they are about. Those with a `CONFIRM` ask there. A refusal stands where it was asked.
- `web/src/workspace/hands.ts` draws this, not a view. A secret goes from there to the source and through no view.
- `trees/record.tree` ("Record" in the switch at the top) is the fallback: forms made from the same CAN.

## Since I was here

Who comes back to a place after half an hour or more reads one line (`sinceline.ts`): what is new, what became yellow or true, what was
taken, moved or changed, the messages and the calls since then. A number goes through its things one by one; they shine on the map until
looked at or the line is put away, and the list filters by them. What one did oneself is not counted, and the first time there is no line.

It is made from the statements of the space, each with its author and time (`ad4m/since.ts`): nothing is written for it. On this device is
kept when one left, and of each person the latest of what they had said: so clocks that differ do not hide or repeat anything (`since.ts`).
A statement that was taken away is gone: so deleted things are not counted, and how it stood before can not be shown.

## Map or list

Every level with things in it can be a list too (`things.ts` for what is in it, `listing.ts` draws it). Which one is kept for me and by level, on this device; a kind may say
`ARRANGE ( SHOW list )`. Rows and columns are made from the description of the kind: its state, then up to three fields (`COLUMN 1` on a field puts it first), then who
and when. What hangs on a thing (`FOLLOW`, or a field that names one of the same kind) opens under it. Only rows that can be seen are drawn, and 60 at
a time are asked for.

The filter (`sift.ts`, or F; in a list any letter) is one for both. On the canvas what does not fit fades and nothing moves, in the list it is left out; "12 of 340" is
always said, and nobody finds it still on when they come back. It goes to the source as a question. What a source does not answer (`LEFT`), and the state of a flow,
is worked out here over 1,000 records at most, and then it says "in the 1,000 newest".

## Home

The first level is a landscape (`land.ts` says where everything stands, `home.ts` draws it). One line crosses it. Below it is my own
ground with the places only I am in, beyond it are the shared ones. How far away a place is is how big it is, and that is set by hand and
kept on this device; there is no other size. A place that is moved moves alone: dropped onto another one it is the one that was dropped that
goes to the next free spot. With more places than the window holds the land goes on, and one scrolls. In a window of another size who would lie on
another stands aside, for that window only: the spot that was chosen stays the one that was chosen.

- **Over the line** nothing happens without a question. Mine pulled beyond it: "Share it" is three calls of the node (a link language from a
  template, the language published, the space published with it), and the question says so. Shared pulled to my side: it can not become only mine;
  "Keep it close" or put it back. The line has a lip, so nothing crosses by a slip of the hand.
- **The card** of a place that is lit has what is known of it, "Nearer" and "Further" for who can not drag, the link, and what the node offers.
- **From outside** a space is asked three small questions, and none for its content: its own record (We's `Space`: a sentence, a hue, a picture, a cover),
  who is in it, and whether somebody is in a call. What it does not say is not there.
- I stand in the middle of the line, with the device I am connected to beside me: its name, and how it is doing (`myside.ts`). Places keep clear of us. Before one is signed in the ring is empty and leads to signing in.
- **In a place** the land has gone down but for a small hill at the lower right, and there I stand with my device. Minus, plus and "All of it"
  are above me. The panel of a chosen thing moves all of that to its left. On a phone I am in the row with the tools and the field, and away while one writes.
- **My side**: a press there, or M, brings it up to less than half: I in the middle, my device, one row of my private perspectives, "New private perspective",
  "This app". With more places than fit in the row "My private perspectives" goes on to all of them. The place stays above it. The same corner, Esc, or a
  press on the place lets it sink. What was being written there waits and is there again. What lies under it is `inert`, and the keys go with it and come back.
- **On the way** into a place I share the land goes down, with my places on it, and I slide along to the corner; into one of my own it comes up behind the
  things. It is one picture that is moved. The ring one goes into and the ground of the place are there meanwhile, so nothing is empty. That way takes
  540 ms, any other 460. Who wants less movement gets none of it.
- **While I share my screen** in a call of this page my places are a number and my device has no name, till "Show them".
- **Where a press leads** is one function, `opens` in `shell/account.ts` (`main.tsx` only hands on to it): my face, my device, this app. The bar has neither a round sign nor a gear.
- Where my places are kept is said by that device, on the cards, and in a private place: “Only me · on …”.
- What is only there to be looked at is in "Examples", far away.

## Levels from before the one map

A space, and a thing in it, is shown as the map: one map with all of its things, whatever their kinds. That is what people get. Before that a
space had a level for each kind, with cards that could be opened in place, in four arrangements. That code is still there, behind a switch on the device: `ways` set to `old` in
`localStorage` (`ONE` in `world.ts`). Most checks look at these levels (`OLD` in `scripts/lib.mjs`). The next three parts are about them.

### Opening in place

A thing that holds others is closed or open. The handle, Space, or "Open 1 2 3" under a chosen thing opens it: what is in it stands under it
in rows, each level at 85 % of the one above, with one rail to every card. A card narrower than 96 px has no words, only its icon; go nearer
with the wheel and they are there. Closing takes the whole branch in and remembers what was open in it, on this device. Nobody makes room for
it: without room it is made a bit smaller, and if one could not read it then it stays closed, and the browser offers "Make room" or "Go in".
Only "Make room" moves others, and never what somebody placed.

### Moving

Who moves one thing moves that thing and what hangs on it. Nobody else goes anywhere: not in between, not when it is let go, not with the
next record and not when one comes back. It lands where the hand lets go, or at the nearest place where it covers nobody. How a level stood
is kept on this device for each size of the window and each way to arrange it. Only Tidy up, or another way to arrange it, lays it out again.

### Where things stand

`arrange.ts` gives the things of a level their places, by a small tree: `MODE` (grow, tree, free), `FOLLOW` a relation so deep (those
stand beside what they belong to, with lines; deeper is inside), `SIZE` by a count or a field in few steps, `ROOM` as an upper limit. The kind
gives the default, the level changes it for all, and I change it for me.

- **The same content gives the same picture**, on every machine with a window of that size: things are taken in the order they were made, then
  by address, and each takes the free place nearest to what it belongs to. So one more thing at the end moves none of the others.
- **While somebody looks nothing moves by itself.** Who comes takes the next free place. Who has no room is counted (`+3`) at what it belongs
  to. "Tidy up" shows first who would move and where to, and can be taken back.
- **How many** stand there is what this screen can show at 11 px and up, and never more than `ROOM`.
- **A place somebody chose** is a part of the level's width and height, or an angle and a distance beside the thing it belongs to: never
  pixels. It is for all where the level can keep it (`place` in its CAN), and the latest word counts; the others see who it was. What is only
  mine, and whether things stand beside or inside, stays on this device.
- **New** is what was made since I was here last. What is older and comes late says nothing. Five and more at once are one line.
- What belongs to something that is not here yet waits, and is counted.
