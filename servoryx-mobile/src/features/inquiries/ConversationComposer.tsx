import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { ImageIcon, SendIcon } from '../../components/icons';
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
import { ChatModal, PhotoAttachment, SendStatus } from './parts';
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
  onDenied,
}: {
  inquiry: Inquiry;
  company: boolean;
  onAccepted: (message: Message) => void;
  onDenied?: () => void;
}) {
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const [mode, setMode] = useState<'TEXT' | 'IMAGE' | 'QUOTATION'>('TEXT');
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
    if (mode === 'IMAGE' && photo)
      submission.submit({
        kind: 'IMAGE',
        attachmentAssetIds: [photo.assetId],
        ...(content ? { body: content } : {}),
      });
    if (mode === 'QUOTATION' && normalized && estimate)
      submission.submit({
        kind: 'QUOTATION',
        quotation: {
          price: { amount: normalized, currencyCode },
          estimateText: estimate,
          ...(validity.trim() ? { validityNote: validity.trim() } : {}),
        },
      });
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
      label="Message"
      hideLabel={!company}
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
  return (
    <View style={{ gap: space[8] }}>
      {!online ? <OfflineBanner /> : null}
      {company ? (
        draft
      ) : (
        <View style={[styles.composer, { gap: space[8] }]}>
          {mode === 'TEXT' ? (
            <IconButton
              label="Add photo"
              icon={ImageIcon}
              disabled={locked}
              onPress={addPhoto}
            />
          ) : null}
          <View style={styles.draft}>{draft}</View>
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
      {company && mode === 'TEXT' ? (
        <View style={[styles.actions, { gap: space[8] }]}>
          <Button
            label="Add photo"
            variant="secondary"
            disabled={locked}
            onPress={addPhoto}
          />
          <Button
            label="New quotation"
            variant="secondary"
            disabled={locked}
            onPress={() => {
              submission.edit();
              setValidate(false);
              setMode('QUOTATION');
              setModal(true);
            }}
          />
          {!error && !pending ? (
            <Button label="Send message" onPress={write} disabled={!online} />
          ) : null}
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
        <ChatModal title="New quotation" close={close}>
          {!online ? <OfflineBanner /> : null}
          <AppText color="muted">
            {inquiry.offering.serviceName} · {inquiry.offering.branchName}
          </AppText>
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
          <OwnerChoice
            label="Currency"
            value={currencyCode}
            options={currencies}
            disabled={locked}
            onChange={value => {
              submission.edit();
              setCurrency(value);
            }}
          />
          <TextArea
            label="What does the estimate cover?"
            value={estimateText}
            maxLength={2000}
            editable={!locked}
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
          {send('Send quotation')}
        </ChatModal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { flexDirection: 'row', alignItems: 'flex-start' },
  draft: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
