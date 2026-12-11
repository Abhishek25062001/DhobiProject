import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { LoadingState, Screen } from '@/components/screen';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useNotifications, usePublicConfig } from '@/hooks/queries';

function SignInForm() {
  const { signInWithPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signInWithPassword(email.trim(), password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      <AppText variant="heading">Sign in</AppText>
      <AppText variant="small">Use the email and password for your IndoDhobi account.</AppText>
      {/* fontSize 16 keeps iOS from zooming the field, matching the website fix. */}
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={Colors.slate[400]}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        value={email}
        onChangeText={setEmail}
        returnKeyType="next"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={Colors.slate[400]}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {!!error && <AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText>}
      <Button label="Sign in" loading={submitting} onPress={submit} />
      <Button label="Create account" variant="secondary" onPress={() => router.push('/register')} />
    </View>
  );
}

export default function AccountScreen() {
  const { status, user, signOut } = useAuth();
  const config = usePublicConfig();
  const notifications = useNotifications();
  const unread = notifications.data?.unread ?? 0;

  return (
    <Screen>
      <View style={{ gap: Spacing.xs }}>
        <AppText variant="eyebrow">Account</AppText>
        <AppText variant="title">{status === 'signedIn' ? `Hello, ${user?.name?.split(' ')[0] || 'there'}` : 'Welcome'}</AppText>
      </View>

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'signedOut' ? (
        <SignInForm />
      ) : (
        <View style={styles.card}>
          <AppText variant="heading">{user?.name || 'IndoDhobi customer'}</AppText>
          {!!user?.phone && <AppText variant="small">{user.phone}</AppText>}
          {!!user?.email && <AppText variant="small">{user.email}</AppText>}
          <Button label={unread > 0 ? `Notifications (${unread} new)` : 'Notifications'} variant="secondary" onPress={() => router.push('/notifications')} />
          <Button label="Edit profile" variant="secondary" onPress={() => router.push('/profile')} />
          <Button label={`Saved addresses (${user?.addresses?.length ?? 0})`} variant="secondary" onPress={() => router.push('/addresses')} />
          <Button label="Sign out" variant="secondary" onPress={() => void signOut()} />
        </View>
      )}

      {config.data && (
        <View style={styles.card}>
          <AppText variant="heading">Need help?</AppText>
          <AppText variant="small">{config.data.supportHours}</AppText>
          <Button label={`Call ${config.data.supportPhone}`} variant="secondary" onPress={() => void Linking.openURL(`tel:${config.data.supportPhone.replace(/\s+/g, '')}`)} />
          <Button label={config.data.supportEmail} variant="secondary" onPress={() => void Linking.openURL(`mailto:${config.data.supportEmail}`)} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md, ...Shadow.card },
  input: { height: 50, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.lg, fontFamily: Fonts.regular, fontSize: 16, color: Colors.text, backgroundColor: Colors.slate[50] },
});
