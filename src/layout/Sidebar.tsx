import { Check, ChevronDown, ChevronsUpDown, Globe, House, Landmark } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { LogoMark } from '@/components/Brand';
import { Menu, MenuItem, MenuLabel } from '@/components/ui/Menu';
import { GROUP_ICONS, isTempleGroup, pageById } from '@/config/pages';
import { cn } from '@/lib/cn';
import { useSession } from '@/lib/session';
import { useVisibleGroups } from './nav';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors',
    isActive ? 'bg-white/10 font-medium text-white' : 'text-side-muted hover:bg-white/5 hover:text-side-fg',
  );

function TempleSwitcher() {
  const temples = useSession((s) => s.temples);
  const templeId = useSession((s) => s.templeId);
  const setTemple = useSession((s) => s.setTemple);
  const current = temples.find((t) => t.id === templeId);
  if (!temples.length) return null;
  const body = (
    <span className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left transition hover:bg-white/10">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/15 text-amber-400">
        <Landmark className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold tracking-wider text-side-muted uppercase">Temple</span>
        <span className="block truncate text-[13px] font-medium text-side-fg">{current?.name ?? 'Choose a temple'}</span>
      </span>
      {temples.length > 1 && <ChevronsUpDown className="size-4 shrink-0 text-side-muted" />}
    </span>
  );
  if (temples.length === 1) return <div className="px-3 pb-1">{body}</div>;
  return (
    <div className="px-3 pb-1">
      <Menu align="start" className="w-64" trigger={<button type="button" className="w-full" aria-label="Switch temple">{body}</button>}>
        <MenuLabel>Work in</MenuLabel>
        {temples.map((t) => (
          <MenuItem key={t.id} icon={t.id === templeId ? Check : Landmark} onSelect={() => setTemple(t.id)}>
            {t.name}
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const me = useSession((s) => s.me);
  const groups = useVisibleGroups();
  const location = useLocation();
  const activeGroup = pageById(location.pathname.match(/^\/p\/([^/]+)/)?.[1])?.group;
  const [open, setOpen] = useState<Set<string>>(() => new Set(activeGroup ? [activeGroup] : groups.slice(0, 2).map(([g]) => g)));

  // Moving to a page in a closed group opens that group.
  useEffect(() => {
    if (activeGroup) setOpen((prev) => (prev.has(activeGroup) ? prev : new Set(prev).add(activeGroup)));
  }, [activeGroup]);

  const toggle = (group: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });

  const firstTempleGroup = groups.find(([g]) => isTempleGroup(g))?.[0];

  return (
    <aside className="flex h-full w-[17rem] flex-col bg-side text-side-fg">
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <LogoMark />
        <div className="min-w-0">
          <p className="font-display text-[15px] leading-tight font-semibold text-white">Temple Management</p>
          <p className="truncate text-xs text-side-muted">{me?.organization?.name || 'Platform'}</p>
        </div>
      </div>

      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="Main">
        <NavLink to="/" end className={linkClass} onClick={onNavigate}>
          <House className="size-4 shrink-0" /> Home
        </NavLink>

        {groups.map(([group, pages]) => {
          const Icon = GROUP_ICONS[group] || Landmark;
          const isOpen = open.has(group);
          return (
            <div key={group}>
              {group === firstTempleGroup && (
                <div className="-mx-3 mt-4 mb-2 border-t border-white/8 pt-4">
                  <TempleSwitcher />
                </div>
              )}
              <button
                type="button"
                onClick={() => toggle(group)}
                aria-expanded={isOpen}
                className="mt-1.5 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[11px] font-semibold tracking-wider text-side-muted uppercase transition hover:text-side-fg"
              >
                <Icon className="size-4 shrink-0 opacity-70" />
                <span className="flex-1 text-left">{group}</span>
                <ChevronDown className={cn('size-3.5 transition-transform', !isOpen && '-rotate-90')} />
              </button>
              {isOpen && (
                <div className="ml-[1.35rem] space-y-0.5 border-l border-white/8 pl-2.5">
                  {pages.map((page) => (
                    <NavLink key={page.id} to={`/p/${page.id}`} className={linkClass} onClick={onNavigate}>
                      {({ isActive }) => (
                        <>
                          {isActive && <span className="absolute top-1/2 -left-[0.69rem] h-5 w-0.5 -translate-y-1/2 rounded-full bg-amber-400" />}
                          <span className="truncate">{page.title}</span>
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/8 p-3">
        <NavLink to="/site" className={linkClass} onClick={onNavigate}>
          <Globe className="size-4 shrink-0" /> Public website
        </NavLink>
      </div>
    </aside>
  );
}
