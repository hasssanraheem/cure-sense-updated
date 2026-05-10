'use strict';

import React, { useState, useCallback } from 'react';
import {
  SafeAreaView, FlatList, View, Text,
  TouchableOpacity, ActivityIndicator, StyleSheet,
  Modal, ScrollView, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { clinicalApi } from '../../src/api/clinical.api';
import { COLORS } from '../../src/theme';

// ─── Constants ─────────────────────────────────────────────────────────────────

const MAX_TURNS = 7;

const STATUS_LABEL = {
  active:    'In Progress',
  completed: 'Complete',
  abandoned: 'Abandoned',
};

const RISK_STYLE = {
  low:    { bg: COLORS.green100, border: '#86efac', text: COLORS.green700 },
  medium: { bg: '#fef9c3',       border: '#fde047', text: '#a16207'       },
  high:   { bg: '#fee2e2',       border: '#fca5a5', text: COLORS.red700   },
};

// ─── Component ─────────────────────────────────────────────────────────────────

export default function Reports() {
  const router = useRouter();

  const [sessions,      setSessions]      = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [reportModal,   setReportModal]   = useState(false);
  const [reportSession, setReportSession] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [sharingId,     setSharingId]     = useState(null);

  // ─── Fetch sessions on focus ─────────────────────────────────────────────────

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        setLoading(true);
        setError('');
        try {
          const { data } = await clinicalApi.getSessions();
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

  // ─── Delete session ───────────────────────────────────────────────────────────

  const confirmDelete = useCallback((sessionId) => {
    Alert.alert(
      'Delete Interview',
      'This will permanently delete the chat and report. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await clinicalApi.deleteSession(sessionId);
              setSessions(prev => prev.filter(s => s.sessionId !== sessionId));
            } catch {
              Alert.alert('Error', 'Could not delete session. Please try again.');
            }
          },
        },
      ],
    );
  }, []);

  // ─── Share session with doctor ────────────────────────────────────────────────

  const shareWithDoctor = useCallback(async (sessionId) => {
    setSharingId(sessionId);
    try {
      await clinicalApi.shareSession(sessionId);
      setSessions(prev => prev.map(s =>
        s.sessionId === sessionId ? { ...s, sharedWithDoctors: true, sharedAt: new Date() } : s
      ));
    } catch {
      Alert.alert('Error', 'Could not share session. Please try again.');
    } finally {
      setSharingId(null);
    }
  }, []);

  // ─── Open report modal ────────────────────────────────────────────────────────

  const openReport = async (sessionId) => {
    setReportModal(true);
    setReportSession(null);
    setReportLoading(true);
    try {
      const { data } = await clinicalApi.getSession(sessionId);
      setReportSession(data.session);
    } catch {
      setReportSession({ error: true });
    } finally {
      setReportLoading(false);
    }
  };

  // ─── Render session card ──────────────────────────────────────────────────────

  const renderCard = useCallback(({ item }) => {
    const date = new Date(item.lastActivityAt).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });
    const time = new Date(item.lastActivityAt).toLocaleTimeString('en-US', {
      hour: '2-digit', minute: '2-digit',
    });

    const isActive   = item.status === 'active';
    const isComplete = item.status === 'completed';
    const pct        = Math.round((Math.min(item.currentStage, MAX_TURNS) / MAX_TURNS) * 100);
    const riskLevel  = item.generatedReport?.riskLevel;
    const riskStyle  = riskLevel ? RISK_STYLE[riskLevel] ?? RISK_STYLE.low : null;

    const verified  = item.verificationStatus === 'verified';
    const isPrivate = isComplete && !item.sharedWithDoctors;

    return (
      <View style={styles.card}>

        {/* ── Header row ── */}
        <View style={styles.cardHeader}>
          <View style={styles.cardIconWrap}>
            <Ionicons name="clipboard-outline" size={18} color={COLORS.clinical} />
          </View>

          <View style={styles.cardTitleWrap}>
            <Text style={styles.cardTitle}>Clinical Interview</Text>
            <Text style={styles.cardDate}>{date} · {time}</Text>
            {/* Shared with Doctor label */}
            {item.sharedWithDoctors && (
              <View style={styles.sharedRow}>
                <Ionicons name="share-outline" size={11} color={COLORS.gray400} />
                <Text style={styles.sharedLabel}>Shared with Doctor</Text>
              </View>
            )}
          </View>

          {/* Session lifecycle badge */}
          <View style={[
            styles.statusBadge,
            isComplete ? styles.statusBadgeComplete :
            isActive   ? styles.statusBadgeActive   :
                         styles.statusBadgeOther,
          ]}>
            <Text style={[
              styles.statusBadgeText,
              isComplete ? styles.statusBadgeTextComplete :
              isActive   ? styles.statusBadgeTextActive   :
                           styles.statusBadgeTextOther,
            ]}>
              {STATUS_LABEL[item.status] ?? item.status}
            </Text>
          </View>
        </View>

        {/* ── Sharing / verification status badge ── */}
        {isComplete && (
          <View style={[
            styles.verifBadge,
            isPrivate ? styles.verifBadgePrivate  :
            verified  ? styles.verifBadgeVerified :
                        styles.verifBadgePending,
          ]}>
            <Ionicons
              name={isPrivate ? 'lock-closed' : verified ? 'checkmark-circle' : 'time-outline'}
              size={13}
              color={isPrivate ? COLORS.gray500 : verified ? COLORS.green700 : '#b45309'}
            />
            <Text style={[
              styles.verifBadgeText,
              isPrivate ? styles.verifBadgeTextPrivate  :
              verified  ? styles.verifBadgeTextVerified :
                          styles.verifBadgeTextPending,
            ]}>
              {isPrivate ? 'Private' : verified ? 'Verified' : 'Pending'}
            </Text>
          </View>
        )}

        {/* ── Risk badge (completed sessions with a report) ── */}
        {isComplete && riskStyle && (
          <View style={[styles.riskBadge, { backgroundColor: riskStyle.bg, borderColor: riskStyle.border }]}>
            <Ionicons
              name={riskLevel === 'high' ? 'warning' : riskLevel === 'medium' ? 'alert-circle' : 'checkmark-circle'}
              size={13}
              color={riskStyle.text}
            />
            <Text style={[styles.riskBadgeText, { color: riskStyle.text }]}>
              {riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)} Risk
            </Text>
          </View>
        )}

        {/* ── Progress bar ── */}
        <View style={styles.cardProgressTrack}>
          <View style={[styles.cardProgressFill, { width: `${pct}%` }]} />
        </View>

        {/* ── Actions ── */}
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.btnView}
            onPress={() => router.push({
              pathname: '/(portal)/session-detail',
              params:   { sessionId: item.sessionId },
            })}
          >
            <Ionicons name="chatbubble-outline" size={14} color={COLORS.gray700} />
            <Text style={styles.btnViewText}>View Chat</Text>
          </TouchableOpacity>

          {isComplete && (
            <TouchableOpacity
              style={styles.btnReport}
              onPress={() => openReport(item.sessionId)}
            >
              <Ionicons name="document-text-outline" size={14} color="#fff" />
              <Text style={styles.btnReportText}>View Report</Text>
            </TouchableOpacity>
          )}

          {isComplete && !item.sharedWithDoctors && (
            <TouchableOpacity
              style={[styles.btnShare, sharingId === item.sessionId && styles.btnShareBusy]}
              onPress={() => shareWithDoctor(item.sessionId)}
              disabled={sharingId === item.sessionId}
            >
              {sharingId === item.sessionId
                ? <ActivityIndicator size="small" color={COLORS.clinical} />
                : <Ionicons name="paper-plane-outline" size={14} color={COLORS.clinical} />
              }
              <Text style={styles.btnShareText}>Send to Doctor</Text>
            </TouchableOpacity>
          )}

          {isActive && (
            <TouchableOpacity
              style={styles.btnContinue}
              onPress={() => router.push('/(portal)/diagnosis')}
            >
              <Ionicons name="arrow-forward" size={14} color="#fff" />
              <Text style={styles.btnContinueText}>Continue</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.btnDelete}
            onPress={() => confirmDelete(item.sessionId)}
          >
            <Ionicons name="trash-outline" size={14} color={COLORS.red700} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }, [router]);

  // ─── Report modal ─────────────────────────────────────────────────────────────

  const renderReportModal = () => {
    const s = reportSession;
    const report       = s?.generatedReport;
    const riskLevel    = report?.riskLevel;
    const riskStyle    = riskLevel ? RISK_STYLE[riskLevel] ?? RISK_STYLE.low : null;
    const recommendations = Array.isArray(report?.recommendations) ? report.recommendations : [];

    return (
      <Modal
        visible={reportModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setReportModal(false)}
      >
        <SafeAreaView style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setReportModal(false)} style={styles.modalCloseBtn}>
              <Ionicons name="close" size={22} color={COLORS.gray700} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Clinical Report</Text>
            <View style={styles.modalCloseBtn} />
          </View>

          {reportLoading ? (
            <View style={styles.modalLoading}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.modalLoadingText}>Loading report…</Text>
            </View>
          ) : !s || s.error ? (
            <View style={styles.modalLoading}>
              <Ionicons name="alert-circle-outline" size={40} color={COLORS.red700} />
              <Text style={styles.modalLoadingText}>Could not load report.</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Meta */}
              <View style={styles.reportMeta}>
                <Text style={styles.reportMetaDate}>
                  {new Date(s.completedAt ?? s.lastActivityAt).toLocaleDateString('en-US', {
                    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
                  })}
                </Text>
                <View style={styles.reportMetaRow}>
                  <View style={styles.reportMetaStat}>
                    <Text style={styles.reportMetaStatValue}>{Math.min(s.currentStage, MAX_TURNS)}/{MAX_TURNS}</Text>
                    <Text style={styles.reportMetaStatLabel}>Turns</Text>
                  </View>
                  <View style={styles.reportMetaDivider} />
                  <View style={styles.reportMetaStat}>
                    <Text style={styles.reportMetaStatValue}>
                      {Math.round((Math.min(s.currentStage, MAX_TURNS) / MAX_TURNS) * 100)}%
                    </Text>
                    <Text style={styles.reportMetaStatLabel}>Complete</Text>
                  </View>
                  <View style={styles.reportMetaDivider} />
                  <View style={styles.reportMetaStat}>
                    <Text style={[styles.reportMetaStatValue, riskStyle && { color: riskStyle.text }]}>
                      {riskLevel ? riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1) : '—'}
                    </Text>
                    <Text style={styles.reportMetaStatLabel}>Risk</Text>
                  </View>
                </View>
                {riskStyle && (
                  <View style={[styles.reportRiskBadge, { backgroundColor: riskStyle.bg, borderColor: riskStyle.border }]}>
                    <Ionicons
                      name={riskLevel === 'high' ? 'warning' : riskLevel === 'medium' ? 'alert-circle' : 'checkmark-circle'}
                      size={15}
                      color={riskStyle.text}
                    />
                    <Text style={[styles.reportRiskBadgeText, { color: riskStyle.text }]}>
                      {riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)} Risk Level
                    </Text>
                  </View>
                )}
              </View>

              {/* Clinical summary */}
              <Text style={styles.sectionLabel}>CLINICAL SUMMARY</Text>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryBoxText}>
                  {report?.summary || 'No clinical summary available for this session.'}
                </Text>
              </View>

              {/* Recommendations */}
              {recommendations.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>RECOMMENDATIONS</Text>
                  <View style={styles.recommendationsBox}>
                    {recommendations.map((rec, i) => (
                      <View key={i} style={styles.recRow}>
                        <View style={styles.recBullet} />
                        <Text style={styles.recText}>{rec}</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {/* Prescription from doctor */}
              {s.prescription?.prescriptionText ? (
                <>
                  <Text style={styles.sectionLabel}>PRESCRIPTION FROM DOCTOR</Text>
                  <View style={styles.prescriptionBox}>
                    <View style={styles.prescriptionHeader}>
                      <Ionicons name="medical" size={16} color={COLORS.clinical} />
                      <Text style={styles.prescriptionTitle}>Doctor's Prescription</Text>
                    </View>
                    <Text style={styles.prescriptionText}>{s.prescription.prescriptionText}</Text>
                    {!!s.prescription.instructions && (
                      <>
                        <View style={styles.prescriptionDivider} />
                        <Text style={styles.prescriptionInstructionsLabel}>Instructions</Text>
                        <Text style={styles.prescriptionInstructions}>{s.prescription.instructions}</Text>
                      </>
                    )}
                    {s.prescription.sentAt && (
                      <Text style={styles.prescriptionDate}>
                        Prescribed on {new Date(s.prescription.sentAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                      </Text>
                    )}
                  </View>
                </>
              ) : s.sharedWithDoctors ? (
                <>
                  <Text style={styles.sectionLabel}>PRESCRIPTION</Text>
                  <View style={styles.prescriptionPending}>
                    <Ionicons name="time-outline" size={18} color="#b45309" />
                    <Text style={styles.prescriptionPendingText}>
                      Awaiting doctor's response
                    </Text>
                  </View>
                </>
              ) : null}
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    );
  };

  // ─── Render ───────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>My Reports</Text>
        <Text style={styles.topBarSub}>Clinical interview history</Text>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} color={COLORS.primary} />
      ) : error ? (
        <View style={styles.empty}>
          <Ionicons name="alert-circle-outline" size={48} color={COLORS.red700} />
          <Text style={styles.emptyHeading}>Could not load reports</Text>
          <Text style={styles.emptySub}>{error}</Text>
        </View>
      ) : sessions.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="clipboard-outline" size={52} color={COLORS.gray300} />
          <Text style={styles.emptyHeading}>No interviews yet</Text>
          <Text style={styles.emptySub}>
            Complete a clinical interview on the Diagnose tab to see your report here.
          </Text>
          <TouchableOpacity
            style={styles.startBtn}
            onPress={() => router.push('/(portal)/diagnosis')}
          >
            <Ionicons name="flash-outline" size={16} color="#fff" />
            <Text style={styles.startBtnText}>Start Interview</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={item => item.sessionId}
          renderItem={renderCard}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          style={styles.flex}
        />
      )}

      {renderReportModal()}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen:    { flex: 1, backgroundColor: COLORS.gray50 },
  flex:      { flex: 1 },
  loader:    { marginTop: 48 },
  list:      { padding: 16, paddingBottom: 40 },
  separator: { height: 12 },

  // ── Top bar ───────────────────────────────────────────────────────────────────
  topBar: {
    paddingHorizontal: 16,
    paddingVertical:   14,
    backgroundColor:   COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  topBarTitle: { fontSize: 20, fontWeight: '700', color: COLORS.gray900 },
  topBarSub:   { fontSize: 12, color: COLORS.gray400, marginTop: 2 },

  // ── Card ──────────────────────────────────────────────────────────────────────
  card: {
    backgroundColor: COLORS.white,
    borderRadius:    16,
    padding:         16,
    borderWidth:     1,
    borderColor:     COLORS.gray200,
    shadowColor:     '#000',
    shadowOpacity:   0.04,
    shadowRadius:    6,
    shadowOffset:    { width: 0, height: 1 },
    elevation:       2,
  },
  cardHeader:   { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10, gap: 10 },
  cardIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: COLORS.clinicalLight, alignItems: 'center', justifyContent: 'center',
    marginTop: 1,
  },
  cardTitleWrap: { flex: 1, gap: 2 },
  cardTitle:     { fontSize: 15, fontWeight: '600', color: COLORS.gray900 },
  cardDate:      { fontSize: 12, color: COLORS.gray400 },

  // Shared with Doctor label
  sharedRow:  { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  sharedLabel: { fontSize: 11, color: COLORS.gray400 },

  // Session lifecycle badge (In Progress / Complete / Abandoned)
  statusBadge:             { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  statusBadgeComplete:     { backgroundColor: COLORS.green100 },
  statusBadgeActive:       { backgroundColor: COLORS.blue50 },
  statusBadgeOther:        { backgroundColor: COLORS.gray100 },
  statusBadgeText:         { fontSize: 11, fontWeight: '600' },
  statusBadgeTextComplete: { color: COLORS.green700 },
  statusBadgeTextActive:   { color: COLORS.primary },
  statusBadgeTextOther:    { color: COLORS.gray500 },

  // Verification badge (Pending | Verified)
  verifBadge: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               5,
    alignSelf:         'flex-start',
    paddingHorizontal: 10,
    paddingVertical:   4,
    borderRadius:      20,
    borderWidth:       1,
    marginBottom:      8,
  },
  verifBadgeVerified:     { backgroundColor: COLORS.green100, borderColor: '#86efac' },
  verifBadgePending:      { backgroundColor: '#fff7ed',       borderColor: '#fcd34d' },
  verifBadgePrivate:      { backgroundColor: COLORS.gray100,  borderColor: COLORS.gray300 },
  verifBadgeText:         { fontSize: 12, fontWeight: '600' },
  verifBadgeTextVerified: { color: COLORS.green700 },
  verifBadgeTextPending:  { color: '#b45309' },
  verifBadgeTextPrivate:  { color: COLORS.gray500 },

  // Risk badge
  riskBadge: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               5,
    alignSelf:         'flex-start',
    paddingHorizontal: 10,
    paddingVertical:   4,
    borderRadius:      20,
    borderWidth:       1,
    marginBottom:      8,
  },
  riskBadgeText: { fontSize: 12, fontWeight: '600' },

  // Progress bar (label removed)
  cardProgressTrack: { height: 4, backgroundColor: COLORS.gray100, borderRadius: 2, marginBottom: 12 },
  cardProgressFill:  { height: 4, backgroundColor: COLORS.clinical, borderRadius: 2 },

  // Actions
  cardActions:    { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btnView: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, borderColor: COLORS.gray200, backgroundColor: COLORS.gray50,
  },
  btnViewText:     { fontSize: 13, fontWeight: '500', color: COLORS.gray700 },
  btnReport: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  btnReportText:   { fontSize: 13, fontWeight: '600', color: '#fff' },
  btnContinue: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    backgroundColor: COLORS.clinical,
  },
  btnContinueText: { fontSize: 13, fontWeight: '600', color: '#fff' },
  btnDelete: {
    marginLeft: 'auto',
    width: 34, height: 34, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.red50,
    borderWidth: 1, borderColor: COLORS.red200,
  },
  btnShare: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, borderColor: COLORS.clinical,
    backgroundColor: COLORS.clinicalLight,
  },
  btnShareBusy: { opacity: 0.6 },
  btnShareText: { fontSize: 13, fontWeight: '600', color: COLORS.clinical },

  // ── Empty state ───────────────────────────────────────────────────────────────
  empty:        { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 8 },
  emptyHeading: { fontSize: 18, fontWeight: '700', color: COLORS.gray700, marginTop: 12 },
  emptySub:     { fontSize: 14, color: COLORS.gray400, textAlign: 'center', lineHeight: 20 },
  startBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 16, paddingHorizontal: 24, paddingVertical: 12,
    backgroundColor: COLORS.primary, borderRadius: 12,
  },
  startBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  // ── Report modal ──────────────────────────────────────────────────────────────
  modalScreen: { flex: 1, backgroundColor: COLORS.gray50 },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.gray200,
  },
  modalCloseBtn:    { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  modalTitle:       { fontSize: 17, fontWeight: '700', color: COLORS.gray900 },
  modalLoading:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  modalLoadingText: { fontSize: 15, color: COLORS.gray400 },
  modalScroll:      { flex: 1 },
  modalContent:     { padding: 16, paddingBottom: 48, gap: 16 },

  reportMeta: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.gray200, alignItems: 'center', gap: 12,
  },
  reportMetaDate:      { fontSize: 14, fontWeight: '600', color: COLORS.gray700, textAlign: 'center' },
  reportMetaRow:       { flexDirection: 'row', alignItems: 'center', gap: 16 },
  reportMetaStat:      { alignItems: 'center', gap: 2 },
  reportMetaStatValue: { fontSize: 22, fontWeight: '700', color: COLORS.gray900 },
  reportMetaStatLabel: { fontSize: 11, color: COLORS.gray400, fontWeight: '500' },
  reportMetaDivider:   { width: 1, height: 32, backgroundColor: COLORS.gray200 },

  reportRiskBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1,
  },
  reportRiskBadgeText: { fontSize: 13, fontWeight: '700' },

  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: COLORS.gray400,
    letterSpacing: 0.8, marginBottom: -8,
  },

  stagesGrid:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stagePill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
    backgroundColor: COLORS.gray100, borderWidth: 1, borderColor: COLORS.gray200,
  },
  stagePillDone:     { backgroundColor: COLORS.green100, borderColor: '#86efac' },
  stagePillText:     { fontSize: 12, fontWeight: '500', color: COLORS.gray400 },
  stagePillTextDone: { color: COLORS.green700 },

  summaryBox: {
    backgroundColor: '#fff', borderRadius: 14,
    padding: 16, borderWidth: 1, borderColor: COLORS.gray200,
  },
  summaryBoxText: { fontSize: 14, color: COLORS.gray700, lineHeight: 22 },

  recommendationsBox: {
    backgroundColor: '#fff', borderRadius: 14,
    padding: 16, borderWidth: 1, borderColor: COLORS.gray200, gap: 10,
  },
  recRow:   { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  recBullet: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: COLORS.primary, marginTop: 7, flexShrink: 0,
  },
  recText: { fontSize: 14, color: COLORS.gray700, lineHeight: 22, flex: 1 },

  // Prescription
  prescriptionBox: {
    backgroundColor: '#f0f9ff',
    borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#bae6fd', gap: 8,
  },
  prescriptionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prescriptionTitle:  { fontSize: 14, fontWeight: '700', color: COLORS.clinical },
  prescriptionText:   { fontSize: 14, color: COLORS.gray800, lineHeight: 22 },
  prescriptionDivider:{ height: 1, backgroundColor: '#bae6fd' },
  prescriptionInstructionsLabel: { fontSize: 11, fontWeight: '700', color: COLORS.gray400, textTransform: 'uppercase', letterSpacing: 0.5 },
  prescriptionInstructions: { fontSize: 13, color: COLORS.gray700, lineHeight: 20 },
  prescriptionDate:   { fontSize: 11, color: COLORS.gray400, marginTop: 4 },
  prescriptionPending: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#fff7ed', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#fcd34d',
  },
  prescriptionPendingText: { fontSize: 14, color: '#b45309', fontWeight: '500' },
});
