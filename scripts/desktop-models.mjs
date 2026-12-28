/**
 * The models for writing that AD4M knows, from its own list at the commit of the packed executor, into `desktop/models.json`:
 * where each is, its sum, what it needs, and the flags it was measured with.
 *
 *   node scripts/desktop-models.mjs /path/to/ad4m
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const { commit } = JSON.parse(readFileSync(new URL('../desktop/executor.json', import.meta.url), 'utf8'));
const show = (p) => JSON.parse(execFileSync('git', ['-C', process.argv[2], 'show', `${commit}:${p}`], { encoding: 'utf8', maxBuffer: 1 << 26 }));
const list = show('rust-executor/src/ai_service/local/manifest.json').models;
const told = show('ai-wind-tunnel/recommendations.json');
const measured = Object.values(told.classes ?? told.recommendations ?? told).map((c) => c?.llm).filter(Boolean);
const models = Object.entries(list).filter(([, m]) => m.service === 'llm' && m.provider === 'llama-server').map(([id, m]) => ({ id, url: m.url, sha256: m.sha256, size: m.sizeBytes, memory: m.memoryBytes, licence: m.license, params: m.params, flags: measured.find((x) => x.modelId === id)?.serverFlags ?? ['-c', '8192', '--reasoning', 'off'] })).sort((a, b) => a.size - b.size);
writeFileSync(new URL('../desktop/models.json', import.meta.url), `${JSON.stringify({ commit, models }, null, 1)}\n`);
console.log(models.map((m) => `${m.id} ${(m.size / 1e9).toFixed(1)} GB`).join(', '));
