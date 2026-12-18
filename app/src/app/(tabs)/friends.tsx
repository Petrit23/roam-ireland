import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card, Pill, SectionTitle } from '@/components/ui';
import { addFriend, incomingRequests, leaderboard, myProfile, respondToRequest } from '@/lib/api';
import { describeError } from '@/lib/messages';
import { useSession } from '@/lib/session';
import { colors, fonts, formatXp, radius, spacing, type } from '@/lib/theme';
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
        <Text style={type.bodyLg}>Sign in to add friends and compare progress.</Text>
        <View style={{ marginTop: spacing.lg }}><Button title="Sign in" onPress={() => router.push('/sign-in')} /></View>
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
      <Card tone="primary">
        <Text style={[type.labelMd, { color: colors.onPrimaryContainer }]}>YOUR FRIEND CODE</Text>
        <Text selectable style={styles.code}>{myCode || '…'}</Text>
        <Text style={[type.bodyMd, { color: colors.onPrimaryContainer }]}>Share it so friends can add you.</Text>
      </Card>

      <Card style={{ marginTop: spacing.md }}>
        <Text style={type.titleMd}>Add a friend</Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="Friend code"
          placeholderTextColor={colors.outline}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel="Friend code"
        />
        <Button title="Add friend" onPress={add} busy={busy} />
      </Card>

      {requests.length > 0 && (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={type.titleMd}>Friend requests</Text>
          {requests.map((r) => (
            <View key={r.requester} style={styles.reqRow}>
              <Text style={[type.bodyLg, { flex: 1 }]}>{r.display_name}</Text>
              <View style={{ width: 104 }}><Button title="Accept" onPress={() => respond(r.requester, true)} /></View>
              <View style={{ width: spacing.sm }} />
              <View style={{ width: 104 }}><Button title="Decline" kind="outline" onPress={() => respond(r.requester, false)} /></View>
            </View>
          ))}
        </Card>
      )}

      <SectionTitle>Leaderboard</SectionTitle>
      {rows.map((r, i) => (
        <Card key={r.user_id} style={[styles.lbRow, r.is_me && { borderColor: colors.primary, borderWidth: 2 }]}>
          <View style={[styles.rank, i === 0 && { backgroundColor: colors.secondaryContainer }]}>
            <Text style={[type.mono, { color: i === 0 ? colors.onSecondaryContainer : colors.onSurface }]}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={type.titleMd}>{r.display_name}{r.is_me ? ' (you)' : ''}</Text>
            <Text style={[type.bodyMd, { color: colors.onSurfaceVariant }]}>
              Level {r.level} · {r.counties} / 32 counties · {r.places} places
            </Text>
          </View>
          <Pill tone="amber" text={formatXp(Number(r.xp))} />
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.page, paddingBottom: spacing.section + spacing.lg },
  code: { fontFamily: fonts.mono, fontSize: 30, lineHeight: 38, letterSpacing: 4, color: colors.white, marginVertical: spacing.sm },
  input: {
    borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.default, paddingHorizontal: spacing.lg,
    minHeight: 48, fontSize: 16, fontFamily: fonts.mono, marginVertical: spacing.md, backgroundColor: colors.surfaceLowest, color: colors.onSurface,
  },
  reqRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  lbRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  rank: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
});
