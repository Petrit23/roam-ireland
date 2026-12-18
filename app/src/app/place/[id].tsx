import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, Card, Loading, Pill } from '@/components/ui';
import { checkIn, fetchChallenges, fetchPlace, reportPlace, uploadCheckInPhoto } from '@/lib/api';
import { getFix } from '@/lib/location';
import { describeCheckIn, describeError } from '@/lib/messages';
import { useSession } from '@/lib/session';
import { categoryColor, categoryLabel, colors, radius, spacing, type } from '@/lib/theme';
import type { Challenge, Place } from '@/lib/types';

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const [place, setPlace] = useState<Place | null | undefined>(undefined);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!id) return;
    Promise.all([fetchPlace(id), fetchChallenges(id)])
      .then(([p, c]) => { setPlace(p); setChallenges(c); })
      .catch((e: Error) => Alert.alert('Could not load', e.message));
  }, [id]);
  useFocusEffect(load);

  async function run(ch: Challenge) {
    if (!session) {
      router.push('/sign-in');
      return;
    }
    setBusy(ch.id);
    try {
      const fix = await getFix();
      let photoPath: string | null = null;
      if (ch.evidence === 'gps_photo') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) throw new Error('Camera permission is needed for photo challenges.');
        const shot = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.8 });
        if (shot.canceled) return;
        photoPath = await uploadCheckInPhoto(shot.assets[0].uri, session.user.id, ch.id);
      }
      const result = await checkIn({ challengeId: ch.id, ...fix, photoPath });
      const msg = describeCheckIn(result);
      Alert.alert(msg.title, msg.body);
      load();
    } catch (e) {
      Alert.alert('Check-in', describeError((e as Error).message));
    } finally {
      setBusy(null);
    }
  }

  function report() {
    if (!session || !place) {
      router.push('/sign-in');
      return;
    }
    const send = (reason: string) =>
      reportPlace(place.id, session.user.id, reason, '')
        .then(() => Alert.alert('Thanks', 'We\'ll check this place.'))
        .catch((e: Error) => Alert.alert('Report', e.message));
    Alert.alert('Report a problem', 'What\'s wrong with this place?', [
      { text: 'Closed', onPress: () => send('closed') },
      { text: 'Unsafe', onPress: () => send('unsafe') },
      { text: 'No public access', onPress: () => send('no_access') },
      { text: 'Wrong info', onPress: () => send('wrong_info') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  if (place === undefined) return <Loading />;
  if (place === null) {
    return <View style={styles.pad}><Text style={type.bodyLg}>This place isn't available.</Text></View>;
  }

  const tone = place.category === 'coast' ? 'coastal' : 'green';
  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Stack.Screen options={{ title: '' }} />
      <View style={[styles.hero, { backgroundColor: categoryColor[place.category] }]}>
        <Text style={[type.labelMd, styles.heroLabel]}>{categoryLabel[place.category].toUpperCase()} · CO. {place.county_name.toUpperCase()}</Text>
        <Text style={[type.headlineLg, { color: colors.white }]}>{place.name}</Text>
        {place.visited && <View style={{ marginTop: spacing.md }}><Pill tone="amber" text="✓ Visited" /></View>}
      </View>
      {!!place.description && <Text style={[type.bodyLg, { marginTop: spacing.lg }]}>{place.description}</Text>}

      <Card tone="low" style={styles.notes}>
        <Text style={type.titleMd}>Before you go</Text>
        <Text style={[type.bodyMd, styles.noteText]}>
          {place.access_notes || 'Check opening hours and access on the official site before travelling.'}
        </Text>
        <Text style={[type.bodyMd, styles.noteText]}>
          {place.safety_notes || 'Obey signs and local rules. Never stop somewhere unsafe for a photo.'}
        </Text>
        {!!place.info_url && (
          <Text style={[type.labelLg, styles.link]} onPress={() => Linking.openURL(place.info_url!)}>Official info →</Text>
        )}
      </Card>

      <Text style={[type.titleLg, { marginTop: spacing.xl }]}>Challenges</Text>
      {challenges.map((ch) => (
        <Card key={ch.id} style={{ marginTop: spacing.sm }}>
          <View style={styles.chHead}>
            <Text style={[type.titleMd, { flex: 1 }]}>{ch.title}</Text>
            <Pill tone="amber" text={`+${ch.xp} XP`} />
          </View>
          <Text style={[type.bodyMd, { color: colors.onSurfaceVariant, marginTop: spacing.xs }]}>{ch.task}</Text>
          {(ch.evidence === 'gps_photo' || ch.is_weekly) && (
            <View style={styles.tags}>
              {ch.evidence === 'gps_photo' && <Pill tone="neutral" text="📷 Photo" />}
              {ch.is_weekly && <Pill tone={tone} text="Weekly" />}
            </View>
          )}
          <View style={{ marginTop: spacing.md }}>
            <Button
              title={session ? 'Check in here' : 'Sign in to check in'}
              icon={session ? '📍' : undefined}
              onPress={() => run(ch)}
              busy={busy === ch.id}
              disabled={!!busy && busy !== ch.id}
            />
          </View>
        </Card>
      ))}

      <View style={{ marginTop: spacing.xl }}>
        <Button title="Report a problem" kind="outline" onPress={report} />
      </View>
      {!!place.attribution && <Text style={[type.labelSm, styles.credit]}>{place.attribution}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.page, paddingBottom: spacing.section + spacing.lg },
  hero: { borderRadius: radius.xl, padding: spacing.xl, paddingTop: spacing.section },
  heroLabel: { color: 'rgba(255,255,255,0.85)', marginBottom: spacing.sm },
  notes: { marginTop: spacing.lg, borderLeftWidth: 4, borderLeftColor: colors.accentAmber },
  noteText: { color: colors.onSurfaceVariant, marginTop: spacing.sm },
  link: { color: colors.primary, marginTop: spacing.md },
  chHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tags: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  credit: { color: colors.outline, marginTop: spacing.xl, textAlign: 'center' },
});
