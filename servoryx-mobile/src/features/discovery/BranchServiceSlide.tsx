import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AppText } from '../../components/AppText';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DropletIcon,
  EllipsisIcon,
  WrenchIcon,
  ZapIcon,
  type LucideIcon,
} from '../../components/icons';
import { OfflineBanner } from '../../components/States';
import { Divider, StatusBadge } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CompanyIdentity, servicePrice } from './BranchServiceParts';
import type { PublicBranch, PublicService } from './discoveryApi';
import { PublicPhoto, typeLabels } from './parts';

function PhotoButton({
  label,
  icon: Icon,
  open,
}: {
  label: string;
  icon: LucideIcon;
  open: () => void;
}) {
  const { colors, sizes, radius, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={open}
      style={({ pressed }) => [
        styles.circle,
        {
          width: sizes.touch,
          height: sizes.touch,
          borderRadius: radius.pill,
          borderColor: colors.photoBorder,
          backgroundColor: colors.photoButton,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <Icon
        color={colors.onFeature}
        size={sizes.icon}
        accessible={false}
        strokeWidth={2.6}
      />
    </Pressable>
  );
}

export function ServiceHeader({
  title,
  back,
  options,
  gutter,
}: {
  title: string;
  back: () => void;
  options?: () => void;
  gutter: number;
}) {
  const { colors, space, sizes, radius } = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.header,
        {
          paddingTop: insets.top + space[4],
          paddingHorizontal: gutter,
          paddingBottom: space[32],
          gap: space[8],
        },
      ]}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="service-header" x1="0" x2="0" y1="0" y2="1">
              <Stop
                offset="0"
                stopColor={colors.photoScrim}
                stopOpacity={0.78}
              />
              <Stop
                offset="0.55"
                stopColor={colors.photoScrim}
                stopOpacity={0.52}
              />
              <Stop offset="1" stopColor={colors.photoScrim} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#service-header)" />
        </Svg>
      </View>
      <PhotoButton label="Go back" icon={ChevronLeftIcon} open={back} />
      <AppText
        variant="subtitle"
        color="onFeature"
        style={[
          styles.headerText,
          styles.shadow,
          { textShadowColor: colors.photoScrim },
        ]}
      >
        {title}
      </AppText>
      {options ? (
        <PhotoButton
          label="Service options"
          icon={EllipsisIcon}
          open={options}
        />
      ) : (
        <View
          style={{
            width: sizes.touch,
            height: sizes.touch,
            borderRadius: radius.pill,
            backgroundColor: colors.photoBorder,
          }}
        />
      )}
    </View>
  );
}

export function HeroGradient() {
  const { colors } = useAppTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="service-photo" x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0.48" stopColor={colors.photoScrim} stopOpacity={0} />
            <Stop
              offset="0.75"
              stopColor={colors.photoScrim}
              stopOpacity={0.7}
            />
            <Stop offset="0.96" stopColor={colors.photoScrim} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#service-photo)" />
      </Svg>
    </View>
  );
}

export function ServiceCompany({
  branch,
  fromExplore,
  open,
}: {
  branch: PublicBranch;
  fromExplore?: boolean;
  open: () => void;
}) {
  const { colors, space, radius, sizes, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        (fromExplore ? 'Open company profile: ' : 'View company ') +
        branch.company.name +
        ', ' +
        branch.name
      }
      onPress={open}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.primarySoft,
          borderRadius: radius.control,
          padding: space[12],
          gap: space[8],
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <CompanyIdentity branch={branch} showBranch compact={fromExplore} />
      <ChevronRightIcon
        color={colors.muted}
        size={sizes.smallIcon}
        accessible={false}
      />
    </Pressable>
  );
}

// The loading preview and loaded slide need the same photo-to-panel seam.
export function useServiceHeroHeight() {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { space, sizes, typography } = useAppTheme();
  const detailsHeight =
    typography.title.lineHeight +
    typography.section.lineHeight +
    2 * typography.body.lineHeight +
    space[4] +
    sizes.avatar +
    2 * space[12] +
    5 * space[16];
  const controlsHeight =
    sizes.touch +
    sizes.control +
    space[8] +
    space[12] +
    Math.max(space[12], insets.bottom);
  return Math.max(
    sizes.control * 5 + insets.top,
    Math.min(height * 0.49, height - detailsHeight - controlsHeight),
  );
}

type SlideProps = React.PropsWithChildren<{
  active: boolean;
  servedArea?: string;
  online: boolean;
  branch: PublicBranch;
  service: PublicService;
  problem?: React.ReactNode;
  gutter: number;
  index: number;
  scrollX: Animated.Value;
  reduced: boolean;
}>;

