import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { Button, Chip } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, spacing, type } from '@/lib/theme';

export default function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        router.back();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() } }, // read by handle_new_user()
        });
        if (error) throw error;
        if (!data.session) {
          // happens if "Confirm email" is still on in Supabase
          Alert.alert('Check your email', 'Confirm your address, then sign in.');
          setMode('in');
        } else {
          router.back();
        }
      }
    } catch (e) {
      Alert.alert(mode === 'in' ? 'Sign in' : 'Create account', (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const valid = /\S+@\S+\.\S+/.test(email) && password.length >= 8 && (mode === 'in' || name.trim().length >= 2);

  return (
    <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
      <Text style={[type.displayLg, { color: colors.primary }]}>Roam Ireland</Text>
      <Text style={[type.bodyLg, { color: colors.onSurfaceVariant, marginTop: spacing.xs }]}>
        Turn days out into adventures worth collecting.
      </Text>
      <ScrollView horizontal style={{ marginVertical: spacing.xl }}>
        <Chip label="Sign in" active={mode === 'in'} onPress={() => setMode('in')} />
        <Chip label="Create account" active={mode === 'up'} onPress={() => setMode('up')} />
      </ScrollView>
      {mode === 'up' && (
        <TextInput value={name} onChangeText={setName} placeholder="Display name" maxLength={30} placeholderTextColor={colors.outline}
          style={styles.input} accessibilityLabel="Display name" />
      )}
      <TextInput value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" placeholderTextColor={colors.outline}
        keyboardType="email-address" autoComplete="email" style={styles.input} accessibilityLabel="Email" />
      <TextInput value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" placeholderTextColor={colors.outline}
        secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
        style={styles.input} accessibilityLabel="Password" />
      <Button title={mode === 'in' ? 'Sign in' : 'Create account'} onPress={submit} disabled={!valid} busy={busy} />
      <Text style={[type.labelMd, styles.small]}>
        We only use your location when you tap Check in, and never show it to other players.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.xl },
  input: {
    borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.default, paddingHorizontal: spacing.lg,
    minHeight: 52, fontSize: 16, fontFamily: fonts.body, marginBottom: spacing.md, backgroundColor: colors.surfaceLowest, color: colors.onSurface,
  },
  small: { color: colors.onSurfaceVariant, marginTop: spacing.lg, textAlign: 'center' },
});
