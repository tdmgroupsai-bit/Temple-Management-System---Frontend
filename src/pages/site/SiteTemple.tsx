// Public pages of one temple: its profile (with campaigns, events and halls), a campaign, an event.
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, CalendarDays, Clock, DoorOpen, ExternalLink, HandHeart, Heart, Mail, MapPin, Megaphone, MessageCircle, PartyPopper, Phone, Send, Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Mandala } from '@/components/Brand';
import { Chip, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CopyButton, EmptyState, ErrorState, Loading, Progress, Segmented } from '@/components/ui/Bits';
import { OCCASIONS } from '@/config/pages';
import { openForm } from '@/engine/actions';
import { useCtx } from '@/engine/ctx';
import { FormError, FormFields, useForm } from '@/engine/form';
import { toastError } from '@/engine/overlays';
import type { Field } from '@/engine/types';
import { api, fileUrl } from '@/lib/api';
import { dateTime, humanize, money, personName } from '@/lib/format';
import { refreshAll } from '@/lib/query';
import { safeUrl, seg } from '@/lib/safe';
import { rememberOrgSlug } from '@/lib/session';
import { openAvailability } from '../Availability';
import { Gallery } from '../shared';
import { CampaignCard, CardGridSkeleton, EventCard, Section, useSiteBase, useVisitor } from './Site';

const Back = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-primary">
    <ArrowLeft className="size-4" /> {children}
  </Link>
);

const SignInHint = ({ text }: { text: string }) => (
  <p className="rounded-xl border border-line bg-surface-2/60 px-4 py-3 text-sm text-fg-muted">
    <Link to="/login" state={{ from: window.location.pathname }} className="font-medium text-primary hover:underline">
      Sign in
    </Link>{' '}
    {text}
  </p>
);

/** A campaign share link (/org/temples/temple/campaigns/campaign) opens the campaign page. */
export function ShareRedirect() {
  const { orgSlug, templeSlug, campaignSlug } = useParams();
  if (orgSlug) rememberOrgSlug(orgSlug);
  return <Navigate to={`/site/${templeSlug}/c/${campaignSlug}`} replace />;
}

// ---- temple ------------------------------------------------------------------------------------
type Tab = 'overview' | 'campaigns' | 'events' | 'halls';

