// The signed-in frame: sidebar, top bar, and the page in the middle.
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '@/lib/session';
import { CommandPalette } from './CommandPalette';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.me?.user.role);
  const refreshMe = useSession((s) => s.refreshMe);
  const location = useLocation();
  const [drawer, setDrawer] = useState(false);
  const lastRefresh = useRef(Date.now());

  // Staff and temple admins: re-read permissions when moving between pages, so a change made by
  // the Super Admin shows up without signing in again (at most once every 15 seconds).
  useEffect(() => {
    if ((role === 'STAFF' || role === 'TEMPLE_ADMIN') && Date.now() - lastRefresh.current > 15_000) {
      lastRefresh.current = Date.now();
      refreshMe().catch(() => {});
    }
  }, [location.pathname, role, refreshMe]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  if (status === 'anon') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  return (
    <div className="flex min-h-dvh">
      <div className="sticky top-0 hidden h-dvh shrink-0 lg:block">
        <Sidebar />
      </div>
      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] animate-fade-in lg:hidden" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-40 shadow-pop outline-none lg:hidden">
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setDrawer(true)} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}
