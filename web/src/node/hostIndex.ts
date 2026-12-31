/**
 * The development hosting index only. The address is fixed: nothing here can be pointed at
 * staging or production. The bearer stays in this closure. The password and the email code do not.
 * `hostingDraft` is what a picture may show. It never includes the bearer.
 */

const ORIGIN = 'https://hosting-dev.coasys.app';

export type HostStage = 'signed-out' | 'verify' | 'ready';

export interface HostingDraft {
  email: string;
  stage: HostStage;
  modeConfirmed: boolean;
  termsVersion: string;
  termsText: string;
}

let email = '';
let stage: HostStage = 'signed-out';
let modeConfirmed = false;
let termsVersion = '';
let termsText = '';
let bearer = '';

/** What the picture may copy. No bearer, no password, no email code. */
export function hostingDraft(): HostingDraft {
  return { email, stage, modeConfirmed, termsVersion, termsText };
}

/** Drop the in-memory account. Used between checks so one case cannot leak into the next. */
export function resetHostingDraft(): void {
  email = '';
  stage = 'signed-out';
  modeConfirmed = false;
  termsVersion = '';
  termsText = '';
  bearer = '';
}

/** The person chose Free or Paid in this session. A joined host does not need this. */
export function confirmHostingMode(): void {
  modeConfirmed = true;
}

export function hostingTermsLoaded(): boolean {
  return termsVersion !== '';
}

export function hostingSignedIn(): boolean {
  return bearer !== '';
}

/** A refusal before anything is sent, or nothing when sign-up may go. */
export function signupRefusal(address: string, password: string, accepted: boolean): string | null {
  if (!termsVersion || !accepted) return 'Read and accept the beta terms first.';
  if (!address.trim() || !password) return 'Name an email and a password first.';
  return null;
}

export function loginRefusal(address: string, password: string): string | null {
  if (!address.trim() || !password) return 'Name an email and a password first.';
  return null;
}

/** Remove a bearer, and any secret the caller still has, before a sentence is shown or logged. */
export function scrubHosting(text: string, extra: string[] = []): string {
  let out = text.replace(/Bearer\s+\S+/gi, 'Bearer …');
  for (const secret of [bearer, ...extra]) {
    if (secret.length >= 6) out = out.split(secret).join('…');
  }
  return out.slice(0, 200);
}

type Path = '/terms' | '/hosts/register' | '/hosts/login' | '/hosts/me' | '/hosts/verify-email' | '/hosts/resend-verification';

function endpoint(path: Path): string {
  const url = `${ORIGIN}${path}`;
  if (new URL(url).origin !== ORIGIN) throw new Error('Only the development hosting index is used');
  return url;
}

function readError(text: string, status: number): string {
  try {
    const body = JSON.parse(text) as { error?: unknown };
    if (typeof body.error === 'string' && body.error.length > 0 && body.error.length < 180) return body.error;
  } catch { /* the status is enough */ }
  return `The development index answered ${status}`;
}

async function ask(path: Path, init: RequestInit | undefined, secret: string): Promise<unknown> {
  let response: Response;
  try {
    response = await globalThis.fetch(endpoint(path), init);
  } catch {
    throw new Error('The development index did not answer');
  }
  const text = await response.text();
  if (!response.ok) throw new Error(scrubHosting(readError(text, response.status), [secret]));
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('The development index did not answer');
  }
}

function json(body: unknown): RequestInit {
  return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

function authed(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers);
  headers.set('authorization', `Bearer ${bearer}`);
  return { ...init, headers };
}

async function readStage(): Promise<void> {
  const me = await ask('/hosts/me', authed(), bearer);
  const verified = Boolean(me && typeof me === 'object' && (me as { emailVerified?: unknown }).emailVerified === true);
  stage = verified ? 'ready' : 'verify';
}

function keepSession(body: unknown, address: string): void {
  const row = body && typeof body === 'object' ? body as { authToken?: unknown; hostId?: unknown } : {};
  const token = typeof row.authToken === 'string' ? row.authToken : '';
  if (!token) throw new Error('The development index did not sign in');
  bearer = token;
  email = address.trim();
  modeConfirmed = true;
}

/** GET /terms. The text is kept to show; it is not written into the repo. */
export async function loadHostingTerms(): Promise<void> {
  const body = await ask('/terms', undefined, '');
  const row = body && typeof body === 'object' ? body as { version?: unknown; text?: unknown } : {};
  const version = typeof row.version === 'string' ? row.version : '';
  if (!version) throw new Error('The development index did not name the beta terms');
  termsVersion = version;
  termsText = typeof row.text === 'string' ? row.text : '';
}

/** POST /hosts/register, then GET /hosts/me. The password is not kept. */
export async function registerHost(address: string, password: string): Promise<void> {
  const refusal = signupRefusal(address, password, true);
  if (refusal) throw new Error(refusal);
  const body = await ask('/hosts/register', json({ email: address.trim(), password, acceptTerms: true, termsVersion }), password);
  keepSession(body, address);
  await readStage();
}

/** POST /hosts/login, then GET /hosts/me. The password is not kept. */
export async function loginHost(address: string, password: string): Promise<void> {
  const refusal = loginRefusal(address, password);
  if (refusal) throw new Error(refusal);
  const body = await ask('/hosts/login', json({ email: address.trim(), password }), password);
  keepSession(body, address);
  await readStage();
}

/** POST /hosts/verify-email with the bearer, then GET /hosts/me. The code is not kept. */
export async function verifyHostEmail(code: string): Promise<void> {
  if (!bearer) throw new Error('Sign up or log in first.');
  if (!code.trim()) throw new Error('Enter the code from the email.');
  await ask('/hosts/verify-email', authed({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: code.trim() }) }), code.trim());
  await readStage();
}

/** POST /hosts/resend-verification. A verified address is refused by the index; that answer is shown. */
export async function resendHostEmail(): Promise<void> {
  if (!bearer) throw new Error('Sign up or log in first.');
  await ask('/hosts/resend-verification', authed({ method: 'POST' }), '');
}
