// HTTP client for the backend: access token, one automatic refresh, error envelope, request log.

const listeners = { log: [], sessionEnd: [] };
export const on = (event, fn) => listeners[event].push(fn);
const emit = (event, payload) => listeners[event].forEach((fn) => fn(payload));

export const store = {
  get base() {
    return localStorage.getItem('jt.apiBase') || 'http://localhost:3000';
  },
  set base(value) {
    localStorage.setItem('jt.apiBase', String(value).trim().replace(/\/+$/, ''));
  },
  /** { accessToken, refreshToken }. Kept per browser tab, so two tabs can be two different users. */
  get session() {
    try {
      return JSON.parse(sessionStorage.getItem('jt.session'));
    } catch {
      return null;
    }
  },
  set session(value) {
    if (value) sessionStorage.setItem('jt.session', JSON.stringify(value));
    else sessionStorage.removeItem('jt.session');
  },
  log: [],
};

export class ApiError extends Error {
  constructor(status, body) {
    const message = Array.isArray(body?.message) ? body.message.join('; ') : body?.message;
    super(message || `HTTP ${status}`);
    this.status = status;
    this.code = body?.code;
    this.body = body;
  }
}

function buildUrl(path, query) {
  const url = new URL(store.base + path);
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  }
  return url;
}

function record(entry) {
  store.log.unshift(entry);
  if (store.log.length > 150) store.log.pop();
  emit('log', entry);
}

async function refreshTokens() {
  const session = store.session;
  if (!session?.refreshToken) return false;
  try {
    const res = await fetch(buildUrl('/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
    if (!res.ok) return false;
    const pair = await res.json();
    store.session = { accessToken: pair.accessToken, refreshToken: pair.refreshToken };
    return true;
  } catch {
    return false;
  }
}

/**
 * api('GET', '/temples', { query }), api('POST', '/files', { form }), api('GET', path, { blob: true }).
 * Throws ApiError with `.status`, `.code` and `.body` (the backend's error envelope).
 */
export async function api(method, path, opts = {}, retried = false) {
  const useAuth = opts.auth !== false;
  const session = store.session;
  const headers = {};
  if (useAuth && session?.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;
  let payload;
  if (opts.form) payload = opts.form;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(opts.body);
  }
  const url = buildUrl(path, opts.query);
  const shown = url.pathname + url.search;
  const started = performance.now();
  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch {
    const body = { code: 'NETWORK', message: `Cannot reach the API at ${store.base}. Is the backend running?` };
    record({ at: new Date(), method, path: shown, status: 0, code: 'NETWORK', ms: 0, request: opts.body, response: body });
    throw new ApiError(0, body);
  }
  const type = res.headers.get('content-type') || '';
  let data;
  if (opts.blob && res.ok) data = await res.blob();
  else if (type.includes('json')) data = await res.json();
  else data = await res.text();

  record({
    at: new Date(),
    method,
    path: shown,
    status: res.status,
    code: res.ok ? null : data?.code,
    ms: Math.round(performance.now() - started),
    request: opts.form ? '(multipart form)' : opts.body,
    response: data instanceof Blob ? `(${data.type || 'file'}, ${data.size} bytes)` : data,
  });

  if (res.status === 401 && useAuth && session) {
    if (data?.code === 'UNAUTHORIZED' && !retried && (await refreshTokens())) return api(method, path, opts, true);
    if (data?.code === 'UNAUTHORIZED' || data?.code === 'TOKEN_REVOKED') emit('sessionEnd', data);
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

/** Public files come back as "/uploads/…" (local storage): make them absolute. */
export function fileUrl(url) {
  if (!url) return null;
  return url.startsWith('/') ? store.base + url : url;
}

/** Fetches a protected file (Excel, PNG, bill) and opens or saves it. */
export async function download(path, query, filename) {
  const blob = await api('GET', path, { query, blob: true });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  if (filename) a.download = filename;
  else a.target = '_blank';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}
