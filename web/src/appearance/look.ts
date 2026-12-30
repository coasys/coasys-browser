/** The six colours a place or a kind can have, as roles of the theme (`trees/themes/glow-dark.tree`): `--we-role-place-<name>`. */
export const TINTS = ['moss', 'gold', 'clay', 'water', 'lilac', 'rose'] as const;
export type Tint = (typeof TINTS)[number];
/** Where each stands on the wheel of colours. */
export const AT: Record<Tint, number> = { moss: 155, gold: 88, clay: 45, water: 228, lilac: 296, rose: 360 };
/** The one that is next to a hue: a space says a number, and a theme says how that looks. */
export const tintOf = (hue: number): Tint => {
  const far = (t: Tint) => { const d = Math.abs((((hue - AT[t]) % 360) + 360) % 360); return Math.min(d, 360 - d); };
  return TINTS.reduce((a, b) => (far(b) < far(a) ? b : a));
};
