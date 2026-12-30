/**
 * WE's parts, as a view can use them: what each is, what it takes, whether a view from a space may have it, and an example. What a part
 * takes is made from WE's packages (`we.parts.json`, by `scripts/describe-parts.mjs`). The sentences and the verdicts are ours.
 *
 * Only words: nothing of WE is imported here, so the agent and the tests can read it too.
 */
import type { Description, Property } from '../registry';
import { it, on, opens, slot, text } from '../say';
import made from './we.parts.json';

interface Made { kind: string; props?: Property[]; events?: string[]; slots?: string[]; design?: boolean }
const parts = made.parts as Record<string, Made>;

/** What is wrong with it in the hands of somebody else. Then only views that come with the browser may use it. */
export const TRUSTED: Record<string, string> = {
  iframe: 'It loads a page of somebody else.',
  modal: 'It lies over the whole browser.',
  drawer: 'It lies over the whole browser.',
  popover: 'It can open by itself over the whole browser.',
  ImageLightbox: 'It lies over the whole browser.',
  ToastContainer: 'It stands over the browser, where the browser itself says something.',
  EditableImage: 'It opens a window over the browser, and fetches its picture itself.',
  AudioVisualiser: 'It fetches its sound itself, and that can be asked of this machine too.',
  CaptureBar: 'It can open the camera.',
  CapturePad: 'It can open the camera.',
  RecordForm: 'What is written in it would go into the place without a question.',
  'location-picker': 'It asks a server for the map and tells it which place was pressed.',
};
/** What a view from a space can not say, for that part would be over the browser with nobody pressing anything, or be dressed as a piece of it. */
export const WITHHELD: Record<string, string[]> = { tooltip: ['open', 'styles', 'style'], BlockRenderer: ['rootClass'] };
/** They draw what somebody wrote as HTML: that stays in their own box. */
export const HOLDS = ['html', 'markdown'];
const NEEDS: Record<string, string> = {
  RecordForm: 'A browser that draws forms for it. This one has its own, so there is only a sentence in its place.',
  ToastContainer: 'Somebody who sends messages to it. Without one it draws nothing.',
  tab: 'The part tabs around it.', 'table-row': 'The part table around it.', 'table-cell': 'The part table-row around it.', 'tree-item': 'The part tree around it.', 'menu-item': 'The part menu around it.', 'menu-group': 'The part menu around it.',
};

const uri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const PICTURE = uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#3b6ea5"/><circle cx="230" cy="60" r="28" fill="#f6d365"/><path d="M0 200L110 90L190 160L250 110L320 170V200Z" fill="#234"/></svg>');
/** Half a second that swells and fades, so that there is something to draw. */
const TONE = '/examples/tone.wav';
const FRUIT = [{ label: 'Apple', value: 'apple' }, { label: 'Pear', value: 'pear' }, { label: 'Plum', value: 'plum' }];
const box = (words: string, props = {}, ...more: string[]) => it('we:Card', { bg: 'surface-sunken', p: '300', ...props }, ...more, it('we:text', {}, text(words)));
/** A few draw into the next box around them that has a place of its own. */
const around = (kid: string, height = '110px') => it('we:Row', { position: 'relative', height, width: '100%', overflow: 'hidden' }, kid);
const row = (...kids: string[]) => it('we:Row', { gap: '300', ay: 'center', wrap: true }, ...kids);

