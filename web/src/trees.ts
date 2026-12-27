/** The trees of this repo, by name: views, themes, the test data and what its host lends. */
const files = import.meta.glob<string>('../../trees/**/*.tree', { query: '?raw', import: 'default', eager: true });
export const file = (name: string, none?: string): string => {
  const text = files[`../../trees/${name}.tree`] ?? none;
  if (text === undefined) throw new Error(`no tree ${name}`);
  return text;
};
