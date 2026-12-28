/** The page registers what Settings and a disconnect should do. The layer does not name the sheet. */
let settings: (() => void) | undefined;

export function onHostSettings(run: () => void): void {
  settings = run;
}

export function openHostSettings(): void {
  settings?.();
}
