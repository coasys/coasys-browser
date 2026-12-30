# The bridge between trees and AD4M

[README](../README.md) · **Bridge** · [Map](map.md) · [Calls](calls.md) · [Kinds and views](kinds-and-views.md) · [Node](node.md) · [Checks](checks.md)

A view does not call AD4M. It says in a tree what it wants to see. A place says in a tree what it has. This page follows one question and one
press all the way to AD4M and back, with real data.

The values below come from `scripts/trace-bridge.mjs`. It listens at each border and changes nothing. You can run it yourself
([how](checks.md#look-into-the-bridge)). Values are shortened with `…`, and long ids are cut. Times are from one run on one computer, with both
nodes on it.

1. [The words](#the-words)
2. [What a tree is](#what-a-tree-is)
3. [The port](#the-port)
4. [One read, layer by layer](#one-read-layer-by-layer)
5. [Which questions AD4M is asked](#which-questions-ad4m-is-asked)
6. [One write: tickets and LAST](#one-write-tickets-and-last)
7. [When somebody else writes](#when-somebody-else-writes)
8. [Gaps, errors, and rest](#gaps-errors-and-rest)
9. [What opening a place costs](#what-opening-a-place-costs)
10. [What is weak](#what-is-weak)

## The words

| Here | In AD4M |
|---|---|
| place, space | a perspective, or a neighbourhood when it is shared |
| kind | a SHACL shape, with its target class |
| record | an instance of that shape. Its address is the base expression |
| group | all records of one kind in a place |
| field | a property of the shape, read from links |
| flow | a `SHACLFlow` |
| source | whatever is behind the port. One perspective is one source, called `<host>:<port>/<uuid>` |

## What a tree is

A tree is a node with a symbol, perhaps a value, and children. As text:

    RECORD work://bench
      OF Poll
      question "A bench under the lime tree?"
      status open
      CAN <work://bench>

- A symbol in capitals is a word of the format. All of these words stand in one file, `crates/ui-tree/src/vocab.rs`.
- A symbol in small letters is a field. Its name comes from the kind.
- A value in `<…>` is a reference: it names another node.

In the page the same node is a list of four: symbol, value, whether the value is a reference, children (`web/src/engine/tree.ts`).

    ["question", "A bench under the lime tree?", false, []]

Between Rust and the page trees go as JSON text in this form. `crates/engine-wasm/src/lib.rs` writes and reads it (`node_json`, `node_from`).

There are three sorts of trees:

- **View trees** say what is on the screen (`trees/*.tree`, or a text in a space).
- **Data trees** say what a place has: `NEIGHBOURHOOD`, `GROUP`, `RECORD`.
- **Trees for asking and doing**: `ASK`, `EMIT`, `RECEIPT`, `LAST`.

## The port

The port is the border. On one side are the engine and the page. On the other side is a source. Only trees cross it. The Rust side is the trait `Source`
in `crates/engine/src/source.rs`. The page side is `PageSource` in `web/src/engine/tree.ts`. It has three calls:

| Call | Question | Answer |
|---|---|---|
| `open(address, ask?)` | What is there? | A tree, at once |
| `act(action)` | Please do this | `RECEIPT` or `REFUSAL`, at once |
| `changes(since)` | What is different since number 11? | The next number, and a list |

There is a fourth question, **describe**. It is no call of its own: it is `open` with `DESCRIBE` in place of `ASK`. The answer says what a place
*is*, and not what is in it:

    DESCRIPTION Poll
      KIND GROUP
      NAME Poll
      EACH
        KIND RECORD
        ADDRESS "work://Poll"
        FIELD ( NAME question, LABEL question, TYPE string, REQUIRED )
        FIELD ( NAME status, LABEL status, TYPE string, ONE_OF ( VALUE open, VALUE closed ) )

The browser makes its lists, forms and pages from this. So it needs no code for polls. `web/src/kinds/shapes.ts` makes the description from the SHACL shapes.

The address says what is opened:

| Address | What it is |
|---|---|
| `""` | the place itself, with its groups counted and not listed |
| `Poll` | a group: the records of one kind |
| `work://bench` | one record |
| `did:key:…` | a person |
| `people:`, `here:…`, `around:`, `since:…`, `spots:`, `views:`, `found:…` | things the source works out: who is in it, who is at a call, who is where, what is new, places on the map, views, what a model found |

**Two rules make the port simple.**

1. It never waits. A source answers at once with what it has. If something is missing, the node `PENDING` is in the tree.
2. It never pushes data. A source only says "look again" (`pokeAll` in `web/src/engine/engine.ts`). Whoever shows something then asks `changes`.

Four sources stand behind the port:

| Source | File | Data |
|---|---|---|
| an AD4M space | `web/src/ad4m/space.ts` | one perspective |
| the node | `web/src/node/source.ts` | the executor itself: settings, apps, AI |
| this computer | `web/src/machine/index.ts` | start, stop, log file |
| a space in memory | `web/src/workspace/memory.ts`, and `MemorySource` in `source.rs` | the examples in `trees/data` |

The page uses the port too, not only the engine. The map, the list and the forms are drawn by the page itself. They call `open` and `send` in
`web/src/engine/engine.ts`, which go to the same source.

### Who may call AD4M

Behind the port there are three lines (WebSockets) to the executor, and no other way:

| Line | File | What goes over it |
|---|---|---|
| reading | `web/src/ad4m/reader.ts` | the AD4M client (`@coasys/ad4m`). Under it sits a socket that lets only a short list of reads through (`READS`). Anything else is stopped in the page |
| the node | `web/src/node/rpc.ts` | writes of the spaces, settings, signals. No client: plain messages. `web/src/node/caller.ts` says before each one whether the session may do it |
| a call | `web/src/ad4m/media.ts` | open during a call only, with a list of its own (`CALLS`) |

These lists keep the page's own code honest. They are no protection against somebody else: what a session may do is decided by its token, at the executor.

The session of a sign-in is such a client too (`connectClient.ts`). `people.ts`, `dna.ts`, `space.ts` and `node/own.ts` take only small helpers from it, to read or write a literal, a shape or a flow. No other file
in `web/src` imports it.

### The parts of a question

A question is one optional tree. Each part of it is optional.

    ASK
      WHERE ( OBJECT ( ENTRY ( NAME state, VALUE open ) ) )     WE's where-object
      ORDER ( OBJECT ( ENTRY ( NAME title, VALUE asc ) ) )
      TEXT "ladder"                                             in any text of the record
      TIE ( NODE <topic-1>, FIELD topic )                       its field names that one; LIST: that one's list names it
      FROM 36
      LIMIT 18                                                  0: the head of the group alone

The source answers what it can, and says what it can not:

    GROUP
      COUNT 212                 how many fit in all
      LEFT ( VALUE where )      not answered: whoever asked does it over what came, and FROM and LIMIT with it
      PARTIAL 2400              not all came, there are so many
      PENDING                   it is on its way
      RECORD …

A view reads the same in `<name>Status`: `state` (`loading`, `ready`, `error`), `total`, `partial`. When something came short, the host writes it under the view.

## One read, layer by layer

![One question in each form it takes on its way to AD4M and back](bridge.svg)

The view is `trees/polls.tree`. The place is shared by Mira and Yuki. It has two polls and one vote. The kinds are `work://Poll` and `work://Vote`.

**1. The view.** It declares two questions, `polls` and `votes`, and a loop. (`trees/polls.tree`)

    ASK ( NAME polls, OF ( VALUE Poll ), ORDER ( OBJECT ( ENTRY ( NAME createdAt, VALUE desc ) ) ) )
    ASK ( NAME votes, OF ( VALUE Vote ) )
    …
    EACH
      ITEMS ( EXPR "local.polls.filter(p, p.status == 'open' || local.showClosed)" )
      AS poll
      …
      TEXT <poll/question>

When the browser loads the view, `crates/engine/src/view.rs` reads this tree once. It parses the expressions and checks the words.

**2. The engine asks.** `flush` in `crates/engine/src/session.rs` works out the view. It meets the `ASK` and calls the port. The question has no name and no `OF`
any more: the kind is the address.

    open("Poll", ASK ( ORDER ( OBJECT ( ENTRY ( NAME createdAt, VALUE desc ) ) ) ))
    open("Vote", ASK)

**3. The space answers at once.** `answer` in `web/src/ad4m/space.ts` has no records for this question yet. So it says so. It knows the count
from before.

    GROUP ( NAME Poll, OF Poll, CAN <Poll> ( ACTION ( NAME create, KIND create, LABEL "New poll", PARAMS … ) ), COUNT 2, PENDING )

The engine draws all that does not depend on it: the title, the switch, the field. `local.pollsStatus.state` is `loading`. If the view had shown rows for this
question before, they would stay on the screen.

**4. The space asks AD4M.** `web/src/ad4m/ask.ts` turns the question into a model query. `createdAt` is `timestamp` in AD4M. No limit was named, so
the space sets its own, 1,000. `web/src/ad4m/reader.ts` sends it over the reading line:

    perspective.modelQuery
      uuid        30170d48-…
      class_name  work://Poll
      query_json  {"order":[["timestamp","DESC"]],"limit":1000,"offset":0,"count":true}

**5. The rows come back.** The executor made them from links.

    {"instances":[
      {"id":"work://bench","type":"work://Poll","question":"A bench under the lime tree?","status":"open","createdAt":"2026-12-29T09:37:02.147Z","author":"did:key:z6Mkg…", …},
      {"id":"work://lamp","question":"Leave the lamp on at night?","status":"closed", …}],
     "totalCount":2}

**6. Each row becomes a record tree** (`toTree` in `space.ts`). The shape says which field is a text and which one is a reference. `author` becomes `BY`, `createdAt`
becomes `AT`. A vote names its poll, so there the value is a reference:

    RECORD work://bench ( OF Poll, question "A bench under the lime tree?", status open, BY did:key:z6Mkg…, AT 2026-12-29T09:37:02.147Z, CAN <work://bench> )
    RECORD work://v1    ( OF Vote, answer yes, by did:key:z6Mkh…, poll <work://bench>, … )

The space keeps each record once, by its address (`records`). It keeps each answer as a list of addresses (`answers`). So two questions
about the same record share it.

**7. The space says "look again".** It writes into its numbered log (`web/src/engine/log.ts`) and pokes. Answers that come within 8 ms are told
together. The engine asks what is different since the number it had:

    changes(11)  →  [14, [["Poll", GROUP …], ["Vote", GROUP …]]]

It marks the questions that read from `Poll` and `Vote`, and opens only those again. Now the records are there.

**8. The engine compares.** It works out the view again and compares the result with what is drawn. Only the difference goes out, as patches:

    ["new",  18, {"type":"builtin:we#Card", "props":{…}, "kids":[19,24]}]
    ["new",  20, {"type":"builtin:we#text", "props":{"variant":"heading-sm","flex":"1"}, "kids":[21]}]
    ["new",  21, {"text":"A bench under the lime tree?"}]
    ["new",  27, {"type":"builtin:we#button", "props":{"variant":"soft","disabled":false}, "kids":[29], "on":{"click":28}}]
    ["new",  29, {"text":"yes · 1"}]
    ["kids",  3, [4,9,18]]

The closed poll is not among them: the filter of the view took it out. An event is only a number, here 28. A patch holds no code. The other patches are `props`, `on`, `text` and `gone`.

**9. The page draws.** `web/src/engine/renderer.tsx` keeps one small cell for each node. `builtin:we#text` is WE's element `we-text`. Each value goes through
`web/src/engine/safe.ts` first.

    <we-text variant="heading-sm">A bench under the lime tree?</we-text>

From step 2 to step 8 it took about 20 ms here. Most of it is waiting for turns of the page, not work: the executor on the same computer answered in 1 ms.

## Which questions AD4M is asked

The space does not send what AD4M would answer in another way than the port means it. `ask.ts` decides that, part by part. What it does not
send, it names in `LEFT`. Then it asks for up to 1,000 records, and the engine does the rest over these (`Question` in `source.rs`).

| Part | Sent to AD4M | Left |
|---|---|---|
| `WHERE` | equal, one of a list, `contains`, `lt lte gt gte` on numbers and on the time of the record, `not`, `exists`, `AND`, `OR`, `NOT` | `startsWith`, `endsWith`, fields that hold many, bounds on a field that is a time |
| `ORDER` | by a field with one value, or by the time of the record | by a field the kind does not have, or one that holds many |
| `TEXT` | `contains` on each text field, joined with `OR` | a kind with no text field |
| `TIE` | by a field that is a reference, or by the list of the other record (`parent`) | when the list can not be found |

One condition that can not be sent leaves the whole `WHERE`. The most for one question is 1,000 records (`WHOLE` in `space.ts`). When there are more, the answer has `PARTIAL`.
The map reads in pages of 1,000 and stops at 20,000 of each kind (`READ` in `web/src/workspace/levels.ts`).

## One write: tickets and LAST

Mira presses "yes". The view says what that means:

    ON ( EVENT click )
      DO …
        SEND ( OP record.create, ARGS ( ARG Vote, ARG ( OBJECT ( ENTRY ( NAME poll, VALUE <poll/id> ), … ) ) ) )

**1. The press.** The renderer calls `fire(28)`. The engine runs the steps of that handler and makes one action:

    EMIT ( CREATE Vote ( poll "work://bench", by "did:key:z6Mkg…", answer "yes" ) )

**2. The guard.** `crates/engine/src/guard.rs` looks whether a view may ask for this at all. Money, keys, rights and the like are refused here.
A vote may go on.

**3. The question to the person.** `ask` in `web/src/engine/engine.ts` looks where the view came from. This one came with the browser, so nobody is asked. For a
view from a space, a dialog of the browser says what will happen, and waits for a yes. → [What a button does](kinds-and-views.md#what-a-button-does)

**4. The one form.** `asAct` in `web/src/engine/can.ts` writes `CREATE`, `UPDATE` and `DELETE` as an action by its name. So everything after this knows one form only:

    EMIT ( OP act ( ARG Vote, ARG create, ARG ( OBJECT ( ENTRY ( NAME poll, VALUE "work://bench" ), … ) ) ) )

**5. The check against CAN.** `act` in `space.ts` looks at the `CAN` of `Vote` at this moment. The `CAN` is the list of what this session may do there. It is made from
the shapes and from the rights of the session (`Offers` in `web/src/kinds/shapes.ts`). An action that is not in it is refused. So is a value the shape
does not allow, or a field it does not have.

**6. The receipt.** The space makes the id of the new record, sends, and answers at once:

    RECEIPT ad4m://obj/frdisw… ( TICKET 1 )

This says "sent", not "saved". The space also writes `LAST ( ACTION "New vote", NAME create, TICKET 1, PENDING )` into its log.

**7. The write.** It goes over another line than the reads: the line of the node (`web/src/node/rpc.ts`).

    perspective.mutate
      ops  [{"op":"create","class":"work://Vote","id":"ad4m://obj/frdisw…","values":{"answer":"yes","by":"did:key:z6Mkg…","poll":"work://bench"}}]

**8. The answer.** The executor says yes. The space writes the last word for this ticket:

    LAST ( ACTION "New vote", NAME create, TICKET 1, OK )

Only now the engine runs the `THEN` of the view. In place of `OK` there can be a `REFUSAL` with a reason, or `UNKNOWN`. Then it runs `ELSE`. A view that is closed
meanwhile stays in memory until its answer is there.

**`UNKNOWN`** means: the line broke before the answer came. Nobody knows whether it was saved. The space remembers the id it had chosen.
If the person sends the same thing once more, it goes out with the same id. When the executor then says that it is there already, that counts as saved. So there are never two.

**9. The new vote on the screen.** It is there before the executor has answered, see below. The vote itself comes back as links, as from anybody else.
That is the next part. In a shared place the links of an own write come twice, from the own node and again from the link language. The second time
they are not looked at (`link` in `space.ts`).

    + 0 ms    the first call of the port after the press: what may be done with a Vote, and no records
    + 5 ms    patches: ["props",27,{"variant":"solid"}], ["text",29,"yes · 2"]
    + 7 ms    mutate goes out
    +12 ms    the executor answers, and four link-added events come
    +15 ms    LAST ( TICKET 1, OK )
    +16 ms    modelQuery for this one id
    +75 ms    the 60 ms are over: modelQuery for this one id once more, and how many votes there are
    +556 ms   the same four links from the link language: nothing is asked

### What I do is seen at once

(`web/src/ad4m/sent.ts`) What I did is never written into what the node said, it lies on it: on the record, on the answers to questions, on the
counts. Each reading has the turn at which it began, and so has the yes of the node; mine lies on whatever was read before its yes. So
nothing is compared and nothing flickers, also when somebody else changes the same thing. On a no it goes, with the reason; when the line
breaks it stays, marked, till the node can be asked. After 0.7 seconds without an answer it is paler on the map, and the chat says "sending".
A step of a flow, a yes to one, a new kind and the deletion of what somebody else made are seen when the node has done them.

## When somebody else writes

Yuki is at another node. She writes a new poll. The executor of Mira tells the page of three links:

    link-added  { source: "work://swing", predicate: "work://type",     target: "work://Poll" }
    link-added  { source: "work://swing", predicate: "work://question", target: "literal:string:A%20swing%20by%20the%20pond%3F" }
    link-added  { source: "work://swing", predicate: "work://status",   target: "literal:string:open" }

The space listens to links, not to queries. (`watch` in `reader.ts`, `lookAgain` in `space.ts`)

1. **It collects.** One record is several links, and they seldom come alone. After a quiet time it looks 60 ms after the first one (`FIRST`), in a busy
   time every 200 ms (`TOGETHER`).
2. **It finds out what they touch.** `work://type` → `work://Poll` means: a new record of the kind Poll. For each question it knows which fields decide it: those in
   `WHERE` and those in `ORDER`. A link on another field does not touch the answer, only the record.
3. **It asks for these records only**, with the same conditions as the question:

        {"where":{"id":["work://swing"]},"order":[["timestamp","DESC"]]}

4. **It puts them where they belong** in the answers it has (`renew`). A record that does not fit any more goes out.
5. **It pokes.** Then it goes on as in step 7 of the read.

The links were at Mira's node 22 ms after Yuki wrote. The poll was on Mira's screen after 238 ms.

A whole answer is read again only when it has to be:

- after a gap in the line,
- when the shape changed,
- when a record left and the place at the end of the answer is empty now: who comes there only the executor knows,
- for a page that does not begin at the start.

A question that nobody looked at since it changed last is not asked again. It is only marked as old. Whoever comes back asks.

This is what that saves. A space with 1,000 records of one shape, 20 link events a second for 30 seconds, one page looking (`scripts/measure-live.mjs`, headless
Chromium, local executor, idle priority, 27 Dec 2026; not measured again for this page). "Before" is a version that read whole answers again:

| | template: before | after | circles: before | after |
|---|---|---|---|---|
| questions to the executor | 202 | 126 | 430 | 15 |
| read over the line | 48.0 MB | 0.55 MB | 2.96 MB | 0.39 MB |
| executor busy, of one core | 31.5 % | 4.4 % | 7.4 % | 3.2 % |
| page busy | 17.9 % | 11.9 % | 7.4 % | 1.2 % |
| a write is on the screen after, median / worst | 313 / 326 ms | 133 / 234 ms | not measured | not measured |

## Gaps, errors, and rest

**A gap.** The line breaks and comes back, or the executor says that it dropped events (`lagged`). Then the space does not know what it missed. It keeps what it has on the screen and marks all of
it as old. Whoever looks gets it read again (`missed`, `unknown` in `space.ts`).

**A log that is too short.** The log keeps at least the last 1,000 entries. Who asks from a number before that gets one entry for the address `""`. That
means: everything may be different (`Log` in `web/src/engine/log.ts`).

**An error.** The answer has a `REFUSAL` with a reason in place of the records. While somebody looks, the space tries again after 2 seconds, then after 4, and so on up to 60 (`RETRY`).

**Rest.** (`REST`, `sweep` and `rest` in `space.ts`)

- A record that is in no answer and that nobody looked at for 3 minutes is let go.
- Of each kind the last 40 questions are kept.
- A space one has left stays in memory, and its news are heard. They only say what has to be read again, so who comes back sees it at once and
  only what changed is read.
- With more than 20,000 records in all spaces together, those nobody was in for the longest time rest: all of them is let go, and their links
  are not listened to any more. The next one who looks finds such a space as at the start.

This is looked at only after a link came, and at most once a minute. A space where nothing happens stays in memory: without a change nothing grows.

**What the engine keeps.** One session for each view. It keeps the rows of the questions the view asks now. A record that did not change stays the same object, so an expression that read only
that one is not worked out again. It drops a question when the view does not ask it any more. While the camera moves, no view is worked out (`hold` in `web/src/engine/engine.ts`).

## What opening a place costs

Measured on 29 Dec 2026 with `scripts/count-open.mjs`: headless Chromium, a throwaway executor on the same computer, a new page each time, three rounds with the same numbers in each. The place
is shared by two nodes. It has the kind "state of affairs" and the two kinds of the chat. All messages were counted in the first 5 seconds. The home was open before that; what it asked till then is not in the table.

| Asked of the executor | Why | 40 things | 650 things |
|---|---|---|---|
| **Over the reading line** (`traffic` in `reader.ts`) | | | |
| `perspective.shapes` | which kinds there are | 1 × , 21.9 kB | 1 × , 21.9 kB |
| `perspective.queryLinks` | names and icons of kinds, flows, where the chat is, what a model found | 6 × , 1.5 kB | 6 × , 1.5 kB |
| `perspective.queryLinks`, by time | what is new since I was here | 1 × , 402.7 kB | 1 × , 1,786.6 kB |
| `perspective.modelQuery`, with limit 0 | how many there are of each kind | 3 × , 0.2 kB | 3 × , 0.2 kB |
| `perspective.modelQuery` | **the things themselves** | 1 × , 16.4 kB | 1 × , 267.8 kB |
| `perspective.modelQuery` | calls, last messages, last comments | 4 × , 0.2 kB | 4 × , 0.2 kB |
| **Sum** | | **16 messages, 442.8 kB** | **16 messages, 2,078.1 kB** |
| **Over the line of the node** | | | |
| `perspective.status`, `interpretationOverlays` | the key of the room, open suggestions | 2 × , 0.8 kB | 2 × , 0.8 kB |
| `hasTelepresence`, `servesAllMembers`, `sfu.status` | how a call could go (two of the five are about another place of the home) | 5 × , 0.3 kB | 5 × , 0.3 kB |
| `sendBroadcast` | "I am here" | 1 × | 1 × |
| **Sum** | | **8 messages, 1.1 kB** | **8 messages, 1.1 kB** |
| All things on the map after | with the flight into the place | 0.95 s | 0.96 s |

What one can read from it:

- **The number of questions does not go by the number of things.** The space asks once for each kind and each question, never once for each record.
- **The largest answer is "what is new"**, and not the things. It is every statement since one day before I was there last, each with its signature. In this world all statements were made some
  minutes before, so all of them are in it. With the clock of the page set three days on (`DAYS=3`), that answer is empty. Then it is 40.1 kB for 40 things, and 291.6 kB for 650.
- The time is mostly the flight of the camera. The executor was on the same computer. Over a network it takes longer: that was not measured.

## What is weak

- **"What is new" is not cut.** It is asked for when the map is there, so nothing waits for it. In a place where a lot was written in the last
  day it is still by far the largest answer.
- **A thing I made can move once when the node has it.** Its time is then the node's and not mine. With clocks that differ it can change its
  place among its neighbours.
- **The list view has no mark** for what is still on its way. The map and the chat have.
- **A place in memory is still watched.** With many busy places left open that is some traffic for nothing.
- `trees/polls.tree` is a view the browser has for the example place "Polls". On the map of a space a view stands at a thing of its kind, and a poll there has none by itself. The trace mounts it by hand, with the
  function the page uses for it (`mountPlace` in `web/src/workspace/world.ts`).
