import React from 'react';
import {
  Animated,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import {
  BellIcon,
  ChevronDownIcon,
  MapPinIcon,
  SearchIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { notificationNavigation } from '../notifications/navigation';
import type { ExploreLocation } from './discoveryApi';

type HeaderActions = {
  location?: ExploreLocation | null;
  openLocation: () => void;
  openSearch: () => void;
};

const searchLabel = 'Search services or companies';

function LocationButton({
  location,
  openLocation,
  compact = false,
}: Pick<HeaderActions, 'location' | 'openLocation'> & { compact?: boolean }) {
  const { colors, motion, sizes, space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const label = location
    ? location.area
      ? `${location.city.name} · ${location.area.name}`
      : `${location.city.name}, PK`
    : 'Choose city';
  const iconOnly = compact && (width < 350 || fontScale > 1.2);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={location ? `Change location, ${label}` : label}
      onPress={openLocation}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: sizes.touch,
          minWidth: sizes.touch,
          gap: space[4],
          opacity: pressed ? motion.pressedOpacity : 1,
        },
        iconOnly && styles.center,
      ]}
    >
      <MapPinIcon
        size={sizes.smallIcon}
        color={colors.onFeature}
        accessible={false}
      />
      {!iconOnly && (
        <>
          <AppText
            variant={compact ? 'meta' : 'body'}
            color="onFeature"
            style={styles.strong}
            numberOfLines={compact ? 1 : 2}
          >
            {compact ? location?.city.name ?? label : label}
          </AppText>
          <ChevronDownIcon
            size={sizes.smallIcon}
            color={colors.onFeature}
            accessible={false}
          />
        </>
      )}
    </Pressable>
  );
}

// Only the toolbar is pinned. The full location and search controls travel
// with the list, so expanding and collapsing never changes the list offset.
export function ExploreToolbar({
  scrollY,
  openSearch,
  ...locationProps
}: HeaderActions & { scrollY: Animated.Value }) {
  const { colors, sizes, space, motion } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const small = width < 350 || fontScale > 1.2;
  const [stage, setStage] = React.useState(0);
  React.useEffect(() => {
    let previous = 0;
    const listener = scrollY.addListener(({ value }) => {
      const next =
        value >= sizes.touch * 1.5 ? 2 : value >= sizes.touch / 2 ? 1 : 0;
      if (next !== previous) {
        previous = next;
        setStage(next);
      }
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY, sizes.touch]);

  function transition(from: number, to: number, start: number, end: number) {
    return scrollY.interpolate({
      inputRange: [from, to],
      outputRange: [start, end],
      extrapolate: 'clamp',
    });
  }
  const actionSize = { width: sizes.touch, height: sizes.touch };
  return (
    <View
      style={{ paddingTop: insets.top, backgroundColor: colors.exploreHeader }}
    >
      {focused && <StatusBar barStyle="light-content" />}
      <View
        style={[
          styles.row,
          styles.constrained,
          {
            maxWidth: sizes.content,
            minHeight: sizes.touch,
            paddingLeft: Math.max(insets.left, space[16]),
            paddingRight: Math.max(insets.right, space[4]),
          },
        ]}
      >
        <Animated.View
          style={[
            styles.title,
            {
              marginRight: -space[12],
              transform: [
                {
                  scale: reduced
                    ? stage
                      ? 0.75
                      : 1
                    : transition(0, sizes.touch, 1, 0.75),
                },
              ],
            },
          ]}
        >
          <AppText
            variant={small ? 'title' : 'display'}
            color="onFeature"
            accessibilityRole="header"
            maxFontSizeMultiplier={1.25}
            style={styles.strong}
          >
            Explore
          </AppText>
        </Animated.View>
        <Animated.View
          style={[
            styles.compact,
            {
              opacity: reduced
                ? Number(stage >= 1)
                : transition(space[20], sizes.touch, 0, 1),
            },
          ]}
          accessibilityElementsHidden={stage < 1}
          importantForAccessibility={stage < 1 ? 'no-hide-descendants' : 'auto'}
          pointerEvents={stage < 1 ? 'none' : 'auto'}
        >
          <LocationButton compact {...locationProps} />
        </Animated.View>
        <Animated.View
          accessibilityElementsHidden={stage < 2}
          importantForAccessibility={stage < 2 ? 'no-hide-descendants' : 'auto'}
          pointerEvents={stage < 2 ? 'none' : 'auto'}
          style={{
            opacity: reduced
              ? Number(stage >= 2)
              : transition(sizes.touch + space[16], sizes.touch * 2, 0, 1),
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searchLabel}
            onPress={openSearch}
            style={({ pressed }) => [
              styles.center,
              actionSize,
              { opacity: pressed ? motion.pressedOpacity : 1 },
            ]}
          >
            <SearchIcon
              color={colors.onFeature}
              size={sizes.icon}
              accessible={false}
            />
          </Pressable>
        </Animated.View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => notificationNavigation.navigate('Notifications')}
          style={({ pressed }) => [
            styles.center,
            actionSize,
            { opacity: pressed ? motion.pressedOpacity : 1 },
          ]}
        >
          <BellIcon
            color={colors.onFeature}
            size={sizes.icon}
            accessible={false}
          />
        </Pressable>
      </View>
    </View>
  );
}

export function ExploreSearchBar({
  openSearch,
  ...locationProps
}: HeaderActions) {
  const { colors, sizes, space, motion, radius } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  return (
    <View style={{ backgroundColor: colors.exploreHeader }}>
      <View
        style={[
          styles.constrained,
          {
            maxWidth: sizes.content,
            paddingLeft: Math.max(insets.left, space[16]),
            paddingRight: Math.max(insets.right, space[16]),
            paddingBottom: space[12],
            gap: space[4],
          },
        ]}
      >
        <View style={styles.row}>
          <View style={styles.grow}>
            <LocationButton {...locationProps} />
          </View>
          {fontScale < 1.3 && !locationProps.location?.area && (
            <Image
              source={require('../../assets/explore-skyline.png')}
              resizeMode="contain"
              accessible={false}
              style={[
                styles.skyline,
                {
                  height: sizes.touch + space[20],
                  marginVertical: -space[8],
                  marginRight: -space[12],
                },
              ]}
            />
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={searchLabel}
          onPress={openSearch}
          style={({ pressed }) => [
            styles.row,
            {
              backgroundColor: colors.surface,
              borderRadius: radius.control,
              minHeight: sizes.touch,
              paddingHorizontal: space[12],
              paddingVertical: space[8],
              gap: space[8],
              opacity: pressed ? motion.pressedOpacity : 1,
            },
          ]}
        >
          <SearchIcon color={colors.ink} size={sizes.icon} accessible={false} />
          <AppText color="muted">{searchLabel}</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  constrained: { width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  strong: { fontWeight: '700' },
  title: { transformOrigin: 'left center' },
  compact: { flex: 1, justifyContent: 'center' },
  skyline: { width: '56%', opacity: 0.56 },
});
