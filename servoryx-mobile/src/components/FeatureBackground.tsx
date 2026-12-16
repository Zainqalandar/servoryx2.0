import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useAppTheme } from '../theme/ThemeProvider';

export function FeatureBackground() {
  const { colors } = useAppTheme();
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 172"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient
            id="account-background"
            x1="0"
            y1="0.75"
            x2="1"
            y2="0.3"
          >
            <Stop offset="0" stopColor={colors.accountHeroStart} />
            <Stop offset="1" stopColor={colors.accountHeroEnd} />
          </LinearGradient>
        </Defs>
        <Rect width="350" height="172" fill="url(#account-background)" />
        <Path
          d="M229 172C253 105 308 116 328 3M248 172C272 112 324 110 340 2M269 172C293 121 336 112 350 5"
          fill="none"
          stroke={colors.onFeature}
          strokeOpacity={0.16}
          strokeWidth={1}
        />
      </Svg>
    </View>
  );
}
