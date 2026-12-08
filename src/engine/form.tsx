// Generated forms. A list of fields becomes controls; `collect()` turns what the user typed into
// the request body (numbers as numbers, dates as ISO, files uploaded first and sent as ids).
// With `onlyChanged`, only the fields the user touched are sent, which is what PATCH wants.
import { useQuery } from '@tanstack/react-query';
import { FileText, ImageUp, Plus, Search, Trash2, X } from 'lucide-react';
import { useCallback, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { FieldShell, Spinner } from '@/components/ui/Bits';
import { useOptions } from '@/config/sources';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { get, humanize, setPath, toLocalInput } from '@/lib/format';
import { useCtx } from './ctx';
import type { Ctx, Field, Option } from './types';

/** Thrown by collect() when a required field is empty; the fields are already marked. */
export class FormError extends Error {}

type Raw = Record<string, any>;
const optValue = (o: Option) => (Array.isArray(o) ? o[0] : o);
const optLabel = (o: Option) => (Array.isArray(o) ? o[1] : humanize(o));
const newLine = (field: Field): Raw => Object.fromEntries((field.columns || []).map((c) => [c.name, initRaw(c, {})]));

function initRaw(field: Field, initial: any): any {
  let init = get(initial, field.from || field.name);
  if (init === undefined) init = field.value;
  const empty = init === null || init === undefined || init === '';
  switch (field.type) {
    case 'date':
      return empty ? '' : String(init).slice(0, 10);
    case 'month':
      return empty ? '' : String(init).slice(0, 7);
    case 'datetime':
      return empty ? '' : toLocalInput(String(init));
    case 'checkbox':
      return Boolean(init ?? field.default ?? false);
    case 'select':
      if (init === true) return 'true';
      if (init === false) return 'false';
      if (empty) return field.noEmpty && field.options?.length ? optValue(field.options[0]) : '';
      return String(init);
    case 'tags':
    case 'numlist':
      return Array.isArray(init) ? init.map(String) : [];
    case 'timings':
      return Array.isArray(init) ? init.map((t: any) => ({ label: t.label ?? '', from: t.from ?? '', to: t.to ?? '' })) : [];
    case 'file':
      return { file: null, currentId: empty ? null : init };
    case 'checks':
    case 'permissions':
      return Array.isArray(init) ? [...init] : [];
    case 'lines':
      return [newLine(field)];
    default:
      return empty ? '' : String(init);
  }
}

async function readRaw(field: Field, raw: any, ctx: Ctx, dirty: boolean): Promise<unknown> {
  switch (field.type) {
    case 'number':
      return raw === '' ? undefined : Number(raw);
    case 'datetime':
      return raw ? new Date(raw).toISOString() : undefined;
    case 'checkbox':
      return raw ? true : field.omitFalse ? undefined : false;
    case 'select':
      return raw === '' ? undefined : field.boolean ? raw === 'true' : raw;
    case 'tags':
      return raw.length ? raw : dirty ? [] : undefined;
    case 'numlist':
      return raw.length ? raw.map(Number).filter((n: number) => !Number.isNaN(n)) : dirty ? [] : undefined;
    case 'timings': {
      const rows = raw.filter((t: any) => t.label.trim() && t.from && t.to).map((t: any) => ({ label: t.label.trim(), from: t.from, to: t.to }));
      return rows.length || dirty ? rows : undefined;
    }
    case 'file':
      return raw.file ? (await ctx.upload(raw.file, field.purpose!, field.temple !== false)).id : undefined;
    case 'checks':
    case 'permissions':
      return [...raw];
    case 'lines': {
      const out: Raw[] = [];
      for (const line of raw as Raw[]) {
        const item: Raw = {};
        for (const col of field.columns || []) {
          const v = await readRaw(col, line[col.name], ctx, true);
          if (v !== undefined) item[col.name] = v;
        }
        if (Object.keys(item).length) out.push(item);
      }
      return out;
    }
    default:
      return String(raw).trim() || undefined;
  }
}

const isEmpty = (field: Field, value: unknown) =>
  value === undefined || value === null || (field.type === 'checkbox' && value !== true) || (Array.isArray(value) && value.length === 0);

export interface FormApi {
  fields: Field[];
  raw: Raw;
  errors: Record<string, string>;
  set: (name: string, value: any) => void;
  /** Values to send. Throws FormError when something required is missing. */
  collect: (opts: { ctx: Ctx; onlyChanged?: boolean }) => Promise<Raw>;
  /** Marks fields named in the backend's validation messages. */
  applyServerErrors: (error: unknown) => void;
  reset: (initial?: any) => void;
}

export function useForm(fields: Field[], initial: any = {}): FormApi {
  const build = (from: any) => Object.fromEntries(fields.map((f) => [f.name, initRaw(f, from)]));
  const [raw, setRaw] = useState<Raw>(() => build(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = useRef(new Set<string>());
  const rawRef = useRef(raw);
  rawRef.current = raw;

  const set = useCallback((name: string, value: any) => {
    dirty.current.add(name);
    setRaw((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const { [name]: _gone, ...rest } = prev;
      return rest;
    });
  }, []);

  return {
    fields,
    raw,
    errors,
    set,
    async collect({ ctx, onlyChanged = false }) {
      const out: Raw = {};
      const problems: Record<string, string> = {};
      const pending: [Field, any][] = [];
      // Check required fields first, so nothing is uploaded for a form that will not be sent.
      for (const field of fields) {
        const touched = dirty.current.has(field.name);
        if (onlyChanged && !touched) continue;
        const current = rawRef.current[field.name];
        const preview = field.type === 'file' ? (current.file ?? undefined) : await readRaw(field, current, ctx, touched);
        if (field.required && isEmpty(field, preview)) problems[field.name] = field.type === 'checkbox' ? 'Please tick this box' : `${field.label} is required`;
        pending.push([field, current]);
      }
      if (Object.keys(problems).length) {
        setErrors(problems);
        throw new FormError('Please fill in the highlighted fields');
      }
      for (const [field, current] of pending) {
        const value = await readRaw(field, current, ctx, dirty.current.has(field.name));
        if (value !== undefined) setPath(out, field.name, value);
      }
      return out;
    },
    applyServerErrors(error) {
      if (!(error instanceof ApiError) || error.status !== 400) return;
      const found: Record<string, string> = {};
      for (const message of error.messages) {
        const field = fields.find((f) => message.startsWith(`${f.name} `) || message.startsWith(`${f.name.split('.').pop()} `) || message.startsWith(`${f.name}.`));
        if (field && !found[field.name]) found[field.name] = message;
      }
      if (Object.keys(found).length) setErrors(found);
    },
    reset(next = initial) {
      dirty.current.clear();
      setErrors({});
      setRaw(build(next));
    },
  };
}

// ---- controls ------------------------------------------------------------------------------
interface ControlProps {
  field: Field;
  value: any;
  onChange: (value: any) => void;
  /** The other values of the form (for selects that depend on another field). */
  siblings: Raw;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  compact?: boolean;
}

function TagInput({ field, value, onChange, id, disabled }: ControlProps) {
  const [draft, setDraft] = useState('');
  const numeric = field.type === 'numlist';
  const add = () => {
    const parts = draft.split(',').map((s) => s.trim()).filter((s) => s && (!numeric || !Number.isNaN(Number(s))));
    if (parts.length) onChange([...new Set([...value, ...parts])]);
    setDraft('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add();
    } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
  };
  return (
    <div className="control flex h-auto flex-wrap items-center gap-1.5 py-1.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
      {value.map((tag: string) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-primary-soft py-0.5 pr-1 pl-2 text-xs font-medium text-primary">
          {numeric ? `₹${Number(tag).toLocaleString('en-IN')}` : tag}
          {!disabled && (
            <button type="button" onClick={() => onChange(value.filter((t: string) => t !== tag))} className="rounded p-0.5 hover:bg-primary/15" aria-label={`Remove ${tag}`}>
              <X className="size-3" />
            </button>
          )}
        </span>
      ))}
      <input
        id={id}
        value={draft}
        disabled={disabled}
        inputMode={numeric ? 'numeric' : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        onBlur={add}
        placeholder={value.length ? '' : field.placeholder || 'Type and press Enter'}
        className="min-w-24 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-fg-faint"
      />
    </div>
  );
}

function TimingsInput({ value, onChange, disabled }: ControlProps) {
  const update = (i: number, patch: Raw) => onChange(value.map((row: Raw, n: number) => (n === i ? { ...row, ...patch } : row)));
  return (
    <div className="space-y-2">
      {value.map((row: Raw, i: number) => (
        <div key={i} className="grid grid-cols-[1fr_7rem_7rem_auto] items-center gap-2">
          <input className="control" placeholder="Morning darshan" value={row.label} disabled={disabled} onChange={(e) => update(i, { label: e.target.value })} aria-label="Label" />
          <input className="control" type="time" value={row.from} disabled={disabled} onChange={(e) => update(i, { from: e.target.value })} aria-label="From" />
          <input className="control" type="time" value={row.to} disabled={disabled} onChange={(e) => update(i, { to: e.target.value })} aria-label="To" />
          <Button size="icon" variant="ghost" icon={Trash2} disabled={disabled} onClick={() => onChange(value.filter((_: Raw, n: number) => n !== i))} aria-label="Remove timing" />
        </div>
      ))}
      {!disabled && (
        <Button size="sm" icon={Plus} onClick={() => onChange([...value, { label: '', from: '', to: '' }])}>
          Add timing
        </Button>
      )}
    </div>
  );
}

function FileInput({ field, value, onChange, id, disabled }: ControlProps) {
  const file: File | null = value.file;
  const preview = useMemo(() => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file]);
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-[4.5rem] cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-3.5 py-3 transition hover:border-primary hover:bg-primary-soft/40',
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      {preview ? (
        <img src={preview} alt="" className="size-12 rounded-lg object-cover" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-surface text-fg-faint">{file ? <FileText className="size-5" /> : <ImageUp className="size-5" />}</span>
      )}
      <span className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-medium text-fg">{file ? file.name : value.currentId ? 'Replace the current file' : 'Choose a file'}</span>
        <span className="block text-xs text-fg-faint">{file ? `${Math.round(file.size / 1024)} KB` : 'JPEG, PNG, WebP or PDF, up to 5 MB'}</span>
      </span>
      {file && (
        <Button
          size="iconSm"
          variant="ghost"
          icon={X}
          aria-label="Clear file"
          onClick={(e) => {
            e.preventDefault();
            onChange({ ...value, file: null });
          }}
        />
      )}
      <input
        id={id}
        type="file"
        className="sr-only"
        disabled={disabled}
        accept={field.accept || 'image/jpeg,image/png,image/webp,application/pdf'}
        onChange={(e) => onChange({ ...value, file: e.target.files?.[0] ?? null })}
      />
    </label>
  );
}

function RemoteSelect({ field, value, onChange, siblings, id, invalid, disabled }: ControlProps) {
  const ctx = useCtx();
  const dep = field.dependsOn ? siblings[field.dependsOn] : undefined;
  const waiting = !!field.dependsOn && !dep;
  const { data, isLoading } = useOptions(field.source, ctx, dep, !waiting);
  const options = data || [];
  return (
    <select id={id} className="control" value={options.some((o) => o[0] === value) ? value : ''} aria-invalid={invalid} disabled={disabled || waiting} onChange={(e) => onChange(e.target.value)}>
      <option value="">{waiting ? `Choose ${humanize(field.dependsOn!.replace(/Id$/, '')).toLowerCase()} first` : isLoading ? 'Loading…' : field.placeholder || (field.required ? 'Select…' : 'Any')}</option>
      {options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}

function Tick({ checked, onChange, label, sub, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; sub?: string; disabled?: boolean }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm transition', checked ? 'border-primary/40 bg-primary-soft/60' : 'border-line hover:border-line-strong')}>
      <input type="checkbox" className="mt-0.5 size-4 accent-(--primary)" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">
        <span className="block text-fg">{label}</span>
        {sub && <span className="block truncate font-mono text-[11px] text-fg-faint">{sub}</span>}
      </span>
    </label>
  );
}

function ChecksInput({ field, value, onChange, disabled }: ControlProps) {
  const ctx = useCtx();
  const { data, isLoading } = useOptions(field.source, ctx);
  if (isLoading) return <Spinner />;
  const toggle = (key: string, on: boolean) => onChange(on ? [...value, key] : value.filter((v: string) => v !== key));
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {(data || []).map(([key, label]) => (
        <Tick key={key} label={label} checked={value.includes(key)} disabled={disabled} onChange={(on) => toggle(key, on)} />
      ))}
    </div>
  );
}

/** Tick boxes for every permission in the catalog, grouped as the backend groups them. */
function PermissionsInput({ value, onChange, disabled }: ControlProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['permissions'],
    staleTime: 5 * 60_000,
    queryFn: async () => (await api('GET', '/permissions', { query: { pageSize: 100 } })).items as { group: string; permissions: { key: string; label: string }[] }[],
  });
  if (isLoading) return <Spinner />;
  const selected = new Set<string>(value);
  const total = (data || []).reduce((n, g) => n + g.permissions.length, 0);
  return (
    <div className="space-y-4">
      <p className="text-xs text-fg-muted">
        {selected.size} of {total} permissions ticked
      </p>
      {(data || []).map((group) => {
        const keys = group.permissions.map((p) => p.key);
        const all = keys.every((k) => selected.has(k));
        return (
          <fieldset key={group.group} className="rounded-xl border border-line p-3.5">
            <legend className="flex items-center gap-3 px-1.5 text-[13px] font-semibold text-fg">
              {group.group}
              {!disabled && (
                <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => onChange(all ? value.filter((v: string) => !keys.includes(v)) : [...new Set([...value, ...keys])])}>
                  {all ? 'Clear' : 'Select all'}
                </button>
              )}
            </legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {group.permissions.map((p) => (
                <Tick key={p.key} label={p.label} sub={p.key} checked={selected.has(p.key)} disabled={disabled} onChange={(on) => onChange(on ? [...value, p.key] : value.filter((v: string) => v !== p.key))} />
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

function LinesInput({ field, value, onChange, disabled }: ControlProps) {
  const columns = field.columns || [];
  return (
    <div className="space-y-2.5">
      {value.map((line: Raw, i: number) => (
        <div key={i} className="grid items-end gap-2 rounded-xl border border-line bg-surface-2/40 p-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
          {columns.map((col) => (
            <FieldShell key={col.name} label={col.label}>
              <Control field={col} value={line[col.name]} siblings={line} disabled={disabled} onChange={(v) => onChange(value.map((row: Raw, n: number) => (n === i ? { ...row, [col.name]: v } : row)))} />
            </FieldShell>
          ))}
          <Button size="icon" variant="ghost" icon={Trash2} disabled={disabled || value.length === 1} aria-label="Remove line" onClick={() => onChange(value.filter((_: Raw, n: number) => n !== i))} />
        </div>
      ))}
      {!disabled && (
        <Button size="sm" icon={Plus} onClick={() => onChange([...value, newLine(field)])}>
          Add line
        </Button>
      )}
    </div>
  );
}

export function Control(props: ControlProps) {
  const { field, value, onChange, id, invalid, disabled, compact } = props;
  const common = { id, disabled, 'aria-invalid': invalid || undefined, placeholder: field.placeholder };
  switch (field.type) {
    case 'textarea':
      return <textarea {...common} className="control" rows={field.rows || 4} value={value} onChange={(e) => onChange(e.target.value)} />;
    case 'number':
      return <input {...common} className="control tabular" type="number" step="any" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />;
    case 'datetime':
      return <input {...common} className="control" type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} />;
    case 'checkbox':
      return (
        <label className={cn('flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-sm text-fg transition hover:border-line-strong', compact ? 'h-10' : 'min-h-10 py-2', disabled && 'pointer-events-none opacity-60')}>
          <input id={id} type="checkbox" className="size-4 accent-(--primary)" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
          {field.text || 'Yes'}
        </label>
      );
    case 'select':
      return (
        <select {...common} className="control" value={value} onChange={(e) => onChange(e.target.value)}>
          {!field.noEmpty && <option value="">{field.placeholder || (compact ? 'All' : field.required ? 'Select…' : '—')}</option>}
          {(field.options || []).map((o) => (
            <option key={optValue(o)} value={optValue(o)}>
              {optLabel(o)}
            </option>
          ))}
        </select>
      );
    case 'tags':
    case 'numlist':
      return <TagInput {...props} />;
    case 'timings':
      return <TimingsInput {...props} />;
    case 'file':
      return <FileInput {...props} />;
    case 'remote':
      return <RemoteSelect {...props} />;
    case 'checks':
      return <ChecksInput {...props} />;
    case 'permissions':
      return <PermissionsInput {...props} />;
    case 'lines':
      return <LinesInput {...props} />;
    default:
      return (
        <input
          {...common}
          className="control"
          type={field.type}
          value={value}
          autoComplete={field.type === 'password' ? 'new-password' : 'off'}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

const WIDE = new Set(['textarea', 'timings', 'checks', 'permissions', 'lines']);

/** The fields of a form in a two-column grid. */
export function FormFields({ form, disabled, className }: { form: FormApi; disabled?: boolean; className?: string }) {
  const uid = useId();
  return (
    <div className={cn('grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2', className)}>
      {form.fields.map((field) => {
        const id = `${uid}-${field.name}`;
        return (
          <FieldShell
            key={field.name}
            htmlFor={field.type === 'checkbox' || field.type === 'file' ? undefined : id}
            label={field.label}
            required={field.required}
            hint={field.hint}
            error={form.errors[field.name]}
            className={cn((WIDE.has(field.type) || field.wide) && 'sm:col-span-2')}
          >
            <Control field={field} id={id} value={form.raw[field.name]} siblings={form.raw} invalid={!!form.errors[field.name]} disabled={disabled} onChange={(v) => form.set(field.name, v)} />
          </FieldShell>
        );
      })}
    </div>
  );
}

/** The same fields laid out in one row, for the filter bar above a table. */
export function FilterFields({ form }: { form: FormApi }) {
  const uid = useId();
  return (
    <div className="flex flex-wrap items-end gap-2.5">
      {form.fields.map((field) => {
        const id = `${uid}-${field.name}`;
        const search = field.name === 'q' || field.name === 'search';
        if (search)
          return (
            <div key={field.name} className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-faint" />
              <input id={id} className="control pl-9" type="search" placeholder="Search…" aria-label="Search" value={form.raw[field.name]} onChange={(e) => form.set(field.name, e.target.value)} />
            </div>
          );
        return (
          <div key={field.name} className={cn('flex flex-col gap-1', field.type === 'checkbox' ? 'w-auto' : 'w-[calc(50%-0.4rem)] sm:w-40')}>
            <label htmlFor={id} className="text-[11px] font-medium tracking-wide text-fg-faint uppercase">
              {field.label}
            </label>
            <Control field={{ ...field, required: false }} id={id} value={form.raw[field.name]} siblings={form.raw} compact onChange={(v) => form.set(field.name, v)} />
          </div>
        );
      })}
    </div>
  );
}
