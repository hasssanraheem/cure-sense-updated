'use strict';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { dialogueApi } from '../api/dialogue.api';
import apiClient from '../api/client';
import { COLORS } from '../theme';
import ScreenLoader from '../components/ScreenLoader';
import { chatBubbleBase, screenHeaderBase } from '../components/sharedStyles';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { key: 'symptoms',         label: 'Symptoms'          },
  { key: 'severity',         label: 'Severity'          },
  { key: 'duration',         label: 'Duration'          },
  { key: 'medicationDosage', label: 'Medication Dosage' },
  { key: 'context',          label: 'Context'           },
];

const ENTITY_COLORS = {
  'symptom':           { bg: '#fef9c3', border: '#fde047', text: '#a16207' },
  'severity':          { bg: '#fee2e2', border: '#fca5a5', text: '#b91c1c' },
  'duration':          { bg: '#f0fdf4', border: '#86efac', text: '#15803d' },
  'medication dosage': { bg: '#fce7f3', border: '#f9a8d4', text: '#be185d' },
  'context':           { bg: '#e0f2fe', border: '#7dd3fc', text: '#0369a1' },
};
const ENTITY_DEFAULT = { bg: '#f1f5f9', border: '#cbd5e1', text: '#475569' };

const EMPTY_COLLECTED = {
  symptoms: false, severity: false, duration: false,
  medicationDosage: false, context: false,
};

// ─── Component ─────────────────────────────────────────────────────────────────

/**
 * Full-screen diagnostic interview using the dialogue (GLiNER + Groq) pipeline.
 * Props:
 *   onBack  — optional callback for a back button (omit when embedded as a tab)
 */
