# Me

[README](../README.md) · [Node](node.md) · [How it is shared](how-shared.md) · [Checks](checks.md)

Me is the person at this host: the face, the name, a line about oneself, the Coasys ID, and one line for each device that counts now. It is a layer over the page (`web/src/me/layer.ts`, `web/src/me/page.ts`): it slides up, and goes with Esc, with Close, and with Back of the browser or the phone. The camera does not move for it. A press on your face opens it. `?me=page` opens it at once.

What is not known is not shown. A device whose name is not known is "A device", and a bot is "Your bot". Where the log marked a key as a sign-in, the line says "a sign-in".

It looks as Coasys ID does, in the colours of this app: the round face, the ID in groups of four, the devices as lines with their icons, and what keeps it safe. At the end of the devices, History is one quiet line, closed at first. Opened, it lists what was added, removed or replaced, the newest first. Each line has the same icon as its device. A sign-in is a browser. A line for a key that was removed, or that no longer counts, is dim. An add of a key that still counts is that device's line, and is not listed again. It stays in History when the add ended, or when the devices have no line for every key it names. Everybody can check it, and nobody can change what is in it. The host does not say the dates.

## What you change here

The picture, the name and the line about you, each with one press. A picture comes from a file, from the camera, or pasted (`web/src/me/picture.ts`). It is moved and made larger under a round window, cut square and drawn anew, at most 512 points on a side and 150 KB, webp or jpeg. So nothing the photo said beside the picture is kept: no place, no time, no camera.

It is written into your public profile at the host (`agent.updateProfile`). Only the links that change are others after it. All the rest stay, with who signed them and when. Everybody who meets you can read it.

- Here it is seen at once: in Me, on the line of the home, in the corner, on the map, in a call and in the chat.
- Whoever is in a perspective with you is told that your profile is another, and their page reads it again. At the same host that is a few seconds. **A host keeps the profiles of people at other hosts for five minutes**, and gives the old one till then. No page can ask it for a newer one, so the page asks again every half minute.

### The right to change it

Coasys Connect is asked for `agent` UPDATE, in one sentence: "Change your name and picture". Who signed in before that, or to look only, has not got it. Then Me says so, with a button for a new sign-in that comes back to the same spot.

There is no smaller right: AD4M has one for all of these. Read in `rust-executor/src` of `ad4m` origin/dev 9dbdb2b097, every call that checks it:

| Whose sign-in | What it opens |
|---|---|
| Everybody's | `agent.updateProfile` (all of the public profile, and the language for direct messages); `agent.removeApp`, `agent.revokeToken` (ends the access of apps to this agent); `user.revokeAllSessions` (signs a guest out everywhere); `runtime.notifications`, `createNotification`, `updateNotification`, `deleteNotification`; `identity.openOffer`, `identity.inboxPut` (both pass on what the master key signed) |
| A guest's, for their own agent only | `identity.publish`, `claimOffer`, `recordPut`, `postRequest`, `deleteRequest`; `hosting.setHotWallet` (where a guest is paid); `user.endAllSessions`. `identity.unlinkSelf` only for a login of the guest's own, never for an app |
| One for the host's own agent | `agent.lock` (needs the passphrase); `runtime.exportData` (writes the host's data into a file on that computer); `agent.addEntanglementProofs`, `deleteEntanglementProofs` |

This page calls the first of them from Me, and the others only where their own setting stands.

## Log out

"Log out" stands at the end of the left column of Me (on a phone at the end), and in This app. "Use another Coasys ID" stands beside it in Me. One question comes first: it says that your perspectives stay on your host, that what this browser keeps of them is removed, and, in a call, that you leave it.

Then the call is left, the session is ended at the host, every tab of this browser is logged out, and the page is loaded anew. All that is kept in the browser goes, but for what belongs to the browser itself: light or dark and the theme, how one likes to read, the camera and microphone, and how panels and the call window lie (`web/src/app/logout.ts`).

