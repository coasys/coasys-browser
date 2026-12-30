// from coasys/we, packages/backend-system/ad4m/src/modelAdminAdapter.ts, commit 0e712f95e42fa90fca82027ca8384b94241f9deb, MIT
// @ts-nocheck — the sentences are the ones We checked; this file is that code, with no @we/backend-shared types.
// and packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts, packages/app-shell/src/shared/stores/runtime/localAiView.ts, same commit.
// The two translations (AD4M words, then sentences) live here together. Nothing imports @we/backend-shared.

type ModelType = string
type Ad4mCapability = string
type EndpointKind = string
type EndpointHealth = { state?: string; detail?: string; servedModels?: string[] }
type ModelStatus = { state?: string; detail?: string; progress?: number } | null | undefined
type LocalAiService = string
type Ad4mLocalHardware = any
type Ad4mLocalPlan = any
type Ad4mLocalProgress = any
type Ad4mLocalStatus = any
type AiCapability = string
type AiEndpointKind = string
type AiModelKind = string
type AiModelStatus = any
type AiEndpointHealth = any
type AiEndpoint = any
type AiModel = any
type AiEndpointDraft = any
type LocalAiHardware = any
type LocalAiPlan = any
type LocalAiProgress = any
type LocalAiStatus = any
type LocalAiRuntimeStatus = any
type AiDetectedEndpoint = any

const KIND_FROM_AD4M: Record<ModelType, AiModelKind> = {
  LLM: 'llm',
  EMBEDDING: 'embedding',
  TRANSCRIPTION: 'transcription',
  SPEECH: 'speech',
};

const ENDPOINT_KIND_TO_AD4M: Record<AiEndpointKind, EndpointKind> = {
  ollama: 'OLLAMA',
  'llama-server': 'LLAMA_SERVER',
  vllm: 'VLLM',
  openai: 'OPEN_AI',
  anthropic: 'ANTHROPIC',
  'openai-audio': 'OPEN_AI_AUDIO',
  'openai-compatible': 'OPEN_AI_COMPATIBLE',
};

const ENDPOINT_KIND_FROM_AD4M = Object.fromEntries(
  Object.entries(ENDPOINT_KIND_TO_AD4M).map(([ours, theirs]) => [theirs, ours]),
) as Record<EndpointKind, AiEndpointKind>;

/** The model type each capability serves, so a capability list can be read as kinds. */
const CAPABILITY_FROM_AD4M: Record<Ad4mCapability, AiCapability> = {
  chat: 'chat',
  embeddings: 'embeddings',
  transcription: 'transcription',
  speech: 'speech',
};

export function toModelStatus(status: ModelStatus | null | undefined): AiModelStatus {
  const detail = status?.detail ? { detail: status.detail } : {};
  switch (status?.state) {
    case 'READY':
      return { state: 'ready' };
    case 'MISSING':
      return { state: 'missing', ...detail };
    case 'ENDPOINT_DOWN':
      return { state: 'endpoint-down', ...detail };
    case 'PULLING':
      return { state: 'pulling', progress: Math.max(0, Math.min(100, Math.round(status.progress ?? 0))) };
    default:
      return { state: 'unknown', ...detail };
  }
}

function toHealth(health: EndpointHealth): AiEndpointHealth {
  const state = health.state === 'UNKNOWN' ? 'unknown' : (health.state.toLowerCase() as AiEndpointHealth['state']);
  return { state, detail: health.detail ?? '', models: health.servedModels ?? [] };
}

function toCapabilities(capabilities: Ad4mCapability[] | undefined): AiCapability[] {
  return (capabilities ?? []).map((capability) => CAPABILITY_FROM_AD4M[capability]).filter(Boolean);
}

function toEndpoint(endpoint: Ad4mEndpoint): AiEndpoint {
  return {
    id: endpoint.id,
    name: endpoint.name,
    kind: ENDPOINT_KIND_FROM_AD4M[endpoint.kind] ?? 'openai-compatible',
    baseUrl: endpoint.baseUrl,
    hasApiKey: endpoint.hasApiKey,
    capabilities: toCapabilities(endpoint.capabilities),
    ...(endpoint.maxNumCtx ? { maxContext: endpoint.maxNumCtx } : {}),
    ...(endpoint.requestTimeoutSecs ? { requestTimeoutSecs: endpoint.requestTimeoutSecs } : {}),
    ...(endpoint.maxConcurrent ? { maxConcurrent: endpoint.maxConcurrent } : {}),
    health: toHealth(endpoint.health),
    managed: endpoint.managed === true,
  };
}

// ── Local AI ──────────────────────────────────────────────────────────────────

/** AD4M names what a local runtime serves by service; the port by the kind of model. */
const SERVICE_TO_KIND: Record<LocalAiService, AiModelKind> = {
  llm: 'llm',
  embeddings: 'embedding',
  stt: 'transcription',
  tts: 'speech',
};

