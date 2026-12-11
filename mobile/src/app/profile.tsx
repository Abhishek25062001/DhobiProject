import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { BadgeCheck, Camera, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Card, Field } from '@/components/field';
import { PressableScale, Reveal, Rise, RollingNumber } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useProfile } from '@/hooks/queries';
import { api } from '@/lib/api';
import { rupees } from '@/lib/content';
import { haptic } from '@/lib/haptics';

const PHONE_LABELS = ['Spouse', 'Home', 'Family', 'Office', 'Desk', 'Security Guard', 'Alternate'];

export default function ProfileScreen() {
  const { user, refreshUser, signOut } = useAuth();
  const profile = useProfile();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [addingPhone, setAddingPhone] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneLabel, setPhoneLabel] = useState('Spouse');
  const [phoneBusy, setPhoneBusy] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const stats = profile.data?.stats;
  const phones = user?.alternatePhones ?? [];
  const avatar = user?.profileImage?.url;

  const save = async () => {
    if (!name.trim()) return setError('Enter your name.');
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    setSaving(true);
    setError(null);
    try {
      // A blank email is left out, as on the website, so the address used to sign in is never erased by accident.
      await api('/auth/profile', { method: 'PUT', body: { name: name.trim(), ...(email.trim() ? { email: email.trim() } : {}) } });
      await refreshUser();
      haptic.success();
      router.back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your profile could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset?.base64) return;
    // Same limit as the website: photos up to 5 MB.
    if (asset.base64.length * 0.75 > 5 * 1024 * 1024) return Alert.alert('Photo too large', 'Choose a photo smaller than 5 MB.');
    setUploading(true);
    try {
      await api('/auth/profile/avatar', { method: 'POST', body: { imageBase64: `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` } });
      await refreshUser();
      haptic.success();
    } catch (reason) {
      Alert.alert('Photo not updated', reason instanceof Error ? reason.message : 'Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const addPhone = async () => {
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) return setPhoneError('Please enter a valid 10-digit phone number.');
    setPhoneBusy('new');
    setPhoneError(null);
    try {
      await api('/auth/profile/phones', { method: 'POST', body: { number: digits, label: phoneLabel } });
      await refreshUser();
      setPhone('');
      setAddingPhone(false);
    } catch (reason) {
      setPhoneError(reason instanceof Error ? reason.message : 'The number could not be added.');
    } finally {
      setPhoneBusy(null);
    }
  };

  const removePhone = (id: string, number: string) =>
    Alert.alert('Remove this number?', number, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setPhoneBusy(id);
          try {
            await api(`/auth/profile/phones/${id}`, { method: 'DELETE' });
            await refreshUser();
          } catch (reason) {
            Alert.alert('Could not remove', reason instanceof Error ? reason.message : 'Please try again.');
          } finally {
            setPhoneBusy(null);
          }
        },
      },
    ]);

  const deleteAccount = () => {
    haptic.warning();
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
  };

  return (
    <Screen stack>
      <Rise style={styles.hero}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={() => void changePhoto()} disabled={uploading} style={styles.avatarWrap}>
          {avatar ? <Image source={avatar} style={styles.avatar} contentFit="cover" transition={200} /> : <View style={[styles.avatar, styles.avatarEmpty]}><AppText style={styles.initials}>{(user?.name ?? 'I').trim().charAt(0).toUpperCase()}</AppText></View>}
          <View style={styles.camera}>{uploading ? <ActivityIndicator size="small" color={Colors.white} /> : <Camera size={15} color={Colors.white} />}</View>
        </PressableScale>
        <AppText variant="title" style={{ textAlign: 'center' }}>{user?.name || 'IndoDhobi customer'}</AppText>
        <View style={styles.verified}>
          {user?.isPhoneVerified && <BadgeCheck size={15} color={Colors.teal[600]} />}
          <AppText variant="small">{user?.phone}{user?.isPhoneVerified ? ' · verified' : ''}</AppText>
        </View>
      </Rise>

      {stats && (
        <Rise index={1} style={styles.stats}>
          <View style={styles.stat}><RollingNumber value={stats.totalOrders} style={styles.statValue} /><AppText variant="small">Orders</AppText></View>
          <View style={styles.stat}><RollingNumber value={stats.activeOrders} style={styles.statValue} /><AppText variant="small">Active</AppText></View>
          <View style={styles.stat}><AppText style={styles.statValue}>{rupees(Math.round(stats.totalSpent))}</AppText><AppText variant="small">Total spent</AppText></View>
        </Rise>
      )}

      <Rise index={2}>
        <Card title="Your details">
          <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} spellCheck={false} keyboardType="email-address" autoComplete="email" />
          <Field label="Mobile number" value={user?.phone ?? ''} editable={false} style={{ color: Colors.textMuted }} hint="Your mobile number is your sign-in identity and cannot be changed here." />
          {!!error && <Reveal><AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText></Reveal>}
          <Button label="Save changes" loading={saving} onPress={save} />
        </Card>
      </Rise>

      <Rise index={3}>
        <Card title="Alternate phone numbers">
          <AppText variant="small">Numbers our rider can also call at pickup or delivery.</AppText>
          {phones.map(item => (
            <View key={item._id} style={styles.phone}>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{item.number}</AppText>
                <AppText variant="small">{item.label || 'Alternate'}</AppText>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.number}`} disabled={phoneBusy === item._id} onPress={() => removePhone(item._id, item.number)} hitSlop={10}>
                {phoneBusy === item._id ? <ActivityIndicator size="small" color={Colors.danger} /> : <Trash2 size={18} color={Colors.danger} />}
              </Pressable>
            </View>
          ))}
          {addingPhone ? (
            <Reveal style={{ gap: Spacing.md }}>
              <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={14} />
              <Chips wrap value={phoneLabel} onChange={setPhoneLabel} options={PHONE_LABELS.map(label => ({ value: label, label }))} />
              {!!phoneError && <AppText variant="small" color={Colors.danger}>{phoneError}</AppText>}
              <Button label="Add number" loading={phoneBusy === 'new'} onPress={addPhone} />
              <Button label="Cancel" variant="secondary" onPress={() => { setAddingPhone(false); setPhoneError(null); }} />
            </Reveal>
          ) : (
            <Button label="Add a number" variant="secondary" onPress={() => setAddingPhone(true)} />
          )}
        </Card>
      </Rise>

      <Rise index={4}>
        <Card title="Delete account">
          <AppText variant="small">Permanently erase your profile and saved data. Orders in progress must be delivered or cancelled first.</AppText>
          <Pressable accessibilityRole="link" onPress={() => router.push('/legal/privacy')} hitSlop={8}><AppText variant="bodyStrong" color={Colors.brand}>Read the privacy policy →</AppText></Pressable>
          <Button label="Delete my account" variant="danger" loading={deleting} onPress={deleteAccount} />
        </Card>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.sm },
  avatarWrap: { width: 96, height: 96 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: Colors.slate[100] },
  avatarEmpty: { backgroundColor: Colors.primary[100], alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: Fonts.display, fontSize: 38, lineHeight: 46, color: Colors.brand },
  camera: { position: 'absolute', right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.brand, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Colors.background },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stats: { flexDirection: 'row', gap: Spacing.md },
  stat: { flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, paddingVertical: Spacing.md, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: Fonts.display, fontSize: 20, lineHeight: 26, color: Colors.slate[900] },
  phone: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md },
});
