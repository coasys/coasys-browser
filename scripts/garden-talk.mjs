/** Two people plan the garden of `garden.mjs`: made up, for `count-suggest.mjs`. */

// ---- the talk: six parts, with a pause after each ----
export const TALK = [
  `m: Good evening. Can you hear me?
y: Yes, now I can. How was your week?
m: Long. The train was late every day. So, the garden.
y: Let us begin with the hedge, that takes longest.
m: The young plants have to be in the ground before the first frost, otherwise we lose a year.
y: Right. They all have to be planted before the frost.
m: And somebody has to show us how to cut it. I never know how low.
y: My aunt knows. But really everybody who cuts should know how to do it.
m: Yes, everybody who cuts the hedge knows how to cut it. That is what we want.
y: Good.`,
  `m: Birds still nest in it, by the way. I saw two.
y: Lovely. Do you want some tea?
m: Later. The gate next.
y: The gate squeaks so loud that the neighbours wake up.
m: Then the gate has to be silent. That should be so by March.
y: And at night one does not find the lock. There should be a light at the gate.
m: A light at the gate, yes.
y: The hinges we said already, they have to be new.
m: Yes yes, new hinges.
y: Fine.`,
  `y: Water. Last summer two beds were dry.
m: Because nobody turned the tap on in August.
y: So it should water by itself when we are away.
m: The watering runs by itself when nobody is there. I like that.
y: My cousin has a thing with a clock for it.
m: And the barrel still leaks.
y: I know. That one we have on the list.
m: Did you see the match yesterday?
y: Only the end. Terrible.
m: Terrible.`,
  `m: The shed. I hurt my foot on the rake again.
y: Nothing should lie on the floor in there.
m: Exactly, the floor of the shed is free.
y: And the sharp things have to be locked away, because of the children.
m: Yes, everything sharp is behind a lock.
y: I could bring a box for that. I will look on Saturday.
m: Thank you.
y: What about paint? The shed looks sad.
m: Perhaps not this year. I doubt we have the money for paint.
y: True.`,
  `y: The children want to grow something of their own.
m: Then they get a bed. The children have their own bed for vegetables.
y: Yes! With carrots.
m: My nephew only eats carrots.
y: Mine eats nothing at all.
m: And there has to be shade over the sand, it was so hot in July.
y: Shade over the sand, right.
m: The swing we talked about last time.
y: Yes, leave it.
m: Good.`,
  `m: Last thing, who comes when.
y: People come and do not know what to do. They stand around.
m: Everybody who comes should see at once what there is to do that day.
y: Like a board at the entrance with the work of the day.
m: Yes. Whoever comes sees on a board what is to be done.
y: And as I said, the gate must not squeak.
m: You said that. And the light there.
y: Then we have it. Shall we meet on Thursday?
m: Thursday is good. Say hello at home.
y: I will. Good night.`,
];
/** What somebody who listened well would have written: by which words it is known, and where it belongs. A place in brackets is good too. */
const HEDGE = 'The hedge is thick and green', GATE = 'The gate opens and closes', WATER = 'Water reaches every bed', SHED = 'The shed is tidy', KIDS = 'Children have a corner of their own', WHEN = 'Everybody knows when to come';
const WANTED = [
  ['plants before the frost', /frost/i, [HEDGE, 'There are enough young plants']],
  ['everybody can cut the hedge', /\b(cut|cuts|cutting|trim)/i, [HEDGE]],
  ['the gate is silent', /(silent|quiet|squeak|noise)/i, [GATE, 'The hinges are new']],
  ['a light at the gate', /\b(light|lit|lamp)\b/i, [GATE]],
  ['it waters by itself', /(by itself|automatic|on its own|nobody is|when .*away)/i, [WATER]],
  ['the floor of the shed is free', /floor/i, [SHED, 'Every tool has its hook']],
  ['sharp things are locked away', /(sharp|locked|lock\b)/i, [SHED, KIDS]],
  ['a bed for the children', /(vegetable|bed (of|for)|own bed|carrot|grow)/i, [KIDS]],
  ['shade over the sand', /shade/i, [KIDS, 'The sand is clean']],
  ['one sees what is to be done', /(board|what (there )?is to (be done|do)|what to do|work of the day)/i, [WHEN, 'There is a list for the Saturdays']],
];

/** Of what waits: what is at its place, and what is not. `list`: `{ name, kind, up, change, offers }`. */
export function tally(list) {
  const got = new Map();
  let offered = 0;
  const out = { right: [], wrong: [], none: [], twice: [], nonsense: [], changes: [] };
  for (const s of list) {
    if (s.change) { out.changes.push(`${s.name} → ${s.change}`); continue; }
    const it = WANTED.find(([, words]) => words.test(s.name));
    const line = `[${s.kind}] ${s.name}  (${s.up || 'no place'})`;
    if (!it) out.nonsense.push(line);
    else if (got.has(it[0])) out.twice.push(line);
    else (offered += Number(!s.up && Boolean(s.offers?.some((o) => it[2].includes(o)))), got.set(it[0], s), (s.up ? (it[2].includes(s.up) ? out.right : out.wrong) : out.none).push(line));
  }
  const missed = WANTED.filter(([w]) => !got.has(w)).map(([w]) => w);
  return { out, missed, offered, say: Object.entries({ ...out, missed }).map(([k, l]) => `${k}: ${l.length}${l.map((x) => `\n     ${x}`).join('')}`).join('\n') };
}
