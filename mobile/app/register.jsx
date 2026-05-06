import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/context/AuthContext';
import { COLORS } from '../src/theme';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', phone: '',
    dateOfBirth: '', bloodType: '', password: '', confirmPassword: '',
  });
  const [showBloodPicker, setShowBloodPicker] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field) => (val) => setForm((prev) => ({ ...prev, [field]: val }));

  const handleRegister = async () => {
    if (!form.firstName || !form.lastName || !form.email || !form.password) {
      setError('Please fill in all required fields.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register({
        email: form.email,
        password: form.password,
        confirmPassword: form.confirmPassword,
        role: 'patient',
        profile: {
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone || undefined,
          dateOfBirth: form.dateOfBirth || undefined,
          bloodType: form.bloodType || undefined,
        },
      });
      router.replace('/(portal)/profile');
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) setError(Object.values(data.errors).join(' '));
      else setError(data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.screen}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <Ionicons name="pulse" size={22} color={COLORS.white} />
          <Text style={styles.headerTitle}>CureSense</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Register as a patient</Text>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Name row */}
          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>First name</Text>
              <TextInput style={styles.input} value={form.firstName} onChangeText={set('firstName')} placeholder="Hassan" placeholderTextColor={COLORS.gray300} />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Last name</Text>
              <TextInput style={styles.input} value={form.lastName} onChangeText={set('lastName')} placeholder="Raheem" placeholderTextColor={COLORS.gray300} />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Email address</Text>
            <TextInput
              style={styles.input} value={form.email} onChangeText={set('email')}
              placeholder="you@example.com" placeholderTextColor={COLORS.gray300}
              keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Phone number</Text>
            <TextInput
              style={styles.input} value={form.phone} onChangeText={set('phone')}
              placeholder="+92 300 0000000" placeholderTextColor={COLORS.gray300}
              keyboardType="phone-pad"
            />
          </View>

          {/* DOB + Blood type row */}
          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Date of birth</Text>
              <TextInput
                style={styles.input} value={form.dateOfBirth} onChangeText={set('dateOfBirth')}
                placeholder="YYYY-MM-DD" placeholderTextColor={COLORS.gray300}
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Blood type</Text>
              <TouchableOpacity style={styles.picker} onPress={() => setShowBloodPicker(true)}>
                <Text style={form.bloodType ? styles.pickerValue : styles.pickerPlaceholder}>
                  {form.bloodType || 'Select'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={COLORS.gray400} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input} value={form.password} onChangeText={set('password')}
              placeholder="Min. 8 characters" placeholderTextColor={COLORS.gray300} secureTextEntry
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Confirm password</Text>
            <TextInput
              style={styles.input} value={form.confirmPassword} onChangeText={set('confirmPassword')}
              placeholder="Re-enter password" placeholderTextColor={COLORS.gray300} secureTextEntry
            />
          </View>

          <TouchableOpacity
            onPress={handleRegister} disabled={loading}
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
          >
            {loading
              ? <ActivityIndicator color={COLORS.white} />
              : <Text style={styles.primaryBtnText}>Create Account</Text>
            }
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Link href="/login" asChild>
              <TouchableOpacity><Text style={styles.linkText}>Sign in</Text></TouchableOpacity>
            </Link>
          </View>
        </View>
      </ScrollView>

      {/* Blood type picker modal */}
      <Modal visible={showBloodPicker} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowBloodPicker(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select Blood Type</Text>
            <FlatList
              data={BLOOD_TYPES}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => { set('bloodType')(item); setShowBloodPicker(false); }}
                >
                  <Text style={[styles.modalItemText, form.bloodType === item && styles.modalItemActive]}>
                    {item}
                  </Text>
                  {form.bloodType === item && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.gray50 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingVertical: 40 },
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
  title: { fontSize: 24, fontWeight: '700', color: COLORS.gray900, marginBottom: 4 },
  subtitle: { fontSize: 14, color: COLORS.gray500, marginBottom: 20 },
  errorBox: {
    backgroundColor: COLORS.red50, borderWidth: 1, borderColor: COLORS.red200,
    borderRadius: 10, padding: 12, marginBottom: 16,
  },
  errorText: { color: COLORS.red700, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', gap: 10 },
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '500', color: COLORS.gray700, marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: COLORS.gray900,
  },
  picker: {
    borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
  },
  pickerValue: { fontSize: 14, color: COLORS.gray900 },
  pickerPlaceholder: { fontSize: 14, color: COLORS.gray300 },
  primaryBtn: {
    backgroundColor: COLORS.primary, borderRadius: 10,
    paddingVertical: 14, alignItems: 'center', marginTop: 8, marginBottom: 20,
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  footerText: { color: COLORS.gray500, fontSize: 14 },
  linkText: { color: COLORS.primary, fontSize: 14, fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, maxHeight: '50%',
  },
  modalTitle: { fontSize: 16, fontWeight: '600', color: COLORS.gray900, marginBottom: 12 },
  modalItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.gray100,
  },
  modalItemText: { fontSize: 15, color: COLORS.gray700 },
  modalItemActive: { color: COLORS.primary, fontWeight: '600' },
});
