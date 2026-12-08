// The platform owner's private sign-in address: /access/<key>. The key is checked by the backend
// first; a wrong key shows the ordinary "page not found", so the page gives nothing away.
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Spinner } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { FieldShell } from '@/components/ui/Bits';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { AuthError, AuthFrame, isCredentialError } from '@/pages/AuthFrame';

export function OwnerLogin({ notFound }: { notFound: React.ReactNode }) {
  const { key = '' } = useParams();
  const status = useSession((s) => s.status);
  const signIn = useSession((s) => s.signIn);
  const navigate = useNavigate();
  const check = useQuery({
    queryKey: ['owner-key', key],
    queryFn: () => api('POST', '/auth/owner/check', { body: { key }, auth: false }),
    retry: false,
    staleTime: Infinity,
    enabled: /^[0-9a-f]{64}$/i.test(key),
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  if (status === 'ready') return <Navigate to="/" replace />;
  if (!/^[0-9a-f]{64}$/i.test(key) || check.isError) return <>{notFound}</>;
  if (check.isLoading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const tokens = await api('POST', '/auth/owner/login', { body: { key, email: email.trim(), password }, auth: false });
      await signIn(tokens, remember);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
        <ShieldCheck className="size-6" />
      </span>
      <h2 className="mt-5 text-3xl font-semibold text-fg">Platform owner</h2>
      <p className="mt-1.5 text-fg-muted">Private sign-in. Keep this address to yourself.</p>
      <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
        <FieldShell label="Email" htmlFor="email">
          <input id="email" className="control h-11" type="email" autoComplete="username" value={email} aria-invalid={isCredentialError(error)} onChange={(e) => { setEmail(e.target.value); if (isCredentialError(error)) setError(null); }} autoFocus />
        </FieldShell>
        <FieldShell label="Password" htmlFor="password">
          <input id="password" className="control h-11" type="password" autoComplete="current-password" value={password} aria-invalid={isCredentialError(error)} onChange={(e) => { setPassword(e.target.value); if (isCredentialError(error)) setError(null); }} />
        </FieldShell>
        <AuthError error={error} />
        <label className="flex items-center gap-2.5 text-sm text-fg-muted">
          <input type="checkbox" className="size-4 accent-(--primary)" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Keep me signed in on this device
        </label>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>
          Sign in <ArrowRight className="size-4" />
        </Button>
      </form>
    </AuthFrame>
  );
}
