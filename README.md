# Coasys Browser

A prototype of a zoomable browser for Coasys spaces. Places hold things and other places, and all of them can be
entered. Seen from outside a place is a circle and a thing is a card; the one somebody is in fills the window. Each level can be shown
as a canvas, through a view, or as the tree it is (About, "Show it as a tree").

    ./start.sh            # http://127.0.0.1:4177

Needs Rust with the `wasm32-unknown-unknown` target, `wasm-bindgen` 0.2.127, Node, pnpm, and a checkout of
[coasys/we](https://github.com/coasys/we) in `.we`. `@coasys/connect` is not on npm: its source comes from a clone of coasys/ad4m
into `.ad4m` (CAL-1.0, not copied into this repo). `WE_REPO=… AD4M_REPO=… scripts/setup.sh` does both.

## How it works

    view tree  ─┐
                ├─ engine (Rust, wasm) ─ resolved tree, then patches ─ web renderer (We's components) ─ frame on the plane
    data trees ─┘

- `crates/ui-tree`: the tree, its text form, and every word of it (`vocab.rs`, `FORMAT 1`).
- `crates/engine`: reads a `VIEW`, resolves loops, conditions, state, routes and expressions, and answers what changed.
  `source.rs` is the port to where data comes from: `open(address, question)`, `act(action)`, `changes(since)`, all in trees.
- `crates/we-expr`: We's expression language, copied (MIT, see its `NOTICE.md`).
- `crates/engine-wasm`: the engine for a page.
- `web/src/plane.ts`: the zoom plane. One transform on one element, written per frame, outside any UI framework.
- `web/src/chrome.ts`: what the browser says around a level, the same everywhere: whose place it is, how things stand, what came.
- `web/src/theme.ts`, `trees/themes/glow-dark.tree` and `glow-light.tree`: the look, Coasys Glow and its light side, as themes over We's
  roles, written from coasys/we#880 by `scripts/port-themes.mts`. Dark unless somebody chose under the round sign at the right end of
  the bar. No size or colour of a component is set by hand.
- `web/src/ground.ts`: what is behind a level. It is the space's: its `COVER`, or light in its colour, a little dimmer with each level.
- `web/src/renderer.tsx`: resolved nodes to components.
- `web/src/levels.ts`: which level is where, what can be done there and which view it gets. Trees in, no DOM. `scenario.ts`: the test
  data and what is at the start. `mount.ts`: a view in a circle, and what the host lends it. `world.ts` puts the three together.
- `trees/`: the views. `ported/` is made from We's templates by `scripts/port.sh` (`LEFT-OUT.md` says what is missing),
  `bar.tree`, `polls.tree`, `habits.tree`, `canvas.tree`, `record.tree` and `raw.tree` are written by hand.

- `web/src/ad4m/`: the source for a real AD4M executor. `space.ts` answers the engine's port from what it knows and asks for what
  is missing; `ask.ts` turns a question into AD4M's; `reader.ts` and `media.ts` are the only files that use the client (`@coasys/ad4m`, CAL-1.0),
  and `people.ts` its way to read a literal.

### A question, and what is not answered

A question is one optional tree, and each part of it is optional. The source answers what it can, and says what it can not:

    ASK
      WHERE ( OBJECT ( ENTRY ( NAME state, VALUE open ) ) )     We's where-object
      ORDER ( OBJECT ( ENTRY ( NAME title, VALUE asc ) ) )
      TEXT "ladder"                                             in any text of the record
      TIE ( NODE <topic-1>, FIELD topic )                       its field names that one; LIST: that one's list names it
      FROM 36
      LIMIT 18

    GROUP
      COUNT 212                 how many fit in all
      LEFT ( VALUE where )      not answered: whoever asked does it over what came, and FROM and LIMIT with it
      PARTIAL 2400              not all came, there are so many
      RECORD …

A view's `ASK` is handed down as such a question. What came short is in `<name>Status` (`partial`, `total`), and the host writes
it under the view. An AD4M space gives 1,000 records at most for one question. `ad4m/ask.ts` says which questions it can answer.

### What a place is

Every address also answers `DESCRIBE`: a space, a group, a record, a language and the node, all in one form (`vocab.rs`). One sentence
that says what it is for, its own fields with type, choices and sentence, what can be in it, its actions, its flows as steps, and who
keeps the rules. `describe.ts` reads it and makes pages of sentences from it, in which every word can be opened, down to text and
number. The browser tells seven kinds apart (private space, neighbourhood, group, record, expression, node, language) and no others.
What a place does not say is named as missing. One that says nothing is read from what is in it, and the page says that too.

`shapes.ts` makes the `CAN` and the description of a space from its shapes and flows. `memory.ts` is a space in the page with a DNA of
its own: `trees/data/notes.tree`, `hall.tree` and `shelf.tree` differ in nothing but their trees. For AD4M the sentences are the hints
of the shapes, fields and flows; it has none for a space itself, and nobody who keeps its rules.

### When others write

A source tells what changed by number, and keeps the latest only: who asks from before that is told that everything may be different.
An AD4M space looks at the links that came: 60 ms after the first one when it was quiet before, else 200 ms at a time. It reads the records they name, if somebody looks at them, and asks each
question again for those records only. A whole answer is read again after a gap in the line, for a changed shape, or when a place at
its end falls empty. What nobody looked at for three minutes is let go. A space one
has left stays in memory and its news are heard, so who comes back sees it at once and only what changed is read. With more than 20,000
records in all spaces together the one that was left longest rests, and is not watched any more.

**What I do is seen at once** (`ad4m/sent.ts`). It is never written into what the node said, it lies on it: on the record, on the answers to
questions, on the counts. Each reading has the turn at which it began, and so has the yes of the node; mine lies on whatever was read before
its yes. So nothing is compared and nothing flickers, also when somebody else changes the same thing. On a no it goes, with the reason; when
the line breaks it stays, marked, till the node can be asked. After 0.7 seconds without an answer it is paler on the map. Votes, steps, kinds
and the deletion of what somebody else made are seen when the node has done them.

1,000 records of one shape, 20 link events a second for 30 seconds, one page looking (`scripts/measure-live.mjs`, headless Chromium,
local executor, idle priority, 27 Dec 2026):

| | template: before | after | circles: before | after |
|---|---|---|---|---|
| questions to the executor | 202 | 126 | 430 | 15 |
| read over the line | 48.0 MB | 0.55 MB | 2.96 MB | 0.39 MB |
| executor busy, of one core | 31.5 % | 4.4 % | 7.4 % | 3.2 % |
| page busy | 17.9 % | 11.9 % | 7.4 % | 1.2 % |
| a write is on the screen after, median / worst | 313 / 326 ms | 133 / 234 ms | not measured | not measured |

## Your own AD4M spaces

"Connect AD4M", bottom right. Coasys Connect does the rest: a window opens, the person chooses a device and sees what is asked.
"Connect" may read and write, "Connect to look only" may read. The session is kept for the tab (`sessionStorage`, `web/src/ad4m/kept.ts`),
so a reload stays connected, and a node that is away is waited for. A new tab gets it from an open one, by a `BroadcastChannel`. "Disconnect"
forgets it in every tab and ends it at the node. Nothing is in `localStorage`: it goes with the
tab, and a session that is not renewed ends within an hour. The page people sign in on is `dev.coasys.id` while coasys.id is not up; `VITE_CONNECT` sets
another one when the page is built. It has to allow the address this page is served from. For a node without an identity: `#ad4m=http://127.0.0.1:12000&token=…` after the address. It is taken out of the address
bar at once, and the page asks before it connects: whoever made the link chose the node.
A node takes the token of its socket in the address only. So where a connection fails, the browser's own line about it in its console
shows the token; the page itself writes it nowhere.
The AI of the node is not asked for there (`web/src/node/byConnect.ts`): that page refuses a right whose name has a space.
`VITE_CONNECT_AI=yes` asks for it, once the page takes it.

A source is called `<executor>/<uuid>`, and the executor itself `<executor>/node`, where the executor is its address: `127.0.0.1:12000`.
These are names for this page. What is kept or sent to others has to go by the `ADDRESS` of the space.

What a session may do is decided by its token, at the executor: one that looks only was given no right to write. In the page the
reads go over a socket that lets nothing else through (`reader.ts`), and writes over the node's own line, only from `act`. That
keeps the page's own code honest, and binds nobody else.

What somebody wrote with We's editor is read before We's components get it (`web/src/blocks.ts`). A view can not bring code: `web/src/safe.ts` says what it may put on an element, and the page has a content policy (`web/index.html`).
The preview server sends it as a header too, with `frame-ancestors 'none'`: whoever serves the page elsewhere has to do the same (`web/vite.config.ts`).
Pictures may come from any address, so a record with a picture tells its server that somebody looks.

The build for the checks (`scripts/serve.sh`, `VITE_CHECKS=1`, in `web/dist-checks`) is another one: it does not ask, keeps the token
for the tab, and can be looked into from outside (`window.browser`). `start.sh` serves the build for people.

## Connections

A kind may say that its records connect two others: `CONNECTS ( FROM source, TO target, WORDS label )`, with the names of its fields
(`vocab.rs`). On AD4M that is read from the anchors of We's `Relationship`. Such a record stands nowhere: `ties.ts` draws it as a line with
its words and an arrow. The relations a shape declares are drawn too, quietly. Press a line to read it, write its words or take it away.
Pull the dot at the lower edge of a card to another card, or choose one and press Connect: the relations their shapes have come first, then
one's own words. Where a space has no kind for that, About says so. `connect.ts` asks the CAN for all of it.

With the hand, on the map. A thing that is pulled somewhere stays there, for everybody, with all that hangs on it; nothing else moves, and
what comes later goes round it (`byhand.ts`). Its spot is a record of a kind of our own, `coasys://browser/Spot`, which comes into a space with
the first of them: one for each thing and each way the map can stand, as parts of the free window (`spots.ts`). Held over another thing it is
asked whether it goes below that one (`drag.ts`, `below.ts`). From the dot of a chosen thing, or with C, two things are connected (`joins.ts`).
Ctrl+Z takes back what I did last in a place, and with Shift does it again (`undo.ts`): a deleted thing comes back with the statements it was made
of, as they were signed, and what somebody else changed since stays.

## Opening in place

A thing that holds others is closed or open. The handle, Space, or "Open 1 2 3" under a chosen thing opens it: what is in it stands under it
in rows, each level at 85 % of the one above, with one rail to every card. A card narrower than 96 px has no words, only its icon; go nearer
with the wheel and they are there. Closing takes the whole branch in and remembers what was open in it, on this device. Nobody makes room for
it: without room it is made a bit smaller, and if one could not read it then it stays closed, and the browser offers "Make room" or "Go in".
Only "Make room" moves others, and never what somebody placed.

## What belongs to what, and how it stands

The map of a space goes by the links its kinds have, from either end and to one or many (`hanging.ts`): a task that names what it is part of, or a
goal that names all it requires. Where a kind is linked to itself that is the tree, and things of other kinds hang on it by a field that leads into
it. What hangs on several stands at the first, and has a line to the others; a circle is opened. Only the tree is laid out (`place.ts`): a note
beside a thing is a slip at it, and what hangs on nothing waits in a heap at the right edge, so none of them moves anything. A call is no thing here.

How a thing stands is said by its flow, or by a field with a few words (`stand.ts`). A word that names a colour is drawn in it; besides red, yellow
and green another colour is not counted. What has others below it that say how they stand takes it from them, as a ring, and is asked itself only
when all of these agree. One press beside the chosen thing says it (`strip.ts`; another part of the page puts something there with
`map.strip.add({ key, make })`). As a tree (`treeplace.ts`) each thing is a box with its name in it. `scripts/check-affairs.mjs`, `check-read.mjs`.
Who takes a thing (`takes.ts`) is a field of its kind that leads to a person, else the one its set names with `WHO`: beside the chosen thing the
faces of the people of the place take it with one press, and a name is written, as We writes it. A link to one thing (`goto.ts`) names the place
and the thing in the fragment of the page's address and holds no token; who is not in the place is asked to join first.

## What stands around the canvas

- **Left, the outline** (`outline.ts`): press the last name in the bar, or O. The things of the space as a tree, on the rows of the list
  (`things.ts`) with folds and a filter of its own: nothing opens or hides on the canvas. A press shows the thing where it stands, two go in. A
  pin makes it a column. The talk is the other tab of that column.
- **Right, what is chosen** (`inspector.ts`): made from the description of its kind, always in the same order. What the browser can do with it
  on the canvas (open it there, connect it) is there too. With nothing chosen the tray is there instead. About the place itself opens at the same side.
- **Under the bar, the call**, as one row: faces, what one sends, the transcript, “more”, the window, leave. The row, the menu behind “more”
  and the window are drawn as We draws them (`callwin.ts`, `tiles.ts`, `trees/callbar.tree`), with the devices, the way of the sound, one's
  own servers and “Show where I am” in one sheet. What was said and found opens beside it (`trees/call.tree`). `call-size` keeps the size.
- **With the window away the people of a call stand on the map** (`mapcall.ts`, `seats.ts`), each one's own live picture at the thing they
  look at: far a dot, nearer a face, near a window with the name; at the edge in its direction when that is not in the window; in the row when
  it is not known, or not said, and on the list. It is one video element, carried and never made again, and the sound is an element of its own.
  A press on a face flies there, “Go along” follows until one moves. What somebody looks at is what is chosen, or else what is in the middle
  once they are nearer than at first; it goes with the signal of where they are (`ad4m/around.ts`).

Whatever opens takes room from the stage, and moves nothing on it: a level is worked out for the window, and `Plane.stage` puts all of it into the
part that is free, smaller when it has to be. No card is under a panel at rest.

Esc puts these away one after the other, and then leaves the level.

## Moving

Who moves one thing moves that thing and what hangs on it. Nobody else goes anywhere: not in between, not when it is let go, not with the
next record and not when one comes back. It lands where the hand lets go, or at the nearest place where it covers nobody. How a level stood
is kept on this device for each size of the window and each way to arrange it. Only Tidy up, or another way to arrange it, lays it out again.

## Writing, with no form

What can be done comes from the `CAN` of the node, made from the space's shapes and what the caller may do (`web/src/ad4m/can.ts`).
`act` sends only what that CAN holds at that moment. The executor answers later: a change with a `LAST` that has the `TICKET` of the
receipt. Until then nothing counts as done: a view's `SEND` runs its `THEN` with that answer, and a call takes no sound before it.
When the line breaks in between, the answer is `UNKNOWN`. The same record of a space made once more then has the same id, so there are never two.

- What makes something new stands in the tray at the bottom: press it, or drag it to where the new thing should be. It asks for what is
  needed, one after the other. What goes wrong later is said there too, and what was typed is kept.
- A field is written where it stands on the sheet of its record: press it. Enter keeps it, Esc leaves it. An empty one has a plus.
- Other actions stand under the thing they are about. Those with a `CONFIRM` ask there. A refusal stands where it was asked.
- `web/src/hands.ts` draws this, not a view. A secret goes from there to the source and through no view.
- `trees/record.tree` ("View" on a record) is the fallback: forms made from the same CAN.

## Since I was here

Who comes back to a place after half an hour or more reads one line (`sinceline.ts`): what is new, what became yellow or true, what was
taken, moved or changed, the messages and the calls since then. A number goes through its things one by one; they shine on the map until
looked at or the line is put away, and the list filters by them. What one did oneself is not counted, and the first time there is no line.

It is made from the statements of the space, each with its author and time (`ad4m/since.ts`): nothing is written for it. On this device is
kept when one left, and of each person the latest of what they had said: so clocks that differ do not hide or repeat anything (`since.ts`).
A statement that was taken away is gone: so deleted things are not counted, and how it stood before can not be shown.

## Talking and calling

Every shared place has a chat (`side.ts`, `talk.ts`, `trees/chat.tree`), with what the space already has for messages:

- **At the space:** what its shapes offer as one text tied to it. When a shape says it is one of the interfaces `chat.tree` is
  `FOR`, only those count. In a space of We it is We's own talk (`ad4m/we.ts`): typed texts in the collection its record names as `root`.
- **At a thing:** a text that hangs on that thing; in a space of We a comment (a `reply` in its `responses`). A thing nothing can
  hang on has no chat. A line written at a thing never goes to the whole space.
- **Where nothing can be a line,** the first message puts We's two kinds in (`begin-talk`, of the kind `rules`: the browser's own panel asks
  for it, and the engine refuses it to every view). Not before all of the space is here. Its collection has the same address at everybody.
- **Who may only read** gets what others wrote (`SHOWS` in the tree, beside `CAN`) and no field.

`?why=1` says why there is a chat here, or why not.

Something new that somebody else said while one was elsewhere is a small lilac sign at its thing on the map, at the space at home, and at the
Talk button for the place one is in (`unread.ts`). The space says who said something last and where (`NEWS`, from the last 60 lines of each
kind); how far one has read is kept on this device alone. At home that is asked of spaces with We's kinds; of others it is known once one was in.

A call (`call.ts`, `trees/call.tree`) needs a shape with the interface `call.tree` is `FOR`, and a space that can carry it: by
signals, or by the executor when everybody is at it. The call is a record. The media is the client's own session (`media.ts`).

- **What is sent** (`devices.ts`): "Muted" is said when the call was told to send nothing and has done it. If that is not sure, it says
  so. A camera that is off is let go. The screen takes the place of the camera: a call has one picture of each person.
- **Who is in it:** where the space carries signals, who is there now (`presence.ts`). Each page writes into the online status of its
  agent where it is, with a number that goes up every 10 seconds, for others who read it. What counts here is who is heard (`around.ts`, below). Elsewhere it is the list
  of the record, and the call says that this list can be wrong.
- **The end:** the last one out writes it. Whoever leaves looks on for up to a minute, so two that leave at once end it too. When
  every page died nobody writes an end: the record stays open, and the call is not offered any more.

- **Before it** (`lobby.ts`) one sees oneself, picks the devices and hears whether one is heard. It can be left out from then on.
- **A line that breaks** is made again by the client. "Join again" makes a new one by hand; the call stays the same.
- **One way for all:** by the relay of a node only when everybody is at it. Each says which way they go, and from person to person wins.
  A node may say that it passes calls on and nobody gets to it: that is known when it listens on its own computer alone (`sfu.status`,
  `web/src/node/passes.ts`), and otherwise after eight seconds without a packet. Then all go from person to person.
- **The switch** “Send the call through the node (SFU)”, behind the button with the devices, is one choice for the whole call. It goes
  round with its number in what each says of where they are; the last one counts (`web/src/ways.ts`).
- **No way:** who can not be reached after 25 seconds is named in a sentence. The servers in between (STUN, TURN) are those of the node's setting
  `sfu_ice_servers`; without it there is public STUN and no relay, as in We.
- **Servers of one's own** (`ice.ts`): the part "Connection", beside the devices in a call and before it, takes addresses (stun:, turn:, turns:)
  with a name and a password. They are kept on the device only and used beside those of the node, in calls from person to person. A call
  that is going on joins again by itself. Checked over a relay by `scripts/check-ice.mjs`.
- **Two who press "Call" at once:** whoever is alone in the later call goes over to the other.

In a space with the shapes of the Coasys app a call is one of its collections, and it is written as We writes it (`ad4m/we.ts`): the
same record, the same room, so that both programs should meet in it. That was not tried with We itself.

A relay is set up on the page of the node (`web/src/node/relay.ts`): an address, a name and a password, or a password alone, from which the
node makes a name for each person. The password goes from the field into the setting and is in no tree, answer or log. "Try the relay" lets
two ends in the page meet over it. One relay is enough when either side has it. It counts when the node starts again.

### What is said

`transcript.ts`: one switch for all who are in the call. Each one's own node writes down their own microphone with its speech model, so who
said a line is who signed it. The lines are texts of the call with `source: spoken`. "Not me" leaves one out, muted writes nothing. Speech
is told from silence by We's code, in the page.

It is read in the panel of the chat (`side.ts`). While one is in a call that has a tab "Transcript": all lines, who said each and when, the
newest in sight unless one reads further up, and faint below them what is heard of oneself and is not a line yet. When somebody switches it on,
everybody in the call is told in one line that it goes into the chat of the place. What is typed meanwhile goes into that chat, also at the
level of the call itself. After it the call is an entry there ("Call, 28 Dec 21:50, 34 min, Nico and Josh, 212 lines"), and a press opens
what was said. A call of We has no end in its record: it is as long as till the last word in it.

### What is found in it

`ad4m/found.ts`: AD4M's auto-processor, with the names and the query of We, so there is one of it for a call. A space with shapes of its own
can have it too, when one says that it is a call and one that it is a message (`talkForm` in `ad4m/we.ts`): the beginning "Working group" does. One node reads, and all see
it. The kinds it looks for are those whose shape has a sentence that says when one is meant; `Relationship` is left out, for it can not be drawn here.
What it makes is a record with a mark over it: "Keep" takes the mark away, "Skip" the record. "Keep all" is for new things only; a change to
something that was there before is looked at one by one, because a small model suggests wrong ones. AD4M has no rule for each kind that keeps by itself.

The level of a call is a canvas that begins empty. On it stands what was found, and what was there before and is spoken of by name (half of
the words of its name in one line, two at least). "Said in 3 lines" is counted the same way: the model does not say which line a thing came from.

## Who is where

`around.ts`, `ad4m/around.ts`: over the signals of the link language, to everybody who is in the space, and to nobody else. Each page says which
level it is at when that changes and every 8 seconds. Whoever is silent for 25 seconds is gone, a pointer after 4; who leaves is gone at once. A page nobody
looks at for a minute stops, unless it is in a call. A pointer is sent as a part of the thing it is over. The eye in the row switches it off.
None of it is a record.

## People

A person is a node at their DID: `RECORD <did> ( OF person, NAME, PICTURE, about, DID )`. The source reads it from the public
perspective of that agent, in the words of WE, Flux or the launcher (`ad4m/people.ts`), once, and again after five minutes when somebody
looks. A name is what somebody says about themselves. So the DID is in the title of every name and on the person's page, and it stands
beside the name (`ALIKE`) where two people of a space have the same one, and where somebody is called "You". Letters of other alphabets
that look alike are not noticed. A picture comes from a language the executor has already, never from an address on the web.

A shared space has a group `People`, for a session that may ask who is in it (`neighbourhood:READ`), and "Invite" on its rim: an action of
kind `copy`, which the host copies and sends nowhere.

## A new identity, from the program

After the 12 words the keeper of the master key (`ad4m-custody`, AD4M #2339) wants an email address checked, where the universe has
identity services. That happens on their page, `/email`, in the person's browser: there is the captcha, and nothing here goes around
it. The page sends one token back to `127.0.0.1`, to the keeper, and the window goes on by itself. The address and the code never
come to this program. `desktop/electron/pageOpener.js` opens the page in the keeper's place; `desktop/identity/email.ts` draws the
two screens that We's window does not have yet.

    TEST_HOME=… AD4M_TOOLS=… SITE_REPO=… node desktop/scripts/check-newid.mjs [pictures]

## The node, behind the gear

The gear opens the page of the node one is connected to, or of an example. It is no circle: it is what carries them. The page
(`sheet.ts`) is made from the node's description and its `CAN` and from nothing else, so a setting that is new there is here, with the
control for its type. What takes several calls (the profile, the AI on this computer, trying a model, an app that asks) is in `web/src/node/own.ts`, named under `by` in the
description; for who reads the trees it is like the rest. `scripts/check-sheet.mjs` adds three settings to a description and looks for them.

The executor sets up the model for writing it picks itself and has no call to name another. So the program (`desktop/electron/models.js`) lets the person choose from
`desktop/models.json` (the list of AD4M at the pinned commit: `node scripts/desktop-models.mjs ../ad4m` writes it anew), fetches that file, checks its sum, and enters it in the
executor's selection. All else is done by the executor. Joining an identity publishes this computer's empty profile over the one that was there: the program reads that one before, and
the page writes it again once.

What a node says about itself stands in one file, `web/src/node/description.json`, in a form the executor could answer by itself.
`scripts/node-description.mjs <ad4m checkout> <commit>` reads names, types, choices and sentences from the executor's code; what is written
by hand stays, and is named under `hand`. Without arguments it prints which is which. The calls themselves, their params and guards come from the
handler map (`map.json`, by `scripts/node-map.mjs`). No file outside `web/src/node`, `web/src/ad4m` and `web/src/machine` names one
(`scripts/check-names.mjs`).

A list that grows at its end (a field of `TYPE lines`) has one component, `lines.ts`. Hosting and wallet are drawn by views that are
trees (`trees/node/`), as if the node had brought them; "As a plain list" shows the same without. What moves money, and what joins or
resets the wallet, is offered with the node's own question and is not sent from here (`held` in the description).

`web/src/machine` is what no executor can answer when it is off: is it running, start, stop, the last lines of its log file, its data
folder, its version. The same three calls. A web page has none and says so; `?machine=1` in the build for the checks has one that is not real.

`?closed=1` also shows what the caller may not do, with the reason. `?node=all` offers every write the map has for a perspective.

    AD4M_WORLD=… PORT=4179 node scripts/check-node.mjs      # two callers, create, rename, remove, lock, unlock
    AD4M_WORLD=… PORT=4179 node scripts/check-sheet.mjs     # the page, with and without a node
    PORT=4179 node scripts/check-theme.mjs                  # any theme after any other, against a fresh page, and a space as a map
    AD4M_WORLD=… node scripts/check-can.mjs                 # the forecast of every guard against the executor
    node scripts/node-sort.mjs                              # every method, sorted by what it is to an interface

### Your host

What is about other people on this node stands on a page of its own, one row in the list ("Your host"): a group of the description
that has a `PAGE`. `web/src/node/host.ts` puts several calls together: how it stands (`trees/node/host.tree` draws it), the address
and its check, the link of an invitation. Money is read there and never sent. Memory, processor and disk are measured by the
program (`desktop/electron/load.js`); a page in a web browser says that it can not.

- **The address for others** is written to `public_origins` together with the addresses of this computer. As soon as one is named
  no other counts, so without them the owner would be shut out of the page on the own computer.
- **The check** goes there as a guest does, over https and the socket, with no key. It is made from this computer: it does not
  prove that people elsewhere get through.
- **An invitation** is a link to `/invite` of the sign-in page (`VITE_CONNECT`), host and secret behind the `#`.
- **Spaces of guests** are in the executor's list for its operator, with their names. The browser leaves them out.

### From a web browser to the node of the program

"Use it from a web browser" gives `http://127.0.0.1:4177/#node=http://127.0.0.1:<port>` (`VITE_PAGE` names another page): an address,
and no key. The page asks for the sign-in, and the window of Connect shows the node as a proposal that nobody picked yet. Only an
address of this computer is taken from such a link. Chrome asks once whether the sign-in page may reach programs on this computer.
The sign-in page has to allow it in its own policy too.

    TEST_HOME=… AD4M_TOOLS=… SITE_REPO=… node desktop/scripts/check-connect.mjs [pictures]     the whole way, with a second person
    TEST_HOME=… AD4M_TOOLS=… SITE_REPO=… node desktop/scripts/check-ways.mjs [pictures]        with an ID that was made on the site

The first needs a site that has the page `/invite`; without it everybody may join instead.

## Where things stand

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
- A node on another machine is named on the chip, by a dashed line under the shore and on the cards.
- What is only there to be looked at is in "Examples", far away.

## Canvas or list

Every level with things in it can be a list too (`things.ts` for what is in it, `listing.ts` draws it). Which one is kept for me and by level; a kind may say
`ARRANGE ( SHOW list )`. Rows and columns are made from the description of the kind: its state, then up to three fields (`COLUMN 1` on a field puts it first), then who
and when. What hangs on a thing (`FOLLOW`, or a field that names one of the same kind) opens under it. Only rows that can be seen are drawn, and 60 at
a time are asked for.

The filter (`sift.ts`, or `/`) is one for both. On the canvas what does not fit fades and nothing moves, in the list it is left out; "12 of 340" is
always said, and nobody finds it still on when they come back. It goes to the source as a question. What a source does not answer (`LEFT`), and the state of a flow,
is worked out here over 1,000 records at most, and then it says "in the 1,000 newest".

## What a button does

A view may come from anybody. One that did not come with this browser sends nothing by itself: the browser says in one sentence, made
from the action, what it will do (`trust.ts`). Every text of others in it is marked and has its address, and every argument is shown whole. The
question is a dialog in the top layer, outside of every view, and no view changes while it is open. "Always" can be had only for adding something
that can be taken away again, for that text of the view and that space; each time it says "Added a task · Undo".

Some things no view may ask for at all, not even one of this repo: money, the wallet, taking data out, signing, secrets, rights, deleting a
space, installing something, and answering for the person. The engine refuses them (`crates/engine/src/guard.rs`), by `GUARD` on an action, by a
field that is a `SECRET`, or by its kind. They stand on the pages the browser draws itself.

## Views and kinds in a space, and the agent

A space can bring views (`dna.ts`, `views.ts`): records with a key and a version, the text as a file of the node's file language. A change is one
more version, so an earlier one can be brought back, on the page that says what the place is. Mine come first (kept on this device), then the
space's, then the browser's. A view from a space is never trusted; one that can not be read or drawn is left out, and the level says why.
The page that says what a place is ("DNA" in the bar, "More kinds" beside the tray) shows the map of its kinds and, beside it, what is installed by what
brought it (`dna-map.ts`, `dna-board.tsx`). What comes with WE and the browser is folded away as "Built in" (`builtin.ts`).

- **A set of kinds** is a tree in `trees/bundles`: kinds and flows that make sense together, each kind with an `ADDRESS`. That is what it is known by, so whoever
  takes the same set, twice or at the same moment as somebody else, gets the same kinds. What is here already stays as it is, also another kind of the same
  name. "State of affairs" has the address of WE's own.
- **An empty place** asks in its middle what one wants to work with (`empty.ts`): State of affairs, Tasks, Notes, Decisions, then all sets, and "Only talk
  for now", which only puts the cards away and opens the talk where there is one. Who takes a set writes the first thing right there. Only who joined and
  has nothing yet is told to wait for the others.
- **The name of a thing.** Each new kind marks one field as `identity` (`nameField`): AD4M then shows the model of an interpreted call the things that are
  there, and does not make a second one of the same name. By hand two of one name stay two. A line, a loan and what is said have no such field.
- **A kind** can get another name, icon, colour and sentence at any time, and more fields. The sentence is what the interpretation of a call goes by; a call
  that is being read is read for new kinds from then on. A shape is written whole, so whoever added a field looks a moment later whether it is still there.
- **A flow** gets more states and steps (`flowChange`). A new state stands after the one one comes from, and none before the first.
- **Not offered**, because it would lose what somebody wrote or stop a vote: taking away or changing a field, a state, a step or a kind, and how many have to
  agree to a state that is there. A field for one of WE's own kinds (`we://Topic`) neither: WE writes these anew whenever somebody opens the place there.

- **A kind from a sentence**, where the node has a model for writing (`agent/sketch.ts`): a session that may only read writes a `SHAPE`, the page checks it, and it
  opens as the form for a new kind. Only the person adds it. Without a model nothing of this is shown.

All of it is asked each time, and only the page of the browser can ask for it (`GUARD`). Who may not change it sees the page without a button, and why.

The tab "Agent" is a window on an AI session of the node (`node/sessions.ts`, `agent/`): model, history, loop and tools are the node's, and a reply
goes on when the page is closed. The session may read this one space and write nothing. What it wants to change stands in its answer as a
proposal; the browser checks it, sends it back up to three times, draws it beside the level, and puts it in after a yes. The preview says
what each button writes, also when it empties a field. The model is the one the node uses by default. Without one the tab leads to where it is set up.

    node scripts/check-dna.mjs; AD4M_WORLD=… node scripts/check-agent.mjs       # the second with a scripted model (`fake-model.mjs`)
    AD4M_WORLD=… node scripts/check-bundles.mjs                                 # two people at two nodes (`people-world.mjs`): an empty place, together, also in a call, what a model is given
    AD4M_WORLD=… node scripts/check-sentence.mjs                                # a kind from a sentence, with a scripted model
    TEST_HOME=/tmp/an/empty/folder node desktop/scripts/check-agent.mjs         # in the program: the small model it can download, and the scripted one
    AD4M_WORLD=… KIND=LLAMA_SERVER MODEL=… MODEL_URL=http://127.0.0.1:… node scripts/play-agent.mjs 3 <folder>      # with a real one

## As a program, with a node of its own

`desktop/` is a small Electron host: the page of `web/`, and an executor that runs while the window is open. `desktop/pack.sh` makes one
AppImage. The executor is the one AD4M's CI built for the commit in `desktop/executor.json`, taken only with the sum that stands there.

- **One folder**, `~/.coasys-browser-dev`, with a mark in it. A folder without that mark, or for another universe, is refused (`folder.js`).
- **The first time** a person is led through a few steps (`guide.ts`): who they are, their name and picture, an AI of their own. The steps are a tree of the
  machine (`GUIDE` at `machine|Setup`), and what is on a step is a place like any other. Each can be skipped, and is in the settings later.
- **The identity** is made, brought back or linked in a window of its own (`desktop/identity`, We's `identity-portal`), with its own session, scheme and preload.
  The keeper of the master key is AD4M's `ad4m-custody`, a process beside the node (`scripts/keeper.mjs` builds it). It has a folder of its own here and is not
  let near the keyring: We's development app has its keys there under the same names. The page hears how a step ended, and what is public.
- **Copies** (`copy.js`): everything in one file, sealed with a password. **Care** (`care.js`): too little room, and data of a newer version, are said before the
  node is started on it.
- **The database** a new node begins with comes along empty, made by the packed executor (`scripts/empty.mjs`): that was most of a first start.
- **The agent** is made without a question. Its passphrase is random, sealed by the keyring of the system; without one it is in a file for
  this user only, and the app says so (`key.js`). It is never made anew when the keyring does not answer.
- **The node** (`node.js`) has a port of its own away from 12000 to 13000, and another key for every start, in its environment. It ends when the
  window is closed, and when the program dies. One that ends by itself is started again three times; then the page shows its last lines.
- **The page** comes from the package at `coasys-browser://app/`, sandboxed, with the content policy of the web build. It stays where it is; links
  to the web and to mail go to the browser of the system. It is given `window.coasysHost` and nothing else (`web/src/machine/host.ts`).
- Universe `development`; `COASYS_BROWSER_UNIVERSE=local` for checks.

A new space can begin with the shapes and flows of a tree (`BEGINNINGS` in `scenario.ts`, written by `ad4m/dna.ts`), or with those of the Coasys app
as We makes them (`scripts/coasys-shapes.mjs`).

    desktop/pack.sh
    (cd desktop && node --test test/*.test.js)
    TEST_HOME=/tmp/an/empty/folder node desktop/scripts/check.mjs                 # needs a display; APP=….AppImage for the packed one

## Use

Double click a thing to go in, or press it and Enter. `Space` brings what a thing holds out beside it or puts it back, `Y` turns a card, and `T` tilts the map. `Esc`, or a double click beside it, goes out. On a map a double click beside everything does nothing: there the way out is `Esc`, the wheel or the names at the top. The wheel moves the camera; inside a view
it scrolls what is under it, and Ctrl+wheel or a pinch still moves the camera. A view that is open at
its place on the map stays open whatever the camera does, with what is typed in it: `Map` closes it, or going to another place.

## Check and measure

    cargo test; node scripts/units.mjs
    export PORT=4200; scripts/serve.sh; for c in '' -places -look -icons -home -list; do node scripts/check$c.mjs; done; scripts/serve.sh stop      # serves the build for the checks
    node scripts/check-harm.mjs                                   # content of others that means harm, with the content policy and without
    WAYS=one node scripts/check-harm.mjs                          # the same in what people get: the one map for all
    node scripts/check-open-view.mjs                              # a view at its place on the map: its box, what is typed in it, a phone, the keys
    node scripts/measure.mjs --rounds=2 "--case=5 live=live=5&tick=250"
    node scripts/treecost.mjs

With a real executor, a throwaway one with its own data (`AD4M_WORLD` is an empty folder, outside the repo):

    export AD4M_WORLD=/tmp/ad4m-world
    AD4M_EXECUTOR=/path/to/ad4m-executor node scripts/ad4m-world.mjs start    # 688 records in three spaces, AD4M_BIG=n for more
    node scripts/check-ad4m.mjs
    node scripts/check-share.mjs                                  # sharing a space from the home, joining, leaving
    node scripts/world-write.mjs                                  # once: spaces for writing and talking
    node scripts/world-places.mjs                                 # once: the three test spaces, as far as AD4M can hold them
    node scripts/check-ad4m-places.mjs                            # these, and places moved by two people
    node scripts/check-ad4m-list.mjs                              # the list and the filter over 400 records
    node scripts/check-write.mjs                                  # records, chat, calls, two windows
    node scripts/check-build.mjs                                  # the build for people: closed, and a link is asked about
    node scripts/measure-live.mjs                                 # a busy space of 1,000 records
    node scripts/measure.mjs --write "--case=a group=river|Observation;"
    node scripts/ad4m-world.mjs stop

Separate people, two executors and a link server that carries signals between them (what is needed stands in the head of the script):

    AD4M_WORLD=… AD4M_TOOLS=… AD4M_LINKS=… LINK_BUNDLE=… node scripts/people-world.mjs start
    AD4M_WORLD=… node scripts/check-people.mjs                    # names, invitations, calls between four people
    AD4M_WORLD=… node scripts/check-plan.mjs                      # an empty place, a set, a goal and what is below it, how it stands, a call: by two people at two nodes
    AD4M_WORLD=… node scripts/check-around.mjs                    # who is where, pointers, follow
    AD4M_WORLD=… node scripts/world-coasys.mjs                    # one more space, with the shapes of the Coasys app
    AD4M_WORLD=… node scripts/check-bare.mjs                      # a joined space whose kinds the node holds back
    AD4M_WORLD=… node scripts/check-calls.mjs                     # calls in it, and by the relay
    AD4M_WORLD=… node scripts/check-onmap.mjs                     # the people of a call on the map: two, and five with FIVE=1
    AD4M_WORLD=… node scripts/check-who.mjs                       # who takes a thing: faces on the map, in the tree and the list; after world-who.mjs
    AD4M_WORLD=… node scripts/check-undo.mjs                      # what I did last taken back, by two people at two nodes; after world-hand.mjs
    AD4M_WORLD=… [PART=…] node scripts/check-hand.mjs             # moving, putting below, connecting; after world-hand.mjs. Parts at once need a world each
    AD4M_WORLD=… node scripts/check-link.mjs                      # a link to one thing, and where one was after a reload; after world-who.mjs
    node scripts/check-pace.mjs                                   # 60 pictures a second with 650 things and five of them
    AD4M_WORLD=… node scripts/check-ways.mjs                      # through the node, directly, and the switch between
    AD4M_WORLD=… node scripts/world-talk.mjs                      # a space as We makes it, and one with nothing in it: new for each run
    AD4M_WORLD=… node scripts/check-talk.mjs                      # the chat of every shared place
    AD4M_WORLD=… VOICES=… node scripts/check-said.mjs             # the transcript at the side, in and after a call, needs the same
    AD4M_WORLD=… VOICES=… node scripts/check-transcript.mjs       # needs a speech model at both nodes, and two spoken wav files
    AD4M_WORLD=… MODEL_PORT=… node scripts/check-keep.mjs         # Keep on a slow node, one that refuses, and one that does not answer; after world-suggest.mjs
    AD4M_WORLD=… LINE_PORT=… node scripts/measure-bridge.mjs --slow          # to work over a line that takes its time (`line.mjs`): open, come back, write; alone
    AD4M_WORLD=… LINE_PORT=… MODEL_PORT=… node scripts/measure-call.mjs --steps  # from the press on Call to the picture, from Keep to the map; `--camera=1200 --write=700` as on a real evening
    AD4M_WORLD=… VOICES=… MODEL_PORT=… node scripts/check-suggest.mjs   # what is said stands dashed on the map; after world-suggest.mjs, anew each time
    AD4M_WORLD=… MODEL_URL=… MODEL=… node scripts/count-suggest.mjs      # the same with a real model on this computer: how much of it is right
    AD4M_WORLD=… VOICES=… node scripts/check-found.mjs            # needs a language model too, and a new world-coasys each time
    SETTINGS=1 … node scripts/check-relay.mjs                     # a relay for calls, over a throwaway one: see its head
    AD4M_WORLD=… node scripts/people-world.mjs stop

The door, with AD4M's own test identity store and key holder, on this machine only (see the head of `identity-world.mjs`):

    AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder node scripts/check-door.mjs
    AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder node scripts/check-stay.mjs   # a reload, a new tab, a node that is away, log out, a session that ended

The checks and `scripts/serve.sh` have no port of their own: `PORT` names it.

With `?meter=1` the page shows the frame times of the last zoom at the bottom. Other address options: `live=N` (keep N frames live),
`cap=N`, `copies=N`, `tick=ms` (data changes that often), `hold=0` (views change while the camera moves),
`scene=hand` (frames mounted by hand, without the engine).
