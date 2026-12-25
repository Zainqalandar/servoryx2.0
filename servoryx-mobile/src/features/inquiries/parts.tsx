import { MessageReportLink } from '../admin/ReportLinks';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { BottomActionBar, KeyboardForm, Screen } from '../../components/Screen';
import { LoadingState } from '../../components/States';
import { useIsFocused } from '@react-navigation/native';
import { VoicePlayer } from './VoiceNotes';
import {
  ArrowLeftIcon,
  CheckCheckIcon,
  CheckIcon,
  ClockIcon,
  CircleAlertIcon,
  DropletIcon,
  FileTextIcon,
  ImageOffIcon,
  LockKeyholeIcon,
  XIcon,
  type LucideIcon,
} from '../../components/icons';
import { onSessionEnd } from '../../services/queryClient';
import { useSession } from '../../services/session';
import { ThemeProvider, useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { formattedPrice } from '../discovery/parts';
import { MediaUploader } from '../media/MediaUploader';
import {
  fetchMediaTicket,
  type MediaRef,
  type MediaScope,
  type MediaTicket,
} from '../media/mediaApi';
import type { Message, MessageReceipt, OfferingContext } from './inquiryApi';
import {
  InquiryFeature,
  InquiryHeading,
  InquiryIdentity,
  InquiryIllustration,
} from './InquiryVisuals';
import { submissionMessage } from './submission';

const time = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  hour12: false,
  minute: '2-digit',
});
const shortDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});
const longDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' });
const fullTime = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const clockTime = (value: string) => time.format(new Date(value));
export const messageTime = (value: string) => fullTime.format(new Date(value));
export function messageDay(value: string) {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return 'Today';
  today.setDate(today.getDate() - 1);
  return date.toDateString() === today.toDateString()
    ? 'Yesterday'
    : longDate.format(date);
}
export const inquiryStartedAt = (value: string) =>
  shortDate.format(new Date(value)) + ' · ' + clockTime(value);

export function ChatHeader({
  title,
  onBack,
  subtitle,
  action,
  compact = false,
  close = false,
}: {
  title: string;
  onBack: () => void;
  subtitle?: string;
  action?: React.ReactNode;
  compact?: boolean;
  close?: boolean;
}) {
  const { space } = useAppTheme();
  return (
    <View style={[styles.header, { gap: space[12] }]}>
      <IconButton
        label={close ? 'Close' : 'Go back'}
        icon={close ? XIcon : ArrowLeftIcon}
        onPress={onBack}
      />
      <View style={styles.title}>
        <AppText
          accessibilityRole="header"
          variant={compact ? 'subtitle' : 'title'}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="meta" color="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function ContextCard({
  offering,
  icon = DropletIcon,
  showBusiness = false,
}: {
  offering: OfferingContext;
  icon?: LucideIcon;
  showBusiness?: boolean;
}) {
  const { colors, space } = useAppTheme();
  return (
    <InquiryIdentity
      title={offering.serviceName}
      detail={`${offering.companyName} · ${offering.branchName}`}
      icon={icon}
    >
      {showBusiness ? (
        <AppText variant="meta" color="featureMuted">
          {offering.businessName}
        </AppText>
      ) : null}
      <View
        style={[
          styles.priceRow,
          {
            gap: space[8],
            paddingTop: space[12],
            borderTopColor: colors.onFeature + '30',
          },
        ]}
      >
        <AppText variant="meta" color="featureMuted">
          Listed price
        </AppText>
        <AppText variant="label" color="onFeature">
          {formattedPrice(offering.price)}
        </AppText>
      </View>
    </InquiryIdentity>
  );
}

