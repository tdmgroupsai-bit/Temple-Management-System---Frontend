// Sign in: email + password, or a one-time code sent to a phone (which also creates devotee accounts).
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Globe, HandHeart, KeyRound, Landmark, Mail, Server, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { LogoMark, Mandala } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { FieldShell, Segmented } from '@/components/ui/Bits';
import { openForm } from '@/engine/actions';
import { api, ApiError, CAN_CHANGE_SERVER, getApiBase, setApiBase } from '@/lib/api';
import { cn } from '@/lib/cn';
import { currentOrgSlug, rememberOrgSlug, useSession } from '@/lib/session';
import { ThemeToggle } from '@/layout/Topbar';

const POINTS = [
  { icon: ShieldCheck, title: 'Super Admin', text: 'The whole trust, every temple' },
  { icon: Landmark, title: 'Temple Admin', text: 'Everything at their temple' },
  { icon: Users, title: 'Staff', text: 'What their designation allows' },
  { icon: HandHeart, title: 'Devotee', text: 'Campaigns, pledges, halls and seva' },
];

function ServerStatus() {
  const health = useQuery({ queryKey: ['health', getApiBase()], queryFn: () => api('GET', '/health', { auth: false }), retry: false, refetchInterval: 20_000, staleTime: 0 });
  const change = () =>
    openForm({
      title: 'Server address',
      intro: 'Where the backend (Temple_Management_System) runs. It must list this website in its CORS_ORIGINS.',
      submitLabel: 'Use this server',
      initial: { url: getApiBase() },
      fields: [{ name: 'url', label: 'Address', type: 'text', placeholder: 'http://localhost:3000', hint: 'Leave empty to go back to the built-in address', wide: true }],
      onSubmit: async (values) => {
        setApiBase(values.url || null);
        window.location.reload();
      },
    });
  const state = health.isLoading ? 'checking' : health.data?.ok ? 'up' : 'down';
  return (
    <button type="button" onClick={CAN_CHANGE_SERVER ? change : undefined} disabled={!CAN_CHANGE_SERVER} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-fg-muted transition enabled:hover:border-line-strong disabled:cursor-default" title={CAN_CHANGE_SERVER ? 'Change the server address' : undefined}>
      <span className={cn('size-2 rounded-full', state === 'up' ? 'bg-success' : state === 'down' ? 'bg-danger' : 'bg-fg-faint')} />
      <Server className="size-3.5" />
      {state === 'up' ? 'Server connected' : state === 'down' ? 'Cannot reach the server' : 'Checking the server…'}
      <span className="font-mono text-fg-faint">{getApiBase().replace(/^https?:\/\//, '')}</span>
    </button>
  );
}

export function Login() {
  const status = useSession((s) => s.status);
  const endedReason = useSession((s) => s.endedReason);
  const signIn = useSession((s) => s.signIn);
  const navigate = useNavigate();
  const location = useLocation();
  const backTo: string = (location.state as any)?.from || '/';

  const [mode, setMode] = useState<'password' | 'phone'>('password');
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgSlug, setOrgSlug] = useState(currentOrgSlug());
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeNote, setCodeNote] = useState('');
  const [firstName, setFirstName] = useState('');
  const [accept, setAccept] = useState(false);

  if (status === 'ready') return <Navigate to={backTo} replace />;

  const attempt = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(null);
    }
  };

  const loginPassword = (e2 = email, p2 = password) =>
    attempt('login', async () => {
      const tokens = await api('POST', '/auth/login', { body: { email: e2.trim(), password: p2 }, auth: false });
      await signIn(tokens, remember);
      navigate(backTo, { replace: true });
    });

  const requestCode = (to = phone) =>
    attempt('code', async () => {
      rememberOrgSlug(orgSlug);
      const res = await api('POST', '/auth/otp/request', { body: { orgSlug: orgSlug.trim(), phone: to.trim() }, auth: false });
      if (res.devCode) {
        setCode(res.devCode);
        setCodeNote('Test mode: the code was filled in for you.');
      } else setCodeNote('Code sent. Enter it below.');
    });

  const verifyCode = (to = phone, otp = code) =>
    attempt('verify', async () => {
      const body: Record<string, unknown> = { orgSlug: orgSlug.trim(), phone: to.trim(), code: otp.trim() };
      if (firstName.trim()) body.firstName = firstName.trim();
      if (accept) body.acceptTerms = true;
      const tokens = await api('POST', '/auth/otp/verify', { body, auth: false });
      await signIn(tokens, remember);
      navigate(backTo, { replace: true });
    });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'password') loginPassword();
    else if (code) verifyCode();
    else requestCode();
  };

  const apiError = error instanceof ApiError ? error : null;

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
          <h2 className="text-3xl font-semibold text-fg">Welcome back</h2>
          <p className="mt-1.5 text-fg-muted">Sign in to continue to your temple.</p>

          {endedReason && !error && <p className="mt-5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">{endedReason}</p>}

          <Segmented
            className="mt-7 w-full [&>button]:flex-1"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
            }}
            options={[
              { value: 'password', label: <span className="inline-flex items-center gap-2"><Mail className="size-4" /> Email</span> },
              { value: 'phone', label: <span className="inline-flex items-center gap-2"><Smartphone className="size-4" /> Phone code</span> },
            ]}
          />

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            {mode === 'password' ? (
              <>
                <FieldShell label="Email" htmlFor="email">
                  <input id="email" className="control h-11" type="email" autoComplete="username" placeholder="you@example.org" value={email} onChange={(e) => setEmail(e.target.value)} />
                </FieldShell>
                <FieldShell label="Password" htmlFor="password">
                  <input id="password" className="control h-11" type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </FieldShell>
              </>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FieldShell label="Organisation" htmlFor="org" hint="The trust’s short name">
                    <input id="org" className="control h-11" value={orgSlug} onChange={(e) => setOrgSlug(e.target.value)} />
                  </FieldShell>
                  <FieldShell label="Phone" htmlFor="phone" hint="10 digits or +91…">
                    <input id="phone" className="control h-11" type="tel" autoComplete="tel" placeholder="+91XXXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </FieldShell>
                </div>
                <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                  <FieldShell label="6-digit code" htmlFor="code" hint={codeNote || undefined}>
                    <input id="code" className="control tabular h-11 tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                  </FieldShell>
                  <Button className={cn('h-11', codeNote && 'mb-[1.4rem]')} icon={KeyRound} loading={busy === 'code'} onClick={() => requestCode()}>
                    Send code
                  </Button>
                </div>
                <details className="rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                  <summary className="font-medium text-fg">New here? Create a devotee account</summary>
                  <div className="mt-3 space-y-3">
                    <FieldShell label="First name" htmlFor="firstName">
                      <input id="firstName" className="control" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    </FieldShell>
                    <label className="flex items-center gap-2.5 text-fg-muted">
                      <input type="checkbox" className="size-4 accent-(--primary)" checked={accept} onChange={(e) => setAccept(e.target.checked)} /> I accept the terms
                    </label>
                  </div>
                </details>
              </>
            )}

            {error && (
              <div role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
                <p className="font-medium">{error.message}</p>
                {apiError && apiError.status > 0 && (
                  <p className="mt-0.5 font-mono text-xs opacity-80">
                    {apiError.status} · {apiError.code}
                  </p>
                )}
              </div>
            )}

            <label className="flex items-center gap-2.5 text-sm text-fg-muted">
              <input type="checkbox" className="size-4 accent-(--primary)" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Keep me signed in on this device
            </label>

            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy === 'login' || busy === 'verify'}>
              {mode === 'password' ? 'Sign in' : 'Verify and sign in'} <ArrowRight className="size-4" />
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link to="/site" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <Globe className="size-4" /> Visit the public website
            </Link>
            <ServerStatus />
          </div>
        </motion.div>
      </main>
    </div>
  );
}
