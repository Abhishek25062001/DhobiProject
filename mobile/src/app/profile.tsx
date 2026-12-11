import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card, Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';

export default function ProfileScreen() {
  const { user, refreshUser, signOut } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const save = async () => {
    if (!name.trim()) return setError('Enter your name.');
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    setSaving(true);
    setError(null);
    try {
      await api('/auth/profile', { method: 'PUT', body: { name: name.trim(), email: email.trim() } });
      await refreshUser();
      router.back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your profile could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'Your profile, saved addresses, basket and notifications will be erased. This cannot be undone. Past orders are kept for tax records, as our privacy policy explains.',
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await api('/auth/account', { method: 'DELETE', body: { confirm: 'DELETE' } });
              await signOut();
              router.dismissAll();
            } catch (reason) {
              Alert.alert('Account not deleted', reason instanceof Error ? reason.message : 'Please try again.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );

  return (
    <Screen stack>
      <Card title="Your details">
        <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} spellCheck={false} keyboardType="email-address" autoComplete="email" />
        <Field label="Mobile number" value={user?.phone ?? ''} editable={false} style={{ color: Colors.textMuted }} />
        <AppText variant="small">Your mobile number is your sign-in identity and cannot be changed here.</AppText>
        {!!error && <AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText>}
        <Button label="Save changes" loading={saving} onPress={save} />
      </Card>

      <Card title="Delete account">
        <AppText variant="small">Permanently erase your profile and saved data. Orders in progress must be delivered or cancelled first.</AppText>
        <Button label="Delete my account" variant="secondary" loading={deleting} onPress={deleteAccount} />
      </Card>
    </Screen>
  );
}
