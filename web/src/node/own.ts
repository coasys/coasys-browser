/**
 * What a person sees as one thing and the executor answers in several calls: who I am, the AI on this machine, trying a
 * model, an app that asks to be let in. Each is a read or a deed the description names under `by`, and stands beside the
 * plain ones in the same trees. Like `description.json`, this file may name calls, and nothing outside the adapters does.
 */
import { AI_SERVER_INSTALL_LINKS, Literal } from '@coasys/ad4m';
import { toLocalHardware, toLocalPlan, toLocalProgress, toLocalStatus, toModelStatus } from '../../../.we/packages/backend-system/ad4m/src/modelAdminAdapter';
import { describeLocalAi } from '../../../.we/packages/app-shell/src/shared/stores/runtime/localAiView';
import { EMPTY_ENDPOINT_FORM, endpointFormFrom, endpointName, withService, apiKeyProblem, maxContextProblem, toEndpointDraft, describeDetected, describeEndpoint, describeModel } from '../../../.we/packages/app-shell/src/shared/stores/runtime/aiModelDraft';


import { pictureFrom, profileFrom } from '../ad4m/people';
import { RELAY_DEEDS, RELAY_READS } from './relay';
import { HOST_DEEDS, HOST_READS, type Load } from './host';
import { PASSING } from './description';
import type { Rpc, RpcError } from './rpc';
import { NAMELESS, nameIn, SCHEME, SPACE } from '../ad4m/reader';
import { DRAFT_NAME } from '../me/public';

/** What the program around this page can do that the node can not: fetch a model somebody chose, and tell what a profile was before this computer joined. */
export interface Chooser { choices(): Promise<{ id: string; size: number; memory: number; licence: string; here: boolean; on: boolean }[]>; use(id: string, others: string[]): Promise<void>; stop(): void; now(): { phase: string; id: string; done: number; total: number; problem: string } | undefined; was(): { did: string; links: Link['data'][] } | undefined; changed(f: () => void): void }

type Row = Record<string, unknown>;
export interface Own { rpc: Rpc; allows?(method: string): boolean; /** Kept between reads, for as long as the line is there. */ kept: Map<string, unknown>; /** Reads the things of this name again. */ again(noun: string): void; /** What the program around this page measures of the node's process. */ load?(): Promise<Load>; chooser?: Chooser }

