import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DropletIcon,
  EllipsisIcon,
  MessageSquareIcon,
  WrenchIcon,
  ZapIcon,
  type LucideIcon,
} from '../../components/icons';
import { OfflineBanner } from '../../components/States';
import { Divider } from '../../components/Surfaces';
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

function HeroGradient() {
  const { colors } = useAppTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="service-photo" x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor={colors.photoScrim} stopOpacity={0.72} />
            <Stop
              offset="0.32"
              stopColor={colors.photoScrim}
              stopOpacity={0.05}
            />
            <Stop offset="0.52" stopColor={colors.photoScrim} stopOpacity={0} />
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

type SlideProps = React.PropsWithChildren<{
  active: boolean;
  online: boolean;
  branch: PublicBranch;
  service: PublicService;
  back: () => void;
  options: () => void;
  company: () => void;
  message?: () => void;
  problem?: React.ReactNode;
}>;

export function BranchServiceSlide({
  active,
  online,
  branch,
  service,
  back,
  options,
  company,
  message,
  problem,
  children,
}: SlideProps) {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, sizes, motion, typography } = useAppTheme();
  const gutter = Math.max(
    insets.left,
    insets.right,
    (width - sizes.content) / 2,
    space[16],
  );
  const bottom = Math.max(space[12], insets.bottom);
  const short = height / fontScale < 610;
  const titleShadow = [styles.shadow, { textShadowColor: colors.photoScrim }];
  // Reserve two description lines, the company tile and the action dock.
  // Longer content can still scroll without reducing the photo to a strip.
  const detailsHeight =
    typography.title.lineHeight +
    typography.section.lineHeight +
    2 * typography.body.lineHeight +
    space[4] +
    sizes.avatar +
    2 * space[12] +
    5 * space[16];
  const controlsHeight =
    sizes.touch + sizes.control + space[8] + space[12] + bottom;
  const hero = Math.max(
    sizes.control * 5 + insets.top,
    Math.min(height * 0.49, height - detailsHeight - controlsHeight),
  );
  const TypeIcon = branch.business.type === 'PLUMBING' ? DropletIcon : ZapIcon;
  const controls = (
    <View
      style={{
        paddingHorizontal: gutter,
        paddingBottom: bottom,
        gap: space[12],
        paddingTop: space[8],
      }}
    >
      {children}
      <Button
        label="Message company"
        icon={MessageSquareIcon}
        disabled={!message}
        onPress={message}
      />
    </View>
  );
  return (
    <View
      style={{ width, backgroundColor: colors.surface }}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      pointerEvents={active ? 'auto' : 'none'}
    >
      <ScrollView
        nestedScrollEnabled
        directionalLockEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="never"
      >
        <View
          style={[
            styles.hero,
            {
              minHeight: hero + radius.feature,
              paddingTop: insets.top + space[4],
              paddingBottom: radius.feature + space[16],
              paddingHorizontal: gutter,
              gap: space[40],
              backgroundColor: colors.feature,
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
          <HeroGradient />
          <View style={[styles.row, { gap: space[8] }]}>
            <PhotoButton label="Go back" icon={ChevronLeftIcon} open={back} />
            <AppText
              variant="subtitle"
              color="onFeature"
              style={[styles.center, styles.bold, titleShadow]}
            >
              Branch services
            </AppText>
            <PhotoButton
              label="Service options"
              icon={EllipsisIcon}
              open={options}
            />
          </View>
          <View style={{ gap: space[4], paddingHorizontal: space[4] }}>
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
          </View>
        </View>
        <View
          style={[
            styles.panel,
            {
              backgroundColor: colors.surface,
              marginTop: -radius.feature,
              borderTopLeftRadius: radius.feature,
              borderTopRightRadius: radius.feature,
              paddingHorizontal: gutter,
              paddingVertical: space[16],
              gap: space[16],
            },
          ]}
        >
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
              </View>
            </>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              'View company ' + branch.company.name + ', ' + branch.name
            }
            onPress={company}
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
            <CompanyIdentity branch={branch} showBranch />
            <ChevronRightIcon
              color={colors.muted}
              size={sizes.smallIcon}
              accessible={false}
            />
          </Pressable>
        </View>
        {short ? controls : null}
      </ScrollView>
      {!short ? controls : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { flex: 1, textAlign: 'center' },
  bold: { fontWeight: '700' },
  category: { letterSpacing: 2 },
  shadow: { textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  hero: { justifyContent: 'space-between' },
  panel: { flexGrow: 1, justifyContent: 'space-between' },
  scroll: { flexGrow: 1 },
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
});
