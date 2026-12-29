/** What a person reads for a field of We's own kinds, where its name is no word for them. The sets say theirs in their trees (`LABEL`). */
export const WE_WORDS: [string, Record<string, string>][] = [
  ['we://TaskBlock', { status: 'How far it is', priority: 'How urgent', dueDate: 'Due by', assignee: 'Who does it', description: 'More about it' }],
  ['we://EventBlock', { startDate: 'Begins', endDate: 'Ends', allDay: 'All day', occurrence: 'How often', description: 'More about it' }],
  ['we://LinkBlock', { url: 'Address', thumbnail: 'Picture', description: 'More about it' }],
  ['we://Topic', { description: 'More about it' }],
];

/** The field of We's own kinds that says who takes a thing. A set says it of its kinds in its tree, with `WHO`. */
export const WE_WHO: [string, string][] = [['we://TaskBlock', 'assignee']];
/** Whether a reference to a kind of this name is one to a person. */
export const leadsToPerson = (of: string): boolean => /^(person|agent|member)$/i.test(of);
