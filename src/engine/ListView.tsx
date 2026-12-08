// A list page: filters, table, pagination, and the row actions the user is allowed to use.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Ellipsis, Eye, Pencil, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Bits';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/Menu';
import { Value } from '@/components/Value';
import { sourceAllowed } from '@/config/sources';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { get } from '@/lib/format';
import { refreshAll } from '@/lib/query';
import { actionsOf, openDetail, resolve, runAction } from './actions';
import { useCtx } from './ctx';
import { FilterFields, useForm } from './form';
import type { Action, ListConfig, Row } from './types';

const TONE_VARIANT = { ok: 'success', danger: 'danger', '': 'secondary' } as const;

export function ListView({ config, embedded = false }: { config: ListConfig; embedded?: boolean }) {
  const ctx = useCtx();
  const pageSize = config.pageSize || (embedded ? 10 : 20);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  // A filter whose options this user may not load is left out.
  const filterFields = useMemo(() => (config.filters || []).filter((f) => sourceAllowed(f.source, ctx)), [config.filters, ctx]);
  const filterForm = useForm(filterFields);
  const url = resolve(config.path, ctx);

  // Typing in a filter waits a moment before asking the server.
  useEffect(() => {
    if (!filterFields.length) return;
    const timer = setTimeout(async () => {
      const next = await filterForm.collect({ ctx }).catch(() => ({}));
      setFilters((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterForm.raw]);

  // Another temple was opened: start again from the first page.
  useEffect(() => setPage(1), [url]);

  const query = useQuery({
    queryKey: ['list', url, config.query, filters, page, pageSize],
    queryFn: () => api('GET', url, { query: { ...config.query, ...filters, page, pageSize } }),
    placeholderData: keepPreviousData,
  });

  const changed = async () => {
    await config.afterChange?.(ctx);
    await refreshAll();
  };

  const { add, edit, removes, extras, pageActions } = useMemo(() => actionsOf(config, ctx), [config, ctx]);
  const usable = (action: Action, row: Row) => !action.when || action.when(row, ctx);
  const run = (action: Action, row: Row | null) => runAction(action, row, ctx, changed);
  const hasDetail = config.detail !== false && config.detail !== undefined;
  const hasActions = !!(edit || removes.length || extras.length || hasDetail);

  const rows: Row[] = query.data?.items ?? [];
  const total: number | undefined = query.data?.total;
  const pages = total !== undefined ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const filtered = Object.keys(filters).length > 0;

  const rowActions = (row: Row) => {
    const live = extras.filter((a) => usable(a, row));
    const inline = live.filter((a) => a.primary);
    const more = live.filter((a) => !a.primary);
    const canEdit = edit && usable(edit, row);
    const dels = removes.filter((a) => usable(a, row));
    const hasMenu = hasDetail || canEdit || more.length > 0 || dels.length > 0;
    return (
      <div className="flex items-center justify-end gap-1.5">
        {inline.map((a) => (
          <Button key={a.label} size="xs" variant={TONE_VARIANT[a.tone || '']} onClick={() => run(a, row)}>
            {a.label}
          </Button>
        ))}
        {hasMenu && (
          <Menu trigger={<Button size="iconSm" variant="ghost" icon={Ellipsis} aria-label="More actions" />}>
            {hasDetail && (
              <MenuItem icon={Eye} onSelect={() => openDetail(config, row)}>
                View details
              </MenuItem>
            )}
            {canEdit && (
              <MenuItem icon={Pencil} onSelect={() => run(edit, row)}>
                Edit
              </MenuItem>
            )}
            {more.map((a) => (
              <MenuItem key={a.label} icon={a.icon} tone={a.tone === 'danger' ? 'danger' : ''} onSelect={() => run(a, row)}>
                {a.label}
              </MenuItem>
            ))}
            {dels.length > 0 && (hasDetail || canEdit || more.length > 0) && <MenuSeparator />}
            {dels.map((a) => (
              <MenuItem key={a.label} tone={a.tone === 'danger' ? 'danger' : 'ok'} onSelect={() => run(a, row)}>
                {a.label}
              </MenuItem>
            ))}
          </Menu>
        )}
      </div>
    );
  };

  return (
    <div className={cn(!embedded && 'card overflow-hidden')}>
      {(filterFields.length > 0 || add || pageActions.length > 0) && (
        <div className={cn('flex flex-wrap items-end justify-between gap-3', embedded ? 'pb-4' : 'border-b border-line px-4 py-3.5 sm:px-5')}>
          {filterFields.length ? <FilterFields form={filterForm} /> : <span />}
          <div className="flex flex-wrap items-center gap-2">
            {pageActions.map((a) => (
              <Button key={a.label} variant={TONE_VARIANT[a.tone || '']} icon={a.icon} onClick={() => run(a, null)}>
                {a.label}
              </Button>
            ))}
            {add && (
              <Button variant="primary" icon={Plus} onClick={() => run(add, null)}>
                {add.label}
              </Button>
            )}
          </div>
        </div>
      )}

      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={filtered ? 'Nothing matches these filters' : config.empty || 'Nothing here yet'}
          hint={filtered ? 'Try clearing a filter.' : add ? `Use “${add.label}” to create the first one.` : undefined}
          action={filtered ? <Button size="sm" onClick={() => filterForm.reset({})}>Clear filters</Button> : undefined}
        />
      ) : (
        <div className={cn('overflow-x-auto transition-opacity', query.isPlaceholderData && 'opacity-60')}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2/50">
                {config.columns.map((col) => (
                  <th key={col.key + col.label} className="px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-fg-muted uppercase first:pl-5">
                    {col.label}
                  </th>
                ))}
                {hasActions && <th className="px-4 py-3 pr-5 text-right text-xs font-semibold tracking-wide text-fg-muted uppercase">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row, index) => (
                <tr key={row.id ?? index} className="group transition-colors hover:bg-surface-2/50">
                  {config.columns.map((col, i) => {
                    const content = col.render ? col.render(row, ctx) : <Value value={get(row, col.key)} name={col.key} />;
                    return (
                      <td key={col.key + col.label} className={cn('max-w-xs px-4 py-3 align-middle first:pl-5', i === 0 && 'font-medium text-fg')}>
                        {i === 0 && hasDetail ? (
                          <button type="button" className="text-left decoration-primary/40 underline-offset-4 hover:text-primary hover:underline" onClick={() => openDetail(config, row)}>
                            {content}
                          </button>
                        ) : (
                          content
                        )}
                      </td>
                    );
                  })}
                  {hasActions && <td className="px-4 py-2 pr-4 text-right align-middle whitespace-nowrap">{rowActions(row)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total !== undefined && total > 0 && (
        <div className={cn('flex items-center justify-between gap-3 text-sm text-fg-muted', embedded ? 'pt-4' : 'border-t border-line px-5 py-3')}>
          <span className="tabular">
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-1.5">
              <Button size="iconSm" icon={ChevronLeft} disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page" />
              <span className="tabular px-1.5">
                {page} / {pages}
              </span>
              <Button size="iconSm" icon={ChevronRight} disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
