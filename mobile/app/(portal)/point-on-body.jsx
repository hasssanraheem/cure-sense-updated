import React, { useState, useCallback } from 'react';
import {
  SafeAreaView, View, Text, TouchableOpacity, Modal,
  FlatList, StyleSheet, Dimensions, TouchableWithoutFeedback,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Ellipse, Rect, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { setPendingSymptomText } from '../../src/bodySymptomState';
import { COLORS } from '../../src/theme';

const { width: SW, height: SH } = Dimensions.get('window');

const SYMPTOM_GROUPS = {
  head: {
    label: 'Head & Face',
    symptoms: ['Headache', 'Dizziness', 'Pressure', 'Facial pain', 'Ringing in ears', 'Blurred vision', 'Tingling', 'Numbness', 'Nasal congestion', 'Swelling'],
  },
  neck: {
    label: 'Neck',
    symptoms: ['Pain', 'Stiffness', 'Swelling', 'Tenderness', 'Numbness', 'Tingling', 'Tightness', 'Soreness'],
  },
  shoulder: {
    label: 'Shoulder',
    symptoms: ['Pain', 'Stiffness', 'Swelling', 'Tenderness', 'Weakness', 'Numbness', 'Tingling', 'Cramping'],
  },
  arm: {
    label: 'Arm',
    symptoms: ['Pain', 'Swelling', 'Stiffness', 'Numbness', 'Tingling', 'Weakness', 'Cramping', 'Tenderness'],
  },
  hand: {
    label: 'Hand',
    symptoms: ['Pain', 'Swelling', 'Stiffness', 'Numbness', 'Tingling', 'Weakness', 'Cramping', 'Tenderness'],
  },
  chest: {
    label: 'Chest',
    symptoms: ['Pain', 'Tightness', 'Burning', 'Pressure', 'Shortness of breath', 'Discomfort', 'Palpitations', 'Heaviness'],
  },
  stomach: {
    label: 'Stomach',
    symptoms: ['Pain', 'Bloating', 'Nausea', 'Cramps', 'Burning', 'Discomfort', 'Swelling', 'Tenderness'],
  },
  abdomen: {
    label: 'Abdomen',
    symptoms: ['Pain', 'Bloating', 'Cramping', 'Nausea', 'Discomfort', 'Swelling', 'Tenderness', 'Pressure'],
  },
  upperBack: {
    label: 'Upper Back',
    symptoms: ['Pain', 'Stiffness', 'Soreness', 'Pressure', 'Tingling', 'Numbness', 'Tightness', 'Aching'],
  },
  lowerBack: {
    label: 'Lower Back',
    symptoms: ['Pain', 'Stiffness', 'Soreness', 'Pressure', 'Tingling', 'Numbness', 'Tightness', 'Aching'],
  },
  kidney: {
    label: 'Kidney Area',
    symptoms: ['Pain', 'Aching', 'Pressure', 'Soreness', 'Tenderness', 'Discomfort', 'Burning', 'Heaviness'],
  },
  leg: {
    label: 'Leg',
    symptoms: ['Pain', 'Swelling', 'Stiffness', 'Numbness', 'Tingling', 'Weakness', 'Cramping', 'Tenderness'],
  },
  foot: {
    label: 'Foot',
    symptoms: ['Pain', 'Swelling', 'Stiffness', 'Numbness', 'Tingling', 'Weakness', 'Cramping', 'Tenderness'],
  },
};

const FRONT_PARTS = [
  { id: 'head',           label: 'Head',       group: 'head',     shape: 'ellipse', cx: 100, cy: 40,  rx: 30, ry: 35 },
  { id: 'neck',           label: 'Neck',       group: 'neck',     shape: 'rect',    x: 88,  y: 73,  w: 24, h: 20, r: 4 },
  { id: 'left-shoulder',  label: 'L.Shoulder', group: 'shoulder', shape: 'ellipse', cx: 52,  cy: 108, rx: 22, ry: 13 },
  { id: 'right-shoulder', label: 'R.Shoulder', group: 'shoulder', shape: 'ellipse', cx: 148, cy: 108, rx: 22, ry: 13 },
  { id: 'chest',          label: 'Chest',      group: 'chest',    shape: 'rect',    x: 70,  y: 92,  w: 60, h: 55, r: 6 },
  { id: 'stomach',        label: 'Stomach',    group: 'stomach',  shape: 'rect',    x: 70,  y: 149, w: 60, h: 40, r: 6 },
  { id: 'abdomen',        label: 'Abdomen',    group: 'abdomen',  shape: 'rect',    x: 70,  y: 191, w: 60, h: 45, r: 6 },
  { id: 'left-arm',       label: 'L.Arm',      group: 'arm',      shape: 'rect',    x: 26,  y: 106, w: 22, h: 100, r: 8 },
  { id: 'right-arm',      label: 'R.Arm',      group: 'arm',      shape: 'rect',    x: 152, y: 106, w: 22, h: 100, r: 8 },
  { id: 'left-hand',      label: 'L.Hand',     group: 'hand',     shape: 'ellipse', cx: 37,  cy: 224, rx: 14, ry: 18 },
  { id: 'right-hand',     label: 'R.Hand',     group: 'hand',     shape: 'ellipse', cx: 163, cy: 224, rx: 14, ry: 18 },
  { id: 'left-leg',       label: 'L.Leg',      group: 'leg',      shape: 'rect',    x: 67,  y: 239, w: 28, h: 110, r: 10 },
  { id: 'right-leg',      label: 'R.Leg',      group: 'leg',      shape: 'rect',    x: 105, y: 239, w: 28, h: 110, r: 10 },
  { id: 'left-foot',      label: 'L.Foot',     group: 'foot',     shape: 'rect',    x: 57,  y: 350, w: 38, h: 18, r: 6 },
  { id: 'right-foot',     label: 'R.Foot',     group: 'foot',     shape: 'rect',    x: 105, y: 350, w: 38, h: 18, r: 6 },
];

const BACK_PARTS = [
  { id: 'head-back',           label: 'Head',       group: 'head',      shape: 'ellipse', cx: 100, cy: 40,  rx: 30, ry: 35 },
  { id: 'neck-back',           label: 'Neck',       group: 'neck',      shape: 'rect',    x: 88,  y: 73,  w: 24, h: 20, r: 4 },
  { id: 'left-shoulder-back',  label: 'L.Shoulder', group: 'shoulder',  shape: 'ellipse', cx: 52,  cy: 108, rx: 22, ry: 13 },
  { id: 'right-shoulder-back', label: 'R.Shoulder', group: 'shoulder',  shape: 'ellipse', cx: 148, cy: 108, rx: 22, ry: 13 },
  { id: 'upper-back',          label: 'Upper Back', group: 'upperBack', shape: 'rect',    x: 70,  y: 92,  w: 60, h: 52, r: 6 },
  { id: 'left-kidney',         label: 'L.Kidney',   group: 'kidney',    shape: 'rect',    x: 70,  y: 146, w: 28, h: 48, r: 6 },
  { id: 'right-kidney',        label: 'R.Kidney',   group: 'kidney',    shape: 'rect',    x: 102, y: 146, w: 28, h: 48, r: 6 },
  { id: 'lower-back',          label: 'Lower Back', group: 'lowerBack', shape: 'rect',    x: 70,  y: 196, w: 60, h: 40, r: 6 },
  { id: 'left-arm-back',       label: 'L.Arm',      group: 'arm',       shape: 'rect',    x: 26,  y: 106, w: 22, h: 100, r: 8 },
  { id: 'right-arm-back',      label: 'R.Arm',      group: 'arm',       shape: 'rect',    x: 152, y: 106, w: 22, h: 100, r: 8 },
  { id: 'left-hand-back',      label: 'L.Hand',     group: 'hand',      shape: 'ellipse', cx: 37,  cy: 224, rx: 14, ry: 18 },
  { id: 'right-hand-back',     label: 'R.Hand',     group: 'hand',      shape: 'ellipse', cx: 163, cy: 224, rx: 14, ry: 18 },
  { id: 'left-leg-back',       label: 'L.Leg',      group: 'leg',       shape: 'rect',    x: 67,  y: 239, w: 28, h: 110, r: 10 },
  { id: 'right-leg-back',      label: 'R.Leg',      group: 'leg',       shape: 'rect',    x: 105, y: 239, w: 28, h: 110, r: 10 },
  { id: 'left-foot-back',      label: 'L.Foot',     group: 'foot',      shape: 'rect',    x: 57,  y: 350, w: 38, h: 18, r: 6 },
  { id: 'right-foot-back',     label: 'R.Foot',     group: 'foot',      shape: 'rect',    x: 105, y: 350, w: 38, h: 18, r: 6 },
];

const ALL_PARTS = [...FRONT_PARTS, ...BACK_PARTS];

const VB_W = 200;
const VB_H = 378;

// Compute SVG dimensions at module level from screen size
const AVAILABLE_H = SH - 270;
const RAW_H = (SW - 32) * VB_H / VB_W;
const SVG_H = Math.min(AVAILABLE_H, RAW_H);
const SVG_W = SVG_H * VB_W / VB_H;

export default function PointOnBody() {
  const router = useRouter();
  const [view, setView] = useState('front');
  const [selectedParts, setSelectedParts] = useState({});
  const [activePart, setActivePart] = useState(null);
  const [showSymptoms, setShowSymptoms] = useState(false);

  const parts = view === 'front' ? FRONT_PARTS : BACK_PARTS;

  const totalParts = Object.values(selectedParts).filter(s => s?.length > 0).length;
  const totalSymptoms = Object.values(selectedParts).reduce((n, s) => n + (s?.length ?? 0), 0);

  const handlePartPress = useCallback((part) => {
    setActivePart(part);
    setShowSymptoms(true);
  }, []);

  const toggleSymptom = useCallback((symptom) => {
    setSelectedParts(prev => {
      const cur = prev[activePart.id] ?? [];
      const next = cur.includes(symptom) ? cur.filter(s => s !== symptom) : [...cur, symptom];
      return { ...prev, [activePart.id]: next };
    });
  }, [activePart]);

  const handleConfirm = useCallback(() => {
    const entries = Object.entries(selectedParts).filter(([, s]) => s?.length > 0);
    if (entries.length === 0) return;

    const parts_text = entries.map(([partId, symptoms]) => {
      const part = ALL_PARTS.find(p => p.id === partId);
      const groupLabel = SYMPTOM_GROUPS[part.group].label;
      return `${groupLabel} with ${symptoms.map(s => s.toLowerCase()).join(' and ')}`;
    }).join(', ');

    setPendingSymptomText(`Patient reported symptoms: ${parts_text}.`);
    router.back();
  }, [selectedParts, router]);

  return (
    <SafeAreaView style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Point on Body</Text>
        <View style={{ width: 38 }} />
      </View>

      {/* Front / Back toggle */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, view === 'front' && styles.toggleActive]}
          onPress={() => setView('front')}
        >
          <Text style={[styles.toggleText, view === 'front' && styles.toggleTextActive]}>Front</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, view === 'back' && styles.toggleActive]}
          onPress={() => setView('back')}
        >
          <Text style={[styles.toggleText, view === 'back' && styles.toggleTextActive]}>Back</Text>
        </TouchableOpacity>
      </View>

      {/* Hint */}
      <Text style={styles.hint}>Tap a region to select symptoms</Text>

      {/* Body diagram */}
      <View style={styles.diagramArea}>
        <Svg width={SVG_W} height={SVG_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
          {parts.map(part => {
            const isSelected = (selectedParts[part.id]?.length ?? 0) > 0;
            const isActive = activePart?.id === part.id && showSymptoms;
            const fill = isSelected ? COLORS.clinical : isActive ? '#cffafe' : '#f1f5f9';
            const stroke = isSelected || isActive ? COLORS.clinical : '#cbd5e1';
            const strokeW = isSelected || isActive ? 2 : 1.5;

            return (
              <G key={part.id} onPress={() => handlePartPress(part)}>
                {part.shape === 'ellipse' ? (
                  <Ellipse
                    cx={part.cx} cy={part.cy}
                    rx={part.rx} ry={part.ry}
                    fill={fill} stroke={stroke} strokeWidth={strokeW}
                  />
                ) : (
                  <Rect
                    x={part.x} y={part.y}
                    width={part.w} height={part.h}
                    rx={part.r ?? 0}
                    fill={fill} stroke={stroke} strokeWidth={strokeW}
                  />
                )}
              </G>
            );
          })}
        </Svg>
      </View>

      {/* Summary bar + confirm */}
      <View style={styles.summaryBar}>
        <Text style={styles.summaryText}>
          {totalParts > 0
            ? `${totalParts} area${totalParts !== 1 ? 's' : ''} · ${totalSymptoms} symptom${totalSymptoms !== 1 ? 's' : ''}`
            : 'No areas selected yet'}
        </Text>
        <TouchableOpacity
          style={[styles.confirmBtn, totalParts === 0 && styles.confirmBtnOff]}
          onPress={handleConfirm}
          disabled={totalParts === 0}
        >
          <Text style={styles.confirmBtnText}>Confirm</Text>
        </TouchableOpacity>
      </View>

      {/* Symptom bottom sheet */}
      <Modal
        visible={showSymptoms}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSymptoms(false)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableWithoutFeedback onPress={() => setShowSymptoms(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {activePart ? SYMPTOM_GROUPS[activePart.group].label : ''}
              </Text>
              <TouchableOpacity onPress={() => setShowSymptoms(false)}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={activePart ? SYMPTOM_GROUPS[activePart.group].symptoms : []}
              keyExtractor={item => item}
              renderItem={({ item }) => {
                const chosen = selectedParts[activePart?.id]?.includes(item) ?? false;
                return (
                  <TouchableOpacity style={styles.symptomRow} onPress={() => toggleSymptom(item)}>
                    <Text style={[styles.symptomLabel, chosen && styles.symptomLabelChosen]}>
                      {item}
                    </Text>
                    {chosen
                      ? <Ionicons name="checkmark-circle" size={22} color={COLORS.clinical} />
                      : <Ionicons name="ellipse-outline" size={22} color="#cbd5e1" />
                    }
                  </TouchableOpacity>
                );
              }}
              contentContainerStyle={{ paddingBottom: 40 }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backBtn:     { padding: 6 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b' },

  toggleRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    marginTop: 14,
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  toggleBtn: {
    paddingHorizontal: 28,
    paddingVertical: 7,
    borderRadius: 8,
  },
  toggleActive:     { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  toggleText:       { fontSize: 14, fontWeight: '600', color: '#94a3b8' },
  toggleTextActive: { color: '#0f172a' },

  hint: {
    textAlign: 'center',
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 10,
    marginBottom: 4,
  },

  diagramArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  summaryText:   { fontSize: 14, color: '#475569', flex: 1 },
  confirmBtn:    { backgroundColor: COLORS.clinical, paddingHorizontal: 24, paddingVertical: 11, borderRadius: 10 },
  confirmBtnOff: { backgroundColor: '#cbd5e1' },
  confirmBtnText:{ fontSize: 15, fontWeight: '700', color: '#fff' },

  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '55%',
    paddingTop: 8,
  },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginBottom: 8 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: '#1e293b' },

  symptomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  symptomLabel:       { fontSize: 15, color: '#334155' },
  symptomLabelChosen: { color: COLORS.clinical, fontWeight: '600' },
});
