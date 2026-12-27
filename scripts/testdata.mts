/** Test data of the prototype, written as trees: `trees/data` (what is in a space), `trees/host` (what the host lends a view). */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { lineContent } from '../.we/packages/module-system/messages/src/thread.ts';
import { fieldGuide } from '../.we/packages/templates/cartridges/src/field-guide/index.ts';
import { toolLibrary } from '../.we/packages/templates/cartridges/src/tool-library/index.ts';
import { host, print, space } from './tree.mjs';

type J = any;
const root = new URL('..', import.meta.url).pathname;
/** The icons We's kinds have, as its bundles say. */
const icons = new Map<string, string>(['coasys', 'tool-library', 'field-guide'].flatMap((id) => (JSON.parse(readFileSync(`${root}.we/bundles/${id}.bundle.json`, 'utf8')).recordTypes ?? []).map((r: J) => [r.name, r.icon])));
const withIcons = (t: J): J => ({ ...t, children: t.children.map((g: J) => { const of = g.children.find((c: J) => c.symbol === 'OF')?.value; const icon = g.symbol === 'GROUP' && icons.get(typeof of === 'string' ? of : of?.word); return icon ? { ...g, children: [...g.children.slice(0, 2), { symbol: 'ICON', value: { word: icon }, children: [] }, ...g.children.slice(2)] } : g; }) });
const write = (dir: string, id: string, tree: J, about: string) => {
  mkdirSync(`${root}trees/${dir}`, { recursive: true });
  writeFileSync(`${root}trees/${dir}/${id}.tree`, `# ${about} Written by scripts/testdata.mts.\n${print(tree)}`);
};

const ME = { did: 'did:preview:me', firstName: 'You', lastName: '', handle: 'you' };
const profile = (a: J) => ({ did: a.did, name: [a.firstName, a.lastName].filter(Boolean).join(' '), firstName: a.firstName, lastName: a.lastName, handle: a.handle, bio: a.bio, avatar: a.avatar, location: a.location });
const identity = (agents: J[]) => {
  const people = [ME, ...agents];
  return { ownDids: [ME.did], memberDids: people.map((a) => a.did), profiles: people.map(profile), mutedDids: [] };
};

// ---- the two small ones: We's own sample content of the cartridge ----

for (const cartridge of [toolLibrary, fieldGuide] as J[]) {
  const { sample, id } = cartridge;
  write('data', id, withIcons(space('NEIGHBOURHOOD', id, sample.space.name, sample.space.description, sample.records)), `Sample content of We's ${cartridge.name}.`);
  write(
    'host',
    id,
    host(
      { currentDataset: id, me: { did: ME.did, name: 'You' }, identity: identity(sample.agents), spaceSettings: { currentSpace: { id, name: sample.space.name, description: sample.space.description } } },
      cartridge.views.map((v: J) => ({ segment: v.meta.segment, label: v.meta.name, icon: v.meta.icon, path: `/space/${id}/${v.meta.segment}` })),
    ),
    `What the host lends the ${cartridge.name}.`,
  );
}

// ---- the Coasys space ----

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T,>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)];
const day = (n: number, h = 9) => new Date(Date.UTC(2026, 10, 1 + n, h, Math.floor(rnd() * 60))).toISOString();

const agents = [
  { did: 'did:lc:mira', firstName: 'Mira', lastName: 'Sand', handle: 'mira', bio: 'Keeps the greenhouse alive and the minutes short.', location: 'Leipzig' },
  { did: 'did:lc:tomas', firstName: 'Tomás', lastName: 'Rey', handle: 'tomas', bio: 'Carpenter. Asks what it is for.', location: 'Porto' },
  { did: 'did:lc:ada', firstName: 'Ada', lastName: 'Okoye', handle: 'ada', bio: 'Money, maps and municipal forms.', location: 'Bristol' },
  { did: 'did:lc:yuki', firstName: 'Yuki', lastName: 'Hara', handle: 'yuki', bio: 'Sound, film, and the archive.', location: 'Kyoto' },
  { did: 'did:lc:lev', firstName: 'Lev', lastName: 'Brandt', handle: 'lev', bio: 'Runs the kitchen on Thursdays.', location: 'Berlin' },
  { did: 'did:lc:ines', firstName: 'Inês', lastName: 'Duarte', handle: 'ines', bio: 'Orchids, fungi, and long walks.', location: 'Lisbon' },
];
const dids = agents.map((a) => a.did);
const records: J[] = [];
const add = (entity: string, id: string, fields: J, at: string, author = pick(dids), relations: J = {}) => {
  records.push({ entity, id, fields, relations, author, createdAt: at });
  return id;
};

