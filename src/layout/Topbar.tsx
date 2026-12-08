import { useQuery } from '@tanstack/react-query';
import { Activity, Bell, ChevronDown, KeyRound, LogOut, Menu as MenuIcon, Moon, Search, Sun, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Avatar, Tip } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/Menu';
import { openForm } from '@/engine/actions';
import { api, setTokens } from '@/lib/api';
import { personName, ROLE_NAMES } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { openApiLog } from './ApiLog';
import { usePalette } from './CommandPalette';

export function changePassword() {
  openForm({
    title: 'Change my password',
    submitLabel: 'Change password',
    fields: [
      { name: 'currentPassword', label: 'Current password', type: 'password', required: true, wide: true },
      { name: 'newPassword', label: 'New password', type: 'password', required: true, hint: 'At least 8 characters', wide: true },
    ],
    onSubmit: async (values) => {
      // Changing the password signs out every other device; this tab gets a fresh pair of tokens.
      const tokens = await api('POST', '/auth/change-password', { body: values });
      setTokens({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
      toast.success('Password changed');
    },
  });
}

export function ThemeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <Tip label={dark ? 'Light theme' : 'Dark theme'}>
      <Button size="icon" variant="ghost" icon={dark ? Sun : Moon} onClick={toggle} aria-label="Switch theme" />
    </Tip>
  );
}

function NotificationsBell() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ['unread-count'],
    queryFn: () => api('GET', '/me/notifications', { query: { unread: true, pageSize: 1 } }),
    refetchInterval: 90_000,
    staleTime: 30_000,
  });
  const unread: number = data?.total ?? 0;
  return (
    <Tip label={unread ? `${unread} unread notification${unread === 1 ? '' : 's'}` : 'Notifications'}>
      <button type="button" onClick={() => navigate('/p/notifications')} className="relative grid size-9 place-items-center rounded-lg text-fg-muted transition hover:bg-surface-2 hover:text-fg" aria-label="Notifications">
        <Bell className="size-4.5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-fg ring-2 ring-surface">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>
    </Tip>
  );
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const me = useSession((s) => s.me);
  const templeId = useSession((s) => s.templeId);
  const signOut = useSession((s) => s.signOut);
  const navigate = useNavigate();
  const openPalette = usePalette((s) => s.setOpen);
  if (!me) return null;
  const user = me.user;
  const name = personName(user);
  const designation = me.memberships.find((m) => m.templeId === templeId)?.designation?.name;
  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-bg/80 px-4 backdrop-blur-md sm:px-6">
      <Button size="icon" variant="ghost" icon={MenuIcon} onClick={onMenu} className="lg:hidden" aria-label="Open menu" />
      <button
        type="button"
        onClick={() => openPalette(true)}
        className="flex h-10 w-full max-w-sm items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-sm text-fg-faint transition hover:border-line-strong"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Search pages…</span>
        <kbd className="hidden rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] sm:block">{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <span className="flex-1" />
      <ThemeToggle />
      {user.role !== 'PLATFORM_OWNER' && <NotificationsBell />}
      <Menu
        className="w-60"
        trigger={
          <button type="button" className="ml-1 flex items-center gap-2.5 rounded-xl py-1 pr-2 pl-1 transition hover:bg-surface-2" aria-label="Account menu">
            <Avatar name={name} />
            <span className="hidden min-w-0 text-left sm:block">
              <span className="block max-w-36 truncate text-[13px] leading-tight font-medium text-fg">{name}</span>
              <span className="block max-w-36 truncate text-xs leading-tight text-fg-muted">{designation || ROLE_NAMES[user.role]}</span>
            </span>
            <ChevronDown className="hidden size-4 text-fg-faint sm:block" />
          </button>
        }
      >
        <div className="px-2.5 pt-1.5 pb-2">
          <p className="truncate text-sm font-medium text-fg">{name}</p>
          <p className="truncate text-xs text-fg-muted">{user.email || user.phone}</p>
        </div>
        <MenuSeparator />
        {user.role !== 'PLATFORM_OWNER' && (
          <MenuItem icon={UserRound} onSelect={() => navigate('/p/my-profile')}>
            My profile
          </MenuItem>
        )}
        {user.email && (
          <MenuItem icon={KeyRound} onSelect={changePassword}>
            Change password
          </MenuItem>
        )}
        <MenuItem icon={Activity} onSelect={openApiLog}>
          Server calls
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={LogOut} tone="danger" onSelect={signOut}>
          Sign out
        </MenuItem>
      </Menu>
    </header>
  );
}
