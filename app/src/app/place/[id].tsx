import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, Card, Loading } from '@/components/ui';
import { checkIn, fetchChallenges, fetchPlace, reportPlace, uploadCheckInPhoto } from '@/lib/api';
import { getFix } from '@/lib/location';
import { describeCheckIn, describeError } from '@/lib/messages';
import { useSession } from '@/lib/session';
import { categoryLabel, colors } from '@/lib/theme';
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
    return <View style={styles.pad}><Text>This place isn't available.</Text></View>;
  }

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Stack.Screen options={{ title: place.name }} />
      <Text style={styles.title}>{place.visited ? '✓ ' : ''}{place.name}</Text>
      <Text style={styles.meta}>{categoryLabel[place.category]} · Co. {place.county_name}</Text>
      {!!place.description && <Text style={styles.body}>{place.description}</Text>}

      <Card style={styles.notes}>
        <Text style={styles.h}>Before you go</Text>
        <Text style={styles.body}>
          {place.access_notes || 'Check opening hours and access on the official site before travelling.'}
        </Text>
        <Text style={[styles.body, { marginTop: 6 }]}>
          {place.safety_notes || 'Obey signs and local rules. Never stop somewhere unsafe for a photo.'}
        </Text>
        {!!place.info_url && (
          <Text style={styles.link} onPress={() => Linking.openURL(place.info_url!)}>Official info ›</Text>
        )}
      </Card>

      <Text style={[styles.h, { marginTop: 18 }]}>Challenges</Text>
      {challenges.map((ch) => (
        <Card key={ch.id} style={{ marginTop: 8 }}>
          <Text style={styles.chTitle}>{ch.title}</Text>
          <Text style={styles.body}>{ch.task}</Text>
          <Text style={styles.meta}>
            {ch.xp} XP{ch.evidence === 'gps_photo' ? ' · photo needed' : ''}{ch.is_weekly ? ' · weekly' : ''}
          </Text>
          <View style={{ marginTop: 10 }}>
            <Button
              title={session ? 'Check in here' : 'Sign in to check in'}
              onPress={() => run(ch)}
              busy={busy === ch.id}
              disabled={!!busy && busy !== ch.id}
            />
          </View>
        </Card>
      ))}

      <View style={{ marginTop: 24 }}>
        <Button title="Report a problem" kind="secondary" onPress={report} />
      </View>
      {!!place.attribution && <Text style={styles.credit}>{place.attribution}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '800', color: colors.green },
  meta: { color: colors.muted, marginTop: 4 },
  body: { color: colors.ink, fontSize: 15, lineHeight: 21, marginTop: 6 },
  notes: { marginTop: 14, backgroundColor: '#FFF8E8', borderColor: colors.amber },
  h: { fontSize: 17, fontWeight: '800', color: colors.ink },
  chTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  link: { color: colors.green, fontWeight: '700', marginTop: 10 },
  credit: { color: colors.muted, fontSize: 12, marginTop: 20, textAlign: 'center' },
});