export function PhotoAttachment({
  scope,
  locked,
  onChange,
  onBusyChange,
}: {
  scope: MediaScope;
  locked: boolean;
  onChange: (value: MediaRef | undefined) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const online = useSession(state => state.online);
  return (
    <View style={locked ? styles.hidden : undefined}>
      <MediaUploader
        title="Attach a photo"
        scope={scope}
        online={online}
        onChange={asset => onChange(asset?.ref)}
        onBusyChange={onBusyChange}
      />
    </View>
  );
}

export function SendStatus({
  error,
  online,
  retry,
}: {
  error?: unknown;
  online: boolean;
  retry: () => void;
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  if (!error) return null;
  return (
    <View style={{ gap: space[8] }}>
      <View
        style={[
          styles.statusRow,
          {
            gap: space[12],
            padding: space[12],
            borderRadius: radius.control,
            backgroundColor: colors.dangerSoft,
          },
        ]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        <View
          style={[
            styles.statusIcon,
            {
              width: space[32],
              height: space[32],
              borderRadius: radius.pill,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <CircleAlertIcon
            color={colors.danger}
            size={sizes.smallIcon}
            accessible={false}
          />
        </View>
        <View style={styles.title}>
          <AppText variant="label" color="danger">
            Send not confirmed
          </AppText>
          <AppText variant="meta">{submissionMessage(error)}</AppText>
        </View>
      </View>
      <Button label="Retry send" disabled={!online} onPress={retry} />
    </View>
  );
}

export type PendingMessage = {
  text: string;
  createdAt: string;
};

export function PendingMessageBubble({ message }: { message: PendingMessage }) {
  const { colors, space, radius } = useAppTheme();
  return (
    <View
      style={[
        styles.mine,
        styles.textBubble,
        {
          backgroundColor: colors.primary,
          borderRadius: radius.card,
          borderBottomRightRadius: space[4],
          gap: space[4],
          padding: space[12],
          paddingBottom: space[8],
        },
      ]}
    >
      <AppText color="onPrimary">{message.text}</AppText>
      <View style={[styles.stamp, { gap: space[4] }]}>
        <AppText variant="label" color="onPrimary" style={styles.clock}>
          {clockTime(message.createdAt)}
        </AppText>
        <View accessible accessibilityLabel="Sending">
          <ClockIcon
            size={space[12]}
            color={colors.chatTickOnPrimary}
            accessible={false}
          />
        </View>
      </View>
    </View>
  );
}

export function MessageBubble({
  message,
  mine,
  showPhoto,
  inquiryId,
  contextLabel,
  byline,
  children,
  service,
  receipt,
}: {
  service?: string;
  children?: React.ReactNode;
  byline?: string;
  message: Message;
  mine: boolean;
  showPhoto: (ref: MediaRef) => void;
  inquiryId: string;
  contextLabel?: string;
  receipt?: MessageReceipt | null;
}) {
  const { space, colors, radius } = useAppTheme();
  const outgoing = mine && !message.quotation;
  const label = byline ? (
    <AppText variant="label" color={outgoing ? 'onPrimary' : 'primary'}>
      {byline}
    </AppText>
  ) : null;
  const alignment = mine ? styles.mine : styles.theirs;
  const report = !mine ? (
    <MessageReportLink
      messageId={message.id}
      senderId={message.senderId}
      inquiryId={inquiryId}
      contextLabel={contextLabel}
    />
  ) : null;
  const state = receipt ?? 'SENT';
  const Tick = state === 'SENT' ? CheckIcon : CheckCheckIcon;
  function ticks(overPhoto = false) {
    const color =
      state === 'SEEN'
        ? overPhoto
          ? colors.chatSeenOnPhoto
          : outgoing
          ? colors.chatSeenOnPrimary
          : colors.chatSeen
        : overPhoto
        ? colors.onFeature
        : outgoing
        ? colors.chatTickOnPrimary
        : colors.muted;
    return mine ? (
      <View
        accessible
        accessibilityLabel={
          state === 'SEEN'
            ? 'Seen'
            : state === 'DELIVERED'
            ? 'Delivered'
            : 'Sent'
        }
      >
        <Tick size={space[16]} color={color} accessible={false} />
      </View>
    ) : null;
  }
  const stamp = (
    <View style={[styles.stamp, { gap: space[4] }]}>
      <AppText
        variant="label"
        color={outgoing ? 'onPrimary' : 'muted'}
        style={styles.clock}
      >
        {clockTime(message.createdAt)}
      </AppText>
      {ticks()}
      {report}
    </View>
  );
  if (message.quotation) {
    const { price, estimateText, validityNote } = message.quotation;
    return (
      <View
        style={[
          alignment,
          styles.quote,
          {
            padding: space[12],
            gap: space[4],
            borderRadius: radius.card,
            backgroundColor: mine ? colors.primarySoft : colors.surface,
            borderColor: colors.border,
            borderLeftWidth: space[4],
            borderLeftColor: colors.primary,
          },
        ]}
      >
        {label}
        <View style={[styles.header, { gap: space[8] }]}>
          <FileTextIcon size={space[20]} color={colors.primary} />
          <AppText variant="subtitle">Estimate</AppText>
        </View>
        <AppText variant="section" color="primary">
          {formattedPrice(price)}
        </AppText>
        {service ? <AppText style={styles.strong}>{service}</AppText> : null}
        <AppText>{estimateText}</AppText>
        {validityNote ? (
          <AppText variant="meta" color="muted">
            {validityNote}
          </AppText>
        ) : null}
        {stamp}
      </View>
    );
  }
  const media = message.attachments.length > 0;
  const photoOnly =
    mine && message.kind === 'IMAGE' && !message.body && !byline && !children;
  return (
    <View
      style={[
        alignment,
        children
          ? styles.withService
          : media
          ? styles.media
          : styles.textBubble,
        {
          backgroundColor: mine ? colors.primary : colors.surface,
          gap: space[4],
          padding: photoOnly ? space[4] : space[12],
          paddingBottom: photoOnly ? space[4] : space[8],
          borderRadius: radius.card,
          borderBottomLeftRadius: mine ? radius.card : space[4],
          borderBottomRightRadius: mine ? space[4] : radius.card,
          boxShadow: mine
            ? undefined
            : [
                {
                  offsetX: 0,
                  offsetY: 2,
                  blurRadius: 8,
                  color: colors.cardShadow,
                },
              ],
        },
      ]}
    >
      {label}
      {children}
      {message.body ? (
        <AppText color={mine ? 'onPrimary' : 'ink'}>{message.body}</AppText>
      ) : null}
      {message.attachments.map((ref, i) =>
        message.kind === 'VOICE' ? (
          <VoicePlayer
            key={ref.assetId}
            media={ref}
            voice={message.voice}
            mine={mine}
          />
        ) : (
          <InlinePhoto
            key={ref.assetId}
            photo={ref}
            label={
              message.attachments.length === 1
                ? 'View photo'
                : 'View photo ' + (i + 1)
            }
            open={() => showPhoto(ref)}
          />
        ),
      )}
      {photoOnly ? (
        <View
          pointerEvents="none"
          style={[
            styles.overlay,
            styles.stamp,
            {
              backgroundColor: colors.photoButton,
              borderRadius: radius.control,
              right: space[8],
              bottom: space[8],
              paddingHorizontal: space[8],
              gap: space[4],
            },
          ]}
        >
          <AppText variant="label" color="onFeature" style={styles.clock}>
            {clockTime(message.createdAt)}
          </AppText>
          {ticks(true)}
        </View>
      ) : (
        stamp
      )}
    </View>
  );
}

function InlinePhoto({
  photo,
  open,
  label,
}: {
  photo: MediaRef;
  open: () => void;
  label: string;
}) {
  const { ticket, failed, online, fail } = usePhotoTicket(photo);
  const { colors, space, radius } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={open}
      style={[
        styles.inlinePhoto,
        {
          borderRadius: radius.control,
          backgroundColor: colors.chatField,
          gap: space[8],
        },
      ]}
    >
      {ticket ? (
        <Image
          accessibilityLabel="Chat photo"
          resizeMode="cover"
          source={{ uri: ticket.url, cache: 'reload' }}
          style={StyleSheet.absoluteFill}
          onError={fail}
        />
      ) : failed || !online ? (
        <>
          <ImageOffIcon color={colors.muted} size={space[24]} />
          <AppText color="muted" variant="meta">
            {online ? 'Tap to retry photo' : 'Photo offline'}
          </AppText>
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </Pressable>
  );
}

export function ChatModal({
  title,
  close,
  children,
  footer,
  closeIcon = false,
}: React.PropsWithChildren<{
  title: string;
  close: () => void;
  footer?: React.ReactNode;
  closeIcon?: boolean;
}>) {
  const reduced = useReducedMotion();
  const { mode } = useAppTheme();
  return (
    <Modal
      visible
      onRequestClose={close}
      animationType={reduced ? 'none' : 'slide'}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider>
        <StatusBar
          barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
        />
        <KeyboardForm
          avoidAndroidKeyboard
          bottomInset={!footer}
          footer={footer}
        >
          <ChatHeader title={title} onBack={close} compact close={closeIcon} />
          {children}
        </KeyboardForm>
      </SafeAreaProvider>
    </Modal>
  );
}

function usePhotoTicket({ assetId, resourceType, visibility }: MediaRef) {
  const focused = useIsFocused();
  const online = useSession(state => state.online);
  const [attempt, retry] = useState(0);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', state =>
      setActive(state === 'active'),
    );
    return () => sub.remove();
  }, []);
  const [ticket, setTicket] = useState<MediaTicket>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const operation = new AbortController();
    const unregister = onSessionEnd(() => {
      operation.abort();
      setTicket(undefined);
    });
    setTicket(undefined);
    setFailed(false);
    if (online && focused && active) {
      fetchMediaTicket(
        { assetId, resourceType, visibility },
        operation.signal,
      ).then(
        result => {
          if (operation.signal.aborted) return;
          if (
            Date.parse(result.expiresAt) <= Date.now() ||
            result.mimeType !== 'image/webp'
          )
            setFailed(true);
          else setTicket(result);
        },
        () => {
          if (!operation.signal.aborted) setFailed(true);
        },
      );
    }
    return () => {
      unregister();
      operation.abort();
    };
  }, [assetId, resourceType, visibility, online, focused, active, attempt]);
  useEffect(() => {
    if (!ticket) return;
    const timeout = setTimeout(() => {
      setTicket(undefined);
      retry(value => value + 1);
    }, Math.max(0, Date.parse(ticket.expiresAt) - Date.now()));
    return () => clearTimeout(timeout);
  }, [ticket]);
  return {
    online,
    ticket,
    failed,
    retry: () => retry(value => value + 1),
    fail: () => {
      setTicket(undefined);
      setFailed(true);
    },
  };
}

export function ChatPhoto({
  photo,
  close,
}: {
  photo: MediaRef;
  close: () => void;
}) {
  const reduced = useReducedMotion();
  const { online, ticket, failed, retry, fail } = usePhotoTicket(photo);
  return (
    <Modal
      visible
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider>
        <ThemeProvider initialMode="dark">
          <StatusBar barStyle="light-content" />
          <ChatPhotoViewer
            ticket={ticket}
            unavailable={!online || failed}
            online={online}
            close={close}
            retry={retry}
            fail={fail}
          />
        </ThemeProvider>
      </SafeAreaProvider>
    </Modal>
  );
}

function ChatPhotoViewer({
  ticket,
  unavailable,
  online,
  close,
  retry,
  fail,
}: {
  ticket?: MediaTicket;
  unavailable: boolean;
  online: boolean;
  close: () => void;
  retry: () => void;
  fail: () => void;
}) {
  const { colors, sizes, space } = useAppTheme();
  return (
    <Screen
      bottomInset={!unavailable}
      footer={
        unavailable ? (
          <BottomActionBar>
            <Button
              label="Retry viewing photo"
              disabled={!online}
              onPress={retry}
            />
          </BottomActionBar>
        ) : undefined
      }
    >
      <ChatHeader title="Chat photo" onBack={close} compact />
      {ticket && !unavailable ? (
        <Image
          source={{ uri: ticket.url, cache: 'reload' }}
          resizeMode="contain"
          accessibilityLabel="Photo attached to the conversation"
          style={styles.photo}
          onError={fail}
        />
      ) : unavailable ? (
        <>
          <InquiryFeature>
            <InquiryIllustration icon={ImageOffIcon} dark />
            <View style={[styles.privateLabel, { gap: space[8] }]}>
              <LockKeyholeIcon
                accessible={false}
                size={sizes.smallIcon}
                color={colors.featureProgress}
              />
              <AppText variant="label" color="onFeature">
                Private chat photo
              </AppText>
            </View>
          </InquiryFeature>
          <InquiryHeading
            title="Photo couldn’t load"
            description={
              online
                ? 'Check your connection or access, then try opening the photo again.'
                : 'You’re offline. Reconnect to try opening the photo again.'
            }
          />
        </>
      ) : (
        <LoadingState label="Opening photo…" />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, minWidth: 0 },
  priceRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hidden: { display: 'none' },
  clock: { fontWeight: '400', fontVariant: ['tabular-nums'] },
  textBubble: { maxWidth: '78%' },
  media: { width: '80%' },
  inlinePhoto: {
    width: '100%',
    aspectRatio: 1.66,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: { position: 'absolute' },
  withService: { width: '92%' },
  mine: { alignSelf: 'flex-end', maxWidth: '92%' },
  theirs: { alignSelf: 'flex-start', maxWidth: '92%' },
  strong: { fontWeight: '600' },
  stamp: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  quote: { borderWidth: 1, overflow: 'hidden' },

  statusRow: { flexDirection: 'row', alignItems: 'center' },
  statusIcon: { alignItems: 'center', justifyContent: 'center' },
  privateLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', aspectRatio: 0.9 },
});
