import { MessageReportLink } from '../admin/ReportLinks';
import React, { useEffect, useState } from 'react';
import { Image, Modal, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
} from '../../components/States';
import { Card, StatusBadge } from '../../components/Surfaces';
import { ArrowLeftIcon, DropletIcon } from '../../components/icons';
import { onSessionEnd } from '../../services/queryClient';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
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
import { submissionMessage } from './submission';

const time = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
export const messageTime = (value: string) => time.format(new Date(value));

export function ChatHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const { space } = useAppTheme();
  return (
    <View style={[styles.header, { gap: space[12] }]}>
      <IconButton label="Go back" icon={ArrowLeftIcon} onPress={onBack} />
      <AppText accessibilityRole="header" variant="title" style={styles.title}>
        {title}
      </AppText>
    </View>
  );
}

export function ContextCard({
  offering,
  emphasizeService = false,
}: {
  offering: OfferingContext;
  emphasizeService?: boolean;
}) {
  const { colors, sizes, space } = useAppTheme();
  if (emphasizeService) {
    return (
      <Card feature>
        <View style={[styles.header, { gap: space[12] }]}>
          <DropletIcon
            size={sizes.icon}
            color={colors.onFeature}
            accessible={false}
          />
          <View style={[styles.title, { gap: space[4] }]}>
            <AppText variant="section" color="onFeature">
              {offering.serviceName}
            </AppText>
            <AppText variant="meta" color="featureMuted">
              {offering.companyName} · {offering.branchName}
            </AppText>
            <AppText variant="meta" color="featureMuted">
              {offering.businessName}
            </AppText>
            <AppText variant="label" color="onFeature">
              Listed price · {formattedPrice(offering.price)}
            </AppText>
          </View>
        </View>
      </Card>
    );
  }
  return (
    <Card feature>
      <AppText variant="label" color="featureMuted">
        {offering.companyName}
      </AppText>
      <AppText variant="subtitle" color="onFeature">
        {offering.serviceName}
      </AppText>
      <AppText color="featureMuted">
        {offering.businessName} · {offering.branchName}
      </AppText>
      <AppText variant="meta" color="onFeature">
        Listed price · {formattedPrice(offering.price)}
      </AppText>
    </Card>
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
  const { space } = useAppTheme();
  if (pending) return <LoadingState label="Waiting for server confirmation…" />;
  if (!error) return null;
  return (
    <View style={{ gap: space[8] }}>
      <AppText
        color="danger"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {submissionMessage(error)}
      </AppText>
      <Button
        label="Retry send"
        variant="secondary"
        disabled={!online}
        onPress={retry}
      />
    </View>
  );
}

export function MessageBubble({
  message,
  mine,
  showPhoto,
  inquiryId,
  compact = false,
}: {
  message: Message;
  mine: boolean;
  showPhoto: (ref: MediaRef) => void;
  inquiryId: string;
  compact?: boolean;
}) {
  const { space, colors } = useAppTheme();
  const sender = mine
    ? 'You'
    : message.senderSide === 'COMPANY'
    ? 'Company'
    : 'Customer';
  return (
    <Card
      style={[
        { backgroundColor: mine ? colors.primarySoft : colors.surface },
        compact ? { padding: space[12], gap: space[4] } : undefined,
        mine ? styles.mine : styles.theirs,
      ]}
    >
      <AppText variant="label" color="primary">
        {sender}
      </AppText>
      {message.quotation ? (
        <View style={{ gap: space[8] }}>
          <StatusBadge label="Estimated quotation" tone="neutral" />
          <AppText variant="section">
            {formattedPrice(message.quotation.price)}
          </AppText>
          <AppText>{message.quotation.estimateText}</AppText>
          {message.quotation.validityNote ? (
            <AppText color="muted">{message.quotation.validityNote}</AppText>
          ) : null}
        </View>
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
      <AppText variant="meta" color="muted">
        {messageTime(message.createdAt)}
      </AppText>
      {!mine ? (
        <MessageReportLink
          messageId={message.id}
          senderId={message.senderId}
          inquiryId={inquiryId}
        />
      ) : null}
    </Card>
  );
}

export function ChatModal({
  title,
  close,
  children,
}: React.PropsWithChildren<{
  title: string;
  close: () => void;
}>) {
  const reduced = useReducedMotion();
  return (
    <Modal
      visible
      onRequestClose={close}
      animationType={reduced ? 'none' : 'slide'}
    >
      <KeyboardForm avoidAndroidKeyboard>
        <ChatHeader title={title} onBack={close} />
        {children}
      </KeyboardForm>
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
  return (
    <Modal
      visible
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={close}
    >
      <Screen>
        <ChatHeader title="Chat photo" onBack={close} />
        {!online && !ticket ? <OfflineBanner /> : null}
        {ticket ? (
          <Image
            source={{ uri: ticket.url, cache: 'reload' }}
            resizeMode="contain"
            accessibilityLabel="Photo attached to the conversation"
            style={styles.photo}
            onError={() => {
              setTicket(undefined);
              setFailed(true);
            }}
          />
        ) : online && failed ? (
          <ErrorState
            title="Photo couldn’t load"
            message="Check your connection or access, then request the photo again."
            onRetry={() => retry(value => value + 1)}
          />
        ) : online ? (
          <LoadingState label="Opening photo…" />
        ) : null}
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flexShrink: 1 },
  hidden: { display: 'none' },
  mine: { alignSelf: 'flex-end', width: '88%' },
  theirs: { alignSelf: 'flex-start', width: '92%' },
  photo: { width: '100%', aspectRatio: 0.9 },
});
