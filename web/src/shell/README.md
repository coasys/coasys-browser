The parts of the page that `main.tsx` holds. Each part is a class that owns its own state and says in its constructor what it needs: `visited.ts` (where one has been), `asked.ts` (what is open beside a level), `hello.ts` (the first line of a place), `callroom.ts` (the room a call takes), `account.ts` (Me, the host and this app).
Start at `main.tsx`, which makes them and passes calls on.
The parts may use the features and the engine. They never import `main.tsx`, and no feature imports them.
