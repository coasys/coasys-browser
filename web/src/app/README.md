The name of this program, the build, the universe it was built for, and signing out.
Start at brand.ts. universe.ts is the one universe of this build. logout.ts clears a session.
Main wires the features. This folder imports nothing else of the page. The page imports it.

The parts of `main.tsx` stand here too, each owning its own state: `visited.ts` (where one has been), `asked.ts` (what is open beside a level), `hello.ts` (the first line of a place), `callroom.ts` (the room a call takes), `account.ts` (Me, the host and this app).
