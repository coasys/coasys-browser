# Coasys Browser: UX design

27 Dec 2026. Design only; nothing in the app was changed. Mock-up: `mockup.html` (open the file; no network).
Pictures and a recording: `pictures/`. Choices for Nico: `JUDGEMENT-CALLS.md`.

Each answer has: **Pick**, **Other way**, **Cost**. "Tested" means: built in the mock-up and looked at, at 1440x900,
2560x1440 and 390x844.

## The idea in five lines

1. Three questions, the same on every level: What is here? What is this? What can I do?
2. The person moves the camera and the things. The app moves nothing while one looks. It offers; the person says yes.
3. The kind of a thing is told by its rim and a word, never by colour alone. Colour belongs to the place.
4. What the browser itself says (who signed, what a button will do) always looks the same and is never drawn by a view.
5. Light comes from one side, the ground has contour lines, shapes are round with one square corner. No leaves, no photos.

## 1 · Inside or beside

**Pick: a bud on the rim.** A thing that holds things has one small round handle on its rim, upper right.
- Press it (or `Space` on the thing, or drag the bud outward): the sub-items leave the circle and line up beside it,
  each with a line; the circle gets smaller and says "4 tasks beside". Press again: they go back in.
- It is one motion, 460 ms, the same elements travel. A drag on the bud moves them with the finger; letting go
  settles to the nearer end. Reduced motion: no travel, a 120 ms fade.
- Going **in** is a different thing and stays as it is: double click, `Enter`, or pinch into it. Then the camera moves,
  not the items. `Esc` goes out. So: the bud brings the things to me; going in brings me to the things.
- **When the app chooses:** only at the moment one enters a level, never later. Beside if the level's arrangement
  follows that relation (question 10), the thing is at least 96 px on screen, and there is free room; else inside.
  What the person switched by hand stays, per (level, item), like a position.
- On a phone the default is inside. Beside shows at most three and a "+N" (tested: there is no room for more).

**Other way:** no handle; sub-items come out by themselves when one zooms near (semantic zoom, as Pad++).
It needs no control, but things move without being asked, and it can not be done with keys.
**Cost:** one more control on every holding thing. Half-way states look bad (cards lie over each other: picture
`motion-3-drag-held.png`), so the motion must never rest between the two ends.

## 2 · The first level

**Pick: A, "Clearing".** Me in the middle. Places lie where I put them. The app gives a first layout once:
my own places near me, shared ones further out. After that it moves nothing.
- **Size is mine:** three sizes (small, middle, large), set by hand, default middle. Size means "this matters to me".
  No count, no score. What is active is told by other signs: faces on the rim, the call glow, a number.
- **Kind by rim:** closed double ring = only me; single ring with faces on it = shared; thin ring with an inner arc and
  the word "Read only" = I only read; dashed = new, not placed yet. Private places carry a soft warm ground,
  so wherever I put them a "home ground" grows together. The ground follows the places, not the other way.
- **New places** (an invitation, a join) wait dashed at the edge with "Place it". They do not push anything.
- **The node is not a circle.** It is behind the gear. The door (Connect) is not drawn.
- The tray at the bottom makes: Notebook, Shared place, Join with a link.

**Other way: B, "Terraces".** Three bands: I only read / with others / only me. Tidy, easy to teach, good on a phone.
But a band is a rule: I can not put my notebook next to the group it belongs to, and a place jumps band when its
rights change. That is "moves by itself".
**Cost of A:** with 40 places it needs "Tidy up" (question 10) and search. Three sizes are a small language to learn.

## 3 · Entering a place with another DNA

