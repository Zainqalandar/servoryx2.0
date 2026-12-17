import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  Linking,
  Pressable,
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
  BadgeCheckIcon,
  ChevronRightIcon,
  DropletIcon,
  ImageIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  StarIcon,
  ZapIcon,
  WrenchIcon,
  type LucideIcon,
} from '../../components/icons';
import { AppHeader } from '../../components/Surfaces';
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
} from './discoveryApi';

export const typeLabels: Record<BusinessType, string> = {
  PLUMBING: 'Plumbing',
  ELECTRICAL: 'Electrical',
};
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
  inline = false,
  titleVariant = 'subtitle',
}: {
  title?: string;
  onBack: () => void;
  inline?: boolean;
  titleVariant?: 'subtitle' | 'title';
}) {
  const { space } = useAppTheme();
  if (inline) {
    return (
      <View style={[styles.wrap, { gap: space[8] }]}>
        <IconButton label="Go back" icon={ArrowLeftIcon} onPress={onBack} />
        <AppText
          variant={titleVariant}
          accessibilityRole="header"
          style={styles.rowContent}
        >
          {title}
        </AppText>
      </View>
    );
  }
  return (
    <View style={{ gap: space[12] }}>
      <View style={styles.start}>
        <IconButton label="Go back" icon={ArrowLeftIcon} onPress={onBack} />
      </View>
      {title ? <AppHeader title={title} /> : null}
    </View>
  );
}

export function TypeChoices({
  value,
  onChange,
  showLabel = true,
  segmented = false,
}: {
  value: BusinessType | undefined;
  onChange: (type: BusinessType) => void;
  showLabel?: boolean;
  segmented?: boolean;
}) {
  const { colors, radius, sizes, space, motion } = useAppTheme();
  const options = [
    ['PLUMBING', DropletIcon, colors.plumbing, colors.plumbingSoft],
    ['ELECTRICAL', ZapIcon, colors.electrical, colors.electricalSoft],
  ] as const;
  return (
    <View style={{ gap: space[8] }}>
      {showLabel ? <AppText variant="label">Service type</AppText> : null}
      <View
        accessibilityRole="radiogroup"
        style={[
          styles.wrap,
          segmented && styles.segmentTrack,
          segmented && {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.control,
          },
          { gap: segmented ? space[0] : space[8] },
        ]}
      >
        {options.map(([type, Icon, accent, background]) => (
          <Pressable
            key={type}
            accessibilityRole="radio"
            accessibilityLabel={typeLabels[type]}
            accessibilityHint={value === type ? 'Tap again to show both service types.' : undefined}
            accessibilityState={{ checked: value === type }}
            onPress={() => onChange(type)}
            style={({ pressed }) => [
              styles.typeTile,
              segmented && styles.typeSegment,
              {
                minHeight: segmented
                  ? sizes.control
                  : sizes.control + space[32],
                padding: space[8],
                gap: space[8],
                backgroundColor: segmented
                  ? value === type
                    ? background
                    : colors.surface
                  : background,
                borderRadius: radius.control,
                borderColor: value === type ? accent : colors.transparent,
                opacity: pressed ? motion.pressedOpacity : 1,
              },
            ]}
          >
            <Icon size={sizes.icon} color={accent} accessible={false} />
            <AppText
              variant={segmented ? 'body' : 'label'}
              style={[styles.center, segmented && styles.segmentText]}
            >
              {typeLabels[type]}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function PublicPhoto({
  media,
  title,
  showFailure = false,
  thumbnail = false,
  fit = 'cover',
  thumbnailSize,
  aspectRatio,
  edgeToEdge = false,
  placeholder: Placeholder = ImageIcon,
}: {
  media: MediaRef | null;
  title: string;
  showFailure?: boolean;
  thumbnail?: boolean;
  fit?: 'cover' | 'contain';
  thumbnailSize?: number;
  aspectRatio?: number;
  edgeToEdge?: boolean;
  placeholder?: LucideIcon;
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
        styles.photo,
        {
          aspectRatio: unavailable
            ? undefined
            : thumbnail
            ? 1
            : aspectRatio ?? 1.7,
          width: thumbnail
            ? thumbnailSize ?? sizes.avatar + space[24]
            : undefined,
          backgroundColor: thumbnail ? colors.primarySoft : colors.feature,
          borderRadius: thumbnail ? radius.control : radius.feature,
          padding: thumbnail ? space[8] : space[16],
        },
        edgeToEdge && styles.edgeToEdge,
      ]}
    >
      {url && !failed ? (
        <Image
          source={{ uri: url }}
          style={StyleSheet.absoluteFill}
          resizeMode={fit}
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
        <Placeholder
          size={thumbnail ? sizes.icon : sizes.avatar}
          color={thumbnail ? colors.primary : colors.featureMuted}
          accessible={false}
        />
      )}
    </View>
  );
}

export function DiscoveryRow({
  title,
  label,
  hint,
  leading,
  onPress,
  dense = false,
  grouped,
  children,
}: React.PropsWithChildren<{
  title: string;
  label?: string;
  hint?: string;
  leading?: React.ReactNode;
  onPress: () => void;
  dense?: boolean;
  grouped?: { first: boolean; last: boolean };
}>) {
  const { colors, sizes, radius, space } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.resultRow,
        {
          gap: dense ? space[8] : space[12],
          padding: dense ? space[8] : space[12],
          minHeight: sizes.control,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: pressed ? colors.primarySoft : colors.surface,
        },
        grouped && {
          borderTopWidth: grouped.first ? 1 : 0,
          borderTopLeftRadius: grouped.first ? radius.card : 0,
          borderTopRightRadius: grouped.first ? radius.card : 0,
          borderBottomLeftRadius: grouped.last ? radius.card : 0,
          borderBottomRightRadius: grouped.last ? radius.card : 0,
        },
      ]}
    >
      {leading}
      <View style={[styles.rowContent, { gap: space[4] }]}>
        <AppText variant={dense ? 'label' : 'subtitle'}>{title}</AppText>
        {children}
      </View>
      <ChevronRightIcon
        color={colors.muted}
        size={sizes.smallIcon}
        accessible={false}
      />
    </Pressable>
  );
}

