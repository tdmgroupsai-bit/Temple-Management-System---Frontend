// Where the options of a "remote" select or a tick-box group come from.
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { personName } from '@/lib/format';
import { allowed } from '@/engine/rbac';
import type { Ctx, Perm } from '@/engine/types';

interface Source {
  path: (ctx: Ctx, dep?: string) => string;
  label: (row: any) => string;
  /** The permission the backend asks for this list; without it the options are not requested. */
  perm?: Perm;
}

export const SOURCES: Record<string, Source> = {
  templeDesignations: { perm: 'staff.manage', path: (c) => `${c.T}/designations?pageSize=100`, label: (r) => r.name },
  orgDesignations: { perm: 'SUPER_ADMIN', path: () => '/designations?pageSize=100&isActive=true', label: (r) => r.name },
  shifts: { perm: 'staff.view', path: (c) => `${c.T}/shifts?pageSize=100`, label: (r) => `${r.name} (${r.startTime}–${r.endTime})` },
  members: { perm: 'staff.view', path: (c) => `${c.T}/staff?pageSize=100`, label: (r) => `${personName(r.user)}${r.designation ? ' · ' + r.designation.name : ''}` },
  invCategories: { perm: 'inventory.view', path: (c) => `${c.T}/inventory/categories?pageSize=100`, label: (r) => r.name },
  items: { perm: 'inventory.view', path: (c) => `${c.T}/inventory/items?pageSize=100`, label: (r) => `${r.name} (${r.currentQuantity} ${String(r.unit).toLowerCase()})` },
  vendors: { perm: 'purchase.view', path: (c) => `${c.T}/vendors?pageSize=100`, label: (r) => r.name },
  expenseCategories: { perm: 'expense.view', path: (c) => `${c.T}/expense-categories?pageSize=100`, label: (r) => r.name },
  donationCategories: { perm: 'campaign.view', path: (c) => `${c.T}/donation-categories?pageSize=100`, label: (r) => `${r.name}${r.templeId ? '' : ' (whole trust)'}` },
  halls: { perm: 'hall.booking.view', path: (c) => `${c.T}/halls?pageSize=100`, label: (r) => r.name },
  slots: { perm: 'hall.booking.view', path: (c, hallId) => `${c.T}/halls/${hallId}/slots?pageSize=100`, label: (r) => `${r.name} (${r.startTime}–${r.endTime})` },
  publicTemples: { path: (c) => `/public/${c.orgSlug}/temples?pageSize=100`, label: (r) => [r.name, r.city].filter(Boolean).join(', ') },
};

/** May this user load the options of a source? */
export const sourceAllowed = (sourceName: string | undefined, ctx: Ctx) => !sourceName || !SOURCES[sourceName] || allowed(SOURCES[sourceName].perm, ctx);

/** Options of one source as [id, label] pairs; cached for a minute and shared by every form on screen. */
export function useOptions(sourceName: string | undefined, ctx: Ctx, dep?: string, enabled = true) {
  const source = sourceName ? SOURCES[sourceName] : undefined;
  const path = source && enabled && allowed(source.perm, ctx) ? source.path(ctx, dep) : '';
  return useQuery({
    queryKey: ['options', path],
    enabled: !!path,
    staleTime: 60_000,
    queryFn: async () => {
      const data = await api('GET', path);
      return (data.items as any[]).map((row) => [row.id, source!.label(row)] as [string, string]);
    },
  });
}
