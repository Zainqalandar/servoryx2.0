import { MessageReportLink } from '../admin/ReportLinks';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { BottomActionBar, KeyboardForm, Screen } from '../../components/Screen';
import { LoadingState } from '../../components/States';
import { Card } from '../../components/Surfaces';
import {
  ArrowLeftIcon,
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
import type { Message, OfferingContext } from './inquiryApi';
import {
  InquiryFeature,
  InquiryHeading,
  InquiryIdentity,
  InquiryIllustration,
} from './InquiryVisuals';
import { submissionMessage } from './submission';

const time = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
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
export const messageDay = (value: string) => longDate.format(new Date(value));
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
  pending,
  online,
  retry,
}: {
  error?: unknown;
  pending: boolean;
  online: boolean;
  retry: () => void;
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  if (!pending && !error) return null;
  return (
    <View style={{ gap: space[8] }}>
      <View
        style={[
          styles.statusRow,
          {
            gap: space[12],
            padding: space[12],
            borderRadius: radius.control,
            backgroundColor: pending ? colors.primarySoft : colors.dangerSoft,
          },
        ]}
        accessibilityRole={pending ? undefined : 'alert'}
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
          {pending ? (
            <ActivityIndicator color={colors.primary} accessible={false} />
          ) : (
            <CircleAlertIcon
              color={colors.danger}
              size={sizes.smallIcon}
              accessible={false}
            />
          )}
        </View>
        <View style={styles.title}>
          <AppText variant="label" color={pending ? 'primary' : 'danger'}>
            {pending ? 'Sending…' : 'Send not confirmed'}
          </AppText>
          <AppText variant="meta">
            {pending
              ? 'Waiting for server confirmation.'
              : submissionMessage(error)}
          </AppText>
        </View>
      </View>
      {!pending ? (
        <Button label="Retry send" disabled={!online} onPress={retry} />
      ) : null}
    </View>
  );
}

export function MessageBubble({
  message,
  mine,
  showPhoto,
  inquiryId,
  contextLabel,
}: {
  message: Message;
  mine: boolean;
  showPhoto: (ref: MediaRef) => void;
  inquiryId: string;
  contextLabel?: string;
}) {
  const { space, colors, radius } = useAppTheme();
  const sender = message.senderSide === 'COMPANY' ? 'Company' : 'Customer';
  const alignment = mine ? styles.mine : styles.theirs;
  const report = !mine ? (
    <MessageReportLink
      messageId={message.id}
      senderId={message.senderId}
      inquiryId={inquiryId}
      contextLabel={contextLabel}
    />
  ) : null;
  const stamp = (
    <View style={[styles.stamp, { gap: space[4] }]}>
      <AppText variant="meta" color="muted">
        {clockTime(message.createdAt)}
      </AppText>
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
            borderRadius: radius.card,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.quoteHeader,
            { backgroundColor: colors.feature, padding: space[12] },
          ]}
        >
          <View style={[styles.header, { gap: space[8] }]}>
            <FileTextIcon
              accessible={false}
              color={colors.featureProgress}
              size={space[16]}
            />
            <AppText variant="label" color="featureMuted">
              Estimated quotation
            </AppText>
          </View>
          <AppText variant="title" color="onFeature">
            {formattedPrice(price)}
          </AppText>
        </View>
        <View style={{ padding: space[12], gap: space[4] }}>
          <AppText>{estimateText}</AppText>
          {validityNote ? (
            <AppText variant="meta" color="muted">
              {validityNote}
            </AppText>
          ) : null}
          {stamp}
        </View>
      </View>
    );
  }
  return (
    <Card
      style={[
        {
          backgroundColor: mine ? colors.primarySoft : colors.surface,
          padding: space[12],
          gap: space[4],
        },
        alignment,
      ]}
    >
      {!mine ? (
        <AppText variant="label" color="primary">
          {sender}
        </AppText>
      ) : null}
      {message.body ? <AppText>{message.body}</AppText> : null}
      {message.attachments.map((ref, i) => (
        <Button
          key={ref.assetId}
          label={
            message.attachments.length === 1
              ? 'View photo'
              : 'View photo ' + (i + 1)
          }
          variant="secondary"
          onPress={() => showPhoto(ref)}
        />
      ))}
      {stamp}
    </Card>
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

export function ChatPhoto({
  photo,
  close,
}: {
  photo: MediaRef;
  close: () => void;
}) {
  const online = useSession(state => state.online);
  const reduced = useReducedMotion();
  const [attempt, retry] = useState(0);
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
    if (online) {
      fetchMediaTicket(photo, operation.signal).then(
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
  }, [photo, online, attempt]);
  useEffect(() => {
    if (!ticket) return;
    const timeout = setTimeout(() => {
      setTicket(undefined);
      setFailed(true);
    }, Math.max(0, Date.parse(ticket.expiresAt) - Date.now()));
    return () => clearTimeout(timeout);
  }, [ticket]);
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
            retry={() => retry(value => value + 1)}
            fail={() => {
              setTicket(undefined);
              setFailed(true);
            }}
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
  mine: { alignSelf: 'flex-end', width: '88%' },
  theirs: { alignSelf: 'flex-start', width: '92%' },
  stamp: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  quote: { borderWidth: 1, overflow: 'hidden' },
  quoteHeader: { overflow: 'hidden' },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
  statusIcon: { alignItems: 'center', justifyContent: 'center' },
  privateLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', aspectRatio: 0.9 },
});