const KIND_TO_SERVICE = Object.fromEntries(
  Object.entries(SERVICE_TO_KIND).map(([service, kind]) => [kind, service]),
) as Record<AiModelKind, LocalAiService>;

const toKinds = (services: LocalAiService[]): AiModelKind[] => services.map((service) => SERVICE_TO_KIND[service]);

/** `null` and `undefined` both read as absent, so an optional field is never present and empty. */
function optional<K extends string>(key: K, value: number | null | undefined): Partial<Record<K, number>> {
  return typeof value === 'number' ? ({ [key]: value } as Record<K, number>) : {};
}

export function toLocalHardware(hardware: Ad4mLocalHardware): LocalAiHardware {
  return {
    os: hardware.os,
    arch: hardware.arch,
    cpu: hardware.cpu.brand,
    ramBytes: hardware.ramBytes,
    gpus: hardware.gpus.map((gpu) => ({
      vendor: gpu.vendor,
      type: gpu.type,
      name: gpu.name,
      ...optional('vramBytes', gpu.vramBytes),
      ...optional('sharedBytes', gpu.sharedBytes),
    })),
    backends: [...hardware.backends],
    memoryBudgetBytes: hardware.memoryBudgetBytes,
    ...optional('diskFreeBytes', hardware.diskFreeBytes),
    hardwareClass: hardware.hardwareClass,
    notes: [...hardware.notes],
  };
}

export function toLocalPlan(plan: Ad4mLocalPlan): LocalAiPlan {
  return {
    hardwareClass: plan.hardwareClass,
    runtimes: plan.runtimes.map((runtime) => ({
      id: runtime.runtimeId,
      version: runtime.version,
      build: runtime.build,
      backend: runtime.backend,
      sizeBytes: runtime.sizeBytes,
      installed: runtime.installed,
      kinds: toKinds(runtime.services),
    })),
    models: plan.models.map((model) => ({
      kind: SERVICE_TO_KIND[model.service],
      model: model.modelId,
      sizeBytes: model.sizeBytes,
      memoryBytes: model.memoryBytes,
      license: model.license,
      installed: model.installed,
      basis: model.basis,
      fromClass: model.fromClass,
    })),
    unavailable: plan.unavailable.map(({ service, reason }) => ({ kind: SERVICE_TO_KIND[service], reason })),
    downloadBytes: plan.downloadBytes,
    totalBytes: plan.totalBytes,
    memoryBytes: plan.memoryBytes,
    memoryBudgetBytes: plan.memoryBudgetBytes,
    ...optional('diskFreeBytes', plan.diskFreeBytes),
    fits: plan.fits,
    reasons: [...plan.reasons],
    ...(plan.device ? { device: plan.device } : {}),
  };
}

const PROGRESS_PHASES = new Set<LocalAiProgress['phase']>(['plan', 'download', 'start', 'register', 'done', 'failed']);

export function toLocalProgress(progress: Ad4mLocalProgress): LocalAiProgress {
  // The executor documents six phases as a string; one it adds later reads as the step before done.
  const phase = PROGRESS_PHASES.has(progress.phase as LocalAiProgress['phase'])
    ? (progress.phase as LocalAiProgress['phase'])
    : 'register';
  return {
    phase,
    item: progress.item ?? '',
    itemDoneBytes: progress.itemDoneBytes,
    itemTotalBytes: progress.itemTotalBytes,
    doneBytes: progress.doneBytes,
    totalBytes: progress.totalBytes,
    detail: progress.detail ?? '',
  };
}

export function toLocalStatus(status: Ad4mLocalStatus): LocalAiStatus {
  return {
    installed: status.installed,
    installing: status.installing,
    autostart: status.autostart,
    runtimes: status.runtimes.map((runtime) => ({
      id: runtime.runtimeId,
      version: runtime.version,
      build: runtime.build,
      kinds: toKinds(runtime.services),
      phase: runtime.phase,
      ...optional('port', runtime.port),
      restarts: runtime.restarts,
      detail: runtime.detail ?? '',
      ...(runtime.endpointId ? { endpointId: runtime.endpointId } : {}),
      onGpu: runtime.onGpu,
      ...optional('gpuBytes', runtime.gpuBytes),
    })),
    models: status.models.map((model) => ({
      kind: SERVICE_TO_KIND[model.service],
      model: model.modelId,
      ...(model.model ? { modelId: model.model } : {}),
    })),
  };
}

// ── Endpoints ─────────────────────────────────────────────────────────────────

