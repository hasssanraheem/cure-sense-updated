'use strict';

import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView, View, Text, ScrollView,
  TouchableOpacity, ActivityIndicator, StyleSheet,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clinicalApi } from '../../src/api/clinical.api';
import apiClient from '../../src/api/client';
import { COLORS } from '../../src/theme';
import ScreenLoader from '../../src/components/ScreenLoader';
import { chatBubbleBase, screenHeaderBase } from '../../src/components/sharedStyles';

// ─── Entity category → display group mapping ──────────────────────────────────

const CATEGORY_GROUP_MAP = {
  'symptom':           'Symptoms',
  'medical condition': 'Symptoms',
  'body part':         'Symptoms',
  'severity':          'Severity',
  'duration':          'Duration',
  'medication':        'Medication Dosage',
  'dosage':            'Medication Dosage',
  'frequency':         'Medication Dosage',
  'medication dosage': 'Medication Dosage',
  'allergy':           'Context',
  'context':           'Context',
};

const DISPLAY_CATEGORIES = [
  { key: 'Symptoms',          colors: { bg: '#fef9c3', border: '#fde047', text: '#a16207' } },
  { key: 'Severity',          colors: { bg: '#fee2e2', border: '#fca5a5', text: '#b91c1c' } },
  { key: 'Duration',          colors: { bg: '#f0fdf4', border: '#86efac', text: '#15803d' } },
  { key: 'Medication Dosage', colors: { bg: '#fce7f3', border: '#f9a8d4', text: '#be185d' } },
  { key: 'Context',           colors: { bg: '#e0f2fe', border: '#7dd3fc', text: '#0369a1' } },
];

// Per-bubble entity chip colors (kept exactly as before)
const ENTITY_COLORS = {
  symptom:             { bg: '#fef9c3', border: '#fde047', text: '#a16207' },
  'medical condition': { bg: '#ede9fe', border: '#c4b5fd', text: '#6d28d9' },
  'body part':         { bg: '#e0f2fe', border: '#7dd3fc', text: '#0369a1' },
  severity:            { bg: '#fee2e2', border: '#fca5a5', text: '#b91c1c' },
  duration:            { bg: '#f0fdf4', border: '#86efac', text: '#15803d' },
  medication:          { bg: '#fce7f3', border: '#f9a8d4', text: '#be185d' },
  dosage:              { bg: '#fff7ed', border: '#fdba74', text: '#c2410c' },
  frequency:           { bg: '#f5f3ff', border: '#c4b5fd', text: '#7c3aed' },
  allergy:             { bg: '#fef2f2', border: '#fecaca', text: '#dc2626' },
};
const ENTITY_DEFAULT = { bg: '#f1f5f9', border: '#cbd5e1', text: '#475569' };

const STATUS_LABEL = {
  active:    'In Progress',
  completed: 'Complete',
  abandoned: 'Abandoned',
};

const TOTAL_STAGES = 5;

// ─── Component ────────────────────────────────────────────────────────────────

