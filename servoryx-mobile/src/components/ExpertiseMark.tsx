import React from 'react';
import { StyleSheet, View } from 'react-native';
import { WrenchIcon, ZapIcon } from './icons';
import { useAppTheme } from '../theme/ThemeProvider';

// Local vector artwork: no remote imagery, permissions, or fabricated company assets.
export function ExpertiseMark() {
  const { colors, space, radius, sizes } = useAppTheme();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { gap: space[12], paddingVertical: space[12] }]}
    >
      <View
        style={{
          padding: space[20],
          borderRadius: radius.feature,
          backgroundColor: colors.plumbingSoft,
        }}
      >
        <WrenchIcon size={sizes.heroIcon} color={colors.plumbing} />
      </View>
      <View
        style={{
          padding: space[20],
          borderRadius: radius.feature,
          backgroundColor: colors.electricalSoft,
        }}
      >
        <ZapIcon size={sizes.heroIcon} color={colors.electrical} />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
});
