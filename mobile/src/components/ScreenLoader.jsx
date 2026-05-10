import React from 'react';
import { SafeAreaView, View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { COLORS } from '../theme';

export default function ScreenLoader({ label }) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        {label ? <Text style={styles.label}>{label}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.gray50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  label:  { fontSize: 14, color: COLORS.gray500 },
});
