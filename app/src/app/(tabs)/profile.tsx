import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card, Chip } from '@/components/ui';
import { deleteAccount, myProfile, updateProfile } from '@/lib/api';
import { AppHeader } from '@/components/AppHeader';
import { useSession } from '@/lib/session';
import { useProgress } from '@/lib/useProgress';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, spacing, type } from '@/lib/theme';
import type { Profile } from '@/lib/types';

const VISIBILITY: { key: Profile['visibility']; label: string; help: string }[] = [
  { key: 'private', label: 'Private', help: 'Nobody sees your progress.' },
  { key: 'friends', label: 'Friends', help: 'Only friends see your name and progress.' },
  { key: 'public', label: 'Public', help: 'Anyone with your friend code can see your name.' },
];

export default function ProfileScreen() {
  const { session } = useSession();
  const progress = useProgress();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      myProfile(session.user.id)
        .then((p) => { setProfile(p); setName(p.display_name); })
        .catch((e: Error) => Alert.alert('Could not load profile', e.message));
    }, [session]),
  );

  if (!session) {
    return (
      <View style={{ flex: 1 }}>
      <AppHeader xp={progress?.xp ?? null} />
      <View style={styles.titleWrap}>
        <Text style={type.headlineLg}>Profile</Text>
        <Text style={[type.bodyMd, { color: colors.onSurfaceVariant, marginTop: 2 }]}>Your name, privacy and account</Text>
      </View>
      <View style={styles.pad}>
        <Button title="Sign in or create an account" onPress={() => router.push('/sign-in')} />
        <Credits />
      </View>
      </View>
    );
  }

  async function save(patch: Partial<Pick<Profile, 'display_name' | 'visibility'>>) {
    if (!session || !profile) return;
    setSaving(true);
    try {
      await updateProfile(session.user.id, patch);
      setProfile({ ...profile, ...patch });
    } catch (e) {
      Alert.alert('Profile', (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account, check-ins, photos, badges and friends. It can\'t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteAccount(session!.user.id).catch((e: Error) => Alert.alert('Delete account', e.message)),
        },
      ],
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <AppHeader xp={progress?.xp ?? null} />
      <ScrollView contentContainerStyle={[styles.pad, { paddingTop: 0 }]} keyboardShouldPersistTaps="handled">
      <View style={styles.titleIn}>
          <Text style={type.headlineLg}>Profile</Text>
          <Text style={[type.bodyMd, { color: colors.onSurfaceVariant, marginTop: 2 }]}>Your name, privacy and account</Text>
        </View>
      <Card style={{ marginTop: 0 }}>
        <Text style={type.titleMd}>Display name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={30}
          placeholderTextColor={colors.outline}
          style={styles.input}
          accessibilityLabel="Display name"
        />
        <Button
          title="Save name"
          onPress={() => save({ display_name: name.trim() })}
          disabled={name.trim().length < 2 || name.trim() === profile?.display_name}
          busy={saving}
        />
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Text style={type.titleMd}>Who can see me</Text>
        <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
          {VISIBILITY.map((v) => (
            <Chip key={v.key} label={v.label} active={profile?.visibility === v.key} onPress={() => save({ visibility: v.key })} />
          ))}
        </View>
        <Text style={[type.bodyMd, styles.meta]}>{VISIBILITY.find((v) => v.key === profile?.visibility)?.help}</Text>
        <Text style={[type.bodyMd, styles.meta]}>🔒 Your live location is never shown to anyone.</Text>
      </Card>

      <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <Button title="Sign out" kind="outline" onPress={() => supabase.auth.signOut()} />
        <Button title="Delete account" kind="danger" onPress={confirmDelete} />
      </View>
      <Credits />
    </ScrollView>
    </View>
  );
}

function Credits() {
  return (
    <Text style={[type.labelSm, styles.credit]}>
      Place data: Fáilte Ireland, licensed under{' '}
      <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL('https://creativecommons.org/licenses/by/4.0/')}>
        CC BY 4.0
      </Text>
      . Always check access and opening hours before you travel.
    </Text>
  );
}

const styles = StyleSheet.create({
  titleIn: { paddingTop: spacing.sm, paddingBottom: spacing.md },
  titleWrap: { paddingHorizontal: spacing.page, paddingTop: spacing.sm, paddingBottom: spacing.md },
  pad: { padding: spacing.page, paddingBottom: spacing.section + spacing.lg },
  meta: { color: colors.onSurfaceVariant, marginTop: spacing.sm },
  input: {
    borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.default, paddingHorizontal: spacing.lg,
    minHeight: 48, fontSize: 16, fontFamily: fonts.body, marginVertical: spacing.md, backgroundColor: colors.surfaceLowest, color: colors.onSurface,
  },
  credit: { color: colors.outline, marginTop: spacing.section, textAlign: 'center' },
});