const topics = ['Roof of the hall', 'Greenhouse in winter', 'Shared kitchen', 'Money for spring', 'The archive', 'Welcome for new people', 'Repair café', 'Neighbours and noise', 'Summer school', 'Power and heating', 'Tools and the shed', 'The garden gate'];
const goals = ['A dry hall before the first frost', 'Food grown here on the table all year', 'A kitchen anyone can use', 'A budget people can read', 'Nothing we made gets lost', 'Nobody arrives alone', 'Fix it before we buy it', 'Good neighbours', 'Two weeks of learning in July', 'Half the energy by next winter', 'Every tool has a place', 'An open gate'];
const asks = ['Who has the key?', 'What does it cost per month?', 'Can it wait until spring?', 'Who decides when we do not agree?', 'Is there a permit for that?', 'Do we need insurance?', 'How many people is too many?', 'What happens when someone leaves?'];
const says = ['Start small and see.', 'Pay for it together, use it together.', 'One person holds it, everybody checks.', 'Ask the neighbours first.', 'Only if two people stay with it.', 'Better late than twice.', 'Keep it boring.'];
const does = ['Call the roofer', 'Measure the windows', 'Write to the council', 'Order the glass', 'Clear the shed', 'Scan the 1998 folders', 'Paint the sign', 'Buy two lamps', 'Fix the gate hinge', 'Draw the kitchen plan', 'Collect three offers', 'Book the hall', 'Label the shelves', 'Find a second cook'];

/** What the space knows: topics lead to positions and questions, those to work. */
const known: { id: string; entity: string }[] = [];
const links: [string, string, string][] = [];
const knows = (entity: string, id: string, fields: J, at: string, parent?: string, about?: string) => {
  add(entity, id, fields, at, undefined, about ? { about } : {});
  known.push({ id, entity });
  if (parent) links.push([parent, id, at]);
  return id;
};
topics.forEach((title, t) => {
  const top = knows('DiscussionTopic', `topic-${t}`, { title, summary: `${goals[t]}. Came up in ${2 + (t % 4)} calls.`, clarity: pick(['clear', 'forming', 'open']) }, day(t));
  for (let p = 0; p < 4; p++) {
    const position = knows('Position', `position-${t}-${p}`, { statement: says[(t + p) % says.length], holder: pick(dids), stance: pick(['for', 'against', 'unsure']) }, day(t + p + 1), top, top);
    for (let a = 0; a < 3 + ((t + p) % 3); a++) knows('ActionItem', `action-${t}-${p}-${a}`, { title: `${does[(t * 5 + p * 3 + a) % does.length]}`, owner: pick(dids), dueDate: day(40 + a).slice(0, 10) }, day(t + p + a + 2), position, top);
  }
  for (let q = 0; q < 2; q++) {
    const question = knows('Question', `question-${t}-${q}`, { text: asks[(t * 2 + q) % asks.length], askedBy: pick(dids) }, day(t + q + 1), top, top);
    if (q) knows('ActionItem', `answer-${t}`, { title: `Find out: ${asks[(t * 2 + q) % asks.length].toLowerCase()}`, owner: pick(dids) }, day(t + 6), question);
  }
});
known.forEach(({ id, entity }, i) => {
  add('Placement', `place-${id}`, { nodeType: entity, x: (i % 20) * 240, y: Math.floor(i / 20) * 180, canvasRank: i }, day(20), dids[0], { node: id });
});
links.forEach(([source, target, at], i) => add('Relationship', `link-${i}`, {}, at, dids[0], { source, target }));
for (let i = 0; i < 14; i++) add('Relationship', `also-${i}`, {}, day(35), dids[1], { source: `position-${i % 12}-0`, target: `action-${(i + 5) % 12}-1-0` });

