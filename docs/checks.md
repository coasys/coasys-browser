# Run, check, measure

[README](../README.md) · [Bridge](bridge.md) · [Map](map.md) · [Calls](calls.md) · [Kinds and views](kinds-and-views.md) · [Node](node.md) · [Me](me.md) · [How it is shared](how-shared.md) · **Checks**

Every script says in its head what it needs. The checks and `scripts/serve.sh` have no port of their own: `PORT` names it, so that no check looks at the page of somebody else.

1. [Two builds](#two-builds)
2. [Without a node](#without-a-node)
3. [With a throwaway node](#with-a-throwaway-node)
4. [With several people](#with-several-people)
5. [Kinds, views and the agent](#kinds-views-and-the-agent)
6. [The node and the door](#the-node-and-the-door)
7. [The program](#the-program)
8. [Look into the bridge](#look-into-the-bridge)
9. [Pictures, diagrams, and these pages](#pictures-diagrams-and-these-pages)
10. [Address options](#address-options)

## Two builds

`start.sh` serves the build for people, from `web/dist`.

The build for the checks (`scripts/serve.sh`, `VITE_CHECKS=1`, in `web/dist-checks`) is another one: it does not ask, keeps the token
for the tab, and can be looked into from outside (`window.browser`).

## Without a node

What CI runs (`.github/workflows/checks.yml`): `cargo test`, the types, `scripts/units.mjs`, `scripts/identity-tests.mjs` (We's tests of the identity window: screens, the window, the theme, devices), `scripts/copy-check.mjs` (the Coasys ID term list in the strings, with `--self` for its own words), the desktop units (they run `scripts/check-identity-walls.mjs`: the identity window imports nothing of the page, and it builds no HTML from a string), the build, `check.mjs` and `check-harm.mjs`.

    (cd web && pnpm exec tsc --noEmit)
    cargo test; node scripts/units.mjs
    export PORT=4200; scripts/serve.sh; for c in '' -places -look -icons -home -list; do node scripts/check$c.mjs; done; scripts/serve.sh stop      # serves the build for the checks
    node scripts/check-land.mjs                                   # me and my device: on the line, in the corner, my side, the way in and out; with AD4M_WORLD also signed in
    node scripts/measure-way.mjs                                  # how long the way in and out takes, and how full its pictures are; alone
    node scripts/check-harm.mjs                                   # content of others that means harm, with the content policy and without
    node scripts/check-harm-parts.mjs                             # of these only the parts of the libraries, in a view from a space
    node scripts/check-components.mjs [folder]                    # every part of every library draws, in three themes, with pictures
    node scripts/describe-parts.mjs --check                       # what we say that WE's parts take is what its packages say (needs Chrome)
    WAYS=one node scripts/check-harm.mjs                          # the same in what people get: the one map for all
    node scripts/check-open-view.mjs                              # a view at its place on the map: its box, what is typed in it, a phone, the keys
    node scripts/check-switch.mjs                                 # the switch at the top, the column under the tools, the last line of a call: nothing lies on anything, in four sizes
    node scripts/check-lay.mjs                                    # the tool bar stays at the left of the map beside a call and the side panel
    node scripts/check-ask-room.mjs                               # the line at the bottom: its three heights, in a call, on a phone, and nothing on anything
    node scripts/check-begin.mjs                                 # signed out: one green way in with the Coasys ID, the same at home and in the examples
    node scripts/check-home-wheel.mjs                             # at home the camera stays: the wheel only scrolls the land, and leads out of no place
    node scripts/check-way-home.mjs                               # the wheel and a pinch lead from a thing to its place and home, and the picture of the place never flashes
    node scripts/check-flight.mjs                                 # a flight never shows the picture of the place one left: a call, a search, a link, the list and the map, back and forward
    node scripts/check-wheel.mjs                                  # every page and panel goes with the wheel to its end, and is not left by it
    node scripts/measure.mjs --rounds=2 "--case=5 live=live=5&tick=250"
    node scripts/treecost.mjs
    PORT=4179 node scripts/check-theme.mjs                        # any theme after any other, against a fresh page, and a space as a map
    node scripts/check-names.mjs                                  # no file outside the adapters names a call of the executor, and WE is imported by the named files only
    node scripts/check-me.mjs                                     # Me over the page, with nothing invented
    node scripts/check-me-public.mjs                              # the words of the public draft, and then two hosts of its own: publish, and what the other host reads
    node scripts/check-id-window.mjs                              # master-key acts open the Coasys ID page, or a code for the phone
    node scripts/check-one-watch.mjs                              # one events.watch on a line: only web/src/node/rpc.ts calls it

`check-ai-tree.cjs` is red (30 Dec 2026): under the dev server the page stops with “Cannot access 'plane' before initialization”. The built page does not.

CI runs only the part of `check-names.mjs` about WE (`--we`). Six of the others are red (30 Dec 2026): `sheet.ts` names lists of the node and three kinds, `main.tsx` has the word “waiting”,
and `ice.ts` and `suggest.ts` import from an adapter. That no file names a call of the executor holds.

## With a throwaway node

A real executor with its own data (`AD4M_WORLD` is an empty folder, outside the repo):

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

## With several people

Separate people, two executors and a link server that carries signals between them (what is needed stands in the head of the script):

    AD4M_WORLD=… AD4M_TOOLS=… AD4M_LINKS=… LINK_BUNDLE=… node scripts/people-world.mjs start
    AD4M_WORLD=… node scripts/check-people.mjs                    # names, invitations, calls between four people
    AD4M_WORLD=… WE_DIR=… node scripts/check-newplace.mjs         # the set of the Coasys app, read back with We's own code; two people at two nodes
    AD4M_WORLD=… node scripts/check-stays.mjs                     # what two people made stays on the map of both: after a call, a set, a kind, a flow, a broken line
    AD4M_WORLD=… LINK_BUNDLE=… node scripts/check-linklang.mjs     # over what a place is shared: the cards, a made-up language, the server's address, sealed links
    AD4M_WORLD=… AD4M_LINKS=… node scripts/check-shared.mjs        # how a perspective is shared: the sign, its page, the log without secrets; the link server is stopped and comes back; the lights at home
    AD4M_WORLD=… AD4M_TOOLS=… PDIFF=… AD4M_PORT=… node scripts/holo-world.mjs start    # two executors with Holochain and nothing outside this computer: a perspective over it, to look at
    AD4M_WORLD=… LINK_BUNDLE=… WE_DIR=… node scripts/check-placelook.mjs    # how a place looks, by two people at two nodes, read back with We's Space
    AD4M_WORLD=… node scripts/check-plan.mjs                      # an empty place, a set, a goal and what is below it, how it stands, a call: by two people at two nodes
    AD4M_WORLD=… node scripts/check-around.mjs                    # who is where, pointers, follow
    AD4M_WORLD=… node scripts/world-coasys.mjs                    # one more space, with the shapes of the Coasys app
    AD4M_WORLD=… node scripts/check-bare.mjs                      # a joined space whose kinds the node holds back
    AD4M_WORLD=… node scripts/check-calls.mjs                     # calls in it, and by the relay
    AD4M_WORLD=… [PART=two|phone|big] node scripts/check-callnodes.mjs   # the calls of a place as nodes beside its tree, their pile, their inside, and in the List
    AD4M_WORLD=… AD4M_TOOLS=… OVER=links|holochain … AD4M_PORT=… node scripts/third-world.mjs start    # a host with two guests and two nodes more, over the link server or Holochain: see its head
    AD4M_WORLD=… [WHO=jonas,juri] [WHEN=0,5,60,reload,asks,look,host] node scripts/check-third.mjs     # a third person joins the place while two are in a call, and goes into it. Its own world. WHEN=host: the way the call goes, by who is in it
    AD4M_WORLD=… node scripts/check-onmap.mjs                     # the people of a call on the map: two, and five with FIVE=1
    AD4M_WORLD=… node scripts/check-full.mjs                      # their pictures in full screen, and their names at the pointer
    AD4M_WORLD=… node scripts/check-who.mjs                       # who takes a thing: faces on the map, in the tree and the list; after world-who.mjs
    AD4M_WORLD=… [LONG=1] node scripts/check-self.mjs             # my picture, my name and my line, changed by me: what is written, what stays, who sees it
    PORT=… node scripts/check-me-public.mjs                       # what everybody can read, edited as a place and published: two hosts, started by the check, and how long the other one keeps the old profile
    AD4M_WORLD=… node scripts/check-undo.mjs                      # what I did last taken back, by two people at two nodes; after world-hand.mjs
    AD4M_WORLD=… [PART=…] node scripts/check-hand.mjs             # moving, putting below, connecting; after world-hand.mjs. Parts at once need a world each
    AD4M_WORLD=… [CASE=we,bare] node scripts/check-below.mjs      # any thing below any other, with the older kinds of We too; the List and the tree follow
    AD4M_WORLD=… node scripts/check-link.mjs                      # a link to one thing and to a place, joining by it, and where one was after a reload; after world-who.mjs
    AD4M_WORLD=… [PROXY_PORT=…] node scripts/check-expired.mjs     # a host whose token runs out while the page is open: no more lines, one sentence; the world of `ad4m-world.mjs`
    node scripts/check-pace.mjs                                   # 60 pictures a second with 650 things and five of them
    AD4M_WORLD=… node scripts/check-ways.mjs                      # through the host, directly, and the switch between
    AD4M_WORLD=… node scripts/world-talk.mjs                      # a space as We makes it, and one with nothing in it: new for each run
    AD4M_WORLD=… node scripts/check-talk.mjs                      # the chat of every shared place
    AD4M_WORLD=… MODEL_PORT=… node scripts/check-ask.mjs          # the line at the bottom: two people, and the agent with a scripted model; after a new world-talk.mjs
    AD4M_WORLD=… VOICES=… node scripts/check-said.mjs             # the transcript at the side, in and after a call, needs the same
    AD4M_WORLD=… node scripts/check-export.mjs                    # the transcript taken out of the app, all of 1,100 lines, wide and on a phone; after a new world-talk.mjs
    AD4M_WORLD=… VOICES=… node scripts/check-transcript.mjs       # needs a speech model at both nodes, and two spoken wav files
    AD4M_WORLD=… MODEL_PORT=… node scripts/check-keep.mjs         # Keep on a slow node, one that refuses, and one that does not answer; after world-suggest.mjs
    AD4M_WORLD=… LINE_PORT=… node scripts/measure-bridge.mjs --slow          # to work over a line that takes its time (`line.mjs`): open, come back, write; alone
    AD4M_WORLD=… LINE_PORT=… MODEL_PORT=… node scripts/measure-call.mjs --steps  # from the press on Call to the picture, from Keep to the map; `--camera=1200 --write=700` as on a real evening
    AD4M_WORLD=… MODEL_PORT=… node scripts/check-goes.mjs         # where a suggestion goes, seen and changed before it is kept; after world-suggest.mjs
    AD4M_WORLD=… VOICES=… MODEL_PORT=… node scripts/check-suggest.mjs   # what is said stands dashed on the map; after world-suggest.mjs, anew each time
    AD4M_WORLD=… MODEL_URL=… MODEL=… node scripts/count-suggest.mjs      # the same with a real model on this computer: how much of it is right
    AD4M_WORLD=… VOICES=… node scripts/check-found.mjs            # needs a language model too, and a new world-coasys each time
    SETTINGS=1 … node scripts/check-relay.mjs                     # a relay for calls, over a throwaway one: see its head
    AD4M_WORLD=… node scripts/people-world.mjs stop

## Kinds, views and the agent

    node scripts/check-modules.mjs                                              # the DNA page: modules, rivers, models changed in the row, the diagram; with AD4M_WORLD also a real space
    AD4M_WORLD=… node scripts/check-models.mjs                                  # two people at two nodes change one model; what AD4M does with what is there
    node scripts/check-stages.mjs                                               # the two flows of “State of affairs”, in the page, dark and light; with AD4M_WORLD (`MCP=1 … people-world.mjs`) two people at two nodes, one who writes only colours, and a bot over MCP; with MODEL_PORT, after world-suggest.mjs, what a call suggests
    node scripts/check-dna.mjs; AD4M_WORLD=… node scripts/check-agent.mjs       # the first also reads the built-in models, closed at first; the second with a scripted model (`fake-model.mjs`)
    PORT=… AD4M_TOOLS=… AD4M_LINKS=… LINK_BUNDLE=… AD4M_WORLD=… node scripts/check-rename.mjs       # two people, each on their own host, and a link server, which the check starts: who joined has no field, who made the place renames it, and who joined sees the name
    node scripts/check-flip.mjs                                                 # the space turns over to its DNA and back to the same spot; with AD4M_WORLD also in a call, and a link
    ONLY=time node scripts/check-flip.mjs                                       # the frames of a turn with 2,000 things: alone, on a quiet machine
    node scripts/check-dna-size.mjs                                             # the page of a place can be read: 15 px, small print 13, in large windows and on a phone
    AD4M_WORLD=… node scripts/check-bundles.mjs                                 # two people at two nodes (`people-world.mjs`): an empty place, together, also in a call, what a model is given
    AD4M_WORLD=… node scripts/check-sentence.mjs                                # a kind from a sentence, with a scripted model
    TEST_HOME=/tmp/an/empty/folder node desktop/scripts/check-agent.mjs         # in the program: the small model it can download, and the scripted one
    AD4M_WORLD=… KIND=LLAMA_SERVER MODEL=… MODEL_URL=http://127.0.0.1:… node scripts/play-agent.mjs 3 <folder>      # with a real one

## The node and the door

    (cd web && VITE_CHECKS=1 PORT=4188 node_modules/.bin/vite) &   PORT=4188 node scripts/check-ai-tree.cjs [pictures]   # the AI settings tree over a port that is not real; needs the dev server
    AD4M_WORLD=… PORT=4179 node scripts/check-node.mjs      # two callers, create, rename, remove, lock, unlock
    AD4M_WORLD=… PORT=4179 [PART=1|2] node scripts/check-sheet.mjs     # the three places, with and without a node, and that nothing of the old settings is lost
    AD4M_WORLD=… SINGLE=… node scripts/check-host.mjs        # My host for a guest, for one's own host over the web, and in the program: what is grey, and why
    AD4M_WORLD=… node scripts/check-can.mjs                 # the forecast of every guard against the executor
    node scripts/node-sort.mjs                              # every method, sorted by what it is to an interface

The door, with AD4M's own test identity store and key holder, on this machine only (see the head of `identity-world.mjs`):

    AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder node scripts/check-door.mjs
    AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder node scripts/check-stay.mjs   # a reload, a new tab, a node that is away, log out, a session that ended

In these two the script plays the page of coasys.id. With the real one, from a checkout of `coasys/identity-services` with its packages installed, a phone that holds
the key and a computer that was linked (`signin-world.mjs`), and a node that is slow, away or new:

    IDENTITY_SERVICES=… AD4M_TOOLS=… AD4M_WORLD=/empty/folder node scripts/check-real-signin.mjs     # PART=1, 2 or 3 for a third of it

## The program

    desktop/pack.sh
    (cd desktop && node --test test/*.test.js)             # includes scripts/check-identity-walls.mjs
    node scripts/check-identity-walls.mjs                 # the identity window imports nothing of the page, a tree or a view, and builds no HTML from a string
    node scripts/identity-tests.mjs                       # We's tests of the identity window: screens, the window, the theme, devices
    TEST_HOME=/tmp/an/empty/folder node desktop/scripts/check.mjs                 # needs a display; APP=….AppImage for the packed one
    TEST_HOME=… node desktop/scripts/check-logout.mjs [pictures]                  # log out, the start after it, and a program that died in between
    TEST_HOME=… AD4M_TOOLS=… SITE_REPO=… node desktop/scripts/check-newid.mjs [pictures]       # a new identity
    TEST_HOME=… AD4M_TOOLS=… SITE_REPO=… node desktop/scripts/check-connect.mjs [pictures]     the whole way, with a second person
    TEST_HOME=… AD4M_TOOLS=… SITE_REPO=… node desktop/scripts/check-ways.mjs [pictures]        with an ID that was made on the site
    node desktop/scripts/check-pin.mjs /path/to/ad4m-executor.zst                             the sum in desktop/executor.json, and no keeper pin

    AD4M_REPO=… SITE_REPO=… [CHROMIUM=…] [STORE_PORT=…] node desktop/scripts/check-phone-link.mjs     “Link this computer” with the phone’s flow: an ID made on the local site, the desktop’s code scanned on `/d`, the match code typed, the computer a device of that ID

`check-phone-link.mjs` starts a `local` universe (`scripts/local-universe/` of an ad4m checkout with built `ad4m-executor`, `ad4m-custody` and `identity-store`) and drives the custody sidecar with the calls of the window; it needs no display and no Electron window.

`check-connect.mjs` needs a site that has the page `/invite`; without it everybody may join instead.

## Look into the bridge

What [bridge.md](bridge.md) says is taken from these two. They need the world of several people, and more places in it:

    FIVE=1 AD4M_WORLD=… AD4M_TOOLS=… AD4M_LINKS=… LINK_BUNDLE=… node scripts/people-world.mjs start
    AD4M_WORLD=… node scripts/world-readme.mjs questions forty many
    AD4M_WORLD=… PORT=… node scripts/trace-bridge.mjs             # one view and one press, through every layer
    AD4M_WORLD=… PORT=… [DAYS=3] [SAY=1] node scripts/count-open.mjs     # what is asked when one opens a place. Counts and times: run it alone

`SAY=1` prints every message with its params.

## Pictures, diagrams, and these pages

    AD4M_WORLD=… node scripts/world-readme.mjs spring ground questions own       # in a new world
    AD4M_WORLD=… PORT=… node scripts/pictures.mjs                 # docs/img
    node scripts/diagrams.mjs                                     # docs/*.svg
    node scripts/check-docs.mjs                                   # every link leads somewhere, and every file that is named is there

## Address options

With `?meter=1` the page shows the frame times of the last zoom at the bottom. Other address options: `live=N` (keep N frames live),
`cap=N`, `copies=N`, `tick=ms` (data changes that often), `hold=0` (views change while the camera moves),
`scene=hand` (frames mounted by hand, without the engine). `?why=1` says why there is a
chat at a place, or why not. `?closed=1` and `?node=all` are about [the node](node.md#my-host-and-the-other-two-places).
`?me=page` opens [Me](me.md) at once, also where nothing is known.
