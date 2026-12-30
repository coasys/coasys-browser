/** An icon of We's, by its name, for what the browser draws without a view. */
/** For a kind that says none. */
export const NEUTRAL = 'cube';
/** Names only: whoever wrote the kind may have written anything there. */
export const iconName = (name: string | undefined): string => (name && /^[a-z][a-z0-9-]{0,48}$/.test(name) ? name : NEUTRAL);
export function icon(name: string | undefined, cls = 'icon'): HTMLElement {
  const e = document.createElement('we-icon');
  e.className = cls;
  e.setAttribute('name', iconName(name));
  e.setAttribute('aria-hidden', 'true');
  return e;
}
