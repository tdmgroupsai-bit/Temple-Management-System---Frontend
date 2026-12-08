// Who may see and do what. The backend is always the judge; hiding a button is only for clarity.
import type { Ctx, PageDef, Perm } from './types';

/** `perm` is a permission key, a role, or a list where any one is enough. No perm = allowed. */
export function allowed(perm: Perm, ctx: Ctx): boolean {
  if (perm === undefined || perm === null) return true;
  return [perm].flat().some((key) => (/^[A-Z_]+$/.test(key) ? ctx.role === key : ctx.can(key)));
}

export function canSee(page: PageDef, ctx: Ctx): boolean {
  if (!ctx.me || !ctx.role) return false;
  if (page.roles && !page.roles.includes(ctx.role)) return false;
  switch (page.scope) {
    case 'platform':
      return ctx.role === 'PLATFORM_OWNER';
    case 'org':
      return ctx.role === 'SUPER_ADMIN';
    case 'me':
      return ctx.role !== 'PLATFORM_OWNER';
    case 'temple':
      return ['SUPER_ADMIN', 'TEMPLE_ADMIN', 'STAFF'].includes(ctx.role) && !!ctx.templeId && allowed(page.rbac?.view, ctx);
    default:
      return false;
  }
}

export interface Rights {
  add: boolean | null;
  edit: boolean | null;
  remove: boolean | null;
  removeLabel: string;
}

/** true = allowed, false = the feature has it but this user may not, null = the feature has no such operation. */
export function rightsOf(page: PageDef, ctx: Ctx): Rights {
  const rbac = page.rbac || {};
  if (page.kind === 'form') return { add: null, edit: allowed(rbac.edit, ctx), remove: null, removeLabel: 'Delete' };
  if (page.kind !== 'list') return { add: null, edit: null, remove: null, removeLabel: 'Delete' };
  const has = {
    add: !!page.form,
    edit: !!(page.edit || page.editForm || (page.form && page.editable !== false)),
    remove: !!page.remove,
  };
  const removeLabel = typeof page.remove === 'string' ? (page.remove === 'delete' ? 'Delete' : 'Deactivate') : page.remove?.label || 'Delete';
  return {
    add: has.add ? allowed(rbac.add, ctx) : null,
    edit: has.edit ? allowed(rbac.edit, ctx) : null,
    remove: has.remove ? allowed(rbac.remove, ctx) : null,
    removeLabel,
  };
}
