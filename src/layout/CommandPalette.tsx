// Ctrl/⌘ + K: jump to any page the user may open, switch temple, or run a quick command.
import { Command } from 'cmdk';
import { Globe, House, Landmark, LogOut, Moon, Search, Sun } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { create } from 'zustand';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { useVisibleGroups } from './nav';

export const usePalette = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({ open: false, setOpen: (open) => set({ open }) }));

const ITEM = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-fg outline-none data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary';
const GROUP = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-faint [&_[cmdk-group-heading]]:uppercase';

export function CommandPalette() {
  const { open, setOpen } = usePalette();
  const navigate = useNavigate();
  const groups = useVisibleGroups();
  const temples = useSession((s) => s.temples);
  const templeId = useSession((s) => s.templeId);
  const setTemple = useSession((s) => s.setTemple);
  const signOut = useSession((s) => s.signOut);
  const theme = useTheme();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!usePalette.getState().open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[3px] animate-fade-in" />
        <Dialog.Content aria-describedby={undefined} className="fixed top-[14vh] left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop outline-none animate-fade-in">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Command label="Search pages and commands" loop>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-4.5 shrink-0 text-fg-faint" />
              <Command.Input placeholder="Search pages, temples, commands…" className="h-13 w-full bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-faint" />
              <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] text-fg-faint">Esc</kbd>
            </div>
            <Command.List className="max-h-[52vh] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-8 text-center text-sm text-fg-muted">Nothing matches.</Command.Empty>
              <Command.Group heading="Go to" className={GROUP}>
                <Command.Item className={ITEM} onSelect={run(() => navigate('/'))}>
                  <House className="size-4 opacity-70" /> Home
                </Command.Item>
                <Command.Item className={ITEM} onSelect={run(() => navigate('/site'))}>
                  <Globe className="size-4 opacity-70" /> Public website
                </Command.Item>
              </Command.Group>
              {groups.map(([group, pages]) => (
                <Command.Group key={group} heading={group} className={GROUP}>
                  {pages.map((page) => (
                    <Command.Item key={page.id} value={`${page.title} · ${group}`} keywords={[page.about ?? '']} className={ITEM} onSelect={run(() => navigate(`/p/${page.id}`))}>
                      <page.icon className="size-4 shrink-0 opacity-70" />
                      <span className="flex-1">{page.title}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
              {temples.length > 1 && (
                <Command.Group heading="Switch temple" className={GROUP}>
                  {temples
                    .filter((t) => t.id !== templeId)
                    .map((t) => (
                      <Command.Item key={t.id} value={`temple ${t.name}`} className={ITEM} onSelect={run(() => setTemple(t.id))}>
                        <Landmark className="size-4 opacity-70" /> {t.name}
                      </Command.Item>
                    ))}
                </Command.Group>
              )}
              <Command.Group heading="Commands" className={GROUP}>
                <Command.Item className={ITEM} onSelect={run(theme.toggle)}>
                  {theme.dark ? <Sun className="size-4 opacity-70" /> : <Moon className="size-4 opacity-70" />} Switch to {theme.dark ? 'light' : 'dark'} theme
                </Command.Item>
                <Command.Item className={ITEM} onSelect={run(signOut)}>
                  <LogOut className="size-4 opacity-70" /> Sign out
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
