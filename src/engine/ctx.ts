import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/lib/api';
import { currentOrgSlug, useSession } from '@/lib/session';
import type { Ctx } from './types';

const TEMPLE_ROLES = ['SUPER_ADMIN', 'TEMPLE_ADMIN', 'STAFF'];

/** The context every page works with: the user, their rights at the open temple, and a few helpers. */
export function useCtx(): Ctx {
  const me = useSession((s) => s.me);
  const temples = useSession((s) => s.temples);
  const templeId = useSession((s) => s.templeId);
  const navigate = useNavigate();

  return useMemo<Ctx>(() => {
    const role = me?.user.role;
    const membership = me?.memberships.find((m) => m.templeId === templeId);
    const all = role === 'SUPER_ADMIN' || role === 'PLATFORM_OWNER';
    const perms = new Set(membership?.permissions || []);
    const session = useSession.getState();
    return {
      me,
      role,
      membership,
      templeId,
      temple: temples.find((t) => t.id === templeId),
      T: `/temples/${templeId}`,
      orgSlug: currentOrgSlug(),
      can: (key) => all || perms.has(key),
      api,
      go: (to) => navigate(to),
      openTemple: (id) => {
        session.setTemple(id);
        navigate('/p/temple-dashboard');
      },
      refreshMe: session.refreshMe,
      refreshTemples: session.refreshTemples,
      upload: (file, purpose, withTemple) => {
        const form = new FormData();
        form.append('file', file);
        form.append('purpose', purpose);
        if (withTemple && templeId && role && TEMPLE_ROLES.includes(role)) form.append('templeId', templeId);
        return api('POST', '/files', { form });
      },
    };
  }, [me, temples, templeId, navigate]);
}
