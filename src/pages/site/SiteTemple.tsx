// Public pages of one temple: its profile (with campaigns, events and halls), a campaign, an event.
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, CalendarDays, Clock, DoorOpen, ExternalLink, HandHeart, Heart, IndianRupee, Mail, MapPin, Megaphone, MessageCircle, PartyPopper, Phone, Send, Sparkles, Users,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Mandala } from '@/components/Brand';
import { CopyButton, EmptyState, ErrorState, Loading } from '@/components/ui/Bits';
import { OCCASIONS } from '@/config/pages';
import { openForm } from '@/engine/actions';
import { useCtx } from '@/engine/ctx';
import { FormError, FormFields, useForm } from '@/engine/form';
import { toastError } from '@/engine/overlays';
import type { Field } from '@/engine/types';
import { api, fileUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { dateTime, humanize, money, personName } from '@/lib/format';
import { refreshAll } from '@/lib/query';
import { safeUrl, seg } from '@/lib/safe';
import { rememberOrgSlug } from '@/lib/session';
import { openAvailability } from '../Availability';
import { Gallery } from '../shared';
import { CampaignCard, CardGridSkeleton, EventCard, Section, useSiteBase, useVisitor } from './Site';
import { Container, CountUp, EASE, Eyebrow, GoldProgress, HeroBackdrop, Ornament, Reveal, SiteButton, siteButton, Stagger, StaggerItem, TempleSilhouette } from './ui';

const Back = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="group inline-flex items-center gap-2 text-sm font-medium text-white/75 transition hover:text-amber-200">
    <span className="grid size-8 place-items-center rounded-full border border-white/20 bg-white/5 backdrop-blur transition group-hover:-translate-x-0.5 group-hover:border-amber-200/60">
      <ArrowLeft className="size-4" />
    </span>
    {children}
  </Link>
);

const SignInHint = ({ text, onDark }: { text: string; onDark?: boolean }) => (
  <p className={cn('rounded-2xl border px-5 py-3.5 text-sm', onDark ? 'border-white/15 bg-white/5 text-white/70 backdrop-blur-md' : 'border-gold/25 bg-gold/5 text-fg-muted')}>
    <Sparkles className={cn('mr-2 inline size-4 align-[-3px]', onDark ? 'text-amber-200' : 'text-gold')} />
    <Link to="/login" state={{ from: window.location.pathname }} className={cn('font-semibold underline-offset-4 hover:underline', onDark ? 'text-amber-200' : 'text-primary')}>
      Sign in
    </Link>{' '}
    {text}
  </p>
);

/** The dark top of every inner page: cover photo (with slow parallax) or the ornamental backdrop. */
function PageHero({ cover, children, className, tall }: { cover?: string | null; children: ReactNode; className?: string; tall?: boolean }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '18%']);
  const scale = useTransform(scrollYProgress, [0, 1], [1.08, reduce ? 1.08 : 1.18]);
  const url = fileUrl(cover);
  return (
    <section ref={ref} className={cn('relative isolate flex overflow-hidden text-white', tall ? 'min-h-[80svh] items-end' : 'min-h-[52svh] items-end', className)}>
      {url ? (
        <>
          <motion.img src={url} alt="" style={{ y, scale }} className="absolute inset-0 -z-10 size-full object-cover" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }} />
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#140906] via-[#140906]/55 to-[#140906]/25" />
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(80%_60%_at_20%_100%,rgba(124,45,18,0.55),transparent)]" />
        </>
      ) : (
        <div className="absolute inset-0 -z-10">
          <HeroBackdrop />
        </div>
      )}
      <div className="relative w-full">{children}</div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-b from-transparent to-bg/0" />
    </section>
  );
}

/** Words of a title rising in one after another. */
function TitleReveal({ text, className }: { text: string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <h1 className={className}>
      {text.split(' ').map((w, i) => (
        <motion.span
          key={i}
          className="inline-block pr-[0.25em]"
          initial={reduce ? false : { opacity: 0, y: 36, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 1, delay: 0.1 + i * 0.07, ease: EASE }}
        >
          {w}
        </motion.span>
      ))}
    </h1>
  );
}

