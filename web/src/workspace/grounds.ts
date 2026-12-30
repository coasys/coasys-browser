/** The calm grounds of our theme: a name, what a person reads, and the hue it is closest to. They are drawn in `looking.css`. */
export const GROUNDS = [
  { name: 'dawn', label: 'Dawn', hue: 45 },
  { name: 'meadow', label: 'Meadow', hue: 155 },
  { name: 'sea', label: 'Sea', hue: 228 },
  { name: 'dusk', label: 'Dusk', hue: 296 },
  { name: 'sand', label: 'Sand', hue: 88 },
  { name: 'rose', label: 'Rose', hue: 360 },
] as const;
export const isGround = (name: string | undefined): boolean => GROUNDS.some((g) => g.name === name);
