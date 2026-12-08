// A hall's month: every date × slot, free or booked. With `onPick`, a free slot can be clicked
// to request it (the public website uses this for devotees).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState, ErrorState, Loading } from '@/components/ui/Bits';
import { Modal } from '@/components/ui/Overlay';
import { openOverlay } from '@/engine/overlays';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { dateOnly, thisMonthIST, todayIST, weekday } from '@/lib/format';
import { MonthPicker } from './Attendance';

export interface Slot {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

interface Props {
  path: string;
  hallName: string;
  onPick?: (date: string, slot: Slot, close: () => void) => void;
}

function AvailabilityDialog({ path, hallName, onPick, onClose }: Props & { onClose: () => void }) {
  const [month, setMonth] = useState(thisMonthIST());
  const { data: d, isLoading, error, refetch } = useQuery({ queryKey: ['availability', path, month], queryFn: () => api('GET', path, { query: { month } }) });
  const today = todayIST();

  return (
    <Modal title={hallName} description={onPick ? 'Pick a free slot to send a booking request.' : 'Free and booked slots for the month.'} size="lg" onClose={onClose}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <MonthPicker month={month} onChange={setMonth} />
        <div className="flex items-center gap-4 text-xs text-fg-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-success" /> Free</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-danger" /> Booked</span>
        </div>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !d.slots.length ? (
        <EmptyState title="This hall has no active time slots" hint="Add slots to the hall first." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2/60">
                <th className="px-4 py-2.5 text-xs font-semibold tracking-wide text-fg-muted uppercase">Date</th>
                {d.slots.map((s: Slot) => (
                  <th key={s.id} className="px-3 py-2.5 text-xs font-semibold text-fg">
                    {s.name}
                    <span className="tabular block font-normal text-fg-faint">
                      {s.startTime}–{s.endTime}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.days.map((day: any) => (
                <tr key={day.date} className={cn(day.date < today && 'opacity-50')}>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <span className="font-medium text-fg">{dateOnly(day.date)}</span> <span className="text-xs text-fg-faint">{weekday(day.date)}</span>
                  </td>
                  {day.slots.map((cell: any, i: number) => {
                    const free = cell.status === 'AVAILABLE';
                    const pending = cell.pendingCount ? ` · ${cell.pendingCount} pending` : '';
                    const pickable = free && onPick && day.date >= today;
                    return (
                      <td key={cell.slotId ?? i} className="px-3 py-1.5">
                        {pickable ? (
                          <button
                            type="button"
                            onClick={() => onPick(day.date, d.slots[i], onClose)}
                            className="w-full rounded-lg border border-success/30 bg-success-soft px-2.5 py-1.5 text-left text-xs font-medium text-success transition hover:border-success"
                          >
                            Free{pending} · request
                          </button>
                        ) : (
                          <span className={cn('block rounded-lg px-2.5 py-1.5 text-xs font-medium', free ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
                            {free ? 'Free' : 'Booked'}
                            {pending}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

export function openAvailability(props: Props) {
  openOverlay((close) => <AvailabilityDialog {...props} onClose={close} />);
}
