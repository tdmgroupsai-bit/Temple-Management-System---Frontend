import { useMemo } from 'react';
import { PAGES } from '@/config/pages';
import { useCtx } from '@/engine/ctx';
import { canSee } from '@/engine/rbac';
import type { PageDef } from '@/engine/types';

/** The pages this user may open, grouped as the menu shows them. */
export function useVisibleGroups(): [group: string, pages: PageDef[]][] {
  const ctx = useCtx();
  return useMemo(() => {
    const groups = new Map<string, PageDef[]>();
    for (const page of PAGES) {
      if (!canSee(page, ctx)) continue;
      if (!groups.has(page.group)) groups.set(page.group, []);
      groups.get(page.group)!.push(page);
    }
    return [...groups.entries()];
  }, [ctx]);
}
