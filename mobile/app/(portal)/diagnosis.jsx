import React, { useState } from 'react';
import { SafeAreaView, View, Text, ScrollView, StyleSheet } from 'react-native';
import VoiceRecorder from '../../src/components/VoiceRecorder';

export default function DiagnoseScreen() {
  const [transcribedText, setTranscribedText] = useState('');

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Start Diagnosis</Text>
        <Text style={styles.subtitle}>
          Record your symptoms in Urdu — we'll translate and analyze them
        </Text>

        <VoiceRecorder
          onTranscriptionComplete={(text) => {
            setTranscribedText(text);
            // NLP pipeline will be wired here in next sprint
          }}
          maxDuration={60}
        />

        {transcribedText ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultLabel}>Transcribed Symptoms (English):</Text>
            <Text style={styles.resultText}>{transcribedText}</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 24, alignItems: 'center' },
  title: { fontSize: 24, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 32 },
  resultCard: {
    width: '100%', backgroundColor: '#fff', borderRadius: 12,
    padding: 16, marginTop: 24,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  resultLabel: { fontSize: 12, fontWeight: '600', color: '#0891b2', marginBottom: 8 },
  resultText: { fontSize: 15, color: '#1e293b', lineHeight: 22 },
});
