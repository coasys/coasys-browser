/** The trees of this repo, by name: views, themes, the test data and what its host lends. */
const files = import.meta.glob<string>('../../../trees/**/*.tree', { query: '?raw', import: 'default', eager: true });
export const file = (name: string, none?: string): string => {
  const text = files[`../../../trees/${name}.tree`] ?? none;
  if (text === undefined) throw new Error(`no tree ${name}`);
  return text;
};
/** The names of those in a folder. */
export const names = (folder: string): string[] => Object.keys(files).map((f) => f.replace('../../../trees/', '').replace(/\.tree$/, '')).filter((f) => f.startsWith(folder));
