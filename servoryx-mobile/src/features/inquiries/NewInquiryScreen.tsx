import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  MessagesIcon,
  PlusIcon,
  SendIcon,
  XIcon,
} from '../../components/icons';
import { KeyboardForm, Screen } from '../../components/Screen';
import {
  LoadingState,
  ErrorState,
  OfflineBanner,
} from '../../components/States';
import { TextField } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { ExploreStack } from '../discovery/navigation';
import type { MediaRef } from '../media/mediaApi';
import { BranchHeader, OfferingCard } from './ChatViews';
import { Conversation } from './Conversation';
import { inquiryApi, type OpenInquiry } from './inquiryApi';
import { updateChats } from './MessageBadge';
import { inquiryKeys, useInquiryAccount } from './queries';
import { PhotoAttachment, SendStatus } from './parts';
import { useSubmission } from './submission';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = NativeStackScreenProps<ExploreStack, 'NewInquiry'>;
export function NewInquiryScreen({ route, navigation }: Props) {
  const selection = route.params;
  const insets = useSafeAreaInsets();
  const { colors, space, radius } = useAppTheme();
  const account = useInquiryAccount();
  const online = useSession(s => s.online);
  const key = inquiryKeys(account, 'CUSTOMER');
  const access = { role: 'CUSTOMER' as const, key };
  const { branchId, branchServiceId, offering, forceNew } = selection;
  // Resolve the destination once. An inbox refresh must never replace a typed draft.
  const existing = useQuery({
    queryKey: [...key, 'destination', route.key, branchServiceId],
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const last = (
        await inquiryApi.chats({ branchId, limit: 1 }, null, signal)
      ).items[0];
      if (!last || forceNew) return { last };
      const match =
        last.inquiry.branchServiceId === branchServiceId
          ? last
          : (
              await inquiryApi.chats(
                { branchId, branchServiceId, limit: 1 },
                null,
                signal,
              )
            ).items[0];
      return { last, match };
    },
  });
  const header = (
    <View
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
        backgroundColor: colors.surface,
      }}
    >
      <BranchHeader
        customer
        back={navigation.goBack}
        identity={{
          ...offering,
          verified: true,
          logo: selection.logo ?? null,
          city: selection.city ?? '',
          customerName: null,
          businessType: null,
        }}
      />
    </View>
  );
  const { last, match } = existing.data ?? {};
  if (match)
    return (
      <Conversation
        id={match.inquiry.id}
        back={navigation.goBack}
        access={access}
      />
    );
  if (!existing.data)
    return (
      <>
        {header}
        <Screen topInset={false}>
          {!online ? (
            <OfflineBanner />
          ) : existing.error ? (
            <ErrorState
              title="Could not open chat"
              message="Check your connection and try again."
              onRetry={() => existing.refetch()}
            />
          ) : (
            <LoadingState label="Opening chat…" />
          )}
        </Screen>
      </>
    );
  const draft = <FirstMessage navigation={navigation} route={route} />;
  if (last)
    return (
      <Conversation
        id={last.inquiry.id}
        access={access}
        back={navigation.goBack}
        draft={draft}
      />
    );
  return (
    <>
      {header}
      <KeyboardForm
        topInset={false}
        avoidAndroidKeyboard
        bottomInset={false}
        footer={draft}
        style={{ gap: space[16] }}
      >
        <View
          style={[styles.center, { gap: space[8], paddingVertical: space[32] }]}
        >
          <View
            style={{
              padding: space[20],
              backgroundColor: colors.primarySoft,
              borderRadius: radius.pill,
            }}
          >
            <MessagesIcon size={space[40]} color={colors.primary} />
          </View>
          <AppText variant="section" accessibilityRole="header">
            Message {offering.branchName}
          </AppText>
          <AppText color="muted">Describe the issue. Photo optional.</AppText>
        </View>
      </KeyboardForm>
    </>
  );
}
function FirstMessage({ route, navigation }: Props) {
  const selection = route.params;
  const { colors, space } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const online = useSession(s => s.online);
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
      updateChats(client, account, true);
      navigation.replace('InquiryConversation', {
        inquiryId: result.inquiry.id,
      });
    },
  );
  const disabled = !online || busy || (photoOpen && !asset);
  function write() {
    if (disabled) return;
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
    <View
      style={[
        styles.dock,
        {
          backgroundColor: colors.surface,
          paddingBottom: Math.max(insets.bottom, space[8]),
          paddingHorizontal: space[12],
        },
      ]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: height * 0.45 }}
        contentContainerStyle={{ gap: space[4] }}
      >
        {!online ? <OfflineBanner /> : null}
        <View style={styles.row}>
          <AppText color="primary" variant="label" style={styles.fill}>
            Asking about
          </AppText>
          <IconButton
            icon={XIcon}
            label="Cancel discussion"
            disabled={submit.locked || busy}
            onPress={navigation.goBack}
          />
        </View>
        <OfferingCard offering={selection.offering} image={selection.image} />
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
            {!submit.locked && !busy ? (
              <Button
                variant="ghost"
                label="Continue without photo"
                onPress={() => {
                  submit.edit();
                  setAsset(undefined);
                  setPhotoOpen(false);
                }}
              />
            ) : null}
          </>
        ) : null}
        <SendStatus
          pending={submit.phase.kind === 'pending'}
          online={online}
          error={
            submit.phase.kind === 'failed' ? submit.phase.error : undefined
          }
          retry={submit.retry}
        />
      </ScrollView>
      <View style={[styles.row, { gap: space[8], paddingTop: space[8] }]}>
        <IconButton
          label="Add photo"
          disabled={submit.locked || busy || photoOpen}
          icon={PlusIcon}
          onPress={() => {
            submit.edit();
            setPhotoOpen(true);
          }}
        />
        <View style={styles.fill}>
          <TextField
            label="Your message"
            hideLabel
            multiline
            placeholder="Message"
            style={{ maxHeight: space[40] * 2 }}
            maxLength={5000}
            value={body}
            editable={!submit.locked}
            error={
              showError && !body.trim()
                ? 'Enter a message to start the discussion.'
                : undefined
            }
            onChangeText={value => {
              submit.edit();
              setBody(value);
            }}
          />
        </View>
        {submit.phase.kind === 'idle' ? (
          <IconButton
            label="Send message"
            primary
            icon={SendIcon}
            disabled={disabled}
            onPress={write}
          />
        ) : null}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  dock: { maxHeight: '75%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  center: { alignItems: 'center' },
});
