// HTTP client for the backend. Every call goes cross-origin (this site → the API), so the backend's
// CORS rule applies: Authorization and Content-Type are the only request headers used, no cookies.
// Handles the access token, one silent refresh (shared across tabs), the error envelope and a call log.

import { redact, VIEWABLE } from './safe';

export type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface ApiOptions {
  query?: Record<string, unknown>;
  body?: unknown;
  form?: FormData;
  /** Return the response as a Blob (Excel, PNG, bills). */
  blob?: boolean;
  /** false = do not send the access token (login, public pages still send it when present). */
  auth?: boolean;
  signal?: AbortSignal;
}

export interface LogEntry {
  id: number;
  at: Date;
  method: Method;
  path: string;
  status: number;
  code: string | null;
  ms: number;
  request: unknown;
  response: unknown;
}

const BASE_KEY = 'tms.apiBase';
const SESSION_KEY = 'tms.session';

// ---- where the API lives ---------------------------------------------------------------
const clean = (value: string) => value.trim().replace(/\/+$/, '');

const isHttp = (value: string) => /^https?:\/\/[^\s/]+/i.test(value);

/**
 * Changing the server from the browser is a development aid. A production build always talks to
 * the address it was built with (VITE_API_URL), so nobody can be talked into pointing their
 * sign-in at another server.
 */
export const CAN_CHANGE_SERVER = import.meta.env.DEV;

export function getApiBase(): string {
  if (CAN_CHANGE_SERVER) {
    try {
      const saved = localStorage.getItem(BASE_KEY);
      if (saved && isHttp(saved)) return saved;
    } catch {
      /* storage blocked */
    }
  }
  return clean(import.meta.env.VITE_API_URL || 'http://localhost:3000');
}

export function setApiBase(value: string | null) {
  if (!CAN_CHANGE_SERVER) return;
  if (value && isHttp(clean(value))) localStorage.setItem(BASE_KEY, clean(value));
  else localStorage.removeItem(BASE_KEY);
}

