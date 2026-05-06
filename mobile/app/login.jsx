import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, SafeAreaView,
} from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/context/AuthContext';
import { COLORS } from '../src/theme';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    if (!email || !password) { setError('Please fill in all fields.'); return; }
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role !== 'patient') {
        setError('This portal is for patients only.');
        setLoading(false);
        return;
      }
      router.replace('/(portal)/profile');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        {/* Blue top section */}
        <View style={styles.topSection}>
          <View style={styles.brandRow}>
            <Ionicons name="pulse" size={26} color={COLORS.white} />
            <Text style={styles.brandName}>CureSense</Text>
          </View>
          <Text style={styles.heroTitle}>Welcome back</Text>
          <Text style={styles.heroSub}>Sign in to your patient account</Text>
        </View>

        {/* White form section — fills the rest */}
        <ScrollView
          style={styles.formSheet}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              This system is for authorized users only. All activity is monitored.
            </Text>
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Email address</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={COLORS.gray300}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Password</Text>
              <Link href="/forgot-password" asChild>
                <TouchableOpacity>
                  <Text style={styles.linkText}>Forgot password?</Text>
                </TouchableOpacity>
              </Link>
            </View>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={COLORS.gray300}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            onPress={handleSignIn}
            disabled={loading}
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
          >
            {loading
              ? <ActivityIndicator color={COLORS.white} />
              : <Text style={styles.primaryBtnText}>Sign In</Text>
            }
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <Link href="/register" asChild>
              <TouchableOpacity>
                <Text style={styles.linkText}>Register</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.primary },
  flex: { flex: 1 },
  topSection: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 36,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 28 },
  brandName: { color: COLORS.white, fontSize: 20, fontWeight: '700' },
  heroTitle: { color: COLORS.white, fontSize: 30, fontWeight: '800', marginBottom: 6 },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: 15 },
  formSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  formContent: {
    padding: 28,
    paddingBottom: 40,
  },
  notice: {
    backgroundColor: COLORS.blue50, borderWidth: 1, borderColor: COLORS.blue200,
    borderRadius: 10, padding: 12, marginBottom: 24,
  },
  noticeText: { color: COLORS.blue700, fontSize: 13, lineHeight: 18 },
  errorBox: {
    backgroundColor: COLORS.red50, borderWidth: 1, borderColor: COLORS.red200,
    borderRadius: 10, padding: 12, marginBottom: 16,
  },
  errorText: { color: COLORS.red700, fontSize: 13, lineHeight: 18 },
  field: { marginBottom: 18 },
  label: { fontSize: 14, fontWeight: '500', color: COLORS.gray700, marginBottom: 7 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 },
  input: {
    borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: COLORS.gray900,
    backgroundColor: COLORS.gray50,
  },
  linkText: { color: COLORS.primary, fontSize: 14, fontWeight: '500' },
  primaryBtn: {
    backgroundColor: COLORS.primary, borderRadius: 12,
    paddingVertical: 15, alignItems: 'center', marginTop: 6, marginBottom: 24,
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  footerText: { color: COLORS.gray500, fontSize: 14 },
});
