/** Empty SDK fixture, with no credential or key values. Never used by production. */
import type { AiClient } from '../src/ai/client';
export const stats = { listeners: 0 };
export function mockAi(): AiClient {
  return {
    ai: new Proxy({}, { get: (_, name) => async () => {
      if (name === 'getDefaultModel') return null;
      if (name === 'localHardware') return { os: 'macos', arch: 'aarch64', cpu: { brand: 'Test CPU' }, ramBytes: 8589934592, gpus: [], backends: [], memoryBudgetBytes: 4294967296, notes: [], hardwareClass: 'test' };
      if (name === 'localStatus') return { installed: false, installing: false, autostart: false, runtimes: [], models: [] };
      if (name === 'localPlan') return { hardwareClass: 'test', runtimes: [], models: [], unavailable: [], reasons: [], fits: true, downloadBytes: 0, totalBytes: 0, memoryBytes: 0, memoryBudgetBytes: 4294967296 };
      return [];
    } }) as AiClient['ai'],
    on: () => { stats.listeners++; return () => { stats.listeners--; }; },
  };
}
