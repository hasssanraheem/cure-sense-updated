import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Modal, FlatList, ActivityIndicator, SafeAreaView, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { userApi } from '../../src/api/client';
import { COLORS } from '../../src/theme';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = [
  { key: 'male', label: 'Male' },
  { key: 'female', label: 'Female' },
  { key: 'other', label: 'Other' },
];

function getInitials(user) {
  const f = user?.profile?.firstName?.[0] || '';
  const l = user?.profile?.lastName?.[0] || '';
  return (f + l).toUpperCase() || user?.email?.[0]?.toUpperCase() || '?';
}

function getPatientId(id = '') {
  const num = parseInt(id.slice(-4), 16) % 9000 + 1000;
  return `PT-${num}`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return dateStr.split('T')[0];
}

export default function Profile() {
  const { user, logout, refreshUser } = useAuth();

  const [form, setForm] = useState({
    firstName: '', lastName: '', phone: '',
    dateOfBirth: '', gender: '', address: '',
    bloodType: '', emergencyContactPhone: '', medications: '',
  });
  const [allergies, setAllergies] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState({ type: '', text: '' });

  // Picker modals
  const [showBloodPicker, setShowBloodPicker] = useState(false);
  const [showGenderPicker, setShowGenderPicker] = useState(false);

  // Add allergy modal
  const [showAllergyModal, setShowAllergyModal] = useState(false);
  const [allergyInput, setAllergyInput] = useState('');

  // Change password modal
  const [showPwModal, setShowPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [pwLoading, setPwLoading] = useState(false);

  useEffect(() => {
    if (user) {
      const p = user.profile || {};
      setForm({
        firstName: p.firstName || '',
        lastName: p.lastName || '',
        phone: p.phone || '',
        dateOfBirth: formatDate(p.dateOfBirth),
        gender: p.gender || '',
        address: p.address || '',
        bloodType: p.bloodType || '',
        emergencyContactPhone: p.emergencyContact?.phone || '',
        medications: Array.isArray(p.medications) ? p.medications.join('\n') : '',
      });
      setAllergies(p.allergies || []);
    }
  }, [user]);

  const set = (field) => (val) => setForm((prev) => ({ ...prev, [field]: val }));

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg({ type: '', text: '' });
    try {
      const medsArray = form.medications.split('\n').map((m) => m.trim()).filter(Boolean);
      await userApi.updateProfile({
        profile: {
          firstName: form.firstName, lastName: form.lastName,
          phone: form.phone, dateOfBirth: form.dateOfBirth || undefined,
          gender: form.gender || undefined, address: form.address,
          bloodType: form.bloodType || undefined, allergies,
          medications: medsArray,
          emergencyContact: { phone: form.emergencyContactPhone },
        },
      });
      await refreshUser();
      setSaveMsg({ type: 'success', text: 'Profile updated successfully.' });
      setTimeout(() => setSaveMsg({ type: '', text: '' }), 3000);
    } catch (err) {
      setSaveMsg({ type: 'error', text: err.response?.data?.message || 'Failed to save changes.' });
    } finally {
      setSaving(false);
    }
  };

  const addAllergy = () => {
    const val = allergyInput.trim();
    if (val && !allergies.includes(val)) setAllergies((prev) => [...prev, val]);
    setAllergyInput('');
    setShowAllergyModal(false);
  };

  const removeAllergy = (tag) => setAllergies((prev) => prev.filter((a) => a !== tag));

  const handleChangePassword = async () => {
    setPwMsg({ type: '', text: '' });
    if (pwForm.next !== pwForm.confirm) {
      setPwMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    if (pwForm.next.length < 8) {
      setPwMsg({ type: 'error', text: 'Password must be at least 8 characters.' });
      return;
    }
    setPwLoading(true);
    try {
      await userApi.changePassword(pwForm.current, pwForm.next);
      setPwMsg({ type: 'success', text: 'Password changed successfully.' });
      setPwForm({ current: '', next: '', confirm: '' });
      setTimeout(() => { setShowPwModal(false); setPwMsg({ type: '', text: '' }); }, 2000);
    } catch (err) {
      setPwMsg({ type: 'error', text: err.response?.data?.message || 'Failed to change password.' });
    } finally {
      setPwLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  const fullName = [form.firstName, form.lastName].filter(Boolean).join(' ') || user?.email || '';

  return (
    <SafeAreaView style={styles.screen}>
      {/* Header */}
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Profile</Text>
        <View style={styles.topBarActions}>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={20} color={COLORS.gray500} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} disabled={saving} style={[styles.saveBtn, saving && styles.btnDisabled]}>
            {saving ? <ActivityIndicator size="small" color={COLORS.white} /> : <Text style={styles.saveBtnText}>Save</Text>}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Save feedback */}
        {!!saveMsg.text && (
          <View style={saveMsg.type === 'success' ? styles.successBox : styles.errorBox}>
            <Text style={saveMsg.type === 'success' ? styles.successText : styles.errorText}>{saveMsg.text}</Text>
          </View>
        )}

        {/* Avatar + user info */}
        <View style={styles.userHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user)}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{fullName}</Text>
            <Text style={styles.userMeta}>{user?.email}</Text>
            {user?._id && <Text style={styles.userMeta}>{getPatientId(user._id)}</Text>}
            <View style={styles.activeBadge}><Text style={styles.activeBadgeText}>Active</Text></View>
          </View>
        </View>

        {/* Personal Information */}
        <Text style={styles.sectionLabel}>PERSONAL INFORMATION</Text>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.fieldLabel}>First name</Text>
            <TextInput style={styles.input} value={form.firstName} onChangeText={set('firstName')} placeholder="First name" placeholderTextColor={COLORS.gray300} />
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.fieldLabel}>Last name</Text>
            <TextInput style={styles.input} value={form.lastName} onChangeText={set('lastName')} placeholder="Last name" placeholderTextColor={COLORS.gray300} />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Phone number</Text>
          <TextInput style={styles.input} value={form.phone} onChangeText={set('phone')} placeholder="+1 (555) 123-4567" placeholderTextColor={COLORS.gray300} keyboardType="phone-pad" />
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Date of birth</Text>
          <TextInput style={styles.input} value={form.dateOfBirth} onChangeText={set('dateOfBirth')} placeholder="YYYY-MM-DD" placeholderTextColor={COLORS.gray300} />
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.fieldLabel}>Gender</Text>
            <TouchableOpacity style={styles.picker} onPress={() => setShowGenderPicker(true)}>
              <Text style={form.gender ? styles.pickerValue : styles.pickerPlaceholder}>
                {form.gender ? form.gender.charAt(0).toUpperCase() + form.gender.slice(1) : 'Select'}
              </Text>
              <Ionicons name="chevron-down" size={16} color={COLORS.gray400} />
            </TouchableOpacity>
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.fieldLabel}>Blood type</Text>
            <TouchableOpacity style={styles.picker} onPress={() => setShowBloodPicker(true)}>
              <Text style={form.bloodType ? styles.pickerValue : styles.pickerPlaceholder}>
                {form.bloodType || 'Select'}
              </Text>
              <Ionicons name="chevron-down" size={16} color={COLORS.gray400} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Address</Text>
          <TextInput style={styles.input} value={form.address} onChangeText={set('address')} placeholder="123 Main Street, City" placeholderTextColor={COLORS.gray300} />
        </View>

        {/* Medical Information */}
        <Text style={styles.sectionLabel}>MEDICAL INFORMATION</Text>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Emergency contact phone</Text>
          <TextInput style={styles.input} value={form.emergencyContactPhone} onChangeText={set('emergencyContactPhone')} placeholder="+1 (555) 987-6543" placeholderTextColor={COLORS.gray300} keyboardType="phone-pad" />
        </View>

        {/* Allergies */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Known allergies</Text>
          <View style={styles.tagsContainer}>
            {allergies.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
                <TouchableOpacity onPress={() => removeAllergy(tag)} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
                  <Ionicons name="close" size={14} color={COLORS.red700} />
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity onPress={() => setShowAllergyModal(true)} style={styles.addTagBtn}>
              <Ionicons name="add" size={14} color={COLORS.gray400} />
              <Text style={styles.addTagText}>Add allergy</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Medications */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Current medications</Text>
          <TextInput
            style={[styles.input, styles.textarea]} value={form.medications}
            onChangeText={set('medications')} placeholder="List any medications you are currently taking..."
            placeholderTextColor={COLORS.gray300} multiline numberOfLines={4} textAlignVertical="top"
          />
        </View>

        {/* Security */}
        <Text style={styles.sectionLabel}>SECURITY</Text>
        <View style={styles.securityCard}>
          <View>
            <Text style={styles.securityTitle}>Password</Text>
            <Text style={styles.securitySub}>Keep your account secure with a strong password.</Text>
          </View>
          <TouchableOpacity onPress={() => setShowPwModal(true)} style={styles.outlineBtn}>
            <Text style={styles.outlineBtnText}>Change</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Blood type picker */}
      <Modal visible={showBloodPicker} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowBloodPicker(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select Blood Type</Text>
            <FlatList
              data={BLOOD_TYPES} keyExtractor={(i) => i}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.modalItem} onPress={() => { set('bloodType')(item); setShowBloodPicker(false); }}>
                  <Text style={[styles.modalItemText, form.bloodType === item && styles.modalItemActive]}>{item}</Text>
                  {form.bloodType === item && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Gender picker */}
      <Modal visible={showGenderPicker} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowGenderPicker(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select Gender</Text>
            {GENDERS.map(({ key, label }) => (
              <TouchableOpacity key={key} style={styles.modalItem} onPress={() => { set('gender')(key); setShowGenderPicker(false); }}>
                <Text style={[styles.modalItemText, form.gender === key && styles.modalItemActive]}>{label}</Text>
                {form.gender === key && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Add allergy modal */}
      <Modal visible={showAllergyModal} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowAllergyModal(false)}>
          <View style={[styles.modalSheet, { paddingBottom: 40 }]}>
            <Text style={styles.modalTitle}>Add Allergy</Text>
            <TextInput
              style={styles.input} value={allergyInput} onChangeText={setAllergyInput}
              placeholder="e.g. Penicillin" placeholderTextColor={COLORS.gray300}
              autoFocus returnKeyType="done" onSubmitEditing={addAllergy}
            />
            <TouchableOpacity onPress={addAllergy} style={[styles.primaryBtn, { marginTop: 12 }]}>
              <Text style={styles.primaryBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Change password modal */}
      <Modal visible={showPwModal} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowPwModal(false)}>
          <View style={[styles.modalSheet, { paddingBottom: 40 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <TouchableOpacity onPress={() => setShowPwModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.gray500} />
              </TouchableOpacity>
            </View>

            {!!pwMsg.text && (
              <View style={pwMsg.type === 'success' ? styles.successBox : styles.errorBox}>
                <Text style={pwMsg.type === 'success' ? styles.successText : styles.errorText}>{pwMsg.text}</Text>
              </View>
            )}

            <Text style={styles.fieldLabel}>Current password</Text>
            <TextInput style={[styles.input, { marginBottom: 12 }]} value={pwForm.current} onChangeText={(v) => setPwForm((p) => ({ ...p, current: v }))} secureTextEntry placeholder="Current password" placeholderTextColor={COLORS.gray300} />

            <Text style={styles.fieldLabel}>New password</Text>
            <TextInput style={[styles.input, { marginBottom: 12 }]} value={pwForm.next} onChangeText={(v) => setPwForm((p) => ({ ...p, next: v }))} secureTextEntry placeholder="Min. 8 characters" placeholderTextColor={COLORS.gray300} />

            <Text style={styles.fieldLabel}>Confirm new password</Text>
            <TextInput style={[styles.input, { marginBottom: 16 }]} value={pwForm.confirm} onChangeText={(v) => setPwForm((p) => ({ ...p, confirm: v }))} secureTextEntry placeholder="Re-enter new password" placeholderTextColor={COLORS.gray300} />

            <TouchableOpacity onPress={handleChangePassword} disabled={pwLoading} style={[styles.primaryBtn, pwLoading && styles.btnDisabled]}>
              {pwLoading ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.primaryBtnText}>Update Password</Text>}
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.gray50 },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: COLORS.white,
    borderBottomWidth: 1, borderBottomColor: COLORS.gray200,
  },
  topBarTitle: { fontSize: 18, fontWeight: '700', color: COLORS.gray900 },
  topBarActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoutBtn: { padding: 6 },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8 },
  saveBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  btnDisabled: { opacity: 0.6 },
  scroll: { flex: 1 },
  content: { padding: 16 },
  successBox: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0', borderRadius: 10, padding: 12, marginBottom: 12 },
  successText: { color: COLORS.green700, fontSize: 13 },
  errorBox: { backgroundColor: COLORS.red50, borderWidth: 1, borderColor: COLORS.red200, borderRadius: 10, padding: 12, marginBottom: 12 },
  errorText: { color: COLORS.red700, fontSize: 13 },
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 20, fontWeight: '700', color: COLORS.primary },
  userInfo: { flex: 1 },
  userName: { fontSize: 16, fontWeight: '600', color: COLORS.gray900 },
  userMeta: { fontSize: 13, color: COLORS.gray500, marginTop: 2 },
  activeBadge: { marginTop: 6, backgroundColor: '#dcfce7', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  activeBadgeText: { color: COLORS.green700, fontSize: 12, fontWeight: '500' },
  sectionLabel: { fontSize: 11, fontWeight: '600', color: COLORS.gray400, letterSpacing: 1, marginBottom: 12, marginTop: 8 },
  row: { flexDirection: 'row', gap: 10 },
  field: { marginBottom: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '500', color: COLORS.gray700, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: COLORS.gray900, backgroundColor: COLORS.white },
  textarea: { height: 90, paddingTop: 11 },
  picker: { borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.white },
  pickerValue: { fontSize: 14, color: COLORS.gray900 },
  pickerPlaceholder: { fontSize: 14, color: COLORS.gray300 },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 10, padding: 10, backgroundColor: COLORS.white, minHeight: 46 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.red50, borderWidth: 1, borderColor: COLORS.red200, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  tagText: { color: COLORS.red700, fontSize: 13, fontWeight: '500' },
  addTagBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  addTagText: { color: COLORS.gray400, fontSize: 13 },
  securityCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: COLORS.gray200 },
  securityTitle: { fontSize: 14, fontWeight: '500', color: COLORS.gray900 },
  securitySub: { fontSize: 12, color: COLORS.gray400, marginTop: 2 },
  outlineBtn: { borderWidth: 1, borderColor: COLORS.gray300, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  outlineBtnText: { fontSize: 13, fontWeight: '500', color: COLORS.gray700 },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '60%' },
  modalTitle: { fontSize: 16, fontWeight: '600', color: COLORS.gray900, marginBottom: 12 },
  modalItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.gray100 },
  modalItemText: { fontSize: 15, color: COLORS.gray700 },
  modalItemActive: { color: COLORS.primary, fontWeight: '600' },
});