/** One sentence and an example for each. A part of WE without them is not offered (`web/test/components.test.ts` says which). */
const SAID: Record<string, [string, string]> = {
  // Words and pictures
  text: ['Words, in one of the sizes of the theme.', it('we:Column', { gap: '200' }, it('we:text', { variant: 'heading-md' }, text('A heading')), it('we:text', {}, text('Words as they are read.')), it('we:text', { variant: 'footnote', color: 'text-muted' }, text('A note under them')))],
  icon: ['A drawing from the set of Phosphor, by its name.', row(it('we:icon', { name: 'leaf' }), it('we:icon', { name: 'heart', weight: 'fill', color: 'danger-text' }), it('we:icon', { name: 'house', size: 'lg' }))],
  'icon-tile': ['An icon on a small coloured tile.', row(it('we:icon-tile', { name: 'leaf', tone: 'success' }))],
  'animated-icon': ['A small drawing that moves, for something that happens now.', row(it('we:animated-icon', { name: 'spinner' }), it('we:animated-icon', { name: 'live' }), it('we:animated-icon', { name: 'typing' }))],
  image: ['A picture from an address.', it('we:image', { src: PICTURE, alt: 'A hill', width: '200px', aspectRatio: '16/10', r: '300' })],
  avatar: ['The face of somebody: a picture, letters, or a pattern from an id.', row(it('we:avatar', { initials: 'MK', hash: 'did:1' }), it('we:avatar', { hash: 'did:2' }), it('we:avatar', { image: PICTURE }))],
  badge: ['A word or a number on a small ground, for a state.', row(it('we:badge', {}, text('new')), it('we:badge', { tone: 'success' }, text('done')), it('we:badge', { variant: 'solid', tone: 'danger' }, text('3')))],
  tag: ['A word one can take away again.', row(it('we:tag', { dismissible: true }, text('garden')))],
  blockquote: ['What somebody else said.', it('we:blockquote', {}, text('We meet at seven.'))],
  code: ['Words of a machine, in a line or as a block.', it('we:code', { block: true }, text('git status'))],
  markdown: ['Text with the signs of Markdown, drawn.', it('we:markdown', { content: '**Bring** a ladder, and\n\n- a rope\n- two hands' })],
  html: ['A piece of HTML, cleaned of all that could run.', it('we:html', { content: '<p>With <strong>weight</strong> and a <a href="https://coasys.org">link</a>.</p>' })],
  number: ['A number, whole or shortened.', row(it('we:number', { value: 1204 }), it('we:number', { value: 1500000, shorten: true }))],
  timestamp: ['A time, as a date or as how long ago, that keeps itself right.', row(it('we:timestamp', { value: '2026-12-01T18:00:00Z' }), it('we:timestamp', { value: '2026-12-01T18:00:00Z', relative: true }))],
  typewriter: ['A line whose end types itself, one phrase after the other.', it('we:typewriter', { text: 'We are building', phrases: ['a garden', 'a hall'] })],
  link: ['Words that lead to an address.', it('we:link', { href: 'https://coasys.org', target: '_blank' }, text('coasys.org'))],
  divider: ['A line between two things.', it('we:divider')],
  shape: ['A drawing made of paths, circles and rectangles.', it('we:shape', { viewBox: '0 0 100 100', width: '56px', height: '56px', color: 'accent-text', label: 'A sun', marks: [{ cx: 50, cy: 50, r: 24, fill: 'currentColor' }, { d: 'M50 4 V18 M50 82 V96 M4 50 H18 M82 50 H96', stroke: 'currentColor', strokeWidth: 6 }] })],
  field: ['A quiet drawing behind something: lines in the colour of the theme.', around(it('we:field', { pattern: 'network', height: '100%', width: '100%' }))],
  'network-field': ['A quiet net of points and lines behind something.', around(it('we:network-field', { height: '100%', width: '100%' }))],
  skeleton: ['A grey place for what has not come yet.', it('we:skeleton', { width: '220px', height: '20px' })],
  'progress-bar': ['How much of something is done.', it('we:progress-bar', { value: 40, max: 100, label: 'Done' })],
  alert: ['A sentence that has to be seen.', it('we:alert', { tone: 'warning', icon: 'warning' }, text('The hall is closed on Monday.'))],
  'live-cursor': ['The pointer of somebody else, with the name.', around(it('we:live-cursor', { name: 'Maya', hash: 'did:1' }), '48px')],
  // Sound and film
  audio: ['A player for a sound.', it('we:audio', { src: TONE, controls: true })],
  video: ['A player for a film.', it('we:video', { poster: PICTURE, controls: true, width: '240px', height: '150px', fit: 'cover' })],
  iframe: ['The page of somebody else in a frame: a film of YouTube or Vimeo. The policy of the page lets in no others.', opens('Show a film of YouTube', () => it('we:iframe', { src: 'https://www.youtube.com/embed/M7lc1UVf-VE', title: 'A film', width: '320px', height: '180px' }))],
  // To press, to write in, to choose
  button: ['Something to press.', row(it('we:button', { variant: 'solid' }, text('Do it')), it('we:button', { variant: 'soft' }, text('Later')), it('we:button', { variant: 'ghost', square: true, label: 'More' }, it('we:icon', { name: 'dots-three' })))],
  input: ['One line to write in.', it('we:input', { placeholder: 'Name', label: 'Name' }, it('we:icon', { name: 'user' }, slot('start')))],
  textarea: ['Several lines to write in.', it('we:textarea', { placeholder: 'What happened?', label: 'What happened', rows: 3, autoGrow: true })],
  'number-input': ['A number to write, or to count up and down.', it('we:number-input', { value: 3, min: 0, max: 10, label: 'How many' })],
  checkbox: ['Yes or no, one of several that go together.', it('we:checkbox', { checked: true }, text('I bring something'))],
  radio: ['One of several, and only one.', row(it('we:radio', { name: 'day', value: 'mo', checked: true }, text('Monday')), it('we:radio', { name: 'day', value: 'tu' }, text('Tuesday')))],
  switch: ['On or off, at once.', row(it('we:switch', { checked: true, label: 'Tell me' }), it('we:text', {}, text('Tell me')))],
  slider: ['A number on a line between two ends.', it('we:slider', { value: 40, min: 0, max: 100, label: 'How sure', showValue: true })],
  select: ['One of a list that opens.', it('we:select', { options: FRUIT, value: 'pear', label: 'Fruit' })],
  'date-picker': ['A day out of a calendar, and a time with it.', it('we:date-picker', { value: '2026-12-31', label: 'When' })],
  'color-picker': ['A colour, from the theme or by hand.', it('we:color-picker', { value: '#3b6ea5' })],
  'icon-picker': ['An icon out of all there are.', it('we:icon-picker', { value: 'leaf', label: 'Icon' })],
  'location-picker': ['A place on the map of the world.', it('we:location-picker', { placeholder: 'Where is it?' })],
  'file-upload': ['A place to drop files, or to look for them.', it('we:file-upload', { accept: 'image/*' })],
  'form-field': ['A name, a sentence and what is wrong, around something to fill in.', it('we:form-field', { label: 'Title', description: 'What people see first' }, it('we:input', { placeholder: 'Title' }))],
  pagination: ['The pages of something long.', it('we:pagination', { page: 2, total: 9 })],
  // Lists and trees
  menu: ['A list of things to do.', it('we:menu', { width: '220px' }, it('we:menu-item', {}, it('we:icon', { name: 'pencil' }, slot('start')), text('Edit')), it('we:menu-item', { tone: 'danger' }, text('Delete')))],
  'menu-item': ['One thing to do in a menu.', it('we:menu', { width: '220px' }, it('we:menu-item', { selected: true }, text('By name')))],
  'menu-group': ['Several things of a menu under one heading, that can be folded.', it('we:menu', { width: '220px' }, it('we:menu-group', { open: true, collapsible: true }, it('we:text', { variant: 'overline' }, slot('start'), text('Sort')), it('we:menu-item', {}, text('By name')), it('we:menu-item', {}, text('By time'))))],
  tabs: ['Several pages in one place, and which one is open.', it('we:tabs', { selectedKey: 'a' }, it('we:tab', { key: 'a', label: 'Plan' }), it('we:tab', { key: 'b', label: 'People' }))],
  tab: ['The name of one page in tabs.', it('we:tabs', { selectedKey: 'b' }, it('we:tab', { key: 'b', label: 'People' }))],
  table: ['Rows and columns.', it('we:table', { label: 'Loans', columns: ['140px', '80px'] }, it('we:table-row', { variant: 'header' }, it('we:table-cell', {}, text('Thing')), it('we:table-cell', { numeric: true }, text('Days'))), it('we:table-row', {}, it('we:table-cell', {}, text('Ladder')), it('we:table-cell', { numeric: true }, text('4'))))],
  'table-row': ['One row of a table.', it('we:table', { label: 'One row' }, it('we:table-row', { selected: true }, it('we:table-cell', {}, text('Drill')), it('we:table-cell', {}, text('at Joe'))))],
  'table-cell': ['One field in a row of a table.', it('we:table', { label: 'One field' }, it('we:table-row', {}, it('we:table-cell', {}, text('Saw'))))],
  tree: ['Things that have others under them.', it('we:tree', { label: 'Plan' }, it('we:tree-item', { value: 'a', label: 'Hall', open: true, expandable: true }, it('we:tree-item', { value: 'b', label: 'Roof' }, slot('children'), text('Roof')), text('Hall')))],
  'tree-item': ['One row of a tree, and those under it.', it('we:tree', { label: 'One row' }, it('we:tree-item', { value: 'a', label: 'Garden' }, text('Garden')))],
  sortable: ['Things one can take and put in another order.', it('we:sortable', { direction: 'horizontal', gap: '200', zone: 'example' }, box('First', { 'data-id': 'a' }), box('Second', { 'data-id': 'b' }))],
  draggable: ['Something one can take and carry elsewhere.', it('we:draggable', { entity: 'Example', recordId: 'a', label: 'Ladder' }, box('Take me'))],
  'drop-zone': ['A place where something that is carried can be put down.', it('we:drop-zone', { accepts: 'Example', hint: 'Put it here' }, box('Put it here'))],
  'move-handle': ['Something to take hold of, that says how far it was moved.', it('we:move-handle', { label: 'Move', width: '40px', height: '24px' }, it('we:icon', { name: 'dots-six' }))],
  'resize-handle': ['An edge to take hold of, that says how far it was pulled.', it('we:Row', { height: '48px', width: '120px', position: 'relative', bg: 'surface-sunken' }, it('we:resize-handle', { orientation: 'vertical' }))],
  // What holds others
  Column: ['Things one under the other.', it('we:Column', { gap: '200' }, box('One'), box('Two'))],
  Row: ['Things beside each other.', it('we:Row', { gap: '200', ay: 'center', wrap: true }, box('One'), box('Two'))],
  Grid: ['Things in columns, as many as there is room for.', it('we:Grid', { minChildWidth: '90px', gap: '200', width: '100%' }, box('One'), box('Two'), box('Three'))],
  Card: ['A ground with an edge around things that go together.', it('we:Card', { bg: 'surface', p: '400', gap: '200', width: '220px' }, it('we:text', { variant: 'heading-sm' }, text('Ladder')), it('we:text', { color: 'text-muted' }, text('at Joe')))],
  Canvas: ['A sheet of a size of its own, on which each thing has its place. The sheet grows and shrinks with the room.', it('we:Canvas', { artboard: { width: 400, height: 160 }, bg: 'surface-sunken', width: '100%' }, box('Here', { x: 20, y: 20 }), box('And there', { x: 230, y: 80 }))],
  Deck: ['Several things side by side, or one after the other.', it('we:Deck', { minItemWidth: '80px' }, box('One'), box('Two'), box('Three'))],
  CollapsedContent: ['Something long, of which one sees the beginning.', it('we:CollapsedContent', { collapsed: true, maxHeight: '60px', showToggle: true }, it('we:Column', { gap: '200' }, box('One'), box('Two'), box('Three')))],
  FlipCard: ['A card with a front and a back, that turns when it is pressed.', it('we:FlipCard', { width: '200px', height: '90px' }, box('The question', { width: '100%', height: '100%' }, slot('front')), box('The answer', { width: '100%', height: '100%' }, slot('back')))],
  'scroll-area': ['A box one can scroll in.', it('we:scroll-area', { maxHeight: '70px' }, box('One'), box('Two'), box('Three'))],
  tooltip: ['A word that comes when the pointer rests on something.', it('we:tooltip', { content: 'It is at Joe' }, it('we:button', { variant: 'soft' }, text('Ladder')))],
  popover: ['A small sheet beside what was pressed.', it('we:popover', {}, it('we:button', { variant: 'soft' }, slot('trigger'), text('Open')), box('A small sheet', {}, slot('content')))],
  modal: ['A window over all, until it is closed.', opens('Open', (close) => it('we:modal', { size: 'sm', close: `DO ( ${close} )` }, it('we:text', { variant: 'heading-sm' }, slot('header'), text('Take it?')), it('we:text', {}, text('The ladder is free until Monday.'))))],
  drawer: ['A sheet from the edge, over all, until it is closed.', opens('Open', (close) => it('we:drawer', { label: 'More', close: `DO ( ${close} )` }, it('we:text', {}, text('What else there is.'))))],
  'docked-drawer': ['A sheet at the edge of its own box, over it or beside it.', it('we:Row', { position: 'relative', height: '90px', width: '100%', bg: 'surface-sunken' }, it('we:docked-drawer', { open: true, side: 'right', mode: 'push', width: '140px', p: '200' }, text('At the edge')))],
  // The larger ones
  AvatarStack: ['Several faces, one half behind the other.', it('we:AvatarStack', { max: 3, avatars: [{ hash: 'did:1', initials: 'MK' }, { hash: 'did:2', initials: 'JO' }, { hash: 'did:3', initials: 'PR' }, { hash: 'did:4', initials: 'KO' }] })],
  Search: ['One line to look for something.', it('we:Search', { placeholder: 'Look for a thing' })],
  Select: ['One of a list that opens, with its name in front.', it('we:Select', { options: FRUIT, value: 'plum', label: 'Fruit' })],
  Combobox: ['One of a list, found by writing.', it('we:Combobox', { options: FRUIT, value: '', placeholder: 'Fruit' })],
  DropdownMenu: ['A button with a menu behind it.', it('we:DropdownMenu', { triggerLabel: 'More', items: [{ id: 'edit', label: 'Edit', icon: 'pencil' }, { type: 'divider' }, { id: 'gone', label: 'Delete', tone: 'danger' }] })],
  Calendar: ['A month, with the days on which something is.', it('we:Calendar', { value: '2026-12-31', events: [{ date: '2026-12-24', label: 'Dinner' }] })],
  CodeEditor: ['A text of JSON or CSS to read or write, with its colours.', it('we:CodeEditor', { code: '{\n  "name": "Ladder"\n}', language: 'json', maxHeight: '160px' })],
  AgentSteps: ['What an agent did, step by step.', it('we:AgentSteps', { running: true, steps: [{ tool: 'query', target: 'Ladder', outcome: 'ok' }, { tool: 'query', target: 'Saw', outcome: 'running' }] })],
  CountMark: ['A sign with a number, for how many like something.', it('we:CountMark', { icon: 'heart', count: 4, mine: true })],
  SignalControl: ['A way to say what one thinks of something: a sign, a rating or a line.', it('we:SignalControl', { signalType: { icon: 'star', rangeMin: 0, rangeMax: 5, step: 1, mode: 'rating' }, signals: [], myDids: ['did:1'] })],
  BlockRenderer: ['What somebody wrote with the editor of WE, to read.', it('we:BlockRenderer', { editorState: [{ _type: 'block', text: 'Written with the editor.' }, { _type: 'block', text: 'And a second line.' }] })],
  BlockComposer: ['The editor of WE: text, lists, pictures and more, block by block.', it('we:BlockComposer', { placeholder: 'Write something', compact: true })],
  GraphView: ['Points and the lines between them. Here it draws those it is given (`static`), and the canvas of a template.', it('we:GraphView', { seeds: { source: 'static', options: { nodes: [{ id: 'a', label: 'Hall' }, { id: 'b', label: 'Roof' }, { id: 'c', label: 'Door' }], edges: [{ source: 'a', target: 'b' }, { source: 'a', target: 'c' }] } }, height: '220px' })],
  ImageCrop: ['A picture to cut, turn and flip.', it('we:ImageCrop', { src: PICTURE, aspect: 1.6 })],
  EditableImage: ['A picture one can take another one for.', it('we:EditableImage', { src: PICTURE, width: '200px', height: '120px' })],
  ImageLightbox: ['Pictures over all, one after the other.', opens('Look', (close) => it('we:ImageLightbox', { srcs: [PICTURE], initialIndex: 0 }, on('close', close)))],
  AudioVisualiser: ['A sound as a row of bars, with a button to play it.', it('we:AudioVisualiser', { src: TONE, bars: 40 })],
  CaptureBar: ['A line to write in, to speak into, or to bring a file. It says what was pressed and records nothing itself.', it('we:CaptureBar', { kinds: ['text', 'voice', 'file'], placeholder: 'Write, or hold to speak', followKeyboard: false })],
  CapturePad: ['A large button to hold and speak. It says what was pressed and records nothing itself.', it('we:CapturePad', { kinds: ['voice'] }, it('we:icon', { name: 'microphone', size: 'xl' }))],
  ToastContainer: ['Where short messages come and go, at the edge of the window.', it('we:ToastContainer', { position: 'bottom-right' })],
  RecordForm: ['A form for one thing of any kind.', it('we:RecordForm', { entity: 'Task' })],
};
/** Not a part of a package that we describe: WE's graph view is shown by a part of ours (`map/graph.tsx`). */
const GRAPH: Made = { kind: 'solid', props: [{ name: 'seeds', type: 'object' }, { name: 'height', type: 'string' }] };

