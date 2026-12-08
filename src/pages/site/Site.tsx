// The public website: what visitors see without signing in. Layout, the list of temples,
// and the cards shared by the temple, campaign and event pages.
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, CalendarDays, Flame, Landmark, LayoutDashboard, LogIn, MapPin, Moon, Search, Sun, Users, type LucideIcon } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router';
import { LogoMark, Mandala } from '@/components/Brand';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Bits';
import { api, fileUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { dateTime, humanize, money } from '@/lib/format';
import { seg } from '@/lib/safe';
import { currentOrgSlug, rememberOrgSlug, useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { ButtonShine, Container, EASE, Eyebrow, GoldProgress, HeroBackdrop, Ornament, Reveal, SectionHeading, siteButton, Stagger, StaggerItem, TempleSilhouette } from './ui';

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

function SiteThemeToggle({ onDark }: { onDark: boolean }) {
  const { dark, toggle } = useTheme();
  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch theme"
      title={dark ? 'Light theme' : 'Dark theme'}
      className={cn('grid size-10 place-items-center rounded-full transition', onDark ? 'text-white/80 hover:bg-white/10 hover:text-white' : 'text-fg-muted hover:bg-surface-2 hover:text-fg')}
    >
      <Icon className="size-[18px]" />
    </button>
  );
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

  // Every page starts at the top, like a real website.
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const base = useSiteBase();
  const me = useSession((s) => s.me);
  const { data: organisation } = useQuery({ queryKey: ['site-org', base], queryFn: () => api('GET', base), staleTime: 5 * 60_000 });
  const onDark = !scrolled; // every public page opens on a dark hero
  const place = [organisation?.city, organisation?.state].filter(Boolean).join(', ');

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,border-color] duration-500',
          scrolled ? 'border-b border-gold/20 bg-bg/80 shadow-[0_10px_30px_-20px_rgba(31,26,22,0.35)] backdrop-blur-xl' : 'border-b border-transparent bg-transparent',
        )}
      >
        <Container className="flex h-[72px] items-center gap-3">
          <Link to="/site" className="flex min-w-0 items-center gap-3">
            {organisation?.logoUrl ? <img src={fileUrl(organisation.logoUrl)} alt="" className="size-10 rounded-xl object-cover ring-1 ring-gold/40" /> : <LogoMark className="ring-1 ring-amber-300/40" />}
            <span className="min-w-0">
              <span className={cn('block truncate font-display text-[15px] leading-tight font-semibold sm:text-base', onDark ? 'text-white' : 'text-fg')}>{organisation?.name || 'Temples'}</span>
              <span className={cn('block truncate text-[11px] tracking-[0.18em] uppercase', onDark ? 'text-amber-200/75' : 'text-gold')}>{place || 'Public website'}</span>
            </span>
          </Link>
          <span className="flex-1" />
          <nav className="hidden items-center gap-1 md:flex">
            <Link to="/site" className={cn('rounded-full px-4 py-2 text-sm font-medium transition', onDark ? 'text-white/80 hover:text-white' : 'text-fg-muted hover:text-fg')}>
              Temples
            </Link>
          </nav>
          <SiteThemeToggle onDark={onDark} />
          {me ? (
            <Link to="/" className={siteButton(onDark ? 'glass' : 'solid', 'h-10 px-4')}>
              {!onDark && <ButtonShine />}
              <LayoutDashboard className="size-4" />
              <span className="hidden sm:inline">My account</span>
            </Link>
          ) : (
            <Link to="/login" state={{ from: window.location.pathname }} className={siteButton(onDark ? 'glass' : 'solid', 'h-10 px-4')}>
              {!onDark && <ButtonShine />}
              <LogIn className="size-4" />
              Sign in
            </Link>
          )}
        </Container>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <SiteFooter name={organisation?.name} place={place} />
    </div>
  );
}

function SiteFooter({ name, place }: { name?: string; place: string }) {
  return (
    <footer className="relative mt-24 overflow-hidden text-white">
      <HeroBackdrop mandala={false} />
      <Mandala className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 text-amber-300/[0.07]" />
      <Container className="relative py-16 text-center">
        <Eyebrow light>Jai Jinendra</Eyebrow>
        <p className="mt-3 font-display text-2xl font-semibold sm:text-3xl">{name || 'Our temples'}</p>
        {place && <p className="mt-2 text-sm text-white/60">{place}</p>}
        <Ornament light className="mt-6 justify-center" />
        <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-white/55">
          Pledges are promises of support; online payment is not open yet. Every pledge goes to the temple trust.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-white/70">
          <Link to="/site" className="hover:text-amber-200">All temples</Link>
          <span className="text-white/25">·</span>
          <Link to="/login" className="hover:text-amber-200">Sign in</Link>
        </div>
        <p className="mt-10 text-xs text-white/35">© {new Date().getFullYear()} {name}</p>
      </Container>
    </footer>
  );
}

