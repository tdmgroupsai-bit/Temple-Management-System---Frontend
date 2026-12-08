// Home: who you are, and everything you can do, grouped as in the menu.
import { ArrowUpRight, Globe } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { Mandala } from '@/components/Brand';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/Bits';
import { GROUP_ICONS, isTempleGroup } from '@/config/pages';
import { useCtx } from '@/engine/ctx';
import { ROLE_NAMES } from '@/lib/format';
import { useVisibleGroups } from '@/layout/nav';
import { RightsChips } from './PageRoute';

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

export function Home() {
  const ctx = useCtx();
  const groups = useVisibleGroups();
  const user = ctx.me!.user;
  const temple = ctx.temple;
  const who: Record<string, string> = {
    PLATFORM_OWNER: 'You manage the organisations that use the platform.',
    SUPER_ADMIN: 'You can do everything in your trust, at every temple.',
    TEMPLE_ADMIN: temple ? `You can do everything at ${temple.name}.` : 'You are not attached to a temple yet.',
    STAFF: temple ? `At ${temple.name} you are ${ctx.membership?.designation?.name || 'staff'}. You see what that designation allows.` : 'You are not attached to a temple yet.',
    DEVOTEE: 'Follow temples, start personal campaigns, pledge, request halls and offer seva.',
  };

  return (
    <div className="space-y-8">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="relative overflow-hidden rounded-3xl bg-linear-to-br from-[#2b1a12] via-[#5a2410] to-[#8a1c2b] px-6 py-8 text-white shadow-pop sm:px-10 sm:py-10"
      >
        <Mandala className="pointer-events-none absolute -top-24 -right-20 size-[26rem] text-amber-300/20" />
        <div className="relative max-w-2xl">
          <Badge className="bg-white/12 text-amber-100 backdrop-blur">{ctx.membership?.designation?.name || ROLE_NAMES[user.role]}</Badge>
          <h1 className="mt-4 text-3xl leading-tight font-semibold sm:text-4xl">
            {greeting()}, {user.firstName}
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-white/75">{who[user.role]}</p>
        </div>
      </motion.section>

      {!groups.length && (
        <div className="card">
          <EmptyState title="Nothing is assigned to you yet" hint="Ask the Super Admin to add you to a temple." />
        </div>
      )}

      {groups.map(([group, pages], gi) => {
        const Icon = GROUP_ICONS[group];
        return (
          <motion.section key={group} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: Math.min(0.05 * (gi + 1), 0.3), ease: 'easeOut' }}>
            <h2 className="mb-3 flex items-center gap-2 font-sans text-[13px] font-semibold tracking-wide text-fg-muted uppercase">
              {Icon && <Icon className="size-4" />}
              {isTempleGroup(group) && temple ? `${group} · ${temple.name}` : group}
            </h2>
            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {pages.map((page) => (
                <Link key={page.id} to={`/p/${page.id}`} className="card group flex flex-col gap-3 p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-pop">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-primary-fg">
                      <page.icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-fg">{page.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-fg-muted">{page.about}</p>
                    </div>
                    <ArrowUpRight className="size-4 shrink-0 text-fg-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                  </div>
                  <RightsChips page={page} ctx={ctx} className="mt-auto" />
                </Link>
              ))}
            </div>
          </motion.section>
        );
      })}

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-sans text-[13px] font-semibold tracking-wide text-fg-muted uppercase">
          <Globe className="size-4" /> Website
        </h2>
        <Link to="/site" className="card group flex max-w-md items-start gap-3 p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-pop">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-primary-fg">
            <Globe className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-fg">Public website</p>
            <p className="mt-0.5 text-[13px] text-fg-muted">What visitors see: temples, campaigns, events and halls.</p>
          </div>
          <ArrowUpRight className="size-4 shrink-0 text-fg-faint transition group-hover:text-primary" />
        </Link>
      </section>
    </div>
  );
}
