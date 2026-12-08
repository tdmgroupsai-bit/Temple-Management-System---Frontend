import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { humanize, toneOf, type Tone } from '@/lib/format';

const TONE_CLASS: Record<Tone, string> = {
  good: 'bg-success-soft text-success',
  warn: 'bg-warning-soft text-warning',
  bad: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  plain: 'bg-surface-2 text-fg-muted',
};

const DOT_CLASS: Record<Tone, string> = {
  good: 'bg-success',
  warn: 'bg-warning',
  bad: 'bg-danger',
  info: 'bg-info',
  plain: 'bg-fg-faint',
};

export function Badge({ tone = 'plain', dot, className, children }: { tone?: Tone; dot?: boolean; className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', TONE_CLASS[tone], className)}>
      {dot && <span className={cn('size-1.5 rounded-full', DOT_CLASS[tone])} />}
      {children}
    </span>
  );
}

/** An enum value from the API (PENDING_APPROVAL…) as a coloured pill. */
export function StatusBadge({ value, className }: { value: unknown; className?: string }) {
  return (
    <Badge tone={toneOf(value)} dot className={className}>
      {humanize(value)}
    </Badge>
  );
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-md border border-line bg-surface-2 px-2 py-0.5 text-xs text-fg-muted', className)}>{children}</span>;
}
