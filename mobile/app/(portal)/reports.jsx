import React, { useState, useCallback, useEffect } from 'react';
import {
  SafeAreaView, FlatList, View, Text,
  TouchableOpacity, ActivityIndicator, StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { diagnoseApi } from '../../src/api/diagnose';
import { connectSocket } from '../../src/socket';
import { COLORS } from '../../src/theme';

export default function Reports() {
  const [sessions, setSessions] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const router = useRouter();

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await diagnoseApi.listSessions();
      setSessions(data.sessions ?? []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  // Re-fetch every time this tab comes into focus
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        setLoading(true);
        setError('');
        try {
          const { data } = await diagnoseApi.listSessions();
          if (active) setSessions(data.sessions ?? []);
        } catch (err) {
          if (active) setError(err.response?.data?.message || err.message || 'Failed to load sessions');
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => { active = false; };
    }, [])
  );

  // Live updates via Socket.io
  useEffect(() => {
    let sock;

    const onSessionUpdated = (updated) => {
      setSessions((prev) => {
        const exists = prev.find((p) => p.sessionId === updated.sessionId);
        if (exists) {
          return prev
            .map((p) => p.sessionId === updated.sessionId ? { ...p, ...updated } : p)
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        }
        return [updated, ...prev];
      });
    };

    connectSocket().then((s) => {
      if (!s) return;
      sock = s;
      sock.off('session:updated');
      sock.on('session:updated', onSessionUpdated);
      // Re-attach after reconnect
      sock.on('connect', () => {
        sock.off('session:updated');
        sock.on('session:updated', onSessionUpdated);
      });
    });

    return () => {
      sock?.off('session:updated', onSessionUpdated);
      sock?.off('connect');
    };
  }, []);

  const renderCard = useCallback(({ item }) => {
    const date = new Date(item.updatedAt).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });
    const isActive = item.status === 'active';

    return (
      <View style={styles.card}>
        {/* ── Top row: date + status badge ── */}
        <View style={styles.cardTop}>
          <View style={styles.cardLeft}>
            <Text style={styles.cardDate}>{date}</Text>
            <Text style={styles.cardMeta}>{item.messageCount} message{item.messageCount !== 1 ? 's' : ''}</Text>
          </View>
          <View style={[styles.badge, isActive ? styles.badgeActive : styles.badgeClosed]}>
            <Text style={[styles.badgeText, isActive ? styles.badgeTextActive : styles.badgeTextClosed]}>
              {item.status}
            </Text>
          </View>
        </View>

        {/* ── Bottom row: View only ── */}
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.btnView}
            onPress={() => router.push({ pathname: '/(portal)/session-detail', params: { sessionId: item.sessionId } })}
          >
            <Ionicons name="eye-outline" size={14} color={COLORS.gray700} />
            <Text style={styles.btnViewText}>View</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }, [router]);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>My Reports</Text>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} color={COLORS.primary} />
      ) : error ? (
        <View style={styles.empty}>
          <Ionicons name="alert-circle-outline" size={48} color={COLORS.red700} />
          <Text style={styles.emptyHeading}>Could not load sessions</Text>
          <Text style={styles.emptySub}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchSessions}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : sessions.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="document-text-outline" size={48} color={COLORS.gray300} />
          <Text style={styles.emptyHeading}>No sessions yet</Text>
          <Text style={styles.emptySub}>Start a diagnosis to see your history here.</Text>
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => item.sessionId}
          renderItem={renderCard}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          style={styles.flex}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen:       { flex: 1, backgroundColor: COLORS.gray50 },
  topBar:       { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.gray200 },
  topBarTitle:  { fontSize: 18, fontWeight: '700', color: COLORS.gray900 },
  loader:       { marginTop: 48 },

  flex:      { flex: 1 },
  list:      { padding: 16, paddingBottom: 32 },
  separator: { height: 10 },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  cardTop:   { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardLeft:  { flex: 1 },
  cardDate:  { fontSize: 15, fontWeight: '600', color: COLORS.gray900, marginBottom: 2 },
  cardMeta:  { fontSize: 13, color: COLORS.gray500 },

  cardActions:      { flexDirection: 'row', gap: 8 },
  btnView:          { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: COLORS.gray200, backgroundColor: COLORS.gray50 },
  btnViewText:      { fontSize: 13, fontWeight: '500', color: COLORS.gray700 },
  btnContinue:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, backgroundColor: '#0891b2' },
  btnContinueText:  { fontSize: 13, fontWeight: '600', color: '#fff' },

  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginLeft: 12,
  },
  badgeActive:       { backgroundColor: '#dcfce7' },
  badgeClosed:       { backgroundColor: COLORS.gray100 },
  badgeText:         { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  badgeTextActive:   { color: '#15803d' },
  badgeTextClosed:   { color: COLORS.gray500 },

  empty:        { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyHeading: { fontSize: 18, fontWeight: '700', color: COLORS.gray700, marginTop: 16, marginBottom: 6 },
  emptySub:     { fontSize: 14, color: COLORS.gray400, textAlign: 'center', lineHeight: 20 },
  retryBtn:     { marginTop: 16, paddingHorizontal: 24, paddingVertical: 10, backgroundColor: COLORS.primary, borderRadius: 10 },
  retryBtnText: { color: COLORS.white, fontWeight: '600', fontSize: 14 },
});
