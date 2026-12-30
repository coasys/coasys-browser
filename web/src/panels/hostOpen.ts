/** The page registers what Settings and a disconnect should do. The layer does not name the sheet. */
let settings: (() => void) | undefined;

export function onHostSettings(run: () => void): void {
  settings = run;
}

export function openHostSettings(): void {
  settings?.();
}

/** Put the host pages back after Settings has closed them. */
let back: (() => void) | undefined;

export function onHostBack(run: () => void): void {
  back = run;
}

export function openHostPages(): void {
  back?.();
}
