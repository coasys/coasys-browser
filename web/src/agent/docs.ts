/**
 * What an agent has to know to write a view, as documents that are read one at a time: `views`, `components`, and what stands below
 * them. A node of AD4M serves them over MCP (`get_documentation`). They are made here, out of the same descriptions the page and its
 * own agent use, and carried by AD4M as a file (`scripts/agent-docs.mjs`).
 */
import { VIEW, VIEW_SHAPE } from '../ad4m/kinds';
import { list as coasys } from '../components/libraries/coasys.list';
import { html } from '../components/libraries/html';
import { list as we, shared, WITHHELD } from '../components/libraries/we.list';
import type { Description, Property } from '../components/registry';
import { SCALES } from '../components/words';
import { MOST, PLACES } from '../dna/dna';
import { NATIVE, placed } from '../engine/safe';
import { FORM, wordsOf } from './form';

/** The files the documents quote: the words of the engine, the functions of an expression, and whole examples. */
export interface Quoted { grammar: string; functions: string[]; books: string; loans: string; card: string }

const see = (topic: string): string => `get_documentation(topic="${topic}")`;
const property = (p: Property): string => `- ${p.name}: ${p.choices ? `${p.choices.join(' | ')}${p.open ? ` (or another ${p.type.replace(/^string or /, '')})` : ''}` : p.type}`;
const code = (text: string): string => `\`\`\`\n${text.trimEnd()}\n\`\`\``;
/** The pictures and sounds of the examples are the page's own: written out they are long, and nobody else has them. */
const example = (d: Description): string => d.example.replace(/data:image\/svg\+xml,[^"]*/g, 'https://example.org/picture.jpg').replaceAll('/examples/tone.wav', 'https://example.org/sound.mp3').replaceAll('/mark.svg', 'https://example.org/picture.svg');

/** What the question of a part says that lies over the page. */
const OPENS = /over this page|at the side of this page|beside its buttons/;

function partPage(prefix: string, d: Description): string {
  const withheld = WITHHELD[d.name] ?? [];
  const properties = d.properties.filter((p) => !withheld.includes(p.name));
  if (d.trusted) return `# ${prefix}:${d.name}\n\n${d.about}\n\nOnly the views that come with the browser may use it. ${d.why} In a view of a space a sentence stands in its place.`;
  const slots = d.slots.filter((s) => !withheld.includes(s));
  return [
    `# ${prefix}:${d.name}`, d.about,
    ...(d.asks ? [`Before it is shown the browser asks the person: “${d.asks}” The person may say no, and a sentence stands in its place then: let nothing depend on it. ${OPENS.test(d.asks) ? 'It opens only right after a press in the view, in a sheet of the browser that can always be closed.' : ''}`.trim()] : []), ...(d.needs ? [`Needs: ${d.needs}`] : []),
    ...(properties.length ? [`Properties:\n${properties.map(property).join('\n')}`] : []),
    ...(d.design ? [`It takes the properties for place and look too: ${see('components/look')}.`] : []),
    `Events: ${[...new Set(['click', ...d.events])].join(', ')}.${slots.length ? ` Slots: ${slots.join(', ')}.` : ''}`,
    `Example:\n${code(example(d))}`,
  ].join('\n\n');
}
/** The part that has to stand around this one, so that both are read together. */
const around = (d: Description): string | undefined => /^The part (\S+) around it/.exec(d.needs ?? '')?.[1];
function families(list: Description[]): Description[][] {
  const top = (d: Description): Description => { const up = list.find((x) => x.name === around(d)); return up ? top(up) : d; };
  return list.filter((d) => top(d) === d).map((d) => list.filter((x) => top(x) === d).sort((a, b) => Number(b === d) - Number(a === d)));
}
const LIBRARIES: [prefix: string, list: Description[]][] = [['we', we], ['coasys', coasys]];

function views({ books }: Quoted, from: string): string {
  return `# Writing a view for the Coasys Browser

A view says how things of one class are drawn in the Coasys Browser. It is a tree, written as text. It has no code: it names components, loops, conditions, expressions, what it asks for, and what a press sends. It is a record in the space it is for, so everybody in that space gets it.

## The form

Children stand below their node, indented by two spaces, or in ( … ) on its line with commas between them. FORMAT is 1. FOR is the class it shows, by its name in describe_perspective. USES gives a library a prefix.

${code(books)}

${FORM.map((l) => `- ${l}`).join('\n')}

More: ${see('views/examples')} (rows, a form, a switch, a small card), ${see('views/words')} (every word and function), ${see('components')} (what it can be made of).

## The rules

- Only the components in ${see('components')}, and only the properties described there. There is no script, no CSS file and no other HTML.
- Only classes and properties the space has. The browser draws a wrong name as nothing, and says no word about it: read describe_perspective first.
- At most ${MOST.text.toLocaleString('en-GB')} letters and ${MOST.nodes.toLocaleString('en-GB')} nodes. Not FOR ${PLACES.filter((p) => p !== '*').join(', ')} or *: these are the browser's own.
- Pictures come from https addresses.

## Putting it into a space

1. describe_perspective. If there is no class View with the class_uri ${VIEW}, register it: add_model(class_name="View", shacl_json=…) with the JSON of ${see('views/class')}, as it is.
2. instance_create(class_name="View", properties={"name": "Books on a shelf", "whatFor": "one sentence", "key": "books-on-a-shelf", "version": 1, "draft": true, "madeWith": "your model", "body": "<the whole text>"}). No parent.
3. To change it, never update the record. Create another one with the same key, the next version and the whole new text. instance_query(class_name="View") shows what is there; of one key the highest version counts. To take it away, create the next version with "gone": true and no body.

With "draft": true it is a proposal: nobody sees it drawn until a person looks at it on the DNA page of the space and puts it in. Without draft it is drawn for everybody in the space at once. So write a draft, unless the person you work for told you to put it in.

The node does not check the text. A view that can not be read is left out, and only the page of the space says why. Read yours once more against the form before you write it.

## How the browser treats it

A view from a space is never trusted. The browser checks it, and leaves out what it may not have. It sends nothing by itself: when somebody presses a button, the browser asks that person in its own words first. A view of the person's own comes before the space's, and that before the browser's.

${from}`;
}

const examples = ({ loans, card }: Quoted): string => `# Examples of views

Rows, a form and a switch:

${code(loans)}

A small card for one thing. A FRAGMENT has SIZE small (a card on a level) or large (one is in the thing), and is put into a space like a VIEW. The thing is it: <it/title> is its name, <it/at> its address, <it/state> where it is in its flow, and <it/fields/…> its fields, all as text:

${code(card.replace(/^#.*\n/gm, ''))}`;

const words = ({ grammar, functions }: Quoted): string => `# The words of a view

All words of the text form, with what is not said by the word itself. For what most views need, get_documentation(topic="views") is enough.

${wordsOf(grammar).replace(/^# /gm, '## ')}

## Functions in an expression

${functions.join(', ')}

Those over a list take it first: count(local.books). filter, map, find, exists and all can also stand after it with a name for each item: local.books.filter(b, b.title != "").`;

const shapeOfView = (): string => `# The class View

What add_model takes as shacl_json, with class_name "View". Use it as it is: the browser finds views by these addresses. A space that has a view has it already. Do not register it there again: a class is written whole, and a newer browser may have given it more properties.

${code(JSON.stringify(VIEW_SHAPE))}`;

function index(from: string): string {
  const open = (list: Description[]) => families(list).filter(([d]) => !d!.trusted);
  const lines = LIBRARIES.map(([prefix, list]) => `With USES ( PREFIX ${prefix}, ADDRESS builtin:${prefix} ):\n${open(list).map(([d, ...more]) => `- ${prefix}:${d!.name}${more.length ? ` (with ${more.map((x) => x.name).join(', ')})` : ''}${d!.asks ? ' (the person is asked)' : ''}: ${d!.about}`).join('\n')}`);
  const shut = LIBRARIES.flatMap(([prefix, list]) => list.filter((d) => d.trusted).map((d) => `${prefix}:${d.name}`));
  return `# Components of a view

Look one up before you use it, by its name: ${see('components/we:button')}. Place and look, which nearly all take: ${see('components/look')}. A property is PROP ( NAME variant, VALUE "soft" ), an event ON ( EVENT change, DO ( … ) ) with what it says in <event>: <event/detail> of a small part like we:input, <event> itself of one with a big first letter like we:Select, and a child goes into a slot with SLOT start. A property that is not described is left out.

${lines.join('\n\n')}

With USES ( PREFIX html, ADDRESS builtin:html ), plain and without a look (${see('components/html')}): ${html.list().map((d) => d.name).join(', ')}.

Where it says that the person is asked, the browser does so before the part is shown, and the person may say no. Use these only where nothing else will do.

Only for views that come with the browser: ${shut.join(', ')}.

${from}`;
}

/** Those that take the same are said together, and of the words only those a view from a space may say. */
function look(): string {
  const by = new Map<string, string[]>();
  for (const p of shared) {
    const choices = p.choices?.filter((c) => placed(p.name, c));
    const said = property({ ...p, name: '', choices: choices?.length ? choices : undefined }).replace(/^- : /, '');
    by.set(said, [...(by.get(said) ?? []), p.name]);
  }
  return `# Place and look

Nearly every part of we takes these. ${SCALES}

${[...by].map(([said, names]) => `- ${names.join(', ')}: ${said}`).join('\n')}

A view stays in its own frame: position is never fixed, and zIndex is a number up to 10.`;
}

const htmlPage = (): string => `# HTML elements

${html.list().map((d) => `- html:${d.name}: ${d.about}`).join('\n')}

They take ${[...NATIVE].join(', ')}, and names with data- or aria-. No class and no id. styles is an OBJECT of CSS properties, for one element.

Example:
${code('html:a ( PROP ( NAME href, VALUE "https://example.org" ), TEXT "A page" )')}`;

/** All documents, in the order they are read, each with its topics: a part that stands in another one has its page with that one. `commit`: of this repository. */
export function documents(quoted: Quoted, commit: string): [topics: string[], text: string][] {
  const from = `(From coasys-browser ${commit.slice(0, 9)}. A browser of another version can have a few parts more or less; for one it does not have it draws a sentence.)`;
  return [
    [['views'], views(quoted, from)], [['views/examples'], examples(quoted)], [['views/words'], words(quoted)], [['views/class'], shapeOfView()],
    [['components'], index(from)], [['components/look'], look()], [['components/html'], htmlPage()],
    ...LIBRARIES.flatMap(([prefix, list]) => families(list).map((family): [string[], string] => [family.map((d) => `components/${prefix}:${d.name}`), family.map((d) => partPage(prefix, d)).join('\n\n')])),
  ];
}