function FadeUp({ delay = 0, children, className }: { delay?: number; children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay, ease: EASE }}>
      {children}
    </motion.div>
  );
}

/** A premium card surface with a gold hairline on top. */
function Panel({ title, eyebrow, children, className }: { title?: string; eyebrow?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('relative overflow-hidden rounded-[1.75rem] border border-line bg-surface p-6 shadow-card sm:p-8', className)}>
      <span className="absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent via-gold/60 to-transparent" aria-hidden />
      {(title || eyebrow) && (
        <header className="mb-5">
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          {title && <h3 className="mt-1.5 text-2xl font-semibold text-fg">{title}</h3>}
        </header>
      )}
      {children}
    </section>
  );
}

function PageLoading() {
  return (
    <div>
      <div className="relative min-h-[52svh] overflow-hidden"><HeroBackdrop /></div>
      <Loading />
    </div>
  );
}

function PageError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div>
      <div className="relative h-56 overflow-hidden"><HeroBackdrop /></div>
      <Container className="-mt-16 relative">
        <div className="card"><ErrorState error={error} onRetry={onRetry} /></div>
      </Container>
    </div>
  );
}

/** A campaign share link (/org/temples/temple/campaigns/campaign) opens the campaign page. */
export function ShareRedirect() {
  const { orgSlug, templeSlug, campaignSlug } = useParams();
  if (orgSlug) rememberOrgSlug(orgSlug);
  return <Navigate to={`/site/${templeSlug}/c/${campaignSlug}`} replace />;
}

// ---- temple ------------------------------------------------------------------------------------
type Tab = 'overview' | 'campaigns' | 'events' | 'halls';
const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'campaigns', label: 'Campaigns' },
  { value: 'events', label: 'Events' },
  { value: 'halls', label: 'Halls' },
];

function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <div className="sticky top-[72px] z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
      <Container>
        <div className="-mb-px flex gap-1 overflow-x-auto sm:gap-4" role="tablist" aria-label="Temple sections">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => onChange(t.value)}
              className={cn('relative px-3 py-4 text-sm font-semibold tracking-wide whitespace-nowrap transition sm:px-4 sm:text-[15px]', tab === t.value ? 'text-fg' : 'text-fg-muted hover:text-fg')}
            >
              {t.label}
              {tab === t.value && (
                <motion.span layoutId="temple-tab" className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-linear-to-r from-amber-400 via-amber-500 to-primary" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
              )}
            </button>
          ))}
        </div>
      </Container>
    </div>
  );
}