After either, one is on the first page of who is not signed in. "Use another Coasys ID" then opens the box over it, with "Continue with Coasys ID" at the same host. It sends
`chooseId: true` to the sign-in page, which asks which ID once it can do that (identity-services#31); an older page does not read it. The page of coasys.id signs in with the ID the browser already holds: to take another one, remove the old one from the browser at `/me` of that site first.

The desktop program carries its host, so logging out there is another thing: it sets everything of the agent aside on the computer and starts again. See [As a program](node.md#log-out-of-the-program).

## What it can know

The host is asked from `web/src/node/meRead.ts`, and the words are decided in `web/src/me/words.ts`.

- The status, the current session, the devices, and the log once a Coasys ID is known. A `did:key` is not that ID. The status is used when it is a `did:scid`, and otherwise the session.
- The public profile, the same way the rest of the page reads one (`web/src/ad4m/people.ts`): a name, a short text, and a picture. A picture is drawn only when it is already a `data:image`. An address on the web is left out.

The log the host gives has no dates, so none are shown. A key, a salt, a proof and an offer are not copied out. A key that has ended is not listed as a device. It can still be a line of History. The host's own key is "This host". The key that signed this session says so.

Behind it are two pages, one deep: signing in and recovery, and the profile field by field ([node.md](node.md#my-host-and-the-other-two-places)).

## Keep it safe

Adding a device, adding a bot, removing a device, replacing the master key, and entering the recovery phrase need the master key. When a Coasys ID is known, each of those is a button under "Keep it safe". The master key stays on the phone. This page does not hold it, and nothing typed on the Coasys ID page comes back here.

The address is the Coasys ID page of this host's universe, when `runtime.info` names `universe.identityServices`. Otherwise it is the sign-in page this browser was built with (`VITE_CONNECT`, or the Coasys ID site of the universe it was built for). A path on that address is dropped. It is opened at the top, never in a frame.

A host's word is not enough, since anybody can run a host. Opened at once is the Coasys ID site of the universe this page is built for (`IDENTITY_PAGES` in `me/id.ts`: one origin, which is also the sign-in page). The sites of the other universes are not in the build, and they are asked about like any other. For any other one the panel says that this host names another Coasys ID page, shows its domain, warns against entering the recovery phrase there, and opens it only at a second press. Entering the recovery phrase is not offered then. This machine (`localhost`, `127.0.0.1`) counts in a dev build only.

- On a phone, the page opens, and this one reads the devices and their history again when you come back. A window the browser blocked leaves the address as a link.
- On a computer, Me shows a code for that page, one sentence, and the words "or in the desktop app". How wide the window is does not decide this. What the browser says about the device does.
- In the desktop program, the same buttons open its identity window, where this computer can do the act: it has the ID that Me shows, and for adding or removing also the master key. Otherwise the code for the phone is shown. So it is for checking the recovery phrase: the program has no step for that. Removing a device asks which one first, from the list of the program's key keeper.

Coming back to this page reads the devices and their history again. A message from the other window is not listened to.

Adding a bot opens `/me#bot`. The Coasys ID site has no address for that act (`origin/dev` of identity-services reaches it by the "Add a bot" button on `/me`): the hash is ignored and `/me` is shown. The other addresses are `/d`, `/me`, `/restore#change` and `/restore#list`. `/me#remove` is not used: on the Coasys ID page that hash removes the id from the phone that opened it.

## What everybody can read

Under “What everybody can read about me”, Me lists the links of the public profile in plain words: the name, the picture, the line, and anything else as it is. The picture is “A picture”, never its bytes and never the address it was stored at. The line under the heading says “Everybody can read this.” When the host has answered and nothing is written, it says so. When the host has not answered, the section is not there.

“Edit as a place” loads that public profile into one private place, made once and marked `ad4m://public-draft`. It is a place like any other, and it is not among “My private perspectives”. Its name on the page is the heading above. A bar at the top says “This is a draft. Others see: the version of …”, with the time of the newest public link, or “nothing yet”.

Publish shows what is added and what goes, then sets the public profile with `agent.updateProfile`. Only the links of the draft are sent. A signature the host can already check is sent as it is, so a link that did not change keeps who signed it and when. The caller’s own valid or invalid is not sent: the host works that out. The language for direct messages is not sent, so the one the host has stays. A link with no signature is named, and is still sent if you publish. A profile a host would refuse for its size (over 64 KiB, with a little room for the rest of the record) is not sent.

Throw away changes puts the draft back to what others see now.

If the public profile changed while the draft was open, the new links are taken in one by one. Nothing you changed is overwritten, and nothing is published until you have seen that. The bar says so.

A link the host needs, `ad4m://agent_kind`, is not thrown away without a clear word: “Throw them away and publish”, or “Throw them away” when that is what throwing the draft away would do. Cancel leaves it.

The words of this part are the one list `SAYS` in `web/src/me/public.ts`. The page says “place” today.

A host keeps the profiles of people at other hosts for five minutes. The host you published from has the new one at once. Another host, asked for the first time, reads the new one. Asked again while it still holds the old one, it can keep giving that for those five minutes. `scripts/check-me-public.mjs` times both.

How it is checked: `scripts/check-id-window.mjs` and `scripts/check-me.mjs`, with the page served and no host, `scripts/check-self.mjs`, by two people at two hosts and a guest with the right and without, and `scripts/check-me-public.mjs`, which starts two hosts of its own. [Checks](checks.md#without-a-node).
