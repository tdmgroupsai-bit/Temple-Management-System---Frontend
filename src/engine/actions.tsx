// Turns a feature's CRUD description into actions, and runs them:
//   Add     POST   path                      (form)
//   Edit    PATCH  path/:id                  (form, only changed fields)
//   Delete  as the feature's `remove` says   (DELETE, isActive flag, /deactivate, or custom)
// plus anything else the feature lists (approve, reject, nested lists…).
import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ErrorState, Loading } from '@/components/ui/Bits';
import { Modal, Sheet } from '@/components/ui/Overlay';
import { ObjectView } from '@/components/Value';
import { api } from '@/lib/api';
import { personName } from '@/lib/format';
import { refreshAll } from '@/lib/query';
import { useCtx } from './ctx';
import { FormError, FormFields, useForm } from './form';
import { ListView } from './ListView';
import { confirmDialog, openOverlay, toastError } from './overlays';
import { allowed } from './rbac';
import type { Action, Ctx, Field, ListConfig, PathOf, Row } from './types';

/** Paths in configuration are strings or functions of (row, ctx); "{T}" is the current temple. */
export function resolve(path: PathOf, ctx: Ctx, row?: Row): string {
  const value = typeof path === 'function' ? path(row, ctx) : path;
  return value.replaceAll('{T}', ctx.T);
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const rowTitle = (row: Row, fallback = 'Details'): string =>
  row?.name || row?.title || (row?.user ? personName(row.user) : '') || (row?.firstName ? personName(row) : '') || row?.volunteer?.user?.firstName || fallback;

// ---- form in a sheet -------------------------------------------------------------------------
interface FormSheetProps {
  title: string;
  fields: Field[];
  initial?: any;
  onlyChanged?: boolean;
  submitLabel?: string;
  intro?: ReactNode;
  onSubmit: (values: Record<string, any>) => Promise<void>;
  onClose: () => void;
}

function FormSheet({ title, fields, initial, onlyChanged, submitLabel = 'Save', intro, onSubmit, onClose }: FormSheetProps) {
  const ctx = useCtx();
  const form = useForm(fields, initial);
  const [busy, setBusy] = useState(false);
  const big = fields.some((f) => f.type === 'permissions' || f.type === 'lines') || fields.length > 12;

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const values = await form.collect({ ctx, onlyChanged });
      if (onlyChanged && !Object.keys(values).length) {
        toast.info('Nothing was changed');
        return;
      }
      await onSubmit(values);
      onClose();
    } catch (error) {
      if (error instanceof FormError) toast.error(error.message);
      else {
        form.applyServerErrors(error);
        toastError(error);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={title}
      description={intro}
      onClose={onClose}
      sticky
      size={big ? 'lg' : 'md'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} onClick={submit}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FormFields form={form} />
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/** Opens a form in a sheet. `onSubmit` may throw; the sheet then stays open with the error shown. */
export function openForm(props: Omit<FormSheetProps, 'onClose'>) {
  openOverlay((close) => <FormSheet {...props} onClose={close} />);
}

export function openResult(title: string, data: unknown) {
  openOverlay((close) => (
    <Modal title={title} size="lg" onClose={close} footer={<Button variant="primary" onClick={close}>Done</Button>}>
      <ObjectView data={data} />
    </Modal>
  ));
}

export function openListDialog(title: string, config: ListConfig) {
  openOverlay((close) => (
    <Modal title={title} size="xl" onClose={close}>
      <ListView config={config} embedded />
    </Modal>
  ));
}

// ---- details -----------------------------------------------------------------------------------
function DetailSheet({ config, row, onClose }: { config: ListConfig; row: Row; onClose: () => void }) {
  const ctx = useCtx();
  const path = config.detail === true ? itemPathOf(config)(row) : typeof config.detail === 'function' || typeof config.detail === 'string' ? config.detail : null;
  const url = path ? resolve(path, ctx, row) : null;
  const query = useQuery({ queryKey: ['detail', url], queryFn: () => api('GET', url!), enabled: !!url });
  const data = url ? query.data : row;
  return (
    <Sheet title={rowTitle(row, config.one ? cap(config.one) : 'Details')} description={config.one ? `${cap(config.one)} details` : undefined} size="lg" onClose={onClose}>
      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-6">
          <ObjectView data={data} />
          {config.detailExtra?.(data, ctx, async () => void (await query.refetch()))}
        </div>
      )}
    </Sheet>
  );
}

export function openDetail(config: ListConfig, row: Row) {
  openOverlay((close) => <DetailSheet config={config} row={row} onClose={close} />);
}

// ---- running one action ------------------------------------------------------------------------
/**
 * { method, path, fields?, body?, queryFields?, confirm?, prefill? }   a request, with a form or a confirmation first
 * { list: (row, ctx) => listConfig }                                    a nested list in a dialog
 * { run: (row, ctx, reload) => … }                                      custom code
 */
export async function runAction(action: Action, row: Row, ctx: Ctx, changed: () => Promise<void> = refreshAll) {
  if (action.run) return action.run(row, ctx, changed);
  if (action.list) return openListDialog(action.title?.(row) || action.label, action.list(row, ctx));

  const send = async (values: Record<string, any> = {}) => {
    const query: Record<string, unknown> = {};
    for (const key of action.queryFields || []) {
      if (values[key] !== undefined) query[key] = values[key];
      delete values[key];
    }
    const fixed = typeof action.body === 'function' ? action.body(row, ctx) : action.body;
    const body = action.fields || fixed ? { ...fixed, ...values } : undefined;
    const result = await api(action.method || 'POST', resolve(action.path!, ctx, row), { body, query });
    toast.success(action.success || `${action.label}: done`);
    if (action.showResult) openResult(action.label, result);
    await changed();
  };

  if (action.fields) {
    let initial: any = {};
    try {
      if (action.prefill === true) initial = row;
      else if (action.prefill) initial = await action.prefill(row, ctx);
    } catch (error) {
      return toastError(error);
    }
    openForm({
      title: action.title?.(row) || action.label,
      fields: action.fields,
      initial,
      onlyChanged: action.onlyChanged,
      submitLabel: action.submitLabel || action.label,
      intro: action.intro,
      onSubmit: send,
    });
    return;
  }
  if (action.confirm !== false) {
    const ok = await confirmDialog({ title: action.label, text: action.confirm || `${action.label}?`, okLabel: action.label, danger: action.tone === 'danger' });
    if (!ok) return;
  }
  try {
    await send();
  } catch (error) {
    toastError(error);
  }
}

// ---- the actions of a list ---------------------------------------------------------------------
export const itemPathOf = (config: ListConfig) => config.itemPath || ((row: Row) => `${config.path}/${row.id}`);
const editFields = (fields: Field[]) => fields.filter((f) => f.on !== 'create').map((f) => ({ ...f, value: undefined }));

function addAction(config: ListConfig): Action | null {
  if (!config.form) return null;
  return {
    label: `Add ${config.one || ''}`.trim(),
    method: 'POST',
    path: config.addPath || config.path,
    fields: config.form.filter((f) => f.on !== 'edit'),
    submitLabel: 'Add',
    success: `${cap(config.one || 'record')} added`,
  };
}

function editAction(config: ListConfig): Action | null {
  const base: Action = { label: 'Edit', submitLabel: 'Save changes', success: 'Changes saved', when: config.editWhen, title: () => `Edit ${config.one || ''}`.trim() };
  if (config.edit) {
    const { sendAll, ...rest } = config.edit;
    return { ...base, method: 'PATCH', prefill: true, onlyChanged: !sendAll, ...rest, when: config.edit.when || config.editWhen };
  }
  const fields = config.editForm || (config.editable !== false ? config.form : null);
  if (!fields) return null;
  return { ...base, method: 'PATCH', path: itemPathOf(config), fields: editFields(fields), prefill: true, onlyChanged: true };
}

/** The "D" of CRUD: remove, and restore where the backend keeps the record. */
function removeActions(config: ListConfig): Action[] {
  const item = itemPathOf(config);
  const also = (when?: Action['when']) => (row: Row, ctx: Ctx) => (!config.removeWhen || config.removeWhen(row, ctx)) && (!when || when(row, ctx));
  const sub = (suffix: string) => (row: Row) => `${item(row)}/${suffix}`;
  const noun = config.one || 'record';
  const kept = `Deactivate this ${noun}? It is kept, and can be reactivated later.`;
  switch (config.remove) {
    case undefined:
      return [];
    case 'delete':
      return [{ label: 'Delete', tone: 'danger', method: 'DELETE', path: item, when: also(), confirm: `Delete this ${noun}? This cannot be undone.` }];
    case 'flag':
      return [
        { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: item, body: { isActive: false }, when: also((r) => r.isActive !== false), confirm: kept },
        { label: 'Reactivate', tone: 'ok', restore: true, method: 'PATCH', path: item, body: { isActive: true }, when: also((r) => r.isActive === false), confirm: false },
      ];
    case 'endpoint':
      return [
        { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: sub('deactivate'), when: also((r) => r.isActive !== false), confirm: kept },
        { label: 'Reactivate', tone: 'ok', restore: true, method: 'PATCH', path: sub('reactivate'), when: also((r) => r.isActive === false), confirm: false },
      ];
    default: {
      const list: Action[] = [{ tone: 'danger', ...config.remove, when: also(config.remove.when) }];
      if (config.restore) list.push({ tone: 'ok', restore: true, confirm: false, ...config.restore, when: also(config.restore.when) });
      return list;
    }
  }
}

/** What this user may do on this list. */
export function actionsOf(config: ListConfig, ctx: Ctx) {
  const rbac = config.rbac || {};
  return {
    add: allowed(rbac.add, ctx) ? addAction(config) : null,
    edit: allowed(rbac.edit, ctx) ? editAction(config) : null,
    removes: allowed(rbac.remove, ctx) ? removeActions(config) : [],
    extras: (config.actions || []).filter((a) => allowed(a.perm, ctx)),
    pageActions: (config.pageActions || []).filter((a) => allowed(a.perm, ctx)),
  };
}
