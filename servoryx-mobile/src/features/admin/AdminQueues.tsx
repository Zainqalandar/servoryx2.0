import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStack, CompanyTabs } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { FeatureBackground } from '../../components/FeatureBackground';
import {
  Building2Icon,
  ChevronRightIcon,
  FileTextIcon,
  FlagIcon,
  LayersIcon,
  ListIcon,
  LockKeyholeIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from '../../components/icons';
import { BottomActionBar, KeyboardForm, Screen } from '../../components/Screen';
import { SectionHeader } from '../../components/Surfaces';
import { ThemeProvider, useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { ChatHeader } from '../inquiries/parts';
import { MediaPreview } from '../media/MediaPreview';
import type { MediaRef } from '../media/mediaApi';
import { adminApi } from './api';
import {
  AdminGraphic,
  AdminHeading,
  AdminIdentity,
  AdminPanel,
  AdminTile,
} from './AdminVisuals';
import {
  DecisionForm,
  DecisionRecoveryActions,
  decisionChanged,
  formatStatus,
  LoadPanel,
  Queue,
  showDate,
  StateBadge,
  useAdminData,
  useOperation,
} from './shared';

export function AdminOverview({
  navigation,
}: BottomTabScreenProps<CompanyTabs, 'Overview'>) {
  const root = useNavigation<NavigationProp<AppStack>>();
  const { space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width >= 350 && fontScale < 1.45;
  const { data, query, online, blocked } = useAdminData(
    ['overview'],
    adminApi.overview,
  );
  return (
    <Screen bottomInset={false} style={{ gap: space[20] }}>
      <AdminHeading title="Administration" />
      <View style={{ gap: space[8] }}>
        <SectionHeader title="Review workload" />
        {!data ? (
          <LoadPanel
            label="admin overview"
            online={online}
            blocked={blocked}
            failed={query.error}
            pending={query.isPending || query.isFetching}
            retry={() => {
              query.refetch();
            }}
          />
        ) : null}
        <View style={[compact && styles.workloadRow, { gap: space[8] }]}>
          <Workload
            label="Pending verifications"
            buttonLabel="Verification queue"
            count={data?.pendingVerification}
            icon={ShieldCheckIcon}
            compact={compact}
            onPress={() => navigation.navigate('Verification')}
          />
          <Workload
            label="Open reports"
            buttonLabel="Reported content"
            count={data?.openReports}
            icon={FlagIcon}
            compact={compact}
            onPress={() => navigation.navigate('Reports')}
          />
        </View>
      </View>
      <View style={{ gap: space[8] }}>
        <SectionHeader title="Platform records" />
        <AdminTile
          title="Accounts and listings"
          description="Inspect platform records"
          icon={LayersIcon}
          onPress={() => root.navigate('AdminRecords')}
        />
        <AdminTile
          title="Service categories"
          icon={ListIcon}
          description={data?.supportedTypes.map(formatStatus).join(' and ')}
          onPress={() => root.navigate('AdminRecords', { kind: 'CATEGORY' })}
        />
      </View>
    </Screen>
  );
}

function Workload({
  label,
  buttonLabel,
  count,
  icon: Icon,
  compact,
  onPress,
}: {
  label: string;
  buttonLabel: string;
  count?: number;
  icon: LucideIcon;
  compact: boolean;
  onPress: () => void;
}) {
  const { colors, sizes, radius, space, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={buttonLabel}
      accessibilityValue={{
        text:
          count === undefined
            ? label
            : count.toLocaleString() + ' ' + label.toLowerCase(),
      }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.workload,
        compact && styles.workloadTile,
        {
          gap: space[8],
          padding: space[12],
          borderRadius: radius.card,
          backgroundColor: colors.feature,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <FeatureBackground />
      <View style={styles.workloadIcon}>
        <Icon
          accessible={false}
          size={sizes.smallIcon}
          color={colors.featureProgress}
        />
        <ChevronRightIcon
          accessible={false}
          size={sizes.smallIcon}
          color={colors.featureProgress}
        />
      </View>
      {count !== undefined ? (
        <AppText variant="display" color="onFeature">
          {count.toLocaleString()}
        </AppText>
      ) : null}
      <AppText variant="meta" color="onFeature">
        {label}
      </AppText>
    </Pressable>
  );
}

const revisionLabel = (revision: number | null, submittedAt: string) =>
  'Revision ' + (revision ?? '—') + ' · ' + showDate(submittedAt);

export function VerificationQueue() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Queue
      title="verification queue"
      parts={['verification']}
      read={adminApi.verification}
      inTab
      header={
        <AdminHeading
          title="Verification"
          description="Pending company submissions"
        />
      }
      render={item => {
        const count =
          item.documentCount +
          (item.documentCount === 1 ? ' document' : ' documents');
        return (
          <AdminTile
            title={item.companyName ?? 'Company submission'}
            label={`Review submission: ${
              item.companyName ?? 'Company submission'
            }`}
            description={revisionLabel(item.revision, item.submittedAt)}
            hint={[
              revisionLabel(item.revision, item.submittedAt),
              count,
              formatStatus(item.status),
            ].join('. ')}
            icon={Building2Icon}
            onPress={() =>
              navigation.navigate('AdminVerificationDetail', { id: item.id })
            }
          >
            <AppText variant="meta" color="muted">
              {count}
            </AppText>
            <StateBadge value={item.status} />
          </AdminTile>
        );
      }}
    />
  );
}

const verificationActions = {
  APPROVE: 'Approve submission',
  REQUEST_CORRECTION: 'Request correction',
  REJECT: 'Reject submission',
} as const;

export function AdminVerificationDetail({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'AdminVerificationDetail'>) {
  const { id } = route.params;
  const { space } = useAppTheme();
  const operation = useOperation();
  const [action, setAction] = useState<keyof typeof verificationActions>();
  const [documentId, selectDocument] = useState<string>();
  const { query, data, online, blocked, saved } = useAdminData(
    ['verification-detail', id],
    signal => adminApi.submission(id, signal),
  );
  const stale =
    !!action &&
    (decisionChanged(operation.error) ||
      (!!data && data.status !== 'PENDING_REVIEW'));
  const pending = data?.status === 'PENDING_REVIEW' && !!data.revision;
  const profile = data?.profile;
  const documentIndex =
    data?.documents.findIndex(item => item.assetId === documentId) ?? -1;
  const document = data?.documents[documentIndex];
  function cancel() {
    setAction(undefined);
    operation.clear();
  }
  async function reload() {
    const result = await query.refetch();
    if (!result.isSuccess) return;
    if (result.data?.status !== 'PENDING_REVIEW') setAction(undefined);
    operation.clear();
  }
  return (
    <KeyboardForm
      avoidAndroidKeyboard
      style={{ gap: space[16] }}
      bottomInset={!stale}
      // Keep the scroll subtree mounted so the draft survives showing recovery actions.
      footer={
        <>
          {stale ? (
            <BottomActionBar>
              <DecisionRecoveryActions
                online={online}
                reloading={query.isFetching}
                reload={reload}
                cancel={cancel}
              />
            </BottomActionBar>
          ) : null}
        </>
      }
    >
      <ChatHeader
        title={stale ? 'Review submission' : 'Verification'}
        onBack={navigation.goBack}
        compact
      />
      {!stale ? <AdminHeading title="Review submission" /> : null}
      {!data ? (
        <LoadPanel
          label="submission"
          online={online}
          blocked={blocked}
          failed={query.error}
          pending={query.isPending || query.isFetching}
          retry={
            stale
              ? reload
              : () => {
                  query.refetch();
                }
          }
        />
      ) : null}
      {data && !stale ? (
        <>
          <AdminIdentity
            icon={Building2Icon}
            title={data.companyName ?? 'Company submission'}
            description={revisionLabel(data.revision, data.submittedAt)}
          >
            <StateBadge value={data.status} />
          </AdminIdentity>
          {data.reviewedAt || data.decisionNote ? (
            <AdminPanel>
              {data.reviewedAt ? (
                <AppText variant="meta" color="muted">
                  Reviewed {showDate(data.reviewedAt)}
                </AppText>
              ) : null}
              {data.decisionNote ? (
                <AppText>{data.decisionNote}</AppText>
              ) : null}
            </AdminPanel>
          ) : null}
          {profile ? (
            <AdminPanel>
              <SectionHeader title="Submitted company" />
              <AppText variant="meta">
                {profile.employeeCount}{' '}
                {profile.employeeCount === 1 ? 'employee' : 'employees'} ·{' '}
                {profile.address}
              </AppText>
              {profile.contactEmail ? (
                <AppText variant="meta" color="muted">
                  {profile.contactEmail}
                </AppText>
              ) : null}
              {profile.contactPhone ? (
                <AppText variant="meta" color="muted">
                  {profile.contactPhone}
                </AppText>
              ) : null}
              {profile.description ? (
                <AppText variant="meta" color="muted">
                  {profile.description}
                </AppText>
              ) : null}
            </AdminPanel>
          ) : null}
          {data.previousSubmissionId ? (
            <AdminTile
              title="View previous revision"
              icon={RotateCcwIcon}
              onPress={() =>
                navigation.push('AdminVerificationDetail', {
                  id: data.previousSubmissionId!,
                })
              }
            />
          ) : null}
          <View style={{ gap: space[8] }}>
            <SectionHeader title="Restricted documents" />
            {data.documents.length ? (
              data.documents.map((asset, index) => (
                <AdminTile
                  key={asset.assetId}
                  icon={FileTextIcon}
                  title={`Document ${index + 1}`}
                  label={`Preview restricted document ${index + 1}`}
                  description={`${
                    asset.resourceType === 'raw' ? 'PDF' : 'Image'
                  } · In revision ${data.revision ?? '—'}`}
                  onPress={() => selectDocument(asset.assetId)}
                />
              ))
            ) : (
              <AppText color="muted">
                No evidence is available for this revision.
              </AppText>
            )}
          </View>
        </>
      ) : null}
      {action && (pending || stale) ? (
        <DecisionForm
          key={action}
          label={verificationActions[action]}
          online={online}
          danger={action === 'REJECT'}
          operation={operation}
          reload={reload}
          recoveryMessage="Reload this submission to see its current status before trying again."
          recoveryInFooter={stale}
          stale={stale}
          onCancel={cancel}
          onSave={value => {
            if (!pending) return;
            operation.run(
              signal => adminApi.verify(id, action, value, signal),
              result => {
                saved(result);
                setAction(undefined);
              },
            );
          }}
        />
      ) : pending && !stale ? (
        <View style={{ gap: space[8] }}>
          <SectionHeader
            title="Verification decision"
            description="A decision note is required before saving."
          />
          <Button
            label={verificationActions.APPROVE}
            variant="secondary"
            onPress={() => setAction('APPROVE')}
          />
          <View style={styles.decisionRow}>
            <Button
              label={verificationActions.REQUEST_CORRECTION}
              compact
              variant="ghost"
              onPress={() => setAction('REQUEST_CORRECTION')}
            />
            <Button
              label={verificationActions.REJECT}
              compact
              variant="dangerGhost"
              onPress={() => setAction('REJECT')}
            />
          </View>
        </View>
      ) : null}
      {data && document && !stale ? (
        <ProtectedDocument
          key={document.assetId}
          title={`Document ${documentIndex + 1}`}
          id={id}
          company={data.companyName ?? 'Company submission'}
          revision={data.revision}
          asset={document}
          online={online}
          close={() => selectDocument(undefined)}
        />
      ) : null}
    </KeyboardForm>
  );
}

function ProtectedDocument({
  id,
  title,
  company,
  revision,
  asset,
  online,
  close,
}: {
  id: string;
  title: string;
  company: string;
  revision: number | null;
  asset: MediaRef;
  online: boolean;
  close: () => void;
}) {
  const reduced = useReducedMotion();
  const pdf = asset.resourceType === 'raw';
  const preview = (
    <MediaPreview
      media={asset}
      online={online}
      primary
      openLabel={pdf ? 'Open secured document' : 'Preview secured image'}
      loadTicket={(ref, signal) =>
        adminApi.verificationTicket(id, ref.assetId, signal)
      }
    />
  );
  return (
    <Modal
      visible
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider>
        <ThemeProvider initialMode="dark">
          <StatusBar barStyle="light-content" />
          <Screen
            bottomInset={!pdf}
            footer={
              pdf ? <BottomActionBar>{preview}</BottomActionBar> : undefined
            }
          >
            <ChatHeader title="Verification" onBack={close} compact />
            <AdminHeading title={title} />
            <AdminGraphic icon={FileTextIcon} tone="feature" />
            <AdminTile
              title={company}
              icon={LockKeyholeIcon}
              description={`Revision ${revision ?? '—'} · Restricted evidence`}
            />
            <AdminPanel tone="notice">
              <AppText variant="meta">
                {pdf
                  ? 'Open the original in your device’s PDF viewer. Access expires shortly after it’s issued.'
                  : 'Access to the original image expires shortly after it’s issued.'}
              </AppText>
            </AdminPanel>
            {!pdf ? preview : null}
          </Screen>
        </ThemeProvider>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  workload: { overflow: 'hidden' },
  workloadRow: { flexDirection: 'row' },
  workloadTile: { flex: 1, minWidth: 0, minHeight: 128 },
  workloadIcon: { flexDirection: 'row', justifyContent: 'space-between' },
  decisionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
});
