import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import {
  ChevronLeftIcon,
  BadgeCheckIcon,
  ChevronRightIcon,
  MicIcon,
  FileTextIcon,
  ImageIcon,
  WrenchIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { formattedPrice, PublicPhoto } from '../discovery/parts';
import type { ChatEntry, Identity, OfferingContext } from './inquiryApi';

export function Avatar({
  name,
  logo,
  small = false,
}: {
  name: string;
  logo?: Identity['logo'];
  small?: boolean;
}) {
  const { colors, radius, sizes } = useAppTheme();
  const size = small ? sizes.brandMark : sizes.avatar;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(v => Array.from(v)[0])
    .join('')
    .toUpperCase();
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: radius.pill,
          backgroundColor: colors.primarySoft,
        },
      ]}
    >
      {logo ? (
        <PublicPhoto
          thumbnail
          thumbnailSize={size}
          title={name}
          fit="contain"
          media={logo}
        />
      ) : (
        <AppText numberOfLines={1} variant="subtitle" color="primary">
          {initials}
        </AppText>
      )}
    </View>
  );
}
export function ChatName({
  name,
  verified,
}: {
  name: string;
  verified: boolean;
}) {
  const { colors, space } = useAppTheme();
  return (
    <View style={[styles.row, { gap: space[4] }]}>
      <AppText variant="subtitle" numberOfLines={1} ellipsizeMode="tail">
        {name}
      </AppText>
      {verified ? (
        <BadgeCheckIcon
          fill={colors.primary}
          color={colors.surface}
          size={space[20]}
          accessibilityLabel="Verified company"
        />
      ) : null}
    </View>
  );
}
function display(identity: Identity, customer: boolean) {
  const kind =
    identity.businessType === 'PLUMBING'
      ? 'Plumbing'
      : identity.businessType === 'ELECTRICAL'
      ? 'Electrical'
      : '';
  return {
    name: customer ? identity.companyName : identity.customerName ?? 'Customer',
    subtitle: [
      identity.branchName,
      customer
        ? identity.branchName
            .toLowerCase()
            .includes(identity.city.toLowerCase())
          ? ''
          : identity.city
        : kind,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}
export function BranchHeader({
  identity,
  customer,
  back,
  details,
}: {
  identity: Identity;
  customer: boolean;
  back: () => void;
  details?: () => void;
}) {
  const { space, colors, sizes, motion } = useAppTheme();
  const { name, subtitle } = display(identity, customer);
  return (
    <View
      style={[
        styles.row,
        {
          paddingRight: space[12],
          paddingVertical: space[8],
          backgroundColor: colors.surface,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={back}
        style={({ pressed }) => [
          styles.back,
          {
            width: sizes.touch,
            height: sizes.touch,
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <ChevronLeftIcon color={colors.ink} size={sizes.icon} />
      </Pressable>
      <Pressable
        style={[styles.row, styles.fill, { gap: space[8] }]}
        disabled={!details}
        accessibilityLabel={details ? 'Chat details' : undefined}
        accessibilityHint={details ? name + ', ' + subtitle : undefined}
        accessibilityRole={details ? 'button' : undefined}
        onPress={details}
      >
        <Avatar small name={name} logo={customer ? identity.logo : null} />
        <View style={styles.fill}>
          <ChatName name={name} verified={customer && identity.verified} />
          <AppText variant="meta" color="muted" numberOfLines={2}>
            {subtitle}
          </AppText>
        </View>
      </Pressable>
    </View>
  );
}
export function OfferingCard({
  offering,
  image,
  open,
}: {
  offering: OfferingContext;
  image?: Identity['logo'];
  open?: () => void;
}) {
  const { space, colors, radius, sizes } = useAppTheme();
  return (
    <Pressable
      disabled={!open}
      onPress={open}
      accessibilityRole={open ? 'button' : undefined}
      accessibilityLabel={open ? 'View ' + offering.serviceName : undefined}
      style={[
        styles.row,
        {
          padding: space[8],
          gap: space[8],
          backgroundColor: colors.surface,
          borderRadius: radius.control,
          borderColor: colors.border,
          borderWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <PublicPhoto
        media={image ?? null}
        title={offering.serviceName + ' photo'}
        thumbnail
        placeholder={WrenchIcon}
        thumbnailSize={sizes.avatar + space[12]}
      />
      <View style={styles.fill}>
        <AppText style={styles.bold}>{offering.serviceName}</AppText>
        <AppText variant="meta" color="muted">
          {offering.branchName}
        </AppText>
        <AppText style={styles.bold} color="primary">
          {formattedPrice(offering.price)}
        </AppText>
      </View>
      {open ? (
        <ChevronRightIcon size={sizes.smallIcon} color={colors.muted} />
      ) : null}
    </Pressable>
  );
}
export function chatDate(iso: string) {
  const date = new Date(iso),
    now = new Date();
  if (date.toDateString() === now.toDateString())
    return date.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  now.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== new Date().getFullYear()
      ? { year: 'numeric' }
      : {}),
  });
}
export function ChatRow({
  entry,
  account,
  customer,
  open,
}: {
  entry: ChatEntry;
  account: string;
  customer: boolean;
  open: () => void;
}) {
  const { space, colors, radius, motion } = useAppTheme();
  const { message, identity, staff, unread } = entry;
  const { name, subtitle } = display(identity, customer);
  const prefix =
    message.senderId === account
      ? 'You: '
      : staff
      ? staff.name.split(' ')[0] + ': '
      : '';
  const Icon = message.quotation
    ? FileTextIcon
    : message.kind === 'VOICE'
    ? MicIcon
    : message.kind === 'IMAGE'
    ? ImageIcon
    : null;
  const preview = message.quotation
    ? 'Estimate · ' + formattedPrice(message.quotation.price)
    : message.kind === 'VOICE'
    ? 'Voice message'
    : message.body?.replace(/\s+/g, ' ') ?? 'Photo';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Open chat with ' + name + ', ' + identity.branchName}
      accessibilityHint={[
        subtitle,
        prefix + preview,
        unread ? unread + ' unread' : '',
      ]
        .filter(Boolean)
        .join('. ')}
      onPress={open}
      style={({ pressed }) => [
        styles.row,
        {
          gap: space[12],
          paddingVertical: space[12],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <Avatar name={name} logo={customer ? identity.logo : null} />
      <View style={styles.fill}>
        <View style={[styles.row, { gap: space[4] }]}>
          <View style={styles.fill}>
            <ChatName name={name} verified={customer && identity.verified} />
          </View>
          <AppText variant="label" color={unread ? 'primary' : 'muted'}>
            {chatDate(message.createdAt)}
          </AppText>
        </View>
        <AppText variant="meta" color="muted" numberOfLines={2}>
          {subtitle}
        </AppText>
        <View style={[styles.row, { gap: space[4], marginTop: space[4] }]}>
          {Icon ? <Icon color={colors.muted} size={space[16]} /> : null}
          <AppText
            variant="meta"
            color={unread ? 'ink' : 'muted'}
            style={[styles.fill, unread ? styles.bold : null]}
            numberOfLines={1}
          >
            {prefix + preview}
          </AppText>
          {unread ? (
            <View
              style={[
                styles.avatar,
                {
                  borderRadius: radius.pill,
                  backgroundColor: colors.primary,
                  minWidth: space[20],
                  minHeight: space[20],
                  paddingHorizontal: space[4],
                },
              ]}
            >
              <AppText variant="label" color="onPrimary">
                {unread > 99 ? '99+' : unread}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
export function ChatPill({
  label,
  active,
  select,
}: {
  label: string;
  active: boolean;
  select: () => void;
}) {
  const { colors, radius, space, sizes } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={select}
      style={[styles.avatar, styles.pill, { minHeight: sizes.touch }]}
    >
      <View
        style={{
          backgroundColor: active ? colors.primary : colors.primarySoft,
          borderRadius: radius.pill,
          paddingVertical: space[8],
          paddingHorizontal: space[12],
        }}
      >
        <AppText variant="meta" color={active ? 'onPrimary' : 'ink'}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  back: { alignItems: 'center', justifyContent: 'center' },
  pill: { maxWidth: '100%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bold: { fontWeight: '600' },
});