export function SiteTemple() {
  const { templeSlug = '' } = useParams();
  const base = `${useSiteBase()}/temples/${seg(templeSlug)}`;
  const visitor = useVisitor();
  const [tab, setTab] = useState<Tab>('overview');
  const [busy, setBusy] = useState<string | null>(null);
  const { data: t, isLoading, error, refetch } = useQuery({ queryKey: ['site-temple', base], queryFn: () => api('GET', base) });

  if (isLoading) return <Loading />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>;

  const act = (name: string, fn: () => Promise<unknown>, done: string) => async () => {
    setBusy(name);
    try {
      await fn();
      toast.success(done);
      await refreshAll();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const startCampaign = () =>
    openForm({
      title: `Personal campaign at ${t.name}`,
      intro: 'Your request goes to the temple for approval. Everything pledged goes to the temple trust.',
      submitLabel: 'Send request',
      fields: [
        { name: 'title', label: 'Title', type: 'text', required: true, hint: '5 to 120 characters', wide: true },
        { name: 'story', label: 'Story', type: 'textarea', required: true, hint: '50 to 5000 characters', rows: 5 },
        { name: 'occasion', label: 'Occasion', type: 'select', options: OCCASIONS, value: 'BIRTHDAY', required: true },
        { name: 'goalAmount', label: 'Goal amount (₹)', type: 'number' },
        { name: 'startDate', label: 'Start date', type: 'date', required: true },
        { name: 'endDate', label: 'End date', type: 'date' },
        { name: 'coverImageFileId', label: 'Cover image', type: 'file', purpose: 'CAMPAIGN_IMAGE', temple: false, wide: true },
        { name: 'acceptTerms', label: 'Terms', type: 'checkbox', text: 'No commercial or political content; I accept the terms', required: true, wide: true },
      ],
      onSubmit: async (values) => {
        await api('POST', '/me/campaigns', { body: { ...values, templeId: t.id } });
        toast.success('Request sent. Track it under My campaigns.');
      },
    });

  const place = [t.addressLine, t.city, t.state, t.pincode].filter(Boolean).join(', ');
  const cover = fileUrl(t.coverImageUrl);

  return (
    <div>
      <Back to="/site">All temples</Back>

      <section className="relative overflow-hidden rounded-3xl shadow-pop">
        <div className="absolute inset-0 bg-linear-to-br from-[#2b1a12] via-[#5a2410] to-[#8a1c2b]" />
        {cover ? <img src={cover} alt="" className="absolute inset-0 size-full object-cover" /> : <Mandala className="pointer-events-none absolute -top-28 -right-24 size-[36rem] text-amber-300/20" />}
        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/35 to-black/10" />
        <div className="relative px-6 pt-28 pb-7 text-white sm:px-10 sm:pt-40">
          <Chip className="border-white/20 bg-white/15 text-white backdrop-blur">{humanize(t.sect)}</Chip>
          <h1 className="mt-3 text-3xl leading-tight font-semibold sm:text-5xl">{t.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/80">
            {t.mulnayakBhagwan && <span>Mulnayak: {t.mulnayakBhagwan}</span>}
            {(t.city || t.state) && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" /> {[t.city, t.state].filter(Boolean).join(', ')}
              </span>
            )}
          </p>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'campaigns', label: 'Campaigns' },
            { value: 'events', label: 'Events' },
            { value: 'halls', label: 'Halls' },
          ]}
        />
        {visitor && (
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={Heart} loading={busy === 'follow'} onClick={act('follow', () => api('POST', `/me/temples/${t.id}/follow`), 'You now follow this temple')}>
              Follow
            </Button>
            {t.allowPersonalCampaigns && (
              <Button icon={Megaphone} onClick={startCampaign}>
                Start a campaign
              </Button>
            )}
            <Button icon={HandHeart} loading={busy === 'volunteer'} onClick={act('volunteer', () => api('POST', `/me/volunteer/temples/${t.id}`), 'Volunteer application sent to the temple')}>
              Volunteer here
            </Button>
          </div>
        )}
      </div>
      {!visitor && <div className="mt-4"><SignInHint text="to follow this temple, pledge under your name, request a hall or volunteer." /></div>}

      <div className="mt-8 space-y-10">
        {tab === 'overview' && (
          <>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <Card title="About">
                <p className="leading-relaxed whitespace-pre-line text-fg">{t.description || 'No description yet.'}</p>
                <ul className="mt-5 space-y-2.5 text-sm text-fg-muted">
                  {place && <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-fg-faint" /> {place}</li>}
                  {t.phone && <li className="flex items-center gap-2.5"><Phone className="size-4 shrink-0 text-fg-faint" /> <a href={safeUrl(`tel:${t.phone}`)} className="hover:text-primary">{t.phone}</a></li>}
                  {t.email && <li className="flex items-center gap-2.5"><Mail className="size-4 shrink-0 text-fg-faint" /> <a href={safeUrl(`mailto:${t.email}`)} className="hover:text-primary">{t.email}</a></li>}
                  {t.trustName && <li className="text-fg-faint">Managed by {t.trustName}</li>}
                </ul>
                {safeUrl(t.mapUrl) && (
                  <a href={safeUrl(t.mapUrl)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                    Open in maps <ExternalLink className="size-3.5" />
                  </a>
                )}
              </Card>
              <Card title="Darshan timings">
                {(t.darshanTimings || []).length ? (
                  <ul className="divide-y divide-line">
                    {t.darshanTimings.map((d: any, i: number) => (
                      <li key={i} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <span className="flex items-center gap-2.5 font-medium text-fg"><Clock className="size-4 text-primary" /> {d.label}</span>
                        <span className="tabular text-sm text-fg-muted">{d.from} – {d.to}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-4 text-sm text-fg-muted">Timings are not published yet.</p>
                )}
              </Card>
            </div>

            {t.liveCampaigns.length > 0 && (
              <Section title="Live campaigns" action={<Button variant="link" onClick={() => setTab('campaigns')}>See all campaigns</Button>}>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {t.liveCampaigns.map((c: any) => <CampaignCard key={c.id} campaign={c} templeSlug={templeSlug} />)}
                </div>
              </Section>
            )}

            {t.upcomingEvents.length > 0 && (
              <Section title="Upcoming events" action={<Button variant="link" onClick={() => setTab('events')}>See all events</Button>}>
                <div className="grid gap-3.5">
                  {t.upcomingEvents.map((e: any) => <EventCard key={e.id} event={e} templeSlug={templeSlug} />)}
                </div>
              </Section>
            )}

            {t.images.length > 0 && (
              <Section title="Gallery">
                <Gallery images={t.images} />
              </Section>
            )}
          </>
        )}
        {tab === 'campaigns' && <TempleCampaigns base={base} templeSlug={templeSlug} />}
        {tab === 'events' && <TempleEvents base={base} templeSlug={templeSlug} />}
        {tab === 'halls' && <TempleHalls base={base} canRequest={!!visitor} />}
      </div>
    </div>
  );
}

function TempleCampaigns({ base, templeSlug }: { base: string; templeSlug: string }) {
  const [status, setStatus] = useState('');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['site-campaigns', base, status], queryFn: () => api('GET', `${base}/campaigns`, { query: { status, pageSize: 100 } }) });
  return (
    <Section title="Campaigns" action={<Segmented value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, { value: 'LIVE', label: 'Live' }, { value: 'SCHEDULED', label: 'Coming up' }, { value: 'CLOSED', label: 'Closed' }]} />}>
      {isLoading ? (
        <CardGridSkeleton />
      ) : error ? (
        <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>
      ) : !data.items.length ? (
        <div className="card"><EmptyState icon={Megaphone} title="No campaigns here" /></div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((c: any) => <CampaignCard key={c.id} campaign={c} templeSlug={templeSlug} />)}
        </div>
      )}
    </Section>
  );
}

