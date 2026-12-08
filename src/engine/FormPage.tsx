// A page that shows one record in a form (organisation profile, temple profile, my profile).
// Loads it, saves only the fields that were changed, and offers the page's extra actions.
import { useQuery } from '@tanstack/react-query';
import { Lock, Save } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ErrorState, Loading } from '@/components/ui/Bits';
import { api } from '@/lib/api';
import { refreshAll } from '@/lib/query';
import { resolve, runAction } from './actions';
import { useCtx } from './ctx';
import { FormError, FormFields, useForm } from './form';
import { toastError } from './overlays';
import { allowed } from './rbac';
import type { Ctx, PageDef } from './types';

function LoadedForm({ page, data, ctx, reload }: { page: PageDef; data: any; ctx: Ctx; reload: () => Promise<void> }) {
  const canEdit = allowed(page.rbac?.edit, ctx);
  const form = useForm(page.fields || [], page.mapLoad ? page.mapLoad(data) : data);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const values = await form.collect({ ctx, onlyChanged: true });
      if (!Object.keys(values).length) {
        toast.info('Nothing was changed');
        return;
      }
      await api(page.save?.method || 'PATCH', resolve(page.save!.path, ctx), { body: values });
      toast.success('Changes saved');
      await page.afterSave?.(ctx);
      await reload();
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

  const actions = (page.actions || []).filter((a) => allowed(a.perm, ctx) && (!a.when || a.when(data, ctx)));
  const TONE = { ok: 'success', danger: 'danger', '': 'secondary' } as const;

  return (
    <div className="space-y-5">
      {page.summary?.(data, ctx)}
      <div className="card">
        <form
          className="p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (canEdit) save();
          }}
        >
          <FormFields form={form} disabled={!canEdit} />
        </form>
        <div className="flex flex-wrap items-center gap-2 rounded-b-2xl border-t border-line bg-surface-2/50 px-5 py-3.5 sm:px-6">
          {canEdit ? (
            <Button variant="primary" icon={Save} loading={busy} onClick={save}>
              Save changes
            </Button>
          ) : (
            <span className="flex items-center gap-2 text-sm text-fg-muted">
              <Lock className="size-4" /> You can view this, but not change it.
            </span>
          )}
          <span className="flex-1" />
          {actions.map((a) => (
            <Button key={a.label} variant={TONE[a.tone || '']} icon={a.icon} onClick={() => runAction(a, data, ctx, reload)}>
              {a.label}
            </Button>
          ))}
        </div>
      </div>
      {page.extra?.(data, ctx, reload)}
    </div>
  );
}

export function FormPage({ page }: { page: PageDef }) {
  const ctx = useCtx();
  const url = resolve(page.load!, ctx);
  const query = useQuery({ queryKey: ['record', url], queryFn: () => api('GET', url) });
  const reload = async () => {
    await refreshAll();
  };
  if (query.isLoading) return <Loading />;
  if (query.error) return <div className="card"><ErrorState error={query.error} onRetry={() => query.refetch()} /></div>;
  // A fresh form whenever the record changes on the server, so saved values become the new baseline.
  return <LoadedForm key={`${url}:${query.dataUpdatedAt}`} page={page} data={query.data} ctx={ctx} reload={reload} />;
}