export function BranchServiceSlide({
  active,
  servedArea,
  online,
  branch,
  service,
  problem,
  children,
  gutter,
  index,
  scrollX,
  reduced,
}: SlideProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, sizes } = useAppTheme();
  const hero = useServiceHeroHeight();
  const body = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollY = useAnimatedValue(0);
  useEffect(() => {
    if (!active) body.current?.scrollTo({ y: 0, animated: false });
  }, [active]);
  const titleShadow = [styles.shadow, { textShadowColor: colors.photoScrim }];
  const TypeIcon = branch.business.type === 'PLUMBING' ? DropletIcon : ZapIcon;
  const photoY = scrollY.interpolate({
    inputRange: [0, hero],
    outputRange: [0, hero],
    extrapolate: 'clamp',
  });
  const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
  // Each photo moves slightly more slowly than its page, clipped to that page.
  const translateX = scrollX.interpolate({
    inputRange,
    outputRange: [-width * 0.22, 0, width * 0.22],
    extrapolate: 'clamp',
  });
  // Keep the rounded white edge aligned to the viewport as both pages pass.
  const panelX = scrollX.interpolate({
    inputRange,
    outputRange: [-width, 0, width],
    extrapolate: 'clamp',
  });
  const opacity = reduced
    ? 1
    : scrollX.interpolate({
        inputRange,
        outputRange: [0.2, 1, 0.2],
        extrapolate: 'clamp',
      });
  // Clear the service name before it reaches the fixed navigation controls.
  const titleOpacity = Animated.multiply(
    opacity,
    scrollY.interpolate({
      inputRange: [hero * 0.18, hero * 0.48],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    }),
  );
  return (
    <View
      style={{ width, backgroundColor: colors.surface }}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      pointerEvents={active ? 'auto' : 'none'}
    >
      <Animated.ScrollView
        ref={body}
        nestedScrollEnabled
        directionalLockEnabled
        showsVerticalScrollIndicator
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="never"
      >
        <View
          style={[
            styles.hero,
            {
              minHeight: hero + radius.feature,
              paddingTop: insets.top + sizes.touch + space[40],
              paddingBottom: radius.feature + space[16],
              paddingHorizontal: gutter,
              backgroundColor: colors.feature,
            },
          ]}
        >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              !reduced && {
                transform: [{ translateX }, { translateY: photoY }],
              },
            ]}
          >
            <PublicPhoto
              media={service.image}
              title={service.name + ' photo'}
              fill
              edgeToEdge
              placeholder={WrenchIcon}
            />
          </Animated.View>
          <HeroGradient />
          <Animated.View
            style={{
              gap: space[4],
              paddingHorizontal: space[4],
              opacity: titleOpacity,
            }}
          >
            <View style={[styles.row, { gap: space[8] }]}>
              <TypeIcon
                size={sizes.smallIcon}
                color={colors.featureProgress}
                accessible={false}
              />
              <AppText
                variant="label"
                color="featureProgress"
                style={[styles.category, titleShadow]}
              >
                {typeLabels[branch.business.type].toUpperCase()}
              </AppText>
            </View>
            <AppText
              accessibilityRole="header"
              variant="display"
              color="onFeature"
              style={titleShadow}
            >
              {service.name}
            </AppText>
          </Animated.View>
        </View>
        <View
          style={[
            styles.panel,
            {
              marginTop: -radius.feature,
              paddingHorizontal: gutter,
              paddingTop: space[8],
              paddingBottom: space[16],
            },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.feature,
                borderTopRightRadius: radius.feature,
                transform: [{ translateX: panelX }],
              },
            ]}
          />
          <View
            style={[
              styles.handle,
              {
                backgroundColor: colors.border,
                borderRadius: radius.pill,
                width: space[40],
                height: space[4],
                marginBottom: space[8],
              },
            ]}
          />
          <Animated.View style={{ gap: space[16], opacity }}>
            {!online ? <OfflineBanner /> : null}
            {problem ?? (
              <>
                <View style={[styles.price, { gap: space[8] }]}>
                  <AppText color="muted" style={styles.bold}>
                    Service price
                  </AppText>
                  <AppText variant="title" color="primary">
                    {servicePrice(service.effectivePrice)}
                  </AppText>
                </View>
                <Divider />
                <View style={{ gap: space[4] }}>
                  <AppText variant="section" style={styles.bold}>
                    About this service
                  </AppText>
                  <AppText color="muted">{service.description}</AppText>
                  {servedArea ? (
                    <StatusBadge
                      label={'Serves ' + servedArea}
                      tone="success"
                    />
                  ) : null}
                </View>
              </>
            )}
          </Animated.View>
        </View>
        {children}
      </Animated.ScrollView>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.headerBackdrop,
          {
            height: insets.top + sizes.touch + space[12],
            backgroundColor: colors.photoScrim,
            opacity: scrollY.interpolate({
              inputRange: [hero * 0.48, hero * 0.7],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  headerText: { flex: 1, textAlign: 'center', fontWeight: '700' },
  headerBackdrop: { position: 'absolute', top: 0, left: 0, right: 0 },
  bold: { fontWeight: '700' },
  category: { letterSpacing: 2 },
  shadow: { textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  hero: { justifyContent: 'flex-end', overflow: 'hidden' },
  panel: { overflow: 'hidden' },
  handle: { alignSelf: 'center' },
  scroll: { flexGrow: 1 },
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
});
