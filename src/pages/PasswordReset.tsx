// "Forgot password" (ask for a reset email) and "Reset password" (the page the emailed link opens).
import { ArrowLeft, ArrowRight, MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/Button';
import { FieldShell } from '@/components/ui/Bits';
import { api } from '@/lib/api';
import { AuthError, AuthFrame } from '@/pages/AuthFrame';

const MIN_PASSWORD = 8;

function BackToSignIn() {
  return (
    <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <ArrowLeft className="size-4" /> Back to sign in
    </Link>
  );
}

export function ForgotPassword() {
  const location = useLocation();
  const [email, setEmail] = useState<string>((location.state as any)?.email || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(new Error('Enter the email you sign in with.'));
    setBusy(true);
    setError(null);
    try {
      const res = await api('POST', '/auth/forgot-password', { body: { email: email.trim() }, auth: false });
      setSentTo(email.trim());
      setDevLink(res?.devResetUrl ?? null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <AuthFrame>
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <MailCheck className="size-6" />
        </span>
        <h2 className="mt-5 text-3xl font-semibold text-fg">Check your email</h2>
        <p className="mt-2 text-fg-muted">
          If <span className="font-medium text-fg">{sentTo}</span> has an account, we have sent it a link to choose a new password. The link works once and expires in 30 minutes.
        </p>
        <p className="mt-3 text-sm text-fg-faint">Nothing arrived? Look in the spam folder, or try again in a few minutes.</p>
        {devLink && (
          <div className="mt-5 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm">
            <p className="font-medium text-fg">Development mode: no email server is set up.</p>
            <a href={devLink} className="mt-1 inline-block font-medium break-all text-primary hover:underline">
              Open the reset link
            </a>
          </div>
        )}
        <div>
          <BackToSignIn />
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <h2 className="text-3xl font-semibold text-fg">Forgot your password?</h2>
      <p className="mt-1.5 text-fg-muted">Enter the email you sign in with. We will send you a link to choose a new one.</p>
      <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
        <FieldShell label="Email" htmlFor="email">
          <input id="email" className="control h-11" type="email" autoComplete="username" placeholder="you@example.org" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </FieldShell>
        <AuthError error={error} />
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>
          Send reset link <ArrowRight className="size-4" />
        </Button>
      </form>
      <BackToSignIn />
    </AuthFrame>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  if (!/^[0-9a-f]{64}$/i.test(token)) {
    return (
      <AuthFrame>
        <h2 className="text-3xl font-semibold text-fg">This link does not work</h2>
        <p className="mt-2 text-fg-muted">The reset link is incomplete. Open it again from the email, or ask for a new one.</p>
        <Link to="/forgot-password" className="mt-6 inline-block">
          <Button variant="primary">Ask for a new link</Button>
        </Link>
        <div>
          <BackToSignIn />
        </div>
      </AuthFrame>
    );
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) return setError(new Error(`Use at least ${MIN_PASSWORD} characters.`));
    if (password !== confirm) return setError(new Error('The two passwords are not the same.'));
    setBusy(true);
    setError(null);
    try {
      await api('POST', '/auth/reset-password', { body: { token, newPassword: password }, auth: false });
      navigate('/login', { replace: true, state: { notice: 'Your password was changed. Sign in with the new one.' } });
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <h2 className="text-3xl font-semibold text-fg">Choose a new password</h2>
      <p className="mt-1.5 text-fg-muted">After this you will be signed out everywhere and can sign in with the new password.</p>
      <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
        <FieldShell label="New password" htmlFor="new-password" hint={`At least ${MIN_PASSWORD} characters`}>
          <input id="new-password" className="control h-11" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </FieldShell>
        <FieldShell label="Confirm new password" htmlFor="confirm-password">
          <input id="confirm-password" className="control h-11" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </FieldShell>
        <AuthError error={error} />
        {(error as { code?: string } | null)?.code === 'RESET_LINK_INVALID' && (
          <Link to="/forgot-password" className="inline-block text-sm font-medium text-primary hover:underline">
            Ask for a new link
          </Link>
        )}
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>
          Save new password <ArrowRight className="size-4" />
        </Button>
      </form>
      <BackToSignIn />
    </AuthFrame>
  );
}