export default function SessionDetail() {
  const { sessionId } = useLocalSearchParams();
  const router        = useRouter();

  const [session,      setSession]      = useState(null);
  const [meta,         setMeta]         = useState(null);
  const [prescription, setPrescription] = useState(null);
  const [prescLoading, setPrescLoading] = useState(false);
  const [prescExpanded,setPrescExpanded]= useState(false);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');

  // ─── Load session (+ prescription when verified) ──────────────────────────

  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      try {
        const { data } = await clinicalApi.getSession(sessionId);
        const s = data.session;
        setSession(s);
        setMeta({
          currentStage:       s.currentStage,
          status:             s.status,
          startedAt:          s.startedAt,
          verificationStatus: s.verificationStatus ?? null,
          sharedWithDoctors:  s.sharedWithDoctors  ?? false,
        });

        // Fetch prescription only when the session has been verified by a doctor
        if (s.verificationStatus === 'verified') {
          setPrescLoading(true);
          try {
            const { data: pd } = await apiClient.get(`/prescription/${sessionId}`);
            setPrescription(pd.prescription ?? null);
          } catch {
            // no prescription yet — UI handles null gracefully
          } finally {
            setPrescLoading(false);
          }
        }
      } catch {
        setError('Could not load session. Please try again.');
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId]);

  // ─── Derive entities from chat history for the aggregated panel ───────────

  const groupedEntities = useCallback(() => {
    const groups = Object.fromEntries(DISPLAY_CATEGORIES.map(c => [c.key, []]));
    const seen   = new Set();

    (session?.chatHistory ?? [])
      .filter(m => m.role === 'user')
      .forEach(m => {
        (m.entities ?? []).forEach(e => {
          const key = e.text?.toLowerCase?.();
          if (!key || seen.has(key)) return;
          seen.add(key);
          const label = (e.label ?? e.category ?? '').toLowerCase();
          const group = CATEGORY_GROUP_MAP[label];
          if (group && groups[group]) groups[group].push(e);
        });
      });

    return groups;
  }, [session])();

  // ─── Doctor display name from populated prescription.doctorId ────────────

  const doctorName = (() => {
    if (!prescription?.doctorId) return null;
    const d = prescription.doctorId;
    if (d.profile?.firstName || d.profile?.lastName) {
      return `Dr. ${[d.profile.firstName, d.profile.lastName].filter(Boolean).join(' ')}`;
    }
    return d.email ?? null;
  })();

  // ─── Loading / error states ───────────────────────────────────────────────

  if (loading) return <ScreenLoader />;

  if (error || !session) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.navigate('/(portal)/reports')} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={COLORS.gray900} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Interview Chat</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.errorWrap}>
          <Ionicons name="alert-circle-outline" size={36} color={COLORS.red700} />
          <Text style={styles.errorText}>{error || 'Session not found.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const messages          = session.chatHistory ?? [];
  const summary           = session.generatedReport?.summary ?? session.clinicalSummary ?? null;
  const verif             = meta?.verificationStatus;
  const isVerified        = verif === 'verified';
  const showPrescSection  = meta?.status === 'completed';

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.screen}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.navigate('/(portal)/reports')}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.gray900} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Session Detail</Text>
        <View style={styles.backBtn} />
      </View>

      {/* ── Meta bar ── */}
      {meta && (
        <View style={styles.metaBar}>
          <Text style={styles.metaText}>
            {new Date(meta.startedAt).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric',
            })}
          </Text>
          <View style={styles.metaDot} />
          <Text style={styles.metaText}>Stage {meta.currentStage}/{TOTAL_STAGES}</Text>
          <View style={styles.metaDot} />
          {/* Session lifecycle badge */}
          <View style={[styles.metaBadge, meta.status === 'active' ? styles.metaBadgeActive : styles.metaBadgeDone]}>
            <Text style={[styles.metaBadgeText, meta.status === 'active' ? styles.metaBadgeTextActive : styles.metaBadgeTextDone]}>
              {STATUS_LABEL[meta.status] ?? meta.status}
            </Text>
          </View>
          {/* Verification badge (shown when present) */}
          {verif && (
            <>
              <View style={styles.metaDot} />
              <View style={[styles.metaBadge, isVerified ? styles.metaBadgeVerified : styles.metaBadgePending]}>
                <Text style={[styles.metaBadgeText, isVerified ? styles.metaBadgeTextVerified : styles.metaBadgeTextPending]}>
                  {isVerified ? 'Verified' : 'Pending'}
                </Text>
              </View>
            </>
          )}
        </View>
      )}

      {/* ── All sections in one ScrollView ── */}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >

        {/* ═══════════════════════════════════════════════════════════
            SECTION 1 — CHAT HISTORY
        ═══════════════════════════════════════════════════════════ */}
        <Text style={styles.sectionHeading}>Chat History</Text>
        <View style={styles.chatCard}>
          {messages.length === 0 ? (
            <Text style={styles.emptyNote}>No messages recorded.</Text>
          ) : (
            messages.map((msg, i) => {
              const isUser   = msg.role === 'user';
              const entities = Array.isArray(msg.entities) ? msg.entities : [];

              return (
                <View
                  key={i}
                  style={[styles.msgOuter, isUser ? styles.msgOuterRight : styles.msgOuterLeft]}
                >
                  <View style={[styles.bubbleRow, isUser ? styles.rowRight : styles.rowLeft]}>
                    {!isUser && (
                      <View style={styles.avatarWrap}>
                        <Ionicons name="medical" size={12} color={COLORS.clinical} />
                      </View>
                    )}
                    <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble]}>
                      <Text style={isUser ? styles.userText : styles.assistantText}>
                        {msg.text}
                      </Text>
                      {msg.timestamp ? (
                        <Text style={[styles.timestamp, isUser ? styles.timestampLight : styles.timestampDark]}>
                          {new Date(msg.timestamp).toLocaleTimeString('en-US', {
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Per-bubble entity chips — kept exactly as before */}
                  {isUser && entities.length > 0 && (
                    <View style={styles.entityRow}>
                      {entities.map((e, j) => {
                        const cat = (e.label ?? e.category ?? '').toLowerCase();
                        const c   = ENTITY_COLORS[cat] ?? ENTITY_DEFAULT;
                        const conf = e.score != null ? ` ${Math.round(e.score * 100)}%` : '';
                        return (
                          <View key={j} style={[styles.entityChip, { backgroundColor: c.bg, borderColor: c.border }]}>
                            <Text style={[styles.entityChipCat,  { color: c.text }]}>{cat}</Text>
                            <Text style={[styles.entityChipText, { color: c.text }]}>{e.text}{conf}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>

        {/* ═══════════════════════════════════════════════════════════
            SECTION 2 — CLINICAL SUMMARY
        ═══════════════════════════════════════════════════════════ */}
        <Text style={styles.sectionHeading}>Clinical Summary</Text>
        <View style={styles.infoCard}>
          <Text style={styles.summaryText}>
            {summary || 'No clinical summary available for this session.'}
          </Text>
        </View>

        {/* ═══════════════════════════════════════════════════════════
            SECTION 3 — EXTRACTED CATEGORIES
        ═══════════════════════════════════════════════════════════ */}
        <Text style={styles.sectionHeading}>Extracted Categories</Text>
        <View style={styles.infoCard}>
          {DISPLAY_CATEGORIES.map(({ key, colors }) => {
            const items = groupedEntities[key] ?? [];
            return (
              <View key={key} style={styles.catRow}>
                <Text style={styles.catLabel}>{key}</Text>
                {items.length === 0 ? (
                  <Text style={styles.catEmpty}>—</Text>
                ) : (
                  <View style={styles.catChips}>
                    {items.map((e, i) => (
                      <View
                        key={i}
                        style={[styles.catChip, { backgroundColor: colors.bg, borderColor: colors.border }]}
                      >
                        <Text style={[styles.catChipText, { color: colors.text }]}>
                          {e.text}
                          {e.score != null ? `  ${Math.round(e.score * 100)}%` : ''}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* ═══════════════════════════════════════════════════════════
            SECTION 4 — PRESCRIPTION
            Shown only for completed sessions
        ═══════════════════════════════════════════════════════════ */}
        {showPrescSection && (
          <>
            <Text style={styles.sectionHeading}>Prescription</Text>

            {isVerified ? (
              /* ── Verified: show prescription card ── */
              <View style={styles.prescCard}>
                {/* Verified badge */}
                <View style={styles.prescVerifRow}>
                  <View style={styles.prescVerifBadge}>
                    <Ionicons name="checkmark-circle" size={15} color={COLORS.green700} />
                    <Text style={styles.prescVerifText}>Verified</Text>
                  </View>
                </View>

                {prescLoading ? (
                  <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: 12 }} />
                ) : !prescription ? (
                  <Text style={styles.prescWaitText}>Prescription details unavailable.</Text>
                ) : (
                  <>
                    {/* View / hide prescription toggle */}
                    <TouchableOpacity
                      style={styles.prescToggleBtn}
                      onPress={() => setPrescExpanded(p => !p)}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name={prescExpanded ? 'document-text' : 'document-text-outline'}
                        size={15}
                        color={COLORS.clinical}
                      />
                      <Text style={styles.prescToggleText}>
                        {prescExpanded ? 'Hide Prescription' : 'View Prescription'}
                      </Text>
                      <Ionicons
                        name={prescExpanded ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color={COLORS.clinical}
                      />
                    </TouchableOpacity>

                    {prescExpanded && (
                      <View style={styles.prescBody}>
                        {/* Prescription text */}
                        <View style={styles.prescField}>
                          <Text style={styles.prescFieldLabel}>PRESCRIPTION</Text>
                          <Text style={styles.prescFieldValue}>{prescription.prescriptionText}</Text>
                        </View>

                        {/* Instructions */}
                        {!!prescription.instructions && (
                          <View style={styles.prescField}>
                            <Text style={styles.prescFieldLabel}>INSTRUCTIONS</Text>
                            <Text style={styles.prescFieldValue}>{prescription.instructions}</Text>
                          </View>
                        )}

                        {/* Doctor + date footer */}
                        <View style={styles.prescFooter}>
                          <View style={styles.prescFooterLeft}>
                            <Ionicons name="person-circle-outline" size={16} color={COLORS.gray400} />
                            <Text style={styles.prescFooterText}>
                              {doctorName ?? 'Doctor'}
                            </Text>
                          </View>
                          <Text style={styles.prescFooterDate}>
                            {new Date(prescription.sentAt).toLocaleDateString('en-US', {
                              month: 'short', day: 'numeric', year: 'numeric',
                            })}
                          </Text>
                        </View>
                      </View>
                    )}
                  </>
                )}
              </View>
            ) : (
              /* ── Pending / no prescription yet ── */
              <View style={styles.prescPendingCard}>
                <View style={styles.prescPendingBadge}>
                  <Ionicons name="time-outline" size={15} color="#b45309" />
                  <Text style={styles.prescPendingBadgeText}>Pending Review</Text>
                </View>
                <Text style={styles.prescPendingNote}>Waiting for doctor review</Text>
              </View>
            )}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  flex:   { flex: 1 },

  // ── Header ────────────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 12,
    backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.gray200,
  },
  // ── Meta bar ──────────────────────────────────────────────────────────────────
  metaBar: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6,
    paddingHorizontal: 14, paddingVertical: 9,
    backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.gray100,
  },
  metaText: { fontSize: 12, color: COLORS.gray500 },
  metaDot:  { width: 3, height: 3, borderRadius: 2, backgroundColor: COLORS.gray300 },
  metaBadge:              { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  metaBadgeActive:        { backgroundColor: COLORS.blue50 },
  metaBadgeDone:          { backgroundColor: COLORS.green100 },
  metaBadgeVerified:      { backgroundColor: COLORS.green100 },
  metaBadgePending:       { backgroundColor: '#fff7ed' },
  metaBadgeText:          { fontSize: 11, fontWeight: '600' },
  metaBadgeTextActive:    { color: COLORS.primary },
  metaBadgeTextDone:      { color: COLORS.green700 },
  metaBadgeTextVerified:  { color: COLORS.green700 },
  metaBadgeTextPending:   { color: '#b45309' },

  // ── Error ─────────────────────────────────────────────────────────────────────
  errorWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  errorText: { fontSize: 14, color: COLORS.red700, textAlign: 'center' },

  // ── Scroll layout ─────────────────────────────────────────────────────────────
  scrollContent:  { padding: 16, gap: 10 },
  sectionHeading: {
    fontSize: 11, fontWeight: '700', color: COLORS.gray400,
    letterSpacing: 0.8, marginTop: 8, marginBottom: 2,
  },

  // ── Generic info card ─────────────────────────────────────────────────────────
  infoCard: {
    backgroundColor: COLORS.white, borderRadius: 14,
    padding: 14, borderWidth: 1, borderColor: COLORS.gray200, gap: 10,
  },
  emptyNote:   { fontSize: 13, color: COLORS.gray400, fontStyle: 'italic' },
  summaryText: { fontSize: 14, color: COLORS.gray700, lineHeight: 22 },

  // ── Chat card (wraps the bubble list) ────────────────────────────────────────
  chatCard: {
    backgroundColor: COLORS.white, borderRadius: 14,
    padding: 12, borderWidth: 1, borderColor: COLORS.gray200, gap: 10,
  },

  // ── Bubble styles (shared base via chatBubbleBase; only unique keys here) ────
  ...chatBubbleBase,
  ...screenHeaderBase,
  msgOuter:      { gap: 4 },
  msgOuterRight: { alignItems: 'flex-end' },
  msgOuterLeft:  { alignItems: 'flex-start' },
  bubble:        { maxWidth: '78%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  timestamp:     { fontSize: 10, marginTop: 4 },
  timestampLight:  { color: 'rgba(255,255,255,0.65)', textAlign: 'right' },
  timestampDark:   { color: COLORS.gray400 },
  entityRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 5,
    paddingRight: 14, maxWidth: '82%',
  },
  entityChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, borderWidth: 1,
  },
  entityChipCat:  { fontSize: 9,  fontWeight: '700', textTransform: 'uppercase', opacity: 0.75 },
  entityChipText: { fontSize: 11, fontWeight: '500' },

  // ── Extracted categories ──────────────────────────────────────────────────────
  catRow:   { gap: 5 },
  catLabel: { fontSize: 12, fontWeight: '700', color: COLORS.gray500 },
  catEmpty: { fontSize: 13, color: COLORS.gray300, fontStyle: 'italic' },
  catChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: {
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 12, borderWidth: 1,
  },
  catChipText: { fontSize: 13, fontWeight: '500' },

  // ── Prescription — verified ───────────────────────────────────────────────────
  prescCard: {
    backgroundColor: COLORS.white, borderRadius: 14,
    padding: 14, borderWidth: 1, borderColor: COLORS.gray200, gap: 10,
  },
  prescVerifRow:  { flexDirection: 'row', alignItems: 'center' },
  prescVerifBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 4,
    backgroundColor: COLORS.green100, borderRadius: 20,
    borderWidth: 1, borderColor: '#86efac',
  },
  prescVerifText: { fontSize: 13, fontWeight: '700', color: COLORS.green700 },

  prescToggleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 8, paddingHorizontal: 12,
    backgroundColor: '#f0f9ff', borderRadius: 10,
    borderWidth: 1, borderColor: '#bae6fd',
    alignSelf: 'flex-start',
  },
  prescToggleText: { fontSize: 14, fontWeight: '600', color: COLORS.clinical },

  prescBody: {
    backgroundColor: COLORS.gray50, borderRadius: 10,
    padding: 12, gap: 12,
    borderWidth: 1, borderColor: COLORS.gray100,
  },
  prescField:       { gap: 4 },
  prescFieldLabel:  {
    fontSize: 10, fontWeight: '700', color: COLORS.gray400, letterSpacing: 0.6,
  },
  prescFieldValue:  { fontSize: 14, color: COLORS.gray700, lineHeight: 21 },

  prescFooter: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.gray200,
  },
  prescFooterLeft: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  prescFooterText: { fontSize: 13, color: COLORS.gray500, fontWeight: '500' },
  prescFooterDate: { fontSize: 12, color: COLORS.gray400 },

  prescWaitText: { fontSize: 13, color: COLORS.gray400, fontStyle: 'italic' },

  // ── Prescription — pending ────────────────────────────────────────────────────
  prescPendingCard: {
    backgroundColor: COLORS.white, borderRadius: 14,
    padding: 14, borderWidth: 1, borderColor: '#fde68a',
    gap: 8,
  },
  prescPendingBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 4,
    backgroundColor: '#fff7ed', borderRadius: 20,
    borderWidth: 1, borderColor: '#fcd34d',
    alignSelf: 'flex-start',
  },
  prescPendingBadgeText: { fontSize: 13, fontWeight: '700', color: '#b45309' },
  prescPendingNote: {
    fontSize: 13, color: COLORS.gray400,
    fontStyle: 'italic', paddingLeft: 2,
  },
});
