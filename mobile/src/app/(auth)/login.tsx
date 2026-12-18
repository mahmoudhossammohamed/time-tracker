import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { AuthLayout } from '@/components/AuthLayout';
import { Button } from '@/components/Button';
import { ErrorBanner } from '@/components/ErrorBanner';
import { TextField } from '@/components/TextField';
import { errorMessage } from '@/lib/api';
import { validateEmail, validatePassword } from '@/lib/validation';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

type Field = 'email' | 'password';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState<Record<Field, boolean>>({ email: false, password: false });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const errors: Record<Field, string | null> = {
    email: validateEmail(email),
    password: validatePassword(password),
  };
  const show = (f: Field) => (touched[f] || submitted ? errors[f] : null);
  const touch = (f: Field) => setTouched((t) => ({ ...t, [f]: true }));

  const onSubmit = async () => {
    setSubmitted(true);
    setApiError(null);
    if (errors.email || errors.password) return;
    setLoading(true);
    try {
      await login(email, password);
    } catch (e) {
      setApiError(errorMessage(e));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to clock in, take breaks and see your shifts."
      footer={
        <Text style={styles.footerText}>
          New here?{' '}
          <Link href="/register" replace style={styles.link}>
            Create an account
          </Link>
        </Text>
      }
    >
      <ErrorBanner message={apiError} onDismiss={() => setApiError(null)} />
      <TextField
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
      <View style={styles.passwordBlock}>
        <TextField
          ref={passwordRef}
          label="Password"
          password
          value={password}
          onChangeText={setPassword}
          onBlur={() => touch('password')}
          error={show('password')}
          placeholder="Your password"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
          editable={!loading}
        />
        <Link href="/forgot-password" style={[styles.link, styles.forgot]}>
          Forgot password?
        </Link>
      </View>
      <Button title="Log in" onPress={onSubmit} loading={loading} size="lg" fullWidth />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  passwordBlock: { gap: spacing.sm },
  forgot: { alignSelf: 'flex-end', fontSize: fontSize.sm },
  link: { color: colors.primary, fontWeight: fontWeight.semibold },
  footerText: { fontSize: fontSize.sm, color: colors.textMuted },
});
