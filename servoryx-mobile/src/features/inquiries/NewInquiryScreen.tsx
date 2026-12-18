import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { BottomActionBar, KeyboardForm } from '../../components/Screen';
import { ImageIcon, PlusIcon } from '../../components/icons';
import { OfflineBanner } from '../../components/States';
import { TextArea } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { ExploreStack } from '../discovery/navigation';
import { BackHeader, formattedPrice } from '../discovery/parts';
import { Card } from '../../components/Surfaces';
import type { MediaRef } from '../media/mediaApi';
import { inquiryApi, type OpenInquiry } from './inquiryApi';
import { InquiryHeading, InquiryRow } from './InquiryVisuals';
import { inquiryKeys, useInquiryAccount } from './queries';
import { ChatHeader, ContextCard, PhotoAttachment, SendStatus } from './parts';
import { useSubmission } from './submission';

export function NewInquiryScreen({
  route,
  navigation,
}: NativeStackScreenProps<ExploreStack, 'NewInquiry'>) {
  const selection = route.params;
  const { colors, space } = useAppTheme();
  const online = useSession(state => state.online);
  const account = useInquiryAccount();
  const client = useQueryClient();
  const [body, setBody] = useState('');
  const [photoOpen, setPhotoOpen] = useState(false);
  const [asset, setAsset] = useState<MediaRef>();
  const [busy, setBusy] = useState(false);
  const [showError, setShowError] = useState(false);
  const submit = useSubmission(
    (input: OpenInquiry, key, signal) => inquiryApi.create(input, key, signal),
    result => {
      client.invalidateQueries({
        queryKey: [...inquiryKeys(account, 'CUSTOMER'), 'list'],
      });
      navigation.replace('InquiryConversation', {
        inquiryId: result.inquiry.id,
      });
    },
  );

  function write() {
    if (!online || busy || (photoOpen && !asset)) return;
    const content = body.trim();
    if (!content) {
      setShowError(true);
      return;
    }
    submit.submit({
      branchServiceId: selection.branchServiceId,
      body: content,
      ...(asset ? { attachmentAssetIds: [asset.assetId] } : {}),
    });
  }

  return (
    <KeyboardForm
      avoidAndroidKeyboard
      style={{ gap: space[16] }}
      bottomInset={false}
      footer={
        <BottomActionBar>
          {submit.phase.kind === 'idle' ? (
            <Button
              label="Send inquiry"
              disabled={!online || busy || (photoOpen && !asset)}
              onPress={write}
            />
          ) : (
            <SendStatus
              pending={submit.phase.kind === 'pending'}
              online={online}
              error={
                submit.phase.kind === 'failed' ? submit.phase.error : undefined
              }
              retry={submit.retry}
            />
          )}
        </BottomActionBar>
      }
    >
      {selection.fromCityExplore ? (
        <BackHeader title="New inquiry" onBack={navigation.goBack} inline titleVariant="title" />
      ) : (
        <>
          <ChatHeader title="Contact company" onBack={navigation.goBack} compact />
          <InquiryHeading title="New inquiry" description="Tell the company what you need help with." />
        </>
      )}
      {!online ? <OfflineBanner /> : null}
      {selection.fromCityExplore ? (
        <Card style={{ backgroundColor: colors.primarySoft, gap: space[4] }}>
          <AppText variant="subtitle">{selection.offering.serviceName}</AppText>
          <AppText variant="meta">{selection.offering.companyName}</AppText>
          <AppText variant="meta" color="muted">
            {[selection.offering.branchName, selection.city].filter(Boolean).join(' · ')}
          </AppText>
          <AppText variant="subtitle" color="primary">{formattedPrice(selection.offering.price)}</AppText>
        </Card>
      ) : <ContextCard offering={selection.offering} />}
      <TextArea
        label={selection.fromCityExplore ? 'Your message' : 'Describe the problem'}
        hint={selection.fromCityExplore ? 'This starts a conversation with the branch.' : undefined}
        placeholder="Tell the company what you need"
        maxLength={5000}
        value={body}
        editable={!submit.locked}
        error={
          showError && !body.trim()
            ? 'Enter a message to start the inquiry.'
            : undefined
        }
        onChangeText={value => {
          submit.edit();
          setBody(value);
        }}
      />
      {photoOpen ? (
        <>
          <PhotoAttachment
            scope={{
              purpose: 'CHAT_IMAGE',
              branchServiceId: selection.branchServiceId,
            }}
            locked={submit.locked}
            onBusyChange={setBusy}
            onChange={value => {
              submit.edit();
              setAsset(value);
            }}
          />
          {!asset && !busy && !submit.locked ? (
            <Button
              label="Continue without photo"
              variant="secondary"
              onPress={() => {
                submit.edit();
                setPhotoOpen(false);
              }}
            />
          ) : null}
        </>
      ) : !submit.locked ? (
        <InquiryRow
          title="Add photo (optional)"
          label="Add photo"
          icon={ImageIcon}
          trailing={PlusIcon}
          onPress={() => {
            submit.edit();
            setPhotoOpen(true);
          }}
        />
      ) : null}
    </KeyboardForm>
  );
}