export default function DiagnosticInterviewScreen({ onBack }) {
  const scrollRef = useRef(null);

  // ── Session state ─────────────────────────────────────────────────────────────
  const [sessionId,  setSessionId]  = useState(null);
  const [messages,   setMessages]   = useState([]);
  const [entities,   setEntities]   = useState([]);
  const [collected,  setCollected]  = useState(EMPTY_COLLECTED);

  // ── UI state ──────────────────────────────────────────────────────────────────
  const [inputText,  setInputText]  = useState('');
  const [loading,    setLoading]    = useState(true);
  const [sending,    setSending]    = useState(false);
  const [initError,  setInitError]  = useState('');
  const [panelOpen,  setPanelOpen]  = useState(true);

  // ── Completion state ──────────────────────────────────────────────────────────
  const [isComplete,       setIsComplete]       = useState(false);
  const [summary,          setSummary]          = useState('');
  // 'choosing' shows summary + two buttons; 'summary' shows final summary-only view
  const [completionStage,  setCompletionStage]  = useState('choosing');
  const [sharing,          setSharing]          = useState(false);

  // ─── Start session on mount ──────────────────────────────────────────────────

  useEffect(() => {
    (async () => {
      try {
        const { data } = await dialogueApi.startSession();
        setSessionId(data.sessionId);
        setMessages([{ role: 'assistant', content: data.question, timestamp: new Date() }]);
        if (data.clinicalElementsCollected) {
          setCollected(prev => ({ ...prev, ...data.clinicalElementsCollected }));
        }
      } catch {
        setInitError('Could not start the interview. Please try again.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ─── Scroll to bottom when messages change ───────────────────────────────────

  const scrollToBottom = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
  }, []);

  useEffect(() => {
    if (messages.length) scrollToBottom();
  }, [messages.length, scrollToBottom]);

  // ─── Send message ────────────────────────────────────────────────────────────

  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text || sending || !sessionId) return;

    setInputText('');
    setSending(true);

    // Optimistic patient bubble
    setMessages(prev => [...prev, { role: 'patient', content: text, timestamp: new Date() }]);

    try {
      const { data } = await dialogueApi.respond(sessionId, text);

      // Always replace entity list with the server's authoritative full list
      if (Array.isArray(data.extractedEntities)) {
        setEntities(data.extractedEntities);
      } else if (Array.isArray(data.turnEntities) && data.turnEntities.length) {
        setEntities(prev => {
          const map = new Map(prev.map(e => [e.text, e]));
          data.turnEntities.forEach(e => map.set(e.text, e));
          return Array.from(map.values());
        });
      }

      if (data.isComplete) {
        setSummary(typeof data.clinicalSummary === 'string' ? data.clinicalSummary : '');
        setIsComplete(true);
        setMessages(prev => [
          ...prev,
          {
            role:      'assistant',
            content:   'Thank you. I have gathered all the information I need. Your clinical summary is ready.',
            timestamp: new Date(),
          },
        ]);
      } else {
        if (data.clinicalElementsCollected) {
          setCollected(prev => ({ ...prev, ...data.clinicalElementsCollected }));
        }
        setMessages(prev => [
          ...prev,
          { role: 'assistant', content: data.nextQuestion, timestamp: new Date() },
        ]);
      }
    } catch {
      setMessages(prev => [
        ...prev,
        {
          role:      'assistant',
          content:   'Something went wrong. Please try again.',
          timestamp: new Date(),
          isError:   true,
        },
      ]);
    } finally {
      setSending(false);
    }
  }, [inputText, sending, sessionId]);

  // ─── Share with doctor ───────────────────────────────────────────────────────

  const handleSendToDoctor = useCallback(async () => {
    setSharing(true);
    try {
      await apiClient.post('/dialogue/share', { sessionId });
    } catch {
      // API failure is swallowed — patient still proceeds to summary
    } finally {
      setSharing(false);
      setCompletionStage('summary');
    }
  }, [sessionId]);

  const handleKeepPrivate = useCallback(() => {
    setCompletionStage('summary');
  }, []);

  // ─── Toggle entity panel ─────────────────────────────────────────────────────

  const togglePanel = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPanelOpen(p => !p);
  }, []);

  // ─── Derived values ──────────────────────────────────────────────────────────

  const collectedCount = CATEGORIES.filter(c => collected[c.key]).length;

  const groupedEntities = entities.reduce((acc, e) => {
    const cat = (e.category ?? e.label ?? '').toLowerCase();
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(e);
    return acc;
  }, {});

  // ─── Loading ─────────────────────────────────────────────────────────────────

  if (loading) return <ScreenLoader label="Starting interview…" />;

  // ─── Init error ───────────────────────────────────────────────────────────────

  if (initError) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={COLORS.red700} />
          <Text style={styles.errorStateText}>{initError}</Text>
          {onBack && (
            <TouchableOpacity style={styles.retryBtn} onPress={onBack}>
              <Text style={styles.retryBtnText}>Go Back</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    );
  }

  // ─── Completion: summary-only view ────────────────────────────────────────────

  if (isComplete && completionStage === 'summary') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          {onBack ? (
            <TouchableOpacity style={styles.backBtn} onPress={onBack}>
              <Ionicons name="arrow-back" size={22} color={COLORS.gray900} />
            </TouchableOpacity>
          ) : <View style={styles.backBtn} />}
          <Text style={styles.headerTitle}>Clinical Summary</Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.completionScroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconRow}>
              <Ionicons name="checkmark-circle" size={40} color="#15803d" />
              <Text style={styles.summaryCompleteLabel}>Interview Complete</Text>
            </View>
            <Text style={styles.summaryBody}>
              {summary || 'Your responses have been recorded. A clinical summary will be available for review.'}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Completion: choosing view (Send to Doctor / Keep Private) ────────────────

  if (isComplete && completionStage === 'choosing') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <View style={styles.backBtn} />
          <Text style={styles.headerTitle}>Interview Complete</Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.completionScroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Completion card */}
          <View style={styles.completionCard}>
            <View style={styles.completionIconWrap}>
              <Ionicons name="checkmark-circle" size={52} color="#15803d" />
            </View>
            <Text style={styles.completionTitle}>All done!</Text>
            <Text style={styles.completionSub}>
              Your diagnostic interview is complete. Would you like to share your clinical summary with your doctor?
            </Text>

            {/* Summary preview */}
            <View style={styles.summaryPreviewBox}>
              <Text style={styles.summaryPreviewLabel}>CLINICAL SUMMARY</Text>
              <Text style={styles.summaryPreviewText} numberOfLines={7}>
                {summary || 'Your responses have been recorded and your clinical summary is ready for review.'}
              </Text>
            </View>

            {/* Action buttons */}
            <View style={styles.choiceButtons}>
              <TouchableOpacity
                style={[styles.btnSendDoctor, sharing && styles.btnDisabled]}
                onPress={handleSendToDoctor}
                disabled={sharing}
              >
                {sharing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="paper-plane-outline" size={16} color="#fff" />
                    <Text style={styles.btnSendDoctorText}>Send to Doctor</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnKeepPrivate, sharing && styles.btnDisabled]}
                onPress={handleKeepPrivate}
                disabled={sharing}
              >
                <Ionicons name="lock-closed-outline" size={16} color={COLORS.clinical} />
                <Text style={styles.btnKeepPrivateText}>Keep Private</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Main interview view ──────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.screen}>
      {/* ── Header ── */}
      <View style={styles.header}>
        {onBack ? (
          <TouchableOpacity style={styles.backBtn} onPress={onBack}>
            <Ionicons name="arrow-back" size={22} color={COLORS.gray900} />
          </TouchableOpacity>
        ) : <View style={styles.backBtn} />}
        <Text style={styles.headerTitle}>Diagnostic Interview</Text>
        <View style={styles.backBtn} />
      </View>

      {/* ── Category tracker ── */}
      <View style={styles.trackerWrap}>
        <View style={styles.trackerRow}>
          {CATEGORIES.map(cat => {
            const done = !!collected[cat.key];
            return (
              <View key={cat.key} style={[styles.trackerPill, done && styles.trackerPillDone]}>
                <Ionicons
                  name={done ? 'checkmark-circle' : 'ellipse-outline'}
                  size={13}
                  color={done ? '#15803d' : COLORS.gray300}
                />
                <Text style={[styles.trackerLabel, done && styles.trackerLabelDone]} numberOfLines={1}>
                  {cat.label}
                </Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.trackerProgress}>
          {collectedCount}/{CATEGORIES.length} categories collected
        </Text>
      </View>

      {/* ── Detected Clinical Information panel ── */}
      <View style={styles.panel}>
        <TouchableOpacity
          style={styles.panelHeader}
          onPress={togglePanel}
          activeOpacity={0.75}
        >
          <View style={styles.panelHeaderLeft}>
            <Ionicons name="list-outline" size={15} color={COLORS.clinical} />
            <Text style={styles.panelHeaderText}>Detected Clinical Information</Text>
            {entities.length > 0 && (
              <View style={styles.panelBadge}>
                <Text style={styles.panelBadgeText}>{entities.length}</Text>
              </View>
            )}
          </View>
          <Ionicons
            name={panelOpen ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={COLORS.gray400}
          />
        </TouchableOpacity>

        {panelOpen && (
          <View style={styles.panelBody}>
            {entities.length === 0 ? (
              <Text style={styles.panelEmpty}>
                No entities detected yet. Respond to start collecting information.
              </Text>
            ) : (
              Object.entries(groupedEntities).map(([cat, items]) => {
                const c = ENTITY_COLORS[cat] ?? ENTITY_DEFAULT;
                const catLabel = cat.charAt(0).toUpperCase() + cat.slice(1);
                return (
                  <View key={cat} style={styles.panelGroup}>
                    <Text style={[styles.panelGroupLabel, { color: c.text }]}>
                      {catLabel}
                    </Text>
                    <View style={styles.panelChipRow}>
                      {items.map((e, i) => (
                        <View
                          key={i}
                          style={[styles.entityChip, { backgroundColor: c.bg, borderColor: c.border }]}
                        >
                          <Text style={[styles.entityChipText, { color: c.text }]}>
                            {e.text}
                            {e.confidence != null
                              ? `  ${Math.round(e.confidence * 100)}%`
                              : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </View>

      {/* ── Messages + Input ── */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
        >
          {messages.map((msg, i) => {
            const isUser = msg.role === 'patient';
            return (
              <View
                key={i}
                style={[styles.bubbleRow, isUser ? styles.rowRight : styles.rowLeft]}
              >
                {!isUser && (
                  <View style={styles.avatarWrap}>
                    <Ionicons name="medical" size={12} color={COLORS.clinical} />
                  </View>
                )}
                <View style={[
                  styles.bubble,
                  isUser ? styles.userBubble : styles.assistantBubble,
                  msg.isError && styles.errorBubble,
                ]}>
                  <Text style={isUser ? styles.userText : styles.assistantText}>
                    {msg.content}
                  </Text>
                </View>
              </View>
            );
          })}

          {/* Typing indicator */}
          {sending && (
            <View style={[styles.bubbleRow, styles.rowLeft]}>
              <View style={styles.avatarWrap}>
                <Ionicons name="medical" size={12} color={COLORS.clinical} />
              </View>
              <View style={[styles.bubble, styles.assistantBubble, styles.typingBubble]}>
                <ActivityIndicator size="small" color={COLORS.gray400} />
              </View>
            </View>
          )}
        </ScrollView>

        {/* ── Input row ── */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type your response…"
            placeholderTextColor={COLORS.gray400}
            multiline
            maxLength={1000}
            returnKeyType="send"
            blurOnSubmit={false}
            onSubmitEditing={handleSend}
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              (!inputText.trim() || sending) && styles.sendBtnDisabled,
            ]}
            onPress={handleSend}
            disabled={!inputText.trim() || sending}
          >
            <Ionicons name="send" size={17} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.gray50 },
  flex:   { flex: 1 },

  // ── Generic layout ─────────────────────────────────────────────────────────────
  center: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16,
  },
  loadingText:     { fontSize: 14, color: COLORS.gray500, marginTop: 8 },
  errorStateText:  { fontSize: 14, color: COLORS.red700, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    marginTop: 8, paddingHorizontal: 24, paddingVertical: 10,
    backgroundColor: COLORS.primary, borderRadius: 10,
  },
  retryBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  // ── Header ─────────────────────────────────────────────────────────────────────
  ...screenHeaderBase,
  header: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: 12,
    paddingVertical:   13,
    backgroundColor:   COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },

  // ── Category tracker ───────────────────────────────────────────────────────────
  trackerWrap: {
    backgroundColor:   COLORS.white,
    paddingHorizontal: 12,
    paddingTop:        10,
    paddingBottom:     8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
    gap:               6,
  },
  trackerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  trackerPill: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               4,
    paddingHorizontal: 9,
    paddingVertical:   4,
    borderRadius:      20,
    borderWidth:       1,
    backgroundColor:   COLORS.gray100,
    borderColor:       COLORS.gray200,
  },
  trackerPillDone:  { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  trackerLabel:     { fontSize: 11, fontWeight: '500', color: COLORS.gray400 },
  trackerLabelDone: { color: '#15803d' },
  trackerProgress:  { fontSize: 11, color: COLORS.gray400, fontWeight: '500' },

  // ── Detected entity panel ──────────────────────────────────────────────────────
  panel: {
    backgroundColor:   COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  panelHeader: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: 14,
    paddingVertical:   9,
  },
  panelHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  panelHeaderText: { fontSize: 12, fontWeight: '600', color: COLORS.gray700 },
  panelBadge: {
    backgroundColor: COLORS.clinical, borderRadius: 10,
    paddingHorizontal: 6, paddingVertical: 1, minWidth: 18, alignItems: 'center',
  },
  panelBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },

  panelBody: {
    paddingHorizontal: 14,
    paddingBottom:     10,
    gap:               8,
  },
  panelEmpty: { fontSize: 12, color: COLORS.gray400, fontStyle: 'italic', paddingVertical: 4 },

  panelGroup:      { gap: 4 },
  panelGroupLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  panelChipRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  entityChip: {
    paddingHorizontal: 9,
    paddingVertical:   3,
    borderRadius:      10,
    borderWidth:       1,
  },
  entityChipText: { fontSize: 12, fontWeight: '500' },

  // ── Message list ───────────────────────────────────────────────────────────────
  messageList: { padding: 14, gap: 10, paddingBottom: 20 },

  ...chatBubbleBase,
  bubble:       { maxWidth: '80%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  errorBubble:  { backgroundColor: '#fee2e2' },
  typingBubble: { paddingVertical: 12, paddingHorizontal: 16 },

  // ── Input row ──────────────────────────────────────────────────────────────────
  inputRow: {
    flexDirection:     'row',
    alignItems:        'flex-end',
    gap:               8,
    paddingHorizontal: 12,
    paddingVertical:   10,
    backgroundColor:   COLORS.white,
    borderTopWidth:    1,
    borderTopColor:    COLORS.gray200,
  },
  input: {
    flex:              1,
    minHeight:         40,
    maxHeight:         100,
    backgroundColor:   COLORS.gray100,
    borderRadius:      20,
    paddingHorizontal: 16,
    paddingVertical:   10,
    fontSize:          15,
    color:             COLORS.gray900,
    borderWidth:       1,
    borderColor:       COLORS.gray200,
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.clinical,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: COLORS.gray300 },

  // ── Completion screens ─────────────────────────────────────────────────────────
  completionScroll: { padding: 20, paddingBottom: 48 },

  // Completion — choosing view
  completionCard: {
    backgroundColor: COLORS.white,
    borderRadius:    20,
    padding:         24,
    borderWidth:     1,
    borderColor:     COLORS.gray200,
    alignItems:      'center',
    gap:             14,
    shadowColor:     '#000',
    shadowOpacity:   0.05,
    shadowRadius:    8,
    shadowOffset:    { width: 0, height: 2 },
    elevation:       3,
  },
  completionIconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#f0fdf4',
    alignItems: 'center', justifyContent: 'center',
  },
  completionTitle: { fontSize: 22, fontWeight: '700', color: COLORS.gray900 },
  completionSub:   {
    fontSize: 14, color: COLORS.gray500, textAlign: 'center', lineHeight: 21,
  },

  summaryPreviewBox: {
    width:           '100%',
    backgroundColor: COLORS.gray50,
    borderRadius:    12,
    padding:         14,
    borderWidth:     1,
    borderColor:     COLORS.gray200,
    gap:             6,
  },
  summaryPreviewLabel: {
    fontSize: 10, fontWeight: '700', color: COLORS.gray400,
    letterSpacing: 0.8,
  },
  summaryPreviewText: { fontSize: 13, color: COLORS.gray700, lineHeight: 20 },

  choiceButtons: { width: '100%', gap: 10, marginTop: 4 },

  btnSendDoctor: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'center',
    gap:               8,
    backgroundColor:   COLORS.clinical,
    borderRadius:      14,
    paddingVertical:   14,
    paddingHorizontal: 20,
  },
  btnSendDoctorText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  btnKeepPrivate: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'center',
    gap:               8,
    borderWidth:       2,
    borderColor:       COLORS.clinical,
    borderRadius:      14,
    paddingVertical:   13,
    paddingHorizontal: 20,
    backgroundColor:   '#fff',
  },
  btnKeepPrivateText: { color: COLORS.clinical, fontWeight: '700', fontSize: 15 },

  btnDisabled: { opacity: 0.55 },

  // Completion — summary-only view
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius:    20,
    padding:         24,
    borderWidth:     1,
    borderColor:     COLORS.gray200,
    gap:             16,
    shadowColor:     '#000',
    shadowOpacity:   0.05,
    shadowRadius:    8,
    shadowOffset:    { width: 0, height: 2 },
    elevation:       3,
  },
  summaryIconRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           10,
  },
  summaryCompleteLabel: { fontSize: 17, fontWeight: '700', color: '#15803d' },
  summaryBody:          { fontSize: 14, color: COLORS.gray700, lineHeight: 22 },
});
