import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  ClockIcon,
  DropletIcon,
  FlagIcon,
  MapIcon,
  MapPinIcon,
  PhoneIcon,
  StarIcon,
  ZapIcon,
  type LucideIcon,
} from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { Divider } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReportAction } from '../admin/ReportLinks';
import { branchHours, intervalsLabel, weekdays } from './branchHours';
import { BranchReviewSummary } from './BranchServiceParts';
import type { PublicBranch } from './discoveryApi';
import { typeLabels } from './parts';

function DetailRow({
  icon: Icon,
  children,
}: React.PropsWithChildren<{ icon: LucideIcon }>) {
  const { colors, space, sizes } = useAppTheme();
  return (
    <>
      <Divider />
      <View
        style={[styles.detail, { paddingVertical: space[12], gap: space[12] }]}
      >
        <Icon color={colors.primary} size={sizes.icon} accessible={false} />
        <View style={[styles.fill, { gap: space[4] }]}>{children}</View>
      </View>
    </>
  );
}

function BranchHours({ branch }: { branch: PublicBranch }) {
  const { colors, radius, space, motion } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const today = branchHours(branch, now);
  const listed = branch.workingHours.some(day => day.intervals.length);
  return (
    <DetailRow icon={ClockIcon}>
      <View style={[styles.between, { gap: space[4] }]}>
        <AppText style={styles.bold}>
          {today ? 'Today’s hours' : 'Working hours'}
        </AppText>
        {today ? (
          <View
            style={[
              styles.row,
              {
                borderRadius: radius.pill,
                backgroundColor: today.open
                  ? colors.successSoft
                  : colors.disabledSurface,
                paddingHorizontal: space[8],
                gap: space[4],
              },
            ]}
          >
            <View
              style={{
                width: space[8],
                height: space[8],
                borderRadius: radius.pill,
                backgroundColor: today.open ? colors.success : colors.muted,
              }}
            />
            <AppText variant="label" color={today.open ? 'success' : 'muted'}>
              {today.open ? 'Open now' : 'Closed'}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={[styles.between, { gap: space[4] }]}>
        <AppText variant="meta" color="muted">
          {today?.label ??
            (listed ? branch.timezone : 'No opening hours listed.')}
        </AppText>
        {listed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Full week"
            accessibilityState={{ expanded }}
            hitSlop={space[12]}
            onPress={() => setExpanded(value => !value)}
            style={({ pressed }) => [
              styles.row,
              { gap: space[4], opacity: pressed ? motion.pressedOpacity : 1 },
            ]}
          >
            <AppText color="primary" variant="meta" style={styles.bold}>
              Full week
            </AppText>
            <ChevronDownIcon
              accessible={false}
              color={colors.primary}
              size={space[16]}
              style={expanded && styles.flipped}
            />
          </Pressable>
        ) : null}
      </View>
      {expanded ? (
        <View style={{ gap: space[8], paddingTop: space[8] }}>
          <AppText variant="label" color="muted">
            {branch.timezone}
          </AppText>
          {branch.workingHours.map(day => (
            <View style={[styles.between, { gap: space[4] }]} key={day.weekday}>
              <AppText variant="label">{weekdays[day.weekday]}</AppText>
              <AppText variant="meta" color="muted">
                {intervalsLabel(day.intervals)}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </DetailRow>
  );
}

export function BranchDetailsSheet({
  visible,
  branch,
  onClose,
  map,
}: {
  visible: boolean;
  branch: PublicBranch;
  onClose: () => void;
  map: () => void;
}) {
  const { colors, sizes, radius, space, motion } = useAppTheme();
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const report = useReportAction();
  const [callFailed, setCallFailed] = useState(false);
  const plumbing = branch.business.type === 'PLUMBING';
  const TypeIcon = plumbing ? DropletIcon : ZapIcon;
  const phone = branch.contactPhone;
  return (
    <Sheet
      title="Branch details"
      visible={visible}
      onClose={() => {
        setCallFailed(false);
        onClose();
      }}
    >
      <View>
        <View
          style={[styles.row, { gap: space[12], paddingBottom: space[16] }]}
        >
          <View
            style={[
              styles.tile,
              {
                backgroundColor: plumbing
                  ? colors.plumbingSoft
                  : colors.electricalSoft,
                width: sizes.avatar,
                height: sizes.avatar,
                borderRadius: radius.card,
              },
            ]}
          >
            <TypeIcon
              accessible={false}
              size={space[32]}
              color={plumbing ? colors.plumbing : colors.electrical}
            />
          </View>
          <View style={[styles.fill, { gap: space[4] }]}>
            <AppText variant="subtitle" style={styles.bold}>
              {branch.name}
            </AppText>
            <View style={[styles.row, styles.wrap, { gap: space[8] }]}>
              <AppText variant="meta" color="muted">
                {typeLabels[branch.business.type]} ·
              </AppText>
              <BranchReviewSummary rating={branch.rating} />
            </View>
          </View>
        </View>
        <DetailRow icon={MapPinIcon}>
          <View style={[styles.between, { gap: space[4] }]}>
            <AppText style={styles.bold}>Address</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View on map"
              hitSlop={space[12]}
              onPress={map}
              style={({ pressed }) => [
                styles.row,
                { gap: space[4], opacity: pressed ? motion.pressedOpacity : 1 },
              ]}
            >
              <AppText variant="meta" style={styles.bold} color="primary">
                View on map
              </AppText>
              <ArrowUpRightIcon
                size={space[16]}
                color={colors.primary}
                accessible={false}
              />
            </Pressable>
          </View>
          <AppText variant="meta" color="muted">
            {branch.address}
          </AppText>
        </DetailRow>
        <BranchHours branch={branch} />
        <DetailRow icon={MapIcon}>
          <AppText style={styles.bold}>Service area</AppText>
          <AppText variant="meta" color="muted">
            {branch.serviceAreas.join(', ') || 'No service areas listed.'}
          </AppText>
        </DetailRow>
        {phone ? (
          <Button
            label="Call branch"
            icon={PhoneIcon}
            style={{ marginTop: space[8] }}
            onPress={() => {
              setCallFailed(false);
              Linking.openURL('tel:' + phone).catch(() => setCallFailed(true));
            }}
          />
        ) : null}
        {callFailed ? (
          <AppText color="danger" accessibilityRole="alert" selectable>
            Could not open the dialer. Call {phone}.
          </AppText>
        ) : null}
        <View style={[styles.row, styles.wrap, { marginTop: space[8] }]}>
          <Button
            label="View reviews"
            compact
            variant="ghost"
            icon={StarIcon}
            style={styles.link}
            onPress={() => {
              onClose();
              navigation.navigate('PublicReviews', {
                scope: 'BRANCH',
                id: branch.id,
              });
            }}
          />
          {report ? (
            <>
              <View
                style={{
                  height: space[20],
                  width: StyleSheet.hairlineWidth,
                  backgroundColor: colors.border,
                }}
              />
              <Button
                label="Report branch"
                compact
                variant="ghost"
                icon={FlagIcon}
                style={styles.link}
                onPress={() => {
                  onClose();
                  report({
                    targetType: 'BRANCH',
                    targetId: branch.id,
                    title: branch.name,
                  });
                }}
              />
            </>
          ) : null}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  detail: { flexDirection: 'row', alignItems: 'flex-start' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  bold: { fontWeight: '700' },
  flipped: { transform: [{ rotate: '180deg' }] },
  link: { flexGrow: 1, flexBasis: 132 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
});
