// Temple dashboard (each section appears only with its permission) and the trust-wide dashboard.
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight, CalendarClock, CalendarOff, HandCoins, HandHeart, Inbox, Landmark, Megaphone, PackageX, PartyPopper, Receipt, TriangleAlert, UserCheck, Users,
} from 'lucide-react';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, EmptyState, ErrorState, Progress, Skeleton } from '@/components/ui/Bits';
import { BarList, Meter, SplitBar, StatTile } from '@/components/Viz';
import { useCtx } from '@/engine/ctx';
import { api } from '@/lib/api';
import { dateOnly, dateTime, money, number } from '@/lib/format';

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}

const pct = (pledged: unknown, goal: unknown) => (goal && Number(goal) > 0 ? Math.min(100, Math.round((Number(pledged) / Number(goal)) * 1000) / 10) : null);

export function TempleDashboard() {
  const ctx = useCtx();
  const { data: d, isLoading, error, refetch } = useQuery({ queryKey: ['dashboard', ctx.T], queryFn: () => api('GET', `${ctx.T}/dashboard`) });
  if (isLoading) return <DashboardSkeleton />;
  if (error) return <Card><ErrorState error={error} onRetry={() => refetch()} /></Card>;

  const p = d.pending || {};
  const a = d.attendance;
  const waiting = [
    'leaves' in p && { label: 'Leave requests', value: p.leaves, icon: CalendarOff, to: '/p/leaves' },
    'expenses' in p && { label: 'Expenses to approve', value: p.expenses, icon: Receipt, to: '/p/expenses' },
    'campaignRequests' in p && { label: 'Campaign requests', value: p.campaignRequests, icon: Inbox, to: '/p/campaign-requests' },
    'hallBookings' in p && { label: 'Hall booking requests', value: p.hallBookings, icon: CalendarClock, to: '/p/hall-bookings' },
    'volunteerApplications' in p && { label: 'Volunteer applications', value: p.volunteerApplications, icon: HandHeart, to: '/p/volunteers' },
  ].filter(Boolean) as { label: string; value: number; icon: typeof Users; to: string }[];
  const nothing = !a && !waiting.length && d.lowStockCount === undefined && !d.liveCampaigns && !d.upcomingEvents;

  return (
    <div className="space-y-5">
      <p className="text-sm text-fg-muted">
        {dateOnly(d.date)} · sections appear according to your permissions
      </p>

      {(waiting.length > 0 || d.lowStockCount !== undefined) && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {waiting.map((w) => (
            <StatTile key={w.label} label={w.label} value={w.value} icon={w.icon} tone={w.value ? 'warn' : 'plain'} note={w.value ? 'Waiting for action' : 'All clear'} onClick={() => ctx.go(w.to)} />
          ))}
          {d.lowStockCount !== undefined && (
            <StatTile label="Low-stock items" value={d.lowStockCount} icon={PackageX} tone={d.lowStockCount ? 'bad' : 'good'} note={d.lowStockCount ? 'At or under reorder level' : 'Stock is healthy'} onClick={() => ctx.go('/p/inventory-items')} />
          )}
        </div>
      )}

      {a && (
        <Card title="Attendance today" action={<Button size="xs" variant="ghost" onClick={() => ctx.go('/p/attendance')}>Open register <ArrowRight className="size-3.5" /></Button>}>
          <div className="mb-5 flex flex-wrap items-end gap-x-3 gap-y-1">
            <span className="font-sans text-5xl leading-none font-semibold text-fg">{a.present + a.late + a.halfDay}</span>
            <span className="pb-1 text-sm text-fg-muted">of {a.totalStaff} staff at work today</span>
          </div>
          <SplitBar
            total={a.totalStaff}
            parts={[
              { label: 'Present', value: a.present, color: 'var(--viz-1)' },
              { label: 'Late', value: a.late, color: 'var(--viz-2)' },
              { label: 'Half day', value: a.halfDay, color: 'var(--viz-3)' },
              { label: 'Absent', value: a.absent, color: 'var(--viz-4)' },
              { label: 'On leave', value: a.onLeave, color: 'var(--viz-5)' },
              { label: 'Not marked', value: a.notMarked, color: 'var(--viz-rest)' },
            ]}
          />
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {d.liveCampaigns && (
          <Card title="Live campaigns" action={<Button size="xs" variant="ghost" onClick={() => ctx.go('/p/campaigns')}>All campaigns <ArrowRight className="size-3.5" /></Button>}>
            {d.liveCampaigns.length ? (
              <ul className="space-y-5">
                {d.liveCampaigns.map((c: any) => (
                  <li key={c.id}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium text-fg">{c.title}</p>
                      <StatusBadge value={c.type} />
                    </div>
                    <p className="mt-1 text-sm text-fg-muted">
                      <span className="font-semibold text-fg">{money(c.pledgedAmount)}</span> pledged{c.goalAmount ? ` of ${money(c.goalAmount)}` : ''} · {c.pledgeCount} pledge{c.pledgeCount === 1 ? '' : 's'}
                    </p>
                    {c.goalAmount && <Progress className="mt-2.5" value={pct(c.pledgedAmount, c.goalAmount)} />}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Megaphone} title="No live campaigns" hint="Publish a campaign to start collecting pledges." />
            )}
          </Card>
        )}
        {d.upcomingEvents && (
          <Card title="Events in the next 7 days" action={<Button size="xs" variant="ghost" onClick={() => ctx.go('/p/events')}>All events <ArrowRight className="size-3.5" /></Button>}>
            {d.upcomingEvents.length ? (
              <ul className="divide-y divide-line">
                {d.upcomingEvents.map((e: any) => (
                  <li key={e.id} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-center leading-none text-primary">
                      <span className="text-[10px] font-semibold uppercase">{new Date(e.startsAt).toLocaleString('en-IN', { month: 'short' })}</span>
                      <span className="-mt-2 text-base font-semibold">{new Date(e.startsAt).getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">{e.title}</span>
                      <span className="block truncate text-sm text-fg-muted">
                        {dateTime(e.startsAt)}
                        {e.venue ? ` · ${e.venue}` : ''}
                      </span>
                    </span>
                    {!e.isPublished && <Badge>Hidden</Badge>}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={PartyPopper} title="Nothing in the next 7 days" />
            )}
          </Card>
        )}
      </div>

      {nothing && (
        <Card>
          <EmptyState title="Your designation has no dashboard sections" hint="Ask the Super Admin to tick the permissions you need." />
        </Card>
      )}
    </div>
  );
}

export function OrgDashboard() {
  const ctx = useCtx();
  const { data: d, isLoading, error, refetch } = useQuery({ queryKey: ['org-dashboard'], queryFn: () => api('GET', '/org/dashboard') });
  if (isLoading) return <DashboardSkeleton />;
  if (error) return <Card><ErrorState error={error} onRetry={() => refetch()} /></Card>;
  const t = d.totals;
  const temples: any[] = d.temples;

  return (
    <div className="space-y-5">
      <p className="text-sm text-fg-muted">{dateOnly(d.date)} · all temples of the trust</p>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatTile label="Temples" value={t.temples} icon={Landmark} tone="primary" onClick={() => ctx.go('/p/temples')} />
        <StatTile label="Staff" value={number(t.staffCount)} icon={Users} tone="info" />
        <StatTile label="At work today" value={number(t.presentToday)} icon={UserCheck} tone="good" note={t.todayAttendancePercent === null ? 'No staff yet' : `${t.todayAttendancePercent}% of staff`} />
        <StatTile label="Pledged so far" value={money(t.pledgedTotal, true)} icon={HandCoins} tone="primary" note={`${t.liveCampaigns} live campaign${t.liveCampaigns === 1 ? '' : 's'}`} />
        <StatTile label="Pending approvals" value={t.pendingApprovals} icon={Inbox} tone={t.pendingApprovals ? 'warn' : 'plain'} note={t.pendingApprovals ? 'Across all temples' : 'All clear'} />
        <StatTile label="Low-stock items" value={t.lowStockCount} icon={TriangleAlert} tone={t.lowStockCount ? 'bad' : 'good'} note={t.lowStockCount ? 'Need reordering' : 'Stock is healthy'} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Pledged by temple">
          <BarList rows={temples.map((r) => ({ label: r.name, value: Number(r.pledgedTotal), note: `${r.liveCampaigns} live` }))} format={(v) => money(v, true)} empty="No temples yet." />
        </Card>
        <Card title="Attendance today by temple">
          {temples.length ? (
            <ul className="space-y-4">
              {temples.map((r) => (
                <li key={r.templeId}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-fg">{r.name}</span>
                    <span className="shrink-0 text-xs text-fg-faint">
                      {r.presentToday} of {r.staffCount} staff
                    </span>
                  </div>
                  <Meter value={r.todayAttendancePercent} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-fg-muted">No temples yet.</p>
          )}
        </Card>
      </div>

      <Card title="Every temple" pad={false}>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-line bg-surface-2/50 text-xs font-semibold tracking-wide whitespace-nowrap text-fg-muted uppercase">
                {['Temple', 'Staff', 'At work', 'Pending', 'Low stock', 'Live campaigns', 'Pledged', ''].map((h, i) => (
                  <th key={i} className={`px-4 py-3 first:pl-5 ${i > 0 && i < 7 ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {temples.map((r) => (
                <tr key={r.templeId} className="hover:bg-surface-2/50">
                  <td className="px-4 py-3 pl-5">
                    <span className="font-medium text-fg">{r.name}</span>
                    <span className="ml-2 inline-flex gap-1.5 align-middle">
                      {!r.isActive && <Badge tone="bad">Inactive</Badge>}
                      {!r.isPublished && <Badge>Not on website</Badge>}
                    </span>
                  </td>
                  <td className="tabular px-4 py-3 text-right">{r.staffCount}</td>
                  <td className="tabular px-4 py-3 text-right">{r.presentToday}</td>
                  <td className="tabular px-4 py-3 text-right">{r.pendingApprovals}</td>
                  <td className="tabular px-4 py-3 text-right">{r.lowStockCount}</td>
                  <td className="tabular px-4 py-3 text-right">{r.liveCampaigns}</td>
                  <td className="tabular px-4 py-3 text-right whitespace-nowrap">{money(r.pledgedTotal)}</td>
                  <td className="px-4 py-2 pr-5 text-right">
                    {r.isActive && (
                      <Button size="xs" variant="success" onClick={() => ctx.openTemple(r.templeId)}>
                        Open
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
