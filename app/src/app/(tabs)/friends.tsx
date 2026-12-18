import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card } from '@/components/ui';
import { addFriend, incomingRequests, leaderboard, myProfile, respondToRequest } from '@/lib/api';
import { describeError } from '@/lib/messages';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';
import type { LeaderboardRow } from '@/lib/types';

export default function Friends() {
  const { session } = useSession();
  const [code, setCode] = useState('');
  const [myCode, setMyCode] = useState('');
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [requests, setRequests] = useState<{ requester: string; display_name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!session) return;
    Promise.all([myProfile(session.user.id), leaderboard(), incomingRequests()])
      .then(([p, lb, rq]) => { setMyCode(p.friend_code); setRows(lb); setRequests(rq); })
      .catch((e: Error) => Alert.alert('Could not load friends', e.message));
  }, [session]);
  useFocusEffect(load);

  if (!session) {
    return (
      <View style={styles.pad}>
        <Text style={styles.body}>Sign in to add friends and compare progress.</Text>
        <View style={{ marginTop: 16 }}><Button title="Sign in" onPress={() => router.push('/sign-in')} /></View>
      </View>
    );
  }

  async function add() {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const r = await addFriend(code.trim());
      Alert.alert('Friends', r === 'accepted' ? 'You\'re now friends!' : r === 'requested' ? 'Request sent.' : 'Already connected or pending.');
      setCode('');
      load();
    } catch (e) {
      Alert.alert('Friends', describeError((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  async function respond(requester: string, accept: boolean) {
    try {
      await respondToRequest(requester, accept);
      load();
    } catch (e) {
      Alert.alert('Friends', describeError((e as Error).message));
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={styles.h}>Your friend code</Text>
        <Text selectable style={styles.code}>{myCode || '…'}</Text>
        <Text style={styles.meta}>Share it so friends can add you.</Text>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Text style={styles.h}>Add a friend</Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="Friend code"
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel="Friend code"
        />
        <Button title="Add" onPress={add} busy={busy} />
      </Card>

      {requests.length > 0 && (
        <Card style={{ marginTop: 12 }}>
          <Text style={styles.h}>Friend requests</Text>
          {requests.map((r) => (
            <View key={r.requester} style={styles.reqRow}>
              <Text style={[styles.body, { flex: 1 }]}>{r.display_name}</Text>
              <View style={{ width: 96 }}><Button title="Accept" onPress={() => respond(r.requester, true)} /></View>
              <View style={{ width: 8 }} />
              <View style={{ width: 96 }}><Button title="Decline" kind="secondary" onPress={() => respond(r.requester, false)} /></View>
            </View>
          ))}
        </Card>
      )}

      <Text style={[styles.h, { marginTop: 20 }]}>Leaderboard</Text>
      {rows.map((r, i) => (
        <Card key={r.user_id} style={[{ marginTop: 8 }, r.is_me ? { borderColor: colors.green, borderWidth: 2 } : {}]}>
          <Text style={styles.body}>
            <Text style={{ fontWeight: '800' }}>#{i + 1} {r.display_name}{r.is_me ? ' (you)' : ''}</Text>
          </Text>
          <Text style={styles.meta}>Level {r.level} · {r.xp} XP · {r.places} places · {r.counties} counties</Text>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 16, paddingBottom: 40 },
  h: { fontSize: 17, fontWeight: '800', color: colors.ink },
  body: { fontSize: 15, color: colors.ink },
  meta: { color: colors.muted, marginTop: 4, fontSize: 13 },
  code: { fontSize: 28, fontWeight: '800', letterSpacing: 3, color: colors.green, marginTop: 6 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 16, marginVertical: 10, backgroundColor: colors.white },
  reqRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
});
