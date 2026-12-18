import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { AuthLayout } from '@/components/AuthLayout';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { ErrorBanner } from '@/components/ErrorBanner';
import { TextField } from '@/components/TextField';
import { errorMessage } from '@/lib/api';
import { validateEmail } from '@/lib/validation';
import { colors, fontSize, fontWeight } from '@/theme';

export default function ForgotPasswordScreen() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const emailError = validateEmail(email);

  const onSubmit = async () => {
    setSubmitted(true);
    setApiError(null);
    setSuccess(null);
    if (emailError) return;
    setLoading(true);
    try {
      setSuccess(await forgotPassword(email));
    } catch (e) {
      setApiError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Enter your email and we will send you a link to choose a new password."
      footer={
        <Text style={styles.footerText}>
          Remembered it?{' '}
          <Link href="/login" replace style={styles.link}>
            Back to log in
          </Link>
        </Text>
      }
    >
      <ErrorBanner message={apiError} onDismiss={() => setApiError(null)} />
      {success ? <Banner tone="success" title="Check your inbox" message={success} /> : null}
      <TextField
        label="Email"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          setSuccess(null);
        }}
        onBlur={() => setTouched(true)}
        error={touched || submitted ? emailError : null}
        placeholder="you@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={onSubmit}
        editable={!loading}
      />
      <Button
        title={success ? 'Send again' : 'Send reset link'}
        onPress={onSubmit}
        loading={loading}
        size="lg"
        fullWidth
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontWeight: fontWeight.semibold },
  footerText: { fontSize: fontSize.sm, color: colors.textMuted },
});
