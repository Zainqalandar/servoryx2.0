import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  Linking,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListRenderItem,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ImageIcon,
  ZapIcon,
  WrenchIcon,
} from '../../components/icons';
import {
  Card,
  AppHeader,
  FilterChip,
  StatusBadge,
} from '../../components/Surfaces';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  UnavailableState,
} from '../../components/States';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ApiError } from '../../services/http';
import { useSession } from '../../services/session';
import { fetchMediaTicket, type MediaRef } from '../media/mediaApi';
import type {
  BusinessType,
  Money,
  PublicBranch,
  PublicService,
  Rating,
  SearchFilters,
} from './discoveryApi';

export const typeLabels: Record<BusinessType, string> = {
  PLUMBING: 'Plumbing',
  ELECTRICAL: 'Electrical',
};
export function locationLabel(filters: SearchFilters) {
  return [filters.city, filters.countryCode, filters.serviceArea]
    .filter(Boolean)
    .join(' · ');
}
export const formattedPrice = (price: Money) =>
  price.currencyCode + ' ' + price.amount.replace(/\B(?=(\d{3})+\.)/g, ',');
export function ratingLabel(rating: Rating) {
  return rating.average === null
    ? 'Unrated · 0 reviews'
    : `${rating.average.toFixed(1)} out of 5 · ${rating.count} ${
        rating.count === 1 ? 'review' : 'reviews'
      }`;
}
export const isUnavailable = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

export function BackHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const { space } = useAppTheme();
  return (
    <View style={{ gap: space[12] }}>
      <View style={styles.start}>
        <IconButton label="Go back" icon={ArrowLeftIcon} onPress={onBack} />
      </View>
      <AppHeader title={title} />
    </View>
  );
}

export function TypeChoices({
  value,
  onChange,
}: {
  value: BusinessType;
  onChange: (type: BusinessType) => void;
}) {
  const { space } = useAppTheme();
  return (
    <View style={{ gap: space[12] }}>
      <AppText variant="label">Service type</AppText>
      <View style={[styles.wrap, { gap: space[8] }]}>
        <FilterChip
          label="Plumbing"
          selection="radio"
          selected={value === 'PLUMBING'}
          onPress={() => onChange('PLUMBING')}
        />
        <FilterChip
          label="Electrical"
          selection="radio"
          selected={value === 'ELECTRICAL'}
          onPress={() => onChange('ELECTRICAL')}
        />
      </View>
    </View>
  );
}