export interface AiEndpointForm {
  /** Set when editing, absent when adding — the only thing that decides which the save is. */
  id?: string;
  /** Empty saves under a name made from the kind and port. */
  name: string;
  /**
   * Which service the endpoint is — one of `AI_SERVICES`. Held rather than derived from the URL, so
   * choosing a service fills in its address and the address stays editable afterwards.
   */
  service: string;
  kind: AiEndpointKind;
  baseUrl: string;
  /**
   * A key typed into the form, to send — empty when none has been. Never a key the backend holds:
   * the backend never returns one, so an edit that leaves this empty keeps the stored key.
   */
  apiKey: string;
  /** The backend holds a key for this endpoint. False for a new one. */
  apiKeyStored: boolean;
  /** The address the stored key was set for. A key goes only there, so moving away needs it again. */
  apiKeyBaseUrl: string;
  /** The stored key is to be removed on save. Typing a new key replaces it instead. */
  apiKeyRemoved: boolean;
  /**
   * The context ceiling as typed, in tokens — empty for none. Text rather than a number so an empty
   * field is a state the form can hold; `maxContextProblem` refuses one that is not a whole number.
   */
  maxContext: string;
  /** Not shown, carried so an edit does not drop what was set elsewhere (a config file). */
  requestTimeoutSecs?: number;
  maxConcurrent?: number;
}

/**
 * The servers worth not typing an address for. Choosing one sets the kind and a starting address;
 * the address stays editable, since a local server is as often on another port as on its default.
 * The local ones come first: a model server on the node's own machine is what most setups want.
 */
export const AI_SERVICES: { id: string; label: string; kind: AiEndpointKind; baseUrl: string }[] = [
  { id: 'ollama', label: 'Ollama', kind: 'ollama', baseUrl: 'http://127.0.0.1:11434' },
  { id: 'llama-server', label: 'llama-server', kind: 'llama-server', baseUrl: 'http://127.0.0.1:9931' },
  { id: 'vllm', label: 'vLLM', kind: 'vllm', baseUrl: 'http://127.0.0.1:8000' },
  { id: 'speech', label: 'Speech server (speaches)', kind: 'openai-audio', baseUrl: 'http://127.0.0.1:8000' },
  { id: 'anthropic', label: 'Anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com' },
  { id: 'openai', label: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'openrouter', label: 'OpenRouter', kind: 'openai-compatible', baseUrl: 'https://openrouter.ai/api/v1' },
  {
    id: 'gemini',
    label: 'Google Gemini',
    kind: 'openai-compatible',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
  },
  { id: 'groq', label: 'Groq', kind: 'openai-compatible', baseUrl: 'https://api.groq.com/openai/v1' },
];

/** The service for a server no preset describes: OpenAI's format, at an address somebody types. */
export const CUSTOM_SERVICE = 'custom';

export const EMPTY_ENDPOINT_FORM: AiEndpointForm = {
  name: '',
  service: 'ollama',
  kind: 'ollama',
  baseUrl: 'http://127.0.0.1:11434',
  apiKey: '',
  apiKeyStored: false,
  apiKeyBaseUrl: '',
  apiKeyRemoved: false,
  maxContext: '',
};

/** The service a saved endpoint matches: by kind and address, else by kind alone, else custom. */
function serviceOf(kind: AiEndpointKind, baseUrl: string): string {
  const url = baseUrl.trim().replace(/\/+$/, '');
  const sameKind = AI_SERVICES.filter((s) => s.kind === kind);
  return (
    (sameKind.find((s) => s.baseUrl === url) ?? (kind === 'openai-compatible' ? undefined : sameKind[0]))?.id ??
    CUSTOM_SERVICE
  );
}

/** The service a choice leaves the form on: its kind and starting address, or custom's kind with the address kept. */
export function withService(form: AiEndpointForm, id: string): AiEndpointForm {
  const service = AI_SERVICES.find((s) => s.id === id);
  if (!service) return { ...form, service: CUSTOM_SERVICE, kind: 'openai-compatible' };
  return { ...form, service: service.id, kind: service.kind, baseUrl: service.baseUrl };
}

export function endpointFormFrom(endpoint: AiEndpoint): AiEndpointForm {
  return {
    id: endpoint.id,
    name: endpoint.name,
    service: serviceOf(endpoint.kind, endpoint.baseUrl),
    kind: endpoint.kind,
    baseUrl: endpoint.baseUrl,
    apiKey: '',
    apiKeyStored: endpoint.hasApiKey,
    apiKeyBaseUrl: endpoint.hasApiKey ? endpoint.baseUrl : '',
    apiKeyRemoved: false,
    maxContext: endpoint.maxContext ? String(endpoint.maxContext) : '',
    ...(endpoint.requestTimeoutSecs ? { requestTimeoutSecs: endpoint.requestTimeoutSecs } : {}),
    ...(endpoint.maxConcurrent ? { maxConcurrent: endpoint.maxConcurrent } : {}),
  };
}

