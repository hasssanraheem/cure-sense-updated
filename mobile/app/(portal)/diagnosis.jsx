import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  SafeAreaView, View, Text, ScrollView, TextInput,
  TouchableOpacity, StyleSheet, KeyboardAvoidingView,
  Platform, ActivityIndicator, Alert, Modal, FlatList,
  TouchableWithoutFeedback,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import VoiceRecorder from '../../src/components/VoiceRecorder';
import { diagnoseApi } from '../../src/api/diagnose';
import { COLORS } from '../../src/theme';
import { consumePendingSymptomText } from '../../src/bodySymptomState';


export default function DiagnoseScreen() {
  const { sessionId: paramSessionId } = useLocalSearchParams();
  const router = useRouter();

  const [messages,     setMessages]     = useState([]);
  const [sessionId,    setSessionId]    = useState(null);
  const [input,        setInput]        = useState('');
  const [sending,      setSending]      = useState(false);
  const [loading,      setLoading]      = useState(true);
  const [showVoice,    setShowVoice]    = useState(false);
  const [showMenu,     setShowMenu]     = useState(false);
  const [showHistory,  setShowHistory]  = useState(false);
  const [histSessions, setHistSessions] = useState([]);
  const [histLoading,  setHistLoading]  = useState(false);

  const scrollRef      = useRef(null);
  // Guards against the router.replace (that clears the back stack) triggering
  // a second effect run that would overwrite the session we just loaded.
  const skipDefaultRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (paramSessionId) {
          // Came from Reports via router.push — load the requested session …
          const { data: sd } = await diagnoseApi.getSession(paramSessionId);
          if (!cancelled) {
            setSessionId(sd.session.sessionId);
            setMessages(sd.session.messages);
          }
          // … then replace the route so the back button no longer goes to Reports.
          skipDefaultRef.current = true;
          router.replace({ pathname: '/(portal)/diagnosis' });

        } else if (skipDefaultRef.current) {
          // This run was triggered by the replace above — skip the default load.
          skipDefaultRef.current = false;

        } else {
          // Normal mount — always start fresh; previous chats accessible via the menu
        }
      } catch {
        // no session yet — start fresh on first message
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [paramSessionId]);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);

  useEffect(() => {
    if (messages.length) scrollToBottom();
  }, [messages.length, scrollToBottom]);

  // Pick up symptom text returned from PointOnBody screen
  useFocusEffect(useCallback(() => {
    const text = consumePendingSymptomText();
    if (text) setInput(text);
  }, []));

  const newChat = useCallback(() => {
    Alert.alert(
      'Start a new chat?',
      'Your current conversation will be saved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => {
            setSessionId(null);
            setMessages([]);
          },
        },
      ],
    );
  }, []);

  const openHistory = useCallback(async () => {
    setShowHistory(true);
    setHistLoading(true);
    try {
      const { data } = await diagnoseApi.listSessions();
      setHistSessions(data.sessions ?? []);
    } catch {
      setHistSessions([]);
    } finally {
      setHistLoading(false);
    }
  }, []);

  const loadSession = useCallback(async (sid) => {
    setShowHistory(false);
    setLoading(true);
    try {
      const { data: sd } = await diagnoseApi.getSession(sid);
      setSessionId(sd.session.sessionId);
      setMessages(sd.session.messages);
    } catch {
      // silent — keep current state
    } finally {
      setLoading(false);
    }
  }, []);

  const renderHistCard = useCallback(({ item }) => {
    const date = new Date(item.updatedAt).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });
    const isActive = item.status === 'active';
    return (
      <View style={styles.histCard}>
        <View style={styles.histCardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.histCardDate}>{date}</Text>
            <Text style={styles.histCardMeta}>{item.messageCount} message{item.messageCount !== 1 ? 's' : ''}</Text>
          </View>
          <View style={[styles.histBadge, isActive ? styles.histBadgeActive : styles.histBadgeClosed]}>
            <Text style={[styles.histBadgeText, isActive ? styles.histBadgeTextActive : styles.histBadgeTextClosed]}>
              {item.status}
            </Text>
          </View>
        </View>
        <View style={styles.histCardActions}>
          {isActive && (
            <TouchableOpacity style={styles.btnContinue} onPress={() => loadSession(item.sessionId)}>
              <Ionicons name="chatbubble-outline" size={14} color="#fff" />
              <Text style={styles.btnContinueText}>Continue</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }, [router, loadSession]);

  const send = useCallback(async () => {
    const content = input.trim();
    if (!content || sending) return;

    setInput('');
    setSending(true);

    const oid = Date.now();
    const optPatient   = { _id: `opt-p-${oid}`,  role: 'patient',   content, timestamp: new Date() };
    const optAssistant = { _id: `opt-a-${oid}`,  role: 'assistant', content: '…', timestamp: new Date(), pending: true };

    setMessages(prev => [...prev, optPatient, optAssistant]);

    try {
      const { data } = await diagnoseApi.sendMessage(content, sessionId);
      setSessionId(data.sessionId);
      setMessages(prev => [
        ...prev.filter(m => m._id !== `opt-p-${oid}` && m._id !== `opt-a-${oid}`),
        ...data.messages,
      ]);
    } catch {
      setMessages(prev => prev.filter(
        m => m._id !== `opt-p-${oid}` && m._id !== `opt-a-${oid}`,
      ));
    } finally {
      setSending(false);
    }
  }, [input, sending, sessionId]);

  return (
    <SafeAreaView style={styles.container}>
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Diagnose</Text>
        <TouchableOpacity style={styles.menuBtn} onPress={() => setShowMenu(true)}>
          <Ionicons name="ellipsis-vertical" size={20} color={COLORS.gray700} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={90}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Chat bubbles ─────────────────────────────────────────────── */}
          {loading ? (
            <ActivityIndicator style={styles.loader} color={COLORS.primary} />
          ) : messages.length > 0 ? (
            <View style={styles.chatContainer}>
              {messages.map((msg, i) => (
                <View
                  key={msg._id ?? i}
                  style={[
                    styles.bubbleRow,
                    msg.role === 'patient' ? styles.rowRight : styles.rowLeft,
                  ]}
                >
                  <View style={[
                    styles.bubble,
                    msg.role === 'patient' ? styles.patientBubble : styles.assistantBubble,
                  ]}>
                    {msg.pending
                      ? <ActivityIndicator size="small" color={COLORS.gray500} />
                      : <Text style={msg.role === 'patient' ? styles.patientText : styles.assistantText}>
                          {msg.content}
                        </Text>
                    }
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="chatbubble-ellipses-outline" size={48} color={COLORS.gray300} />
              <Text style={styles.emptyText}>Describe your symptoms</Text>
              <Text style={styles.emptyHint}>Type below or tap the mic to record in Urdu</Text>
            </View>
          )}
        </ScrollView>

        {/* ── Voice recorder panel (shown above input row) ─────────────── */}
        {showVoice && (
          <View style={styles.voicePanel}>
            <VoiceRecorder
              onTranscriptionComplete={(text) => {
                setInput(text);
                setShowVoice(false);
              }}
              maxDuration={60}
            />
          </View>
        )}

        {/* ── Point on Body toolbar ────────────────────────────────────── */}
        <View style={styles.toolbarRow}>
          <TouchableOpacity
            style={styles.bodyBtn}
            onPress={() => router.push('/(portal)/point-on-body')}
          >
            <Ionicons name="body-outline" size={16} color="#0891b2" />
            <Text style={styles.bodyBtnText}>Point on Body</Text>
          </TouchableOpacity>
        </View>

        {/* ── Pinned input row ─────────────────────────────────────────── */}
        <View style={styles.inputRow}>
          <TouchableOpacity
            style={[styles.micBtn, showVoice && styles.micBtnActive]}
            onPress={() => setShowVoice(v => !v)}
          >
            <Ionicons name="mic" size={20} color={showVoice ? '#0891b2' : COLORS.gray400} />
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Describe your symptoms…"
            placeholderTextColor={COLORS.gray400}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
            onPress={send}
            disabled={!input.trim() || sending}
          >
            {sending
              ? <ActivityIndicator size="small" color={COLORS.white} />
              : <Ionicons name="send" size={18} color={COLORS.white} />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* ── Options dropdown modal ────────────────────────────────────────── */}
      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <TouchableWithoutFeedback onPress={() => setShowMenu(false)}>
          <View style={styles.menuOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.menuDropdown}>
                <TouchableOpacity style={styles.menuItem} onPress={() => { setShowMenu(false); newChat(); }}>
                  <Ionicons name="add-circle-outline" size={18} color={COLORS.gray700} />
                  <Text style={styles.menuItemText}>New Chat</Text>
                </TouchableOpacity>
                <View style={styles.menuDivider} />
                <TouchableOpacity style={styles.menuItem} onPress={() => { setShowMenu(false); openHistory(); }}>
                  <Ionicons name="time-outline" size={18} color={COLORS.gray700} />
                  <Text style={styles.menuItemText}>Previous Chats</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* ── Previous chats bottom sheet ───────────────────────────────────── */}
      <Modal visible={showHistory} transparent animationType="slide" onRequestClose={() => setShowHistory(false)}>
        <View style={styles.sheetOverlay}>
          <TouchableWithoutFeedback onPress={() => setShowHistory(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Previous Chats</Text>
              <TouchableOpacity onPress={() => setShowHistory(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray700} />
              </TouchableOpacity>
            </View>
            {histLoading ? (
              <ActivityIndicator style={{ marginTop: 32 }} color={COLORS.primary} />
            ) : histSessions.length === 0 ? (
              <View style={styles.sheetEmpty}>
                <Ionicons name="chatbubble-ellipses-outline" size={40} color={COLORS.gray300} />
                <Text style={styles.sheetEmptyText}>No previous chats</Text>
              </View>
            ) : (
              <FlatList
                data={histSessions}
                keyExtractor={(item) => item.sessionId}
                renderItem={renderHistCard}
                contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex:          { flex: 1 },
  container:     { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 16, paddingBottom: 12, flexGrow: 1 },

  // ── Header ────────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.gray900 },
  menuBtn:     { padding: 6 },

  // ── Options dropdown ──────────────────────────────────────────────────────
  menuOverlay:  { flex: 1 },
  menuDropdown: {
    position: 'absolute',
    top: 54,
    right: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 4,
    minWidth: 180,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  menuItem:     { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 13 },
  menuItemText: { fontSize: 15, color: COLORS.gray900 },
  menuDivider:  { height: 1, backgroundColor: COLORS.gray200, marginHorizontal: 8 },

  // ── Previous chats sheet ──────────────────────────────────────────────────
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
    paddingTop: 8,
  },
  sheetHandle:  { width: 36, height: 4, borderRadius: 2, backgroundColor: COLORS.gray300, alignSelf: 'center', marginBottom: 8 },
  sheetHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.gray200 },
  sheetTitle:   { fontSize: 16, fontWeight: '700', color: COLORS.gray900 },
  sheetEmpty:   { alignItems: 'center', paddingVertical: 48, gap: 12 },
  sheetEmptyText: { fontSize: 14, color: COLORS.gray400 },

  // ── History session cards ──────────────────────────────────────────────────
  histCard:        { backgroundColor: COLORS.gray50, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.gray200 },
  histCardTop:     { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  histCardDate:    { fontSize: 14, fontWeight: '600', color: COLORS.gray900, marginBottom: 2 },
  histCardMeta:    { fontSize: 12, color: COLORS.gray500 },
  histCardActions: { flexDirection: 'row', gap: 8 },
  histBadge:           { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  histBadgeActive:     { backgroundColor: '#dcfce7' },
  histBadgeClosed:     { backgroundColor: COLORS.gray200 },
  histBadgeText:       { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  histBadgeTextActive: { color: '#15803d' },
  histBadgeTextClosed: { color: COLORS.gray500 },
  btnView:         { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: COLORS.gray200, backgroundColor: '#fff' },
  btnViewText:     { fontSize: 13, fontWeight: '500', color: COLORS.gray700 },
  btnContinue:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#0891b2' },
  btnContinueText: { fontSize: 13, fontWeight: '600', color: '#fff' },

  loader: { marginTop: 32 },

  // ── Empty state ───────────────────────────────────────────────────────────
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 8,
  },
  emptyText: { fontSize: 16, fontWeight: '600', color: COLORS.gray500, marginTop: 12 },
  emptyHint: { fontSize: 13, color: COLORS.gray400, textAlign: 'center', paddingHorizontal: 32 },

  // ── Chat ─────────────────────────────────────────────────────────────────
  chatContainer: { gap: 8 },
  bubbleRow:     { flexDirection: 'row' },
  rowRight:      { justifyContent: 'flex-end' },
  rowLeft:       { justifyContent: 'flex-start' },

  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 48,
    minHeight: 36,
    justifyContent: 'center',
  },
  patientBubble:   { backgroundColor: '#0891b2', borderBottomRightRadius: 4 },
  assistantBubble: { backgroundColor: COLORS.gray200, borderBottomLeftRadius: 4 },
  patientText:     { color: '#fff', fontSize: 15, lineHeight: 21 },
  assistantText:   { color: '#1e293b', fontSize: 15, lineHeight: 21 },

  // ── Voice panel ───────────────────────────────────────────────────────────
  voicePanel: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  // ── Point on Body toolbar ─────────────────────────────────────────────────
  toolbarRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
  },
  bodyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#0891b2',
  },
  bodyBtnText: { fontSize: 13, fontWeight: '600', color: '#0891b2' },

  // ── Input row ─────────────────────────────────────────────────────────────
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
    backgroundColor: '#fff',
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.gray100,
  },
  micBtnActive: {
    backgroundColor: '#e0f2fe',
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    backgroundColor: COLORS.gray100,
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1e293b',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0891b2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: COLORS.gray300 },
});
