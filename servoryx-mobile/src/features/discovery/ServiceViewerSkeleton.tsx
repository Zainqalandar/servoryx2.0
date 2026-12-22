import React, { useEffect } from 'react';
import {
  Animated,
  type DimensionValue,
  StyleSheet,
  useAnimatedValue,
  View,
  type ViewStyle,
} from 'react-native';
import { ImageIcon } from '../../components/icons';
import { Divider } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { HeroGradient, useServiceHeroHeight } from './BranchServiceSlide';

export function ServiceViewerSkeleton({
  label,
  gutter,
  dockStyle,
  reduced,
}: {
  label: string;
  gutter: number;
  dockStyle: ViewStyle;
  reduced: boolean;
}) {
  const { colors, radius, space, sizes, motion, typography } = useAppTheme();
  const hero = useServiceHeroHeight();
  const opacity = useAnimatedValue(1);
  useEffect(() => {
    if (reduced) return;
    const fade = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: motion.pulse,
        useNativeDriver: true,
        isInteraction: false,
      });
    const pulse = Animated.loop(Animated.sequence([fade(0.55), fade(1)]));
    pulse.start();
    return () => {
      pulse.stop();
      opacity.setValue(1);
    };
  }, [motion.pulse, opacity, reduced]);

  function block(
    width: DimensionValue,
    height: number,
    backgroundColor = colors.border,
    borderRadius: number = radius.pill,
  ) {
    return <View style={{ width, height, backgroundColor, borderRadius }} />;
  }

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={[styles.fill, { backgroundColor: colors.surface }]}
    >
      <View style={styles.fill}>
        <View
          style={[
            styles.photo,
            {
              height: hero + radius.feature,
              paddingHorizontal: gutter + space[4],
              paddingBottom: radius.feature + space[16],
              backgroundColor: colors.feature,
            },
          ]}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.placeholder,
              { backgroundColor: colors.featureMuted },
            ]}
          />
          <HeroGradient />
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.center, { opacity }]}
          >
            <ImageIcon
              size={sizes.avatar}
              color={colors.featureMuted}
              strokeWidth={1.25}
            />
          </Animated.View>
          <Animated.View style={{ opacity, gap: space[12] }}>
            {block('30%', space[12], colors.featureProgress)}
            {block('83%', space[24], colors.featureMuted)}
            {block('54%', space[24], colors.featureMuted)}
          </Animated.View>
        </View>
        <View
          style={{
            marginTop: -radius.feature,
            borderTopLeftRadius: radius.feature,
            borderTopRightRadius: radius.feature,
            backgroundColor: colors.surface,
            paddingHorizontal: gutter,
            paddingVertical: space[8],
          }}
        >
          <View style={[styles.center, { marginBottom: space[8] }]}>
            {block(space[40], space[4])}
          </View>
          <Animated.View style={{ opacity, gap: space[16] }}>
            <View style={[styles.row, { height: typography.title.lineHeight }]}>
              {block('28%', space[16])}
              {block('37%', space[24])}
            </View>
            <Divider />
            <View style={{ gap: space[12], paddingVertical: space[4] }}>
              {block('56%', space[20])}
              {block('94%', space[12])}
              {block('70%', space[12])}
            </View>
            <View
              style={[
                styles.row,
                {
                  backgroundColor: colors.primarySoft,
                  borderRadius: radius.control,
                  padding: space[12],
                  gap: space[12],
                },
              ]}
            >
              {block(sizes.avatar, sizes.avatar, colors.border, radius.control)}
              <View style={[styles.fill, { gap: space[8] }]}>
                {block('86%', space[16])}
                {block('59%', space[12])}
              </View>
            </View>
          </Animated.View>
        </View>
      </View>
      <Animated.View style={[dockStyle, { opacity }]}>
        <View style={styles.row}>
          {block(sizes.touch, sizes.touch)}
          <View style={[styles.center, styles.fill, { gap: space[8] }]}>
            {block('45%', space[16])}
            <View style={[styles.row, { gap: space[8] }]}>
              {block(space[24], space[8])}
              {block(space[8], space[8])}
              {block(space[8], space[8])}
            </View>
          </View>
          {block(sizes.touch, sizes.touch)}
        </View>
        {block('100%', sizes.control, colors.border, radius.control)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  photo: { justifyContent: 'flex-end' },
  placeholder: { opacity: 0.22 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
