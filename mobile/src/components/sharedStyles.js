import { COLORS } from '../theme';

// Plain style objects — spread into each screen's StyleSheet.create() so
// duplicated keys are defined once and processed by a single StyleSheet.create call.

export const chatBubbleBase = {
  bubbleRow:       { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  rowRight:        { justifyContent: 'flex-end' },
  rowLeft:         { justifyContent: 'flex-start' },
  avatarWrap:      {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: COLORS.clinicalLight,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  userBubble:      { backgroundColor: COLORS.clinical, borderBottomRightRadius: 4 },
  assistantBubble: { backgroundColor: COLORS.gray200, borderBottomLeftRadius: 4 },
  userText:        { color: '#fff', fontSize: 15, lineHeight: 21 },
  assistantText:   { color: '#1e293b', fontSize: 15, lineHeight: 21 },
};

export const screenHeaderBase = {
  backBtn:     { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.gray900 },
};
