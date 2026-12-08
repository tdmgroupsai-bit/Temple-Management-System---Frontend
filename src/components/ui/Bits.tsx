// Small building blocks shared by every screen.
import { Check, CircleAlert, Copy, Inbox, LoaderCircle, RefreshCw, type LucideIcon } from 'lucide-react';
import { Tooltip } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import { Button } from './Button';

export function Card({ className, children, title, action, pad = true }: { className?: string; children: ReactNode; title?: ReactNode; action?: ReactNode; pad?: boolean }) {
  return (
    <section className={cn('card', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-1">
          <h3 className="font-sans text-[13px] font-semibold tracking-wide text-fg-muted uppercase">{title}</h3>
          {action}
        </header>
      )}
      <div className={cn(pad && 'p-5', pad && (title || action) && 'pt-3')}>{children}</div>
    </section>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cn('skeleton h-4', className)} />;

export const Spinner = ({ className }: { className?: string }) => <LoaderCircle className={cn('size-5 animate-spin text-fg-faint', className)} />;

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-fg-muted">
      <Spinner /> {label}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, hint, action }: { icon?: LucideIcon; title: string; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-fg-faint">
        <Icon className="size-5.5" />
      </div>
      <p className="mt-4 font-medium text-fg">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-fg-muted">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Shows a failed call the way the backend described it: status, code, message. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger">
        <CircleAlert className="size-5.5" />
      </div>
      <p className="mt-4 font-medium text-fg">{e?.status === 403 ? 'You do not have access to this' : e?.status === 0 ? 'Cannot reach the server' : 'Something went wrong'}</p>
      <p className="mt-1 max-w-md text-sm text-fg-muted">{error instanceof Error ? error.message : String(error)}</p>
      {e && e.status > 0 && (
        <p className="mt-2 font-mono text-xs text-fg-faint">
          {e.status} {e.code}
        </p>
      )}
      {onRetry && (
        <Button className="mt-5" size="sm" icon={RefreshCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Progress({ value, className, tone = 'primary' }: { value: number | null | undefined; className?: string; tone?: 'primary' | 'success' }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-surface-3', className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', tone === 'success' ? 'bg-success' : 'bg-linear-to-r from-amber-500 to-primary')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-linear-to-br from-amber-400 to-orange-600 text-[13px] font-semibold text-white', className)} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (value: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn('inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface-2 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition',
            o.value === value ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tip({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={6} className="z-[70] max-w-xs rounded-lg bg-fg px-2.5 py-1.5 text-xs text-bg shadow-pop animate-fade-in">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size="xs"
      variant="ghost"
      icon={done ? Check : Copy}
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? 'Copied' : label}
    </Button>
  );
}

/** Label + control + hint or error, used by every form field. */
export function FieldShell({ label, required, hint, error, children, className, htmlFor }: { label?: ReactNode; required?: boolean; hint?: ReactNode; error?: string; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-fg">
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-fg-faint">{hint}</p> : null}
    </div>
  );
}

export function IconTile({ icon: Icon, tone = 'primary', className }: { icon: LucideIcon; tone?: 'primary' | 'good' | 'warn' | 'bad' | 'info' | 'plain'; className?: string }) {
  const tones = {
    primary: 'bg-primary-soft text-primary',
    good: 'bg-success-soft text-success',
    warn: 'bg-warning-soft text-warning',
    bad: 'bg-danger-soft text-danger',
    info: 'bg-info-soft text-info',
    plain: 'bg-surface-2 text-fg-muted',
  };
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tones[tone], className)}>
      <Icon className="size-5" />
    </span>
  );
}