/** A section of a public page: eyebrow + display title + ornament, then the content. */
export function Section({ title, eyebrow, action, children, className }: { title: string; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <SectionHeading eyebrow={eyebrow} title={title} action={action} />
      {children}
    </section>
  );
}

/** A cover photo, or an ornamental saffron panel with a temple drawn in gold when there is none. */
export function Cover({ url, icon: Icon, className }: { url?: string | null; icon: LucideIcon; className?: string }) {
  return url ? (
    <img src={fileUrl(url)} alt="" loading="lazy" className={cn('w-full object-cover transition duration-[1.2s] ease-out group-hover:scale-[1.06]', className)} />
  ) : (
    <div className={cn('relative w-full overflow-hidden bg-[radial-gradient(120%_120%_at_70%_10%,#b45309_0%,#7c2d12_40%,#3b130c_100%)] transition duration-[1.2s] ease-out group-hover:scale-[1.04]', className)} aria-hidden>
      <Mandala className="absolute -top-1/3 -right-1/4 size-[140%] text-amber-200/15 transition duration-[2s] group-hover:rotate-45" />
      {Icon === Landmark ? (
        <TempleSilhouette className="absolute inset-x-0 bottom-0 mx-auto w-[78%] text-amber-200/45" />
      ) : (
        <span className="absolute inset-0 grid place-items-center">
          <Icon className="size-14 text-amber-200/50" strokeWidth={1} />
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-black/30 to-transparent" />
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const live = status === 'LIVE';
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wider uppercase backdrop-blur-md', live ? 'bg-emerald-500/90 text-white' : 'bg-black/45 text-white/90')}>
      {live && <span className="size-1.5 animate-pulse rounded-full bg-white" />}
      {humanize(status)}
    </span>
  );
}

export function CampaignCard({ campaign: c, templeSlug }: { campaign: any; templeSlug: string }) {
  return (
    <Link
      to={`/site/${templeSlug}/c/${c.slug}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-line bg-surface shadow-card transition duration-500 hover:-translate-y-1.5 hover:border-gold/50 hover:shadow-[0_30px_60px_-30px_rgba(124,45,18,0.45)]"
    >
      <div className="relative overflow-hidden">
        <Cover url={c.coverImageUrl} icon={Flame} className="aspect-[16/10]" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <StatusPill status={c.status} />
          {c.category && <span className="rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-stone-800 backdrop-blur-md">{c.category}</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-xl leading-snug font-semibold text-fg transition group-hover:text-primary">{c.title}</h3>
        {c.startedBy && <p className="mt-1 text-xs text-fg-faint">{c.startedBy}</p>}
        <div className="mt-auto pt-6">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display text-2xl font-semibold text-fg tabular">{money(c.pledgedAmount)}</p>
            {c.goalAmount && <p className="text-xs text-fg-muted">of {money(c.goalAmount)}</p>}
          </div>
          {c.progressPercent !== null && <GoldProgress className="mt-3" value={c.progressPercent} />}
          <div className="mt-3 flex items-center justify-between text-xs text-fg-muted">
            <span>
              {c.pledgeCount} pledge{c.pledgeCount === 1 ? '' : 's'}
              {c.daysLeft !== null ? ` · ${c.daysLeft} day${c.daysLeft === 1 ? '' : 's'} left` : ''}
            </span>
            <ArrowUpRight className="size-4 text-gold transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
          </div>
        </div>
      </div>
    </Link>
  );
}

export function EventCard({ event: e, templeSlug }: { event: any; templeSlug: string }) {
  const d = new Date(e.startsAt);
  return (
    <Link
      to={`/site/${templeSlug}/e/${e.slug}`}
      className="group relative flex items-center gap-5 overflow-hidden rounded-[1.5rem] border border-line bg-surface p-4 shadow-card transition duration-500 hover:-translate-y-1 hover:border-gold/50 hover:shadow-[0_24px_50px_-30px_rgba(124,45,18,0.45)] sm:p-5"
    >
      <span className="relative grid size-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-2xl bg-[radial-gradient(120%_120%_at_30%_0%,#d97706,#7c2d12)] text-center leading-none text-white shadow-[0_10px_24px_-12px_rgba(124,45,18,0.8)]">
        <Mandala className="absolute inset-0 size-full text-white/15 transition duration-[1.5s] group-hover:rotate-90" />
        <span className="relative">
          <span className="block text-[11px] font-semibold tracking-[0.2em] text-amber-100 uppercase">{d.toLocaleString('en-IN', { month: 'short' })}</span>
          <span className="mt-1 block font-display text-2xl font-semibold">{d.getDate()}</span>
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">{humanize(e.type)}</span>
        <span className="mt-1 block font-display text-lg leading-snug font-semibold text-fg transition group-hover:text-primary">{e.title}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5 text-gold" /> {dateTime(e.startsAt)}</span>
          {e.venue && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5 text-gold" /> {e.venue}</span>}
        </span>
      </span>
      {e.registrationEnabled && (
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-600/10 px-3 py-1.5 text-xs font-semibold text-success sm:inline-flex">
          <Users className="size-3.5" /> Registration open
        </span>
      )}
      <ArrowRight className="hidden size-5 shrink-0 text-gold transition duration-300 group-hover:translate-x-1 group-hover:text-primary sm:block" />
    </Link>
  );
}

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-80 rounded-[1.5rem]" />
      ))}
    </div>
  );
}

const SECTS = ['', 'SHWETAMBAR', 'DIGAMBAR', 'OTHER'] as const;

function TempleCard({ temple: t }: { temple: any }) {
  return (
    <Link
      to={`/site/${t.slug}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-line bg-surface shadow-card transition duration-500 hover:-translate-y-2 hover:border-gold/50 hover:shadow-[0_40px_70px_-35px_rgba(124,45,18,0.55)]"
    >
      <div className="relative overflow-hidden">
        <Cover url={t.coverImageUrl} icon={Landmark} className="aspect-[4/3]" />
        <span className="absolute top-4 left-4 rounded-full border border-white/25 bg-black/30 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-white uppercase backdrop-blur-md">{humanize(t.sect)}</span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        {t.mulnayakBhagwan && <p className="text-[11px] font-semibold tracking-[0.22em] text-gold uppercase">{t.mulnayakBhagwan}</p>}
        <h3 className="mt-2 text-2xl leading-tight font-semibold text-fg transition group-hover:text-primary">{t.name}</h3>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-fg-muted">
          <MapPin className="size-3.5 shrink-0 text-gold" /> {[t.city, t.state].filter(Boolean).join(', ') || 'Location not given'}
        </p>
        {t.shortDescription && <p className="mt-4 line-clamp-2 text-[15px] leading-relaxed text-fg-muted">{t.shortDescription}</p>}
        <span className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-semibold text-primary">
          Visit the temple
          <ArrowRight className="size-4 transition duration-300 group-hover:translate-x-1.5" />
        </span>
      </div>
    </Link>
  );
}

export function SiteHome() {
  const base = useSiteBase();
  const visitor = useVisitor();
  const reduce = useReducedMotion();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [sect, setSect] = useState<(typeof SECTS)[number]>('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const org = useQuery({ queryKey: ['site-org', base], queryFn: () => api('GET', base), staleTime: 5 * 60_000 });
  const temples = useQuery({ queryKey: ['site-temples', base, q, sect], queryFn: () => api('GET', `${base}/temples`, { query: { q, sect, pageSize: 100 } }) });

  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] });
  const lift = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 120]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, reduce ? 1 : 0]);

  if (org.error)
    return (
      <Container className="pt-32">
        <div className="card"><ErrorState error={org.error} onRetry={() => org.refetch()} /></div>
      </Container>
    );

  const words: string[] = String(org.data?.name || 'Our temples').split(' ');

  return (
    <div>
      <section ref={hero} className="relative isolate flex min-h-[92svh] items-center overflow-hidden text-white">
        <HeroBackdrop />
        <TempleSilhouette className="pointer-events-none absolute right-[4%] bottom-0 hidden w-[34rem] text-amber-200/20 lg:block" />
        <motion.div style={{ y: lift, opacity: fade }} className="relative w-full">
          <Container className="pt-28 pb-20">
            <motion.div initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE }}>
              <Eyebrow light>Jai Jinendra · Welcome</Eyebrow>
            </motion.div>
            <h1 className="mt-5 max-w-4xl text-[2.6rem] leading-[1.04] font-semibold sm:text-6xl lg:text-7xl">
              {words.map((w, i) => (
                <motion.span
                  key={i}
                  className="inline-block pr-[0.25em]"
                  initial={reduce ? false : { opacity: 0, y: 40, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 1, delay: 0.15 + i * 0.08, ease: EASE }}
                >
                  {w}
                </motion.span>
              ))}
            </h1>
            <motion.div initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.55, ease: EASE }}>
              <Ornament light className="mt-7" />
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70 sm:text-xl">
                Find a temple, see darshan timings and events, support a campaign, or request a hall for your family’s occasion.
              </p>
              <div className="relative mt-10 max-w-lg">
                <Search className="pointer-events-none absolute top-1/2 left-5 z-10 size-5 -translate-y-1/2 text-amber-200/70" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && document.getElementById('temples')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })}
                  placeholder="Search by temple, city or Bhagwan"
                  aria-label="Search temples"
                  className="h-14 w-full rounded-full border border-white/20 bg-white/10 pr-5 pl-13 text-[15px] text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl transition outline-none placeholder:text-white/45 focus:border-amber-300/70 focus:bg-white/15 focus:ring-4 focus:ring-amber-300/15"
                />
              </div>
              <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-4">
                <a href="#temples" className={siteButton('solid', 'h-12 px-6')}>
                  <ButtonShine />
                  Explore the temples <ArrowRight className="size-4 transition group-hover/btn:translate-x-1" />
                </a>
                {temples.data && (
                  <p className="text-sm text-white/60">
                    <span className="font-display text-3xl font-semibold text-amber-200">{temples.data.total ?? temples.data.items.length}</span>
                    <span className="ml-2">temple{(temples.data.total ?? temples.data.items.length) === 1 ? '' : 's'} of the trust</span>
                  </p>
                )}
              </div>
            </motion.div>
          </Container>
        </motion.div>
        {/* scroll cue */}
        <motion.a
          href="#temples"
          aria-label="Scroll to the temples"
          className="absolute bottom-7 left-1/2 hidden h-11 w-6 -translate-x-1/2 justify-center rounded-full border border-white/30 pt-2 sm:flex"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4, duration: 1 }}
        >
          <motion.span className="block h-2 w-1 rounded-full bg-amber-200" animate={reduce ? undefined : { y: [0, 12, 0], opacity: [1, 0.2, 1] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }} />
        </motion.a>
        <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-bg" />
      </section>

      <Container className="scroll-mt-24 pt-16 sm:pt-20" >
        <section id="temples" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Darshan & seva"
            title="Our temples"
            action={
              <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 shadow-card" role="tablist" aria-label="Sect">
                {SECTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={sect === s}
                    onClick={() => setSect(s)}
                    className={cn('relative rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition', sect === s ? 'text-white' : 'text-fg-muted hover:text-fg')}
                  >
                    {sect === s && <motion.span layoutId="sect-pill" className="absolute inset-0 rounded-full bg-linear-to-r from-amber-500 to-primary" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative">{s ? humanize(s) : 'All'}</span>
                  </button>
                ))}
              </div>
            }
          />
          {temples.isLoading ? (
            <CardGridSkeleton />
          ) : temples.error ? (
            <div className="card"><ErrorState error={temples.error} onRetry={() => temples.refetch()} /></div>
          ) : !temples.data.items.length ? (
            <div className="card"><EmptyState icon={Landmark} title="No temples match" hint="Try another name or city." /></div>
          ) : (
            <Stagger key={`${q}|${sect}`} className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {temples.data.items.map((t: any) => (
                <StaggerItem key={t.id} className="h-full">
                  <TempleCard temple={t} />
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </section>

        <Reveal className="relative mt-28 overflow-hidden rounded-[2rem] border border-gold/25 bg-surface px-6 py-14 text-center shadow-card sm:px-14">
          <Mandala className="pointer-events-none absolute -top-40 -left-40 size-[26rem] text-gold/10" />
          <Mandala className="pointer-events-none absolute -right-40 -bottom-40 size-[26rem] text-gold/10" />
          <Eyebrow>Parasparopagraho Jivanam</Eyebrow>
          <p className="mx-auto mt-4 max-w-2xl font-display text-2xl leading-snug font-semibold text-fg sm:text-3xl">“Souls render service to one another.”</p>
          <Ornament className="mt-6 justify-center" />
          <p className="mx-auto mt-6 max-w-xl text-fg-muted">Follow a temple, pledge to a campaign, volunteer for seva or request a hall for your family’s occasion.</p>
          {visitor ? (
            <Link to="/" className={siteButton('outline', 'mt-8 h-12 px-6')}>
              Go to my account <ArrowRight className="size-4" />
            </Link>
          ) : (
            <Link to="/login" state={{ from: '/site' }} className={siteButton('outline', 'mt-8 h-12 px-6')}>
              Sign in to take part <ArrowRight className="size-4" />
            </Link>
          )}
        </Reveal>
      </Container>
    </div>
  );
}
