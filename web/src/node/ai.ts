/** The host's answers about AI, in the words `trees/node/ai-setup.tree` reads. The answer in, the sentences out. */
import type {
  AIModel, AiEndpoint, DetectedEndpoint, EndpointHealth, EndpointKind, LocalAiBackend, LocalAiGpu,
  LocalAiHardware, LocalAiPlan, LocalAiProgress, LocalAiRuntimeStatus, LocalAiService, LocalAiStatus, ModelStatus, ModelType,
} from '@coasys/ad4m';

type ModelKind = 'llm' | 'embedding' | 'transcription' | 'speech';
type EndpointPageKind = 'ollama' | 'llama-server' | 'vllm' | 'openai' | 'anthropic' | 'openai-audio' | 'openai-compatible';

/** The host's model type, as the page says it. */
export const MODEL_KIND = { LLM: 'llm', EMBEDDING: 'embedding', TRANSCRIPTION: 'transcription', SPEECH: 'speech' } as const satisfies Record<ModelType, ModelKind>;
/** The host's endpoint kind, as the page says it. The only such table. */
const ENDPOINT_KIND = {
  OLLAMA: 'ollama', LLAMA_SERVER: 'llama-server', VLLM: 'vllm', OPEN_AI: 'openai', ANTHROPIC: 'anthropic', OPEN_AI_AUDIO: 'openai-audio', OPEN_AI_COMPATIBLE: 'openai-compatible',
} as const satisfies Record<EndpointKind, EndpointPageKind>;
/** What a local runtime serves, as the page's model kind. The host says `embeddings`, `stt`, `tts`. */
const SERVICE_KIND: Record<LocalAiService, ModelKind> = { llm: 'llm', embeddings: 'embedding', stt: 'transcription', tts: 'speech' };
const MODEL_LABEL: Record<ModelKind, string> = { llm: 'Chat', embedding: 'Search', transcription: 'Transcription', speech: 'Speech' };
const ENDPOINT_LABEL: Record<EndpointPageKind, string> = {
  ollama: 'Ollama', 'llama-server': 'llama-server', vllm: 'vLLM', openai: 'OpenAI', anthropic: 'Anthropic', 'openai-audio': 'Speech server', 'openai-compatible': 'OpenAI-compatible',
};
const BACKEND: Record<LocalAiBackend, string> = { cpu: 'the CPU', metal: 'Metal', vulkan: 'Vulkan', cuda: 'CUDA', rocm: 'ROCm' };

const modelKind = (type: string): ModelKind => (MODEL_KIND as Record<string, ModelKind>)[type] ?? 'llm';
export const endpointKind = (kind: string): EndpointPageKind => (ENDPOINT_KIND as Record<string, EndpointPageKind>)[kind] ?? 'openai-compatible';
/** The page's kind, as the host says it, read back from the one table. */
export const hostKind = (kind: string): EndpointKind => (Object.entries(ENDPOINT_KIND) as [EndpointKind, EndpointPageKind][]).find(([, page]) => page === kind)?.[0] ?? 'OPEN_AI_COMPATIBLE';
const backendName = (backend: string): string => (BACKEND as Record<string, string>)[backend] ?? backend;
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
/** "3.1 GB", or "480 MB" below a gigabyte — never "0 MB" for something that has a size. */
const sizeText = (bytes: number): string => bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** `localhost:11434` from `http://127.0.0.1:11434`. */
function hostOf(baseUrl: string): string {
  try {
    const url = new URL(baseUrl);
    const loopback = url.hostname === '127.0.0.1' || url.hostname === '[::1]' || url.hostname === 'localhost';
    return `${loopback ? 'localhost' : url.hostname}${url.port ? `:${url.port}` : ''}`;
  } catch { return baseUrl; }
}

/** What a person types. `id` set means an edit. An empty `apiKey` keeps the stored one: the host never returns a key. `maxContext` is text so an empty field is a state. */
export interface EndpointForm {
  id?: string; name: string; service: string; kind: EndpointPageKind; baseUrl: string;
  apiKey: string; apiKeyStored: boolean; apiKeyBaseUrl: string; apiKeyRemoved: boolean; maxContext: string;
  requestTimeoutSecs?: number; maxConcurrent?: number;
}