export function PublicPhoto({
  media,
  title,
  showFailure = false,
}: {
  media: MediaRef | null;
  title: string;
  showFailure?: boolean;
}) {
  const { colors, radius, space, sizes } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const ticket = useQuery({
    queryKey: ['discovery', 'public-image', media?.assetId],
    enabled: !!media,
    queryFn: ({ signal }) => fetchMediaTicket(media!, signal, true),
    staleTime: 30000,
  });
  const online = useSession(state => state.online);
  useEffect(() => setFailed(false), [media?.assetId, ticket.data?.url]);
  const url =
    ticket.data?.mimeType === 'image/webp' &&
    Date.parse(ticket.data.expiresAt) > Date.now()
      ? ticket.data.url
      : undefined;
  const unavailable = showFailure && (failed || ticket.isError);
  return (
    <View
      style={[
        !unavailable ? styles.photo : undefined,
        {
          backgroundColor: colors.feature,
          borderRadius: radius.feature,
          padding: space[20],
        },
      ]}
    >
      {url && !failed ? (
        <Image
          source={{ uri: url }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessibilityLabel={title}
          onError={() => setFailed(true)}
        />
      ) : unavailable ? (
        <View style={[styles.photoMessage, { gap: space[8] }]}>
          <AppText color="onFeature">Photo unavailable</AppText>
          <Button
            label="Retry photo"
            variant="secondary"
            disabled={!online}
            loading={ticket.isFetching}
            onPress={() => {
              setFailed(false);
              ticket.refetch();
            }}
          />
        </View>
      ) : (
        <ImageIcon
          size={sizes.avatar}
          color={colors.featureMuted}
          accessible={false}
        />
      )}
    </View>
  );
}

export function BranchCard({
  branch,
  open,
  action = 'View branch',
}: {
  branch: PublicBranch;
  open: () => void;
  action?: string;
}) {
  const { colors, sizes, radius, space } = useAppTheme();
  const plumbing = branch.business.type === 'PLUMBING';
  const TypeIcon = plumbing ? WrenchIcon : ZapIcon;
  return (
    <Card>
      <View style={[styles.wrap, { gap: space[8] }]}>
        <View
          style={[
            styles.tile,
            {
              width: sizes.brandMark,
              height: sizes.brandMark,
              borderRadius: radius.control,
              backgroundColor: plumbing
                ? colors.plumbingSoft
                : colors.electricalSoft,
            },
          ]}
        >
          <TypeIcon
            size={sizes.smallIcon}
            color={plumbing ? colors.plumbing : colors.electrical}
            accessible={false}
          />
        </View>
        <StatusBadge label="Verified company" verified tone="success" />
      </View>
      <AppText variant="subtitle">{branch.name}</AppText>
      <AppText variant="meta" color="muted">
        {branch.company.name} · {branch.city}, {branch.countryCode}
      </AppText>
      <AppText variant="meta" color="primary">
        {ratingLabel(branch.rating)}
      </AppText>
      <AppText>
        {branch.servicePreview.name} ·{' '}
        {formattedPrice(branch.servicePreview.effectivePrice)}
      </AppText>
      <Button
        label={action}
        accessibilityLabel={`${action} ${branch.name}`}
        variant="secondary"
        icon={ArrowRightIcon}
        onPress={open}
      />
    </Card>
  );
}

export function ServiceCard({
  service,
  open,
  action = 'View service',
}: {
  service: PublicService;
  open: () => void;
  action?: string;
}) {
  return (
    <Card>
      <AppText variant="subtitle">{service.name}</AppText>
      <AppText color="primary">
        {formattedPrice(service.effectivePrice)}
      </AppText>
      <Button
        label={action}
        accessibilityLabel={`${action} ${service.name}`}
        variant="secondary"
        icon={ArrowRightIcon}
        onPress={open}
      />
    </Card>
  );
}

export function PublicContact({
  phone,
  email,
}: {
  phone: string | null;
  email?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const { space } = useAppTheme();
  async function contact(uri: string) {
    setFailed(false);
    try {
      await Linking.openURL(uri);
    } catch {
      setFailed(true);
    }
  }
  return (
    <View style={{ gap: space[8] }}>
      {phone ? (
        <Button
          variant="secondary"
          label={phone}
          accessibilityLabel={`Call ${phone}`}
          onPress={() => contact('tel:' + phone)}
        />
      ) : null}
      {email ? (
        <Button
          variant="secondary"
          label={email}
          accessibilityLabel={`Email ${email}`}
          onPress={() => contact('mailto:' + encodeURIComponent(email))}
        />
      ) : null}
      {!phone && !email ? (
        <AppText color="muted">No public contact details.</AppText>
      ) : null}
      {failed ? (
        <AppText accessibilityRole="alert" color="danger">
          This device could not open the contact action.
        </AppText>
      ) : null}
    </View>
  );
}

export function RequestState({
  pending,
  error,
  retry,
  label,
}: {
  pending: boolean;
  error: unknown;
  retry: () => void;
  label: string;
}) {
  if (pending) return <LoadingState label={`Loading ${label}`} />;
  if (isUnavailable(error))
    return (
      <UnavailableState
        title="This listing is unavailable"
        message="Go back to see other available listings."
      />
    );
  if (error)
    return (
      <ErrorState
        title={`Could not load ${label}`}
        message="Check your connection and try again."
        onRetry={retry}
      />
    );
  return null;
}

export function PageFooter({
  more,
  pending,
  failed,
  load,
}: {
  more: boolean;
  pending: boolean;
  failed: boolean;
  load: () => void;
}) {
  if (failed)
    return (
      <ErrorState
        title="Could not load more"
        message="The listings already shown are still available."
        onRetry={load}
      />
    );
  return more ? (
    <Button
      label="Load more"
      variant="secondary"
      loading={pending}
      onPress={load}
    />
  ) : null;
}

export function PublicList<T>({
  items,
  identify,
  render,
  header,
  footer,
  empty,
  bottomInset = false,
  refreshing,
  onRefresh,
}: {
  items: T[];
  identify: (item: T) => string;
  render: ListRenderItem<T>;
  header: React.ReactElement;
  footer?: React.ReactElement;
  empty?: React.ReactElement;
  bottomInset?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const { colors, space, sizes } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gutter = width >= sizes.widePhone ? space[24] : space[20];
  return (
    <FlatList
      data={items}
      keyExtractor={identify}
      refreshing={refreshing}
      onRefresh={onRefresh}
      renderItem={render}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      ItemSeparatorComponent={ListSeparator}
      ListHeaderComponentStyle={{ paddingBottom: space[12] }}
      ListFooterComponentStyle={{ paddingTop: space[16] }}
      keyboardShouldPersistTaps="handled"
      removeClippedSubviews={false}
      style={{ backgroundColor: colors.canvas }}
      contentContainerStyle={[
        styles.list,
        {
          width: Math.min(width, sizes.content),
          paddingLeft: Math.max(gutter, insets.left),
          paddingRight: Math.max(gutter, insets.right),
          paddingTop: space[20] + insets.top,
          paddingBottom: space[24] + (bottomInset ? insets.bottom : 0),
        },
      ]}
    />
  );
}

function ListSeparator() {
  const { space } = useAppTheme();
  return <View style={{ height: space[12] }} />;
}

export const NoBranches = () => (
  <EmptyState
    title="No matching branches"
    message="Try another city or clear the service area."
  />
);

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  photo: {
    aspectRatio: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { alignSelf: 'center' },
  photoMessage: { alignItems: 'center' },
});
