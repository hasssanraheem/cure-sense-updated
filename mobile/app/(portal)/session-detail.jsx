import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  SafeAreaView, View, Text, ScrollView,
  TouchableOpacity, ActivityIndicator, StyleSheet,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { diagnoseApi } from '../../src/api/diagnose';
import { COLORS } from '../../src/theme';

export default function SessionDetail() {
  const { sessionId } = useLocalSearchParams();
  const router        = useRouter();
  const scrollRef     = useRef(null);

  const [messages, setMessages] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');

  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      try {
        const { data } = await diagnoseApi.getSession(sessionId);
        setMessages(data.session.messages ?? []);
      } catch {
        setError('Could not load session. Please try again.');
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId]);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
  }, []);

  useEffect(() => {
    if (messages.length) scrollToBottom();
  }, [messages.length, scrollToBottom]);

  return (
    <SafeAreaView style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.navigate('/(portal)/reports')} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.gray900} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Session Details</Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} color={COLORS.primary} />
      ) : error ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
        >
          {messages.map((msg, i) => {
            const isPatient = msg.role === 'patient';
            return (
              <View
                key={msg._id ?? i}
                style={[styles.bubbleRow, isPatient ? styles.rowRight : styles.rowLeft]}
              >
                <View style={[styles.bubble, isPatient ? styles.patientBubble : styles.assistantBubble]}>
                  <Text style={isPatient ? styles.patientText : styles.assistantText}>
                    {msg.content}
                  </Text>
                  {msg.timestamp ? (
                    <Text style={[styles.timestamp, isPatient ? styles.timestampLight : styles.timestampDark]}>
                      {new Date(msg.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  flex:   { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  backBtn:     { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.gray900 },

  loader:    { marginTop: 48 },
  errorWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  errorText: { fontSize: 14, color: COLORS.red700, textAlign: 'center' },

  scrollContent: { padding: 16, gap: 8 },

  bubbleRow: { flexDirection: 'row' },
  rowRight:  { justifyContent: 'flex-end' },
  rowLeft:   { justifyContent: 'flex-start' },

  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  patientBubble:   { backgroundColor: '#0891b2', borderBottomRightRadius: 4 },
  assistantBubble: { backgroundColor: COLORS.gray200, borderBottomLeftRadius: 4 },
  patientText:     { color: '#fff', fontSize: 15, lineHeight: 21 },
  assistantText:   { color: '#1e293b', fontSize: 15, lineHeight: 21 },

  timestamp:      { fontSize: 10, marginTop: 4 },
  timestampLight: { color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  timestampDark:  { color: COLORS.gray400 },
});
