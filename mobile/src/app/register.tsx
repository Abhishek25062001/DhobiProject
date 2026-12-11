import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card, Field } from '@/components/field';
import { Reveal, Rise } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/context/auth';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const digits = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!name.trim() || !email.trim() || !password) return setError('Please fill in every field.');
    if (!/^\d{10}$/.test(digits)) return setError('Enter a valid ten-digit mobile number.');
    if (password.length < 6) return setError('Choose a password with at least 6 characters.');
    setSubmitting(true);
    setError(null);
    try {
      await register({ name: name.trim(), email: email.trim(), phone: digits, password });
      router.back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The account could not be created.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen stack>
      <Rise><Card>
        <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} spellCheck={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
        <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
        {!!error && <Reveal><AppText variant="small" color={Colors.danger} accessibilityLiveRegion="polite">{error}</AppText></Reveal>}
        <Button label="Create account" loading={submitting} onPress={submit} />
      </Card></Rise>
    </Screen>
  );
}
