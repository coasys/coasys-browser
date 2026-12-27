### 10.3 · What stands where (after Nico, 27 Dec 14:37). Corrects 10.2

**The back is Nico's.** Perspect3ve, `old/ui/ExpressionIcon.svelte` (2020-24): an expression's icon turns around; the back has author, DID, time, URL and whether the signature holds. So not settings, not raw data: **who said this, and can I trust it.** 

**Turn only what one holds, not where one is.** An expression or record, seen from outside: turn it. Back = who, when, signature, what kind. A space one is in is not turned; its DNA opens beside it or is entered.

**Same tree pattern for node and spaces; different look by kind.**

| Question | Signal | Space | Node |
|---|---|---|---|
| What can there be here, and what does it mean? | DESCRIBE | shapes, flows, views, rules | kinds, fields with type and sentence, actions |
| What is here now? | ASK, LIVE | tasks, people; own fields: name | languages, models, apps; own fields: port, log level |
| What may I do now? | CAN | add a task, propose | add a model, restart |
| Do it | EMIT | | |

Settings are therefore values (ASK) of the place's own fields; DESCRIBE only explains them. RPC methods are not shown: 90 are reads, 92 become actions in CAN; 92 stay outside (secrets and keys 40, streams 25, internal 22, live 5).

**Kinds the browser must tell apart** (few, fixed, core): private perspective (closed ring, only me); neighbourhood (ring with faces, glow when there is a call); group or record that holds things (soft circle); expression (card, can be turned); node (not a circle: it is the machine that carries all this, behind the gear with its own page). The door is Connect, not drawn.

**What a space's DNA fills:**
1. Middle: content, or the view the DNA brings.
2. Tray "+" at the bottom: the kinds one may make here, in their colours; drag one onto the canvas. Instead of NewMap's edge (costs room). Empty = "you can only read here".
3. Bar: views the DNA brings, DNA button, call only where one is possible.
4. At a selected thing: its own next steps (its flow, reply, delete).
5. Right panel: the place's own fields, who keeps the rules.
6. Mood: colour and words of the space. On entering, one line: what this place is for.
No DNA: circles, raw, no tray.

Open: does the tray replace the empty circles built on 27 Dec? Proposal: yes at the space, keep them for empty fields of a record.
Next step offered: a clickable sketch of three different spaces (private notes, a working group, a read-only library) and the node.

### 10.4 · Go, and where the cut is (Nico, 27 Dec 14:43)

Go for sections 9 and 10.3 in the real browser . Three layers for the node:
1. **Machine** (native, fixed, small): start and stop the process, log file when it is off, updates, data folder, keys, windows, tray. Answers in the same trees.
2. **Node, generic:** settings, languages, models, apps, log tail: from its description. New setting = no browser change.
3. **Node, own views:** wallet and hosting as view trees shipped with AD4M, so they change with AD4M. Generic look as fallback. Confirming a payment and secrets are drawn by the browser, never by a view. Views of somebody else's node are not trusted like one's own.

### 10.5 · Arrangement: automatic, and people win (Nico, 27 Dec 14:58)

Every level can have an arrangement: a function set for the level that gives place and size. What a person moves stays. New things find a good place by themselves. Several modes. For sub-items on the canvas: how deep, which links, what size.

**Starting point (to be tested by UX and build):**

    ARRANGE
      MODE    grow | tree | circles | timeline | grid | free
      FOLLOW  ( REL subtasks, DEPTH 2 ) ( REL about, DEPTH 1 )     beside, with lines; all else is inside
      SIZE    ( BY count subtasks | field priority | signals, STEPS 4 )
      ORDER   ( BY created )
      ROOM    40                                                   most cards at once; the rest folds to a dot with a number

- **Where it is said:** the DNA gives a default per shape; the place can change it for all (own field); I can change it for me. The later wins.
- **Who wins on a place:** my pin, then the shared pin, then the automatic place. The same for size. A pin is one record per (level, item), as We's `Placement`.
- **Only what was moved is pinned.** The rest keeps the place it has while one looks (warm start). A new item appears next to what it belongs to, in free room, never on or through a pin. If there is no room it folds into its parent as a dot.
- **Nothing rearranges by itself.** A better arrangement is offered: "Tidy up", with preview and undo; pins stay unless one says "all".
- **Items by a call or an AI** come the same way, dashed until kept.
- **Automatic places are not stored** and start from the item's address, so two people get a similar picture, not the same. So a pointer or "look here" is sent relative to an item, not as x/y.
- Size has few steps, changes only when the count passes a step, and shows why ("7 inside"). Votes or signals as size only when the DNA says so; never by a hidden score.
- **Exists:** We's layouts package (force with warm start, tree, bands, matrix), `placedBy` in we#880 (pinned stay, others float), `sizeBy` by child count in we#751 (open). Take these, write no layout engine. #751 and #880 are not merged: use what is on We dev, and say what is missing.

### 10.6 · Design in, decisions (Data, 27 Dec 15:20; Nico can overrule)

Design: UX.md, mock-up, 5 calls. Decided by me: size by hand at home, by count inside with the number written; new things arrive at once in the next free place, at home they wait at the edge; "Always" per action. Asked Nico: first level A Clearing (my pick) or B Terraces; Day or Dusk first (my pick: follow the system setting, both ship).
Corrects 10.5: ROOM = what fits readable on this screen, DNA may only give an upper limit. Live order only "newest last". Room for the largest size step is kept free. Tidy up moves as few as possible. Positions, pointers and Follow are sent relative to an item.
Text floor 11 px. Old open points: titles cut at 16 letters, small text, middle of the bud motion.
