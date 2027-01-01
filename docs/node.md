# Sign-in, the node, and the program

[README](../README.md) · [Bridge](bridge.md) · [Map](map.md) · [Calls](calls.md) · [Kinds and views](kinds-and-views.md) · **Node** · [Checks](checks.md)

A node is an AD4M executor: the program that keeps the spaces. This page is about how the browser gets to one, what it shows of it, and the desktop program that brings its own.

1. [Your own AD4M spaces](#your-own-ad4m-spaces)
2. [My host, and the other two places](#my-host-and-the-other-two-places)
3. [AI settings and secrets](#ai-settings-and-secrets)
4. [Your host](#your-host)
5. [From a web browser to the node of the program](#from-a-web-browser-to-the-node-of-the-program)
6. [As a program, with a node of its own](#as-a-program-with-a-node-of-its-own)
7. [A new ID, from the program](#a-new-id-from-the-program)

## Your own AD4M spaces

"Continue with Coasys ID", the green button that hangs on the round on the line of the home. A press on either opens the page of the Coasys ID in a window at once
(where no window may open, this page itself goes there and comes back). The page asks nothing before that: which host it is, the page of the ID asks. In the examples the round stands in the
corner, and the line of the agent and "This app" have the same button (`BEGIN` in `web/src/app/brand.ts`, `doorway.begin`, `scripts/check-begin.mjs`).
It may read and write. "Only look", in the box that stays open meanwhile, may read. The session is kept for the tab (`sessionStorage`, `web/src/ad4m/kept.ts`)
as soon as the sign-in page gave it, so a reload stays connected, and a node that is slow or away is waited for: the home then says which node it goes to, never to connect one. A new tab gets it from an open one, by a `BroadcastChannel`. "Log out"
forgets it in every tab and ends it at the node. Nothing of it is in `localStorage`: it goes with the
tab, and a session that is not renewed ends within an hour. Before that hour the page renews it and says nothing. A refused renewal is one sentence, with Continue with Coasys ID (`web/src/ad4m/quiet.ts`). When the host closes a line for the token (1008), the page opens no other line: it tries to renew once, and else ends the session and says that sentence. What stays on the device is the address of the last host and the kind of access (`ad4m-host`):
then the same button is enough, with the name of that host under it and "Use a certain host" for another one, since the sign-in page is told the host and asks nothing the person has approved before in this browser. "Log out" forgets
it, and so does "Change host" on My host. The page people sign in on is the identity site of the universe the page is built for (`dev.coasys.id`, `staging.coasys.id` or
`coasys.id`: [docs/releases.md](releases.md)); `VITE_CONNECT` sets another one when the page is built. The sites of the other universes are not known pages. It has to allow the address this page is served from. For a node without an identity: `#ad4m=http://127.0.0.1:12000&token=…` after the address. It is taken out of the address
bar at once, and the page asks before it connects: whoever made the link chose the node.
A node takes the token of its socket in the address only. So where a connection fails, the browser's own line about it in its console
shows the token; the page itself writes it nowhere.
The page asks for the AI of the node too (`web/src/node/byConnect.ts`), for whoever connects and does not come to look only: the sign-in page takes that right since
28 Dec 2026. A sign-in from before that has not got it, and is told to connect again. `VITE_CONNECT_AI=no` leaves it out, for an older sign-in page of one's own.
What that is good for depends on the node. A guest of a host uses the models the host has, and can not set one up. The default model answers; where nobody has
said which that is, the first for words does (`node/sessions.ts`).

### Over what a place is shared

A new shared place has one line beside its name: "Shared over: …", and "change". Opened, it shows the link languages this node knows
(`runtime.linkLanguageTemplates`), each with its name, its description, its author, what it means, and a field for every parameter the page does not fill by
itself (`UID`, `uid`, `name`, `description`). `SERVER_URL` is the address of a link server: it begins with the node's own (`runtime.info`), and the page asks
`/health` whether it answers. Another parameter is asked for under its name. What was chosen is kept on the device for the next place, and the question before
an existing place is shared shows the same line. Code: `node/links.ts`, `linkpick.ts`.

AD4M says of a language only its name, description, author and the names of its parameters. So what one does is said only of two the browser knows:

- **The server link language** (`server-link-language`, with a `SERVER_URL`). Links are sealed before they leave the node and the server has no key
  (`link-server`, `server-link-language`). Who is here, pointers, and what sets up a call go through the server unsealed. It sees who is in a place and when.
- **Holochain** (`perspective-diff-sync`): no server. Who was away gets things when somebody who has them is online. It carries signals
  (`neighbourhood.hasTelepresence` said so in a test place), so calls and "who is here" work over it.

Where nothing was chosen, a language that needs no answer from anybody is taken: one over a server if the node names a server, else Holochain. The page of a
place (DNA) says over what it is shared; a session that may not read about languages is not told.

A source is called `<executor>/<uuid>`, and the executor itself `<executor>/node`, where the executor is its address: `127.0.0.1:12000`.
These are names for this page. What is kept or sent to others has to go by the `ADDRESS` of the space.

What a session may do is decided by its token, at the executor: one that looks only was given no right to write. In the page the
reads go over a socket that lets nothing else through (`reader.ts`), and writes over the node's own line, only from `act`. That
keeps the page's own code honest, and binds nobody else.

## My host, and the other two places

A person reads "host" for a node, and "device" for a computer or a phone. There is no settings page. A place is renamed from its own page. What the node and the program around this page say of themselves stands in three places, one press each from my side: **Me**, **My host** and **This app**. Each is a layer that slides up over the perspective (`web/src/me/layer.ts`), with a first page and pages one deep. The camera does not move for it.

`web/src/panels/sheet.ts` draws My host, This app and the pages behind Me from the node's description and its `CAN`. `PAGES` there says what stands where. A kind of thing that no page holds stands under "More", so what is new at a node is here by itself. `asHost` in `web/src/node/description.ts` puts the words of the description into a person's. `scripts/check-sheet.mjs` adds three settings to a description and looks for them, and holds the three places against `scripts/old-settings.json`: all that the one page had, written down the day before it went.

What takes several calls (the profile, the AI on this computer, trying a model, an app that asks) is in `web/src/node/own.ts`, named under `by` in the description. For who reads the trees it is like the rest.

**What can not be done here is there too, in grey, with the reason.** First comes all that can be done, then "With a new sign-in", "With a host of your own" and "In the desktop app". The reason is the guard's own (`because` in `web/src/node/caller.ts`), never a guess:

| Who | What the executor calls them | What is grey |
|---|---|---|
| A guest on somebody's host | `tenant` | what only the operator does. Of that, what a sign-in like this one could do at a host of one's own is in a group of its own |
| One's own host, over the web | `app` | what only the operator does. **A sign-in in a browser is never the operator, at one's own host neither:** the log, the settings and hosting are not there |
| The desktop program | `operator`, and the program is around the page | nothing |

"Sign in again to use this" stands only where a new sign-in would have the right. `scripts/check-host.mjs` makes the same calls with the same sign-ins, and the executor refuses each that is grey.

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
resets the wallet, is offered with the node's own question and is not sent from here (`held` in the description). The one join that is
sent is that of host mode, below.

While a node on this computer is open for others, its operator has host mode: the host pages over all of the window
(`web/src/node/hostSurface.ts`). `web/src/node/hostFollow.ts` puts it up and takes it down when the switch changes. Switched in this
page, the settings close and it is there at once, on the page "Node"; "Host pages" in My host leads back to it. Switched by another window
or client, the executor sends no event, so `user.multiUserEnabled` is read again every few seconds, on focus, on a line that came back and
after `config-changed`. Somebody in a call or writing keeps the screen and gets one line with "Open the host pages".

Paid hosting begins with "Join HoloFuel" on the page "Node" (`trees/host/node.tree`). It asks for one thing, the email address the
Coasys ID of this computer was vouched with, and sends `runtime.unytJoin` with only that (`web/src/node/hostAct.ts`). The executor asks
identity services for the joining proof itself; no hosting index, account or password is in between. While it joins, the button is off
and a second press is not sent. The port tells the join's state at once (`onJoin`), and the layer shows every picture with it, the late
one of the wallet included: a wallet that answers late neither holds back the wait line nor takes away a refusal. A join that would
remove the wallet of another HoloFuel network (the executor's 409 with `data.code` `replace-needed`) says so, and "Replace wallet"
sends `runtime.unytJoin` again with `replace: true`. A refusal of identity services that the browser knows by its `data.code` (`email-not-vouched`, `agent-limit`, `agent-already-joined`,
`RATE_LIMITED`, `joining-failed`, `joining-unconfigured`, `agent-signature-invalid`, the executor's `replace-needed`) gets the sentence of `COPY.joinRefused`; any other refusal is shown as the executor said it. Where it says this computer has joined no Coasys ID (403,
`membrane-required`, `membrane-invalid`), the desktop program adds where to make or restore one: Settings, "Your ID". Money stays held.

`web/src/machine` is what no executor can answer when it is off: is it running, start, stop, the last lines of its log file, its data
folder, its version. The same three calls. A web page has none and says so; `?machine=1` in the build for the checks has one that is not real.

`?closed=1` also shows what the caller may not do, with the reason. `?node=all` offers every write the map has for a perspective.

How this is checked: [checks.md](checks.md#the-node-and-the-door).

## AI settings and secrets

Settings › AI & connections is a tree (`trees/node/ai-setup.tree`). What it reads is one thing of the node's port, `AiSetup/-`, made for reading only
(`web/src/node/own.ts`): the models, the defaults, how the endpoints are, the prompts, what the device can do, the progress, the permissions, what is
pending and the errors. No endpoint key is in it, and it is not another row in the list.

- A press in the tree asks for a deed (`page.go`). The page looks it up in what the caller can do (`CAN`), and asks for what the deed needs in its own forms.
- An endpoint key is typed only into such a form: a parameter marked `secret`. The tree and its state never hold it.
- Saving answers `true`, not what the node returned. Where a save fails, the typed key is cut out of the error.
- A key field left empty keeps the stored key. "Remove key" clears it.
- A key is sent only to the address it was set for. A new address needs the key typed again, or removed.
- Removing the AI on this computer keeps the downloads, unless that is chosen.

## Your host

What is about other people on this node stands on a page of its own, one row in the list ("Your host"): a group of the description
that has a `PAGE`. `web/src/node/host.ts` puts several calls together: how it stands (`trees/node/host.tree` draws it), the address
and its check, the link of an invite and the list of them. Money is read there and never sent. Memory, processor and disk are measured by the
program (`desktop/electron/load.js`); a page in a web browser says that it can not.

- **The address for others** is written to `public_origins` together with the addresses of this computer. As soon as one is named
  no other counts, so without them the owner would be shut out of the page on the own computer.
- **The check** goes there as a guest does, over https and the socket, with no key. It is made from this computer: it does not
  prove that people elsewhere get through.
- **An invite** is a link to `/invite` of the sign-in page (`VITE_CONNECT`), host and secret behind the `#`:
  `https://<site>/invite#host=<origin>&secret=<secret>`, the form `ad4m host invite create` (AD4M #2346) writes too. "Create invite" asks for who
  it is for and for how many days (1 to 30, 7 when empty), calls `host.createInvite`, and shows the link once with "Copy the link". Without an
  address for others the host in the link is this computer's own, and the words say that it works only here. `readInvite` reads a link back:
  one with the host in its query (the older form, which a server logs), without a host or a secret, with a host or a secret twice, or with a
  host that is not https or this computer, is no invite. "Invites" (`invites`) lists `host.listInvites` newest first with one word for each:
  Cancelled, Used, Expired or Open, in that order; one whose expiry is missing or no number is Expired. A list shows only the title of a
  row, so its title (`said`) is who it is for and that word, "Sam · Open until Jan 7, 2027"; opened, it has its expiry and the day it was made. Only an open one has "Cancel invite" (`host.revokeInvite`, with the row's id as
  `inviteId`). Who used one is not shown.
- **Spaces of guests** are in the executor's list for its operator, with their names. The browser leaves them out.

## From a web browser to the node of the program

"Use it from a web browser" gives `http://127.0.0.1:4177/#node=http://127.0.0.1:<port>` (`VITE_PAGE` names another page): an address,
and no key. The page asks for the sign-in, and the window of Connect shows the node as a proposal that nobody picked yet. Only an
address of this computer is taken from such a link. Chrome asks once whether the sign-in page may reach programs on this computer.
The sign-in page has to allow it in its own policy too.

## As a program, with a node of its own

`desktop/` is a small Electron host: the page of `web/`, and an executor that runs while the window is open. `desktop/pack.sh` makes one
AppImage. The executor is the one AD4M's CI built for the commit in `desktop/executor.json`, taken only with the sum that stands there.

- **One folder** for the universe the program is built for: `~/.coasys-browser-dev` (development), `~/.coasys-browser-staging` or `~/.coasys-browser` (production). It has a mark in it. A folder without that mark, or for another universe, is refused (`folder.js`). Electron's own data (`userData`, `sessionData`) is the folder `window` inside it, in every universe, as it was in v0.2.0-dev.1. Nothing is shared between universes, or with the We app (`org.coasys.app*`, `~/.coasys`, `~/.ad4m-*`).
- **The first time** a person is led through a few steps (`guide.ts`): who they are, their name and picture, an AI of their own. The steps are a tree of the
  machine (`GUIDE` at `machine|Setup`), and what is on a step is a place like any other. Each can be skipped, and is in Me or My host later.
- **The ID** is made, restored or linked in a window of its own (`desktop/identity`, the screens in `desktop/identity/portal`), with its own session, scheme and preload.
  The keeper of the master key is AD4M's `ad4m-custody`, a process beside the node (`scripts/keeper.mjs` builds it from the same commit). It has a folder of its own here and is not
  let near the keyring: We's development app has its keys there under the same names. The page hears how a step ended, and what is public.
- **A hosted device** is added under "Your ID" with "Add a hosted device", where the master key is on this computer. The person pastes an
  invite link or the host's address (`hostedStep` in `web/src/machine/host.ts`). A link opens the window on
  `{ kind: 'add-hosted-device', host: { kind: 'address', url: <host> }, invite: <secret> }`, and the keeper skips its own invite screen;
  a link that cannot be read ("That invite link isn't complete. Ask the host for a new one.") opens nothing, and so does any other text with a `#`
  or a `secret=` in it: it may hold a secret, and the window shows an address. An address opens the step
  without `invite`, and a host that wants one asks for it in the window. `identityWindow.js` lets `invite` through only as text. The
  keeper reads `invite` from AD4M #2346 on (the pinned one is its merge): an older one ignores it and asks for the invite in the window, and it cannot read a link of
  the `#host=…&secret=…` form there.
- **Copies** (`copy.js`): everything in one file, sealed with a password. **Care** (`care.js`): too little room, and data of a newer version, are said before the
  node is started on it.
- **The database** a new node begins with comes along empty, made by the packed executor (`scripts/empty.mjs`): that was most of a first start.
- **The agent** is made without a question. Its passphrase is random, sealed by the keyring of the system; without one it is in a file for
  this user only, and the app says so (`key.js`). It is never made anew when the keyring does not answer.
- **The node** (`node.js`) has a port of its own away from 12000 to 13000, and another key for every start, in its environment. It ends when the
  window is closed, and when the program dies. One that ends by itself is started again three times; then the page shows its last lines.
- **The page** comes from the package at `coasys-browser://app/`, sandboxed, with the content policy of the web build. It stays where it is; links
  to the web and to mail go to the browser of the system. It is given `window.coasysHost` and nothing else (`web/src/machine/host.ts`).
- The universe of a packed program is the one it was built for (`universe` in its package.json, written by `electron-builder.config.js`); the environment can not change it. Run from source it is `development`, and `COASYS_BROWSER_UNIVERSE=local` (or another universe) is for checks. It is passed to the executor and to the keeper as `--universe`; AD4M accepts that flag with the universe a release executor is sealed to (`rust-executor/src/init.rs`, `select_universe`), and says so on stderr for production.
- A release brings the executor and the keeper it is given (`AD4M_EXECUTOR`, `AD4M_CUSTODY`), and its version is the executor's version (`executorVersion` in its package.json): see [docs/releases.md](releases.md).

A new space can begin with the shapes and flows of a tree (`BEGINNINGS` in `scenario.ts`, written by `ad4m/dna.ts`), or with those of the Coasys app
as We makes them (`scripts/coasys-shapes.mjs`): that one is offered first, and "State of affairs" can be taken beside it with one press.

How it is packed and checked: [checks.md](checks.md#the-program).

### Log out of the program

"Log out" stands at the end of Me and in This app. One question comes first, in a window of the system, and names the folder. On "Log out" the node, the keeper and all they started are ended and waited for. Only then a note of that wish is written into the folder, and the program starts again. The new start renames the folder to `<folder>-set-aside-YYYY-MM-DD-HHMM` before it opens anything in it, and then begins as a first start does (`setAside` in `folder.js`). Nothing is deleted, nothing is written over, and only a folder with our mark is moved. The page passes no path. A program that dies in between does it at its next start. When the rename fails, the program says so and stays logged in.

What a log out does not do: it takes this computer off nobody's list of devices (remove it from another device of yours), and it frees no room on the disk.

**To go back to an earlier one**, there is no button. Quit the program. Rename the present folder to something else, then rename the set-aside one to the plain name, for example:

    mv ~/.coasys-browser-dev ~/.coasys-browser-dev-other
    mv ~/.coasys-browser-dev-set-aside-2026-12-31-1246 ~/.coasys-browser-dev

Its passphrase is sealed with the same keyring entry, so it opens on the same computer and user.

## A new ID, from the program

After the recovery phrase the keeper of the master key (`ad4m-custody`, AD4M #2339) wants an email address checked, where the universe has
identity services. That happens on their page, `/email`, in the person's browser: there is the captcha, and nothing here goes around
it. The page sends one token back to `127.0.0.1`, to the keeper, and the window goes on by itself. The address and the code never
come to this program. `desktop/electron/pageOpener.js` opens the page in the keeper's place. The window's own screens say to continue in the browser, and when the check took too long.