/** Choosing one sets the kind and a starting address. The local ones come first. */
export const AI_SERVICES: { id: string; label: string; kind: EndpointPageKind; baseUrl: string }[] = [
  { id: 'ollama', label: 'Ollama', kind: 'ollama', baseUrl: 'http://127.0.0.1:11434' },
  { id: 'llama-server', label: 'llama-server', kind: 'llama-server', baseUrl: 'http://127.0.0.1:9931' },
  { id: 'vllm', label: 'vLLM', kind: 'vllm', baseUrl: 'http://127.0.0.1:8000' },
  { id: 'speech', label: 'Speech server (speaches)', kind: 'openai-audio', baseUrl: 'http://127.0.0.1:8000' },
  { id: 'anthropic', label: 'Anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com' },
  { id: 'openai', label: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'openrouter', label: 'OpenRouter', kind: 'openai-compatible', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'gemini', label: 'Google Gemini', kind: 'openai-compatible', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  { id: 'groq', label: 'Groq', kind: 'openai-compatible', baseUrl: 'https://api.groq.com/openai/v1' },
];
const CUSTOM = 'custom';
export const EMPTY_ENDPOINT_FORM: EndpointForm = {
  name: '', service: 'ollama', kind: 'ollama', baseUrl: 'http://127.0.0.1:11434', apiKey: '', apiKeyStored: false, apiKeyBaseUrl: '', apiKeyRemoved: false, maxContext: '',
};

/** By kind and address, else by kind alone, else custom. An OpenAI-compatible address matches only exactly. */
function serviceOf(kind: EndpointPageKind, baseUrl: string): string {
  const url = baseUrl.trim().replace(/\/+$/, '');
  const same = AI_SERVICES.filter((service) => service.kind === kind);
  return (same.find((service) => service.baseUrl === url) ?? (kind === 'openai-compatible' ? undefined : same[0]))?.id ?? CUSTOM;
}
export function withService(form: EndpointForm, id: string): EndpointForm {
  const service = AI_SERVICES.find((item) => item.id === id);
  if (!service) return { ...form, service: CUSTOM, kind: 'openai-compatible' };
  return { ...form, service: service.id, kind: service.kind, baseUrl: service.baseUrl };
}
export function endpointFormFrom(endpoint: { id: string; name: string; kind: EndpointPageKind; baseUrl: string; hasApiKey: boolean; maxContext?: number; requestTimeoutSecs?: number; maxConcurrent?: number }): EndpointForm {
  return {
    id: endpoint.id, name: endpoint.name, service: serviceOf(endpoint.kind, endpoint.baseUrl), kind: endpoint.kind, baseUrl: endpoint.baseUrl,
    apiKey: '', apiKeyStored: endpoint.hasApiKey, apiKeyBaseUrl: endpoint.hasApiKey ? endpoint.baseUrl : '', apiKeyRemoved: false,
    maxContext: endpoint.maxContext ? String(endpoint.maxContext) : '',
    ...(endpoint.requestTimeoutSecs ? { requestTimeoutSecs: endpoint.requestTimeoutSecs } : {}),
    ...(endpoint.maxConcurrent ? { maxConcurrent: endpoint.maxConcurrent } : {}),
  };
}

export interface EndpointDraft { name: string; kind: EndpointPageKind; baseUrl: string; apiKey?: string; maxContext?: number; requestTimeoutSecs?: number; maxConcurrent?: number }

/** The key the save sends: the one typed, `''` to remove the stored one, or nothing, which keeps it. A stored key goes only to the address it was set for. */
function apiKeyOf(form: EndpointForm): { apiKey?: string } {
  const typed = form.apiKey.trim();
  if (typed) return { apiKey: typed };
  return form.apiKeyStored && form.apiKeyRemoved ? { apiKey: '' } : {};
}
export function apiKeyProblem(form: EndpointForm): string {
  const keeps = form.apiKeyStored && !form.apiKeyRemoved && !form.apiKey.trim();
  if (!keeps || sameAddress(form.apiKeyBaseUrl, form.baseUrl)) return '';
  return 'The key is sent only to the address it was set for. Type it again for the new address, or remove it.';
}
/** Equal as parsed URLs, or as strings when either does not parse: the same test the host uses. */
function sameAddress(stored: string, sent: string): boolean {
  try { return new URL(stored).href === new URL(sent.trim()).href; } catch { return stored === sent.trim(); }
}
function maxContextOf(form: EndpointForm): number | undefined {
  const text = form.maxContext.trim();
  return /^[1-9]\d*$/.test(text) ? Number(text) : undefined;
}
/** Empty when it can be saved. Refused rather than dropped: saving without it would remove a ceiling the endpoint had. */
export function maxContextProblem(form: EndpointForm): string {
  if (!form.maxContext.trim() || maxContextOf(form) !== undefined) return '';
  return 'A whole number of tokens, such as 32768 — or leave it empty.';
}
export function toEndpointDraft(form: EndpointForm, name: string): EndpointDraft {
  const maxContext = maxContextOf(form);
  return {
    name, kind: form.kind, baseUrl: form.baseUrl.trim(), ...apiKeyOf(form), ...(maxContext ? { maxContext } : {}),
    ...(form.requestTimeoutSecs ? { requestTimeoutSecs: form.requestTimeoutSecs } : {}),
    ...(form.maxConcurrent ? { maxConcurrent: form.maxConcurrent } : {}),
  };
}
/** The name typed, or the kind and port, suffixed while another endpoint has it. */
export function endpointName(form: Pick<EndpointForm, 'name' | 'kind' | 'baseUrl'>, taken: string[]): string {
  const typed = form.name.trim();
  if (typed) return typed;
  let port = '';
  try { port = new URL(form.baseUrl.trim()).port; } catch { /* an address that does not parse is the host's to refuse */ }
  const base = `${ENDPOINT_LABEL[form.kind]}${port ? ` ${port}` : ''}`;
  let name = base;
  for (let n = 2; taken.includes(name); n++) name = `${base} (${n})`;
  return name;
}

interface Standing { state: 'ready' | 'missing' | 'endpoint-down' | 'pulling' | 'unknown'; detail?: string; progress?: number }
/** A state the host has not named reads as not checked. */
function standing(status: ModelStatus | null | undefined): Standing {
  const detail = status?.detail ? { detail: status.detail } : {};
  switch (status?.state) {
    case 'READY': return { state: 'ready' };
    case 'MISSING': return { state: 'missing', ...detail };
    case 'ENDPOINT_DOWN': return { state: 'endpoint-down', ...detail };
    case 'PULLING': return { state: 'pulling', progress: Math.max(0, Math.min(100, Math.round(status.progress ?? 0))) };
    default: return { state: 'unknown', ...detail };
  }
}
function standingText(status: Standing): string {
  const why = status.detail ? ` — ${status.detail}` : '';
  switch (status.state) {
    case 'ready': return 'Ready';
    case 'pulling': return `Downloading ${status.progress ?? 0}%`;
    case 'missing': return `The server does not have this model${why}`;
    case 'endpoint-down': return `The server is not answering${why}`;
    default: return `Not checked yet${why}`;
  }
}
function healthOf(health: EndpointHealth | null | undefined): { state: string; detail: string; models: string[] } {
  return { state: String(health?.state ?? 'unknown').toLowerCase(), detail: String(health?.detail ?? ''), models: health?.servedModels ?? [] };
}
/** A managed server is started from Local AI. The host's own detail for it names a call, so it is not repeated. */
const unreachableText = (managed: boolean, detail: string): string => managed ? 'Not running. Start it under Local AI.' : detail ? `Not answering — ${detail}` : 'Not answering';

/** A model, as the tree reads it. */
export interface ModelShown {
  id: string; name: string; kind: ModelKind; endpointId: string; remoteModel: string; isDefault: boolean;
  status: Standing; kindLabel: string; endpointName: string; statusText: string; ready: boolean;
}
/** A server, as the tree reads it. `capabilities` stays empty: the page reads `kind`. */
export interface EndpointShown {
  id: string; name: string; baseUrl: string; kind: EndpointPageKind; hasApiKey: boolean; capabilities: string[]; managed: boolean;
  health: { state: string; detail: string; models: string[] }; kindLabel: string; healthText: string; healthy: boolean; modelCount: number; editable: boolean;
}
/** A server found on this machine, as the tree reads it. */
export interface DetectedShown { kind: EndpointPageKind; baseUrl: string; capabilities: string[]; models: string[]; label: string; detail: string }
export interface PlanRow { id: string; label: string; name: string; sizeText: string; detail: string; done: boolean }
export interface RuntimeRow { id: string; label: string; stateText: string; ok: boolean; tone: 'success' | 'idle' | 'warning' }
export interface ProgressShown { percent: number; text: string; failed: boolean }
/** What the tree reads under local AI. Fields left out are the short answer, when this connection may not see it. */
export interface LocalAiShown {
  loaded: boolean; installed: boolean; installing: boolean; items: PlanRow[]; gpus: string[]; runtimes: RuntimeRow[];
  notes: string[]; planNotes: string[]; reasons: string[]; unavailable: string[];
  device?: string; compute?: string; budget?: string; fits?: boolean; summary?: string; installLabel?: string;
  incomplete?: boolean; running?: boolean; anyRunning?: boolean; canStart?: boolean; progress?: ProgressShown | null; canInstall?: boolean;
}
const HIDDEN: LocalAiShown = { loaded: false, installed: false, installing: false, items: [], gpus: [], runtimes: [], notes: [], planNotes: [], reasons: [], unavailable: [] };

const deviceLine = (hardware: LocalAiHardware): string => `${hardware.cpu.brand || hardware.arch} · ${sizeText(hardware.ramBytes)} memory`;
const gpuLine = (gpu: LocalAiGpu): string => gpu.type === 'unified' ? `${gpu.name} · unified memory` : [gpu.name, gpu.type, gpu.vramBytes ? sizeText(gpu.vramBytes) : ''].filter(Boolean).join(' · ');
const computeLine = (hardware: LocalAiHardware): string => {
  const gpus = hardware.backends.filter((backend) => backend !== 'cpu');
  return gpus.length ? `Can run models on the GPU with ${gpus.map(backendName).join(' or ')}` : 'Runs models on the CPU: no usable GPU was found';
};
function planRows(plan: LocalAiPlan): PlanRow[] {
  const kind = (service: LocalAiService) => MODEL_LABEL[SERVICE_KIND[service]];
  return [
    ...plan.models.map((model) => ({
      id: `model:${SERVICE_KIND[model.service]}:${model.modelId}`, label: kind(model.service), name: model.modelId,
      sizeText: model.installed ? 'Downloaded' : sizeText(model.sizeBytes), detail: `${model.license} licence · uses ${sizeText(model.memoryBytes)} of memory`, done: model.installed,
    })),
    ...plan.runtimes.map((runtime) => ({
      id: `runtime:${runtime.runtimeId}`, label: 'Model server', name: `${runtime.runtimeId} ${runtime.version} · ${backendName(runtime.backend)}`,
      sizeText: runtime.installed ? 'Downloaded' : sizeText(runtime.sizeBytes), detail: '', done: runtime.installed,
    })),
  ];
}
function planNoteLines(plan: LocalAiPlan): string[] {
  const notes: string[] = [];
  const defaults = plan.models.filter((model) => model.basis === 'default');
  if (defaults.length) {
    const kinds = defaults.map((model) => MODEL_LABEL[SERVICE_KIND[model.service]].toLowerCase()).join(', ');
    notes.push(`No measurements exist for this class of device (${plan.hardwareClass}), so the plan takes the smallest model for ${kinds}`);
  }
  if (plan.device) notes.push(`Settings limit local AI to ${backendName(plan.device)}`);
  return notes;
}

/** The host names six phases. One it adds later reads as the step before done. */
const INSTALL_PHASES = ['plan', 'download', 'start', 'register', 'done', 'failed'] as const;
type InstallPhase = (typeof INSTALL_PHASES)[number];
const installPhase = (phase: string): InstallPhase => (INSTALL_PHASES as readonly string[]).includes(phase) ? phase as InstallPhase : 'register';
function progressShown(progress: LocalAiProgress, phase: InstallPhase): ProgressShown {
  const percent = phase === 'done' ? 100 : progress.totalBytes > 0 ? Math.min(100, Math.round((progress.doneBytes / progress.totalBytes) * 100)) : 0;
  let text = '';
  switch (phase) {
    case 'plan': text = 'Checking what to download'; break;
    case 'download':
      // Every file is in: the host starts the servers next, and sends no event of its own for that.
      text = progress.totalBytes > 0 && progress.doneBytes >= progress.totalBytes ? 'Starting the model servers'
        : progress.item ? `Downloading ${progress.item} — ${sizeText(progress.itemDoneBytes)} of ${sizeText(progress.itemTotalBytes)}` : 'Downloading';
      break;
    case 'start': text = 'Starting the model servers'; break;
    case 'register': text = 'Registering the models'; break;
    case 'done': text = 'Installed'; break;
    case 'failed': text = progress.detail ? `The install failed — ${progress.detail}` : 'The install failed'; break;
  }
  return { percent, text, failed: phase === 'failed' };
}
const RUNTIME_PHASE: Record<NonNullable<LocalAiRuntimeStatus['phase']>, string> = { starting: 'Starting', running: 'Running', restarting: 'Restarting', stopped: 'Stopped', failed: 'Failed' };
function runtimeRow(runtime: LocalAiRuntimeStatus): RuntimeRow {
  const parts = [runtime.phase ? RUNTIME_PHASE[runtime.phase] : 'Not running'];
  if (runtime.phase === 'running' && runtime.onGpu === true) parts.push(runtime.gpuBytes ? `on the GPU (${sizeText(runtime.gpuBytes)})` : 'on the GPU');
  if (runtime.phase === 'running' && runtime.onGpu === false) parts.push('on the CPU: the GPU build found no device');
  if (runtime.restarts > 0) parts.push(`restarted ${runtime.restarts} ${runtime.restarts === 1 ? 'time' : 'times'}`);
  if (runtime.detail) parts.push(runtime.detail);
  const backend = runtime.build.split('-').pop() ?? '';
  const kinds = runtime.services.map((service) => MODEL_LABEL[SERVICE_KIND[service]]).join(', ');
  const ok = runtime.phase === 'running' && runtime.onGpu !== false;
  const idle = (!runtime.phase || runtime.phase === 'stopped') && !runtime.detail;
  return { id: runtime.runtimeId, label: `${kinds} · ${runtime.runtimeId} ${runtime.version}${backend ? ` · ${backendName(backend)}` : ''}`, stateText: parts.join(' · '), ok, tone: ok ? 'success' : idle ? 'idle' : 'warning' };
}
function localShown(input: { hardware: LocalAiHardware | null; plan: LocalAiPlan | null; status: LocalAiStatus | null; progress: LocalAiProgress | null; installingHere: boolean; operator: boolean }): LocalAiShown {
  const { hardware, plan, status } = input;
  const phase = input.progress ? installPhase(input.progress.phase) : null;
  const underWay = phase !== null && phase !== 'done' && phase !== 'failed';
  const installing = input.installingHere || !!status?.installing || underWay;
  const runtimes = status?.runtimes ?? [];
  const installed = !!status?.installed;
  const incomplete = installed && !!plan && [...plan.models, ...plan.runtimes].some((item) => !item.installed);
  const size = plan && plan.downloadBytes > 0 ? ` (${sizeText(plan.downloadBytes)})` : '';
  const download = plan && plan.downloadBytes > 0 ? `Downloads ${sizeText(plan.downloadBytes)}` : 'Everything is downloaded';
  return {
    loaded: !!hardware && !!plan, device: hardware ? deviceLine(hardware) : '', gpus: hardware?.gpus.map(gpuLine) ?? [], compute: hardware ? computeLine(hardware) : '',
    budget: plan ? `The models may use up to ${sizeText(plan.memoryBudgetBytes)} of memory` : '', notes: hardware?.notes ?? [], items: plan ? planRows(plan) : [],
    unavailable: plan?.unavailable.map((item) => `${MODEL_LABEL[SERVICE_KIND[item.service]]}: ${item.reason}`) ?? [], reasons: plan?.reasons ?? [], planNotes: plan ? planNoteLines(plan) : [],
    fits: !!plan?.fits, summary: plan ? `${download} · ${plan.fits ? 'fits this device' : 'does not fit this device'}` : '',
    installLabel: incomplete ? `Install the rest${size}` : `Install${size}`, installed, incomplete, installing,
    running: runtimes.length > 0 && runtimes.every((runtime) => runtime.phase === 'running'),
    anyRunning: runtimes.some((runtime) => runtime.phase !== null && runtime.phase !== 'stopped'),
    canStart: !runtimes.length || runtimes.some((runtime) => runtime.phase === null || runtime.phase === 'stopped' || runtime.phase === 'failed'),
    runtimes: runtimes.map(runtimeRow),
    progress: input.progress && phase && (installing || phase === 'failed') ? progressShown(input.progress, phase) : null,
    canInstall: input.operator && !!plan?.fits && !installing,
  };
}

export interface Shown { localAi: LocalAiShown; aiDetectedEndpoints: DetectedShown[]; aiModels: ModelShown[]; aiEndpoints: EndpointShown[] }

/** What the page shows. At most a hundred models and a hundred servers. */
export function shown(input: {
  models: AIModel[]; endpoints: AiEndpoint[]; detected: DetectedEndpoint[]; defaultIds: unknown[];
  hardware: LocalAiHardware | null; plan: LocalAiPlan | null; status: LocalAiStatus | null; progress: LocalAiProgress | null;
  useLocal: boolean; installingHere: boolean; operator: boolean;
}): Shown {
  const defaults = new Set(input.defaultIds.filter(Boolean));
  const endpoints = input.endpoints.slice(0, 100);
  const models = input.models.slice(0, 100);
  const names = new Map(endpoints.map((endpoint) => [String(endpoint.id), String(endpoint.name)]));
  const aiModels: ModelShown[] = models.map((model) => {
    const status = standing(model.status);
    const kind = modelKind(String(model.modelType));
    return {
      id: String(model.id), name: String(model.name), kind, endpointId: String(model.endpointId), remoteModel: String(model.remoteModel),
      isDefault: defaults.has(model.id), status, kindLabel: MODEL_LABEL[kind], endpointName: names.get(String(model.endpointId)) ?? '',
      statusText: standingText(status), ready: status.state === 'ready',
    };
  });
  const aiEndpoints: EndpointShown[] = endpoints.map((endpoint) => {
    const kind = endpointKind(String(endpoint.kind));
    const health = healthOf(endpoint.health);
    const managed = Boolean(endpoint.managed);
    const healthText = health.state === 'reachable' ? `Answering · ${count(health.models.length, 'model', 'models')}`
      : health.state === 'unauthorized' ? 'The key was refused' : health.state === 'unreachable' ? unreachableText(managed, health.detail) : 'Not checked yet';
    return {
      id: String(endpoint.id), name: String(endpoint.name), baseUrl: String(endpoint.baseUrl), kind, hasApiKey: Boolean(endpoint.hasApiKey),
      capabilities: [], managed, health, kindLabel: managed ? 'Local AI' : ENDPOINT_LABEL[kind], healthText,
      healthy: health.state === 'reachable' || health.state === 'unknown', modelCount: aiModels.filter((model) => model.endpointId === String(endpoint.id)).length, editable: !managed,
    };
  });
  const aiDetectedEndpoints: DetectedShown[] = input.detected.map((found) => {
    const kind = endpointKind(String(found.kind));
    const served = found.servedModels ?? [];
    return {
      kind, baseUrl: String(found.baseUrl), capabilities: [], models: served, label: `${ENDPOINT_LABEL[kind]} at ${hostOf(String(found.baseUrl))}`,
      detail: served.length ? `Serves ${count(served.length, 'model', 'models')}` : 'Serves no model yet',
    };
  });
  return { localAi: input.useLocal ? localShown(input) : HIDDEN, aiDetectedEndpoints, aiModels, aiEndpoints };
}
