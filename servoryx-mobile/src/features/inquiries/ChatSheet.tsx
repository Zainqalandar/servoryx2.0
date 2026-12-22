import React, { useEffect } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  CheckIcon,
  FileTextIcon,
  ImageIcon,
  LayersIcon,
  PlusIcon,
  RotateCcwIcon,
  XIcon,
} from '../../components/icons';
import { ErrorState, LoadingState } from '../../components/States';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { useAppTheme } from '../../theme/ThemeProvider';
import { serviceTarget } from '../discovery/navigation';
import { PageControls } from '../owner/shared';
import { WriteReviewLink } from '../reviews/ReviewLinks';
import { OfferingCard, chatDate } from './ChatViews';
import type { MediaRef } from '../media/mediaApi';
import { inquiryApi, type Inquiry } from './inquiryApi';
import { MessageBubble, messageTime } from './parts';
import { useInquiryPages, denied } from './queries';

export type Panel =
  | 'Chat details'
  | 'Switch discussion'
  | 'Shared photos'
  | 'Estimates';
export function useChatLinks(close: () => void) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return {
    service: (t: Inquiry) => {
      close();
      navigation.navigate('Session', {
        screen: 'Explore',
        initial: false,
        params: {
          screen: 'ServiceDetail',
          initial: false,
          params: {
            ...serviceTarget(t),
            fromCityExplore: true,
          },
        },
      });
    },
    company: (t: Inquiry) => {
      close();
      navigation.navigate('Session', {
        screen: 'Explore',
        initial: false,
        params: {
          screen: 'CompanyProfile',
          initial: false,
          params: {
            companyId: t.companyId,
            selectedBranchId: t.branchId,
            fromExplore: true,
          },
        },
      });
    },
    branch: (t: Inquiry) => {
      close();
      navigation.navigate('Session', {
        screen: 'Explore',
        initial: false,
        params: {
          screen: 'BranchProfile',
          initial: false,
          params: { branchId: t.branchId },
        },
      });
    },
    start: (t: Inquiry) => {
      close();
      navigation.navigate('Session', {
        screen: 'Explore',
        initial: false,
        params: {
          screen: 'InquiryServices',
          initial: false,
          params: {
            companyId: t.companyId,
            businessId: t.businessId,
            branchId: t.branchId,
            forceNew: true,
          },
        },
      });
    },
  };
}

