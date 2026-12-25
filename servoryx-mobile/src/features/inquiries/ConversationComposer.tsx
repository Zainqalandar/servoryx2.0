import React, { useCallback, useEffect, useState, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  TextInput,
  Keyboard,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  FileTextIcon,
  ChevronDownIcon,
  WrenchIcon,
  MicIcon,
  TrashIcon,
  PlusIcon,
  SendIcon,
} from '../../components/icons';
import { BottomActionBar } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { TextArea, TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { onSessionEnd } from '../../services/queryClient';
import { requestKey } from '../../services/requestKey';
import {
  isSupportedPhoto,
  uploadMedia,
  type SelectedFile,
} from '../media/mediaApi';
import { selectPhoto } from '../media/pickers';
import {
  discardRecording,
  useRecording,
  voiceTime,
  Waveform,
} from './VoiceNotes';
import { currency, type Currency } from '../owner/contracts';
import { OwnerChoice } from '../owner/shared';
import {
  inquiryApi,
  type Inquiry,
  type Message,
  type SendMessage,
} from './inquiryApi';
import { InquiryHeading } from './InquiryVisuals';
import {
  ChatModal,
  ContextCard,
  PendingMessageBubble,
  SendStatus,
  type PendingMessage,
} from './parts';
import { useSubmission } from './submission';

const currencies = currency.options.map(value => ({ value, label: value }));

export function quoteAmount(input: string) {
  const parts = /^(0|[1-9]\d{0,11})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  return parts ? parts[1] + '.' + (parts[2] ?? '').padEnd(2, '0') : null;
}

type Outgoing =
  | SendMessage
  | {
      kind: 'VOICE' | 'IMAGE';
      file: SelectedFile;
      uploadKey: string;
      assetId?: string;
    };

function pendingText(payload: Outgoing) {
  switch (payload.kind) {
    case 'TEXT':
      return payload.body;
    case 'IMAGE':
      return 'Photo';
    case 'VOICE':
      return 'Voice message';
    case 'QUOTATION':
      return payload.quotation.estimateText;
  }
}

export function DiscussionChip({
  inquiry,
  open,
}: {
  inquiry: Inquiry;
  open: () => void;
}) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Switch discussion"
      accessibilityHint={inquiry.offering.serviceName}
      onPress={open}
      style={({ pressed }) => [
        styles.composer,
        {
          minHeight: sizes.touch,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <View
        style={[
          styles.composer,
          {
            backgroundColor: colors.primarySoft,
            borderRadius: radius.pill,
            paddingHorizontal: space[12],
            paddingVertical: space[8],
            gap: space[4],
          },
        ]}
      >
        <WrenchIcon color={colors.primary} size={sizes.smallIcon} />
        <AppText variant="label" color="primary">
          Service
        </AppText>
        <ChevronDownIcon color={colors.primary} size={space[16]} />
      </View>
    </Pressable>
  );
}

export function ConversationComposer({
  inquiry,
  company,
  onAccepted,
  onDirty,
  onPending,
  onDenied,
  discussion,
  covered,
}: {
  inquiry: Inquiry;
  company: boolean;
  discussion: React.ReactNode;
  covered: boolean;
  onDirty: (dirty: boolean) => void;
  onPending: (message: PendingMessage | undefined) => void;
  onAccepted: (message: Message) => void;
  onDenied?: () => void;
}) {
  const { space, colors, radius, sizes, typography, motion } = useAppTheme();
  const { fontScale, height, width } = useWindowDimensions();
  const inlineQuoteFields = fontScale <= 1.3 && width >= 350;
  const pinQuoteActions = fontScale <= 1.5 && height >= 560;
  const online = useSession(state => state.online);
  const [quote, setQuote] = useState(false);
  const [modal, setModal] = useState(false);
  const [body, setBody] = useState('');
  const [estimateText, setEstimateText] = useState('');
  const [amount, setAmount] = useState('');
  const [validity, setValidity] = useState('');
  const [currencyCode, setCurrency] = useState<Currency>(
    inquiry.offering.price.currencyCode,
  );
  const [validate, setValidate] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const capture = useRecording(covered);
  const task = useRef<AbortController | undefined>(undefined);
  const recording = useRef<string | undefined>(undefined);
  const release = useCallback(() => {
    if (recording.current) discardRecording(recording.current);
    recording.current = undefined;
  }, []);
  useEffect(() => {
    const dispose = () => {
      task.current?.abort();
      release();
    };
    const unregister = onSessionEnd(dispose);
    return () => {
      unregister();
      dispose();
    };
  }, [release]);
  useFocusEffect(
    useCallback(
      () => () => {
        task.current?.abort();
      },
      [],
    ),
  );
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const submission = useSubmission(
    async (payload: Outgoing, key, signal) => {
      if (!('file' in payload))
        return inquiryApi.send(inquiry.id, payload, key, signal);
      // A lost confirmation retries the same message with its original asset.
      // A lost upload response reuses the separate media request key.
      if (!payload.assetId) {
        const asset = await uploadMedia(
          {
            purpose: payload.kind === 'VOICE' ? 'CHAT_VOICE' : 'CHAT_IMAGE',
            inquiryId: inquiry.id,
          },
          payload.file,
          payload.uploadKey,
          signal,
          () => {},
        );
        if (signal.aborted) throw new Error('Cancelled');
        payload.assetId = asset.ref.assetId;
      }
      return inquiryApi.send(
        inquiry.id,
        { kind: payload.kind, attachmentAssetIds: [payload.assetId] },
        key,
        signal,
      );
    },
    message => {
      if (message.kind === 'TEXT') setBody('');
      release();
      setAmount('');
      setEstimateText('');
      setValidity('');
      setValidate(false);
      setQuote(false);
      setModal(false);
      onAccepted(message);
    },
    // An upload failure cannot have created a message. Keep retry available
    // while allowing the user to return to the text draft in that case.
    payload => !('file' in payload) || !!payload.assetId,
  );
  const phase = submission.phase;
  const pending = phase.kind === 'pending';
  const pendingTextValue = pending ? pendingText(phase.payload) : '';
  const pendingTime = pending ? phase.startedAt : undefined;
  const hiddenDraft = pending && phase.payload.kind === 'TEXT';
  useEffect(() => {
    if (!pendingTime) {
      onPending(undefined);
      return;
    }
    onPending({ text: pendingTextValue, createdAt: pendingTime });
    return () => onPending(undefined);
  }, [onPending, pendingTextValue, pendingTime]);
  const error =
    submission.phase.kind === 'failed' ? submission.phase.error : undefined;
  const { locked } = submission;
  const busy = locked || choosing || capture.starting || finishing;
  const note = capture.note;
  const recordingNow = !!note;
  useEffect(() => {
    onDirty(!!body || quote || busy || recordingNow || !!error);
  }, [body, quote, busy, recordingNow, error, onDirty]);
  useEffect(() => {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.code === 'ACCOUNT_BLOCKED')
    )
      onDenied?.();
  }, [error, onDenied]);

  const normalized = quoteAmount(amount);
  const content = body.trim();
  const estimate = estimateText.trim();
  function edit() {
    if (busy) return;
    release();
    submission.edit();
    capture.setError('');
  }
  function sendQuote() {
    if (!online || busy) return;
    setValidate(true);
    if (normalized && estimate) {
      Keyboard.dismiss();
      submission.submit({
        kind: 'QUOTATION',
        quotation: {
          price: { amount: normalized, currencyCode },
          estimateText: estimate,
          ...(validity.trim() ? { validityNote: validity.trim() } : {}),
        },
      });
    }
  }
  function close() {
    setModal(false);
    if (locked) return;
    submission.edit();
    setValidate(false);
    setQuote(false);
  }
  async function addPhoto() {
    if (!online || busy || task.current) return;
    edit();
    const current = new AbortController();
    task.current = current;
    setChoosing(true);
    try {
      const file = await selectPhoto();
      if (!file || current.signal.aborted) return;
      if (!isSupportedPhoto(file)) {
        capture.setError('Choose a JPG, PNG or WebP photo up to 5 MB.');
        return;
      }
      submission.submit({ kind: 'IMAGE', file, uploadKey: requestKey() });
    } catch {
      if (!current.signal.aborted)
        capture.setError('Could not open this photo. Try again.');
    } finally {
      task.current = undefined;
      setChoosing(false);
    }
  }
  async function write() {
    if (!online || busy || task.current || error) return;
    if (!note) {
      if (content) submission.submit({ kind: 'TEXT', body: content });
      return;
    }
    const current = new AbortController();
    task.current = current;
    setFinishing(true);
    try {
      const uri = await capture.finish();
      if (!uri) return;
      if (current.signal.aborted) {
        discardRecording(uri);
        return;
      }
      recording.current = uri;
      submission.submit({
        kind: 'VOICE',
        file: { uri, name: 'note.wav', type: 'audio/wav' },
        uploadKey: requestKey(),
      });
    } finally {
      task.current = undefined;
      setFinishing(false);
    }
  }
  const quoteActions = (
    <>
      {pendingTime ? (
        <PendingMessageBubble
          message={{ text: pendingTextValue, createdAt: pendingTime }}
        />
      ) : null}
      <SendStatus online={online} error={error} retry={submission.retry} />
      {!error ? (
        <Button
          label="Send quotation"
          onPress={sendQuote}
          disabled={!online || pending}
        />
      ) : null}
    </>
  );
  const button = {
    height: sizes.touch,
    width: sizes.touch,
    borderRadius: radius.pill,
  };
  const field = {
    flex: 1,
    minHeight: sizes.touch,
    borderRadius: radius.feature,
    paddingHorizontal: space[16],
    backgroundColor: colors.chatField,
  };
  const sending = pending || finishing;
  const showSend = sending || keyboardVisible || !!content || !!note;
  const voiceSend =
    !!note ||
    finishing ||
    (submission.phase.kind === 'pending' &&
      submission.phase.payload.kind === 'VOICE');
  return (
    <View style={{ gap: space[4] }}>
      {!online ? <OfflineBanner /> : null}
      <View style={[styles.actions, { gap: space[12] }]}>
        {discussion}
        {company && !quote && !note ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New quotation"
            disabled={busy}
            style={[styles.composer, { gap: space[4], minHeight: sizes.touch }]}
            onPress={() => {
              edit();
              setValidate(false);
              setQuote(true);
              setModal(true);
            }}
          >
            <FileTextIcon color={colors.primary} size={sizes.smallIcon} />
            <AppText variant="label" color="primary">
              Estimate
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {!modal && quote ? (
        <Button
          label="Open draft"
          variant="secondary"
          onPress={() => setModal(true)}
        />
      ) : null}
      {!modal ? (
        <SendStatus online={online} error={error} retry={submission.retry} />
      ) : null}
      {error && !locked && !modal && !quote ? (
        <Button label="Dismiss" compact variant="ghost" onPress={edit} />
      ) : null}
      {capture.error ? (
        <AppText accessibilityRole="alert" color="danger" variant="meta">
          {capture.error}
        </AppText>
      ) : null}
      {!quote ? (
        <View
          style={[styles.composer, { gap: width < 360 ? space[4] : space[8] }]}
        >
          {note ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Discard recording"
                onPress={capture.cancel}
                style={({ pressed }) => [
                  styles.center,
                  button,
                  { opacity: pressed ? motion.pressedOpacity : 1 },
                ]}
              >
                <TrashIcon color={colors.danger} size={sizes.icon} />
              </Pressable>
              <View style={[field, styles.composer, { gap: space[8] }]}>
                <View
                  style={{
                    height: space[8],
                    width: space[8],
                    borderRadius: radius.pill,
                    backgroundColor:
                      note.ms < 120000 ? colors.danger : colors.muted,
                  }}
                />
                <AppText variant="meta" style={styles.timer}>
                  {voiceTime(note.ms)}
                </AppText>
                <Waveform levels={note.levels} color={colors.primary} />
              </View>
            </>
          ) : (
            <>
              <Pressable
                accessibilityLabel="Add photo"
                accessibilityRole="button"
                accessibilityHint="Sends the selected photo immediately"
                disabled={busy || !online}
                onPress={addPhoto}
                style={({ pressed }) => [
                  styles.center,
                  button,
                  {
                    backgroundColor: colors.primarySoft,
                    opacity: pressed ? motion.pressedOpacity : 1,
                  },
                ]}
              >
                {choosing ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <PlusIcon color={colors.primary} size={sizes.icon} />
                )}
              </Pressable>
              <TextInput
                accessibilityLabel={pending || error ? 'Your draft' : 'Message'}
                placeholder={company ? 'Write a reply' : 'Message'}
                placeholderTextColor={colors.muted}
                selectionColor={colors.primary}
                value={hiddenDraft ? '' : body}
                multiline
                maxLength={5000}
                editable={!busy}
                style={[
                  typography.body,
                  field,
                  {
                    paddingVertical: space[12],
                    maxHeight: space[40] * 3,
                    color: colors.ink,
                  },
                ]}
                onChangeText={text => {
                  edit();
                  setBody(text);
                }}
              />
              {!showSend ? (
                <Pressable
                  accessibilityLabel="Record voice message"
                  accessibilityRole="button"
                  disabled={busy || !online}
                  onPress={() => {
                    edit();
                    capture.start();
                  }}
                  style={({ pressed }) => [
                    styles.center,
                    button,
                    { opacity: pressed ? motion.pressedOpacity : 1 },
                  ]}
                >
                  {capture.starting ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <MicIcon color={colors.primary} size={sizes.icon} />
                  )}
                </Pressable>
              ) : null}
            </>
          )}
          {showSend ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                voiceSend ? 'Send voice message' : 'Send message'
              }
              accessibilityState={{ busy: sending }}
              disabled={
                !online || busy || !!error || (note ? note.ms < 500 : !content)
              }
              onPress={write}
              style={({ pressed }) => [
                styles.center,
                button,
                {
                  backgroundColor: colors.primary,
                  opacity: pressed ? motion.pressedOpacity : 1,
                },
              ]}
            >
              <SendIcon color={colors.onPrimary} size={sizes.icon} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {modal && quote && company ? (
        <ChatModal
          title="Conversation"
          close={close}
          closeIcon
          footer={
            pinQuoteActions ? (
              <BottomActionBar>{quoteActions}</BottomActionBar>
            ) : undefined
          }
        >
          <InquiryHeading
            title="New quotation"
            description="Share an estimate with the customer."
          />
          {!online ? <OfflineBanner /> : null}
          <ContextCard offering={inquiry.offering} icon={FileTextIcon} />
          <View
            style={[
              inlineQuoteFields && styles.quoteFields,
              { gap: space[12] },
            ]}
          >
            <View style={inlineQuoteFields && styles.draft}>
              <TextField
                label="Estimate amount"
                keyboardType="decimal-pad"
                value={amount}
                editable={!locked}
                maxLength={15}
                onChangeText={value => {
                  submission.edit();
                  setAmount(value);
                }}
                error={
                  validate && !normalized
                    ? 'Enter an amount such as 1250.00.'
                    : undefined
                }
              />
            </View>
            <View style={inlineQuoteFields && styles.draft}>
              <OwnerChoice
                label="Currency"
                disclosure
                value={currencyCode}
                options={currencies}
                disabled={locked}
                onChange={value => {
                  submission.edit();
                  setCurrency(value);
                }}
              />
            </View>
          </View>
          <TextArea
            label="What does the estimate cover?"
            value={estimateText}
            maxLength={2000}
            editable={!locked}
            style={{ minHeight: space[40] * 2.5 }}
            onChangeText={value => {
              submission.edit();
              setEstimateText(value);
            }}
            error={
              validate && !estimate ? 'Describe the estimated work.' : undefined
            }
          />
          <TextField
            label="Validity note (optional)"
            value={validity}
            maxLength={500}
            editable={!locked}
            onChangeText={value => {
              submission.edit();
              setValidity(value);
            }}
          />
          {!pinQuoteActions ? quoteActions : null}
        </ChatModal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  timer: { fontVariant: ['tabular-nums'] },
  composer: { flexDirection: 'row', alignItems: 'center' },
  quoteFields: { flexDirection: 'row', alignItems: 'flex-start' },
  draft: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
