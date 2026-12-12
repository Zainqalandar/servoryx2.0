import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { WrenchIcon } from '../../components/icons';
import { copy } from '../../content/copy';
import { useAppTheme } from '../../theme/ThemeProvider';

export function AuthBrand({ company }: { company: boolean }) {
  const { colors, radius, sizes, space } = useAppTheme();
  return (
    <View style={[styles.row, { gap: space[12] }]}>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[
          styles.mark,
          {
            backgroundColor: colors.primary,
            borderRadius: radius.control,
            width: sizes.brandMark,
            height: sizes.brandMark,
          },
        ]}
      >
        <WrenchIcon size={sizes.smallIcon} color={colors.onPrimary} />
      </View>
      <View style={styles.words}>
        <AppText variant="section" style={styles.wordmark}>
          {copy.brand}
        </AppText>
        <AppText variant="label" color="muted">
          {company ? copy.auth.company : copy.auth.customer}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  mark: { alignItems: 'center', justifyContent: 'center' },
  words: { flexShrink: 1 },
  wordmark: { fontWeight: '700' },
});
