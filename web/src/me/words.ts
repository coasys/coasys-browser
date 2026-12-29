/**
 * What Me may say. The real sentences come next: this file exists so the test can fail on them first.
 */
export interface MeDevice {
  name: string;
  detail?: string;
}

export interface MeLine {
  title: string;
  detail?: string;
}

export interface MeKnown {
  name?: string;
  about?: string;
  picture?: string;
  id?: string;
  noId?: boolean;
  devices?: MeDevice[];
  log?: MeLine[];
}

export interface DeviceRow {
  keyId: string;
  bot: boolean;
  addedSeq: number;
  revokedSeq: number | null;
  unlinkedSeq: number | null;
  thisDevice: boolean;
}

export const PHONE: readonly string[] = [];

export function linesOf(_events: unknown[]): MeLine[] {
  return [];
}

export function deviceLines(_rows: DeviceRow[], _sessionKeyId: string | null | undefined): MeDevice[] {
  return [];
}

export function scidOf(_statusDid: string | null | undefined, _sessionScid: string | null | undefined): string | undefined {
  return undefined;
}
