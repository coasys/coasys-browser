/** The elements of HTML a view may use: none that runs or loads a document. What each may be given is in `engine/safe.ts`. */
import type { Description, Library } from '../registry';
import { it, text } from '../say';

const words = (name: string, words_: string) => it(`html:${name}`, {}, text(words_));
const SAID: Record<string, [string, string]> = {
  button: ['Something to press, without a look.', words('button', 'Press')],
  div: ['A box.', words('div', 'A box')],
  span: ['A piece of a line.', words('span', 'A piece of a line')],
  p: ['A paragraph.', words('p', 'A paragraph.')],
  a: ['Words that lead to an address.', it('html:a', { href: 'https://coasys.org', target: '_blank' }, text('coasys.org'))],
  ul: ['A list with dots.', it('html:ul', {}, words('li', 'One'), words('li', 'Two'))],
  ol: ['A list with numbers.', it('html:ol', {}, words('li', 'First'), words('li', 'Second'))],
  li: ['One thing in a list.', it('html:ul', {}, words('li', 'One thing'))],
  section: ['A part of a page.', words('section', 'A part of a page')],
  header: ['The head of a page or of a part.', words('header', 'The head')],
  footer: ['The foot of a page or of a part.', words('footer', 'The foot')],
  main: ['What a page is about.', words('main', 'What it is about')],
  h1: ['The heading of a page.', words('h1', 'A page')],
  h2: ['The heading of a part.', words('h2', 'A part')],
  h3: ['A smaller heading.', words('h3', 'Smaller')],
  h4: ['The smallest heading.', words('h4', 'Smallest')],
  img: ['A picture from an address.', it('html:img', { src: '/mark.svg', alt: 'The mark of this browser', width: '48', height: '48' })],
  form: ['Things that are filled in together.', it('html:form', {}, words('label', 'Name'))],
  label: ['The name of something to fill in.', words('label', 'Name')],
  pre: ['Text with its spaces and lines as they are.', words('pre', 'as\n  it is')],
  code: ['Words of a machine.', words('code', 'git status')],
  strong: ['Words with weight.', words('strong', 'With weight')],
  em: ['Words said in another voice.', words('em', 'In another voice')],
};
const list: Description[] = Object.entries(SAID).map(([name, [about, example]]) => ({ name, about, properties: [], events: [], slots: [], example }));

export const html: Library = {
  address: 'builtin:html',
  name: 'HTML',
  list: () => list,
  get: (name) => (Object.hasOwn(SAID, name) ? { kind: 'element', tag: name } : undefined),
};