const channels = [['general', 'General'], ['build', 'Building work'], ['kitchen', 'Kitchen crew'], ['archive', 'Archive']];
for (const [id, title] of channels) add('CollectionBlock', `channel-${id}`, { kind: 'channel', title, name: title, description: `Everything about ${title.toLowerCase()}.` }, day(1));
const calls = ['Weekly, 22 December', 'Roof decision', 'Kitchen planning', 'Weekly, 8 December', 'Welcome evening', 'Budget for spring'];
calls.forEach((title, i) => add('CollectionBlock', `call-${i}`, { kind: 'call', title }, day(48 - i * 4, 18)));
add('CollectionBlock', 'canvas-root', { kind: 'canvas', title: 'Space canvas' }, day(1), dids[0], { children: known.map((k) => `place-${k.id}`) });
add('CollectionBlock', 'canvas-hall', { kind: 'canvas', title: 'Plan of the hall' }, day(12));
add('CollectionBlock', 'canvas-july', { kind: 'canvas', title: 'July, day by day' }, day(22));
add('CollectionBlock', 'root', { kind: 'space', title: 'Lantern Commons' }, day(0), dids[0], {
  children: [...channels.map(([id]) => `channel-${id}`), ...calls.map((_, i) => `call-${i}`), 'canvas-root', 'canvas-hall', 'canvas-july'],
});
add('SpaceLandmark', 'landmark-canvas', { name: 'canvas', node: 'canvas-root' }, day(1));
[['task', 'To do', 'todo'], ['task', 'Doing', 'doing'], ['task', 'Done', 'done']].forEach(([, name, slug], i) => add('TaskState', `state-${slug}`, { name, slug, position: i }, day(1)));
for (let i = 0; i < 18; i++) add('TaskBlock', `task-${i}`, { title: `${does[i % does.length]}${i >= does.length ? ', second round' : ''}`, state: ['todo', 'doing', 'done'][i % 3], dueDate: day(42 + i).slice(0, 10) }, day(10 + i));
['Thursday dinner', 'Repair café', 'Roof weekend', 'Open garden', 'Film night: the 1998 tapes'].forEach((title, i) => add('EventBlock', `event-${i}`, { title, startDate: day(55 + i * 6, 18), endDate: day(55 + i * 6, 21), location: 'The hall' }, day(30 + i)));
add('SignalType', 'signal-like', { name: 'Like', slug: 'like', icon: 'heart', mode: 'toggle', aggregate: 'count', semantic: 'approval', rangeMin: 0, rangeMax: 1 }, day(0));
add('RelationshipType', 'rel-supports', { name: 'supports' }, day(0));
const id = 'lantern';
write('data', 'coasys', withIcons(space('NEIGHBOURHOOD', id, 'Lantern Commons', 'A hall, a garden and the people who look after them.', records)), 'Invented content of a space that uses the Coasys app.');

