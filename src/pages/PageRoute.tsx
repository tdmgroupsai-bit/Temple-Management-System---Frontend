// Renders one feature from the catalogue: header, then a list, a form, or its own component.
import { motion } from 'motion/react';
import { Navigate, useParams } from 'react-router';
import { IconTile } from '@/components/ui/Bits';
import { isTempleGroup, pageById } from '@/config/pages';
import { useCtx } from '@/engine/ctx';
import { FormPage } from '@/engine/FormPage';
import { ListView } from '@/engine/ListView';
import { canSee, rightsOf } from '@/engine/rbac';
import type { Ctx, ListConfig, PageDef } from '@/engine/types';
import { cn } from '@/lib/cn';

/** What the user may do here. Solid = allowed; struck through = the feature has it, this role does not. */
export function RightsChips({ page, ctx, className }: { page: PageDef; ctx: Ctx; className?: string }) {
  const r = rightsOf(page, ctx);
  const chip = (label: string, on: boolean | null) =>
    on === null ? null : (
      <span
        key={label}
        title={on ? 'Allowed for you' : 'Not allowed for your role'}
        className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-medium', on ? 'bg-success-soft text-success' : 'bg-surface-2 text-fg-faint line-through')}
      >
        {label}
      </span>
    );
  return <span className={cn('inline-flex flex-wrap gap-1', className)}>{[chip('View', true), chip('Add', r.add), chip('Edit', r.edit), chip(r.removeLabel, r.remove)]}</span>;
}

export function PageRoute() {
  const { pageId } = useParams();
  const ctx = useCtx();
  const page = pageById(pageId);
  // A page the user may not view does not exist for them.
  if (!page || !canSee(page, ctx)) return <Navigate to="/" replace />;
  const Custom = page.component;
  const scopeKey = page.scope === 'temple' ? ctx.templeId : 'all';

  return (
    <motion.div key={`${page.id}:${scopeKey}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
      <header className="mb-6 flex flex-wrap items-start gap-4">
        <IconTile icon={page.icon} className="mt-0.5 size-11" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-fg-faint uppercase">
            {isTempleGroup(page.group) && ctx.temple ? `${ctx.temple.name} · ${page.group}` : page.group}
          </p>
          <h1 className="text-[1.75rem] leading-tight font-semibold text-fg">{page.title}</h1>
          {page.about && <p className="mt-1 max-w-3xl text-sm text-fg-muted">{page.about}</p>}
        </div>
        <div className="flex items-center gap-2 pt-1 text-xs text-fg-faint">
          You can <RightsChips page={page} ctx={ctx} />
        </div>
      </header>
      {page.kind === 'list' ? <ListView config={page as ListConfig} /> : page.kind === 'form' ? <FormPage page={page} /> : Custom ? <Custom /> : null}
    </motion.div>
  );
}
