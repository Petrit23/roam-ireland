import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card, Chip } from '@/components/ui';
import { deleteAccount, myProfile, updateProfile } from '@/lib/api';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import type { Profile } from '@/lib/types';

const VISIBILITY: { key: Profile['visibility']; label: string; help: string }[] = [
  { key: 'private', label: 'Private', help: 'Nobody sees your progress.' },
  { key: 'friends', label: 'Friends', help: 'Only friends see your name and progress.' },
  { key: 'public', label: 'Public', help: 'Anyone with your friend code can see your name.' },
];

export default function ProfileScreen() {
  const { session } = useSession();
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
      <View style={styles.pad}>
        <Button title="Sign in or create an account" onPress={() => router.push('/sign-in')} />
        <Credits />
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
    <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={styles.h}>Display name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={30}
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
        <Text style={styles.h}>Who can see me</Text>
        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          {VISIBILITY.map((v) => (
            <Chip key={v.key} label={v.label} active={profile?.visibility === v.key} onPress={() => save({ visibility: v.key })} />
          ))}
        </View>
        <Text style={styles.meta}>{VISIBILITY.find((v) => v.key === profile?.visibility)?.help}</Text>
        <Text style={styles.meta}>Your live location is never shown to anyone.</Text>
      </Card>

      <View style={{ marginTop: 24, gap: 10 }}>
        <Button title="Sign out" kind="secondary" onPress={() => supabase.auth.signOut()} />
        <Button title="Delete account" kind="danger" onPress={confirmDelete} />
      </View>
      <Credits />
    </ScrollView>
  );
}

function Credits() {
  return (
    <Text style={styles.credit}>
      Place data: Fáilte Ireland, licensed under{' '}
      <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL('https://creativecommons.org/licenses/by/4.0/')}>
        CC BY 4.0
      </Text>
      . Always check access and opening hours before you travel.
    </Text>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 16, paddingBottom: 40 },
  h: { fontSize: 17, fontWeight: '800', color: colors.ink },
  meta: { color: colors.muted, marginTop: 8, fontSize: 13 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 16, marginVertical: 10, backgroundColor: colors.white },
  credit: { color: colors.muted, fontSize: 12, marginTop: 28, textAlign: 'center' },
});
