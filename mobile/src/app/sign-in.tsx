import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card, Field } from '@/components/field';
import { Reveal, Rise } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { haptic } from '@/lib/haptics';

// Opened from wherever sign-in is needed (checkout, orders, account) and closes back to that place.
export default function SignInScreen() {
  const { signInWithPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signInWithPassword(email.trim(), password);
      haptic.success();
      router.back();
    } catch (reason) {
      haptic.warning();
      setError(reason instanceof Error ? reason.message : 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen stack>
      <Rise>
        <Card title="Welcome back">
          <AppText variant="small">Use the email and password for your IndoDhobi account.</AppText>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} spellCheck={false} autoComplete="email" keyboardType="email-address" textContentType="username" returnKeyType="next" onSubmitEditing={() => passwordField.current?.focus()} />
          <Field ref={passwordField} label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
          {!!error && <Reveal><AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText></Reveal>}
          <Button label="Sign in" loading={submitting} onPress={submit} />
          <Button label="Create account" variant="secondary" onPress={() => router.replace('/register')} />
        </Card>
      </Rise>
    </Screen>
  );
}
