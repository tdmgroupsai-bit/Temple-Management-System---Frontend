// The six reports, for one temple or for the whole trust, each with an Excel download.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, ErrorState, Loading, Segmented } from '@/components/ui/Bits';
import { AutoTable, Value } from '@/components/Value';
import { BarList } from '@/components/Viz';
import { useCtx } from '@/engine/ctx';
import { FilterFields, useForm } from '@/engine/form';
import { toastError } from '@/engine/overlays';
import type { Field } from '@/engine/types';
import { api, download } from '@/lib/api';
import { labelize, money, thisMonthIST } from '@/lib/format';

const range: Field[] = [
  { name: 'from', label: 'From', type: 'date' },
  { name: 'to', label: 'To', type: 'date' },
];

const REPORTS: Record<string, { label: string; filters: Field[] }> = {
  attendance: { label: 'Attendance', filters: [{ name: 'month', label: 'Month', type: 'month', value: thisMonthIST() }] },
  stock: { label: 'Stock', filters: [] },
  'stock-movements': { label: 'Stock movements', filters: [...range, { name: 'type', label: 'Type', type: 'select', options: ['IN_PURCHASE', 'IN_ADJUSTMENT', 'OUT_USAGE', 'OUT_BHOJANSHALA', 'OUT_DAMAGED', 'OUT_ADJUSTMENT'] }] },
  expenses: { label: 'Expenses', filters: [...range, { name: 'groupBy', label: 'Group by', type: 'select', options: ['category', 'month'], noEmpty: true }, { name: 'status', label: 'Status', type: 'select', options: ['APPROVED', 'PENDING', 'REJECTED', 'ALL'], noEmpty: true }] },
  campaigns: { label: 'Campaigns', filters: [{ name: 'status', label: 'Status', type: 'select', options: ['DRAFT', 'PENDING_APPROVAL', 'REJECTED', 'SCHEDULED', 'LIVE', 'PAUSED', 'CLOSED', 'CANCELLED'] }, { name: 'type', label: 'Type', type: 'select', options: ['TEMPLE', 'PERSONAL'] }] },
  'hall-bookings': { label: 'Hall bookings', filters: range },
};

function Summary({ summary }: { summary: Record<string, unknown> }) {
  const flat = Object.entries(summary).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).map(([k2, v2]) => [`${labelize(k2)}`, v2, k] as const) : [[labelize(k), v, k] as const]));
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {flat.map(([label, value, key]) => (
        <div key={label} className="card p-4">
          <p className="text-[13px] text-fg-muted">{label}</p>
          <p className="mt-0.5 font-sans text-2xl font-semibold text-fg">
            <Value value={value} name={key} />
          </p>
        </div>
      ))}
    </div>
  );
}

function ReportBody({ base, name, canExport, showTemple }: { base: string; name: string; canExport: boolean; showTemple: boolean }) {
  const ctx = useCtx();
  const form = useForm(REPORTS[name].filters);
  const [filters, setFilters] = useState<Record<string, unknown> | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const next = await form.collect({ ctx });
      setFilters((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.raw]);

  const query = useQuery({
    queryKey: ['report', base, name, filters],
    queryFn: () => api('GET', `${base}/${name}`, { query: filters! }),
    enabled: filters !== null,
    placeholderData: keepPreviousData,
  });

  const exportXlsx = async () => {
    setExporting(true);
    try {
      await download(`${base}/${name}`, { ...filters, format: 'xlsx' }, `${name}-report.xlsx`);
    } catch (error) {
      toastError(error);
    } finally {
      setExporting(false);
    }
  };

  const data = query.data;
  const hide = showTemple ? [] : ['templeName'];
  const extra = data ? Object.entries(data).filter(([k, v]) => Array.isArray(v) && k !== 'rows') : [];
  // Expenses come grouped (by category or month) with a total per group: worth a ranked bar.
  const groups = name === 'expenses' && data?.rows?.length && 'total' in data.rows[0] ? data.rows : null;
  const groupKey = groups ? Object.keys(groups[0]).find((k) => !/total|count|Id$|templeName/i.test(k)) : null;

  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-end justify-between gap-3 px-5 py-4">
        {REPORTS[name].filters.length ? <FilterFields form={form} /> : <p className="text-sm text-fg-muted">This report has no filters: it shows the stock as it is now.</p>}
        {canExport && (
          <Button icon={Download} loading={exporting} onClick={exportXlsx}>
            Download Excel
          </Button>
        )}
      </div>

      {query.isError ? (
        <Card><ErrorState error={query.error} onRetry={() => query.refetch()} /></Card>
      ) : !data ? (
        <Loading label="Running the report…" />
      ) : (
        <div className={query.isPlaceholderData ? 'space-y-5 opacity-60 transition-opacity' : 'space-y-5'}>
          {data.summary && <Summary summary={data.summary} />}
          {groups && groupKey && (
            <Card title={`Spent by ${groupKey}`}>
              <BarList rows={groups.map((g: any) => ({ label: String(g[groupKey] ?? 'Uncategorised'), value: Number(g.total), note: g.count !== undefined ? `${g.count} expense${g.count === 1 ? '' : 's'}` : undefined }))} format={(v) => money(v)} />
            </Card>
          )}
          <Card title={`${REPORTS[name].label} · ${data.rows.length} row${data.rows.length === 1 ? '' : 's'}`} pad={false}>
            <div className="px-2 pt-2 pb-2">
              <AutoTable rows={data.rows} hide={hide} />
            </div>
          </Card>
          {extra.map(([k, rows]) => (
            <Card key={k} title={`${labelize(k)} · ${(rows as any[]).length}`} pad={false}>
              <div className="px-2 pt-2 pb-2">
                <AutoTable rows={rows as any[]} hide={hide} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Reports({ scope }: { scope: 'org' | 'temple' }) {
  const ctx = useCtx();
  const [name, setName] = useState('attendance');
  const base = scope === 'org' ? '/org/reports' : `${ctx.T}/reports`;
  return (
    <div className="space-y-5">
      <Segmented value={name} onChange={setName} options={Object.entries(REPORTS).map(([value, r]) => ({ value, label: r.label }))} />
      <ReportBody key={`${base}/${name}`} base={base} name={name} canExport={scope === 'org' || ctx.can('report.export')} showTemple={scope === 'org'} />
    </div>
  );
}

export const TempleReports = () => <Reports scope="temple" />;
export const OrgReports = () => <Reports scope="org" />;
