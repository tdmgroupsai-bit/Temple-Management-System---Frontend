// Attendance tools: the monthly sheet, the QR poster with its rules, and a staff member's own check-in.
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Download, LocateFixed, LogIn, LogOut, QrCode, RefreshCw, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Card, CopyButton, EmptyState, ErrorState, FieldShell, Loading } from '@/components/ui/Bits';
import { useCtx } from '@/engine/ctx';
import { FormError, FormFields, useForm } from '@/engine/form';
import { ListView } from '@/engine/ListView';
import { confirmDialog, toastError } from '@/engine/overlays';
import type { Field, ListConfig } from '@/engine/types';
import { api, download } from '@/lib/api';
import { cn } from '@/lib/cn';
import { humanize, monthLabel, shiftMonth, thisMonthIST, weekday } from '@/lib/format';
import { refreshAll } from '@/lib/query';

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
      <Button size="iconSm" variant="ghost" icon={ChevronLeft} onClick={() => onChange(shiftMonth(month, -1))} aria-label="Previous month" />
      <label className="relative px-2 text-sm font-medium text-fg">
        <span className="tabular">{monthLabel(month)}</span>
        <input type="month" value={month} onChange={(e) => e.target.value && onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Month" />
      </label>
      <Button size="iconSm" variant="ghost" icon={ChevronRight} onClick={() => onChange(shiftMonth(month, 1))} aria-label="Next month" />
    </div>
  );
}

// One colour per attendance code, the same order as the dashboard's split bar.
const CODE_STYLE: Record<string, string> = {
  P: 'bg-[color-mix(in_srgb,var(--viz-1)_18%,transparent)]',
  L: 'bg-[color-mix(in_srgb,var(--viz-2)_26%,transparent)]',
  HD: 'bg-[color-mix(in_srgb,var(--viz-3)_20%,transparent)]',
  A: 'bg-[color-mix(in_srgb,var(--viz-4)_20%,transparent)]',
  OL: 'bg-[color-mix(in_srgb,var(--viz-5)_20%,transparent)]',
  H: 'bg-surface-3',
};

