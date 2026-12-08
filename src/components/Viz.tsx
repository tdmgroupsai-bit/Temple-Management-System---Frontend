// Figures and small charts, drawn in plain HTML so they stay light and themeable:
// stat tiles, a thin segmented bar with its legend list, ranked bars, and meters.
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Tip } from './ui/Bits';

const TILE_TONE = {
  plain: 'bg-surface-2 text-fg-muted',
  primary: 'bg-primary-soft text-primary',
  good: 'bg-success-soft text-success',
  warn: 'bg-warning-soft text-warning',
  bad: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
};

/** One headline number: label, value, optional note. Clickable when `onClick` is given. */
export function StatTile({ label, value, note, icon: Icon, tone = 'plain', onClick }: { label: string; value: ReactNode; note?: ReactNode; icon?: LucideIcon; tone?: keyof typeof TILE_TONE; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn('card flex items-start gap-3.5 p-4 text-left', onClick && 'transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop')}
    >
      {Icon && (
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', TILE_TONE[tone])}>
          <Icon className="size-5" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-[13px] text-fg-muted">{label}</span>
        <span className="mt-0.5 block font-sans text-2xl leading-tight font-semibold text-fg">{value ?? '—'}</span>
        {note && <span className="mt-0.5 block text-xs text-fg-faint">{note}</span>}
      </span>
    </Tag>
  );
}

export interface Part {
  label: string;
  value: number;
  /** A CSS colour, normally one of the --viz-* tokens. */
  color: string;
}

/**
 * One whole split into parts: a thin bar (surface gaps between parts) above a list that names
 * every part with its swatch, count and share, so colour never carries the meaning alone.
 */
export function SplitBar({ parts, total, unit = '' }: { parts: Part[]; total: number; unit?: string }) {
  const shown = parts.filter((p) => p.value > 0);
  const share = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
  return (
    <div>
      <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}>
        {shown.length === 0 && <span className="h-full w-full rounded-full bg-surface-3" />}
        {shown.map((p) => (
          <Tip key={p.label} label={`${p.label}: ${p.value}${unit} (${share(p.value)}%)`}>
            <span className="h-full rounded-full transition-[flex-grow] duration-500" style={{ flexGrow: p.value, flexBasis: 0, minWidth: 6, background: p.color }} />
          </Tip>
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2.5 text-sm">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 truncate text-fg-muted">{p.label}</span>
            <span className="tabular font-semibold text-fg">{p.value}</span>
            <span className="tabular w-9 text-right text-xs text-fg-faint">{share(p.value)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ranked horizontal bars: one hue, largest first, the value at the tip of each bar. */
export function BarList({ rows, format = (v) => String(v), empty = 'Nothing to show.' }: { rows: { label: string; value: number; note?: string }[]; format?: (value: number) => string; empty?: string }) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(...sorted.map((r) => r.value), 0);
  if (!sorted.length) return <p className="py-6 text-center text-sm text-fg-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {sorted.map((row) => (
        <li key={row.label} className="group">
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-fg">{row.label}</span>
            {row.note && <span className="shrink-0 text-xs text-fg-faint">{row.note}</span>}
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-3 min-w-0 flex-1">
              <Tip label={`${row.label}: ${format(row.value)}`}>
                <div className="h-full rounded-r-[4px] bg-primary transition-[width,opacity] duration-700 ease-out group-hover:opacity-80" style={{ width: max > 0 ? `${Math.max((row.value / max) * 100, row.value > 0 ? 1 : 0)}%` : 0 }} />
              </Tip>
            </div>
            <span className="tabular w-24 shrink-0 text-right text-sm font-medium text-fg">{format(row.value)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A ratio against its own whole: a filled track with the figure beside it. */
export function Meter({ value, label, className }: { value: number | null; label?: ReactNode; className?: string }) {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-primary-soft" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular w-11 shrink-0 text-right text-sm text-fg">{label ?? (value === null ? '—' : `${value}%`)}</span>
    </div>
  );
}