/** The form, folded back into what the port takes. `name` must already be settled — see `endpointName`. */
export function toEndpointDraft(form: AiEndpointForm, name: string): AiEndpointDraft {
  const maxContext = maxContextOf(form);
  return {
    name,
    kind: form.kind,
    baseUrl: form.baseUrl.trim(),
    ...apiKeyOf(form),
    ...(maxContext ? { maxContext } : {}),
    ...(form.requestTimeoutSecs ? { requestTimeoutSecs: form.requestTimeoutSecs } : {}),
    ...(form.maxConcurrent ? { maxConcurrent: form.maxConcurrent } : {}),
  };
}

/**
 * The key the save sends: the one typed, or `''` to remove the stored one, or nothing at all — which
 * keeps whatever the backend holds, and for a new endpoint means it has none.
 */
function apiKeyOf(form: AiEndpointForm): { apiKey?: string } {
  const typed = form.apiKey.trim();
  if (typed) return { apiKey: typed };
  return form.apiKeyStored && form.apiKeyRemoved ? { apiKey: '' } : {};
}

/**
 * Why the key stands in the way of saving, or empty when it does not.
 *
 * A stored key goes only to the address it was set for, and the backend refuses an update that
 * moves the address while keeping the key. Said here, in front of the Save button, rather than left
 * for the backend's refusal: the fix is in this form, and it is to type the key again or remove it.
 */
export function apiKeyProblem(form: AiEndpointForm): string {
  const keepsStoredKey = form.apiKeyStored && !form.apiKeyRemoved && !form.apiKey.trim();
  if (!keepsStoredKey || sameAddress(form.apiKeyBaseUrl, form.baseUrl)) return '';
  return 'The key is sent only to the address it was set for. Type it again for the new address, or remove it.';
}

/**
 * The backend's own test of "the same address": equal as parsed URLs, or as strings when either does
 * not parse. Matched rather than approximated, so the form refuses exactly what the backend would.
 */
function sameAddress(stored: string, sent: string): boolean {
  try {
    return new URL(stored).href === new URL(sent.trim()).href;
  } catch {
    return stored === sent.trim();
  }
}

function maxContextOf(form: AiEndpointForm): number | undefined {
  const text = form.maxContext.trim();
  return /^[1-9]\d*$/.test(text) ? Number(text) : undefined;
}

/**
 * Why the typed ceiling cannot be saved, or empty when it can — including when there is none.
 *
 * Refused rather than dropped, because saving without it would remove whatever the endpoint had.
 * Said in words because the refusal is a disabled Save button, which does not say which field.
 */
export function maxContextProblem(form: AiEndpointForm): string {
  if (!form.maxContext.trim() || maxContextOf(form) !== undefined) return '';
  return 'A whole number of tokens, such as 32768 — or leave it empty.';
}

export function endpointFormComplete(form: AiEndpointForm): boolean {
  return !!form.baseUrl.trim() && !maxContextProblem(form) && !apiKeyProblem(form);
}

/**
 * The name an endpoint saves under: the one typed, or its kind and port, suffixed while another
 * endpoint has it — the executor keeps names unique.
 */
export function endpointName(form: Pick<AiEndpointForm, 'name' | 'kind' | 'baseUrl'>, taken: string[]): string {
  const typed = form.name.trim();
  if (typed) return typed;
  let port = '';
  try {
    port = new URL(form.baseUrl.trim()).port;
  } catch {
    // An address that does not parse is the backend's to refuse; the name needs no port.
  }
  const base = `${ENDPOINT_KIND_LABELS[form.kind]}${port ? ` ${port}` : ''}`;
  let name = base;
  for (let n = 2; taken.includes(name); n++) name = `${base} (${n})`;
  return name;
}

// ── Display ───────────────────────────────────────────────────────────────────

export const MODEL_KIND_LABELS: Record<AiModelKind, string> = {
  llm: 'Chat',
  embedding: 'Search',
  transcription: 'Transcription',
  speech: 'Speech',
};

const ENDPOINT_KIND_LABELS: Record<AiEndpointKind, string> = {
  ollama: 'Ollama',
  'llama-server': 'llama-server',
  vllm: 'vLLM',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  'openai-audio': 'Speech server',
  'openai-compatible': 'OpenAI-compatible',
};

/** `localhost:11434` from `http://127.0.0.1:11434`, for a sentence. */
export function hostOf(baseUrl: string): string {
  try {
    const url = new URL(baseUrl);
    const loopback = ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname);
    return `${loopback ? 'localhost' : url.hostname}${url.port ? `:${url.port}` : ''}`;
  } catch {
    return baseUrl;
  }
}