export const all: Record<string, Made> = { ...parts, GraphView: GRAPH };
export const shared: Property[] = Object.entries(made.shared as Record<string, Omit<Property, 'name'>>).map(([name, p]) => ({ name, ...p }));
export const list: Description[] = Object.keys(SAID).filter((name) => all[name]).map((name) => {
  const { props = [], events = [], slots = [], design } = all[name]!;
  const [about, example] = SAID[name]!;
  return { name, about, properties: props, ...(design ? { design } : {}), events, slots, ...(NEEDS[name] ? { needs: NEEDS[name] } : {}), ...(TRUSTED[name] ? { trusted: true as const, why: TRUSTED[name] } : {}), example };
});

/** What any element of a page can have. */
const ANY = new Set(['title', 'role', 'lang', 'dir', 'hidden', 'tabindex', 'styles', 'style']);
const design = new Set(shared.map((p) => p.name));
/**
 * The names a view from a space may give a part: those that are described. An element of WE has more, which are its own business: one of them
 * is drawn as it is (`svg` of the icon), and with `class` it would be dressed as a piece of the browser.
 */
export function takes(name: string): (property: string) => boolean {
  const own = new Set((all[name]?.props ?? []).map((p) => p.name));
  const withheld = new Set(WITHHELD[name]);
  return (p) => !withheld.has(p) && (own.has(p) || (Boolean(all[name]?.design) && design.has(p)) || ANY.has(p.toLowerCase()) || /^(data|aria)-[\w.-]+$/i.test(p) || /^on[A-Z]/.test(p));
}
