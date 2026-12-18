import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MailIcon } from '../components/icons';
import { AuthLayout, FormAlert } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { api, errorMessage } from '../lib/api';
import { validateEmail } from '../lib/validation';

const NEUTRAL_MESSAGE = 'If an account exists for this email, a reset link has been sent.';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const emailError = validateEmail(email);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    setFormError(null);
    if (emailError) return;

    setSubmitting(true);
    try {
      await api('/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
        auth: false,
      });
      setSent(true);
    } catch (err) {
      setFormError(errorMessage(err, 'Could not send the reset link'));
    } finally {
      setSubmitting(false);
    }
  };

  const backToLogin = (
    <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
      Back to sign in
    </Link>
  );

  if (sent) {
    return (
      <AuthLayout title="Check your email" footer={backToLogin}>
        <div className="flex items-start gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <MailIcon className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <p role="status">{NEUTRAL_MESSAGE}</p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      description="Enter your email and we will send you a link to reset it."
      footer={backToLogin}
    >
      {formError && <FormAlert>{formError}</FormAlert>}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTouched(true)}
          error={touched ? emailError : undefined}
          placeholder="admin@company.com"
          disabled={submitting}
        />
        <Button type="submit" className="w-full" loading={submitting}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
