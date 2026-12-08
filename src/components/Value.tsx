// Turns any API value into something readable: badges, rupees, dates, names, thumbnails.
import type { ReactNode } from 'react';
import { fileUrl } from '@/lib/api';
import { safeUrl } from '@/lib/safe';
import { dateOnly, dateTime, ENUM_LIKE, ISO_DATE, ISO_TIME, labelize, money, MONEY_KEY, personName } from '@/lib/format';
import { Badge, Chip, StatusBadge } from './ui/Badge';

const IMAGE_PATH = /\.(png|jpe?g|webp|gif)(\?.*)?$/i;
const Dash = () => <span className="text-fg-faint">—</span>;

function Thumb({ url }: { url: string }) {
  const src = safeUrl(fileUrl(url));
  if (!src) return <Dash />;
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="inline-block">
      <img src={src} alt="" loading="lazy" className="h-14 w-20 rounded-lg border border-line object-cover" />
    </a>
  );
}

export function Value({ value, name = '' }: { value: unknown; name?: string }): ReactNode {
  if (value === null || value === undefined || value === '') return <Dash />;
  if (typeof value === 'boolean') return <Badge tone={value ? 'good' : 'plain'}>{value ? 'Yes' : 'No'}</Badge>;
  if (typeof value === 'number') return <span className="tabular">{MONEY_KEY.test(name) ? money(value) : new Intl.NumberFormat('en-IN').format(value)}</span>;
  if (typeof value === 'string') {
    if (ISO_TIME.test(value)) return <span className="whitespace-nowrap">{dateTime(value)}</span>;
    if (MONEY_KEY.test(name) && /^-?\d+(\.\d+)?$/.test(value)) return <span className="tabular whitespace-nowrap">{money(value)}</span>;
    if (ISO_DATE.test(value)) return <span className="whitespace-nowrap">{dateOnly(value)}</span>;
    if (ENUM_LIKE.test(value)) return <StatusBadge value={value} />;
    if (IMAGE_PATH.test(value) && (value.startsWith('/') || value.startsWith('http'))) return <Thumb url={value} />;
    if (/^https?:\/\//.test(value))
      return (
        <a href={safeUrl(value)} target="_blank" rel="noopener noreferrer" className="break-all text-primary hover:underline">
          {value.length > 60 ? value.slice(0, 60) + '…' : value}
        </a>
      );
    return value.length > 140 ? <span title={value}>{value.slice(0, 140)}…</span> : value;
  }
  if (Array.isArray(value)) {
    if (!value.length) return <Dash />;
    if (value.every((v) => typeof v !== 'object'))
      return (
        <span className="flex flex-wrap gap-1">
          {value.map((v, i) => (
            <Chip key={i}>{String(v)}</Chip>
          ))}
        </span>
      );
    return `${value.length} item${value.length === 1 ? '' : 's'}`;
  }
  const o = value as Record<string, any>;
  if (o.firstName) return personName(o);
  if (o.user?.firstName) return personName(o.user);
  if (typeof o.url === 'string' && IMAGE_PATH.test(o.url)) return <Thumb url={o.url} />;
  if (o.file?.url && IMAGE_PATH.test(o.file.url)) return <Thumb url={o.file.url} />;
  if (o.name) return String(o.name);
  if (o.title) return String(o.title);
  return <span className="font-mono text-xs text-fg-muted">{JSON.stringify(value)}</span>;
}

const HIDDEN_KEY = /(^id$|Id$|^passwordHash$)/;
const isScalar = (v: unknown) => v === null || typeof v !== 'object' || (Array.isArray(v) && v.every((x) => typeof x !== 'object'));
const isNamed = (v: any) => v && typeof v === 'object' && !Array.isArray(v) && (v.firstName || v.user?.firstName);

/** A table whose columns come from the rows themselves (reports, nested lists). */
export function AutoTable({ rows, hide = [] }: { rows: any[]; hide?: string[] }) {
  if (!rows?.length) return <p className="py-6 text-center text-sm text-fg-muted">No rows.</p>;
  const keys = Object.keys(rows[0]).filter((k) => !hide.includes(k) && !HIDDEN_KEY.test(k));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {keys.map((k) => (
              <th key={k} className="px-3 py-2.5 text-xs font-semibold tracking-wide whitespace-nowrap text-fg-muted uppercase">
                {labelize(k)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, i) => (
            <tr key={row.id ?? i} className="hover:bg-surface-2/60">
              {keys.map((k) => (
                <td key={k} className="px-3 py-2.5 align-middle">
                  <Value value={row[k]} name={k} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A whole record, laid out as label/value pairs with nested records in their own sections. */
export function ObjectView({ data, nested = false }: { data: any; nested?: boolean }) {
  if (data === null || typeof data !== 'object') return <Value value={data} />;
  const entries = Object.entries(data).filter(([k]) => !HIDDEN_KEY.test(k));
  const scalars = entries.filter(([, v]) => isScalar(v) || isNamed(v));
  const objects = entries.filter(([, v]) => !isScalar(v) && !isNamed(v) && !Array.isArray(v));
  const lists = entries.filter(([, v]) => Array.isArray(v) && !isScalar(v)) as [string, any[]][];
  if (!entries.length) return <Dash />;
  return (
    <div className="space-y-5">
      {scalars.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2">
          {scalars.map(([k, v]) => (
            <div key={k} className={typeof v === 'string' && v.length > 80 ? 'sm:col-span-2' : ''}>
              <dt className="text-xs text-fg-faint">{labelize(k)}</dt>
              <dd className="mt-0.5 text-sm break-words text-fg">
                <Value value={v} name={k} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {objects.map(([k, v]) => (
        <section key={k} className={nested ? '' : 'rounded-xl border border-line bg-surface-2/40 p-4'}>
          <h4 className="mb-3 font-sans text-xs font-semibold tracking-wide text-fg-muted uppercase">{labelize(k)}</h4>
          <ObjectView data={v} nested />
        </section>
      ))}
      {lists.map(([k, rows]) => (
        <section key={k} className="rounded-xl border border-line">
          <h4 className="border-b border-line px-4 py-2.5 font-sans text-xs font-semibold tracking-wide text-fg-muted uppercase">
            {labelize(k)} <span className="text-fg-faint">({rows.length})</span>
          </h4>
          <AutoTable rows={rows} />
        </section>
      ))}
    </div>
  );
}