// ---- tokens ------------------------------------------------------------------------------
// "Keep me signed in" stores the tokens in localStorage (all tabs); otherwise they live in
// sessionStorage, so each browser tab can be a different user.
function read(store: Storage): Tokens | null {
  try {
    const parsed = JSON.parse(store.getItem(SESSION_KEY) || 'null');
    return parsed?.accessToken && parsed?.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

export function getTokens(): Tokens | null {
  return read(sessionStorage) ?? read(localStorage);
}

export function setTokens(tokens: Tokens | null, remember?: boolean) {
  const keep = remember ?? (!read(sessionStorage) && !!read(localStorage));
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
  if (!tokens) return;
  const value = JSON.stringify({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
  (keep ? localStorage : sessionStorage).setItem(SESSION_KEY, value);
}

// ---- events --------------------------------------------------------------------------------
type Listener<T> = (payload: T) => void;
const sessionEndListeners = new Set<Listener<{ code?: string }>>();
const logListeners = new Set<Listener<LogEntry[]>>();

export function onSessionEnd(fn: Listener<{ code?: string }>) {
  sessionEndListeners.add(fn);
  return () => void sessionEndListeners.delete(fn);
}

let log: LogEntry[] = [];
let logSeq = 0;
export const getLog = () => log;
export function subscribeLog(fn: Listener<LogEntry[]>) {
  logListeners.add(fn);
  return () => void logListeners.delete(fn);
}
function record(entry: Omit<LogEntry, 'id' | 'at'>) {
  log = [{ ...entry, id: ++logSeq, at: new Date() }, ...log].slice(0, 200);
  logListeners.forEach((fn) => fn(log));
}

// ---- errors --------------------------------------------------------------------------------
export class ApiError extends Error {
  status: number;
  code?: string;
  /** Validation messages, one per problem (the backend sends an array for 400 VALIDATION_FAILED). */
  messages: string[];
  body: any;

  constructor(status: number, body: any) {
    const messages: string[] = Array.isArray(body?.message) ? body.message : body?.message ? [String(body.message)] : [];
    super(messages.join('; ') || `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body?.code;
    this.messages = messages;
    this.body = body;
  }
}

function buildUrl(path: string, query?: Record<string, unknown>): URL {
  const url = new URL(getApiBase() + path);
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  return url;
}

// ---- refresh -------------------------------------------------------------------------------
// Refresh tokens rotate: each one works once. A lock makes tabs take turns, and a tab that finds
// the stored token already changed simply uses the new one instead of refreshing again.
let refreshing: Promise<boolean> | null = null;

function refreshTokens(usedRefreshToken: string): Promise<boolean> {
  if (refreshing) return refreshing;
  const run = async (): Promise<boolean> => {
    const current = getTokens();
    if (!current) return false;
    if (current.refreshToken !== usedRefreshToken) return true;
    try {
      const res = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) return false;
      const pair = await res.json();
      setTokens({ accessToken: pair.accessToken, refreshToken: pair.refreshToken });
      return true;
    } catch {
      return false;
    }
  };
  refreshing = (navigator.locks ? navigator.locks.request('tms-refresh', run) : run()).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// ---- the call --------------------------------------------------------------------------------
/**
 * api('GET', '/temples', { query }) · api('POST', '/files', { form }) · api('GET', path, { blob: true })
 * Throws ApiError with `.status`, `.code`, `.messages` and `.body` (the backend's error envelope).
 */
export async function api<T = any>(method: Method, path: string, opts: ApiOptions = {}, retried = false): Promise<T> {
  const tokens = getTokens();
  const useAuth = opts.auth !== false;
  const headers: Record<string, string> = {};
  if (useAuth && tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;
  let payload: BodyInit | undefined;
  if (opts.form) payload = opts.form;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(opts.body);
  }

  const url = buildUrl(path, opts.query);
  const shown = url.pathname + url.search;
  const started = performance.now();
  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: payload, signal: opts.signal, mode: 'cors', credentials: 'omit' });
  } catch (cause) {
    if ((cause as Error)?.name === 'AbortError') throw cause;
    const body = {
      code: 'NETWORK',
      message: `Cannot reach the server at ${getApiBase()}. Check that the backend is running and that it allows this website (CORS_ORIGINS).`,
    };
    record({ method, path: shown, status: 0, code: 'NETWORK', ms: 0, request: redact(opts.body, true), response: body });
    throw new ApiError(0, body);
  }

  const type = res.headers.get('content-type') || '';
  let data: any;
  if (opts.blob && res.ok) data = await res.blob();
  else if (type.includes('json')) data = await res.json().catch(() => null);
  else data = await res.text();

  record({
    method,
    path: shown,
    status: res.status,
    code: res.ok ? null : (data?.code ?? null),
    ms: Math.round(performance.now() - started),
    // The log is shown on screen (account menu → Server calls): never keep passwords or tokens in it.
    request: opts.form ? '(file upload)' : redact(opts.body, true),
    response: data instanceof Blob ? `(${data.type || 'file'}, ${data.size} bytes)` : redact(data),
  });

  if (res.status === 401 && useAuth && tokens) {
    if (data?.code === 'UNAUTHORIZED' && !retried && (await refreshTokens(tokens.refreshToken))) {
      return api<T>(method, path, opts, true);
    }
    if (data?.code === 'UNAUTHORIZED' || data?.code === 'TOKEN_REVOKED') {
      sessionEndListeners.forEach((fn) => fn({ code: data?.code }));
    }
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/** Public files come back as "/uploads/…" when the backend stores them locally: make them absolute. */
export function fileUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  return url.startsWith('/') ? getApiBase() + url : url;
}

/** Fetches a protected file (Excel, PNG, bill) with the access token, then saves or opens it. */
export async function download(path: string, query?: Record<string, unknown>, filename?: string) {
  const blob = await api<Blob>('GET', path, { query, blob: true });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  // A blob opened in a tab runs with this site's rights. Only pictures and PDFs are opened;
  // any other type (HTML, SVG, scripts…) is saved to disk, where it cannot touch the session.
  const type = blob.type.split(';')[0].trim().toLowerCase();
  if (filename) a.download = filename;
  else if (VIEWABLE.has(type)) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  } else a.download = 'download';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}
