# How it is shared

[README](../README.md) · [Node](node.md) · [Me](me.md) · [Checks](checks.md)

A shared perspective goes over a link language. The browser knows two: one over a link server, and one over Holochain. At the right of the top bar of a shared perspective, between the faces of its people and "Invite", stands the sign of it, and a press on it slides up a page that says how it goes (`web/src/how`).

## The sign

| It looks | It means |
|---|---|
| still, in the colour of the other signs | in step |
| in the accent colour, with an arc going round it | something is coming, or something of yours waits to go out |
| in the colour of a warning, with a stroke through it | it does not answer, or could not be installed |

A server is a stack of discs. Holochain is a ring with a spray of dots. A language the browser does not know has a neutral sign with its name beside it. With reduced motion nothing turns.

**Holochain's mark.** The ring with the spray is a simplified drawing of our own after the mark on holochain.org. We found no terms for the use of the mark there (29 Dec 2026): the licence of the code, CAL-1.0, is not one for the mark. It is used only to say that something runs over Holochain. Ask the Holochain Foundation before it is used more widely.

## At home

The others stand on the ground below the circle of a shared perspective, as small faces on a flat ring (`how/ring.ts`). In front stands the sign of what connects them.

- **At rest** the circle hangs low over the ring and hides its back. At most seven stand there, on a phone three, and those who are here now stand in front.
- **Looked at**, with the pointer, by the keys or with the first press, the circle rises and the ring opens: up to twelve, then a number. The name below stays where it is.
- **Over a server** each has a line to the sign. **Over Holochain** there is no middle, so the lines go from one to the next.
- With **reduced motion** nothing rises: the ring stands open, and the land leaves room for that.

### When the lights run

`how/flow.ts` decides that, for the home and for the sign in the bar. A link language asks for news every three seconds, also when there is none. So `sync.lastAt`, `nextAt` and `inFlight` are no movement. This is:

| What | From where | Shown as |
|---|---|---|
| a statement of somebody came | the event `link-added`, `link-removed` or `link-updated` | from their face over the sign up into the circle; from the sign alone when they are not here |
| a statement of mine went out | the same events, with me as the author | from the circle over the sign to those who are here |
| something of mine still waits | `outbound.queuedDiffs` of `perspective.status` | the same, as long as it waits |
| the host is behind | the event `sync-state-change` | from the sign up into the circle, until it is in step |
| nobody answers | `sync.lastError`, `report.socketConnected` | nothing moves, and the sign has a stroke through it |

A movement is shown for 0.9 seconds at least. The state is asked for only when an event gives a reason to, only for a perspective one can see, and again with growing pauses as long as something waits. In step nobody is asked.

## What the page says, and from where

| What | From |
|---|---|
| in step, getting, waiting, not answering | `perspective.status`, read by `howOf` in `words.ts` |
| over what, and the server's address | `language.meta` of the language and of the template it was made from |
| who is reached now | `neighbourhood.otherAgents` and `onlineAgents` |
| what is sealed and what a server sees | words of ours, only for the two languages the browser knows |
| the log | `perspective.languageLog` |
| Holochain's network | `runtime.networkMetrics`, `runtime.hcAgentInfos`, where the sign-in may read them |

"In step" is what a person means by it. A link language looks for news every few seconds, also when there is none. That is not shown as movement.

While the page is open the state and the log are read every two seconds, for this one perspective. Else the host tells when the state changes, and the page asks once after you wrote something, again with growing pauses as long as something waits, and otherwise every 45 seconds.

## Nothing secret

AD4M gives the lines of the log as the language wrote them. `hide.ts` takes out tokens, passwords, keys, the words of a phrase, the id of the room, and the address of the perspective, because whoever has that can join. It is done before a line is drawn, copied or saved. A long run of letters that may be a key is cut in its middle. Names and addresses of people stay, and the page says so. A language can always write a secret in a form nobody thought of, so look before you give a log away.

## A right the browser does not ask for

`runtime.networkMetrics` and `runtime.hcAgentInfos` need `runtime.hc_agent_info` READ. Both are about all of Holochain at the host, and not about one perspective. They hold the network addresses of other hosts and which networks this host is in. On a host with guests a guest would read that of everybody. So the browser does not ask for it, and says in one sentence that it may not read this. Whoever runs the host sees it.
