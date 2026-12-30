/** Our own parts, in words: what each is, what it takes and what it needs around it. Written by hand. */
import type { Description } from '../registry';
import { it } from '../say';

export const list: Description[] = [
  {
    name: 'TreeCanvas', about: 'The things of a place as cards, and the connections between them as trees. It keeps itself right.',
    properties: [{ name: 'shapes', type: 'list' }, { name: 'link', type: 'string' }, { name: 'whole', type: 'boolean' }], events: [], slots: [],
    example: it('html:div', { styles: { height: '260px' } }, it('coasys:TreeCanvas', { shapes: ['DiscussionTopic', 'Question', 'ActionItem'], link: 'Relationship' })),
  },
  {
    name: 'DnaMap', about: 'What a place is made of: its modules, its models and how things move on.', properties: [], events: [], slots: [],
    needs: 'The other side of a place, which one turns to with DNA in the bar.', trusted: true, why: 'It changes what a place is made of.',
    example: it('coasys:DnaMap'),
  },
  {
    name: 'CallMedia', about: 'The people in a call: their pictures, or their faces.', properties: [], events: [], slots: [],
    needs: 'The window of a call.', trusted: true, why: 'It shows the pictures of a call.',
    example: it('coasys:CallMedia'),
  },
  {
    name: 'CallConnection', about: 'How the sound and the pictures of a call go, and servers of one’s own for that.', properties: [], events: [], slots: [],
    needs: 'The window of a call.', trusted: true, why: 'It changes how a call is carried.',
    example: it('coasys:CallConnection'),
  },
];