export function BranchRating({ rating }: { rating: Rating }) {
  const { colors, space, sizes } = useAppTheme();
  return (
    <View
      accessible
      accessibilityLabel={ratingLabel(rating)}
      style={[styles.wrap, { gap: space[4] }]}
    >
      {rating.average === null ? (
        <AppText variant="meta" color="muted">
          Unrated
        </AppText>
      ) : (
        <>
          <StarIcon
            size={sizes.smallIcon}
            color={colors.accent}
            fill={colors.accent}
            accessible={false}
          />
          <AppText variant="label">
            {rating.average.toFixed(1)} ({rating.count})
          </AppText>
        </>
      )}
    </View>
  );
}

export function BranchCard({
  branch,
  open,
  action = 'View branch',
  companyFirst = false,
}: {
  branch: PublicBranch;
  open: () => void;
  action?: string;
  companyFirst?: boolean;
}) {
  const { colors, sizes, space } = useAppTheme();
  if (companyFirst) {
    const Placeholder =
      branch.business.type === 'PLUMBING' ? WrenchIcon : ZapIcon;
    return (
      <DiscoveryRow
        title={branch.company.name}
        label={`View company ${branch.company.name}, ${branch.name}`}
        hint={`Verified company, branch rating: ${ratingLabel(branch.rating)}.`}
        onPress={open}
        leading={
          <PublicPhoto
            media={branch.company.logo}
            title={`${branch.company.name} logo`}
            thumbnail
            thumbnailSize={sizes.avatar}
            fit="contain"
            placeholder={Placeholder}
          />
        }
      >
        <View style={[styles.wrap, { gap: space[4] }]}>
          <BadgeCheckIcon
            size={sizes.smallIcon}
            color={colors.success}
            accessibilityLabel="Verified company"
          />
          <AppText variant="meta" color="muted">
            {branch.name} · {typeLabels[branch.business.type]}
          </AppText>
        </View>
        <View style={[styles.wrap, { gap: space[8] }]}>
          <AppText variant="meta" color="muted">
            {branch.servicePreview.name} ·{' '}
            {formattedPrice(branch.servicePreview.effectivePrice)}
          </AppText>
          <AppText variant="label" color="primary">
            View company
          </AppText>
        </View>
      </DiscoveryRow>
    );
  }
  return (
    <DiscoveryRow
      title={branch.name}
      label={`${action} ${branch.name}`}
      hint={`${branch.company.name}, verified company. ${branch.city}, ${
        branch.countryCode
      }. ${ratingLabel(branch.rating)}.`}
      onPress={open}
      leading={
        <PublicPhoto
          media={branch.company.logo}
          title={branch.company.name + ' logo'}
          thumbnail
          fit="contain"
          placeholder={
            branch.business.type === 'PLUMBING' ? WrenchIcon : ZapIcon
          }
        />
      }
    >
      <View style={[styles.wrap, { gap: space[4] }]}>
        <AppText variant="meta" color="muted">
          {branch.company.name}
        </AppText>
        <BadgeCheckIcon
          size={sizes.smallIcon}
          color={colors.success}
          accessibilityLabel="Verified company"
        />
      </View>
      <View style={[styles.wrap, { gap: space[4] }]}>
        <MapPinIcon
          size={sizes.smallIcon}
          color={colors.muted}
          accessible={false}
        />
        <AppText variant="meta" color="muted">
          {branch.city}, {branch.countryCode}
        </AppText>
      </View>
      <BranchRating rating={branch.rating} />
      <AppText variant="meta">
        {branch.servicePreview.name} ·{' '}
        {formattedPrice(branch.servicePreview.effectivePrice)}
      </AppText>
    </DiscoveryRow>
  );
}

