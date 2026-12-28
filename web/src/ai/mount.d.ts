import type { Ad4mClient } from '@coasys/ad4m';
/** Pass connector-proven facts. Never infer operator access from the URL. */
export interface AiSetupOptions {
  serverUrl: string;
  administersNode: boolean;
  operator: boolean;
  capabilities: { with: { domain: string; pointers: string[] }; can: string[] }[] | null;
}
/** Dispose when Settings closes or the connection changes. */
export function mountAiSetup(element: HTMLElement, client: Ad4mClient, options: AiSetupOptions): () => void;