const once = async <T>(o: Own, key: string, ms: number, read: () => Promise<T>): Promise<T> => {
  const had = o.kept.get(key) as { at: number; value: Promise<T> } | undefined;
  if (had && Date.now() - had.at < ms) return had.value;
  const value = read();
  o.kept.set(key, { at: Date.now(), value });
  value.catch(() => o.kept.delete(key));
  return value;
};
const GB = 1e9;
export const size = (n: number): string => (n >= GB ? `${(n / GB).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);
/** Memory is counted in the other giga: a card says 24 GB and has that many. */
const memory = (n: number): string => `${Math.round(n / 2 ** 30)} GB`;

// ---- who I am ----

const ME = 'we://profile';
const WORDS: Record<string, string> = { name: 'we://first_name', last: 'we://last_name', handle: 'we://handle', about: 'we://bio' };
interface Link { author?: string; timestamp?: string; proof?: unknown; data: { source: string; predicate?: string | null; target: string } }
const FILES = 'file-storage';
const mine = (rpc: Rpc) => rpc.call('agent.get') as Promise<{ did: string; perspective?: { links: Link[] } | null }>;

/**
 * A computer that joins an identity publishes its own empty profile over the one that was there. What was there is written
 * again, once, and signed by this computer.
 */
async function giveBack({ rpc, kept, chooser }: Own, me: Awaited<ReturnType<typeof mine>>): Promise<boolean> {
  const was = chooser?.was();
  const about = (l: { source: string }) => ['we://profile', 'we://location', 'flux://profile', 'ad4m://profile'].includes(l.source);
  const links = was?.links.filter(about) ?? [];
  if (!links.length || kept.has('given back') || (me.perspective?.links ?? []).some((l) => about(l.data))) return false;
  if (((await rpc.call('identity.status')) as { did?: string | null }).did !== was!.did) return false;
  kept.set('given back', true);
  await publish(rpc, links, () => false);
  return true;
}
async function profile(o: Own): Promise<Row> {
  const { rpc, kept } = o;
  let me = await mine(rpc);
  if (await giveBack(o, me).catch((e) => (console.warn('a profile', e), false))) me = await mine(rpc);
  const links = me.perspective?.links ?? [];
  const said = profileFrom(me.did, links.map((l) => l.data));
  const word = (p: string) => { const t = links.filter((l) => l.data.source === ME && l.data.predicate === p).at(-1)?.data.target; try { return t ? String(Literal.fromUrl(t).get()) : ''; } catch { return ''; } };
  const own = Object.values(WORDS).some((p) => word(p));
  let picture = said.picture;
  if (picture && !picture.startsWith('data:')) {
    const at = picture;
    picture = (kept.get(at) as string | undefined) ?? pictureFrom(((await rpc.call('expression.get', { url: at }).catch(() => null)) as { data?: unknown } | null)?.data);
    if (picture) kept.set(at, picture);
  }
  return { did: me.did, name: own ? word(WORDS.name) : said.name, last: word(WORDS.last), handle: word(WORDS.handle), about: own ? word(WORDS.about) : said.about, picture: picture ?? null };
}

async function saveProfile(o: Own, values: Row): Promise<unknown> {
  const { rpc } = o;
  const add: Link['data'][] = [];
  const gone = new Set<string>();
  for (const [field, predicate] of Object.entries(WORDS)) if (field in values) {
    gone.add(predicate);
    const text = String(values[field] ?? '').trim();
    if (text) add.push({ source: ME, predicate, target: Literal.from(text).toUrl() });
  }
  if ('picture' in values) {
    gone.add('we://profile_image');
    const uri = String(values.picture ?? '');
    const type = /^data:(image\/[\w+.-]+);base64,/.exec(uri)?.[1];
    if (uri && !type) throw { code: 400, message: 'This is not a picture' } satisfies RpcError;
    // Asked for by its address first: that is what installs the language when it is not there yet.
    if (uri) {
      await rpc.call('language.get', { address: FILES });
      const url = (await rpc.call('expression.create', { content: JSON.stringify({ data_base64: uri, name: 'profile', file_type: type }), languageAddress: FILES })) as string;
      o.kept.set(url, uri);
      add.push({ source: ME, predicate: 'we://profile_image', target: url });
    }
  }
  await publish(rpc, add, (l) => l.source === ME && gone.has(l.predicate ?? ''));
  return true;
}
/** Adds to the profile, and takes away what `goes`. */
async function publish(rpc: Rpc, add: Link['data'][], goes: (l: Link['data']) => boolean): Promise<void> {
  // Links are signed in a space of their own, which goes again: the executor signs nothing outside one.
  let signed: Link[] = [];
  if (add.length) {
    const { uuid } = (await rpc.call('perspective.create', { name: PASSING })) as { uuid: string };
    try {
      signed = (await rpc.call('perspective.addLinks', { uuid, links: add, status: 'SHARED' })) as Link[];
    } finally {
      await rpc.call('perspective.remove', { uuid });
    }
  }
  const kept = ((await mine(rpc)).perspective?.links ?? []).filter((l) => !goes(l.data));
  const plain = (l: Link) => { const { key, signature, valid, invalid, anchor } = (l.proof ?? {}) as Row; return { author: l.author, timestamp: l.timestamp, data: { source: l.data.source, target: l.data.target, ...(l.data.predicate ? { predicate: l.data.predicate } : {}) }, proof: Object.fromEntries(Object.entries({ key, signature, valid, invalid, anchor }).filter(([, v]) => v !== undefined && v !== null)) }; };
  await rpc.call('agent.updateProfile', { publicPerspective: { links: [...kept, ...signed].map(plain) } });
}

// ---- public AI settings snapshot: no form drafts or secrets cross the port ----
const aiKinds: Record<string, string> = { LLM: 'llm', EMBEDDING: 'embedding', TRANSCRIPTION: 'transcription', SPEECH: 'speech' };
const rows = (v: unknown): Row[] => Array.isArray(v) ? v as Row[] : [];
const object = (v: unknown): Row => v && typeof v === 'object' ? v as Row : {};
async function aiSetup(o: Own): Promise<Row> {
  const permits = (method: string) => o.allows?.(method) ?? true;
  const read = async (method: string, params = {}): Promise<unknown> => permits(method) ? o.rpc.call(method, params) : null;
  const [models_, endpoints_, tasks_, defaults_] = await Promise.all([
    read('ai.models'), read('ai.endpoints'), read('ai.tasks'),
    Promise.all(Object.keys(aiKinds).map(modelType => read('ai.getDefaultModel', { modelType }))),
  ]);
  const models = rows(models_), endpoints = rows(endpoints_);
  // The page's actions are on the lists of the node, one thing each. A thing that came or changed elsewhere is in this
  // snapshot first: its list is read again, or its buttons would find nothing.
  for (const [noun, list] of [['Model', models], ['Endpoint', endpoints], ['Prompt', rows(tasks_)]] as const) {
    const now = JSON.stringify(list.map(({ status: _status, health: _health, ...it }) => it));
    if (o.kept.get(`aiSaw${noun}`) !== now) o.again(noun);
    o.kept.set(`aiSaw${noun}`, now);
  }
  const defaults = new Set(defaults_.map(v => object(v).id).filter(Boolean));
  const canConfigureAi = permits('ai.addModel'), canManageAiEndpoints = permits('ai.endpoints');
  const canUseLocalAi = permits('ai.localStatus'), canConfigureLocalAi = permits('ai.localInstall');
  const pending = [...((o.kept.get('aiPending') as Map<number, string> | undefined)?.values() ?? [])];
  let localAi: unknown = { loaded: false, installed: false, installing: false, items: [], gpus: [], runtimes: [], notes: [], planNotes: [], reasons: [], unavailable: [] };
  if (canUseLocalAi) {
    const [status_, hardware_, plan_] = await Promise.all([read('ai.localStatus'), read('ai.localHardware'), read('ai.localPlan')]);
    const progress = o.kept.get('progress');
    localAi = describeLocalAi({
      hardware: toLocalHardware(hardware_ as Parameters<typeof toLocalHardware>[0]),
      plan: toLocalPlan(plan_ as Parameters<typeof toLocalPlan>[0]),
      status: toLocalStatus(status_ as Parameters<typeof toLocalStatus>[0]),
      progress: progress ? toLocalProgress(progress as Parameters<typeof toLocalProgress>[0]) : null,
      installingHere: pending.includes('install') || pending.includes('useModel'), operator: canConfigureLocalAi,
    });
  }
  const endpointKinds: Record<string, Parameters<typeof describeEndpoint>[0]['kind']> = {
    OLLAMA: 'ollama', LLAMA_SERVER: 'llama-server', VLLM: 'vllm', OPEN_AI: 'openai',
    ANTHROPIC: 'anthropic', OPEN_AI_AUDIO: 'openai-audio', OPEN_AI_COMPATIBLE: 'openai-compatible',
  };
  const publicEndpoints = endpoints.slice(0, 100).map(e => ({
    id: String(e.id), name: String(e.name), baseUrl: String(e.baseUrl), kind: endpointKinds[String(e.kind)] ?? 'openai-compatible',
    hasApiKey: Boolean(e.hasApiKey), capabilities: [], managed: Boolean(e.managed),
    health: { state: String(object(e.health).state ?? 'unknown').toLowerCase() as Parameters<typeof describeEndpoint>[0]['health']['state'],
      detail: String(object(e.health).detail ?? ''), models: (object(e.health).servedModels ?? []) as string[] },
  }));
  const publicModels = models.slice(0, 100).map(m => ({
    id: String(m.id), name: String(m.name), kind: (aiKinds[String(m.modelType)] ?? 'llm') as Parameters<typeof describeModel>[0]['kind'],
    endpointId: String(m.endpointId), remoteModel: String(m.remoteModel), isDefault: defaults.has(m.id),
    status: toModelStatus(m.status as Parameters<typeof toModelStatus>[0]),
  }));
  return {
    canManageAi: permits('ai.models'), canConfigureAi, canManageAiEndpoints, canUseLocalAi, canConfigureLocalAi,
    // What one may not do is not on the page: why it is not, is.
    why: canConfigureAi ? '' : 'You can use these models, not change them: who runs this host adds models and servers.',
    aiSetupOptions: [...(canConfigureLocalAi ? ['local'] : []), ...(canConfigureAi ? ['server', 'skip'] : [])],
    pending, error: String(o.kept.get('aiError') ?? ''), localAi, aiDetectedEndpoints: rows(o.kept.get('detected')).map(e => describeDetected({ kind: endpointKinds[String(e.kind)] ?? 'openai-compatible', baseUrl: String(e.baseUrl), capabilities: [], models: (e.servedModels ?? []) as string[] })), aiInstallLinks: [{ label: 'Ollama', url: AI_SERVER_INSTALL_LINKS.ollama }, { label: 'speaches', url: AI_SERVER_INSTALL_LINKS.speaches }],
    aiModels: publicModels.map(m => describeModel(m, publicEndpoints)),
    aiEndpoints: publicEndpoints.map(e => describeEndpoint(e, publicModels)),
    aiTasks: rows(tasks_).slice(0, 100).map(t => ({ id: String(t.taskId ?? t.id), name: String(t.name ?? t.taskId ?? t.id), systemPrompt: String(t.systemPrompt ?? '') })),
  };
}
async function detectAiEndpoints(o: Own): Promise<boolean> { o.kept.set('detected', await o.rpc.call('ai.detectEndpoints')); o.again('AiSetup'); return true; }
function refreshAi(o: Own): Promise<boolean> { o.again('AiSetup'); return Promise.resolve(true); }
async function removeLocalAi(o: Own, values: Row): Promise<boolean> { await o.rpc.call('ai.localRemove', { deleteFiles: values.deleteFiles === true }); o.again('AiSetup'); o.again('LocalAi'); return true; }
async function setAiDefault(o: Own, _values: Row, row?: Row): Promise<boolean> { await o.rpc.call('ai.setDefaultModel', { id: row!.id, modelType: row!.modelType }); o.again('AiSetup'); o.again('Standard'); return true; }
// Reference pickers return tree addresses. The executor looks up the bare endpoint id.
function modelInput(values: Row, row?: Row): Row {
  const model = { ...object(values.model) };
  if (typeof model.endpointId === 'string') model.endpointId = model.endpointId.replace(/^Endpoint\//, '');
  // “–” at a step that may be left is an empty word, and the node takes no word for a yes or no.
  if (model.nativeTools === '') delete model.nativeTools;
  model.name = String(model.name ?? '').trim() || String(model.remoteModel ?? row?.remoteModel);
  return model;
}
async function updateAiModel(o: Own, values: Row, row?: Row): Promise<boolean> {
  await o.rpc.call('ai.updateModel', { id: row!.id, model: modelInput(values, row) });
  o.again('AiSetup'); o.again('Model'); return true;
}
async function addAiModel(o: Own, values: Row): Promise<unknown> {
  const model = modelInput(values);
  const id = await o.rpc.call('ai.addModel', { model });
  const current = await o.rpc.call('ai.getDefaultModel', { modelType: model.modelType }).catch(() => null);
  if (!current && (o.allows?.('ai.setDefaultModel') ?? true)) await o.rpc.call('ai.setDefaultModel', { id, modelType: model.modelType });
  o.again('AiSetup'); o.again('Model'); o.again('Standard'); return id;
}

const endpointKinds: Record<string, Parameters<typeof endpointFormFrom>[0]['kind']> = { OLLAMA: 'ollama', LLAMA_SERVER: 'llama-server', VLLM: 'vllm', OPEN_AI: 'openai', ANTHROPIC: 'anthropic', OPEN_AI_AUDIO: 'openai-audio', OPEN_AI_COMPATIBLE: 'openai-compatible' };
function endpointForm(row: Row) {
  return endpointFormFrom({ id: String(row.id), name: String(row.name ?? ''), kind: endpointKinds[String(row.kind)] ?? 'openai-compatible', baseUrl: String(row.baseUrl ?? ''),
    hasApiKey: Boolean(row.hasApiKey), capabilities: [], managed: Boolean(row.managed), health: { state: 'unknown', detail: '', models: [] },
    ...(row.maxNumCtx ? { maxContext: Number(row.maxNumCtx) } : {}), ...(row.requestTimeoutSecs ? { requestTimeoutSecs: Number(row.requestTimeoutSecs) } : {}), ...(row.maxConcurrent ? { maxConcurrent: Number(row.maxConcurrent) } : {}) });
}
async function endpointSettings(o: Own): Promise<Row[]> {
  return rows(await o.rpc.call('ai.endpoints')).map(row => {
    const { apiKey: _key, ...safe } = row;
    const form = endpointForm(safe);
    return { ...safe, service: form.service, protocol: form.kind, maxContext: form.maxContext };
  });
}
async function saveAiEndpoint(o: Own, values: Row, row?: Row): Promise<unknown> {
  try { return await writeAiEndpoint(o, values, row); }
  catch (error) {
    const e = error as RpcError;
    const key = String(values.apiKey ?? '').trim();
    throw { ...e, message: key ? String(e.message).split(key).join('[redacted]') : e.message } satisfies RpcError;
  }
}
async function writeAiEndpoint(o: Own, values: Row, row?: Row): Promise<unknown> {
  let form = row ? endpointForm(row) : { ...EMPTY_ENDPOINT_FORM };
  const service = String(values.service ?? form.service);
  if (service !== form.service || !row) form = withService(form, service);
  if (service === 'custom') form = { ...form, service, kind: (values.protocol ?? form.kind) as typeof form.kind };
  const changedService = row && service !== endpointForm(row).service;
  form = { ...form, baseUrl: values.baseUrl && !(changedService && values.baseUrl === row.baseUrl) ? String(values.baseUrl) : form.baseUrl,
    name: String(values.name ?? form.name), maxContext: String(values.maxContext ?? form.maxContext), apiKey: String(values.apiKey ?? ''), apiKeyRemoved: values.removeKey === true };
  const problem = apiKeyProblem(form) || maxContextProblem(form);
  if (problem) throw { code: 400, message: problem } satisfies RpcError;
  const existing = rows(await o.rpc.call('ai.endpoints'));
  const draft = toEndpointDraft(form, endpointName(form, existing.filter(e => e.id !== row?.id).map(e => String(e.name))));
  const kind = Object.entries(endpointKinds).find(([, v]) => v === draft.kind)?.[0] ?? 'OPEN_AI_COMPATIBLE';
  // A cached hasApiKey can be stale. On edit, an explicit removal with a blank key
  // must send the empty string even when the shared draft omits it (omit means keep).
  const remove = row && form.apiKeyRemoved && !form.apiKey.trim();
  const apiKey = remove ? '' : draft.apiKey;
  const input = { name: draft.name, kind, baseUrl: draft.baseUrl, ...(apiKey !== undefined ? { apiKey } : {}),
    ...(draft.maxContext ? { maxNumCtx: draft.maxContext } : {}), ...(draft.requestTimeoutSecs ? { requestTimeoutSecs: draft.requestTimeoutSecs } : {}), ...(draft.maxConcurrent ? { maxConcurrent: draft.maxConcurrent } : {}) };
  const saved = await o.rpc.call(row ? 'ai.updateEndpoint' : 'ai.addEndpoint', row ? { id: row.id, endpoint: input } : input) as Row;
  if (remove && saved?.hasApiKey !== false) {
    const message = saved?.hasApiKey === true ? 'The server still has an API key.' : 'The host did not confirm removal of the API key.';
    throw { code: 409, message } satisfies RpcError;
  }
  o.again('Endpoint'); o.again('AiSetup'); return true;
}

// ---- the AI on this machine ----

interface Progress { phase: string; item?: string | null; doneBytes: number; totalBytes: number; detail?: string | null }
interface Plan { runtimes?: { provider: string; sizeBytes: number; installed: boolean; services: string[] }[]; models: { service: string; modelId: string; sizeBytes: number; memoryBytes: number; license: string; installed: boolean; basis: string }[]; unavailable: { service: string; reason: string }[]; downloadBytes: number; memoryBytes: number; fits: boolean; reasons: string[] }
interface Status { installed: boolean; installing: boolean; storageDir: string; autostart: boolean; runtimes: { runtimeId: string; phase?: string | null; detail?: string | null; onGpu?: boolean | null; build: string }[]; models: { service: string; modelId: string; model?: string | null }[] }
interface Hardware { memoryBudgetBytes?: number;  cpu: { brand: string }; ramBytes: number; gpus: { name: string; vramBytes?: number | null; type: string }[]; diskFreeBytes?: number | null }
export const SERVICES: Record<string, string> = { llm: 'writing and answering', embeddings: 'searching by meaning', stt: 'writing down speech', tts: 'speaking' };

async function ai(o: Own): Promise<Row> {
  const { rpc, kept } = o;
  const status = (await rpc.call('ai.localStatus')) as Status;
  const hardware = await once(o, 'hardware', 300_000, () => rpc.call('ai.localHardware') as Promise<Hardware>);
  // It changes with what is here already, and not with every step of a download.
  const plan = (await once(o, `plan ${status.installed} ${status.installing}`, 60_000, () => rpc.call('ai.localPlan') as Promise<Plan>));
  const own = o.chooser?.now();
  const mine = Boolean(own?.phase);
  // The executor tells of what it fetches, the program around this page of what somebody chose.
  const theirs = kept.get('progress') as Progress | undefined;
  const p: Progress | undefined = mine && !status.installing ? { phase: own!.phase, item: own!.id, doneBytes: own!.done, totalBytes: own!.total } : theirs;
  const on = status.installing || mine;
  const running = status.runtimes.some((r) => r.phase === 'running');
  const starting = status.runtimes.some((r) => r.phase === 'starting' || r.phase === 'restarting');
  const broken = status.runtimes.filter((r) => r.phase === 'failed');
  const problem = (own?.problem ? broke(own.problem, 'Choose a model') : (kept.get('problem') as string | undefined)) ?? (broken.map((r) => r.detail || `${r.runtimeId} does not run`).join('; ') || undefined);
  const has = new Set(status.models.map((m) => m.service));
  const name = (id: string) => id.replace(/-(q\d\w*|ud\b.*|int8.*)$/i, '');
  const others = plan.models.filter((m) => m.service !== 'llm');
  const budget = (hardware.memoryBudgetBytes ?? Infinity) - others.filter((m) => has.has(m.service)).reduce((s, m) => s + m.memoryBytes, 0);
  const best = plan.models.find((m) => m.service === 'llm')?.modelId;
  const choices = ((await o.chooser?.choices()) ?? []).map((c, i) => ({ id: c.id, name: name(c.id), size: c.here ? 'here already' : `${size(c.size)} to download`, memory: size(c.memory), licence: c.licence, fits: c.memory <= budget, on: c.on,
    why: c.memory > budget ? 'too large for this computer' : i === 0 ? 'quick to begin with: small, and simple in what it says' : c.id === best ? 'the best this computer can run' : 'slower and better than the one before' }));
  // What runs a model is downloaded with the first one it is for: hundreds of MB, by the graphics card.
  const runner = (service: string) => plan.runtimes?.find((r) => !r.installed && r.services.includes(service))?.sizeBytes ?? 0;
  const bytes = (m: Plan['models'][number]) => m.sizeBytes + (m.service === 'embeddings' ? 0 : runner(m.service));
  const along = runner('llm') + others.filter((m) => m.service === 'embeddings' && !m.installed).reduce((s, m) => s + m.sizeBytes, 0);
  const line = (c: (typeof choices)[number]) => `${c.name}: ${c.size}, ${c.memory} of memory`;
  return {
    state: on ? (p?.phase === 'start' || p?.phase === 'register' ? 'starting' : 'downloading') : broken.length ? 'does not run' : running ? 'running' : starting ? 'starting' : status.installed ? 'stopped' : 'not set up',
    computer: [hardware.gpus.map((g) => `${g.name}${g.vramBytes ? ` with ${memory(g.vramBytes)}` : ''}`).join(', '), hardware.cpu.brand, `${memory(hardware.ramBytes)} of memory`, hardware.diskFreeBytes ? `${size(hardware.diskFreeBytes)} free on the disk` : ''].filter(Boolean).join(' · '),
    choices: choices.length ? choices : null,
    models: (choices.length ? others : plan.models).map((m) => ({ service: m.service, what: SERVICES[m.service] ?? m.service, name: name(m.modelId), size: size(choices.length ? bytes(m) : m.sizeBytes), memory: size(m.memoryBytes), licence: m.license, here: m.installed, on: has.has(m.service), why: m.basis === 'measured' ? 'measured on computers like this' : 'the smallest there is, not measured on computers like this' })),
    download: choices.length ? null : plan.downloadBytes ? size(plan.downloadBytes) : 'nothing more',
    memory: choices.length ? null : size(plan.memoryBytes), fits: plan.fits, why: [...(choices.length ? [] : plan.reasons), ...plan.unavailable.map((u) => `No ${SERVICES[u.service] ?? u.service}: ${u.reason}`)].join('. ') || null,
    percent: on ? (p?.totalBytes ? Math.min(100, Math.round((100 * p.doneBytes) / p.totalBytes)) : 0) : null,
    step: on ? (p?.phase === 'download' && p.totalBytes ? `${name(p.item ?? '')}: ${size(p.doneBytes)} of ${size(p.totalBytes)}` : (p?.phase ?? 'begins')) : null,
    problem: on ? null : (problem ?? null),
    autostart: status.autostart, folder: status.storageDir,
    // What may be done now, for `needs`.
    _choices: choices.filter((c) => c.fits).map((c) => ({ value: c.id, label: line(c) })), _extras: others.map((m) => ({ value: m.service, label: `${SERVICES[m.service]}: ${m.installed ? 'here already' : `${size(bytes(m))} to download`}` })), _runs: along ? `With it come, once, the program that runs models and search by meaning: ${size(along)}.` : 'Nothing else comes along.', _can: choices.length > 0 && !on,
    _idle: !choices.length && !on && plan.models.length > 0 && plan.fits && (!status.installed || plan.models.some((m) => !has.has(m.service))), _ours: mine || (on && kept.has('install')), _stopped: status.installed && !on && !running && !starting, _running: running && !on, _installed: status.installed && !on,
  };
}
/** Why a download ended, for who wants to go on with it. */
export function broke(message: string, button = 'Download and set up'): string {
  const host = /https?:\/\/([^/\s:]+)/.exec(message)?.[1];
  const why = /no space left|os error 28/i.test(message) ? 'The disk is full'
    : /sending request|connect|timed? ?out|dns|reset|decoding response|body|net::|fetch failed/i.test(message) ? `The download broke off${host ? `: ${host} could not be reached` : ''}`
    : clipped(message.replace(/\.$/, ''));
  return `${why}. What is here already is kept: press “${button}” to go on.`;
}
const clipped = (s: string): string => (s.length > 240 ? `${s.slice(0, 240)}…` : s);
/** The download has an end nobody waits for in a form: how it goes stands in the thing itself. */
async function install(o: Own, values: Row): Promise<unknown> {
  const wanted = [values.services ?? []].flat().map(String).filter(Boolean);
  // The executor sets up what it is told and nothing else: what is here already is told again, or it would go.
  const here = ((await o.rpc.call('ai.localStatus')) as Status).models.map((m) => m.service);
  const services = wanted.length ? [...new Set([...here, ...wanted])] : [];
  o.kept.delete('problem');
  o.kept.delete('progress');
  const { id, answer } = o.rpc.begin('ai.localInstall', services.length ? { services } : {});
  o.kept.set('install', id);
  const over = answer.then(() => undefined, (e: RpcError) => {
    if (e.code !== 499) o.kept.set('problem', e.lost ? 'The host went away while it was downloading. What is here is kept: go on when you like.' : broke(e.message));
    return e;
  }).then((e) => (o.kept.delete('install'), o.again('LocalAi'), o.again('Model'), o.again('Standard'), o.again('Endpoint'), e));
  // What is refused at once is said where it was asked.
  const early = await Promise.race([over, new Promise<undefined>((ok) => setTimeout(ok, 600))]);
  // One that broke off stands in the thing itself, with how to go on.
  if (early && !early.lost && early.code !== 499 && !/https?:|os error/.test(early.message)) throw (o.kept.delete('problem'), early);
  return true;
}
/** One that was chosen, from the list with its size. How far it is stands in the thing itself. */
const useModel = async (o: Own, values: Row): Promise<unknown> => {
  try {
    await o.chooser!.use(String(values.model ?? ''), [values.more ?? []].flat().map(String).filter(Boolean));
  } catch (e) {
    throw { code: 400, message: (e as Error).message } satisfies RpcError;
  }
  return true;
};
const stopInstall = async ({ rpc, kept, again, chooser }: Own): Promise<unknown> => {
  if (chooser?.now()?.phase) return chooser.stop(), true;
  await rpc.call('request.cancel', { targetId: kept.get('install') });
  again('LocalAi');
  return true;
};

/** One question to a model, and its answer. The prompt the executor wants for it is taken away again. */
async function tryModel({ rpc }: Own, values: Row, row?: Row): Promise<unknown> {
  const text = String(values.sentence ?? '');
  const from = Date.now();
  const took = () => `${((Date.now() - from) / 1000).toFixed(1)} s`;
  if (row?.modelType === 'EMBEDDING') {
    await rpc.call('ai.embed', { modelId: row.id, text });
    return `It works: the sentence became a place among meanings, in ${took()}`;
  }
  const { taskId } = (await rpc.call('ai.addTask', { task: { name: 'A try from the browser', modelId: row?.id ?? 'default', systemPrompt: 'Answer in one or two short sentences.', promptExamples: [] } })) as { taskId: string };
  try {
    const said = String(await rpc.call('ai.prompt', { taskId, prompt: text })).trim();
    if (!said) throw { code: 500, message: 'The model answered with nothing' } satisfies RpcError;
    return `${said} (${took()})`;
  } finally {
    await rpc.call('ai.removeTask', { id: taskId }).catch(() => {});
  }
}

/** What each server has, as one list. */
async function served({ rpc }: Own): Promise<Row[]> {
  const [ends, models] = (await Promise.all([rpc.call('ai.endpoints'), rpc.call('ai.models')])) as [{ id: string; name: string; health?: { servedModels?: string[] } }[], { endpointId: string; remoteModel: string }[]];
  const have = new Set(models.map((m) => `${m.endpointId} ${m.remoteModel}`));
  return ends.flatMap((e) => (e.health?.servedModels ?? []).filter((m) => !have.has(`${e.id} ${m}`)).map((m) => ({ key: `${e.id} ${m}`, name: m, remoteModel: m, server: e.name, endpointId: e.id })));
}

// ---- an app that asks to be let in ----

interface Asked { requestId: string; auth: { appName: string; appDesc?: string; appDomain?: string; appUrl?: string | null; capabilities?: { with: { domain: string; pointers: string[] }; can: string[] }[] | null } }
const asking = async ({ kept }: Own): Promise<Row[]> => ((kept.get('asked') as Asked[] | undefined) ?? []).map((a) => ({
  requestId: a.requestId, name: a.auth.appName, about: a.auth.appDesc ?? null, from: a.auth.appUrl || a.auth.appDomain || null,
  wants: (a.auth.capabilities ?? []).map((c) => `${c.can.join(', ').toLowerCase()} in ${c.with.domain === '*' ? 'everything' : c.with.domain}${c.with.pointers.includes('*') ? '' : ' (some)'}`), auth: JSON.stringify(a),
}));
const without = (o: Own, id: unknown) => { o.kept.set('asked', ((o.kept.get('asked') as Asked[]) ?? []).filter((a) => a.requestId !== id)); o.again('Asking'); };
async function permit(o: Own, _values: Row, row?: Row): Promise<unknown> {
  const code = await o.rpc.call('agent.permitCapability', { auth: row!.auth });
  setTimeout(() => without(o, row!.requestId), 120_000);
  return `Give this code to ${String(row!.name)}: ${String(code)}`;
}
const refuse = async (o: Own, _values: Row, row?: Row): Promise<unknown> => (without(o, row!.requestId), true);

// ---- what a person sets up in one go ----

async function tls({ rpc }: Own, v: Row): Promise<unknown> {
  const now = ((await rpc.call('runtime.config')) as { values: { multi_user_config?: Row } }).values.multi_user_config ?? { enabled: false };
  const config = { ...now, tls_config: { enabled: v.enabled === true, cert_file_path: v.cert, key_file_path: v.key, ...(v.port ? { tls_port: Number(v.port) } : {}) } };
  const { refused } = (await rpc.call('runtime.setConfig', { set: { multi_user_config: config } })) as { refused: { key: string; reason: string; detail?: string }[] };
  if (refused.length) throw { code: 400, message: refused[0].detail ?? refused[0].reason } satisfies RpcError;
  return 'It counts when the host starts again';
}

/** What an event says that no call answers later. */
export function heard(o: Own, type: string, payload: Row): string | undefined {
  if (type === 'ai-local-progress') {
    const p = payload as unknown as Progress;
    o.kept.set('progress', p);
    if (p.phase === 'failed' && p.detail) o.kept.set('problem', broke(p.detail));
    if (p.phase === 'done') o.kept.delete('problem');
    return 'LocalAi';
  }
  const e = (payload.exception ?? {}) as Row;
  if (type !== 'exception-occurred' || typeof e.addon !== 'string' || e.type !== 'CAPABILITY_REQUESTED') return undefined;
  const a = JSON.parse(e.addon) as Asked;
  if (a?.requestId && a.auth?.appName) o.kept.set('asked', [...((o.kept.get('asked') as Asked[]) ?? []).filter((x) => x.requestId !== a.requestId), a].slice(-20));
  return 'Asking';
}
export const EVENTS = ['ai-local-progress', 'exception-occurred'];

/** The spaces. The node calls a joined one by its address: here it has the name of its own record, as on the first level. */
async function spaces({ rpc }: Own): Promise<Row[]> {
  const rows = ((await rpc.call('perspective.all')) as Row[]).filter((row) => row.sharedUrl || String(row.name ?? '') !== DRAFT_NAME);
  return Promise.all(rows.map(async (row) => {
    const url = String(row.sharedUrl ?? row.name ?? '');
    if (!String(row.name ?? '').startsWith(SCHEME)) return row;
    const links = await Promise.all([SPACE.url, SPACE.name].map((predicate) => rpc.call('perspective.queryLinks', { uuid: row.uuid, query: { predicate } }))).catch(() => []);
    return { ...row, name: nameIn(links.flat() as Parameters<typeof nameIn>[0], url) ?? NAMELESS };
  }));
}

export const READS: Record<string, (o: Own) => Promise<unknown>> = { endpointSettings, aiSetup: async o => ({ settings: await aiSetup(o) }), profile, ai, served, asking, spaces, ...HOST_READS, ...RELAY_READS };
export const DEEDS: Record<string, (o: Own, values: Row, row?: Row) => Promise<unknown>> = { updateAiModel, removeLocalAi, setAiDefault, detectAiEndpoints, saveAiEndpoint, refreshAi, addAiModel, saveProfile, install, useModel, stopInstall, tryModel, permit, refuse, tls, ...HOST_DEEDS, ...RELAY_DEEDS };
