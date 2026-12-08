// A devotee's seva profile: skills and availability, the temples they joined, campaign applications.
import { useQuery } from '@tanstack/react-query';
import { HandHeart, Landmark, Megaphone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, EmptyState, ErrorState, Loading } from '@/components/ui/Bits';
import { useCtx } from '@/engine/ctx';
import { FormFields, useForm } from '@/engine/form';
import { toastError } from '@/engine/overlays';
import type { Field } from '@/engine/types';
import { api } from '@/lib/api';
import { refreshAll } from '@/lib/query';

const FIELDS: Field[] = [
  { name: 'skills', label: 'Skills', type: 'tags', placeholder: 'Cooking, Photography…', wide: true },
  { name: 'availability', label: 'Availability', type: 'text', placeholder: 'Weekends, festival days…', wide: true },
];

function ProfileForm({ profile }: { profile: any }) {
  const ctx = useCtx();
  const form = useForm(FIELDS, profile || {});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const values = await form.collect({ ctx });
      await api('PUT', '/me/volunteer', { body: { skills: values.skills || [], availability: values.availability } });
      toast.success(profile ? 'Volunteer profile saved' : 'You are now a volunteer');
      await ctx.refreshMe();
      await refreshAll();
    } catch (error) {
      toastError(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <FormFields form={form} />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button variant="primary" icon={HandHeart} loading={busy} onClick={save}>
          {profile ? 'Save profile' : 'Become a volunteer'}
        </Button>
        <span className="text-xs text-fg-faint">With a profile you can offer seva to temples and campaigns from their public pages.</span>
      </div>
    </>
  );
}

export function MyVolunteer() {
  const ctx = useCtx();
  const { data, isLoading, error, refetch, dataUpdatedAt } = useQuery({ queryKey: ['me-volunteer'], queryFn: () => api('GET', '/me/volunteer') });
  if (isLoading) return <Loading />;
  if (error) return <Card><ErrorState error={error} onRetry={() => refetch()} /></Card>;
  const profile = data.profile;

  const withdraw = async (campaignId: string) => {
    try {
      await api('POST', `/me/volunteer/campaigns/${campaignId}/withdraw`);
      toast.success('Application withdrawn');
      await refreshAll();
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <div className="space-y-5">
      <Card title={profile ? 'My volunteer profile' : 'Become a volunteer'}>
        <ProfileForm key={dataUpdatedAt} profile={profile} />
      </Card>
      {profile && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Temples">
            {profile.temples?.length ? (
              <ul className="divide-y divide-line">
                {profile.temples.map((t: any) => (
                  <li key={t.temple.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="font-medium text-fg">{t.temple.name}</span>
                    <StatusBadge value={t.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Landmark} title="Not registered with a temple yet" hint="Open a temple’s public page and choose “Volunteer here”." action={<Button size="sm" onClick={() => ctx.go('/site')}>Browse temples</Button>} />
            )}
          </Card>
          <Card title="Campaign applications">
            {profile.applications?.length ? (
              <ul className="divide-y divide-line">
                {profile.applications.map((a: any) => (
                  <li key={a.campaign.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">{a.campaign.title}</span>
                      {a.roleNote && <span className="block truncate text-sm text-fg-muted">{a.roleNote}</span>}
                    </span>
                    <StatusBadge value={a.status} />
                    {['APPLIED', 'APPROVED'].includes(a.status) && (
                      <Button size="xs" variant="danger" onClick={() => withdraw(a.campaign.id)}>
                        Withdraw
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Megaphone} title="No campaign applications yet" hint="Open a live campaign and choose “Volunteer for this”." />
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
