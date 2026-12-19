import React, { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  FileTextIcon,
  ImageIcon,
  PlusIcon,
  SendIcon,
} from '../../components/icons';
import { BottomActionBar } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { TextArea, TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { MediaRef } from '../media/mediaApi';
import { currency, type Currency } from '../owner/contracts';
import { OwnerChoice } from '../owner/shared';
import {
  inquiryApi,
  type Inquiry,
  type Message,
  type SendMessage,
} from './inquiryApi';
import { InquiryHeading } from './InquiryVisuals';
import { ChatModal, ContextCard, PhotoAttachment, SendStatus } from './parts';
import { useSubmission } from './submission';

const currencies = currency.options.map(value => ({ value, label: value }));

export function quoteAmount(input: string) {
  const parts = /^(0|[1-9]\d{0,11})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  return parts ? parts[1] + '.' + (parts[2] ?? '').padEnd(2, '0') : null;
}

export function ConversationComposer({
  inquiry,
  company,
  onAccepted,
  onDirty,
  onDenied,
}: {
  inquiry: Inquiry;
  company: boolean;
  onDirty: (dirty: boolean) => void;
  onAccepted: (message: Message) => void;
  onDenied?: () => void;
}) {
  const { space } = useAppTheme();
  const { fontScale, height, width } = useWindowDimensions();
  const inlineQuoteFields = fontScale <= 1.3 && width >= 350;
  const pinQuoteActions = fontScale <= 1.5 && height >= 560;
  const online = useSession(state => state.online);
  const [mode, setMode] = useState<'TEXT' | 'IMAGE' | 'QUOTATION'>('TEXT');
  const [actions, setActions] = useState(false);
  const [modal, setModal] = useState(false);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<MediaRef>();
  const [uploading, setUploading] = useState(false);
  const [estimateText, setEstimateText] = useState('');
  const [amount, setAmount] = useState('');
  const [validity, setValidity] = useState('');
  const [currencyCode, setCurrency] = useState<Currency>(
    inquiry.offering.price.currencyCode,
  );
  const [validate, setValidate] = useState(false);
  const submission = useSubmission(
    (payload: SendMessage, key, signal) =>
      inquiryApi.send(inquiry.id, payload, key, signal),
    message => {
      if (message.kind !== 'QUOTATION') setBody('');
      setPhoto(undefined);
      setUploading(false);
      setAmount('');
      setEstimateText('');
      setValidity('');
      setValidate(false);
      setMode('TEXT');
      setModal(false);
      onAccepted(message);
    },
  );
  const pending = submission.phase.kind === 'pending';
  const error =
    submission.phase.kind === 'failed' ? submission.phase.error : undefined;
  const { locked } = submission;
  useEffect(() => {
    onDirty(!!body || mode !== 'TEXT' || locked);
  }, [body, mode, locked, onDirty]);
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
  function write() {
    if (!online || uploading) return;
    setValidate(true);
    if (mode === 'TEXT' && content)
      submission.submit({ kind: 'TEXT', body: content });
    if (mode === 'IMAGE' && photo) {
      Keyboard.dismiss();
      submission.submit({
        kind: 'IMAGE',
        attachmentAssetIds: [photo.assetId],
        ...(content ? { body: content } : {}),
      });
    }
    if (mode === 'QUOTATION' && normalized && estimate) {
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
    if (uploading) return;
    setModal(false);
    if (locked) return;
    submission.edit();
    setValidate(false);
    setPhoto(undefined);
    setMode('TEXT');
  }
  const send = (label: string, disabled = false) => (
    <>
      <SendStatus
        online={online}
        pending={pending}
        error={error}
        retry={submission.retry}
      />
      {!error && !pending ? (
        <Button label={label} onPress={write} disabled={!online || disabled} />
      ) : null}
    </>
  );
  const setDraft = (value: string) => {
    submission.edit();
    setBody(value);
  };
  function addPhoto() {
    submission.edit();
    setValidate(false);
    setMode('IMAGE');
    setModal(true);
  }
  const draft = (
    <TextField
      label={pending || error ? 'Your draft' : 'Message'}
      hideLabel={!(pending || error)}
      placeholder={company ? 'Write a reply' : 'Message'}
      multiline
      maxLength={5000}
      value={body}
      editable={!locked && mode === 'TEXT'}
      style={{ maxHeight: space[40] * 2 }}
      error={
        validate && mode === 'TEXT' && !content
          ? 'Enter text or attach a photo.'
          : undefined
      }
      onChangeText={setDraft}
    />
  );
  const quoteActions = send('Send quotation');
  return (
    <View style={{ gap: space[8] }}>
      {!online ? <OfflineBanner /> : null}
      {mode === 'TEXT' && (pending || error) ? (
        draft
      ) : (
        <View style={[styles.composer, { gap: space[8] }]}>
          {mode === 'TEXT' ? (
            <IconButton
              label={company ? 'Message options' : 'Add photo'}
              icon={PlusIcon}
              disabled={locked}
              onPress={company ? () => setActions(v => !v) : addPhoto}
            />
          ) : null}
          <View style={styles.draft}>{draft}</View>
          {company && mode === 'TEXT' ? (
            <IconButton
              label="Attach image"
              icon={ImageIcon}
              disabled={locked}
              onPress={addPhoto}
            />
          ) : null}
          {mode === 'TEXT' && !error && !pending ? (
            <IconButton
              label="Send message"
              icon={SendIcon}
              primary
              disabled={!online}
              onPress={write}
            />
          ) : null}
        </View>
      )}
      {company && actions && mode === 'TEXT' && !locked ? (
        <View style={[styles.actions, { gap: space[8] }]}>
          <Button
            label="Add photo"
            variant="secondary"
            disabled={locked}
            onPress={() => {
              setActions(false);
              addPhoto();
            }}
          />
          <Button
            label="New quotation"
            variant="secondary"
            disabled={locked}
            onPress={() => {
              submission.edit();
              setValidate(false);
              setActions(false);
              setMode('QUOTATION');
              setModal(true);
            }}
          />
        </View>
      ) : null}
      {!modal && mode !== 'TEXT' ? (
        <Button
          label="Open draft"
          variant="secondary"
          onPress={() => setModal(true)}
        />
      ) : null}
      {!modal ? (
        <SendStatus
          online={online}
          pending={pending}
          error={error}
          retry={submission.retry}
        />
      ) : null}
      {modal && mode === 'IMAGE' ? (
        <ChatModal title="Photo message" close={close}>
          {!online ? <OfflineBanner /> : null}
          <PhotoAttachment
            scope={{ purpose: 'CHAT_IMAGE', inquiryId: inquiry.id }}
            onBusyChange={setUploading}
            locked={locked}
            onChange={value => {
              submission.edit();
              setPhoto(value);
            }}
          />
          {locked && photo ? (
            <AppText variant="meta">Photo attached to this draft</AppText>
          ) : null}
          <TextArea
            label="Caption (optional)"
            value={body}
            editable={!locked}
            maxLength={5000}
            onChangeText={setDraft}
          />
          {send('Send photo', !photo || uploading)}
        </ChatModal>
      ) : null}
      {modal && mode === 'QUOTATION' && company ? (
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
  composer: { flexDirection: 'row', alignItems: 'center' },
  quoteFields: { flexDirection: 'row', alignItems: 'flex-start' },
  draft: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
