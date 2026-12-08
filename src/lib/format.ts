// Turning API values into readable text: rupees, dates, names, enum labels.

export const get = (obj: any, path: string): any =>
  String(path)
    .split('.')
    .reduce((o, k) => (o === null || o === undefined ? o : o[k]), obj);

export function setPath(obj: Record<string, any>, path: string, value: unknown) {
  const keys = path.split('.');
  let target = obj;
  for (const key of keys.slice(0, -1)) target = target[key] ??= {};
  target[keys[keys.length - 1]] = value;
}

/** "goalAmount" → "Goal amount", "user.firstName" → "User first name". */
export function labelize(key: string): string {
  const text = String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_.]/g, ' ')
    .toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "PENDING_APPROVAL" → "Pending approval". */
export function humanize(value: unknown): string {
  const text = String(value).replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const personName = (p?: { firstName?: string | null; lastName?: string | null } | null): string =>
  p ? [p.firstName, p.lastName].filter(Boolean).join(' ') || '—' : '—';

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || '?';

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const compactRupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });

export function money(value: unknown, compact = false): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  return (compact ? compactRupees : rupees).format(n);
}

export const number = (value: unknown): string =>
  value === null || value === undefined || value === '' ? '—' : new Intl.NumberFormat('en-IN').format(Number(value));

const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const DATE_TIME = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const TIME = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const WEEKDAY = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });

/** "2026-11-13" (a calendar date, no time zone) → "13 Nov 2026". */
export function dateOnly(value: string): string {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return Number.isNaN(date.getTime()) ? value : DATE.format(date);
}

export function weekday(value: string): string {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return WEEKDAY.format(new Date(y, (m || 1) - 1, d || 1));
}

export function dateTime(value: string | Date): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : DATE_TIME.format(d);
}

export function timeOnly(value: string | Date): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : TIME.format(d);
}

/** ISO instant → value for <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

// The backend works in Indian time (APP_TIMEZONE=Asia/Kolkata).
const istNow = () => new Date(Date.now() + 5.5 * 3600e3).toISOString();
export const todayIST = () => istNow().slice(0, 10);
export const thisMonthIST = () => istNow().slice(0, 7);

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ---- status colours ------------------------------------------------------------------------
export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'plain';

const TONES: Record<Exclude<Tone, 'plain'>, string[]> = {
  good: ['ACTIVE', 'APPROVED', 'LIVE', 'PRESENT', 'SENT', 'FOUND', 'COMPLETED', 'ATTENDED', 'REGISTERED', 'AVAILABLE', 'IN_USE', 'FULFILLED'],
  warn: ['PENDING', 'PENDING_APPROVAL', 'LATE', 'HALF_DAY', 'PLEDGED', 'REMINDED', 'APPLIED', 'PAUSED', 'UNDER_REPAIR', 'TRIAL', 'ON_LEAVE'],
  info: ['SCHEDULED', 'DRAFT', 'IN_STORAGE', 'HOLIDAY', 'BASIC', 'PRO', 'ENTERPRISE', 'TEMPLE', 'PERSONAL', 'QR', 'MANUAL'],
  bad: ['REJECTED', 'CANCELLED', 'ABSENT', 'SUSPENDED', 'ARCHIVED', 'MISSING', 'FAILED', 'INACTIVE', 'DAMAGED', 'BOOKED', 'WITHDRAWN', 'DISPOSED', 'CLOSED'],
};

export const toneOf = (value: unknown): Tone =>
  (Object.keys(TONES) as Exclude<Tone, 'plain'>[]).find((tone) => TONES[tone].includes(String(value))) || 'plain';

export const ROLE_NAMES: Record<string, string> = {
  PLATFORM_OWNER: 'Platform owner',
  SUPER_ADMIN: 'Super Admin',
  TEMPLE_ADMIN: 'Temple Admin',
  STAFF: 'Staff',
  DEVOTEE: 'Devotee',
};

export const MONEY_KEY = /amount|total|value|price|donation|salary|pledged/i;
export const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const ENUM_LIKE = /^[A-Z][A-Z0-9_]{2,}$/;