export function MonthlySheet() {
  const ctx = useCtx();
  const [month, setMonth] = useState(thisMonthIST());
  const path = `${ctx.T}/attendance/monthly-sheet`;
  const { data: d, isLoading, error, refetch } = useQuery({ queryKey: ['monthly-sheet', path, month], queryFn: () => api('GET', path, { query: { month } }) });
  const codes: [string, string][] = d ? Object.entries(d.codes) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker month={month} onChange={setMonth} />
        {ctx.can('report.export') && (
          <Button icon={Download} onClick={() => download(path, { month, format: 'xlsx' }, `attendance-${month}.xlsx`).catch(toastError)}>
            Download Excel
          </Button>
        )}
      </div>
      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : !d.rows.length ? (
          <EmptyState title="No staff for this month" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-0 text-center text-xs">
                <thead>
                  <tr className="text-fg-muted">
                    <th className="sticky left-0 z-10 min-w-44 border-b border-line bg-surface px-4 py-2.5 text-left text-xs font-semibold tracking-wide uppercase">Staff</th>
                    {d.days.map((day: string) => (
                      <th key={day} className="border-b border-line px-0.5 py-2 font-medium">
                        <span className="block text-[10px] text-fg-faint">{weekday(day).charAt(0)}</span>
                        <span className="tabular">{Number(day.slice(8))}</span>
                      </th>
                    ))}
                    {codes.map(([status, code]) => (
                      <th key={code} title={humanize(status)} className="border-b border-l border-line bg-surface-2/60 px-2 py-2 font-semibold">
                        {code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((r: any) => (
                    <tr key={r.memberId ?? r.name}>
                      <td className="sticky left-0 z-10 border-b border-line bg-surface px-4 py-2 text-left">
                        <span className="block text-sm font-medium whitespace-nowrap text-fg">{r.name}</span>
                        <span className="block text-fg-faint">{r.designation || ''}</span>
                      </td>
                      {d.days.map((day: string) => {
                        const code = r.days[day];
                        return (
                          <td key={day} className="border-b border-line p-0.5">
                            <span className={cn('grid h-7 min-w-7 place-items-center rounded-md font-medium text-fg', code ? CODE_STYLE[code] : 'text-fg-faint')}>{code || '·'}</span>
                          </td>
                        );
                      })}
                      {codes.map(([, code]) => (
                        <td key={code} className="tabular border-b border-l border-line bg-surface-2/60 px-2 py-2 text-sm font-semibold text-fg">
                          {r.totals[code]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line px-5 py-3 text-xs text-fg-muted">
              {codes.map(([status, code]) => (
                <li key={code} className="flex items-center gap-2">
                  <span className={cn('grid h-5 min-w-6 place-items-center rounded px-1 font-semibold text-fg', CODE_STYLE[code])}>{code}</span>
                  {humanize(status)}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

const SETTINGS_FIELDS: Field[] = [
  { name: 'geoFenceEnabled', label: 'Geo-fence', type: 'checkbox', text: 'Staff must be near the temple to check in', wide: true },
  { name: 'geoFenceRadiusM', label: 'Radius (metres)', type: 'number' },
  { name: 'lateAfterMinutes', label: 'Late after (minutes past shift start)', type: 'number' },
  { name: 'halfDayAfterHours', label: 'Half day if fewer hours than', type: 'number' },
];

function SettingsForm({ settings, path }: { settings: any; path: string }) {
  const ctx = useCtx();
  const form = useForm(SETTINGS_FIELDS, settings);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const values = await form.collect({ ctx, onlyChanged: true });
      if (!Object.keys(values).length) return void toast.info('Nothing was changed');
      await api('PATCH', path, { body: values });
      toast.success('Attendance settings saved');
      await refreshAll();
    } catch (error) {
      if (!(error instanceof FormError)) {
        form.applyServerErrors(error);
        toastError(error);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <FormFields form={form} />
      <p className="mt-4 text-xs text-fg-faint">The geo-fence needs the temple’s latitude and longitude (Temple profile).</p>
      <Button className="mt-4" variant="primary" icon={Save} loading={busy} onClick={save}>
        Save settings
      </Button>
    </>
  );
}

export function AttendanceSetup() {
  const ctx = useCtx();
  const settingsPath = `${ctx.T}/attendance/settings`;
  const qrPath = `${ctx.T}/attendance/qr`;
  const settings = useQuery({ queryKey: ['attendance-settings', settingsPath], queryFn: () => api('GET', settingsPath) });
  const qr = useQuery({
    queryKey: ['attendance-qr', qrPath],
    queryFn: async () => {
      const [{ payload }, png] = await Promise.all([api('GET', qrPath), api<Blob>('GET', qrPath, { query: { format: 'png' }, blob: true })]);
      return { payload: payload as string, src: URL.createObjectURL(png) };
    },
  });

  const rotate = async () => {
    if (!(await confirmDialog({ title: 'Issue a new QR', text: 'The printed QR stops working at once. You will need to print and place the new one.', okLabel: 'Issue new QR', danger: true }))) return;
    try {
      await api('POST', `${qrPath}/rotate`);
      toast.success('New QR issued. The old one no longer works.');
      await refreshAll();
    } catch (error) {
      toastError(error);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Attendance rules">
        {settings.isLoading ? <Loading /> : settings.error ? <ErrorState error={settings.error} onRetry={() => settings.refetch()} /> : <SettingsForm key={settings.dataUpdatedAt} settings={settings.data} path={settingsPath} />}
      </Card>
      <Card title="Attendance QR">
        {qr.isLoading ? (
          <Loading />
        ) : qr.error ? (
          <ErrorState error={qr.error} onRetry={() => qr.refetch()} />
        ) : (
          <div className="flex flex-col items-center text-center">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <img src={qr.data!.src} alt="Attendance QR code" className="size-52" />
            </div>
            <p className="mt-4 max-w-sm text-sm text-fg-muted">Print this and place it at the temple entrance. Staff scan it to check in and out.</p>
            <div className="mt-4 flex w-full max-w-md items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
              <code className="min-w-0 flex-1 truncate text-left font-mono text-xs text-fg-muted">{qr.data!.payload}</code>
              <CopyButton text={qr.data!.payload} />
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button icon={Download} onClick={() => download(qrPath, { format: 'png' }, 'attendance-qr.png').catch(toastError)}>
                Download PNG
              </Button>
              <Button variant="danger" icon={RefreshCw} onClick={rotate}>
                Issue a new QR
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

const MY_RECORDS: ListConfig = {
  path: '/attendance/me',
  detail: false,
  filters: [{ name: 'month', label: 'Month', type: 'month' }],
  columns: [
    { key: 'date', label: 'Date' }, { key: 'temple.name', label: 'Temple' }, { key: 'checkInAt', label: 'Check-in' },
    { key: 'checkOutAt', label: 'Check-out' }, { key: 'method', label: 'Method' }, { key: 'status', label: 'Status' }, { key: 'note', label: 'Note' },
  ],
  empty: 'No attendance records this month',
};

export function MyAttendance() {
  const ctx = useCtx();
  const [payload, setPayload] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // A scanned QR opens this page with ?qr=<payload>; pick it up.
  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get('qr');
    if (fromLink) setPayload(fromLink);
  }, []);

  const locate = () => {
    if (!navigator.geolocation) return void toast.error('This browser cannot share a location');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        toast.success('Location added');
      },
      () => toast.error('Location was not shared'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const scan = async (kind: 'check-in' | 'check-out') => {
    if (!payload.trim()) return void toast.error('Paste or scan the temple QR first');
    setBusy(kind);
    try {
      const record = await api('POST', `/attendance/${kind}`, { body: { qrPayload: payload.trim(), ...coords } });
      toast.success(`${kind === 'check-in' ? 'Checked in' : 'Checked out'} · ${humanize(record.status)}`);
      await refreshAll();
    } catch (error) {
      toastError(error);
    } finally {
      setBusy(null);
    }
  };

  const useTempleQr = async () => {
    try {
      setPayload((await api('GET', `${ctx.T}/attendance/qr`)).payload);
    } catch (error) {
      toastError(error);
    }
  };

  return (
    <div className="space-y-5">
      <Card title="Check in or out">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
          <FieldShell label="Temple QR code" hint="On a phone the camera reads this from the printed QR. Here you can paste it (Attendance → QR and settings).">
            <div className="relative">
              <QrCode className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-faint" />
              <input className="control pl-9 font-mono text-[13px]" placeholder="JTA:<temple>:<token>" value={payload} onChange={(e) => setPayload(e.target.value)} aria-label="QR payload" />
            </div>
          </FieldShell>
          <div className="flex flex-wrap gap-2 lg:pb-6">
            <Button icon={LocateFixed} variant={coords ? 'success' : 'secondary'} onClick={locate}>
              {coords ? 'Location added' : 'Add my location'}
            </Button>
            {ctx.templeId && ctx.can('attendance.manage') && <Button onClick={useTempleQr}>Use this temple’s QR</Button>}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="primary" size="lg" icon={LogIn} loading={busy === 'check-in'} onClick={() => scan('check-in')}>
            Check in
          </Button>
          <Button size="lg" icon={LogOut} loading={busy === 'check-out'} onClick={() => scan('check-out')}>
            Check out
          </Button>
        </div>
        <p className="mt-3 text-xs text-fg-faint">Your location is only needed when the temple has switched on the geo-fence.</p>
      </Card>
      <div>
        <h3 className="mb-3 font-sans text-[13px] font-semibold tracking-wide text-fg-muted uppercase">My records</h3>
        <ListView config={MY_RECORDS} />
      </div>
    </div>
  );
}
