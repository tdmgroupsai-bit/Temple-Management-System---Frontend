// The frame shared by the sign-in, forgot-password and reset-password screens: brand panel on the
// left (large screens), the form on the right.
import { CircleAlert, HandHeart, Landmark, ShieldCheck, Users } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { LogoMark, Mandala } from '@/components/Brand';
import { ThemeToggle } from '@/layout/Topbar';

const POINTS = [
  { icon: ShieldCheck, title: 'Super Admin', text: 'The whole trust, every temple' },
  { icon: Landmark, title: 'Temple Admin', text: 'Everything at their temple' },
  { icon: Users, title: 'Staff', text: 'What their designation allows' },
  { icon: HandHeart, title: 'Devotee', text: 'Campaigns, pledges, halls and seva' },
];

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-linear-to-br from-[#1d120c] via-[#5a2410] to-[#8a1c2b] p-12 text-white lg:flex lg:flex-col">
        <Mandala className="pointer-events-none absolute -right-40 -bottom-40 size-[46rem] text-amber-300/15" />
        <Mandala className="pointer-events-none absolute -top-52 -left-52 size-[34rem] text-amber-200/10" />
        <div className="relative flex items-center gap-3">
          <LogoMark className="size-11" />
          <span className="font-display text-lg font-semibold">Temple Management</span>
        </div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="relative my-auto max-w-lg py-12">
          <p className="text-sm font-medium tracking-[0.2em] text-amber-300/90 uppercase">Jain Temple Platform</p>
          <h1 className="mt-4 text-5xl leading-[1.08] font-semibold">One calm place for every temple of the trust.</h1>
          <p className="mt-5 text-lg leading-relaxed text-white/70">Staff and attendance, stock and assets, expenses, campaigns, halls and devotees. Each person sees exactly what their role allows.</p>
          <ul className="mt-10 grid grid-cols-2 gap-4">
            {POINTS.map((p) => (
              <li key={p.title} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <p.icon className="size-5 text-amber-300" />
                <p className="mt-2.5 text-sm font-semibold">{p.title}</p>
                <p className="text-[13px] text-white/60">{p.text}</p>
              </li>
            ))}
          </ul>
        </motion.div>
        <p className="relative text-xs text-white/40">Phase 1 · pledges only, no online payments yet</p>
      </aside>

      {/* Form */}
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:invisible">
            <LogoMark className="size-9" />
            <span className="font-display font-semibold">Temple Management</span>
          </div>
          <ThemeToggle />
        </div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }} className="m-auto w-full max-w-md py-10">
          {children}
        </motion.div>
      </main>
    </div>
  );
}

/** True when the error means "wrong email or password", so the fields can be marked red. */
export function isCredentialError(error: Error | null): boolean {
  return (error as { code?: string } | null)?.code === 'INVALID_CREDENTIALS';
}

/** Plain words for people, never status numbers or error codes. */
function friendly(error: Error): { title: string; text?: string } {
  const { status, code } = error as { status?: number; code?: string };
  if (code === 'INVALID_CREDENTIALS') return { title: 'Email or password is incorrect', text: 'Please check both and try again.' };
  if (code === 'TOO_MANY_REQUESTS' || status === 429) return { title: 'Too many attempts', text: 'For your safety, please wait a few minutes and try again.' };
  if (code === 'ORG_SUSPENDED') return { title: 'This account is paused', text: 'Please contact your trust office.' };
  if (code === 'RESET_LINK_INVALID') return { title: 'This link has expired or was already used', text: 'Ask for a new link below.' };
  if (status === 0) return { title: 'Cannot connect right now', text: 'Check your internet connection and try again.' };
  if (status && status >= 500) return { title: 'Something went wrong on our side', text: 'Please try again in a moment.' };
  // Our own form checks (no status) and validation messages are already written for people.
  return { title: error.message };
}

/** The error box used by these screens: soft red, an icon, a gentle shake, no technical codes. */
export function AuthError({ error }: { error: Error | null }) {
  if (!error) return null;
  const { title, text } = friendly(error);
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, x: 0 }}
      animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
      transition={{ duration: 0.4 }}
      className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
    >
      <CircleAlert className="mt-0.5 size-4.5 shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        {text && <p className="mt-0.5 opacity-85">{text}</p>}
      </div>
    </motion.div>
  );
}
