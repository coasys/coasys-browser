/**
 * A kind of thing out of a sentence: the model of the node writes a `SHAPE`, it is read and checked here, and what comes out is what
 * the form for a kind begins with. Nothing is sent to the place: the person looks at it, changes it, and adds it or not.
 *
 * It is a session like those of the agent (`node/sessions.ts`), so it may read this one space and write nothing. It is taken away again.
 */
import { type ShapeChange, shapeChange } from '../dna/dna';
import type { Draft } from '../dna/dna-form';
import type { Shape } from '../kinds/shapes';
import { part, textOf, type Tree } from '../engine/tree';
import type { Agents, Turn } from './port';
import { proposals } from './words';

/** So long somebody waits at most, and so often a text that can not be read is sent back. */
const LONG = 120_000;
const ROUNDS = 2;

const HOW = `Somebody describes a kind of thing a group wants to keep in its shared space. Write that kind down as one SHAPE and nothing else.
Do not use tools. No explanation. Answer with exactly this form, in one fence:

\`\`\`shape
SHAPE
  NAME Tool
  LABEL "tool"
  ICON wrench
  COLOUR 45
  WHAT_FOR "A thing somebody owns and would lend to others"
  PROPERTY ( NAME title, TYPE string, REQUIRED, WHAT_FOR "what it is called" )
  PROPERTY ( NAME price, TYPE number, WHAT_FOR "what it cost" )
  PROPERTY ( NAME back, TYPE time, WHAT_FOR "when it is returned" )
\`\`\`

NAME of the SHAPE is one word that begins with a big letter; NAME of a PROPERTY is one word that begins with a small one.
TYPE is string, number, boolean, time or picture. ICON is the name of a Phosphor icon. COLOUR is a number from 0 to 360.
WHAT_FOR of the SHAPE says in one sentence when somebody means such a thing. The first PROPERTY is what one of them is called.
Two to seven PROPERTY lines, only those the description asks for. Use the language of the description for LABEL and WHAT_FOR.`;

/** What an answer says, as the beginning of a form, or why it says nothing. */
export function draftOf(reply: string, read: (text: string) => Tree, kinds: Map<string, Shape>): Draft | string {
  const one = proposals(reply).list.find((p) => p.kind === 'shape');
  if (!one) return 'There is no SHAPE in the answer';
  let t: Tree;
  try { t = read(one.text); } catch (e) { return e instanceof Error ? e.message : String(e); }
  if (t[0] !== 'SHAPE') return 'It has to begin with SHAPE';
  // A link to a kind that is not here can not be: the rest can.
  const fields = t[3].filter((c) => c[0] === 'PROPERTY' || (c[0] === 'RELATION' && kinds.has(textOf(c, 'SHAPE') ?? '')));
  const clean: Tree = ['SHAPE', null, false, [...t[3].filter((c) => c[0] !== 'PROPERTY' && c[0] !== 'RELATION'), ...fields]];
  // Whether it is here already is said in the form, where another name can be given.
  const name = textOf(clean, 'NAME') ?? '';
  const c = shapeChange(clean, new Map([...kinds].filter(([k]) => k !== name)));
  if (typeof c === 'string') return c;
  return begun(clean, c);
}
const begun = (t: Tree, c: ShapeChange): Draft => {
  const colour = part(t, 'COLOUR')?.[1];
  return {
    kind: c.label || c.name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(), whatFor: c.whatFor, icon: c.icon, ...(typeof colour === 'number' ? { colour } : {}),
    fields: c.add.map((f) => ({ name: f.name, type: f.type === 'ref' ? `>${f.of}` : f.type, why: f.whatFor, ...(f.options.length ? { options: f.options } : {}) })),
  };
};
/** The form for a kind, begun with a `SHAPE` that was looked at already. */
export function draftIn(t: Tree): Draft | undefined {
  const led = t[3].filter((c) => c[0] === 'RELATION').map((c) => textOf(c, 'SHAPE') ?? '');
  const c = shapeChange(t, new Map(led.map((k) => [k, { name: k, cls: k, parents: [], abstract: false, properties: [] }])));
  return typeof c === 'string' ? undefined : begun(t, c);
}

const wait = (ms: number, stop: AbortSignal): Promise<void> => new Promise((ok) => { const t = setTimeout(ok, ms); stop.addEventListener('abort', () => (clearTimeout(t), ok()), { once: true }); });
export async function sketch(port: Agents, space: string, sentence: string, read: (text: string) => Tree, kinds: Map<string, Shape>, stop: AbortSignal, every = 500): Promise<Draft | string> {
  const talk = await port.start(space, 'A kind of thing');
  try {
    const until = Date.now() + LONG;
    const here = [...kinds.keys()].filter((k) => !k.includes('://')).slice(0, 40).join(', ');
    let say = `${HOW}\n${here ? `Kinds that are here already, for RELATION ( NAME part, SHAPE <kind> ): ${here}.\n` : ''}\nThe description:\n${sentence.slice(0, 2000)}`;
    let why = '';
    for (let round = 0; round <= ROUNDS; round++) {
      const before = (await port.turns(talk.id)).filter((t) => t.who === 'agent').length;
      await port.send(talk.id, say);
      let last: Turn | undefined;
      while (!stop.aborted && Date.now() < until) {
        last = (await port.turns(talk.id)).filter((t) => t.who === 'agent').slice(before).at(-1);
        if (last && last.state !== 'running') break;
        await wait(every, stop);
      }
      if (stop.aborted) return 'Stopped';
      if (!last || last.state === 'running') return 'The model took longer than two minutes. Try it with fewer words, or make the kind by hand';
      if (last.state !== 'done') return `The model of your node could not answer${last.why ? `: ${last.why}` : ''}`;
      const out = draftOf(last.text, read, kinds);
      if (typeof out !== 'string') return out;
      why = out;
      say = `That can not be read: ${out}. Answer with the whole corrected SHAPE in one fence, and nothing else.`;
    }
    console.info('a kind from a sentence:', why);
    return 'The model wrote nothing that can be read as a kind. Say it in other words, or make the kind by hand';
  } finally {
    await port.stop(talk.id).catch(() => {});
    await port.remove(talk.id).catch((e: Error) => console.warn('a session', e.message));
  }
}
