/** As far as it is used here: the source is AD4M's own, `connect-lib` (see `scripts/setup.sh`). */
declare module '@coasys/connect' {
  export class Ad4mConnect extends EventTarget {
    constructor(options: { appId: string; authDomain: string; capabilities: object[]; appInfo?: { name?: string; description?: string } });
    token: string;
    baseUrl: string;
    connect(): Promise<unknown>;
    renewNow(): Promise<void>;
    disconnect(): Promise<void>;
  }
}
declare module '@we/tokens/css';
declare module '@we/themes';
declare module '@we/components/styles';
declare module '@we/graph-solid/styles';
declare module '@we-src/dsInterop' { export function injectDSInteropStyles(): void }
declare module '@we-src/functions' { export const catalogFunctions: Readonly<Record<string, unknown>> }
declare module '@we/block-solid/styles';
declare module '@we/tokens/css/fonts';
