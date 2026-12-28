/** Pass connector-proven facts. Never infer operator access from the URL. */
export interface AiSetupOptions {
  serverUrl: string;
  administersNode: boolean;
  operator: boolean;
  capabilities: { with: { domain: string; pointers: string[] }; can: string[] }[] | null;
}
