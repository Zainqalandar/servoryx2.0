import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import CloudOffIcon from 'lucide-react-native/icons/cloud-off';
import { AppText } from '../../components/AppText';
import { ShieldAlertIcon } from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';

export function AnalyticsRecovery({ blocked }: { blocked: boolean }) {
  const { colors, space, radius, sizes } = useAppTheme();
  const Icon = blocked ? ShieldAlertIcon : CloudOffIcon;
  const ink = blocked ? colors.warningInk : colors.danger;
  return (
    <View style={{ gap: space[16] }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.illustration,
          {
            backgroundColor: blocked ? colors.warningSoft : colors.dangerSoft,
            borderRadius: radius.feature,
            paddingVertical: space[12],
          },
        ]}
      >
        <View style={styles.center}>
          <Svg width="100%" height={188} viewBox="0 0 188 188">
            {[52, 72, 92].map(r => (
              <Circle
                key={r}
                cx={94}
                cy={94}
                r={r}
                fill="none"
                stroke={ink}
                strokeOpacity={0.24}
              />
            ))}
          </Svg>
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <View
              style={[
                styles.center,
                {
                  padding: space[20],
                  backgroundColor: colors.surface,
                  borderRadius: radius.feature,
                },
              ]}
            >
              <Icon
                size={sizes.icon + space[12]}
                color={ink}
                accessible={false}
              />
            </View>
          </View>
        </View>
      </View>
      <View accessibilityLiveRegion="polite" style={{ gap: space[8] }}>
        <AppText variant="display" accessibilityRole="header">
          {blocked ? 'Analytics access changed' : 'Couldn’t load analytics'}
        </AppText>
        <AppText color="muted">
          {blocked
            ? 'Choose a scope you currently have permission to view.'
            : 'Check your connection and try reloading activity for this period.'}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  illustration: { width: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