export function ChatSheet({
  topic,
  scope,
  customer,
  change,
  show,
  close,
  refresh,
  panel,
  showPhoto,
  onLost,
  locked,
}: {
  topic: Inquiry;
  scope: readonly string[];
  customer: boolean;
  change: (t: Inquiry) => void;
  show: (panel: Panel) => void;
  close: () => void;
  refresh: () => void;
  panel: Panel;
  showPhoto: (ref: MediaRef) => void;
  onLost: () => void;
  locked: boolean;
}) {
  const { colors, radius, space, sizes } = useAppTheme();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const links = useChatLinks(close);
  const details = panel === 'Chat details';
  const topics = panel === 'Switch discussion';
  const page = useInquiryPages(
    [...scope, 'topics', topic.id, panel],
    (cursor, signal) =>
      topics
        ? inquiryApi.discussions(topic.id, cursor, signal)
        : inquiryApi.timeline(
            topic.id,
            cursor,
            signal,
            panel === 'Shared photos' ? 'IMAGE' : 'QUOTATION',
          ),
    !details,
  );
  const lost = denied(page.error);
  useEffect(() => {
    if (lost) onLost();
  }, [lost, onLost]);
  if (lost) return null;
  const entries = page.data?.pages.flatMap(p => p.items) ?? [];
  return (
    <Modal
      transparent
      visible
      onRequestClose={close}
      animationType={reduced ? 'none' : 'slide'}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={[styles.layer, { backgroundColor: colors.feature + '77' }]}>
        <Pressable
          onPress={close}
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Dismiss"
          accessibilityRole="button"
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.feature,
              borderTopRightRadius: radius.feature,
              padding: space[16],
              paddingBottom: Math.max(space[16], insets.bottom),
            },
          ]}
        >
          <View style={[styles.row, { gap: space[8] }]}>
            <View style={styles.fill}>
              <AppText variant="section" accessibilityRole="header">
                {panel}
              </AppText>
              <AppText color="muted" variant="meta">
                {topic.offering.branchName} · {topic.offering.companyName}
              </AppText>
            </View>
            <IconButton label="Close" icon={XIcon} onPress={close} />
          </View>
          <ScrollView
            contentContainerStyle={{ gap: space[8], paddingTop: space[12] }}
          >
            {details ? (
              <>
                <AppText variant="label">
                  Discussing · {topic.offering.serviceName}
                </AppText>
                <Button
                  label="Switch discussion"
                  icon={LayersIcon}
                  variant="secondary"
                  onPress={() => show('Switch discussion')}
                />
                <Button
                  label="Shared photos"
                  icon={ImageIcon}
                  variant="secondary"
                  onPress={() => show('Shared photos')}
                />
                <Button
                  label="Estimates"
                  icon={FileTextIcon}
                  variant="secondary"
                  onPress={() => show('Estimates')}
                />
                {customer ? (
                  <>
                    <Button
                      label="View company profile"
                      variant="ghost"
                      onPress={() => links.company(topic)}
                    />
                    <Button
                      label="View branch"
                      variant="ghost"
                      onPress={() => links.branch(topic)}
                    />
                    <WriteReviewLink
                      inquiryId={topic.id}
                      compact
                      onOpen={close}
                    />
                  </>
                ) : null}
                <Button
                  label="Refresh messages"
                  variant="ghost"
                  icon={RotateCcwIcon}
                  onPress={() => {
                    close();
                    refresh();
                  }}
                />
              </>
            ) : (
              <>
                {page.isPending ? (
                  <LoadingState label="Loading…" />
                ) : page.error && !page.isFetchNextPageError ? (
                  <ErrorState
                    title="Could not load chat details"
                    message="Check your connection."
                    onRetry={() => page.refetch()}
                  />
                ) : !entries.length ? (
                  <AppText color="muted">
                    {topics
                      ? 'No discussions yet'
                      : panel === 'Estimates'
                      ? 'No estimates yet'
                      : 'No shared photos yet'}
                  </AppText>
                ) : null}
                {topics && locked ? (
                  <AppText color="muted">
                    Finish or clear your draft before switching discussions.
                  </AppText>
                ) : null}
                {entries.map(e =>
                  topics ? (
                    <Pressable
                      key={e.inquiry.id}
                      accessibilityRole="button"
                      accessibilityLabel={
                        'Discuss ' + e.inquiry.offering.serviceName
                      }
                      disabled={locked}
                      onPress={() => change(e.inquiry)}
                      style={[
                        styles.row,
                        {
                          padding: space[8],
                          gap: space[8],
                          borderRadius: radius.card,
                          backgroundColor:
                            e.inquiry.id === topic.id
                              ? colors.primarySoft
                              : colors.surface,
                        },
                      ]}
                    >
                      <View style={styles.fill}>
                        <OfferingCard
                          offering={e.inquiry.offering}
                          image={e.image}
                        />
                        <AppText variant="meta" color="muted">
                          {messageTime(e.inquiry.createdAt)} ·{' '}
                          {e.message.body?.slice(0, 50) ??
                            (e.message.quotation
                              ? 'Estimate'
                              : e.message.kind === 'VOICE'
                              ? 'Voice message'
                              : 'Photo')}
                          {e.unread ? ' · ' + e.unread + ' unread' : ''}
                        </AppText>
                      </View>
                      {e.inquiry.id === topic.id ? (
                        <CheckIcon size={sizes.icon} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  ) : (
                    <View key={e.message.id} style={{ gap: space[4] }}>
                      <AppText variant="label">
                        {e.inquiry.offering.serviceName} ·{' '}
                        {chatDate(e.message.createdAt)}
                      </AppText>
                      <MessageBubble
                        mine={
                          customer === (e.message.senderSide === 'CUSTOMER')
                        }
                        inquiryId={e.inquiry.id}
                        message={e.message}
                        showPhoto={ref => {
                          close();
                          showPhoto(ref);
                        }}
                      />
                    </View>
                  ),
                )}
                <PageControls query={page} />
                {topics && customer ? (
                  <Button
                    disabled={locked}
                    label="New discussion"
                    variant="ghost"
                    icon={PlusIcon}
                    onPress={() => links.start(topic)}
                  />
                ) : null}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  sheet: { maxHeight: '88%' },
  layer: { flex: 1, justifyContent: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
});
