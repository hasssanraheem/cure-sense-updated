import React, {
  useState, useRef, useEffect, useCallback,
} from 'react';
import {
  View, Text, TouchableOpacity, ActivityIndicator,
  Animated, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import apiClient from '../api/client';
import { COLORS } from '../theme';

// ─── State machine ─────────────────────────────────────────────────────────────

const PHASE = {
  IDLE:        'idle',
  REQUESTING:  'requesting-permission',
  READY:       'ready',
  RECORDING:   'recording',
  PROCESSING:  'processing',
  DONE:        'done',
  ERROR:       'error',
};

// ─── Helpers ───────────────────────────────────────────────────────────────────

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function VoiceRecorder({ onTranscriptionComplete, maxDuration = 60 }) {
  const [phase,   setPhase]   = useState(PHASE.IDLE);
  const [elapsed, setElapsed] = useState(0);
  const [result,  setResult]  = useState('');
  const [error,   setError]   = useState('');

  const recordingRef   = useRef(null);   // Audio.Recording instance
  const timerRef       = useRef(null);   // setInterval id for elapsed counter
  const autoStopRef    = useRef(null);   // setTimeout id for maxDuration cap
  const pulseAnim      = useRef(new Animated.Value(1)).current;
  const pulseLoopRef   = useRef(null);

  // ─── Pulse animation ────────────────────────────────────────────────────────

  const startPulse = useCallback(() => {
    pulseLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.35, duration: 700, useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1.0, duration: 700, useNativeDriver: true,
        }),
      ])
    );
    pulseLoopRef.current.start();
  }, [pulseAnim]);

  const stopPulse = useCallback(() => {
    pulseLoopRef.current?.stop();
    pulseAnim.setValue(1);
  }, [pulseAnim]);

  // ─── Timer helpers ──────────────────────────────────────────────────────────

  const clearTimers = useCallback(() => {
    clearInterval(timerRef.current);
    clearTimeout(autoStopRef.current);
  }, []);

  // ─── Cleanup on unmount ─────────────────────────────────────────────────────

  useEffect(() => () => {
    clearTimers();
    stopPulse();
    if (recordingRef.current) {
      recordingRef.current.stopAndUnloadAsync().catch(() => {});
    }
  }, [clearTimers, stopPulse]);

  // ─── Core: stop + submit ────────────────────────────────────────────────────

  const stopAndSubmit = useCallback(async () => {
    clearTimers();
    stopPulse();
    setPhase(PHASE.PROCESSING);

    const rec = recordingRef.current;
    recordingRef.current = null;

    try {
      await rec.stopAndUnloadAsync();
    } catch {
      // Already stopped — continue to reset audio mode and grab URI
    }

    // Always reset iOS audio mode so playback works normally after recording
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    } catch { /* non-fatal */ }

    const uri = rec.getURI();

    if (!uri) {
      setError('Recording produced no audio. Please try again.');
      setPhase(PHASE.ERROR);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('audio', { uri, name: 'recording.m4a', type: 'audio/m4a' });

      const { data } = await apiClient.post('/voice/transcribe', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (!data.success) throw new Error(data.error || 'Transcription failed');

      const text = data.englishText ?? '';
      setResult(text);
      setPhase(PHASE.DONE);
      onTranscriptionComplete?.(text);
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Transcription failed. Please try again.';
      setError(
        err.code === 'ECONNREFUSED' || err.message?.includes('Network')
          ? 'Cannot reach the server. Check your network connection and try again.'
          : err.message?.includes('timed out')
          ? 'Transcription timed out — the server may still be loading the AI model. Try again in a moment.'
          : msg
      );
      setPhase(PHASE.ERROR);
    }
  }, [clearTimers, stopPulse, onTranscriptionComplete]);

  // ─── Core: start recording ──────────────────────────────────────────────────

  const startRecording = useCallback(async () => {
    setError('');
    setResult('');
    setElapsed(0);
    setPhase(PHASE.REQUESTING);

    // 1. Mic permission
    let granted;
    try {
      const result = await Audio.requestPermissionsAsync();
      granted = result.granted;
    } catch {
      granted = false;
    }

    if (!granted) {
      setError(
        'Microphone permission denied. Go to Settings → CureSense → Microphone and allow access.'
      );
      setPhase(PHASE.ERROR);
      return;
    }

    setPhase(PHASE.READY);

    // 2. Configure audio session for recording
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
    } catch (err) {
      setError(`Could not configure audio: ${err.message}`);
      setPhase(PHASE.ERROR);
      return;
    }

    // 3. Start recording
    let recording;
    try {
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recording = rec;
    } catch (err) {
      setError(`Could not start recording: ${err.message}`);
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
      setPhase(PHASE.ERROR);
      return;
    }

    recordingRef.current = recording;
    setPhase(PHASE.RECORDING);
    startPulse();

    // 4. Elapsed counter
    timerRef.current = setInterval(() => {
      setElapsed((n) => n + 1);
    }, 1000);

    // 5. Auto-stop at maxDuration
    autoStopRef.current = setTimeout(() => {
      stopAndSubmit();
    }, maxDuration * 1000);
  }, [maxDuration, startPulse, stopAndSubmit]);

  // ─── Cancel (no submit) ─────────────────────────────────────────────────────

  const cancelRecording = useCallback(async () => {
    clearTimers();
    stopPulse();

    const rec = recordingRef.current;
    recordingRef.current = null;

    if (rec) {
      try { await rec.stopAndUnloadAsync(); } catch { /* ignore */ }
    }

    await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});

    setPhase(PHASE.IDLE);
    setElapsed(0);
  }, [clearTimers, stopPulse]);

  const reset = useCallback(() => {
    setPhase(PHASE.IDLE);
    setElapsed(0);
    setResult('');
    setError('');
  }, []);

  // ─── Render: idle / requesting / ready ─────────────────────────────────────

  if (phase === PHASE.IDLE || phase === PHASE.REQUESTING || phase === PHASE.READY) {
    const busy = phase !== PHASE.IDLE;
    return (
      <View style={styles.centerContainer}>
        <TouchableOpacity
          onPress={startRecording}
          disabled={busy}
          style={[styles.micButton, busy && styles.micButtonBusy]}
          accessibilityLabel="Start voice recording"
          accessibilityRole="button"
        >
          {busy
            ? <ActivityIndicator color={COLORS.white} />
            : <Ionicons name="mic" size={28} color={COLORS.white} />
          }
        </TouchableOpacity>
        <Text style={styles.hint}>
          {busy ? 'Waiting for microphone…' : 'Tap to record in Urdu'}
        </Text>
      </View>
    );
  }

  // ─── Render: recording ─────────────────────────────────────────────────────

  if (phase === PHASE.RECORDING) {
    return (
      <View style={styles.centerContainer}>
        {/* Animated pulse ring behind the mic button */}
        <View style={styles.pulseWrapper}>
          <Animated.View
            style={[styles.pulseRing, { transform: [{ scale: pulseAnim }] }]}
          />
          <View style={styles.micButtonRecording}>
            <Ionicons name="mic" size={28} color={COLORS.white} />
          </View>
        </View>

        {/* Timer */}
        <View style={styles.timerRow}>
          <View style={styles.recordingDot} />
          <Text
            style={styles.timerText}
            accessibilityLabel={`Recording time ${formatTime(elapsed)}`}
            accessibilityLiveRegion="polite"
          >
            {formatTime(elapsed)}
          </Text>
          <Text style={styles.timerMax}> / {formatTime(maxDuration)}</Text>
        </View>

        {/* Controls */}
        <View style={styles.controlRow}>
          <TouchableOpacity
            onPress={stopAndSubmit}
            style={styles.stopButton}
            accessibilityLabel="Stop recording and transcribe"
            accessibilityRole="button"
          >
            <Ionicons name="stop" size={14} color={COLORS.white} />
            <Text style={styles.stopButtonText}>Stop</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={cancelRecording}
            style={styles.cancelButton}
            accessibilityLabel="Cancel recording"
            accessibilityRole="button"
          >
            <Ionicons name="close" size={14} color={COLORS.gray700} />
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Render: processing ────────────────────────────────────────────────────

  if (phase === PHASE.PROCESSING) {
    return (
      <View
        style={styles.centerContainer}
        accessibilityLiveRegion="polite"
        accessibilityLabel="Transcribing audio, please wait"
      >
        <View style={styles.processingIcon}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
        <Text style={styles.processingText}>Transcribing Urdu audio…</Text>
        <Text style={styles.processingHint}>This may take a moment</Text>
      </View>
    );
  }

  // ─── Render: done ──────────────────────────────────────────────────────────

  if (phase === PHASE.DONE) {
    return (
      <View style={styles.fullWidth} accessibilityLiveRegion="polite">
        <View style={styles.resultCard}>
          <View style={styles.resultHeader}>
            <Ionicons name="checkmark-circle" size={18} color={COLORS.green700} />
            <Text style={styles.resultLabel}>English Transcription</Text>
          </View>
          <Text style={styles.resultText}>{result || '(no speech detected)'}</Text>
        </View>
        <TouchableOpacity
          onPress={reset}
          style={styles.recordAgainButton}
          accessibilityLabel="Record again"
          accessibilityRole="button"
        >
          <Ionicons name="refresh" size={14} color={COLORS.gray700} />
          <Text style={styles.recordAgainText}>Record Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Render: error ─────────────────────────────────────────────────────────

  if (phase === PHASE.ERROR) {
    return (
      <View style={styles.fullWidth} accessibilityLiveRegion="assertive">
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle" size={18} color={COLORS.red700} style={styles.errorIcon} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
        <TouchableOpacity
          onPress={reset}
          style={styles.retryButton}
          accessibilityLabel="Retry recording"
          accessibilityRole="button"
        >
          <Ionicons name="refresh" size={14} color={COLORS.white} />
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return null;
}

// ─── Styles ────────────────────────────────────────────────────────────────────

const BUTTON_SIZE = 64;
const PULSE_SIZE  = BUTTON_SIZE + 24;

const styles = StyleSheet.create({
  centerContainer: {
    alignItems: 'center',
    paddingVertical: 8,
    width: '100%',
  },
  fullWidth: {
    width: '100%',
  },

  // ── Idle mic button ────────────────────────────────────────────────────────
  micButton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  micButtonBusy: {
    backgroundColor: COLORS.gray300,
    shadowOpacity: 0,
    elevation: 0,
  },
  hint: {
    marginTop: 12,
    fontSize: 13,
    color: COLORS.gray400,
  },

  // ── Recording ─────────────────────────────────────────────────────────────
  pulseWrapper: {
    width: PULSE_SIZE,
    height: PULSE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: PULSE_SIZE,
    height: PULSE_SIZE,
    borderRadius: PULSE_SIZE / 2,
    backgroundColor: '#ef444433', // red-500 at ~20% opacity
  },
  micButtonRecording: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#ef4444',   // red-500
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ef4444',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    marginRight: 8,
  },
  timerText: {
    fontFamily: 'monospace',
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  timerMax: {
    fontSize: 13,
    color: COLORS.gray400,
  },
  controlRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
  },
  stopButtonText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  cancelButtonText: {
    color: COLORS.gray700,
    fontWeight: '500',
    fontSize: 14,
  },

  // ── Processing ─────────────────────────────────────────────────────────────
  processingIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingText: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  processingHint: {
    marginTop: 4,
    fontSize: 13,
    color: COLORS.gray400,
  },

  // ── Done ──────────────────────────────────────────────────────────────────
  resultCard: {
    backgroundColor: COLORS.green100,
    borderRadius: 14,
    padding: 16,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  resultLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.green700,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  resultText: {
    fontSize: 15,
    color: COLORS.gray900,
    lineHeight: 22,
  },
  recordAgainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  recordAgainText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray700,
  },

  // ── Error ─────────────────────────────────────────────────────────────────
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.red50,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  errorIcon: {
    marginTop: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.red700,
    lineHeight: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
});
