// The public website: what visitors see without signing in. Layout, the list of temples,
// and the cards shared by the temple, campaign and event pages.
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Flame, Landmark, LayoutDashboard, LogIn, MapPin, Search, Users, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useSearchParams } from 'react-router';
import { LogoMark, Mandala } from '@/components/Brand';
import { Chip, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Progress, Segmented, Skeleton } from '@/components/ui/Bits';
import { api, fileUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { dateTime, humanize, money } from '@/lib/format';
import { seg } from '@/lib/safe';
import { currentOrgSlug, rememberOrgSlug, useSession } from '@/lib/session';
import { ThemeToggle } from '@/layout/Topbar';

/** "/public/<organisation>" for the organisation whose website is shown. */
export function useSiteBase() {
  const slug = useSession((s) => s.me?.organization?.slug) || currentOrgSlug();
  return `/public/${seg(slug)}`;
}

/** Signed in as someone of an organisation (the platform owner has no devotee side). */
export function useVisitor() {
  const me = useSession((s) => s.me);
  return me && me.user.role !== 'PLATFORM_OWNER' ? me : null;
}

export function SiteLayout() {
  const [params] = useSearchParams();
  const org = params.get('org');
  const [, force] = useState(0);
  // ?org=<slug> switches the organisation whose website is shown.
  useEffect(() => {
    if (org) {
      rememberOrgSlug(org);
      force((n) => n + 1);
    }
  }, [org]);

  const base = useSiteBase();
  const me = useSession((s) => s.me);
  const { data: organisation } = useQuery({ queryKey: ['site-org', base], queryFn: () => api('GET', base), staleTime: 5 * 60_000 });

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link to="/site" className="flex min-w-0 items-center gap-3">
            {organisation?.logoUrl ? <img src={fileUrl(organisation.logoUrl)} alt="" className="size-10 rounded-xl object-cover" /> : <LogoMark />}
            <span className="min-w-0">
              <span className="block truncate font-display text-[15px] leading-tight font-semibold text-fg">{organisation?.name || 'Temples'}</span>
              <span className="block truncate text-xs text-fg-muted">{[organisation?.city, organisation?.state].filter(Boolean).join(', ') || 'Public website'}</span>
            </span>
          </Link>
          <span className="flex-1" />
          <ThemeToggle />
          {me ? (
            <Link to="/">
              <Button variant="primary" icon={LayoutDashboard}>
                <span className="hidden sm:inline">My account</span>
              </Button>
            </Link>
          ) : (
            <Link to="/login" state={{ from: window.location.pathname }}>
              <Button variant="primary" icon={LogIn}>
                Sign in
              </Button>
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-fg-faint">
        {organisation?.name} · Pledges are promises of support; online payment is not open yet.
      </footer>
    </div>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl font-semibold text-fg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Cover({ url, icon: Icon, className }: { url?: string | null; icon: LucideIcon; className?: string }) {
  return url ? (
    <img src={fileUrl(url)} alt="" loading="lazy" className={cn('w-full object-cover transition duration-700 group-hover:scale-105', className)} />
  ) : (
    <div className={cn('grid w-full place-items-center bg-linear-to-br from-amber-100 to-orange-200 text-orange-700/50 dark:from-[#3a2415] dark:to-[#5a2410] dark:text-amber-200/40', className)} aria-hidden>
      <Icon className="size-12" strokeWidth={1.25} />
    </div>
  );
}

export function CampaignCard({ campaign: c, templeSlug }: { campaign: any; templeSlug: string }) {
  return (
    <Link to={`/site/${templeSlug}/c/${c.slug}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-pop">
      <div className="overflow-hidden">
        <Cover url={c.coverImageUrl} icon={Flame} className="aspect-[16/9]" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge value={c.status} />
          {c.category && <Chip>{c.category}</Chip>}
        </div>
        <h3 className="mt-2.5 font-sans text-base leading-snug font-semibold text-fg group-hover:text-primary">{c.title}</h3>
        {c.startedBy && <p className="mt-0.5 text-xs text-fg-faint">{c.startedBy}</p>}
        <div className="mt-auto pt-4">
          <p className="text-sm text-fg-muted">
            <span className="font-semibold text-fg">{money(c.pledgedAmount)}</span> pledged{c.goalAmount ? ` of ${money(c.goalAmount)}` : ''}
          </p>
          {c.progressPercent !== null && <Progress className="mt-2" value={c.progressPercent} />}
          <p className="mt-2 text-xs text-fg-faint">
            {c.pledgeCount} pledge{c.pledgeCount === 1 ? '' : 's'}
            {c.daysLeft !== null ? ` · ${c.daysLeft} day${c.daysLeft === 1 ? '' : 's'} left` : ''}
          </p>
        </div>
      </div>
    </Link>
  );
}

export function EventCard({ event: e, templeSlug }: { event: any; templeSlug: string }) {
  const d = new Date(e.startsAt);
  return (
    <Link to={`/site/${templeSlug}/e/${e.slug}`} className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-pop">
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-soft text-center leading-none text-primary">
        <span className="text-[11px] font-semibold uppercase">{d.toLocaleString('en-IN', { month: 'short' })}</span>
        <span className="-mt-2.5 text-xl font-semibold">{d.getDate()}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-fg group-hover:text-primary">{e.title}</span>
          <Chip>{humanize(e.type)}</Chip>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-fg-muted">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" /> {dateTime(e.startsAt)}</span>
          {e.venue && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" /> {e.venue}</span>}
        </span>
      </span>
      {e.registrationEnabled && <span className="hidden shrink-0 items-center gap-1.5 text-xs font-medium text-success sm:inline-flex"><Users className="size-3.5" /> Open for registration</span>}
    </Link>
  );
}

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-72 rounded-2xl" />
      ))}
    </div>
  );
}

const SECTS = ['', 'SHWETAMBAR', 'DIGAMBAR', 'OTHER'] as const;

export function SiteHome() {
  const base = useSiteBase();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [sect, setSect] = useState<(typeof SECTS)[number]>('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const org = useQuery({ queryKey: ['site-org', base], queryFn: () => api('GET', base), staleTime: 5 * 60_000 });
  const temples = useQuery({ queryKey: ['site-temples', base, q, sect], queryFn: () => api('GET', `${base}/temples`, { query: { q, sect, pageSize: 100 } }) });

  if (org.error) return <div className="card"><ErrorState error={org.error} onRetry={() => org.refetch()} /></div>;

  return (
    <div className="space-y-10">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="relative overflow-hidden rounded-3xl bg-linear-to-br from-[#2b1a12] via-[#5a2410] to-[#8a1c2b] px-6 py-12 text-white shadow-pop sm:px-12 sm:py-16"
      >
        <Mandala className="pointer-events-none absolute -top-32 -right-24 size-[34rem] text-amber-300/20" />
        <div className="relative max-w-2xl">
          <p className="text-sm font-medium tracking-[0.2em] text-amber-300/90 uppercase">Jai Jinendra</p>
          <h1 className="mt-3 text-4xl leading-[1.1] font-semibold sm:text-5xl">{org.data?.name || 'Our temples'}</h1>
          <p className="mt-4 text-lg leading-relaxed text-white/75">Find a temple, see darshan timings and events, support a campaign, or request a hall for your family’s occasion.</p>
          <div className="relative mt-8 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-4 z-10 size-4.5 -translate-y-1/2 text-white/60" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by temple, city or Bhagwan"
              aria-label="Search temples"
              className="h-13 w-full rounded-2xl border border-white/15 bg-white/10 pr-4 pl-11 text-[15px] text-white backdrop-blur outline-none placeholder:text-white/50 focus:border-amber-300/60 focus:bg-white/15"
            />
          </div>
        </div>
      </motion.section>

      <Section title="Temples" action={<Segmented value={sect} onChange={setSect} options={SECTS.map((s) => ({ value: s, label: s ? humanize(s) : 'All' }))} />}>
        {temples.isLoading ? (
          <CardGridSkeleton />
        ) : temples.error ? (
          <div className="card"><ErrorState error={temples.error} onRetry={() => temples.refetch()} /></div>
        ) : !temples.data.items.length ? (
          <div className="card"><EmptyState title="No temples match" hint="Try another name or city." /></div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {temples.data.items.map((t: any, i: number) => (
              <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: Math.min(i * 0.05, 0.3) }}>
                <Link to={`/site/${t.slug}`} className="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-pop">
                  <div className="overflow-hidden">
                    <Cover url={t.coverImageUrl} icon={Landmark} className="aspect-[16/10]" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <Chip className="self-start">{humanize(t.sect)}</Chip>
                    <h3 className="mt-2.5 text-xl leading-snug font-semibold text-fg group-hover:text-primary">{t.name}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
                      <MapPin className="size-3.5 shrink-0" /> {[t.city, t.state].filter(Boolean).join(', ') || 'Location not given'}
                    </p>
                    {t.mulnayakBhagwan && <p className="mt-1 text-sm text-fg-muted">Mulnayak: {t.mulnayakBhagwan}</p>}
                    {t.shortDescription && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-fg-muted">{t.shortDescription}</p>}
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
