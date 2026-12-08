// Guards for values that come from the server or from the address bar and end up in a link or a URL.

/**
 * A link target is only used when it is plain http(s), mailto or tel. Anything else (above all
 * "javascript:" and "data:") is dropped, so text saved by one user can never run code for another.
 */
export function safeUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const value = url.trim();
  if (!value) return undefined;
  if (value.startsWith('/') && !value.startsWith('//')) return value; // a path on this site
  try {
    const parsed = new URL(value);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol) ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

/** One path segment of an API address. Slugs from the address bar cannot add "/", "?" or "..". */
export const seg = (value: string): string => encodeURIComponent(value);

/** Organisation and temple slugs are lower-case letters, digits and dashes. */
export const isSlug = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,80}$/.test(value);

const SECRET_KEY = /pass(word)?|token|secret|otp|devCode|authorization/i;

/**
 * A copy of a request or response with passwords, tokens and one-time codes blanked out.
 * In a request, "code" is the one-time code; in a response it is the error code, which is kept.
 */
export function redact(value: unknown, isRequest = false, depth = 0): unknown {
  if (value === null || typeof value !== 'object' || depth > 6) return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, isRequest, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    // In a request, "key" is the platform owner's sign-in key.
    const secret = SECRET_KEY.test(key) || (isRequest && (key === 'code' || key === 'key'));
    out[key] = secret && inner !== null && inner !== undefined && typeof inner !== 'object' ? '••••••' : redact(inner, isRequest, depth + 1);
  }
  return out;
}

/** File types that are safe to show inside the browser. Everything else is saved to disk instead. */
export const VIEWABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']);