**Changes** (all from the place's own description):
- the line under the bar ("horizon"): its colour, and its form by kind (double = only me, single = shared, thin = read only),
  with a tag: "Only me", "Shared · 5 people", "Read only";
- the light on the ground takes the place's colour, weakly;
- the tray: the kinds one may make here, each with its own shape and word; or "You can only read here.";
- the words: view names in the bar, kind names, and on first entry one line: "Garden group is a place to …" with "Got it".

**Never changes:** where bar, tray and panel are; home, back, gear and me; keys; `Esc`; the back of a card; the sheet
"Coasys Browser asks"; the signs for suggested, refused, selected and pinned; the colours for danger and focus; the type.
A view may style its own middle only.

**Other way:** let the place bring a whole theme (We can do it). Stronger feeling, but then a place can dress up as
the browser. **Cost of the pick:** places look more alike than in the Coasys app.

## 4 · Tray, panel, bar, chat

| | 1440x900 | 2560x1440 | 390x844 |
|---|---|---|---|
| Bar | top, 48 px: home, back, trail, views, "How it works", call, faces, panel, find, gear, me | 56 px | 44 px: home, back, name, call, faces, panel, gear, me. Views and find go into the panel |
| Tray | bottom middle, floating, 56 px, as wide as its kinds | same | bottom, full width, scrolls sideways |
| Right panel | 360 px, closed at first; tabs **Talk** and **About**. The canvas gets narrower; nothing is covered | 440 px; Talk and About may stand side by side | a sheet from the bottom, 56 % high; the tray hides while it is open |
| Call | the button in the bar glows and counts; the call strip stays bottom left as now | same | a pill in the bar |
| Arrange rail | left edge, 112 px (question 10) | same, larger | one row under the bar, scrolls sideways |

About holds: one sentence what the place is for; its own fields, edited in place; who keeps the rules; "How it works"
in sentences where each word opens; what views may do without asking. Talk is there only where the place can talk.
**Other way:** chat as a floating window (as now). It covers the canvas. **Cost:** one panel means Talk and About
can not both be seen at 1440.

## 5 · Cards

One card, ten states: mock-up `#s=states`, picture `10-card-states-d.png`.
- **Front, small:** kind as shape and word, title, state, face. **Large** (big on screen, or entered): every field, written in place.
- **Selected:** thick outline with a gap; its own next steps under it (Done, Reply, Delete).
- **Being edited:** the field has a line and a cursor; "Enter keeps · Esc leaves" is said.
- **Suggested:** dashed rim, pale, the word "suggested", "Keep / Leave". **Refused:** red rim, a cross, the reason in words where it was asked.
- **Back** (the round arrow, or `T`): By, Agent, When, Address, Kind, Signature: "holds" with a tick, "does not hold" with
  a cross, "not known" with a question mark. Never shown as good when not known. The back is drawn by the browser.
- A card has three round corners and one square one (bottom left). It tells cards from places at any size.

**Other way:** the back as a panel beside the card. Easier to read long addresses; loses "turn it over". **Cost:** a 3D turn needs a
fallback for reduced motion (a fade), and the back has little room: addresses are cut in the middle.

## 6 · Others (design only)

- **Faces** sit on the rim of the thing a person is in, and are passed up: on the topic, on the place, on the first level. Three, then "+N".
- **Pointers:** an arrow and a name tag in the person's colour, only on the same level. A pointer is sent as "at this item, this far from its
  middle", not as x/y, because two people do not have the same picture (question 10).
- **Follow:** press a face. A pill says "You follow Mira · Stop". My first own camera move ends it. Follow is sent as "this item in the
  middle, this big".
- **A call:** the place glows slowly in sun colour, with a headset mark and "Call · 3" in words. Reduced motion: a still double ring.
- Where I am is sent only to members of that place.

**Other way:** a list of people in the panel only. No clutter, but one does not see where people are. **Cost:** faces on rims get crowded
above five people per thing.

## 7 · A button of a view that is not trusted yet

Picture `05-group-ask-d.png`. A sheet with a white rim and the head "Coasys Browser asks · not the view":

> "Yes" will add a Vote with the answer "yes" to the poll "Seed swap on 14 March?" in Garden group, signed by you.
> The view "Seed swap" is not trusted yet. Jo added it on 20 Dec. — Show the raw action
> **Do it** · **Always for this view** · **No**
> "Always" is only for "add a Vote" in this place, on this device. A changed view asks again. Take it back under About.

- The sentence is made from the action: kind, target, fields, place. Hover or long press shows the same sentence without pressing.
- If label and action disagree: "The button says 'Like'. It will delete the Task 'Order seeds'." Both are shown; the browser's counts.
- **Taking back:** About → "What views may do without asking" → "Take back". Pay, delete, secrets, rules, access and
  anything at the node have no "Always".

**Other way:** trust a whole view once ("Trust this view"). Fewer questions; one yes covers actions the person never saw.
**Cost of the pick:** the first use of each button of a new view asks once.

## 8 · The look

- **Shapes:** places are circles. Cards and panels have one square corner. Buttons and kinds are pills. Kinds have a small shape
  (square Task, dot Note, triangle Poll, diamond Topic, hexagon Plant) beside the word.
- **Light:** one soft light from the upper left, in the colour of the place. A call is the only thing that glows.
- **Depth:** three layers: ground with contour lines (drawn, generated), things, glass chrome. Shadows are soft and short.
- **Type:** DM Sans as in We; names of places and cards bold with tight spacing; addresses and logs in `--we-font-mono`. No new face.
- **Motion:** going in 460 ms, inside/beside 460 ms, a card turn 420 ms, arriving 500 ms, all ease-out. Nothing loops except the call.
  Reduced motion: fades of 120 ms, no travel, no glow. **Sound:** none.
- **Two themes, one design:** "Dusk" (dark green, default in the mock-up) and "Day" (warm paper). Contrast was measured in both for
  every scene; I looked at Day pictures of two scenes only (home, working group).
- **Readable:** 1,396 texts were measured against the pixels behind them, both themes: none under AA (4.5:1, large 3:1).
  Contrast is good; size is not yet: the smallest text is 8.2 px on the phone (initials in the faces on a rim), 8.6 px for
  cards seen inside a topic, 10.3 px for labels in the 40-thing level at 1440. See "Not good yet".

**Tokens (a theme "Coasys Browser Dusk / Day" over We's roles; no component is restyled by hand):**
`--we-role-page`, `surface`, `surfaceRaised`, `surfaceSunken` → the greens / the paper; `text`, `textMuted` → as in the mock-up;
`border`, `divider` → 18 % lines; `focus` → sun yellow (dusk), dark amber (day); `selected`, `checked` → growth green;
radii: one corner small on cards; `shadowColor` softer. We's `texture` in themes can carry the contour lines.
**New tokens:** `--we-role-place-*` (six place colours per theme), `--we-role-sun` (call, new, focus), `--we-role-horizon`.
**New components:** place ring (kinds: private, shared, read only, new), horizon line, kind tray, card that turns, bud, fold dot "+N",
arrange rail, the ask sheet, purpose line, line handle. Avatar, button, badge, drawer, docked drawer, live cursor and draggable are We's.

**Other way:** keep We's blue-violet "Coasys Glow" and change shapes only. Cheaper; it does not look solarpunk.

## 9 · The first two minutes

1. **0:00** Home. Me in the middle, one notebook beside me, and a line: "This is your home. Circles are places. Double click one to go in."
   Three key hints bottom left; they leave when each was used once.
2. **0:20** In the notebook. The line: "Notebook is your own notes. Nobody else can see them." The tray shows "Note". Dragging it makes a note; one types at once.
3. **0:50** `Esc`. The tray at home offers "Shared place" and "Join with a link". A joined place arrives dashed: "Place it".
4. **1:20** In the shared place: faces on rims, the purpose line, "How it works" in sentences. The first press on a view's button asks in a sentence.
5. **1:50** One card is turned once by a hint on the first card seen: "Turn a card to see who said it."

No tour, no overlay. Each hint is said once, where the thing is. **Other way:** a guided tour. **Cost:** five strings per place kind to write.

## 10 · Arrangement (section 10.5, tested with 40 things)

Mock-up `#s=arrange`: 6 topics, 34 tasks, mode "grow". One thing is moved by hand; then 10 arrive.

**How one sees and changes it, without a form**
- **A rail at the left edge:** Grow · Tree · Circles · Time · Grid · Free, the current one filled. Under it in words: "Size: by what is inside",
  "For: everybody" (press to make it only mine), and **Tidy up**.
- **A handle on a line:** a small diamond in the middle of a line. Press it: "Tasks of a Topic: show them beside / inside; how deep 1 2 3;
  for everybody here / only for me". So FOLLOW and DEPTH are set on the relation itself.
- **Size:** only things that hold things have a size, in four steps, and they say why: "9 inside". Cards have no size.

**Pinned:** what I moved has a filled dot on its corner, a stronger shadow and a strong line. Its own place stays free (dotted outline), so
"Let go" (on the selected thing, or `P`) brings it back and nothing else moves. "For everybody" makes my pin the shared one.

**New things: three ways compared** (same 10 arrivals, same start; numbers from the mock-up)

| Way | Older things that moved | New ones seen | How it felt |
|---|---|---|---|
| 1 Next free place beside what it belongs to | **0 of 40** | 8 beside, 2 inside ("+2") | calm; the eye goes to the yellow dots; holes from old deletes got filled |
| 2 Keep the order (lay the group again) | **32 of 40**, up to 296 px; 2 older ones went inside | 10 | the whole picture swims; I lost the task I was looking at |
| 3 Wait at the edge ("10 new things wait · Place them") | 0 | 0 until pressed; topics say "+4" | safe but dull; in a call nobody sees what the other just made |

**Pick: way 1**, also while others look and in a call. A new thing grows out of its parent (500 ms) and carries a yellow rim and dot until I
touch it; from a call or an AI it is dashed until kept. Way 3 is right for the first level only (places are rare and mine to place).

**How much may move at most:** on arrival, nothing that is already there. A topic may grow one size step in place. Everything else
only by Tidy up or by entering the level again.
**No room:** the thing stays inside its parent; the parent shows a dashed dot "+N". Press it to go in.
**Tidy up** shows first: dashed outlines at the new places, a dashed line from each thing that would move, and "Tidy up would move 3 of 40
things. 1 placed by hand stays. Do it · Also what was placed by hand · No". After it: "Tidied: 3 moved. Undo". It moves as few as it can.

**Where 10.5 held and where not**
- Held: people win; only what was moved is pinned; nothing rearranges by itself; fold to a dot; pointers relative to an item.
- **ROOM as a number does not hold.** "40" fits 1440 px. On the phone the same level has room for 3 per topic, and all 10 new ones went
  inside. Room is what fits readable on this screen; the DNA can give an upper limit, not the number.
- **ORDER can not be kept live.** Only "newest last" lets a new thing arrive without moving others. Any other order (name, priority)
  can be applied when one enters, or by Tidy up.
- **A size step needs room kept free.** If a topic grows a step it pushes its neighbours. The mock-up keeps the room of the largest step
  free around every topic from the start. Cost: small topics have an empty ring.
- **"Similar, not the same" is weaker than it sounds.** Who watched the arrivals and who enters later get different places, because
  holes are filled in a different order. So "Follow" must also be sent relative to an item.
- **Tidy must not lay everything again.** My first version did: one hole moved all 6 things of a topic. Least moves: 1.

**Size by content: helps** when it answers "how much is in there" on things that hold things, in few steps, with the number written.
**It lies** when read as "important" (one urgent task is small, a spammed topic is large), when two levels use size for different things
(by hand at home, by count here: so the count is always written), and for comparing: circles can not be compared well by area.
Votes or signals as size only where the DNA says so and the thing says "12 votes".

**Other way:** a force layout with warm start (We's layouts package). More organic; every arrival nudges neighbours a little.
**Cost of the pick:** a place grid under "grow" looks less free than a force layout, and holes stay until Tidy up or new arrivals.

## Not good yet

- Small text: 8 to 10 px in faces on rims, in cards seen inside a topic, and in labels of the 40-thing level. Fix: a floor of 11 px;
  under it show the shape and a count, not the words.
- Titles are cut after about 16 letters in the 40-thing level.
- The middle of the inside/beside motion is ugly for a moment.
- On the phone "Tidy up" is at the end of a row that scrolls.
- At 2560 the bar is small next to the canvas.