function TempleEvents({ base, templeSlug }: { base: string; templeSlug: string }) {
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['site-events', base, when], queryFn: () => api('GET', `${base}/events`, { query: { when, pageSize: 100 } }) });
  return (
    <Section title="Events" action={<Segmented value={when} onChange={setWhen} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />}>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>
      ) : !data.items.length ? (
        <div className="card"><EmptyState icon={PartyPopper} title={when === 'upcoming' ? 'No upcoming events' : 'No past events'} /></div>
      ) : (
        <div className="grid gap-3.5">
          {data.items.map((e: any) => <EventCard key={e.id} event={e} templeSlug={templeSlug} />)}
        </div>
      )}
    </Section>
  );
}

function TempleHalls({ base, canRequest }: { base: string; canRequest: boolean }) {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['site-halls', base], queryFn: () => api('GET', `${base}/halls`, { query: { pageSize: 100 } }) });

  const request = (hall: any) =>
    openAvailability({
      path: `${base}/halls/${hall.id}/availability`,
      hallName: hall.name,
      onPick: canRequest
        ? (date, slot, close) =>
            openForm({
              title: `Request ${hall.name}`,
              intro: `${slot.name} (${slot.startTime}–${slot.endTime}) on ${date}. The temple reviews every request.`,
              submitLabel: 'Send request',
              fields: [
                { name: 'occasion', label: 'Occasion', type: 'select', options: OCCASIONS, value: 'OTHER', required: true },
                { name: 'guestCount', label: 'Guests', type: 'number' },
                { name: 'purpose', label: 'Purpose', type: 'text', wide: true },
                { name: 'contactName', label: 'Contact name', type: 'text', hint: 'Defaults to your name' },
                { name: 'contactPhone', label: 'Contact phone', type: 'text' },
                { name: 'offeredDonationAmount', label: 'Offered donation (₹)', type: 'number' },
              ],
              onSubmit: async (values) => {
                await api('POST', '/me/hall-bookings', { body: { ...values, hallId: hall.id, slotId: slot.id, bookingDate: date } });
                toast.success('Booking request sent. Track it under My hall bookings.');
                close();
                await refreshAll();
              },
            })
        : undefined,
    });

  return (
    <Section title="Halls">
      {!canRequest && <div className="mb-4"><SignInHint text="to request a hall. Anyone can see which slots are free." /></div>}
      {isLoading ? (
        <CardGridSkeleton count={2} />
      ) : error ? (
        <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>
      ) : !data.items.length ? (
        <div className="card"><EmptyState icon={DoorOpen} title="No halls can be booked here" /></div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {data.items.map((hall: any) => (
            <article key={hall.id} className="card flex flex-col overflow-hidden">
              {hall.coverImageUrl && <img src={fileUrl(hall.coverImageUrl)} alt="" loading="lazy" className="aspect-[16/7] w-full object-cover" />}
              <div className="flex flex-1 flex-col p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-semibold text-fg">{hall.name}</h3>
                  <Chip>{humanize(hall.type)}</Chip>
                </div>
                {hall.description && <p className="mt-2 text-sm leading-relaxed text-fg-muted">{hall.description}</p>}
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-fg-muted">
                  {hall.capacity && <li className="inline-flex items-center gap-1.5"><Users className="size-4 text-fg-faint" /> Up to {hall.capacity} people</li>}
                  {hall.suggestedDonation && <li>Suggested donation {money(hall.suggestedDonation)}</li>}
                </ul>
                {hall.amenities?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {hall.amenities.map((a: string) => <Chip key={a}>{a}</Chip>)}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {hall.slots.map((s: any) => (
                    <span key={s.id} className="tabular rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                      {s.name} · {s.startTime}–{s.endTime}
                    </span>
                  ))}
                </div>
                <div className="mt-auto pt-5">
                  <Button variant="primary" icon={CalendarDays} onClick={() => request(hall)}>
                    {canRequest ? 'See availability and request' : 'See availability'}
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </Section>
  );
}

// ---- campaign ----------------------------------------------------------------------------------
function PledgeForm({ campaign: c, path }: { campaign: any; path: string }) {
  const ctx = useCtx();
  const visitor = useVisitor();
  const user = visitor?.user;
  const fields: Field[] = [
    { name: 'amount', label: 'Amount (₹)', type: 'number', required: true, wide: true },
    { name: 'name', label: 'Your name', type: 'text', required: true },
    { name: 'phone', label: 'Phone', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'text', wide: true },
    { name: 'message', label: 'Message', type: 'text', wide: true, placeholder: 'A few words for the donor wall' },
    ...(c.allowAnonymous ? [{ name: 'isAnonymous', label: 'Privacy', type: 'checkbox', text: 'Show me as “Anonymous” on the donor wall', wide: true } as Field] : []),
  ];
  const form = useForm(fields, { name: user ? personName(user) : '', phone: user?.phone || '', email: user?.email || '' });
  const [busy, setBusy] = useState(false);

  const pledge = async () => {
    setBusy(true);
    try {
      await api('POST', `${path}/pledges`, { body: await form.collect({ ctx }) });
      toast.success('Thank you. Your pledge is recorded; the temple will contact you when online payment opens.');
      form.reset();
      await refreshAll();
    } catch (e) {
      if (e instanceof FormError) toast.error(e.message);
      else {
        form.applyServerErrors(e);
        toastError(e);
      }
    } finally {
      setBusy(false);
    }
  };

  const helpOut = () =>
    openForm({
      title: 'Volunteer for this campaign',
      submitLabel: 'Apply',
      fields: [{ name: 'roleNote', label: 'How would you like to help?', type: 'text', wide: true }],
      onSubmit: async (values) => {
        await api('POST', `/me/volunteer/campaigns/${c.id}`, { body: values });
        toast.success('Application sent to the temple');
      },
    });

  return (
    <Card title="Pledge your support">
      <p className="text-sm text-fg-muted">No payment is taken now. You promise an amount, and the temple contacts you when online payment opens.</p>
      {c.suggestedAmounts?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {c.suggestedAmounts.map((a: number) => (
            <button
              key={a}
              type="button"
              onClick={() => form.set('amount', String(a))}
              className={`tabular rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${Number(form.raw.amount) === Number(a) ? 'border-primary bg-primary text-primary-fg' : 'border-line bg-surface text-fg hover:border-primary hover:text-primary'}`}
            >
              {money(a)}
            </button>
          ))}
        </div>
      )}
      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          pledge();
        }}
      >
        <FormFields form={form} />
        <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" icon={Heart} loading={busy}>
          Pledge support
        </Button>
      </form>
      {visitor && (
        <Button className="mt-2.5 w-full" icon={HandHeart} onClick={helpOut}>
          Volunteer for this campaign
        </Button>
      )}
    </Card>
  );
}

export function SiteCampaign() {
  const { templeSlug = '', campaignSlug = '' } = useParams();
  const path = `${useSiteBase()}/temples/${seg(templeSlug)}/campaigns/${seg(campaignSlug)}`;
  const { data: c, isLoading, error, refetch } = useQuery({ queryKey: ['site-campaign', path], queryFn: () => api('GET', path) });
  if (isLoading) return <Loading />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>;

  return (
    <div>
      <Back to={`/site/${templeSlug}`}>{c.temple.name}</Back>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <article className="card overflow-hidden">
            {c.coverImageUrl && <img src={fileUrl(c.coverImageUrl)} alt="" className="aspect-[16/8] w-full object-cover" />}
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge value={c.status} />
                <Chip>{humanize(c.occasion)}</Chip>
                {c.category && <Chip>{c.category}</Chip>}
              </div>
              <h1 className="mt-3 text-3xl leading-tight font-semibold text-fg sm:text-4xl">{c.title}</h1>
              {c.startedBy && <p className="mt-1.5 text-sm text-fg-muted">{c.startedBy}</p>}

              <div className="mt-6 rounded-2xl bg-surface-2/70 p-5">
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                  <p>
                    <span className="font-sans text-4xl font-semibold text-fg">{money(c.pledgedAmount)}</span>
                    <span className="ml-2 text-sm text-fg-muted">pledged{c.goalAmount ? ` of ${money(c.goalAmount)}` : ''}</span>
                  </p>
                  <p className="text-sm text-fg-muted">
                    <span className="font-semibold text-fg">{c.pledgeCount}</span> pledge{c.pledgeCount === 1 ? '' : 's'}
                    {c.daysLeft !== null && (
                      <>
                        {' · '}
                        <span className="font-semibold text-fg">{c.daysLeft}</span> day{c.daysLeft === 1 ? '' : 's'} left
                      </>
                    )}
                  </p>
                </div>
                {c.progressPercent !== null && (
                  <>
                    <Progress className="mt-4 h-2.5" value={c.progressPercent} />
                    <p className="mt-2 text-xs text-fg-faint">{c.progressPercent}% of the goal</p>
                  </>
                )}
              </div>

              <p className="mt-6 text-[15px] leading-relaxed whitespace-pre-line text-fg">{c.story}</p>
              {c.images.length > 0 && (
                <div className="mt-6">
                  <Gallery images={c.images} />
                </div>
              )}
            </div>
          </article>

          <Card title="Share this campaign">
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-fg-muted">{c.share.url}</code>
              <CopyButton text={c.share.url} label="Copy link" />
            </div>
            <a href={safeUrl(c.share.whatsappUrl)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-success hover:underline">
              <MessageCircle className="size-4" /> Share on WhatsApp
            </a>
          </Card>
        </div>

        <div className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
          {c.status === 'LIVE' ? (
            <PledgeForm campaign={c} path={path} />
          ) : (
            <Card title="Pledges">
              <p className="py-2 text-sm text-fg-muted">This campaign is {humanize(c.status).toLowerCase()} and is not accepting pledges now.</p>
            </Card>
          )}
          {c.showDonorWall && (
            <Card title={`Donor wall · ${c.donorWall.length}`}>
              {c.donorWall.length ? (
                <ul className="divide-y divide-line">
                  {c.donorWall.map((d: any, i: number) => (
                    <li key={i} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="min-w-0">
                        <span className="block font-medium text-fg">{d.name}</span>
                        {d.message && <span className="block text-sm text-fg-muted">“{d.message}”</span>}
                        <span className="block text-xs text-fg-faint">{d.when}</span>
                      </span>
                      <span className="tabular shrink-0 font-semibold text-fg">{money(d.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-2 text-sm text-fg-muted">Be the first to pledge.</p>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- event -------------------------------------------------------------------------------------
export function SiteEvent() {
  const { templeSlug = '', eventSlug = '' } = useParams();
  const path = `${useSiteBase()}/temples/${seg(templeSlug)}/events/${seg(eventSlug)}`;
  const visitor = useVisitor();
  const { data: e, isLoading, error, refetch } = useQuery({ queryKey: ['site-event', path], queryFn: () => api('GET', path) });
  if (isLoading) return <Loading />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>;

  const ended = new Date(e.endsAt ?? e.startsAt) < new Date();
  const full = e.spotsLeft === 0;
  const register = () =>
    openForm({
      title: `Register: ${e.title}`,
      submitLabel: 'Register',
      initial: { name: visitor ? personName(visitor.user) : '', phone: visitor?.user.phone || '', attendees: 1 },
      fields: [
        { name: 'name', label: 'Name', type: 'text', required: true },
        { name: 'phone', label: 'Phone', type: 'text', required: true },
        { name: 'attendees', label: 'How many people', type: 'number', required: true },
        { name: 'asVolunteer', label: 'Seva', type: 'checkbox', text: 'I want to help as a volunteer' },
      ],
      onSubmit: async (values) => {
        await api('POST', `${path}/registrations`, { body: values });
        toast.success('You are registered for the event');
        await refreshAll();
      },
    });

  return (
    <div>
      <Back to={`/site/${templeSlug}`}>Back to the temple</Back>
      <article className="card mx-auto max-w-3xl overflow-hidden">
        {e.coverImageUrl && <img src={fileUrl(e.coverImageUrl)} alt="" className="aspect-[16/7] w-full object-cover" />}
        <div className="p-6 sm:p-8">
          <Chip>{humanize(e.type)}</Chip>
          <h1 className="mt-3 text-3xl leading-tight font-semibold text-fg sm:text-4xl">{e.title}</h1>
          <ul className="mt-4 space-y-2 text-sm text-fg-muted">
            <li className="flex items-center gap-2.5">
              <CalendarDays className="size-4 text-primary" /> {dateTime(e.startsAt)}
              {e.endsAt ? ` – ${dateTime(e.endsAt)}` : ''}
            </li>
            {e.venue && <li className="flex items-center gap-2.5"><MapPin className="size-4 text-primary" /> {e.venue}</li>}
            {e.spotsLeft !== null && <li className="flex items-center gap-2.5"><Users className="size-4 text-primary" /> {e.spotsLeft} place{e.spotsLeft === 1 ? '' : 's'} left</li>}
          </ul>
          {e.description && <p className="mt-6 text-[15px] leading-relaxed whitespace-pre-line text-fg">{e.description}</p>}
          <div className="mt-7 border-t border-line pt-6">
            {!e.registrationEnabled ? (
              <p className="text-sm text-fg-muted">No registration is needed for this event.</p>
            ) : ended ? (
              <p className="text-sm text-fg-muted">This event is over.</p>
            ) : full ? (
              <p className="text-sm font-medium text-danger">This event is full.</p>
            ) : (
              <Button variant="primary" size="lg" icon={Send} onClick={register}>
                Register for this event
              </Button>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
