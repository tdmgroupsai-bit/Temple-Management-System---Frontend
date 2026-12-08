// Who is logged in, which temples they can work in, and which temple is open.
import { create } from 'zustand';
import { api, getTokens, onSessionEnd, setTokens, type Tokens } from './api';
import { queryClient } from './query';
import { isSlug } from './safe';

export type Role = 'PLATFORM_OWNER' | 'SUPER_ADMIN' | 'TEMPLE_ADMIN' | 'STAFF' | 'DEVOTEE';

export interface User {
  id: string;
  organizationId: string | null;
  role: Role;
  email: string | null;
  phone: string | null;
  firstName: string;
  lastName: string | null;
  avatarFileId: string | null;
  isActive: boolean;
}

export interface Membership {
  templeId: string;
  templeName: string;
  templeSlug: string;
  memberType: string;
  designation: { id: string; name: string } | null;
  permissions: string[];
}

export interface Me {
  user: User;
  organization: { id: string; name: string; slug: string } | null;
  memberships: Membership[];
  isVolunteer: boolean;
  followingCount: number;
}

export interface TempleRef {
  id: string;
  name: string;
  slug: string;
}

interface SessionState {
  /** boot = still finding out · anon = nobody logged in · ready = logged in */
  status: 'boot' | 'anon' | 'ready';
  me: Me | null;
  temples: TempleRef[];
  templeId: string | null;
  /** Set when the server ended the session, shown once on the login screen. */
  endedReason: string | null;
  boot: () => Promise<void>;
  signIn: (tokens: Tokens, remember: boolean) => Promise<void>;
  signOut: () => void;
  refreshMe: () => Promise<void>;
  refreshTemples: () => Promise<void>;
  setTemple: (id: string | null) => void;
}

const TEMPLE_KEY = 'tms.temple';
const ORG_KEY = 'tms.orgSlug';

async function loadTemples(me: Me): Promise<TempleRef[]> {
  if (me.user.role === 'SUPER_ADMIN') {
    const data = await api('GET', '/temples', { query: { pageSize: 100, isActive: true } });
    return data.items.map((t: any) => ({ id: t.id, name: t.name, slug: t.slug }));
  }
  return me.memberships.map((m) => ({ id: m.templeId, name: m.templeName, slug: m.templeSlug }));
}

const pickTemple = (temples: TempleRef[], wanted: string | null) =>
  temples.some((t) => t.id === wanted) ? wanted : (temples[0]?.id ?? null);

export const useSession = create<SessionState>((set, get) => ({
  status: 'boot',
  me: null,
  temples: [],
  templeId: sessionStorage.getItem(TEMPLE_KEY),
  endedReason: null,

  async boot() {
    if (!getTokens()) return set({ status: 'anon' });
    try {
      const me = await api<Me>('GET', '/auth/me');
      const temples = await loadTemples(me);
      if (me.organization) localStorage.setItem(ORG_KEY, me.organization.slug);
      set({ status: 'ready', me, temples, templeId: pickTemple(temples, get().templeId) });
    } catch {
      setTokens(null);
      set({ status: 'anon', me: null, temples: [] });
    }
  },

  async signIn(tokens, remember) {
    setTokens(tokens, remember);
    queryClient.clear();
    const me = await api<Me>('GET', '/auth/me');
    const temples = await loadTemples(me);
    if (me.organization) localStorage.setItem(ORG_KEY, me.organization.slug);
    set({ status: 'ready', me, temples, templeId: pickTemple(temples, get().templeId), endedReason: null });
  },

  signOut() {
    const tokens = getTokens();
    setTokens(null);
    if (tokens) api('POST', '/auth/logout', { body: { refreshToken: tokens.refreshToken }, auth: false }).catch(() => {});
    queryClient.clear();
    set({ status: 'anon', me: null, temples: [], endedReason: null });
  },

  async refreshMe() {
    const me = await api<Me>('GET', '/auth/me');
    const temples = me.user.role === 'SUPER_ADMIN' ? get().temples : await loadTemples(me);
    set({ me, temples, templeId: pickTemple(temples, get().templeId) });
  },

  async refreshTemples() {
    const me = get().me;
    if (!me) return;
    const temples = await loadTemples(me);
    set({ temples, templeId: pickTemple(temples, get().templeId) });
  },

  setTemple(id) {
    if (id) sessionStorage.setItem(TEMPLE_KEY, id);
    else sessionStorage.removeItem(TEMPLE_KEY);
    set({ templeId: id });
  },
}));

// The server said the login is no longer valid (expired refresh token, password changed, deactivated).
onSessionEnd(({ code }) => {
  if (useSession.getState().status !== 'ready') return;
  setTokens(null);
  queryClient.clear();
  useSession.setState({
    status: 'anon',
    me: null,
    temples: [],
    endedReason: code === 'TOKEN_REVOKED' ? 'You were signed out because your account or password changed.' : 'Your session ended. Please sign in again.',
  });
});

/** The organisation whose public website is shown. */
export function currentOrgSlug(): string {
  const saved = localStorage.getItem(ORG_KEY);
  return useSession.getState().me?.organization?.slug || (isSlug(saved) ? saved : null) || import.meta.env.VITE_ORG_SLUG || 'demo-jain-trust';
}

export function rememberOrgSlug(slug: string) {
  // Only a real slug is kept: it becomes part of an API address.
  if (isSlug(slug.trim())) localStorage.setItem(ORG_KEY, slug.trim());
}