export function SiteTemple() {
  const { templeSlug = '' } = useParams();
  const base = `${useSiteBase()}/temples/${seg(templeSlug)}`;
  const visitor = useVisitor();
  const reduce = useReducedMotion();
  const [tab, setTabState] = useState<Tab>('overview');
  const [busy, setBusy] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const { data: t, isLoading, error, refetch } = useQuery({ queryKey: ['site-temple', base], queryFn: () => api('GET', base) });

  if (isLoading) return <PageLoading />;
  if (error) return <PageError error={error} onRetry={() => refetch()} />;

  const setTab = (next: Tab) => {
    setTabState(next);
    // Bring the tab bar to the top when the visitor has scrolled past it.
    const el = tabsRef.current;
    if (el && el.getBoundingClientRect().top < 0) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 72, behavior: reduce ? 'auto' : 'smooth' });
  };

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
  const timings: any[] = t.darshanTimings || [];

  return (
    <div>
      <PageHero cover={t.coverImageUrl} tall>
        {!t.coverImageUrl && <TempleSilhouette className="pointer-events-none absolute right-[3%] bottom-0 hidden w-[36rem] text-amber-200/25 lg:block" />}
        <Container className="relative pt-28 pb-28 sm:pb-32">
          <FadeUp>
            <Back to="/site">All temples</Back>
          </FadeUp>
          <FadeUp delay={0.05} className="mt-10 flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-amber-200/30 bg-white/10 px-3.5 py-1 text-[11px] font-semibold tracking-[0.22em] text-amber-100 uppercase backdrop-blur-md">{humanize(t.sect)}</span>
            {t.mulnayakBhagwan && <Eyebrow light>Mulnayak · {t.mulnayakBhagwan}</Eyebrow>}
          </FadeUp>
          <TitleReveal text={t.name} className="mt-5 max-w-4xl text-[2.5rem] leading-[1.04] font-semibold sm:text-6xl lg:text-7xl" />
          <FadeUp delay={0.45}>
            <Ornament light className="mt-6" />
            {(t.city || t.state) && (
              <p className="mt-5 inline-flex items-center gap-2 text-base text-white/75">
                <MapPin className="size-4 text-amber-200" /> {[t.city, t.state].filter(Boolean).join(', ')}
              </p>
            )}
            {visitor ? (
              <div className="mt-8 flex flex-wrap gap-3">
                <SiteButton icon={Heart} loading={busy === 'follow'} onClick={act('follow', () => api('POST', `/me/temples/${t.id}/follow`), 'You now follow this temple')}>
                  Follow
                </SiteButton>
                {t.allowPersonalCampaigns && (
                  <SiteButton kind="glass" icon={Megaphone} onClick={startCampaign}>
                    Start a campaign
                  </SiteButton>
                )}
                <SiteButton kind="glass" icon={HandHeart} loading={busy === 'volunteer'} onClick={act('volunteer', () => api('POST', `/me/volunteer/temples/${t.id}`), 'Volunteer application sent to the temple')}>
                  Volunteer here
                </SiteButton>
              </div>
            ) : (
              <div className="mt-8 max-w-xl">
                <SignInHint onDark text="to follow this temple, pledge under your name, request a hall or volunteer." />
              </div>
            )}
          </FadeUp>
        </Container>
      </PageHero>

      {/* quick facts, overlapping the hero */}
      <Container className="relative z-10 -mt-16">
        <Stagger className="grid gap-4 sm:grid-cols-3" step={0.1}>
          <StaggerItem>
            <Fact icon={Clock} label="Darshan">
              {timings.length ? `${timings[0].from} – ${timings[timings.length - 1].to}` : 'Timings coming soon'}
            </Fact>
          </StaggerItem>
          <StaggerItem>
            <Fact icon={MapPin} label="Location">{[t.city, t.state].filter(Boolean).join(', ') || 'Not given'}</Fact>
          </StaggerItem>
          <StaggerItem>
            <Fact icon={Phone} label="Contact">
              {t.phone ? <a href={safeUrl(`tel:${t.phone}`)} className="hover:text-primary">{t.phone}</a> : t.email ? <a href={safeUrl(`mailto:${t.email}`)} className="hover:text-primary">{t.email}</a> : 'Visit the temple office'}
            </Fact>
          </StaggerItem>
        </Stagger>
      </Container>

      <div ref={tabsRef} className="mt-12">
        <TabBar tab={tab} onChange={setTab} />
      </div>

      <Container className="mt-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="space-y-20"
          >
            {tab === 'overview' && (
              <>
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
                  <Reveal>
                    <Panel eyebrow="About the temple" title={t.name} className="h-full">
                      <p className="text-[16px] leading-[1.85] whitespace-pre-line text-fg first-letter:float-left first-letter:mt-1 first-letter:mr-3 first-letter:font-display first-letter:text-6xl first-letter:leading-[0.8] first-letter:font-semibold first-letter:text-primary">
                        {t.description || 'No description yet.'}
                      </p>
                      <ul className="mt-7 grid gap-3 border-t border-line pt-6 text-sm text-fg-muted sm:grid-cols-2">
                        {place && <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" /> {place}</li>}
                        {t.phone && <li className="flex items-center gap-2.5"><Phone className="size-4 shrink-0 text-gold" /> <a href={safeUrl(`tel:${t.phone}`)} className="hover:text-primary">{t.phone}</a></li>}
                        {t.email && <li className="flex items-center gap-2.5"><Mail className="size-4 shrink-0 text-gold" /> <a href={safeUrl(`mailto:${t.email}`)} className="hover:text-primary">{t.email}</a></li>}
                        {t.trustName && <li className="flex items-center gap-2.5 text-fg-faint">Managed by {t.trustName}</li>}
                      </ul>
                      {safeUrl(t.mapUrl) && (
                        <a href={safeUrl(t.mapUrl)} target="_blank" rel="noopener noreferrer" className={siteButton('outline', 'mt-6')}>
                          Open in maps <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </Panel>
                  </Reveal>
                  <Reveal delay={0.1}>
                    <section className="relative h-full overflow-hidden rounded-[1.75rem] p-6 text-white shadow-pop sm:p-8">
                      <HeroBackdrop mandala={false} />
                      <Mandala className="pointer-events-none absolute -right-24 -bottom-24 size-72 text-amber-200/10" />
                      <div className="relative">
                        <Eyebrow light>Daily</Eyebrow>
                        <h3 className="mt-1.5 text-2xl font-semibold">Darshan timings</h3>
                        <Ornament light className="mt-4" />
                        {timings.length ? (
                          <ul className="mt-6 space-y-1">
                            {timings.map((d: any, i: number) => (
                              <li key={i} className="flex items-center justify-between gap-4 rounded-xl px-3 py-3 transition hover:bg-white/5">
                                <span className="flex items-center gap-3 font-medium">
                                  <span className="grid size-8 place-items-center rounded-full bg-amber-300/15 text-amber-200"><Clock className="size-4" /></span>
                                  {d.label}
                                </span>
                                <span className="tabular shrink-0 font-display text-base whitespace-nowrap text-amber-100 sm:text-lg">{d.from} – {d.to}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-6 text-sm text-white/65">Timings are not published yet.</p>
                        )}
                      </div>
                    </section>
                  </Reveal>
                </div>

                {t.liveCampaigns.length > 0 && (
                  <Section eyebrow="Support the temple" title="Live campaigns" action={<TextLink onClick={() => setTab('campaigns')}>See all campaigns</TextLink>}>
                    <Stagger className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                      {t.liveCampaigns.map((c: any) => (
                        <StaggerItem key={c.id} className="h-full"><CampaignCard campaign={c} templeSlug={templeSlug} /></StaggerItem>
                      ))}
                    </Stagger>
                  </Section>
                )}

                {t.upcomingEvents.length > 0 && (
                  <Section eyebrow="Coming up" title="Upcoming events" action={<TextLink onClick={() => setTab('events')}>See all events</TextLink>}>
                    <Stagger className="grid gap-4">
                      {t.upcomingEvents.map((e: any) => (
                        <StaggerItem key={e.id}><EventCard event={e} templeSlug={templeSlug} /></StaggerItem>
                      ))}
                    </Stagger>
                  </Section>
                )}

                {t.images.length > 0 && (
                  <Section eyebrow="Moments" title="Gallery">
                    <Reveal>
                      <Gallery images={t.images} />
                    </Reveal>
                  </Section>
                )}
              </>
            )}
            {tab === 'campaigns' && <TempleCampaigns base={base} templeSlug={templeSlug} />}
            {tab === 'events' && <TempleEvents base={base} templeSlug={templeSlug} />}
            {tab === 'halls' && <TempleHalls base={base} canRequest={!!visitor} />}
          </motion.div>
        </AnimatePresence>
      </Container>
    </div>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: ReactNode }) {
  return (
    <div className="flex h-full items-center gap-4 rounded-[1.5rem] border border-gold/20 bg-surface p-5 shadow-[0_24px_50px_-28px_rgba(31,26,22,0.55)]">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-amber-400 to-primary text-white shadow-[0_10px_20px_-10px_rgba(194,80,10,0.8)]">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold tracking-[0.22em] text-gold uppercase">{label}</span>
        <span className="mt-0.5 block truncate font-medium text-fg">{children}</span>
      </span>
    </div>
  );
}

const TextLink = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="group inline-flex items-center gap-2 text-sm font-semibold text-primary">
    {children}
    <span className="h-px w-6 bg-current transition-all duration-300 group-hover:w-10" />
  </button>
);

/** Pill filter in the site's style (role="tab" so it reads as a set of choices). */
function Pills<T extends string>({ value, onChange, options, id }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; id: string }) {
  return (
    <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 shadow-card" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('relative rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition', value === o.value ? 'text-white' : 'text-fg-muted hover:text-fg')}
        >
          {value === o.value && <motion.span layoutId={`pill-${id}`} className="absolute inset-0 rounded-full bg-linear-to-r from-amber-500 to-primary" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function TempleCampaigns({ base, templeSlug }: { base: string; templeSlug: string }) {
  const [status, setStatus] = useState('');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['site-campaigns', base, status], queryFn: () => api('GET', `${base}/campaigns`, { query: { status, pageSize: 100 } }) });
  return (
    <Section
      eyebrow="Support the temple"
      title="Campaigns"
      action={<Pills id="campaigns" value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, { value: 'LIVE', label: 'Live' }, { value: 'SCHEDULED', label: 'Coming up' }, { value: 'CLOSED', label: 'Closed' }]} />}
    >
      {isLoading ? (
        <CardGridSkeleton />
      ) : error ? (
        <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>
      ) : !data.items.length ? (
        <div className="card"><EmptyState icon={Megaphone} title="No campaigns here" /></div>
      ) : (
        <Stagger key={status} className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((c: any) => (
            <StaggerItem key={c.id} className="h-full"><CampaignCard campaign={c} templeSlug={templeSlug} /></StaggerItem>
          ))}
        </Stagger>
      )}
    </Section>
  );
}

function TempleEvents({ base, templeSlug }: { base: string; templeSlug: string }) {
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['site-events', base, when], queryFn: () => api('GET', `${base}/events`, { query: { when, pageSize: 100 } }) });
  return (
    <Section eyebrow="Utsav & pravachan" title="Events" action={<Pills id="events" value={when} onChange={setWhen} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />}>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>
      ) : !data.items.length ? (
        <div className="card"><EmptyState icon={PartyPopper} title={when === 'upcoming' ? 'No upcoming events' : 'No past events'} /></div>
      ) : (
        <Stagger key={when} className="grid gap-4">
          {data.items.map((e: any) => (
            <StaggerItem key={e.id}><EventCard event={e} templeSlug={templeSlug} /></StaggerItem>
          ))}
        </Stagger>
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
    <Section eyebrow="For your family’s occasion" title="Halls">
      {!canRequest && <div className="mb-8"><SignInHint text="to request a hall. Anyone can see which slots are free." /></div>}
      {isLoading ? (
        <CardGridSkeleton count={2} />
      ) : error ? (
        <div className="card"><ErrorState error={error} onRetry={() => refetch()} /></div>
      ) : !data.items.length ? (
        <div className="card"><EmptyState icon={DoorOpen} title="No halls can be booked here" /></div>
      ) : (
        <Stagger className="grid gap-7 md:grid-cols-2">
          {data.items.map((hall: any) => (
            <StaggerItem key={hall.id} className="h-full">
              <article className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-line bg-surface shadow-card transition duration-500 hover:-translate-y-1 hover:border-gold/50 hover:shadow-[0_30px_60px_-30px_rgba(124,45,18,0.45)]">
                <div className="relative overflow-hidden">
                  {hall.coverImageUrl ? (
                    <img src={fileUrl(hall.coverImageUrl)} alt="" loading="lazy" className="aspect-[16/8] w-full object-cover transition duration-[1.2s] group-hover:scale-[1.05]" />
                  ) : (
                    <div className="relative aspect-[16/8] overflow-hidden bg-[radial-gradient(120%_120%_at_70%_10%,#b45309_0%,#7c2d12_45%,#3b130c_100%)]" aria-hidden>
                      <Mandala className="absolute -top-1/2 -right-1/4 size-[120%] text-amber-200/15 transition duration-[2s] group-hover:rotate-45" />
                      <DoorOpen className="absolute top-1/2 left-1/2 size-14 -translate-1/2 text-amber-200/50" strokeWidth={1} />
                    </div>
                  )}
                  <span className="absolute top-4 left-4 rounded-full border border-white/25 bg-black/35 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-white uppercase backdrop-blur-md">{humanize(hall.type)}</span>
                </div>
                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  <h3 className="text-2xl font-semibold text-fg">{hall.name}</h3>
                  {hall.description && <p className="mt-2 leading-relaxed text-fg-muted">{hall.description}</p>}
                  <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-fg-muted">
                    {hall.capacity && <li className="inline-flex items-center gap-1.5"><Users className="size-4 text-gold" /> Up to {hall.capacity} people</li>}
                    {hall.suggestedDonation && <li className="inline-flex items-center gap-1.5"><IndianRupee className="size-4 text-gold" /> Suggested donation {money(hall.suggestedDonation)}</li>}
                  </ul>
                  {hall.amenities?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {hall.amenities.map((a: string) => (
                        <span key={a} className="rounded-full border border-line bg-surface-2 px-3 py-1 text-xs font-medium text-fg-muted">{a}</span>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {hall.slots.map((s: any) => (
                      <span key={s.id} className="tabular rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-semibold text-gold">
                        {s.name} · {s.startTime}–{s.endTime}
                      </span>
                    ))}
                  </div>
                  <div className="mt-auto pt-7">
                    <SiteButton icon={CalendarDays} onClick={() => request(hall)}>
                      {canRequest ? 'See availability and request' : 'See availability'}
                    </SiteButton>
                  </div>
                </div>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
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
    <section className="relative overflow-hidden rounded-[1.75rem] border border-gold/40 bg-surface p-6 shadow-[0_40px_80px_-40px_rgba(124,45,18,0.5)] sm:p-7">
      <span className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-amber-400 via-amber-500 to-primary" aria-hidden />
      <Mandala className="pointer-events-none absolute -top-24 -right-24 size-56 text-gold/10" />
      <div className="relative">
        <Eyebrow>Your offering</Eyebrow>
        <h3 className="mt-1.5 text-2xl font-semibold text-fg">Pledge your support</h3>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">No payment is taken now. You promise an amount, and the temple contacts you when online payment opens.</p>
        {c.suggestedAmounts?.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {c.suggestedAmounts.map((a: number) => {
              const on = Number(form.raw.amount) === Number(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => form.set('amount', String(a))}
                  className={cn('tabular rounded-full border px-4 py-2 text-sm font-semibold transition duration-300', on ? 'border-transparent bg-linear-to-r from-amber-500 to-primary text-white shadow-[0_8px_20px_-8px_rgba(194,80,10,0.7)]' : 'border-gold/35 bg-surface text-fg hover:-translate-y-0.5 hover:border-gold hover:text-primary')}
                >
                  {money(a)}
                </button>
              );
            })}
          </div>
        )}
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            pledge();
          }}
        >
          <FormFields form={form} />
          <SiteButton type="submit" icon={Heart} loading={busy} className="mt-6 h-12 w-full text-[15px]">
            Pledge support
          </SiteButton>
        </form>
        {visitor && (
          <SiteButton kind="outline" icon={HandHeart} onClick={helpOut} className="mt-3 w-full">
            Volunteer for this campaign
          </SiteButton>
        )}
      </div>
    </section>
  );
}

export function SiteCampaign() {
  const { templeSlug = '', campaignSlug = '' } = useParams();
  const path = `${useSiteBase()}/temples/${seg(templeSlug)}/campaigns/${seg(campaignSlug)}`;
  const { data: c, isLoading, error, refetch } = useQuery({ queryKey: ['site-campaign', path], queryFn: () => api('GET', path) });
  if (isLoading) return <PageLoading />;
  if (error) return <PageError error={error} onRetry={() => refetch()} />;
  const live = c.status === 'LIVE';

  return (
    <div>
      <PageHero cover={c.coverImageUrl}>
        <Container className="pt-28 pb-24">
          <FadeUp>
            <Back to={`/site/${templeSlug}`}>{c.temple.name}</Back>
          </FadeUp>
          <FadeUp delay={0.05} className="mt-10 flex flex-wrap items-center gap-2">
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.18em] uppercase backdrop-blur-md', live ? 'bg-emerald-500/90 text-white' : 'border border-white/25 bg-white/10 text-white')}>
              {live && <span className="size-1.5 animate-pulse rounded-full bg-white" />}
              {humanize(c.status)}
            </span>
            <span className="rounded-full border border-amber-200/30 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-amber-100 uppercase backdrop-blur-md">{humanize(c.occasion)}</span>
            {c.category && <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-white/85 uppercase backdrop-blur-md">{c.category}</span>}
          </FadeUp>
          <TitleReveal text={c.title} className="mt-5 max-w-4xl text-4xl leading-[1.06] font-semibold sm:text-5xl lg:text-6xl" />
          {c.startedBy && (
            <FadeUp delay={0.4}>
              <p className="mt-4 text-white/70">{c.startedBy}</p>
            </FadeUp>
          )}
        </Container>
      </PageHero>

      <Container className="relative z-10 -mt-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-8">
            <Reveal>
              <section className="relative overflow-hidden rounded-[1.75rem] border border-line bg-surface p-6 shadow-[0_30px_60px_-35px_rgba(31,26,22,0.45)] sm:p-8">
                <span className="absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent via-gold/60 to-transparent" aria-hidden />
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                  <div>
                    <Eyebrow>Pledged so far</Eyebrow>
                    <p className="mt-2 font-display text-5xl font-semibold text-fg tabular sm:text-6xl">
                      <CountUp value={Number(c.pledgedAmount) || 0} format={(n) => money(Math.round(n))} />
                    </p>
                    {c.goalAmount && <p className="mt-1.5 text-sm text-fg-muted">of a {money(c.goalAmount)} goal</p>}
                  </div>
                  <div className="flex gap-8">
                    <Stat label="Pledges" value={c.pledgeCount} />
                    {c.daysLeft !== null && <Stat label={c.daysLeft === 1 ? 'Day left' : 'Days left'} value={c.daysLeft} />}
                  </div>
                </div>
                {c.progressPercent !== null && (
                  <>
                    <GoldProgress className="mt-7 h-2.5" value={c.progressPercent} />
                    <p className="mt-2.5 text-xs font-medium text-fg-faint">{c.progressPercent}% of the goal</p>
                  </>
                )}
              </section>
            </Reveal>

            <Reveal>
              <Panel eyebrow="The story" title="Why this matters">
                <p className="text-[16px] leading-[1.85] whitespace-pre-line text-fg first-letter:float-left first-letter:mt-1 first-letter:mr-3 first-letter:font-display first-letter:text-6xl first-letter:leading-[0.8] first-letter:font-semibold first-letter:text-primary">{c.story}</p>
                {c.images.length > 0 && (
                  <div className="mt-8">
                    <Gallery images={c.images} />
                  </div>
                )}
              </Panel>
            </Reveal>

            <Reveal>
              <Panel eyebrow="Spread the word" title="Share this campaign">
                <div className="flex items-center gap-2 rounded-full border border-line bg-surface-2 py-1.5 pr-1.5 pl-5">
                  <code className="min-w-0 flex-1 truncate font-mono text-xs text-fg-muted">{c.share.url}</code>
                  <CopyButton text={c.share.url} label="Copy link" />
                </div>
                <a href={safeUrl(c.share.whatsappUrl)} target="_blank" rel="noopener noreferrer" className={cn(siteButton('outline', 'mt-4'), 'text-success hover:text-success')}>
                  <MessageCircle className="size-4" /> Share on WhatsApp
                </a>
              </Panel>
            </Reveal>
          </div>

          <div className="min-w-0 space-y-8 lg:sticky lg:top-24 lg:self-start">
            <Reveal delay={0.1}>
              {live ? (
                <PledgeForm campaign={c} path={path} />
              ) : (
                <Panel eyebrow="Pledges" title="Not accepting pledges">
                  <p className="text-sm text-fg-muted">This campaign is {humanize(c.status).toLowerCase()} and is not accepting pledges now.</p>
                </Panel>
              )}
            </Reveal>
            {c.showDonorWall && (
              <Reveal delay={0.15}>
                <Panel eyebrow="With gratitude" title={`Donor wall · ${c.donorWall.length}`}>
                  {c.donorWall.length ? (
                    <ul className="divide-y divide-line">
                      {c.donorWall.map((d: any, i: number) => (
                        <li key={i} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                          <span className="flex min-w-0 items-start gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-linear-to-br from-amber-300 to-primary font-display text-sm font-semibold text-white">{(d.name || '?').charAt(0)}</span>
                            <span className="min-w-0">
                              <span className="block font-medium text-fg">{d.name}</span>
                              {d.message && <span className="block text-sm text-fg-muted italic">“{d.message}”</span>}
                              <span className="block text-xs text-fg-faint">{d.when}</span>
                            </span>
                          </span>
                          <span className="tabular shrink-0 font-display font-semibold text-fg">{money(d.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">Be the first to pledge.</p>
                  )}
                </Panel>
              </Reveal>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}

const Stat = ({ label, value }: { label: string; value: number }) => (
  <div className="text-right">
    <p className="font-display text-3xl font-semibold text-fg tabular"><CountUp value={Number(value) || 0} /></p>
    <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">{label}</p>
  </div>
);

// ---- event -------------------------------------------------------------------------------------
export function SiteEvent() {
  const { templeSlug = '', eventSlug = '' } = useParams();
  const path = `${useSiteBase()}/temples/${seg(templeSlug)}/events/${seg(eventSlug)}`;
  const visitor = useVisitor();
  const { data: e, isLoading, error, refetch } = useQuery({ queryKey: ['site-event', path], queryFn: () => api('GET', path) });
  if (isLoading) return <PageLoading />;
  if (error) return <PageError error={error} onRetry={() => refetch()} />;

  const ended = new Date(e.endsAt ?? e.startsAt) < new Date();
  const full = e.spotsLeft === 0;
  const d = new Date(e.startsAt);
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
      <PageHero cover={e.coverImageUrl}>
        <Container className="pt-28 pb-24">
          <FadeUp>
            <Back to={`/site/${templeSlug}`}>Back to the temple</Back>
          </FadeUp>
          <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-end">
            <FadeUp delay={0.05}>
              <span className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-3xl border border-amber-200/30 bg-white/10 text-center leading-none backdrop-blur-md">
                <Mandala className="absolute inset-0 size-full text-amber-200/15" />
                <span className="relative">
                  <span className="block text-xs font-semibold tracking-[0.22em] text-amber-200 uppercase">{d.toLocaleString('en-IN', { month: 'short' })}</span>
                  <span className="mt-1.5 block font-display text-4xl font-semibold">{d.getDate()}</span>
                </span>
              </span>
            </FadeUp>
            <div className="min-w-0">
              <FadeUp delay={0.1}>
                <Eyebrow light>{humanize(e.type)}</Eyebrow>
              </FadeUp>
              <TitleReveal text={e.title} className="mt-3 max-w-4xl text-4xl leading-[1.06] font-semibold sm:text-5xl lg:text-6xl" />
            </div>
          </div>
        </Container>
      </PageHero>

      <Container className="relative z-10 -mt-14">
        <Reveal className="mx-auto max-w-3xl">
          <section className="relative overflow-hidden rounded-[1.75rem] border border-line bg-surface p-6 shadow-[0_30px_60px_-35px_rgba(31,26,22,0.45)] sm:p-9">
            <span className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-amber-400 via-amber-500 to-primary" aria-hidden />
            <ul className="grid gap-4 sm:grid-cols-2">
              <EventFact icon={CalendarDays} label="When">
                {dateTime(e.startsAt)}
                {e.endsAt ? ` – ${dateTime(e.endsAt)}` : ''}
              </EventFact>
              {e.venue && <EventFact icon={MapPin} label="Where">{e.venue}</EventFact>}
              {e.spotsLeft !== null && <EventFact icon={Users} label="Places">{e.spotsLeft} place{e.spotsLeft === 1 ? '' : 's'} left</EventFact>}
            </ul>
            {e.description && (
              <>
                <Ornament className="mt-8" />
                <p className="mt-6 text-[16px] leading-[1.85] whitespace-pre-line text-fg">{e.description}</p>
              </>
            )}
            <div className="mt-8 border-t border-line pt-7">
              {!e.registrationEnabled ? (
                <p className="text-sm text-fg-muted">No registration is needed for this event. All are welcome.</p>
              ) : ended ? (
                <p className="text-sm text-fg-muted">This event is over.</p>
              ) : full ? (
                <p className="text-sm font-medium text-danger">This event is full.</p>
              ) : (
                <SiteButton icon={Send} onClick={register} className="h-12 px-7 text-[15px]">
                  Register for this event
                </SiteButton>
              )}
            </div>
          </section>
        </Reveal>
      </Container>
    </div>
  );
}

function EventFact({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold tracking-[0.22em] text-gold uppercase">{label}</span>
        <span className="mt-0.5 block font-medium text-fg">{children}</span>
      </span>
    </li>
  );
}
