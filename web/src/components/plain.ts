/** In the place of a part that can not be drawn here: a sentence that says so. */
export function plain(words: string): HTMLElement {
  const e = document.createElement('div');
  e.className = 'missing';
  e.textContent = words;
  return e;
}
