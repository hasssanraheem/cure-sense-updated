import React from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme';

export default function Files() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Upload Medical Files</Text>
      </View>
      <View style={styles.center}>
        <View style={styles.iconWrap}>
          <Ionicons name="cloud-upload-outline" size={36} color={COLORS.primary} />
        </View>
        <Text style={styles.heading}>Upload Files</Text>
        <Text style={styles.sub}>
          Upload X-rays, MRIs, lab results, and other medical documents for AI analysis.{'\n'}This feature is coming soon.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.gray50 },
  topBar: { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.gray200 },
  topBarTitle: { fontSize: 18, fontWeight: '700', color: COLORS.gray900 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  iconWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primaryLight, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  heading: { fontSize: 20, fontWeight: '700', color: COLORS.gray900, marginBottom: 10 },
  sub: { fontSize: 14, color: COLORS.gray500, textAlign: 'center', lineHeight: 22 },
});
