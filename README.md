# Coasys Browser

A prototype of a zoomable browser for Coasys spaces. Circles hold circles, and any circle can be entered. Each level can
be shown through a view, as its data, or as the raw tree.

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
An AD4M space looks at the links that came, 200 ms at a time. It reads the records they name, if somebody looks at them, and asks each
question again for those records only. A whole answer is read again after a gap in the line, for a changed shape, or when a place at
its end falls empty. What nobody looked at for three minutes is let go. A space nobody is in is not watched.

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
"Connect" may read and write, "Connect to look only" may read. The session is kept in memory only: after a reload one connects
again. For a node without an identity: `#ad4m=http://127.0.0.1:12000&token=…` after the address. It is taken out of the address
bar at once, and the page asks before it connects: whoever made the link chose the node.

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

## Writing, with no form

What can be done comes from the `CAN` of the node, made from the space's shapes and what the caller may do (`web/src/ad4m/can.ts`).
`act` sends only what that CAN holds at that moment. The executor answers later: a change with a `LAST` that has the `TICKET` of the
receipt. Until then nothing counts as done: a view's `SEND` runs its `THEN` with that answer, and a call takes no sound before it.
When the line breaks in between, the answer is `UNKNOWN`. The same record of a space made once more then has the same id, so there are never two.

- An action that makes something is an empty circle in its group. It asks for what is needed, one after the other.
- A field is written where it stands: press it. Enter keeps it, Esc leaves it. An empty field is an empty circle.
- Other actions stand on the rim of the circle one is in. Those with a `CONFIRM` ask there. A refusal stands where it was asked.
- `web/src/hands.ts` draws this, not a view. A secret goes from there to the source and through no view.
- `trees/record.tree` ("Template" on a record) is the fallback: forms made from the same CAN.

## Talking and calling

The panel beside the plane (`side.ts`, `talk.ts`, `trees/chat.tree`) is there when the CAN has an action that adds one text tied to
this node. When a shape of the space says it is one of the interfaces `chat.tree` is `FOR`, only those count. `?why=1` says why
there is a chat here, or why not.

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
- **Two who press "Call" at once:** whoever is alone in the later call goes over to the other.

In a space with the shapes of the Coasys app a call is one of its collections, and it is written as We writes it (`ad4m/we.ts`): the
same record, the same room, so that both programs should meet in it. That was not tried with We itself.

### What is said

`transcript.ts`: one switch for all who are in the call. Each one's own node writes down their own microphone with its speech model, so who
said a line is who signed it. The lines are texts of the call with `source: spoken`. "Not me" leaves one out, muted writes nothing. Speech
is told from silence by We's code, in the page.

### What is found in it

`ad4m/found.ts`: AD4M's auto-processor, with the names and the query of We, so there is one of it for a call. One node reads, and all see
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

## The node, behind the gear

The gear opens the page of the node one is connected to, or of an example. It is no circle: it is what carries them. The page
(`sheet.ts`) is made from the node's description and its `CAN` and from nothing else, so a setting that is new there is here, with the
control for its type. `scripts/check-sheet.mjs` adds three settings to a description and looks for them.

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
    AD4M_WORLD=… node scripts/check-can.mjs                 # the forecast of every guard against the executor
    node scripts/node-sort.mjs                              # every method, sorted by what it is to an interface

## Where things stand

A level is a canvas. `arrange.ts` puts its items, over We's layouts, by a small tree: `MODE` (grow, tree, circles, free), `FOLLOW` a relation so
deep (what belongs to a thing stands beside it with a line; deeper is inside), `SIZE` by a count or a field in a few steps, `ROOM` for so many
at once. The kind may say it, the level for all, and I for me; the later wins, part by part. A place somebody chose wins over all of it, mine over
the shared one. Whatever stands somewhere stays while one looks; who is new goes next to what it belongs to. Nothing is rearranged by itself:
"Tidy up" does it, and can be taken back.

A chosen place is for everybody where the level's `CAN` has `place`. In AD4M that takes a shape with the anchors of We's `Placement`; elsewhere it
is kept on this device, and the panel says so.

`trees/fragments/` has views for one kind of thing: `FRAGMENT ( FOR Task, SIZE small )` on a level, `SIZE large` when one is in it.

## What a button does

A view that did not come with this browser sends nothing by itself (`trust.ts`). The browser says in one sentence, made from the action, what would
happen and where; the person says yes, always or no. "Always" is for that text of the view, that action and that space, on this device, and
stands in the panel to be taken back. What deletes, takes a secret, asks for a confirmation or is at the node is asked each time.

## Use

Double click a circle to go in. `Esc`, or a double click beside it, goes out. The wheel moves the camera; inside a view
it scrolls what is under it, and Ctrl+wheel or a pinch still moves the camera.

## Check and measure

    cargo test; node scripts/units.mjs
    scripts/serve.sh; node scripts/check.mjs; node scripts/check-places.mjs; scripts/serve.sh stop      # serves the build for the checks
    node scripts/check-harm.mjs                                   # content of others that means harm, with the content policy and without
    node scripts/measure.mjs --rounds=2 "--case=5 live=live=5&tick=250"
    node scripts/treecost.mjs

With a real executor, a throwaway one with its own data (`AD4M_WORLD` is an empty folder, outside the repo):

    export AD4M_WORLD=/tmp/ad4m-world
    AD4M_EXECUTOR=/path/to/ad4m-executor node scripts/ad4m-world.mjs start    # 688 records in three spaces, AD4M_BIG=n for more
    node scripts/check-ad4m.mjs
    node scripts/world-write.mjs                                  # once: spaces for writing and talking
    node scripts/world-places.mjs                                 # once: the three test spaces, as far as AD4M can hold them
    node scripts/check-ad4m-places.mjs                            # these, and places moved by two people
    node scripts/check-write.mjs                                  # records, chat, calls, two windows
    node scripts/check-build.mjs                                  # the build for people: closed, and a link is asked about
    node scripts/measure-live.mjs                                 # a busy space of 1,000 records
    node scripts/measure.mjs --write "--case=a group=river|Observation;"
    node scripts/ad4m-world.mjs stop

Separate people, two executors and a link server that carries signals between them (what is needed stands in the head of the script):

    AD4M_WORLD=… AD4M_TOOLS=… AD4M_LINKS=… LINK_BUNDLE=… node scripts/people-world.mjs start
    AD4M_WORLD=… node scripts/check-people.mjs                    # names, invitations, calls between four people
    AD4M_WORLD=… node scripts/check-around.mjs                    # who is where, pointers, follow
    AD4M_WORLD=… node scripts/world-coasys.mjs                    # one more space, with the shapes of the Coasys app
    AD4M_WORLD=… node scripts/check-calls.mjs                     # calls in it, and by the relay
    AD4M_WORLD=… VOICES=… node scripts/check-transcript.mjs       # needs a speech model at both nodes, and two spoken wav files
    AD4M_WORLD=… VOICES=… node scripts/check-found.mjs            # needs a language model too, and a new world-coasys each time
    AD4M_WORLD=… node scripts/people-world.mjs stop

The door, with AD4M's own test identity store and key holder, on this machine only (see the head of `identity-world.mjs`):

    AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder node scripts/check-door.mjs

`PORT` serves and checks the page elsewhere than on 4177.

The page shows the frame times of the last zoom at the bottom. Address options: `live=N` (keep N frames live),
`cap=N`, `copies=N`, `tick=ms` (data changes that often), `hold=0` (views change while the camera moves),
`scene=hand` (frames mounted by hand, without the engine).