function countOf(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** A model plus everything its row displays, so the template renders fields rather than deriving them. */
export interface AiModelView extends AiModel {
  kindLabel: string;
  /** The endpoint's name, or empty where this connection may not see endpoints. */
  endpointName: string;
  /** Where it stands, in words. */
  statusText: string;
  /** True once its server says it can answer. */
  ready: boolean;
}

export function statusText(status: AiModelStatus): string {
  const why = status.detail ? ` — ${status.detail}` : '';
  switch (status.state) {
    case 'ready':
      return 'Ready';
    case 'pulling':
      return `Downloading ${status.progress ?? 0}%`;
    case 'missing':
      return `The server does not have this model${why}`;
    case 'endpoint-down':
      return `The server is not answering${why}`;
    default:
      return `Not checked yet${why}`;
  }
}

export function describeModel(model: AiModel, endpoints: AiEndpoint[]): AiModelView {
  return {
    ...model,
    kindLabel: MODEL_KIND_LABELS[model.kind],
    endpointName: endpoints.find((e) => e.id === model.endpointId)?.name ?? '',
    statusText: statusText(model.status),
    ready: model.status.state === 'ready',
  };
}

/** An endpoint plus what its row displays. */
export interface AiEndpointView extends AiEndpoint {
  kindLabel: string;
  /** Its health in words — "Answering · 3 models", "The key was refused". */
  healthText: string;
  /** False when the last check found it unreachable or refusing the key. */
  healthy: boolean;
  /** How many of this node's models run on it. */
  modelCount: number;
  /**
   * Can be edited and removed as a server. False for one the backend runs itself (local AI), which
   * is changed through "Local AI" instead — the backend refuses an edit or a removal of it.
   */
  editable: boolean;
}

/**
 * What a server that did not answer says. A managed one is started from "Local AI", and the
 * backend's own detail for it names an RPC, so it is not repeated.
 */
function unreachableText(endpoint: AiEndpoint): string {
  if (endpoint.managed) return 'Not running. Start it under Local AI.';
  return endpoint.health.detail ? `Not answering — ${endpoint.health.detail}` : 'Not answering';
}

export function describeEndpoint(endpoint: AiEndpoint, models: AiModel[]): AiEndpointView {
  const { health } = endpoint;
  const healthText =
    health.state === 'reachable'
      ? `Answering · ${countOf(health.models.length, 'model', 'models')}`
      : health.state === 'unauthorized'
        ? 'The key was refused'
        : health.state === 'unreachable'
          ? unreachableText(endpoint)
          : 'Not checked yet';
  return {
    ...endpoint,
    kindLabel: endpoint.managed ? 'Local AI' : ENDPOINT_KIND_LABELS[endpoint.kind],
    healthText,
    healthy: health.state === 'reachable' || health.state === 'unknown',
    modelCount: models.filter((m) => m.endpointId === endpoint.id).length,
    editable: !endpoint.managed,
  };
}

/** A server found on the node's machine, with what its row says. */
export interface AiDetectedView extends AiDetectedEndpoint {
  /** "Ollama at localhost:11434". */
  label: string;
  /** "Serves 3 models". */
  detail: string;
}

export function describeDetected(found: AiDetectedEndpoint): AiDetectedView {
  return {
    ...found,
    label: `${ENDPOINT_KIND_LABELS[found.kind]} at ${hostOf(found.baseUrl)}`,
    detail: found.models.length ? `Serves ${countOf(found.models.length, 'model', 'models')}` : 'Serves no model yet',
  };
}

/** "3.1 GB", or "480 MB" below a gigabyte — never "0 MB" for something that has a size. */
export function sizeText(bytes: number): string {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;
}

const BACKEND_LABELS: Record<string, string> = {
  cpu: 'the CPU',
  metal: 'Metal',
  vulkan: 'Vulkan',
  cuda: 'CUDA',
  rocm: 'ROCm',
};

const backendLabel = (backend: string) => BACKEND_LABELS[backend] ?? backend;

const kindsText = (kinds: AiModelKind[]) => kinds.map((kind) => MODEL_KIND_LABELS[kind]).join(', ');

/** The machine in a line: its processor and memory. */
export function deviceText(hardware: LocalAiHardware): string {
  return `${hardware.cpu || hardware.arch} · ${sizeText(hardware.ramBytes)} memory`;
}

/** One line per GPU: "Test GPU · integrated · 4.0 GB", "Test GPU · unified memory". */
export function gpuText(gpu: LocalAiHardware['gpus'][number]): string {
  if (gpu.type === 'unified') return `${gpu.name} · unified memory`;
  return [gpu.name, gpu.type, gpu.vramBytes ? sizeText(gpu.vramBytes) : ''].filter(Boolean).join(' · ');
}

/** What the models would compute with: the best backend found besides the CPU, else the CPU. */
export function computeText(hardware: LocalAiHardware): string {
  const gpuBackends = hardware.backends.filter((backend) => backend !== 'cpu');
  return gpuBackends.length
    ? `Can run models on the GPU with ${gpuBackends.map(backendLabel).join(' or ')}`
    : 'Runs models on the CPU: no usable GPU was found';
}

/** A row of what an install brings: a model or a server program, and how big it is. */
export interface LocalAiPlanItem {
  /** The row's identity, what a page keeps it by while its fields change. */
  id: string;
  label: string;
  name: string;
  sizeText: string;
  /** A model's licence and the memory it uses, which an install agrees to. Empty for a server program. */
  detail: string;
  /** Already downloaded. */
  done: boolean;
}

export function planItems(plan: LocalAiPlan): LocalAiPlanItem[] {
  return [
    ...plan.models.map((model) => ({
      id: `model:${model.kind}:${model.model}`,
      label: MODEL_KIND_LABELS[model.kind],
      name: model.model,
      sizeText: model.installed ? 'Downloaded' : sizeText(model.sizeBytes),
      detail: `${model.license} licence · uses ${sizeText(model.memoryBytes)} of memory`,
      done: model.installed,
    })),
    ...plan.runtimes.map((runtime) => ({
      id: `runtime:${runtime.id}`,
      label: 'Model server',
      name: `${runtime.id} ${runtime.version} · ${backendLabel(runtime.backend)}`,
      sizeText: runtime.installed ? 'Downloaded' : sizeText(runtime.sizeBytes),
      detail: '',
      done: runtime.installed,
    })),
  ];
}

/** "Downloads 3.1 GB · fits this device". */
export function planSummary(plan: LocalAiPlan): string {
  const download = plan.downloadBytes > 0 ? `Downloads ${sizeText(plan.downloadBytes)}` : 'Everything is downloaded';
  return `${download} · ${plan.fits ? 'fits this device' : 'does not fit this device'}`;
}

/**
 * What the plan was chosen by, where a reader would otherwise assume it was measured: the kinds
 * nothing was measured for on this class of device, which take the smallest model there is; and the
 * backend the node's settings hold it to, which the plan follows rather than the best one found.
 */
export function planNotes(plan: LocalAiPlan): string[] {
  const notes: string[] = [];
  const defaults = plan.models.filter((model) => model.basis === 'default');
  if (defaults.length) {
    const kinds = defaults.map((model) => MODEL_KIND_LABELS[model.kind].toLowerCase()).join(', ');
    notes.push(
      `No measurements exist for this class of device (${plan.hardwareClass}), so the plan takes the smallest model for ${kinds}`,
    );
  }
  if (plan.device) notes.push(`Settings limit local AI to ${backendLabel(plan.device)}`);
  return notes;
}

/**
 * Folds one progress event into the install's progress so far.
 *
 * A `plan` event starts an install over; otherwise the bytes done never go backwards within one
 * install, so an event that arrives late does not make the bar jump back.
 */
export function reduceProgress(prev: LocalAiProgress | null, event: LocalAiProgress): LocalAiProgress {
  if (!prev || event.phase === 'plan' || prev.phase === 'done' || prev.phase === 'failed') return event;
  if (event.totalBytes !== prev.totalBytes) return event;
  return { ...event, doneBytes: Math.max(prev.doneBytes, event.doneBytes) };
}

export interface LocalAiProgressView {
  /** 0–100, over everything the install downloads. */
  percent: number;
  text: string;
  failed: boolean;
}

export function progressView(progress: LocalAiProgress): LocalAiProgressView {
  const percent =
    progress.phase === 'done'
      ? 100
      : progress.totalBytes > 0
        ? Math.min(100, Math.round((progress.doneBytes / progress.totalBytes) * 100))
        : 0;
  const text = (() => {
    switch (progress.phase) {
      case 'plan':
        return 'Checking what to download';
      case 'download':
        // Every file is in: the backend starts the servers next, which for a large model takes a while
        // and sends no event of its own.
        if (progress.totalBytes > 0 && progress.doneBytes >= progress.totalBytes) return 'Starting the model servers';
        return progress.item
          ? `Downloading ${progress.item} — ${sizeText(progress.itemDoneBytes)} of ${sizeText(progress.itemTotalBytes)}`
          : 'Downloading';
      case 'start':
        return 'Starting the model servers';
      case 'register':
        return 'Registering the models';
      case 'done':
        return 'Installed';
      case 'failed':
        return progress.detail ? `The install failed — ${progress.detail}` : 'The install failed';
    }
  })();
  return { percent, text, failed: progress.phase === 'failed' };
}

/** A server program as its row says it: what it serves, how it runs, on what. */
export interface LocalAiRuntimeView {
  /** The server's id: the row's identity, what a page keeps it by while its fields change. */
  id: string;
  label: string;
  stateText: string;
  /** Running, and on the GPU where a GPU build was checked. */
  ok: boolean;
  /**
   * How the row is drawn: `success` running as it should; `idle` not running and nothing wrong —
   * never started, or stopped on purpose; `warning` anything else (starting, restarting, failed, or
   * running on the CPU when the GPU build found no device).
   */
  tone: 'success' | 'idle' | 'warning';
}

const PHASE_TEXT: Record<NonNullable<LocalAiRuntimeStatus['phase']>, string> = {
  starting: 'Starting',
  running: 'Running',
  restarting: 'Restarting',
  stopped: 'Stopped',
  failed: 'Failed',
};

export function runtimeView(runtime: LocalAiRuntimeStatus): LocalAiRuntimeView {
  const parts = [runtime.phase ? PHASE_TEXT[runtime.phase] : 'Not running'];
  if (runtime.phase === 'running' && runtime.onGpu === true) {
    parts.push(runtime.gpuBytes ? `on the GPU (${sizeText(runtime.gpuBytes)})` : 'on the GPU');
  }
  if (runtime.phase === 'running' && runtime.onGpu === false) parts.push('on the CPU: the GPU build found no device');
  if (runtime.restarts > 0) parts.push(`restarted ${runtime.restarts} ${runtime.restarts === 1 ? 'time' : 'times'}`);
  if (runtime.detail) parts.push(runtime.detail);
  const backend = runtime.build.split('-').pop() ?? '';
  const ok = runtime.phase === 'running' && runtime.onGpu !== false;
  const idle = (!runtime.phase || runtime.phase === 'stopped') && !runtime.detail;
  return {
    id: runtime.id,
    label: `${kindsText(runtime.kinds)} · ${runtime.id} ${runtime.version}${backend ? ` · ${backendLabel(backend)}` : ''}`,
    stateText: parts.join(' · '),
    ok,
    tone: ok ? 'success' : idle ? 'idle' : 'warning',
  };
}

/** Everything the "Local AI" section shows, from what the backend last said. */
export interface LocalAiView {
  /** The machine and the plan have been read. */
  loaded: boolean;
  device: string;
  gpus: string[];
  compute: string;
  budget: string;
  notes: string[];
  items: LocalAiPlanItem[];
  unavailable: string[];
  reasons: string[];
  /** How the plan was chosen, where it was not by measurement on this class of device. */
  planNotes: string[];
  fits: boolean;
  summary: string;
  /** "Install (2.5 GB)", or "Install the rest (2.5 GB)" where part of the plan is installed. */
  installLabel: string;
  /**
   * Something is installed. Not necessarily the whole plan: an install can name kinds, and the rest
   * stays to fetch — see `incomplete`. The backend never installs on its own; an app asking for a
   * default model nobody installed is refused until somebody here installs it.
   */
  installed: boolean;
  /** Installed, and the plan still has something not downloaded, which an install fetches. */
  incomplete: boolean;
  installing: boolean;
  /** Every server program is running. */
  running: boolean;
  /**
   * At least one runs in some state — running, starting, restarting or failed — so there is something
   * to stop. A failed server stays the backend's until it is stopped.
   */
  anyRunning: boolean;
  /**
   * At least one is not running and not on its way: never started, stopped, or failed. A start starts
   * those, a failed one included, so a failed server is offered both Start and Stop.
   */
  canStart: boolean;
  runtimes: LocalAiRuntimeView[];
  progress: LocalAiProgressView | null;
  /** An install can be started now. */
  canInstall: boolean;
}

export function describeLocalAi(input: {
  hardware: LocalAiHardware | null;
  plan: LocalAiPlan | null;
  status: LocalAiStatus | null;
  progress: LocalAiProgress | null;
  /** An install call from here is in flight. */
  installingHere: boolean;
  /**
   * This connection may install: it holds the node's operator credential. The executor refuses a
   * grant, whatever it holds, so a non-operator is never in a state where Install is enabled.
   */
  operator: boolean;
}): LocalAiView {
  const { hardware, plan, status, progress } = input;
  // Progress still under way counts too: an install the launcher started after the status was read.
  const underWay = !!progress && progress.phase !== 'done' && progress.phase !== 'failed';
  const installing = input.installingHere || !!status?.installing || underWay;
  const runtimes = status?.runtimes ?? [];
  const runningCount = runtimes.filter((r) => r.phase === 'running').length;
  const liveCount = runtimes.filter((r) => r.phase !== null && r.phase !== 'stopped').length;
  const installed = !!status?.installed;
  // An install with no kinds named installs the whole plan, so the rest is one more install away.
  const incomplete = installed && !!plan && [...plan.models, ...plan.runtimes].some((item) => !item.installed);
  const size = plan && plan.downloadBytes > 0 ? ` (${sizeText(plan.downloadBytes)})` : '';
  return {
    loaded: !!hardware && !!plan,
    device: hardware ? deviceText(hardware) : '',
    gpus: hardware?.gpus.map(gpuText) ?? [],
    compute: hardware ? computeText(hardware) : '',
    budget: plan ? `The models may use up to ${sizeText(plan.memoryBudgetBytes)} of memory` : '',
    notes: hardware?.notes ?? [],
    items: plan ? planItems(plan) : [],
    unavailable: plan?.unavailable.map((u) => `${MODEL_KIND_LABELS[u.kind]}: ${u.reason}`) ?? [],
    reasons: plan?.reasons ?? [],
    planNotes: plan ? planNotes(plan) : [],
    fits: !!plan?.fits,
    summary: plan ? planSummary(plan) : '',
    installLabel: incomplete ? `Install the rest${size}` : `Install${size}`,
    installed,
    incomplete,
    installing,
    running: runtimes.length > 0 && runningCount === runtimes.length,
    anyRunning: liveCount > 0,
    // With none listed, Start stays offered, as it was before a failed server could be started.
    canStart:
      !runtimes.length || runtimes.some((r) => r.phase === null || r.phase === 'stopped' || r.phase === 'failed'),
    runtimes: runtimes.map(runtimeView),
    // Shown while an install runs, and after one fails until the next starts: a failure says why.
    progress: progress && (installing || progress.phase === 'failed') ? progressView(progress) : null,
    canInstall: input.operator && !!plan?.fits && !installing,
  };
}

const aiKinds: Record<string, string> = { LLM: 'llm', EMBEDDING: 'embedding', TRANSCRIPTION: 'transcription', SPEECH: 'speech' };
const endpointKindOf: Record<string, string> = {
  OLLAMA: 'ollama', LLAMA_SERVER: 'llama-server', VLLM: 'vllm', OPEN_AI: 'openai',
  ANTHROPIC: 'anthropic', OPEN_AI_AUDIO: 'openai-audio', OPEN_AI_COMPATIBLE: 'openai-compatible',
};
const asRow = (v: unknown): Record<string, any> => (v && typeof v === 'object' ? v as Record<string, any> : {});
const asRows = (v: unknown): Record<string, any>[] => (Array.isArray(v) ? v as Record<string, any>[] : []);

/** What the page shows of the host's AI, from the host's own answers. */
export function shown(input: {
  models: unknown; endpoints: unknown; detected: unknown; defaultIds: unknown[];
  hardware: unknown; plan: unknown; status: unknown; progress: unknown;
  useLocal: boolean; installingHere: boolean; operator: boolean;
}) {
  const models = asRows(input.models), endpoints = asRows(input.endpoints);
  const defaults = new Set(input.defaultIds.filter(Boolean));
  const localAi = input.useLocal ? describeLocalAi({
    hardware: toLocalHardware(input.hardware as Ad4mLocalHardware),
    plan: toLocalPlan(input.plan as Ad4mLocalPlan),
    status: toLocalStatus(input.status as Ad4mLocalStatus),
    progress: input.progress ? toLocalProgress(input.progress as Ad4mLocalProgress) : null,
    installingHere: input.installingHere, operator: input.operator,
  }) : { loaded: false, installed: false, installing: false, items: [], gpus: [], runtimes: [], notes: [], planNotes: [], reasons: [], unavailable: [] };
  const publicEndpoints = endpoints.slice(0, 100).map(e => ({
    id: String(e.id), name: String(e.name), baseUrl: String(e.baseUrl), kind: endpointKindOf[String(e.kind)] ?? 'openai-compatible',
    hasApiKey: Boolean(e.hasApiKey), capabilities: [] as string[], managed: Boolean(e.managed),
    health: { state: String(asRow(e.health).state ?? 'unknown').toLowerCase(), detail: String(asRow(e.health).detail ?? ''), models: (asRow(e.health).servedModels ?? []) as string[] },
  }));
  const publicModels = models.slice(0, 100).map(m => ({
    id: String(m.id), name: String(m.name), kind: aiKinds[String(m.modelType)] ?? 'llm',
    endpointId: String(m.endpointId), remoteModel: String(m.remoteModel), isDefault: defaults.has(m.id),
    status: toModelStatus(m.status),
  }));
  return {
    localAi,
    aiDetectedEndpoints: asRows(input.detected).map(e => describeDetected({ kind: endpointKindOf[String(e.kind)] ?? 'openai-compatible', baseUrl: String(e.baseUrl), capabilities: [], models: (e.servedModels ?? []) as string[] })),
    aiModels: publicModels.map(m => describeModel(m, publicEndpoints)),
    aiEndpoints: publicEndpoints.map(e => describeEndpoint(e, publicModels)),
  };
}
