/** The words a person reads when a place is renamed, and the rule for a name. Nothing else lives here. */
export const PLACE = {
  label: 'Name of this place',
  save: 'Rename',
  saving: 'Renaming',
  empty: 'A place needs a name.',
  long: 'A name is at most 60 characters.',
  controls: 'A name can not include control characters.',
  theirs: 'Only who made this place can rename it.',
  looker: 'You can look at this place. You can not change its name.',
} as const;

const CONTROL = /\p{C}/u;

export type PlaceName = { ok: true; name: string } | { ok: false; why: string };

/** Trim the ends. Refuse an empty name, a control character, or more than 60 code points. Marks stay as text. */
export function placeName(raw: string): PlaceName {
  const name = raw.trim();
  if (!name) return { ok: false, why: PLACE.empty };
  if (CONTROL.test(name)) return { ok: false, why: PLACE.controls };
  if ([...name].length > 60) return { ok: false, why: PLACE.long };
  return { ok: true, name };
}
