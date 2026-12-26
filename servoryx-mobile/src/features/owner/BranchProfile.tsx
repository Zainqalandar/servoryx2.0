import React from 'react';
import {
  StyleSheet,
  Image,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import { type NavigationProp, useNavigation } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import {
  CompanyHero,
  CompanyGroup,
  CompanyRow,
} from '../../components/CompanySurfaces';
import {
  ChevronRightIcon,
  ClockIcon,
  EyeOffIcon,
  MapIcon,
  MapPinIcon,
  PhoneIcon,
  StarIcon,
  WrenchIcon,
  ZapIcon,
} from '../../components/icons';
import { Card, StatusBadge } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Branch, BusinessType } from './contracts';
import {
  BranchHeader,
  BranchPage,
  BranchScopeLine,
  ListRow,
  ui,
  IconTile,
} from './BranchUI';
import { BranchMapPreview } from './BranchMapPin';
import { WeeklySchedule, useLocalDay, hoursToday } from './BranchWorkingHours';
import { weekdayNames } from './forms';
import type { BranchTab } from './navigation';
import { OwnerNotice } from './OwnerVisuals';

function BranchBadge({ active }: { active: boolean }) {
  const { colors, space, radius } = useAppTheme();
  const ink = active ? 'success' : 'muted';
  return (
    <View
      style={[
        ui.line,
        styles.badge,
        {
          backgroundColor: active ? colors.successSoft : colors.disabledSurface,
          borderRadius: radius.pill,
          paddingVertical: space[4],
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
          backgroundColor: colors[ink],
        }}
      />
      <AppText variant="label" color={ink}>
        {active ? 'Active' : 'Inactive'}
      </AppText>
    </View>
  );
}

export function BranchListRow({
  branch,
  open,
  first,
  last,
}: {
  branch: Branch;
  open: () => void;
  first: boolean;
  last: boolean;
}) {
  const { colors, sizes, radius, space } = useAppTheme();
  const { fontScale, width } = useWindowDimensions();
  const small = width / fontScale < 350;
  const detail = [
    branch.city,
    branch.countryCode,
    branch.priceCurrencyCode,
  ].join(' · ');
  return (
    <ListRow
      first={first}
      last={last}
      onPress={open}
      label={'Open branch ' + branch.name}
      hint={detail + (branch.active ? ' · Active' : ' · Inactive')}
    >
      <View
        style={[
          ui.middle,
          ui.clip,
          {
            width: sizes.touch,
            height: sizes.touch,
            borderRadius: radius.control,
            backgroundColor: colors.primarySoft,
          },
        ]}
      >
        <MapIcon
          absoluteStrokeWidth
          accessible={false}
          size={sizes.avatar}
          color={colors.surface}
          style={styles.map}
        />
        <MapPinIcon
          accessible={false}
          color={colors.surface}
          fill={branch.active ? colors.primary : colors.muted}
          size={space[32]}
        />
      </View>
      <View style={[ui.flex, { gap: space[4] }]}>
        <AppText style={ui.bold}>{branch.name}</AppText>
        <AppText variant="meta" color="muted">
          {detail}
        </AppText>
        {small ? <BranchBadge active={branch.active} /> : null}
      </View>
      {!small ? (
        <View>
          <BranchBadge active={branch.active} />
        </View>
      ) : null}
    </ListRow>
  );
}

export function BranchProfile({
  branch,
  scope,
  businessActive,
  type,
  view,
  back,
  show,
  edit,
  services,
  canPrice,
  canReview,
  manager = false,
}: {
  branch: Branch;
  scope: string[];
  businessActive: boolean;
  type: BusinessType;
  view?: 'hours' | 'location';
  back: () => void;
  show: (view: 'hours' | 'location') => void;
  edit?: (tab: BranchTab) => void;
  services: () => void;
  canPrice: boolean;
  canReview: boolean;
  manager?: boolean;
}) {
  const { space, colors, sizes } = useAppTheme();
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const { width, fontScale } = useWindowDimensions();
  const active = branch.active && businessActive;
  const today = useLocalDay(branch.timezone);
  const hours = hoursToday(branch.workingHours, today);
  const showHours = view === 'hours';
  const heading = showHours
    ? 'Working hours'
    : view === 'location'
    ? 'Branch location'
    : 'Branch profile';
  const illustration = width / fontScale >= 350;
  const header = (
    <BranchHeader
      title={heading}
      back={back}
      editLabel={
        showHours
          ? 'Edit working hours'
          : view
          ? 'Edit location'
          : manager
          ? 'Edit branch details'
          : 'Edit branch'
      }
      edit={
        edit && active
          ? () => edit(showHours ? 'Hours' : view ? 'Location' : 'Details')
          : undefined
      }
    />
  );
  const location = () => show('location');
  if (view)
    return (
      <BranchPage header={header}>
        <BranchScopeLine scope={scope} />
        {showHours ? (
          <>
            <View style={[ui.line, { gap: space[12] }]}>
              <IconTile icon={ClockIcon} />
              <View style={ui.flex}>
                <AppText variant="subtitle">
                  {today === undefined
                    ? 'Local hours'
                    : 'Today, ' + weekdayNames[today]}
                </AppText>
                <AppText color="muted" variant="meta">
                  {hours} · {branch.timezone}
                </AppText>
              </View>
            </View>
            <AppText variant="section">Weekly schedule</AppText>
            <WeeklySchedule hours={branch.workingHours} today={today} />
          </>
        ) : (
          <>
            <AppText style={ui.bold}>
              {branch.address}, {branch.city}
            </AppText>
            <BranchMapPreview location={branch.location} expanded />
            <AppText variant="meta" color="muted">
              {branch.location.latitude}, {branch.location.longitude}
            </AppText>
            <AppText variant="section">Coverage areas</AppText>
            <View style={[ui.line, ui.wrap, { gap: space[8] }]}>
              {branch.serviceAreas.map(area => (
                <StatusBadge key={area} label={area} tone="success" />
              ))}
            </View>
          </>
        )}
      </BranchPage>
    );
  return (
    <BranchPage header={header}>
      <CompanyHero compact>
        <View style={[ui.line, { padding: space[4] }]}>
          <View style={[ui.flex, { gap: space[8] }]}>
            <BranchBadge active={branch.active} />
            <AppText color="onFeature" variant="title">
              {branch.name}
            </AppText>
            <AppText color="featureMuted" variant="meta">
              {scope.slice(0, -1).join(' · ')}
            </AppText>
            <View style={[ui.line, { gap: space[4] }]}>
              <MapPinIcon
                size={space[16]}
                color={colors.onFeature}
                accessible={false}
              />
              <AppText color="onFeature" variant="meta">
                {branch.city}, {branch.countryCode} · {branch.priceCurrencyCode}
              </AppText>
            </View>
          </View>
          {type === 'PLUMBING' && illustration ? (
            <Image
              accessible={false}
              source={require('../../assets/branch.png')}
              resizeMode="contain"
              style={styles.shop}
            />
          ) : type === 'ELECTRICAL' ? (
            <ZapIcon
              size={illustration ? sizes.avatar : sizes.icon}
              color={colors.accent}
              accessible={false}
            />
          ) : null}
        </View>
      </CompanyHero>
      {!active ? (
        <OwnerNotice
          tone="warning"
          icon={EyeOffIcon}
          title={businessActive ? 'Inactive branch' : 'Inactive business'}
          message="Hidden from search. New inquiries are off. Existing conversations stay available."
        />
      ) : null}
      <CompanyGroup>
        <CompanyRow
          title={active && canPrice ? 'Services & prices' : 'Branch services'}
          detail={
            active && canPrice
              ? 'Availability and branch pricing'
              : 'View configured services'
          }
          icon={WrenchIcon}
          tone="plumbing"
          onPress={services}
        />
        <CompanyRow
          title="Working hours"
          detail={
            active && today !== undefined
              ? 'Today · ' + hours
              : 'Saved schedule'
          }
          icon={ClockIcon}
          onPress={() => show('hours')}
        />
        {canReview ? (
          <CompanyRow
            title="Feedback"
            detail="Customer reviews"
            icon={StarIcon}
            tone="electrical"
            onPress={() =>
              navigation.navigate('CompanyFeedback', {
                scope: 'BRANCH',
                id: branch.id,
              })
            }
          />
        ) : null}
      </CompanyGroup>
      <AppText variant="section" accessibilityRole="header">
        Location &amp; contact
      </AppText>
      <Card style={[ui.clip, { padding: space[0], gap: space[0] }]}>
        {active ? (
          <BranchMapPreview location={branch.location} open={location} />
        ) : null}
        <View
          style={{ paddingHorizontal: space[16], paddingVertical: space[4] }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Map, ' + branch.address}
            onPress={location}
            style={[ui.line, { minHeight: sizes.touch, gap: space[12] }]}
          >
            <MapPinIcon
              accessible={false}
              color={colors.primary}
              size={sizes.smallIcon}
            />
            <AppText variant="meta" style={[ui.flex, ui.bold]}>
              {branch.address}, {branch.city}
            </AppText>
            <AppText variant="label" color="primary">
              Map
            </AppText>
          </Pressable>
          <View style={[ui.line, { gap: space[12] }]}>
            <PhoneIcon
              accessible={false}
              color={colors.primary}
              size={sizes.smallIcon}
            />
            <AppText selectable variant="meta">
              {branch.contactPhone}
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={location}
            style={[ui.line, { gap: space[12], minHeight: sizes.touch }]}
          >
            <MapIcon
              accessible={false}
              color={colors.primary}
              size={sizes.smallIcon}
            />
            <AppText style={ui.flex} variant="meta">
              {branch.serviceAreas.length} coverage{' '}
              {branch.serviceAreas.length === 1 ? 'area' : 'areas'}
            </AppText>
            <ChevronRightIcon
              accessible={false}
              color={colors.muted}
              size={sizes.smallIcon}
            />
          </Pressable>
        </View>
      </Card>
    </BranchPage>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start' },
  map: { position: 'absolute' },
  shop: { width: '39%', aspectRatio: 1 },
});
