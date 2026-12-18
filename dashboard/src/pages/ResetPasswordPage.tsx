import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertIcon, CheckIcon, EyeIcon, EyeOffIcon } from '../components/icons';
import { AuthLayout, FormAlert } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { supabase } from '../lib/supabase';

const MIN_PASSWORD_LENGTH = 8;
const INVALID_LINK = 'This reset link is invalid or has expired. Request a new one to continue.';

type RecoveryLink =
  | { ok: true; accessToken: string; refreshToken: string }
  | { ok: false; message: string };

type Status = 'invalid' | 'verifying' | 'ready' | 'success';

/** Reads the recovery tokens Supabase puts in the URL hash. Tokens are never logged. */
function readRecoveryLink(): RecoveryLink {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (params.get('error') || params.get('error_code')) {
    return { ok: false, message: params.get('error_description') || INVALID_LINK };
  }
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken || params.get('type') !== 'recovery') {
    return { ok: false, message: INVALID_LINK };
  }
  return { ok: true, accessToken, refreshToken };
}

function readInitialLink(): RecoveryLink {
  if (!supabase) {
    return {
      ok: false,
      message: 'Password reset is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
    };
  }
  return readRecoveryLink();
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [link] = useState(readInitialLink);
  const [status, setStatus] = useState<Status>(link.ok ? 'verifying' : 'invalid');
  const [linkError, setLinkError] = useState(link.ok ? '' : link.message);
  const sessionRequest = useRef<Promise<boolean> | null>(null);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ password: false, confirm: false });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    // Remove the tokens from the address bar and browser history.
    if (window.location.hash) navigate({ hash: '' }, { replace: true });
    if (!link.ok || !supabase) return;

    let cancelled = false;
    // Kept in a ref so StrictMode's double effect run does not exchange the tokens twice.
    sessionRequest.current ??= supabase.auth
      .setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
      .then(({ error }) => !error)
      .catch(() => false);
    void sessionRequest.current.then((valid) => {
      if (cancelled) return;
      if (valid) {
        setStatus('ready');
      } else {
        setLinkError(INVALID_LINK);
        setStatus('invalid');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [link, navigate]);

  const errors = {
    password:
      password.length < MIN_PASSWORD_LENGTH
        ? `Use at least ${MIN_PASSWORD_LENGTH} characters`
        : undefined,
    confirm: !confirm ? 'Repeat the new password' : confirm !== password ? 'Passwords do not match' : undefined,
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched({ password: true, confirm: true });
    setFormError(null);
    if (errors.password || errors.confirm || !supabase) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      setStatus('success');
      toast.success('Password updated');
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : 'Could not update the password';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const backToLogin = (
    <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
      Back to sign in
    </Link>
  );

  if (status === 'verifying') {
    return (
      <AuthLayout title="Reset password" description="Checking your reset link…">
        <div className="flex justify-center py-6">
          <Spinner className="size-6 text-indigo-600" label="Checking your reset link" />
        </div>
      </AuthLayout>
    );
  }

  if (status === 'invalid') {
    return (
      <AuthLayout title="Link not valid" footer={backToLogin}>
        <div role="alert" className="flex items-start gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertIcon className="mt-0.5 size-5 shrink-0 text-red-500" />
          <p>{linkError}</p>
        </div>
        <Link
          to="/forgot-password"
          className="mt-4 flex h-10 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  if (status === 'success') {
    return (
      <AuthLayout title="Password updated">
        <div role="status" className="flex items-start gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckIcon className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <p>Your password has been changed. You can now sign in with the new password.</p>
        </div>
        <Button className="mt-4 w-full" onClick={() => navigate('/login', { replace: true })}>
          Go to login
        </Button>
      </AuthLayout>
    );
  }

  const toggle = (
    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
      aria-pressed={showPassword}
      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-indigo-600"
    >
      {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
    </button>
  );

  return (
    <AuthLayout title="Choose a new password" description="Pick a password you have not used before." footer={backToLogin}>
      {formError && <FormAlert>{formError}</FormAlert>}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          label="New password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, password: true }))}
          error={touched.password ? errors.password : undefined}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          disabled={submitting}
          trailing={toggle}
        />
        <Input
          label="Confirm new password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
          error={touched.confirm ? errors.confirm : undefined}
          disabled={submitting}
        />
        <Button type="submit" className="w-full" loading={submitting}>
          {submitting ? 'Saving…' : 'Update password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
