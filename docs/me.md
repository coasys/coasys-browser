# Me

[README](../README.md) · [Node](node.md) · [Checks](checks.md)

Me is the person at this host: the face, the name, the Coasys ID, one line for each device, and the key log in plain words. It is a layer of its own (`web/src/me/page.ts`). It can open and close. It does not know where it hangs. A press on your face opens it, when the host has said a Coasys ID and what belongs to it. Otherwise the small page with the name and the looks opens, as before. `?me=page` opens it at once.

What is not known is not shown. A device whose name is not known is "a device". Where the log marked a key as a sign-in, the line says "a sign-in".

## What it can know

The host is asked from `web/src/node/meRead.ts`, and the words are decided in `web/src/me/words.ts`.

- The status, the current session, the devices, and the log once a Coasys ID is known. A `did:key` is not that ID. The status is used when it is a `did:scid`, and otherwise the session.
- The public profile, the same way the rest of the page reads one (`web/src/ad4m/people.ts`): a name, a short text, and a picture. A picture is drawn only when it is already a `data:image`. An address on the web is left out.

The log the host gives has no dates, so none are shown. A key, a salt, a proof and an offer are not copied out. A key that has ended is not listed as a device. It can still be a line of the log. The host's own key is "This host". The key that signed this session says so.

## On your phone

Adding a device, removing one, replacing the master key, and using the recovery phrase need the master key. When a Coasys ID is known, each of those is said to be on your phone. The phrase itself is never on this page.

## What this step is not

Choosing light or dark, the camera, the microphone, what the app remembers, and signing out are not on this page itself. Below, buttons lead to each of them: your profile, your host, the camera and microphone, all settings, the connection, and how the app looks. Nothing on this layer is saved.

How it is checked: `scripts/check-me.mjs`, with the page served and no host. [Checks](checks.md#without-a-node).
