# Coasys Browser

A browser for spaces on [AD4M](https://github.com/coasys/ad4m). A space is a place that people share: its things, its chat and its calls. In this browser places lie on a map: those I share beyond a line, those only I am in below it, and I stand on the line.
You go nearer and you are in one. There its things stand on a map too, and each thing can be opened like a place. The browser does not know what kinds of things there are: the space says that, and the browser makes the map, the lists and
the forms from it. It is a prototype. It runs in a web page, and as a desktop program with its own AD4M node.

![The home: places I share beyond the line, places only I am in below it](docs/img/home.jpg)

| | |
|---|---|
| ![A plan as a map](docs/img/map.jpg) | ![The same plan as a tree](docs/img/tree.jpg) |
| **A plan on the map.** Each state has a colour. A ring sums up what is below. Left: the tool bar. Right: the thing that is chosen. | **The same plan as a tree.** Same data, same place. The faces say who takes what. |
| ![Five people in a call, on the map](docs/img/call.jpg) | ![What was said, over the line at the bottom](docs/img/talk.jpg) |
| **A call.** Each person stands at the thing they look at. | **Chat and transcript.** One line at the bottom, to the people or to the agent. What was said comes up over it. |
| ![An empty place with four sets to begin with](docs/img/empty.jpg) | ![The other side of a place: its DNA](docs/img/dna.jpg) |
| **An empty place.** It asks what you want to work with. A set brings the kinds for that. | **The other side.** "DNA" turns the place around: there stands what can be in it, how it moves, and its name. |

All places and people in the pictures are made up (`scripts/pictures.mjs`).

## Try it

You need Rust with the target `wasm32-unknown-unknown`, `wasm-bindgen` 0.2.127, Node and pnpm.
The parts from AD4M and from WE come from npm.

    ./start.sh      # http://127.0.0.1:4177

The first time this builds the page. After that `./start.sh` is enough, and `./start.sh --build` after a change.

The page needs no clone of [coasys/ad4m](https://github.com/coasys/ad4m). Packing the desktop program from source does (`desktop/pack.sh`): it downloads the
executor, and builds the keeper of the master key from a local clone that you name in `AD4M_REPO`.

- **Without a node:** open "Examples" on the home. These places are in the page and need no AD4M.
- **With your node:** press "Continue with Coasys ID" at home. You make an ID or sign in on the page of Coasys Connect. The browser gets a session, and never your key. → [docs/node.md](docs/node.md)

The node needs the query form. The token of its socket is in `?token=` on `/api/v1/ws`. That stays on until the executor answers `ad4m.auth`. The other form, still off, offers the protocols `ad4m.auth` and `ad4m.token.<token>` and puts nothing in the address (`LINE_AUTH` in `web/src/node/rpc.ts`, and the same in `desktop/electron/line.js`). How a new client meets an old executor: a line turns the form on only after `GET /health` lists `subprotocol` in `wsAuth` (coasys/ad4m#2518). An old executor answers `{"status":"ok"}` with no `wsAuth`, so the line keeps the query and never offers `ad4m.auth`: an old executor would ignore that name and the browser would close the socket. A browser cannot set `Authorization` on that socket. Where the query connection fails, the browser's own console line prints the address, token included. The page itself does not write the token.

## Architecture

**The idea.** A view is a tree. Data is a tree. An engine puts the two together, and the result is a tree of finished elements. The engine and the page do not know AD4M. They
know three calls, and everything that crosses is a tree. Behind these three calls stands the bridge to AD4M.

If you know AD4M: a *place* is a perspective or a neighbourhood. A *kind* is a SHACL shape. A *record* is an instance of it. A *source* is one perspective behind the three calls.

![The parts and who may talk to whom](docs/architecture.svg)

**Who may not talk to whom.** A view can reach nothing but the port of its own place. The engine has no type of AD4M in it. In `web/src` only `ad4m`, `node` and `machine` may name a call of the executor;
the first part of `scripts/check-names.mjs` looks for that.

### A read, a change, a write

![A read, a change from elsewhere and a write, in time](docs/live.svg)

**A read.** From a view to AD4M and back:

1. A view asks for "polls, the newest first" (`trees/polls.tree`).
2. The engine calls `open("Poll", ASK …)` (`crates/engine/src/session.rs`).
3. The space answers at once with what it has. If that is nothing yet, `PENDING` is in the answer (`web/src/ad4m/space.ts`).
4. It turns the question into a model query (`web/src/ad4m/ask.ts`) and sends it (`web/src/ad4m/reader.ts`).
5. The rows come back. Each one becomes a `RECORD` tree (`toTree` in `space.ts`).
6. The space says "look again" (`pokeAll` in `web/src/engine/engine.ts`). The engine asks what changed, and opens that question again.
7. It compares the new result with the one on the screen, and gives out patches (`diff` in `session.rs`).
8. The renderer changes those elements and no others (`web/src/engine/renderer.tsx`).

**When somebody else writes.** The executor tells the page of each new link. The space collects them, for 60 ms after a quiet time and else for 200 ms, and finds out which questions they touch. It asks AD4M again for the records they
name, and for no others (`lookAgain` in `space.ts`). Then it goes on at step 6.

**A write.** From a press to AD4M and back:

1. The renderer tells the engine which handler was pressed. The engine makes an action, a tree (`session.rs`).
2. The engine refuses what no view may do (`crates/engine/src/guard.rs`).
3. If the view did not come with the browser, the browser asks the person (`web/src/engine/trust.ts`).
4. The space looks whether the action is in its `CAN`: the list of what this session may do here, now (`act` in `space.ts`).
5. It sends `perspective.mutate` over the line of the node (`web/src/node/rpc.ts`) and answers at once with a **ticket**. That means "sent", not "saved".
6. The executor answers. The space writes `LAST ( TICKET 1, OK )`, or why not. Only then the view goes on.
7. The new record itself comes back as links, like a change of anybody else.

**What I do is seen at once.** It does not wait for step 6: what was sent lies over what the node said, until a reading that has it in
(`web/src/ad4m/sent.ts`). On a no it goes, with the reason. → [docs/bridge.md](docs/bridge.md#what-i-do-is-seen-at-once)

**[docs/bridge.md](docs/bridge.md) follows one question and one press through every layer, with the real data at each step.** Start there if you want to understand how trees and AD4M fit together.

### Who keeps what, and for how long

![Who keeps what in memory and until when](docs/state.svg)

There is no store that all parts share. Each thing has one owner. The data is in AD4M, and the page can forget its copy at any time. A place one left stays in memory, and its news are heard, so who comes back sees it
at once. With more than 20,000 records in all places together those left longest rest, and are not listened to any more (`rest` in `space.ts`). Lost is only what was typed and not sent.

### Views, and why the view of a space can do no harm

People can put a view into a space, for everybody there. So a view can be from a stranger. This is what holds it:

- **It is a tree, not code.** An event names steps the engine knows.
- **It has no way out.** It can ask the port of its own place, and nothing else.
- **Some things no view may do**, not even one of ours: money, keys, rights, deleting a space, installing something. The engine refuses them (`guard.rs`).
- **For the rest the person is asked**, in the words of the browser and not of the view (`trust.ts`).
- **On the screen it stays in its frame.** Elements, addresses and styles are looked at one by one (`web/src/engine/safe.ts`). The content policy of the page lets in no code from elsewhere (`web/index.html`).

What is left: a view can show a picture from any address, and the server of that picture sees that somebody looks. → [docs/kinds-and-views.md](docs/kinds-and-views.md)

### Calls

A call is a record in the space, written like any other (`web/src/calls/call.ts`). Who is in it now is not a record: each page says that with signals of the link language (`web/src/ad4m/around.ts`). Sound and picture are not trees and do not go through the port.
They go from person to person, or through the node when everybody in the call is at it. The session for that is the one of the AD4M client (`web/src/ad4m/media.ts`). For the transcript each node writes down its own person,
and the lines are records again (`web/src/calls/transcript.ts`). → [docs/calls.md](docs/calls.md)

### What comes from WE, and what does not

| From WE | Not from WE |
|---|---|
| Components, the block editor, the graph view, the code that applies themes, the functions a view can call: packages from npm (`@coasys/we-*`), imported by one file each (`web/src/components/libraries/we.ts`, `web/src/appearance/we-theme.ts`, `web/src/engine/we-functions.ts`) | Its stores. Data comes through the port only |
| The expression language: `crates/we-expr` is a copy in Rust, with one change (its `NOTICE.md`) | Its renderer, and its JSON templates at run time |
| Three templates, translated into trees once (`trees/ported`) | |
| The names of some kinds, for chat, calls and goals, so that both programs read the same records (`web/src/ad4m/we.ts`, `trees/bundles`) | The map, the home, the page around a place |
| In the desktop program: how the executor is started, and the window for the ID (`desktop/electron/we`) | |

Each piece, the file it comes in through, and why: [docs/we.md](docs/we.md).

## Work on it

    scripts/engine.sh                                  # the engine for the page, after a change in crates/
    cargo test; node scripts/units.mjs                 # tests that need no page
    (cd web && pnpm exec tsc --noEmit)                 # types
    PORT=4200 scripts/serve.sh                         # the build for the checks, on a port of yours
    PORT=4200 node scripts/check.mjs                   # one check; there are many
    PORT=4200 scripts/serve.sh stop
    desktop/pack.sh                                    # the desktop program, as an AppImage (development, with the downloaded executor)
    scripts/test-release.sh                            # the refusals of scripts/release.sh

CI runs the first ones and two checks (`.github/workflows/checks.yml`). The page on the web is built by `scripts/netlify-build.sh` (development, app.coasys.app); every release is built by `scripts/release.sh`, for one of three universes: [docs/releases.md](docs/releases.md). Checks with a real executor start a throwaway one; they never use yours. → [docs/checks.md](docs/checks.md)

## Read more

| | |
|---|---|
| [docs/bridge.md](docs/bridge.md) | trees and AD4M: the port, one read and one write in full, live changes, costs, what is weak |
| [docs/map.md](docs/map.md) | the map, the list, the home, writing, undo, what is new |
| [docs/calls.md](docs/calls.md) | chat, calls, transcript, who is where, people |
| [docs/kinds-and-views.md](docs/kinds-and-views.md) | what a place is made of, views in a space, what a view may do, the agent |
| [docs/node.md](docs/node.md) | sign-in, the page of the node, hosting, the desktop program |
| [docs/me.md](docs/me.md) | Me: the face, the name, what everybody can read, and the draft place |
| [docs/releases.md](docs/releases.md) | the universes, and how coasys/ad4m builds and publishes this app |
| [docs/checks.md](docs/checks.md) | every check and measurement, and what it needs |
| `crates/ui-tree/src/vocab.rs` | every word a tree can have |

Licence: the [Cryptographic Autonomy License 1.0](LICENSE) (CAL-1.0), the same as AD4M. Code from others and their licences: [NOTICE.md](NOTICE.md).
