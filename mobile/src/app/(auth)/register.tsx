import { useRef, useState } from 'react';
import { StyleSheet, Text, type TextInputInstance } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { AuthLayout } from '@/components/AuthLayout';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { ErrorBanner } from '@/components/ErrorBanner';
import { TextField } from '@/components/TextField';
import { errorMessage } from '@/lib/api';
import { PASSWORD_MIN, validateEmail, validateName, validatePassword } from '@/lib/validation';
import { colors, fontSize, fontWeight } from '@/theme';

type Field = 'name' | 'email' | 'password';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState<Record<Field, boolean>>({
    name: false,
    email: false,
    password: false,
  });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const errors: Record<Field, string | null> = {
    name: validateName(name),
    email: validateEmail(email),
    password: validatePassword(password),
  };
  const show = (f: Field) => (touched[f] || submitted ? errors[f] : null);
  const touch = (f: Field) => setTouched((t) => ({ ...t, [f]: true }));

  const onSubmit = async () => {
    setSubmitted(true);
    setApiError(null);
    if (errors.name || errors.email || errors.password) return;
    setLoading(true);
    try {
      const result = await register(name, email, password);
      // On success with a session the navigator switches to the tabs on its own.
      if (result.needsConfirmation) {
        setNeedsConfirmation(true);
        setLoading(false);
      }
    } catch (e) {
      setApiError(errorMessage(e));
      setLoading(false);
    }
  };

  const footer = (
    <Text style={styles.footerText}>
      Already have an account?{' '}
      <Link href="/login" replace style={styles.link}>
        Log in
      </Link>
    </Text>
  );

  if (needsConfirmation) {
    return (
      <AuthLayout title="Check your email" footer={footer}>
        <Banner
          tone="success"
          title="Account created"
          message={`We sent a confirmation link to ${email.trim()}. Confirm your email, then log in.`}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle="Start tracking your working time in a minute."
      footer={footer}
    >
      <ErrorBanner message={apiError} onDismiss={() => setApiError(null)} />
      <TextField
        label="Full name"
        value={name}
        onChangeText={setName}
        onBlur={() => touch('name')}
        error={show('name')}
        placeholder="Jane Doe"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        submitBehavior="submit"
        editable={!loading}
      />
      <TextField
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        onBlur={() => touch('email')}
        error={show('email')}
        placeholder="you@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
        editable={!loading}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        password
        value={password}
        onChangeText={setPassword}
        onBlur={() => touch('password')}
        error={show('password')}
        hint={`At least ${PASSWORD_MIN} characters`}
        placeholder="Choose a password"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        editable={!loading}
      />
      <Button title="Create account" onPress={onSubmit} loading={loading} size="lg" fullWidth />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontWeight: fontWeight.semibold },
  footerText: { fontSize: fontSize.sm, color: colors.textMuted },
});
