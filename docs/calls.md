# Chat, calls and people

[README](../README.md) · [Bridge](bridge.md) · [Map](map.md) · **Calls** · [Kinds and views](kinds-and-views.md) · [Node](node.md) · [Checks](checks.md)

Who is there, what they write, and what they say. File names without a folder are in `web/src`.

1. [Chat](#chat)
2. [Calls](#calls)
3. [Calls on the map](#calls-on-the-map)
4. [What is said](#what-is-said)
5. [What is found in it](#what-is-found-in-it)
6. [Who is where](#who-is-where)
7. [People](#people)

![A call with five people on the map](img/call.jpg)

## Chat

Every shared place has a chat (`side.ts`, `talk.ts`, `trees/chat.tree`), with what the space already has for messages. One writes in the line at the bottom of the place (`ask.ts`,
[map.md](map.md#what-stands-around-the-map)); what was said is read over it, or at the side:

- **At the space:** what its shapes offer as one text tied to it. When a shape says it is one of the interfaces `chat.tree` is
  `FOR`, only those count. In a space of We it is We's own talk (`ad4m/we.ts`): typed texts in the collection its record names as `root`.
- **At a thing:** every thing has a chat of its own, whatever its kind. Where its kind already takes a line (a text of the space's
  own message kind that hangs on it), that is the chat. Any other gets We's comment: a `reply` that the thing points at with
  `we://response`, and `we://thread`. A kind of We has a list for that; for any other kind it is the same two statements, which are
  no field of the kind and change no shape. We reads a comment on whatever it is from. A line written at a thing never stands in the
  chat of the place. Not at a message, a call or a connection.
- **A chosen thing** (on the map, in the tree or in the list) has its chat shown at once, and the line at the bottom says "Write at …". Over it stand the thing and the
  place around it, the one the line goes to filled (`where` in `side.ts`): one press leads to the other. What was typed for one stays with it.
- **Where nothing can be a line,** the first message puts We's two kinds in (`begin-talk`, of the kind `rules`: the browser's own panel asks
  for it, and the engine refuses it to every view). Not before all of the space is here. Its collection has the same address at everybody.
  In a space with talk and calls of its own, these two come for what is said at things and take nothing over (`talkForm`).
- **Who may only read** gets what others wrote (`SHOWS` in the tree, beside `CAN`) and no field, only that they can read here.

`?why=1` says why there is a chat here, or why not.

A thing that is deleted takes its chat from sight: the comments stay in the space and are not shown, and are there again when
the delete is taken back. Somebody who may only read sees no chat at a thing before the first message of the space brought its kinds.

Something new that somebody else said while one was elsewhere is a small lilac sign at its thing on the map, at the space at home, at the
Talk button and at the switch of the line for the place one is in (`unread.ts`). The chat of the place names these things, "2 new at …", and a press leads there. The space says who said something last and where (`NEWS`, from the last 60 lines of each
kind); how far one has read is kept on this device alone. At home that is asked of spaces with We's kinds; of others it is known once one was in.

## Calls

A call (`call.ts`, `trees/call.tree`) needs a shape with the interface `call.tree` is `FOR`, and a space that can carry it: by
signals, or by the executor: with signals when it serves everybody in the call, without when everybody is at it. The call is a record. The media is the client's own session (`ad4m/media.ts`), over a line of its own that is
open during a call only.

- **The press:** the window is there at once, under the tool bar. The tool bar stays at the left of the map, also when the side panel is open, and none of the three lies on another. Microphone and camera open, and meanwhile the record is written and the line made ready.
  Nobody is called before the devices are there: the browser may still ask for them, and who goes meanwhile never was in it.
- **Nobody answers the browser:** after 2.5 seconds the call says that the browser waits for an answer. Into a call that runs one goes
  without microphone and camera 8 seconds after “Join”; they come in when the browser gives them. A new call waits for them.
- **Who joins the place meanwhile:** what others say (signals) is faster than what the place holds. So “Join” is there as soon as
  somebody says that they are in a call here, and a press waits up to 90 seconds till its record has come (“On its way…”). Before a new call is
  begun, the others have a moment to say that there is one. Nobody who has nothing of the place yet is offered to put kinds into it, also when
  the node says that it is in step: over Holochain it says so before it has met anybody.
- **No way in:** at a shared place where a call can not be, the button is pale, and a press says why and what to do: the place has not come
  yet, the sign-in may only look, or the node has no connection to the others.
- **What a session needs for a call:** `neighbourhood` READ and UPDATE, `perspective` READ, SUBSCRIBE and UPDATE, `agent` READ, and for the transcript
  `artificial intelligence` TRANSCRIBE. “Continue with Coasys ID” asks for all of them, “Only look” does not (`ad4m/asks.ts`).
- **What is sent** (`devices.ts`): "Muted" is said when the call was told to send nothing and has done it. If that is not sure, it says
  so. A camera that is off is let go. The screen takes the place of the camera: a call has one picture of each person.
- **Who is in it:** where the space carries signals, who is there now (`presence.ts`). Each page writes into the online status of its
  agent where it is, with a number that goes up every 10 seconds, for others who read it. What counts here is who is heard (`around.ts`, below). Elsewhere it is the list
  of the record, and the call says that this list can be wrong.
- **The end:** the last one out writes it. Whoever leaves looks on for up to a minute, so two that leave at once end it too. When
  every page died nobody writes an end: the record stays open, and the call is not offered any more.
- **A picture** says who it is when the pointer rests on it: the name, or a short form of the key. A press on the face opens the
  same profile card as everywhere else (`profile.ts`): picture, name, bio, links, and whether it is a bot. What is not there is left out, and the key is never the heading. In full screen it takes the whole
  screen with all of the video in it, wherever it was: on the map or in the window.
- **Before it** (`lobby.ts`) one sees oneself, picks the devices and hears whether one is heard. It can be left out from then on.
- **A line that breaks** is made again by the client. "Join again" makes a new one by hand; the call stays the same.
- **One way for all:** through the host only when the host serves everybody **who is in the call**. Who else is in the space, at another host, does
  not count. Each says which way they go, and from person to person wins.
- **Who is in the call,** for that question (`everybody` in `calls/present.ts`): me, who is there by the signals, who says that they are in it, and
  who is on its list and has never said so here: a client of another kind says nothing by signals. The host is asked with `sfu.servesAgents`, anew when this
  set changes. When somebody comes whom it does not serve, all go from person to person, once, and stay so when they have left. The switch can
  then be pressed again. It is grey only as long as they are counted: in a space of We the list is of who came, so one who was never heard by signals keeps that call direct.
  A new call begins through the host again. Before the way is chosen the first answer is waited for, ten seconds at the most, for a busy host takes 3 to 8. It is not waited for when somebody in the call goes directly: that
  settles it. Without an answer it is from person to person, and through the host after all when the answer comes while one is still alone in the call. No answer and a mistake of the host are not a no: it is asked again.
- **An older host** does not know `sfu.servesAgents`. There the call goes through it only when all members of the space are at it, as before.
  So does a space without signals on any host: who is in a call is not heard of there.
  A host may say that it passes calls on and nobody gets to it: that is known when it listens on its own computer alone (`sfu.status`,
  `web/src/node/passes.ts`), and otherwise after eight seconds without a packet. Then all go from person to person. Who is still on the way to the host says so (`comes`) and is not missed there: at a slow
  host that takes longer than the eight seconds.
- **The call bar** says “Through the host”, and “Turn off relay” once it is on. When that line is grey because not everybody in the call is at the same host, it says “Only when everybody in the call is at the same host”. The same choice sits behind the devices, and it is one for the whole call (`web/src/calls/ways.ts`).
  There it also says why a call is direct, in one sentence: “Directly between you: no sound came through the host.” Each says what their own page knows: who only follows reads that somebody goes directly.
  The console has one line for each choice, with the facts and nobody's address: `Call: directly (late). 1 in it, …`.
- **No way:** who can not be reached after 25 seconds is named in a sentence. The servers in between (STUN, TURN) are those of the host's setting
  `sfu_ice_servers`; without it there is public STUN and no relay, as in We.
- **Servers of one's own** (`ice.ts`): “STUN and TURN servers”, before a call, in the call, and under This app as “Calls: STUN and TURN servers”. It takes addresses (stun:, turn:, turns:)
  with a name and a password. They are kept on this device only, for every host, and used beside those of the host, in calls from person to person. The password is not in a log or in the tree. “Try” checks a TURN server from each of those three places. A call
  that is going on joins again by itself. Checked over a relay by `scripts/check-ice.mjs`.
- **Whether a call runs** is said by who is heard in it, and also by its record: one with people on its list, no end, and a sign of life (its
  start or its last line) of the last 10 minutes, or 2 hours where the record says when a call is over. Signals can be late or not come at all. A
  press leads into that call and says so; whoever wants another one has “Leave and start a new call” in its menu. Who was heard to leave, or
  is heard elsewhere in the place, is not counted. It is looked at again after the lobby, for somebody may have begun one meanwhile.
- **The room** of a call in a space of We is `call:` and the address of its record (`roomOf` in `ad4m/we.ts`), for who begins it too, whose node may
  not have the record yet. In two rooms two people list each other and no line is ever tried.
- **Two calls at one place** become one: whoever is alone goes over to the one with two in it, and of two who are alone the one in the call that
  began later. Both sides read that from the same records, also when they do not hear each other. Checked by `scripts/check-third.mjs`.
- **Alone, and others are on the list:** after 25 seconds the call says that nothing is heard of them, and what to do.

In a space with the shapes of the Coasys app a call is one of its collections, and it is written as We writes it (`ad4m/we.ts`): the
same record, the same room, so that both programs should meet in it. That was not tried with We itself.

A relay is set up on the page of the node (`web/src/node/relay.ts`): an address, a name and a password, or a password alone, from which the
node makes a name for each person. The password goes from the field into the setting and is in no tree one can read, no answer and no log. "Try the relay" lets
two ends in the page meet over it. One relay is enough when either side has it. It counts when the node starts again.

![What was said in a call, over the line at the bottom](img/talk.jpg)

## Calls on the map

`callnodes.ts`, `callspots.ts`: the calls of a place stand on its map, beside the tree and as no part of it. The tree does not move for them,
none lies on a thing of it, and no sum and no colour counts them. One that runs has the faces of who is in it, and "Join" for who is not.
Many must not bury the map: there are those that run, the last two, and up to three older ones that something was kept of; all others are one closed
pile, "Calls: 14", that opens as a list. On a phone it is the last one and one more. They are read with one question for all of them.

What came of a call stands at its own place on the map and nowhere twice. Dotted lines lead there from a call only while the pointer, the
keys or a finger are on it, or it is chosen, also while it runs. A chosen thing has its line back to its call. When a new thing comes out of
a running call, its line is seen for two seconds and fades; with reduced motion it is not. The panel of a thing says "From: …" and leads into
the call. What was kept of what was said is known by
AD4M's own link (`we://extracted`). What people made by hand in a call has none: it is taken for made there when who was in the call made it
while it ran, and that is said as "Made meanwhile". In a space of We a past call is as long as till its last word.

Inside of a call (`callpage.ts`), beside its canvas: when it was, who was there, what was kept and what was made, each with a press to where it
stands, and what was said. The List has the calls as a part of their own. `scripts/check-callnodes.mjs`.

## What is said

`transcript.ts`: one switch for all who are in the call. Each one's own node writes down their own microphone with its speech model, so who
said a line is who signed it. The lines are texts of the call with `source: spoken`. "Not me" leaves one out, muted writes nothing. Speech
is told from silence by We's code, in the page.

When the call is its row alone, the last line said stands under it for a moment. That much is always free between the row and what is below (`--under` in `plane.css`):
the line covers nothing one presses, and nothing moves for it.

It is read in the panel of the chat (`side.ts`). While one is in a call that has a tab "Transcript": all lines, who said each and when, the
newest in sight unless one reads further up, and faint below them what is heard of oneself and is not a line yet. When somebody switches it on,
everybody in the call is told in one line that it goes into the chat of the place. What is typed meanwhile goes into that chat, also at the
level of the call itself. After it the call is an entry there ("Call, 28 Dec 21:50, 34 min, Mira and Yuki, 212 lines"), and a press opens
what was said. A call of We has no end in its record: it is as long as till the last word in it.
"Export" over the lines, during the call and after it, copies all of them or saves them as a Markdown file, with place, date, times and who
took part, everybody by name, oneself too (`calls/export.ts`, `scripts/check-export.mjs`).

## What is found in it

`ad4m/found.ts`: AD4M's auto-processor, with the names and the query of We, so there is one of it for a call. A space with shapes of its own
can have it too, when one says that it is a call and one that it is a message (`talkForm` in `ad4m/we.ts`): the beginning "Working group" does. One node reads, and all see
it. The kinds it looks for are those whose shape has a sentence that says when one is meant; `Relationship` is left out, for it can not be drawn here.
What it makes is a record with a mark over it: "Keep" takes the mark away, "Skip" the record. Both are seen at once (`ad4m/sent.ts`). When
another suggestion waits after that, it is said. "Keep all" is for new things only; a change to
something that was there before is looked at one by one, because a small model suggests wrong ones. AD4M has no rule for each kind that keeps by itself.

Where one goes is seen before anybody decides (`maybes.ts`, `suggest.ts`): it stands dashed below the thing it will belong to, with the line,
and its card says "Goes below: …" with "Change" beside it. That is what the model or somebody tied it to, else the thing that is spoken of
by most words of its name in the suggestion or in the line it was said in; where there is none, "Goes into" the place. A press on these words asks for another
one, by name or on the map, and Keep puts it exactly there, by a field of the kinds or by a connection ([With the hand](map.md#with-the-hand)).
What is only guessed is written with Keep and not before. The canvas of the call and a phone say the same words. `scripts/check-goes.mjs`.

The level of a call is a canvas that begins empty. On it stands what was found, and what was there before and is spoken of by name (half of
the words of its name in one line, two at least). "Said in 3 lines" is counted the same way: the model does not say which line a thing came from.
The button in the call window is there only once something was found, and says how many (`Found in this call: 3`). While the level is still empty it has a way back to the place.

## Who is where

`around.ts`, `ad4m/around.ts`: over the signals of the link language, to everybody who is in the space, and to nobody else. Each page says which
level it is at when that changes and every 8 seconds. Whoever is silent for 25 seconds is gone, a pointer after 4; who leaves is gone at once. A page nobody
looks at for a minute stops, unless it is in a call. A pointer is sent as a part of the thing it is over. The eye in the row switches it off.
None of it is a record.

## People

A person is a node at their DID: `RECORD <did> ( OF person, NAME, PICTURE, about, DID )`. The source reads it from the public
perspective of that agent, in the words of WE, Flux or the launcher (`ad4m/people.ts`), once, and again after five minutes when somebody
looks. A name is what somebody says about themselves. So the DID is in the title of every name (not of a picture) and on the person's page, and it stands
beside the name (`ALIKE`) where two people of a space have the same one, and where somebody is called "You". A press on a face, in a call, on the map or in the chat, opens one card (`profile.ts`) with the picture, the name, the bio and the links. What was not written is left out. With no name the heading is "Somebody", never the key. A bot is shown as itself, with a small drawn sign and the words "bot of &lt;the person's name&gt;", only when the host's verdict on a link says so (`person` and `byBot`, read in one place, `botof.ts`). The name is that person's profile, the same one Me and the faces use, never the bot's own profile and never a flag the profile sets on itself. A revoked link, one that was not checked, or one with no verdict, has none of those words. Who is here, the ring at home, and the line of a shared place, count people without the bots and name the bots apart ("4 people, 1 bot"). Letters of other alphabets
that look alike are not noticed. A picture comes from a language the executor has already, never from an address on the web.

A shared space has a group `People`, for a session that may ask who is in it (`neighbourhood:READ`). A shared space has "Invite": an action of kind `copy`, which the host copies and sends nowhere: a link of the app into the place ([map](map.md)). It is a button at
the right of the top bar (and stands on "About this place"), and a press hangs the link under the bar.
