// Sign in with email + password.
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Globe, Server } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { FieldShell } from '@/components/ui/Bits';
import { openForm } from '@/engine/actions';
import { api, CAN_CHANGE_SERVER, getApiBase, setApiBase } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useSession } from '@/lib/session';
import { AuthError, AuthFrame, isCredentialError } from '@/pages/AuthFrame';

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
  const notice: string | undefined = (location.state as any)?.notice;

  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (status === 'ready') return <Navigate to={backTo} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const tokens = await api('POST', '/auth/login', { body: { email: email.trim(), password }, auth: false });
      await signIn(tokens, remember);
      navigate(backTo, { replace: true });
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <h2 className="text-3xl font-semibold text-fg">Welcome back</h2>
      <p className="mt-1.5 text-fg-muted">Sign in to continue to your temple.</p>

      {notice && !error && <p className="mt-5 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">{notice}</p>}
      {endedReason && !notice && !error && <p className="mt-5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">{endedReason}</p>}

      <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
        <FieldShell label="Email" htmlFor="email">
          <input id="email" className="control h-11" type="email" autoComplete="username" placeholder="you@example.org" value={email} aria-invalid={isCredentialError(error)} onChange={(e) => { setEmail(e.target.value); if (isCredentialError(error)) setError(null); }} />
        </FieldShell>
        <FieldShell label="Password" htmlFor="password">
          <input id="password" className="control h-11" type="password" autoComplete="current-password" placeholder="Your password" value={password} aria-invalid={isCredentialError(error)} onChange={(e) => { setPassword(e.target.value); if (isCredentialError(error)) setError(null); }} />
        </FieldShell>

        <AuthError error={error} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 text-sm text-fg-muted">
            <input type="checkbox" className="size-4 accent-(--primary)" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Keep me signed in on this device
          </label>
          <Link to="/forgot-password" state={{ email: email.trim() }} className="text-sm font-medium text-primary hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>
          Sign in <ArrowRight className="size-4" />
        </Button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Link to="/site" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <Globe className="size-4" /> Visit the public website
        </Link>
        <ServerStatus />
      </div>
    </AuthFrame>
  );
}