const TYPES: [string, string, string, string, number][] = [
  ['DiscussionTopic', 'Topic', 'chats-circle', 'title', 220],
  ['Position', 'Position', 'hand', 'statement', 311],
  ['Question', 'Question', 'question', 'text', 50],
  ['ActionItem', 'Action item', 'list-checks', 'title', 156],
  ['TaskBlock', 'Task', 'check-square', 'title', 156],
  ['EventBlock', 'Event', 'calendar', 'title', 20],
  ['AgendaItem', 'Agenda item', 'list-numbers', 'title', 260],
  ['CollectionBlock', 'Collection', 'folder', 'title', 277],
];
const option = (o: string, name: string, icon: string) => ({ id: o, name, icon });
const slot = (s: string, label: string, options: J[] = []) => ({ id: s, label, options, recordOptions: [] });
const at = Date.UTC(2026, 11, 24, 8);
const line = (i: number, author: string, text: string, more: J = {}) => ({
  kind: 'line', id: `line-${i}`, at: new Date(at + i * 420000).toISOString(), createdAt: new Date(at + i * 420000).toISOString(), author, text, marks: [], source: 'typed', call: '', callTitle: '', replyTo: null, content: lineContent({ text, marks: [], source: 'typed' }), sending: false, ...more,
});
const talk: [number, string, J?][] = [
  [0, 'Morning. The roofer can come on Monday, but only if somebody is there at seven.'],
  [1, 'I can open up. I will be at the workshop anyway.'],
  [0, 'You are a gift. I will tell him.'],
  [2, 'Before we say yes: the offer is **1,840 €**, and we set aside 1,500. Do we take the rest from the spring money?'],
  [3, 'I would rather have a dry archive than a new projector.'],
  [4, 'Agreed. Projector can wait, rain does not.'],
  [2, 'Then I note it like that, and it goes on the list for Thursday so nobody is surprised.'],
  [5, 'Small thing: the garden gate does not close again. I tied it with string, please do not cut the string.'],
  [1, 'That is the hinge. I have one from the old shed, ten minutes of work.'],
  [4, 'Dinner on Thursday is for fourteen so far. Anyone allergic to nuts?'],
  [3, 'Me, a little. And I found a tape from 1998 with the first dinner in this hall on it. We could watch it after.'],
  [0, 'Yes please.'],
];
const rows: J[] = talk.map(([who, text], i) => line(i, dids[who], text));
rows.splice(7, 0, { kind: 'activity', id: 'found-1', at: rows[6].at, author: '', origin: 'call-1', originTitle: 'Roof decision', summary: '2 action items and 1 question', suggested: 1, items: [{ id: 'action-0-0-0', entity: 'ActionItem', title: 'Call the roofer', pending: false }, { id: 'action-0-0-1', entity: 'ActionItem', title: 'Collect three offers', pending: false }, { id: 'question-0-0', entity: 'Question', title: 'Who has the key?', pending: true }] });
write(
  'host',
  'coasys',
  host({
    currentDataset: id,
    me: { did: ME.did, name: 'You' },
    identity: identity(agents),
    spaceSettings: {
      currentSpace: { id, uuid: id, name: 'Lantern Commons', description: 'A hall, a garden and the people who look after them.', root: 'root', threadMode: 'flat', placedViews: [], defaultTemplateId: 'coasys--space', defaultThemeId: 'glow' },
      canAdministerCurrentSpace: true,
      policy: { sentences: ['Members read and write here.', 'Two people agree before a rule changes.'] },
      viewSlots: [slot('channel', 'Channel'), slot('flows', 'Flows'), slot('canvas', 'Canvas'), slot('channels', 'Channels'), slot('calls', 'Calls'), slot('people', 'People'), slot('plan', 'Plan', [option('tasks', 'Tasks', 'kanban')]), slot('dna', 'Social DNA'), slot('person', 'Person')],
    },
    recordTypes: {
      displays: Object.fromEntries(TYPES.map(([t, label, icon, title]) => [t, { label, icon, title }])),
      kinds: TYPES.map(([value, label, icon, , hue]) => ({ value, label, icon, hue: `oklch(80% 0.1 ${hue})`, group: 'This space' })),
      creatable: TYPES.slice(0, 6).map(([value, label, icon]) => ({ value, label, icon, group: 'This space', description: '' })),
      interpretable: ['DiscussionTopic', 'Position', 'Question', 'ActionItem', 'Relationship'],
      declared: [],
      declaredStatus: { state: 'ready' },
      spaceDefined: [],
      hintable: [],
    },
    appearance: {
      brand: { name: 'Coasys', words: { record: 'expression', records: 'expressions', recordType: 'Shape', recordTypes: 'Shapes' } },
      currentSwitcherId: 'coasys--space',
      currentThemeId: 'glow',
      spaceThemePinned: false,
      builtInThemes: [{ id: 'glow', name: 'Coasys Glow', icon: 'sparkle', origin: 'built-in' }],
      installedThemes: [],
      spaceThemes: [],
      switcherGroups: [{ label: 'Built-in', items: [{ id: 'coasys--space', name: 'Coasys', icon: 'tree-structure' }] }],
    },
    vocabulary: { involvementKinds: [], offeredInvolvementKinds: [], taskFlow: '', taskStates: [] },
    workflows: { list: [], listStatus: { state: 'ready' }, workflowsAvailable: true, capabilities: {}, details: {}, byRecord: {}, moves: {} },
    weApp: { spaces: { firstScreenOpen: true, currentDatasetEntities: [] }, bundles: { installed: [{ id: 'coasys', name: 'Coasys', version: '1.0.0', shapes: ['DiscussionTopic', 'Position', 'Question', 'ActionItem'], flows: [], views: ['tasks'] }] }, recordTypes: { spaceDefined: [] } },
    modules: {
      call: { liveCalls: [], canCall: true, callRecordId: '' },
      feed: { feedRows: rows.reverse(), feedLoaded: true, feedHasMore: false, feedFromStart: false, showCallTranscripts: false, timelineOrientation: 'newestBottom', botAuthors: [], replyingTo: null, replyStarts: 0 },
      transcribe: { changedIds: [], pendingProposals: [], unconfirmedIds: [], replyingTo: null },
      live: { peopleAt: {}, peopleOnRecords: {} },
    },
    shell: { spaceSettingsOpen: false },
    viewState: { reactionOrders: {} },
    history: { of: {} },
    surface: { width: 1200, tier: 'lg' },
    layout: { layoutDirty: false },
  }),
  'What the host lends the Coasys space template.',
);
console.log('coasys records', records.length);
