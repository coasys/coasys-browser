/**
 * Narrow contracts for the two app-shell factories consumed by this host.
 * Their source declarations pull the entire WE shell (including generated view bundles).
 * Runtime still imports the unchanged WE implementations. No unrelated shell API is declared.
 */
declare module '@we-ai/store' {
  import type { ReactivityPort } from '@we/reactivity';
  import type { ModelAdminPort } from '@we/backend-shared';
  export function createModelAdminStore(deps: {
    reactivity: ReactivityPort;
    platform: { storage: Storage; timers: { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout } };
    sessionStore: {
      backendPorts(): { models: ModelAdminPort };
      serverUrl(): string;
      signInStep(): null;
      holdForAiSetup(): void;
      finishSetup(): void;
    };
    shellStore: { activeView(): string };
  }): Record<string, unknown>;
}
declare module '@we-ai/bag' {
  export const CHROME_TIER: readonly string[];
  export function buildTemplateBag<T extends Record<string, unknown>>(stores: T, options: {
    grants: readonly string[];
    gesture?: 'report' | 'enforce';
  }): T & Record<string, unknown>;
}
