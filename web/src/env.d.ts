/** As far as it is used here: the source is AD4M's own, `connect-lib` (see `scripts/setup.sh`). */
declare module '@coasys/connect' {
  export class Ad4mConnect extends EventTarget {
    constructor(options: { appId: string; authDomain?: string; signer?: PopupSigner; capabilities: object[]; appInfo?: { name?: string; description?: string } });
    ad4mClient?: import('./ad4m/connectClient').Ad4mClient;
    token: string;
    baseUrl: string;
    connect(): Promise<unknown>;
    renewNow(): Promise<void>;
    disconnect(): Promise<void>;
  }
  export interface SignInRequest { app: object; origin: string; capabilities: object[]; state: string; codeChallenge: string; signal: AbortSignal }
  export class PopupSigner {
    constructor(authDomain: string, appId: string);
    connect(request: SignInRequest): Promise<{ executor: string; code: string; did: string }>;
    redirectUrl(request: Omit<SignInRequest, 'signal'>, returnUrl: string): string;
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
declare module '@we-src/strip' { export function solveStrip(count: number, box: { width: number; height: number }, options: { aspect: number; gap: number }): { side: boolean; count: number; scroll: boolean; tile: number; thickness: number } }
declare module '@we-src/vad' { export const VAD: Record<string, number>; export const LEVEL_EVERY_FRAMES: number }
declare module '@we-src/worklet' { export const WORKLET_NAME: string }
/** The icons of one weight, by name: what stands inside of each drawing. Made by `web/vite.config.ts`. */
declare module 'virtual:icons/*' {
  const icons: Record<string, string>;
  export default icons;
}
/** The package of the elements gives no types for its functions. */
declare module '@we/primitives' {
  export function setIconResolver(resolver: (name: string, weight: string) => string | Promise<string>): void;
}
