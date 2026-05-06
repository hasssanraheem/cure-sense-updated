import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../src/api/client';
import { COLORS } from '../src/theme';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!email) { setError('Please enter your email address.'); return; }
    setError('');
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Ionicons name="pulse" size={22} color={COLORS.white} />
          <Text style={styles.headerTitle}>CureSense</Text>
        </View>

        <View style={styles.card}>
          {sent ? (
            <View style={styles.successContainer}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark" size={28} color={COLORS.green700} />
              </View>
              <Text style={styles.title}>Check your email</Text>
              <Text style={styles.subtitle}>
                If an account exists for {email}, we've sent a password reset link.
              </Text>
              <TouchableOpacity onPress={() => router.replace('/login')} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.title}>Forgot password?</Text>
              <Text style={styles.subtitle}>Enter your email and we'll send you a reset link.</Text>

              {!!error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <View style={styles.field}>
                <Text style={styles.label}>Email address</Text>
                <TextInput
                  style={styles.input} value={email} onChangeText={setEmail}
                  placeholder="you@example.com" placeholderTextColor={COLORS.gray300}
                  keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
                />
              </View>

              <TouchableOpacity onPress={handleSubmit} disabled={loading} style={[styles.primaryBtn, loading && styles.btnDisabled]}>
                {loading ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.primaryBtnText}>Send reset link</Text>}
              </TouchableOpacity>

              <View style={styles.footer}>
                <Link href="/login" asChild>
                  <TouchableOpacity><Text style={styles.linkText}>← Back to sign in</Text></TouchableOpacity>
                </Link>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.gray50 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  header: {
    backgroundColor: COLORS.primary, borderTopLeftRadius: 16, borderTopRightRadius: 16,
    paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  headerTitle: { color: COLORS.white, fontSize: 18, fontWeight: '600' },
  card: {
    backgroundColor: COLORS.white, borderBottomLeftRadius: 16, borderBottomRightRadius: 16,
    padding: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  successContainer: { alignItems: 'center', paddingVertical: 12 },
  successIcon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.green100,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.gray900, marginBottom: 8 },
  subtitle: { fontSize: 14, color: COLORS.gray500, marginBottom: 24, lineHeight: 20, textAlign: 'center' },
  errorBox: {
    backgroundColor: COLORS.red50, borderWidth: 1, borderColor: COLORS.red200,
    borderRadius: 10, padding: 12, marginBottom: 16,
  },
  errorText: { color: COLORS.red700, fontSize: 13 },
  field: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', color: COLORS.gray700, marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: COLORS.gray900,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary, borderRadius: 10,
    paddingVertical: 14, alignItems: 'center', marginBottom: 20, width: '100%',
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  footer: { alignItems: 'center' },
  linkText: { color: COLORS.primary, fontSize: 14, fontWeight: '500' },
});
