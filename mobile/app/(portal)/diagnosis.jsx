'use strict';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  SafeAreaView, View, Text, FlatList, TextInput,
  TouchableOpacity, StyleSheet, KeyboardAvoidingView,
  Platform, ActivityIndicator, Modal, TouchableWithoutFeedback,
  ScrollView, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import VoiceRecorder from '../../src/components/VoiceRecorder';
import { clinicalApi } from '../../src/api/clinical.api';
import { COLORS } from '../../src/theme';
import { consumePendingSymptomText } from '../../src/bodySymptomState';

// ─── Turn config ───────────────────────────────────────────────────────────────

const DEFAULT_TOTAL_TURNS = 7;

// ─── Entity normalisation ──────────────────────────────────────────────────────
// Maps raw GLiNER labels → 5 clean display categories

const CATEGORY_NORM = {
  'symptom':          'Symptom',
  'medical condition':'Symptom',
  'body part':        'Body Part',
  'severity':         'Severity',
  'duration':         'Duration',
  'medication':       'Medicine',
  'frequency':        'Medicine',
  'dosage':           'Dosage',
  'allergy':          'Allergy',
};

const ENTITY_COLORS = {
  'Symptom':   { bg: '#fef2f2', text: '#dc2626', border: '#fecaca' },
  'Body Part': { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa' },
  'Severity':  { bg: '#fefce8', text: '#ca8a04', border: '#fef08a' },
  'Duration':  { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
  'Medicine':  { bg: '#faf5ff', text: '#9333ea', border: '#e9d5ff' },
  'Dosage':    { bg: '#faf5ff', text: '#7c3aed', border: '#ddd6fe' },
  'Allergy':   { bg: '#f0fdfa', text: '#0d9488', border: '#99f6e4' },
};
const DEFAULT_COLOR = { bg: '#f8fafc', text: '#64748b', border: '#e2e8f0' };

function normaliseCategory(raw) {
  return CATEGORY_NORM[(raw ?? '').toLowerCase()] ?? null;
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function DiagnoseScreen() {
  const router = useRouter();

  const [sessionId,    setSessionId]    = useState(null);
  const [messages,     setMessages]     = useState([]);
  const [turnCount,    setTurnCount]    = useState(0);
  const [totalTurns,   setTotalTurns]   = useState(DEFAULT_TOTAL_TURNS);
  const [isComplete,   setIsComplete]   = useState(false);
  const [report,       setReport]       = useState(null);
  const [sharing,      setSharing]      = useState(false);
  const [shared,       setShared]       = useState(false);
  const [isStarting,   setIsStarting]   = useState(true);
  const [isSending,    setIsSending]    = useState(false);
  const [input,        setInput]        = useState('');
  const [showVoice,    setShowVoice]    = useState(false);
  const [showMenu,     setShowMenu]     = useState(false);
  const [showHistory,  setShowHistory]  = useState(false);
  const [histSessions, setHistSessions] = useState([]);
  const [histLoading,  setHistLoading]  = useState(false);
  const [error,        setError]        = useState('');

  const flatListRef = useRef(null);

  useEffect(() => { startNewSession(); }, []);

  useFocusEffect(useCallback(() => {
    const text = consumePendingSymptomText();
    if (text) setInput(text);
  }, []));

  useEffect(() => {
    if (isComplete) {
      const t = setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 250);
      return () => clearTimeout(t);
    }
  }, [isComplete]);

  // ─── Session management ────────────────────────────────────────────────────

  const startNewSession = async () => {
    setIsComplete(false);
    setReport(null);
    setMessages([]);
    setInput('');
    setShowVoice(false);
    setError('');
    setTurnCount(0);
    setSharing(false);
    setShared(false);
    setIsStarting(true);
    try {
      const { data } = await clinicalApi.startSession();
      setSessionId(data.sessionId);
      setTotalTurns(data.totalTurns ?? DEFAULT_TOTAL_TURNS);
      setMessages([{ id: 'q0', role: 'assistant', text: data.question }]);
    } catch {
      setError('Could not start session. Check your connection and try again.');
    } finally {
      setIsStarting(false);
    }
  };

  const loadSession = async (sid) => {
    setShowHistory(false);
    setIsStarting(true);
    try {
      const { data } = await clinicalApi.getSession(sid);
      const s = data.session;
      setSessionId(s.sessionId);
      setMessages((s.chatHistory ?? []).map((m, i) => ({ ...m, id: `h-${i}` })));
      setTurnCount(s.currentStage ?? 0);
      setTotalTurns(DEFAULT_TOTAL_TURNS);
      const done = s.status === 'completed';
      setIsComplete(done);
      setReport(done ? (s.generatedReport ?? null) : null);
      setShared(s.sharedWithDoctors ?? false);
    } catch {
      setError('Could not load session.');
    } finally {
      setIsStarting(false);
    }
  };

  // ─── Send message ─────────────────────────────────────────────────────────

  const send = async () => {
    const text = input.trim();
    if (!text || isSending || !sessionId || isComplete) return;

    const pid = `p-${Date.now()}`;
    setInput('');
    setIsSending(true);
    setError('');
    setShowVoice(false);
    setMessages(prev => [...prev, { id: pid, role: 'user', text }]);

    try {
      const { data } = await clinicalApi.sendMessage(sessionId, text);
      applyResponse(data, pid);
    } catch {
      setMessages(prev => prev.filter(m => m.id !== pid));
      setInput(text);
      setError('Failed to send. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  // ─── Apply server response ─────────────────────────────────────────────────

  const applyResponse = (data, patientMsgId) => {
    if (data.isComplete) {
      setIsComplete(true);
      setTurnCount(data.turnCount ?? totalTurns);
      setReport(data.report ?? null);
      if (data.chatHistory?.length) {
        setMessages(data.chatHistory.map((m, i) => ({ ...m, id: `h-${i}` })));
      }
    } else {
      if (patientMsgId && data.turnEntities?.length) {
        setMessages(prev => prev.map(m =>
          m.id === patientMsgId ? { ...m, entities: data.turnEntities } : m
        ));
      }
      setMessages(prev => [
        ...prev,
        { id: `q-${Date.now()}`, role: 'assistant', text: data.question },
      ]);
      setTurnCount(data.turnCount ?? 0);
    }
  };

  // ─── Share with doctor ────────────────────────────────────────────────────

  const handleSendToDoctor = async () => {
    if (!sessionId || sharing) return;
    setSharing(true);
    try {
      await clinicalApi.shareSession(sessionId);
      setShared(true);
    } catch {
      setError('Could not share session. Please try again.');
    } finally {
      setSharing(false);
    }
  };

  // ─── History ──────────────────────────────────────────────────────────────

  const openHistory = async () => {
    setShowMenu(false);
    setShowHistory(true);
    setHistLoading(true);
    try {
      const { data } = await clinicalApi.getSessions();
      setHistSessions(data.sessions ?? []);
    } catch {
      setHistSessions([]);
    } finally {
      setHistLoading(false);
    }
  };

  const confirmDelete = useCallback((sid) => {
    Alert.alert(
      'Delete Interview',
      'This permanently deletes the chat and report. Cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await clinicalApi.deleteSession(sid);
              setHistSessions(prev => prev.filter(s => s.sessionId !== sid));
            } catch {
              Alert.alert('Error', 'Could not delete session.');
            }
          },
        },
      ],
    );
  }, []);

  // ─── Renderers ────────────────────────────────────────────────────────────

  const renderMessage = useCallback(({ item }) => {
    const isPatient = item.role === 'user';
    const entities  = isPatient ? (item.entities ?? []) : [];

    return (
      <View style={[styles.msgOuter, isPatient ? styles.msgOuterRight : styles.msgOuterLeft]}>
        <View style={[styles.bubbleRow, isPatient ? styles.rowRight : styles.rowLeft]}>
          {!isPatient && (
            <View style={styles.avatarWrap}>
              <Ionicons name="medical" size={12} color={COLORS.clinical} />
            </View>
          )}
          <View style={[styles.bubble, isPatient ? styles.patientBubble : styles.assistantBubble]}>
            <Text style={isPatient ? styles.patientText : styles.assistantText}>
              {item.text}
            </Text>
          </View>
        </View>

        {/* Entity chips — only render if at least one entity has a recognised label */}
        {(() => {
          const visible = entities
            .map(e => ({ ...e, label: normaliseCategory(e.category ?? e.label) }))
            .filter(e => e.label);
          if (!visible.length) return null;
          return (
            <View style={styles.entityWrap}>
              <View style={styles.entityRow}>
                {visible.map((e, i) => {
                  const c = ENTITY_COLORS[e.label] ?? DEFAULT_COLOR;
                  return (
                    <View key={i} style={[styles.entityChip, { backgroundColor: c.bg, borderColor: c.border }]}>
                      <Text style={[styles.entityChipCat, { color: c.text }]}>{e.label}</Text>
                      <Text style={[styles.entityChipText, { color: c.text }]}>{e.text}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })()}
      </View>
    );
  }, []);

  const renderHistCard = useCallback(({ item }) => {
    const date  = new Date(item.lastActivityAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const done  = item.status === 'completed';
    const turns = Math.min(item.currentStage ?? 0, DEFAULT_TOTAL_TURNS);
    const pct   = Math.round((turns / DEFAULT_TOTAL_TURNS) * 100);

    return (
      <View style={styles.histCard}>
        <View style={styles.histCardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.histCardDate}>{date}</Text>
            <Text style={styles.histCardMeta}>Turn {turns}/{DEFAULT_TOTAL_TURNS} · {pct}% complete</Text>
          </View>
          <View style={[styles.histBadge, done ? styles.histBadgeDone : styles.histBadgeActive]}>
            <Text style={[styles.histBadgeText, done ? styles.histBadgeTextDone : styles.histBadgeTextActive]}>
              {done ? 'Done' : 'Active'}
            </Text>
          </View>
        </View>
        <View style={styles.histCardActions}>
          <TouchableOpacity style={styles.btnLoad} onPress={() => loadSession(item.sessionId)}>
            <Ionicons name={done ? 'eye-outline' : 'chatbubble-outline'} size={13} color={COLORS.gray700} />
            <Text style={styles.btnLoadText}>{done ? 'View' : 'Continue'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.histDeleteBtn} onPress={() => confirmDelete(item.sessionId)}>
            <Ionicons name="trash-outline" size={14} color={COLORS.red700} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }, []);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Diagnose</Text>
          {!isStarting && !isComplete && (
            <Text style={styles.headerSub}>Clinical Interview</Text>
          )}
        </View>
        {!isStarting && (
          <View style={styles.headerRight}>
            {!isComplete && (
              <View style={styles.turnBadge}>
                <Text style={styles.turnBadgeText}>{turnCount}/{totalTurns}</Text>
              </View>
            )}
            <TouchableOpacity style={styles.menuBtn} onPress={() => setShowMenu(true)}>
              <Ionicons name="ellipsis-vertical" size={20} color={COLORS.gray700} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* ── Progress bar ── */}
      {!isStarting && (
        <View style={styles.progressTrack}>
          <View style={[
            styles.progressFill,
            { width: `${isComplete ? 100 : (turnCount / totalTurns) * 100}%` },
          ]} />
        </View>
      )}

      {/* ── Turn indicator ── */}
      {!isStarting && !isComplete && (
        <View style={styles.stagesRow}>
          <Ionicons name="chatbubbles-outline" size={13} color={COLORS.clinical} />
          <Text style={styles.turnProgressText}>
            Question {turnCount + 1} of {totalTurns} — dynamic clinical interview
          </Text>
        </View>
      )}

      {/* ── Loading ── */}
      {isStarting ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Starting interview…</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={8}
        >
          {/* ── Chat ── */}
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => String(item.id ?? item._id ?? Math.random())}
            contentContainerStyle={styles.messagesList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            renderItem={renderMessage}
            ListFooterComponent={
              isSending ? (
                <View style={[styles.bubbleRow, styles.rowLeft]}>
                  <View style={styles.avatarWrap}>
                    <Ionicons name="medical" size={12} color={COLORS.clinical} />
                  </View>
                  <View style={[styles.bubble, styles.assistantBubble, styles.typingBubble]}>
                    <ActivityIndicator size="small" color={COLORS.gray400} />
                  </View>
                </View>
              ) : isComplete ? (
                <View style={styles.completionCard}>
                  <Ionicons name="checkmark-circle" size={44} color={COLORS.green700} />
                  <Text style={styles.completionTitle}>Interview Complete</Text>

                  {report && (
                    <>
                      <View style={[styles.riskBadge, styles[`risk_${report.riskLevel}`]]}>
                        <Text style={[styles.riskBadgeText, styles[`riskText_${report.riskLevel}`]]}>
                          {(report.riskLevel ?? 'medium').toUpperCase()} RISK
                        </Text>
                      </View>
                      <View style={styles.summaryBox}>
                        <Text style={styles.summaryBoxLabel}>CLINICAL SUMMARY</Text>
                        <Text style={styles.summaryBoxText} numberOfLines={5}>{report.summary}</Text>
                      </View>
                    </>
                  )}

                  {/* ── Share with doctor ── */}
                  {!shared ? (
                    <View style={styles.shareSection}>
                      <Text style={styles.shareSectionLabel}>Share with your doctor?</Text>
                      <Text style={styles.shareSectionSub}>
                        Your doctor will review this and send a prescription.
                      </Text>
                      <TouchableOpacity
                        style={[styles.btnSendDoctor, sharing && styles.btnDisabled]}
                        onPress={handleSendToDoctor}
                        disabled={sharing}
                      >
                        {sharing
                          ? <ActivityIndicator size="small" color="#fff" />
                          : <Ionicons name="paper-plane-outline" size={16} color="#fff" />
                        }
                        <Text style={styles.btnSendDoctorText}>
                          {sharing ? 'Sending…' : 'Send to Doctor'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.btnKeepPrivate, sharing && styles.btnDisabled]}
                        onPress={() => router.push('/(portal)/reports')}
                        disabled={sharing}
                      >
                        <Ionicons name="lock-closed-outline" size={15} color={COLORS.clinical} />
                        <Text style={styles.btnKeepPrivateText}>Keep Private</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.sharedConfirm}>
                      <Ionicons name="checkmark-circle" size={20} color={COLORS.green700} />
                      <Text style={styles.sharedConfirmText}>Sent to doctor successfully</Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.viewReportBtn}
                    onPress={() => router.push('/(portal)/reports')}
                  >
                    <Ionicons name="document-text-outline" size={16} color={COLORS.white} />
                    <Text style={styles.viewReportBtnText}>View Full Report</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.newInterviewBtn} onPress={startNewSession}>
                    <Text style={styles.newInterviewBtnText}>Start New Interview</Text>
                  </TouchableOpacity>
                </View>
              ) : null
            }
          />

          {/* ── Error ── */}
          {!!error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={14} color={COLORS.red700} />
              <Text style={styles.errorBannerText}>{error}</Text>
            </View>
          )}

          {/* ── Voice panel ── */}
          {showVoice && (
            <View style={styles.voicePanel}>
              <VoiceRecorder
                onTranscriptionComplete={text => { setInput(text); setShowVoice(false); }}
                maxDuration={60}
              />
            </View>
          )}

          {/* ── Toolbar + input ── */}
          {!isComplete && (
            <>
              <View style={styles.toolbarRow}>
                <TouchableOpacity
                  style={styles.toolbarBtn}
                  onPress={() => router.push('/(portal)/point-on-body')}
                >
                  <Ionicons name="body-outline" size={15} color={COLORS.clinical} />
                  <Text style={styles.toolbarBtnText}>Point on Body</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.inputRow}>
                <TouchableOpacity
                  style={[styles.micBtn, showVoice && styles.micBtnActive]}
                  onPress={() => setShowVoice(v => !v)}
                >
                  <Ionicons name="mic" size={20} color={showVoice ? COLORS.clinical : COLORS.gray400} />
                </TouchableOpacity>
                <TextInput
                  style={styles.input}
                  value={input}
                  onChangeText={setInput}
                  placeholder="Respond to the question…"
                  placeholderTextColor={COLORS.gray400}
                  multiline
                  maxLength={1000}
                  returnKeyType="send"
                  onSubmitEditing={send}
                />
                <TouchableOpacity
                  style={[styles.sendBtn, (!input.trim() || isSending) && styles.sendBtnDisabled]}
                  onPress={send}
                  disabled={!input.trim() || isSending}
                >
                  {isSending
                    ? <ActivityIndicator size="small" color={COLORS.white} />
                    : <Ionicons name="send" size={18} color={COLORS.white} />
                  }
                </TouchableOpacity>
              </View>
            </>
          )}
        </KeyboardAvoidingView>
      )}

      {/* ── Menu dropdown ── */}
      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <TouchableWithoutFeedback onPress={() => setShowMenu(false)}>
          <View style={styles.menuOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.menuDropdown}>
                <TouchableOpacity style={styles.menuItem} onPress={() => { setShowMenu(false); startNewSession(); }}>
                  <Ionicons name="add-circle-outline" size={18} color={COLORS.gray700} />
                  <Text style={styles.menuItemText}>New Interview</Text>
                </TouchableOpacity>
                <View style={styles.menuDivider} />
                <TouchableOpacity style={styles.menuItem} onPress={openHistory}>
                  <Ionicons name="time-outline" size={18} color={COLORS.gray700} />
                  <Text style={styles.menuItemText}>Previous Interviews</Text>
                </TouchableOpacity>
                <View style={styles.menuDivider} />
                <TouchableOpacity style={styles.menuItem} onPress={() => { setShowMenu(false); router.push('/(portal)/reports'); }}>
                  <Ionicons name="document-text-outline" size={18} color={COLORS.gray700} />
                  <Text style={styles.menuItemText}>My Reports</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* ── History sheet ── */}
      <Modal visible={showHistory} transparent animationType="slide" onRequestClose={() => setShowHistory(false)}>
        <View style={styles.sheetOverlay}>
          <TouchableWithoutFeedback onPress={() => setShowHistory(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Previous Interviews</Text>
              <TouchableOpacity onPress={() => setShowHistory(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray700} />
              </TouchableOpacity>
            </View>
            {histLoading ? (
              <ActivityIndicator style={{ marginTop: 32 }} color={COLORS.primary} />
            ) : histSessions.length === 0 ? (
              <View style={styles.sheetEmpty}>
                <Ionicons name="chatbubble-ellipses-outline" size={40} color={COLORS.gray300} />
                <Text style={styles.sheetEmptyText}>No previous interviews</Text>
              </View>
            ) : (
              <FlatList
                data={histSessions}
                keyExtractor={item => item.sessionId}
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

// ─── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex:      { flex: 1 },
  container: { flex: 1, backgroundColor: '#f8fafc' },

  // Header
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.gray200 },
  headerTitle:  { fontSize: 18, fontWeight: '700', color: COLORS.gray900 },
  headerSub:    { fontSize: 12, color: COLORS.clinical, fontWeight: '500', marginTop: 1 },
  headerRight:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuBtn:      { padding: 4 },
  turnBadge:    { backgroundColor: COLORS.blue50, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  turnBadgeText:{ fontSize: 12, fontWeight: '600', color: COLORS.primary },

  // Progress
  progressTrack: { height: 3, backgroundColor: COLORS.gray100 },
  progressFill:  { height: 3, backgroundColor: COLORS.clinical },

  // Turn indicator
  stagesRow:        { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, gap: 6, borderBottomWidth: 1, borderBottomColor: COLORS.gray100, backgroundColor: '#fff' },
  turnProgressText: { fontSize: 12, fontWeight: '500', color: COLORS.clinical },

  // Loading
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingText: { fontSize: 15, color: COLORS.gray400 },

  // Messages
  messagesList: { padding: 16, paddingBottom: 12, gap: 12 },
  msgOuter:       { gap: 4 },
  msgOuterRight:  { alignItems: 'flex-end' },
  msgOuterLeft:   { alignItems: 'flex-start' },

  bubbleRow:       { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  rowRight:        { justifyContent: 'flex-end' },
  rowLeft:         { justifyContent: 'flex-start' },
  avatarWrap:      { width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.clinicalLight, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  bubble:          { maxWidth: '78%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, minHeight: 36, justifyContent: 'center' },
  patientBubble:   { backgroundColor: COLORS.clinical, borderBottomRightRadius: 4 },
  assistantBubble: { backgroundColor: COLORS.gray200, borderBottomLeftRadius: 4 },
  typingBubble:    { paddingVertical: 12, paddingHorizontal: 16, minWidth: 60 },
  patientText:     { color: '#fff', fontSize: 15, lineHeight: 21 },
  assistantText:   { color: '#1e293b', fontSize: 15, lineHeight: 21 },

  // Entity chips
  entityWrap:     { maxWidth: '90%', paddingLeft: 32, marginTop: 4 },
  entityRow:      { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  entityChip:     { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  entityChipCat:  { fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  entityChipText: { fontSize: 11, fontWeight: '500' },

  // Completion card
  completionCard:    { margin: 16, padding: 20, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: COLORS.gray200, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3, gap: 12 },
  completionTitle:   { fontSize: 18, fontWeight: '700', color: COLORS.gray900 },
  riskBadge:         { paddingHorizontal: 16, paddingVertical: 5, borderRadius: 20 },
  risk_low:          { backgroundColor: COLORS.green100 },
  risk_medium:       { backgroundColor: '#fef9c3' },
  risk_high:         { backgroundColor: COLORS.red50 },
  riskBadgeText:     { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  riskText_low:      { color: COLORS.green700 },
  riskText_medium:   { color: '#854d0e' },
  riskText_high:     { color: COLORS.red700 },
  summaryBox:        { width: '100%', backgroundColor: COLORS.gray50, borderRadius: 12, padding: 14 },
  summaryBoxLabel:   { fontSize: 10, fontWeight: '700', color: COLORS.gray400, letterSpacing: 0.8, marginBottom: 6 },
  summaryBoxText:    { fontSize: 13, color: COLORS.gray700, lineHeight: 20 },
  viewReportBtn:     { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%', justifyContent: 'center', paddingVertical: 13, backgroundColor: COLORS.primary, borderRadius: 12 },
  viewReportBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  newInterviewBtn:    { paddingVertical: 8 },
  newInterviewBtnText:{ fontSize: 14, color: COLORS.gray400 },

  // Share section
  shareSection:      { width: '100%', gap: 8, alignItems: 'center' },
  shareSectionLabel: { fontSize: 15, fontWeight: '700', color: COLORS.gray900 },
  shareSectionSub:   { fontSize: 13, color: COLORS.gray400, textAlign: 'center', lineHeight: 18 },
  btnSendDoctor: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    width: '100%', paddingVertical: 13, backgroundColor: COLORS.clinical, borderRadius: 12,
  },
  btnSendDoctorText:  { color: '#fff', fontWeight: '700', fontSize: 15 },
  btnKeepPrivate: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    width: '100%', paddingVertical: 11, borderWidth: 1.5,
    borderColor: COLORS.clinical, borderRadius: 12, backgroundColor: '#fff',
  },
  btnKeepPrivateText: { color: COLORS.clinical, fontWeight: '600', fontSize: 14 },
  btnDisabled:        { opacity: 0.55 },
  sharedConfirm: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 10, paddingHorizontal: 16,
    backgroundColor: COLORS.green100, borderRadius: 12,
    borderWidth: 1, borderColor: '#86efac', width: '100%', justifyContent: 'center',
  },
  sharedConfirmText: { fontSize: 14, fontWeight: '600', color: COLORS.green700 },

  // Error
  errorBanner:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 8, padding: 12, backgroundColor: COLORS.red50, borderRadius: 10 },
  errorBannerText: { flex: 1, fontSize: 13, color: COLORS.red700 },

  // Voice panel
  voicePanel: { backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.gray200, paddingHorizontal: 16, paddingVertical: 12 },

  // Toolbar
  toolbarRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 6, gap: 8, borderTopWidth: 1, borderTopColor: COLORS.gray100, backgroundColor: '#fff' },
  toolbarBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: COLORS.clinicalLight, borderWidth: 1, borderColor: '#bae6fd' },
  toolbarBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.clinical },

  // Input
  inputRow:        { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.gray200 },
  micBtn:          { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.gray100, alignItems: 'center', justifyContent: 'center' },
  micBtnActive:    { backgroundColor: COLORS.clinicalLight },
  input:           { flex: 1, minHeight: 40, maxHeight: 120, backgroundColor: COLORS.gray50, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: COLORS.gray900, borderWidth: 1, borderColor: COLORS.gray200 },
  sendBtn:         { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.clinical, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { backgroundColor: COLORS.gray300 },

  // Menu
  menuOverlay:  { flex: 1 },
  menuDropdown: { position: 'absolute', top: 54, right: 12, backgroundColor: '#fff', borderRadius: 14, paddingVertical: 4, minWidth: 200, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8, borderWidth: 1, borderColor: COLORS.gray200 },
  menuItem:     { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
  menuItemText: { fontSize: 15, color: COLORS.gray900 },
  menuDivider:  { height: 1, backgroundColor: COLORS.gray200, marginHorizontal: 8 },

  // History sheet
  sheetOverlay:   { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet:          { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '75%', paddingTop: 8 },
  sheetHandle:    { width: 36, height: 4, borderRadius: 2, backgroundColor: COLORS.gray300, alignSelf: 'center', marginBottom: 8 },
  sheetHeader:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.gray200 },
  sheetTitle:     { fontSize: 16, fontWeight: '700', color: COLORS.gray900 },
  sheetEmpty:     { alignItems: 'center', paddingVertical: 48, gap: 12 },
  sheetEmptyText: { fontSize: 14, color: COLORS.gray400 },

  // History cards
  histCard:        { backgroundColor: COLORS.gray50, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.gray200 },
  histCardTop:     { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  histCardDate:    { fontSize: 14, fontWeight: '600', color: COLORS.gray900, marginBottom: 2 },
  histCardMeta:    { fontSize: 12, color: COLORS.gray500 },
  histCardActions: { flexDirection: 'row', gap: 8 },
  histBadge:           { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  histBadgeActive:     { backgroundColor: COLORS.blue50 },
  histBadgeDone:       { backgroundColor: COLORS.green100 },
  histBadgeText:       { fontSize: 11, fontWeight: '600' },
  histBadgeTextActive: { color: COLORS.primary },
  histBadgeTextDone:   { color: COLORS.green700 },
  btnLoad:         { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: COLORS.gray200, backgroundColor: '#fff' },
  btnLoadText:     { fontSize: 13, fontWeight: '500', color: COLORS.gray700 },
  histDeleteBtn:   { marginLeft: 'auto', width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.red50, borderWidth: 1, borderColor: COLORS.red200 },
});