export function ExploreBranchCard({
  branch,
  open,
}: {
  branch: Pick<PublicBranch, 'id' | 'name' | 'city' | 'company' | 'business' | 'rating' | 'servicePreview'>;
  open: () => void;
}) {
  const { colors, sizes, radius, space } = useAppTheme();
  const price = formattedPrice(branch.servicePreview.effectivePrice);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View company ${branch.company.name}, ${branch.name}`}
      accessibilityHint={`Verified company. ${branch.city}. ${ratingLabel(
        branch.rating,
      )}. ${branch.servicePreview.name}, ${price}.`}
      onPress={open}
      style={({ pressed }) => [
        styles.exploreCard,
        {
          gap: space[12],
          padding: space[12],
          borderRadius: radius.card,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.primarySoft : colors.surface,
        },
      ]}
    >
      <View style={[styles.cardHeading, { gap: space[12] }]}>
        <PublicPhoto
          media={branch.company.logo}
          title={`${branch.company.name} logo`}
          thumbnail
          thumbnailSize={sizes.control}
          fit="contain"
          placeholder={
            branch.business.type === 'PLUMBING' ? WrenchIcon : ZapIcon
          }
        />
        <View style={styles.rowContent}>
          <AppText variant="subtitle">{branch.name}</AppText>
          <View style={[styles.wrap, { gap: space[4] }]}>
            <AppText variant="meta" color="muted">
              {branch.company.name}
            </AppText>
            <BadgeCheckIcon
              color={colors.success}
              size={sizes.smallIcon}
              accessible={false}
            />
          </View>
          <View style={[styles.wrap, { columnGap: space[8] }]}>
            <AppText variant="meta" color="muted">
              {branch.city}
            </AppText>
            <BranchRating rating={branch.rating} />
          </View>
        </View>
        <ChevronRightIcon
          color={colors.muted}
          size={sizes.smallIcon}
          accessible={false}
        />
      </View>
      <View
        style={[
          styles.cardService,
          {
            borderColor: colors.border,
            paddingTop: space[8],
            columnGap: space[8],
          },
        ]}
      >
        <AppText variant="label" style={styles.serviceName}>
          {branch.servicePreview.name}
        </AppText>
        <AppText variant="label" color="primary">
          {price}
        </AppText>
      </View>
    </Pressable>
  );
}

export function ServiceCard({
  service,
  open,
  action = 'View service',
  compact = false,
  dense = false,
  grouped,
}: {
  service: PublicService;
  open: () => void;
  action?: string;
  compact?: boolean;
  dense?: boolean;
  grouped?: { first: boolean; last: boolean };
}) {
  const { colors, sizes } = useAppTheme();
  return (
    <DiscoveryRow
      title={service.name}
      label={`${action} ${service.name}`}
      hint={formattedPrice(service.effectivePrice)}
      onPress={open}
      dense={dense}
      grouped={grouped}
      leading={
        compact ? (
          <WrenchIcon
            size={sizes.icon}
            color={colors.primary}
            accessible={false}
          />
        ) : (
          <PublicPhoto
            media={service.image}
            title={service.name + ' photo'}
            thumbnail
            thumbnailSize={
              grouped ? sizes.control : dense ? sizes.brandMark : undefined
            }
            placeholder={WrenchIcon}
          />
        )
      }
    >
      <AppText variant="label" color="primary">
        {formattedPrice(service.effectivePrice)}
      </AppText>
    </DiscoveryRow>
  );
}

export function PublicContact({
  phone,
  email,
  compact = false,
}: {
  phone: string | null;
  email?: string | null;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const { colors, sizes, space } = useAppTheme();
  async function contact(uri: string) {
    setFailed(false);
    try {
      await Linking.openURL(uri);
    } catch {
      setFailed(true);
    }
  }
  const rows = [
    ...(phone
      ? [
          {
            icon: PhoneIcon,
            value: phone,
            label: `Call ${phone}`,
            uri: 'tel:' + phone,
          },
        ]
      : []),
    ...(email
      ? [
          {
            icon: MailIcon,
            value: email,
            label: `Email ${email}`,
            uri: 'mailto:' + encodeURIComponent(email),
          },
        ]
      : []),
  ];
  return (
    <View style={{ gap: space[8] }}>
      {rows.map(({ icon: Icon, label, value, uri }) =>
        compact ? (
          <Pressable
            key={uri}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => contact(uri)}
            style={[
              styles.contactRow,
              { minHeight: sizes.touch, gap: space[8] },
            ]}
          >
            <Icon
              color={colors.primary}
              size={sizes.smallIcon}
              accessible={false}
            />
            <AppText variant="label" style={styles.rowContent}>
              {value}
            </AppText>
          </Pressable>
        ) : (
          <Button
            key={uri}
            variant="secondary"
            label={value}
            accessibilityLabel={label}
            onPress={() => contact(uri)}
          />
        ),
      )}
      {!rows.length ? (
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
        centered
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
  dock,
  listRef,
  heading,
  grouped = false,
  columns = 1,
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
  dock?: React.ReactElement;
  listRef?: React.Ref<FlatList<T>>;
  heading?: React.ReactElement;
  grouped?: boolean;
  columns?: 1 | 2;
}) {
  const { colors, space, sizes } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gutter = width >= sizes.widePhone ? space[24] : space[20];
  const list = (
    <FlatList
      key={columns}
      numColumns={columns}
      columnWrapperStyle={columns === 2 ? { gap: space[12] } : undefined}
      ref={listRef}
      data={items}
      keyExtractor={identify}
      refreshing={refreshing}
      onRefresh={onRefresh}
      renderItem={render}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      ItemSeparatorComponent={grouped ? undefined : ListSeparator}
      keyboardDismissMode="on-drag"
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
          paddingTop: heading ? space[8] : space[20] + insets.top,
          paddingBottom: space[24] + (bottomInset ? insets.bottom : 0),
        },
      ]}
    />
  );
  return dock || heading ? (
    <View style={[styles.flex, { backgroundColor: colors.canvas }]}>
      {heading ? (
        <View
          style={[
            styles.list,
            {
              width: Math.min(width, sizes.content),
              paddingLeft: Math.max(gutter, insets.left),
              paddingRight: Math.max(gutter, insets.right),
              paddingTop: insets.top + space[8],
            },
          ]}
        >
          {heading}
        </View>
      ) : null}
      {list}
      {dock}
    </View>
  ) : (
    list
  );
}

function ListSeparator() {
  const { space } = useAppTheme();
  return <View style={{ height: space[12] }} />;
}

export function NoBranches({ edit }: { edit?: () => void }) {
  const { space } = useAppTheme();
  return (
    <View style={{ gap: space[12] }}>
      <EmptyState
        title="No matching branches"
        message="Try a wider service area or change the service type."
        centered
      />
      {edit ? <Button label="Edit filters" onPress={edit} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  edgeToEdge: { borderRadius: 0 },
  contactRow: { flexDirection: 'row', alignItems: 'center' },
  start: { alignSelf: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  typeTile: {
    flex: 1,
    flexBasis: 120,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeSegment: { flexDirection: 'row', borderWidth: 1 },
  segmentTrack: { borderWidth: 1 },
  segmentText: { flexShrink: 1, fontWeight: '600' },
  rowContent: { flex: 1 },
  resultRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  exploreCard: { borderWidth: 1 },
  cardHeading: { flexDirection: 'row', alignItems: 'center' },
  cardService: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  serviceName: { flexGrow: 1, flexShrink: 1 },
  photo: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { alignSelf: 'center' },
  photoMessage: { alignItems: 'center' },
});
