import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useNavigation,
  useIsFocused,
  type NavigationProp,
} from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  BadgeCheckIcon,
  EyeOffIcon,
  FlagIcon,
  MessageSquareIcon,
  StarIcon,
} from '../../components/icons';
import { BottomActionBar, KeyboardForm, Screen } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { BranchPage, BranchHeader, ui } from '../owner/BranchUI';
import { reviewApi } from '../reviews/reviewApi';
import { RatingStars, reviewDate } from '../reviews/reviewPresentation';
import { denied, useInquiryAccount } from '../inquiries/queries';
import { Card, FilterChip, SectionHeader } from '../../components/Surfaces';
import { TextArea } from '../../components/TextField';
import { requestKey } from '../../services/requestKey';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ChatHeader } from '../inquiries/parts';
import { VoicePlayer } from '../inquiries/VoiceNotes';
import { MediaPreview } from '../media/MediaPreview';
import {
  adminApi,
  reportForm,
  type CaseDecision,
  type ModerationState,
  type Report,
  type ReportStatus,
} from './api';
import {
  AdminChoices,
  AdminGraphic,
  AdminHeading,
  AdminIdentity,
  AdminPanel,
  AdminTile,
} from './AdminVisuals';
import {
  AuditHistory,
  changesFor,
  DecisionForm,
  formatStatus,
  LoadPanel,
  operationError,
  Queue,
  reportHeading,
  showDate,
  StateBadge,
  useAdminData,
  useOperation,
} from './shared';

const reportIcon = (kind: Report['targetType']) =>
  kind === 'MESSAGE'
    ? MessageSquareIcon
    : kind === 'REVIEW'
    ? StarIcon
    : FlagIcon;

export function ReportFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'SubmitReport'>) {
  const target = route.params;
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const client = useQueryClient();
  const operation = useOperation();
  const stable = useRef<{ reason: string; key: string }>(undefined);
  const [input, setInput] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [receipt, setReceipt] = useState<Report>();
  const [revoked, setRevoked] = useState(false);
  const branchId =
    target.targetType === 'REVIEW' ? target.feedbackBranchId : undefined;
  const focused = useIsFocused();
  const account = useInquiryAccount();
  // Share only the authorized, account-scoped pages. Route params contain IDs only.
  const feedback = useInfiniteQuery({
    queryKey: ['company-feedback', account, 'BRANCH', branchId],
    enabled:
      !!branchId && !!account && online && focused && !receipt && !revoked,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      reviewApi.feedback({ scope: 'BRANCH', id: branchId! }, pageParam, signal),
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    refetchInterval: 12000,
  });
  const accessLost = denied(feedback.error);
  React.useEffect(() => {
    if (branchId && accessLost) {
      setRevoked(true);
      setInput('');
      stable.current = undefined;
    }
  }, [branchId, accessLost]);
  React.useEffect(() => {
    if (branchId && revoked)
      client.removeQueries({
        queryKey: ['company-feedback', account, 'BRANCH', branchId],
        exact: true,
      });
  }, [account, branchId, revoked, client]);
  const selected =
    focused && !revoked && !feedback.isError
      ? feedback.data?.pages
          .flatMap(page => page.items)
          .find(row => row.id === target.targetId)
      : undefined;
  if (receipt && branchId)
    return (
      <BranchPage
        full
        header={<BranchHeader title="Your report" back={navigation.goBack} />}
        actions={
          <>
            <Button
              label="View your reports"
              onPress={() => navigation.replace('YourReports')}
            />
            <Button
              label="Return to feedback"
              variant="ghost"
              onPress={navigation.goBack}
            />
          </>
        }
      >
        <AdminGraphic icon={BadgeCheckIcon} tone="notice" />
        <AppText variant="section" style={ui.center}>
          Report received
        </AppText>
        <AppText color="muted" style={ui.center}>
          Track the case in Your reports.
        </AppText>
        <AdminTile
          title="Review"
          description={showDate(receipt.createdAt)}
          icon={FlagIcon}
        >
          <StateBadge value={receipt.status} />
        </AdminTile>
      </BranchPage>
    );
  if (receipt)
    return (
      <Screen
        bottomInset={false}
        style={{ gap: space[16] }}
        footer={
          <BottomActionBar>
            <Button
              label="View your reports"
              onPress={() => navigation.replace('YourReports')}
            />
            <Button
              label="Return"
              variant="ghost"
              onPress={navigation.goBack}
            />
          </BottomActionBar>
        }
      >
        <ChatHeader title="Your report" onBack={navigation.goBack} compact />
        <AdminGraphic icon={BadgeCheckIcon} tone="notice" />
        <AdminHeading
          title="Report received"
          description="Track the case from Your reports."
        />
        <AdminTile
          title={reportHeading(receipt.targetType)}
          description={showDate(receipt.createdAt)}
          icon={reportIcon(receipt.targetType)}
        >
          <StateBadge value={receipt.status} />
        </AdminTile>
      </Screen>
    );
  function submit() {
    const parsed = reportForm.safeParse(input);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    const reason = parsed.data;
    if (stable.current?.reason !== reason)
      stable.current = { reason, key: requestKey() };
    const key = stable.current.key;
    operation.run(
      signal => adminApi.submit(target, reason, key, signal),
      report => {
        setReceipt(report);
        client.invalidateQueries({ queryKey: ['my-reports'] });
      },
    );
  }
  if (branchId)
    return (
      <BranchPage
        full
        header={<BranchHeader title="Report review" back={navigation.goBack} />}
        actions={
          <>
            <Button
              label="Submit report"
              disabled={!online || !selected || !input.trim()}
              loading={operation.busy}
              onPress={submit}
            />
            <Button
              label="Cancel"
              variant="ghost"
              disabled={operation.busy}
              onPress={navigation.goBack}
            />
          </>
        }
      >
        {!online ? <OfflineBanner /> : null}
        {selected ? (
          <>
            <AppText style={ui.bold} color="primary">
              {feedback.data?.pages[0]?.scopeName}
            </AppText>
            <Card>
              <View style={[ui.line, ui.wrap, { gap: space[8] }]}>
                <AppText style={[ui.bold, ui.flex]}>
                  {selected.offering?.serviceName ?? 'Branch review'}
                </AppText>
                <AppText variant="meta" color="muted">
                  {reviewDate.format(new Date(selected.createdAt))}
                </AppText>
              </View>
              <RatingStars accent value={selected.stars} size={space[16]} />
              <AppText>{selected.text}</AppText>
            </Card>
            <TextArea
              label="Reason"
              placeholder="Describe what happened"
              value={input}
              onChangeText={setInput}
              editable={!operation.busy}
              maxLength={2000}
              hint={
                'Avoid unrelated personal details.  ' +
                input.length +
                ' / 2,000'
              }
              error={fieldError}
            />
            <AdminPanel tone="notice">
              <AppText variant="meta">
                Your report goes to the moderation team. Check its status in
                Your reports.
              </AppText>
            </AdminPanel>
            {operation.error ? (
              <AppText color="danger" accessibilityRole="alert">
                {operationError(operation.error)}
              </AppText>
            ) : null}
          </>
        ) : (
          <>
            <AppText>
              {feedback.isPending && !revoked && online
                ? 'Loading review…'
                : 'Review unavailable. Return to feedback to check your access.'}
            </AppText>
            {feedback.isError && !accessLost && !revoked ? (
              <Button
                label="Retry"
                disabled={!online}
                onPress={() => feedback.refetch()}
              />
            ) : null}
          </>
        )}
      </BranchPage>
    );
  const message = target.targetType === 'MESSAGE';
  return (
    <KeyboardForm
      bottomInset={false}
      avoidAndroidKeyboard
      style={{ gap: space[16] }}
      footer={
        <BottomActionBar>
          <Button
            label="Submit report"
            disabled={!online}
            loading={operation.busy}
            onPress={submit}
          />
          <Button
            label="Cancel"
            variant="ghost"
            disabled={operation.busy}
            onPress={navigation.goBack}
          />
        </BottomActionBar>
      }
    >
      <ChatHeader
        title={message || target.contextId ? 'Conversation' : 'Reporting'}
        onBack={navigation.goBack}
        compact
      />
      <AdminHeading title="Report content" />
      {!online ? <OfflineBanner /> : null}
      <AdminIdentity
        title={reportHeading(target.targetType)}
        icon={FlagIcon}
        description={
          target.contextLabel ?? (message ? undefined : target.title)
        }
      />
      {message ? (
        <AdminPanel tone="notice">
          <AppText variant="meta">
            This case includes the selected message and its attachments.
          </AppText>
        </AdminPanel>
      ) : null}
      <TextArea
        label="Reason"
        placeholder="Describe what happened"
        hint="Avoid adding unrelated personal details."
        maxLength={2000}
        value={input}
        error={fieldError}
        editable={!operation.busy}
        onChangeText={value => {
          setInput(value);
          setFieldError(undefined);
        }}
      />
      {operation.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {operationError(operation.error)}
        </AppText>
      ) : null}
    </KeyboardForm>
  );
}

function ReportSummary({ row }: { row: Report }) {
  return (
    <AdminTile
      title={reportHeading(row.targetType)}
      description={showDate(row.createdAt)}
      icon={reportIcon(row.targetType)}
    >
      <StateBadge value={row.status} />
      <AppText variant="meta">{row.reason}</AppText>
      {row.resultingTargetState ? (
        <AppText color="muted">
          Result · {formatStatus(row.resultingTargetState)}
        </AppText>
      ) : null}
      {row.decidedAt ? (
        <AppText variant="meta" color="muted">
          Decided {showDate(row.decidedAt)}
        </AppText>
      ) : null}
    </AdminTile>
  );
}

export function YourReports({
  navigation,
}: NativeStackScreenProps<AppStack, 'YourReports'>) {
  return (
    <Queue
      title="your reports"
      parts={['list']}
      read={adminApi.mine}
      privateAdmin={false}
      heading={
        <ChatHeader title="Reporting" onBack={navigation.goBack} compact />
      }
      header={<AdminHeading title="Your reports" />}
      render={row => <ReportSummary row={row} />}
    />
  );
}

const statuses: ReportStatus[] = [
  'OPEN',
  'UNDER_REVIEW',
  'RESOLVED',
  'DISMISSED',
];
const queueTitles: Record<ReportStatus, string> = {
  OPEN: 'Open reports',
  UNDER_REVIEW: 'Reports under review',
  RESOLVED: 'Resolved reports',
  DISMISSED: 'Dismissed reports',
};
export function ReportQueue() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const [status, setStatus] = useState<ReportStatus>('OPEN');
  return (
    <Queue
      title="reports"
      parts={['cases', status]}
      inTab
      read={(cursor, signal) => adminApi.cases(status, cursor, signal)}
      header={
        <>
          <AdminHeading title="Reports" />
          <AdminChoices
            value={status}
            onChange={setStatus}
            options={statuses.map(value => ({
              value,
              label: formatStatus(value),
            }))}
          />
          <SectionHeader title={queueTitles[status]} />
        </>
      }
      render={row => (
        <AdminTile
          title={reportHeading(row.targetType)}
          description={showDate(row.createdAt)}
          icon={reportIcon(row.targetType)}
          label={`Open report: ${reportHeading(row.targetType)}`}
          onPress={() =>
            navigation.navigate('AdminReportDetail', { id: row.id })
          }
        >
          <StateBadge value={row.status} />
        </AdminTile>
      )}
    />
  );
}

export function AdminReportDetail({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'AdminReportDetail'>) {
  const { id } = route.params;
  const { space } = useAppTheme();
  const operation = useOperation();
  const [action, setAction] = useState<CaseDecision['action']>();
  const [next, setNext] = useState<ModerationState>();
  const { data, online, query, blocked, saved } = useAdminData(
    ['case-detail', id],
    signal => adminApi.report(id, signal),
  );
  const final = data?.status === 'RESOLVED' || data?.status === 'DISMISSED';
  const evidence =
    data?.status === 'UNDER_REVIEW' && data.targetType === 'MESSAGE'
      ? data.evidence
      : null;
  async function reload() {
    const result = await query.refetch();
    if (!result.isSuccess) return;
    if (result.data?.status !== (action === 'START' ? 'OPEN' : 'UNDER_REVIEW'))
      setAction(undefined);
    setNext(undefined);
    operation.clear();
  }
  function decide(note: string) {
    if (!data || !action) return;
    const decision: CaseDecision =
      action === 'START'
        ? { action, expectedStatus: 'OPEN', note }
        : action === 'DISMISS'
        ? { action, expectedStatus: 'UNDER_REVIEW', note }
        : {
            action,
            expectedStatus: 'UNDER_REVIEW',
            note,
            ...(next && data.target
              ? {
                  moderation: { expectedState: data.target.state, state: next },
                }
              : {}),
          };
    operation.run(
      signal => adminApi.caseAction(id, decision, signal),
      result => {
        saved(result);
        setAction(undefined);
        setNext(undefined);
      },
    );
  }
  const label =
    action === 'START'
      ? 'Start review'
      : action === 'DISMISS'
      ? 'Dismiss report'
      : 'Resolve report';
  return (
    <KeyboardForm
      avoidAndroidKeyboard
      style={{ gap: space[16] }}
      bottomInset={!final}
      footer={
        final ? (
          <BottomActionBar>
            <Button
              label="Back to reports"
              variant="secondary"
              onPress={navigation.goBack}
            />
          </BottomActionBar>
        ) : undefined
      }
    >
      <ChatHeader title="Reports" onBack={navigation.goBack} compact />
      <AdminHeading title={final ? 'Decision history' : 'Review report'} />
      {!data ? (
        <LoadPanel
          label="report"
          online={online}
          blocked={blocked}
          failed={query.error}
          pending={query.isPending || query.isFetching}
          retry={() => {
            query.refetch();
          }}
        />
      ) : (
        <>
          <AdminIdentity
            icon={reportIcon(data.targetType)}
            title={reportHeading(data.targetType)}
            description={
              final
                ? 'Reported ' + showDate(data.createdAt)
                : [
                    data.reporterRole && formatStatus(data.reporterRole),
                    showDate(data.createdAt),
                  ]
                    .filter(Boolean)
                    .join(' · ')
            }
          >
            <StateBadge value={data.status} />
          </AdminIdentity>
          {!final ? (
            <AdminPanel>
              <SectionHeader title="Reason" />
              <AppText>{data.reason}</AppText>
              {data.reporterName ? (
                <AppText variant="meta" color="muted">
                  Reported by {data.reporterName}
                </AppText>
              ) : null}
            </AdminPanel>
          ) : null}
          {!final && data.target ? (
            <AdminPanel>
              <SectionHeader title={data.target.name} />
              <StateBadge value={data.target.state} />
              {data.target.stars ? (
                <AppText>{data.target.stars} out of 5</AppText>
              ) : null}
              {data.target.description ? (
                <AppText>{data.target.description}</AppText>
              ) : null}
            </AdminPanel>
          ) : null}
          {evidence ? (
            <AdminPanel tone="notice">
              <SectionHeader
                title="Reported message"
                description={showDate(evidence.createdAt)}
              />
              {evidence.quotation ? (
                <>
                  <AppText>
                    {evidence.quotation.price.currencyCode}{' '}
                    {evidence.quotation.price.amount}
                  </AppText>
                  <AppText>{evidence.quotation.summary}</AppText>
                  {evidence.quotation.validityNote ? (
                    <AppText>{evidence.quotation.validityNote}</AppText>
                  ) : null}
                </>
              ) : null}
              {evidence.body ? <AppText>{evidence.body}</AppText> : null}
              {evidence.attachments.map((asset, index) =>
                evidence.kind === 'VOICE' ? (
                  <VoicePlayer
                    key={asset.assetId}
                    media={asset}
                    loadTicket={(ref, signal) =>
                      adminApi.reportTicket(id, ref.assetId, signal)
                    }
                  />
                ) : (
                  <MediaPreview
                    key={asset.assetId}
                    media={asset}
                    online={online}
                    openLabel={
                      evidence.attachments.length > 1
                        ? `Preview reported attachment ${index + 1}`
                        : 'Preview reported attachment'
                    }
                    loadTicket={(ref, signal) =>
                      adminApi.reportTicket(id, ref.assetId, signal)
                    }
                  />
                ),
              )}
              <AppText variant="meta" color="muted">
                Only this report’s message and attachments are shown.
              </AppText>
            </AdminPanel>
          ) : !final && data.targetType === 'MESSAGE' ? (
            <AdminPanel tone="notice">
              <SectionHeader title="Restricted evidence" />
              <AppText color="muted">
                {data.status === 'OPEN'
                  ? 'Start the review to open the reported message.'
                  : 'No reported message is currently available for review.'}
              </AppText>
            </AdminPanel>
          ) : null}
          {data.status === 'OPEN' || data.status === 'UNDER_REVIEW' ? (
            action ? (
              <DecisionForm
                key={action}
                label={label}
                online={online}
                operation={operation}
                danger={next === 'REMOVED' || next === 'BLOCKED'}
                onSave={decide}
                reload={reload}
                reloading={query.isRefetching}
                onCancel={() => {
                  setAction(undefined);
                  setNext(undefined);
                  operation.clear();
                }}
              >
                {action === 'RESOLVE' && data.target ? (
                  <View style={{ gap: space[8] }}>
                    <AppText variant="label">Resulting target status</AppText>
                    <View style={[styles.filters, { gap: space[8] }]}>
                      <FilterChip
                        label="Keep current status"
                        selected={!next}
                        onPress={() => setNext(undefined)}
                      />
                      {changesFor(data.target.kind, data.target.state).map(
                        value => (
                          <FilterChip
                            key={value}
                            label={formatStatus(value)}
                            selected={next === value}
                            onPress={() => setNext(value)}
                          />
                        ),
                      )}
                    </View>
                  </View>
                ) : null}
              </DecisionForm>
            ) : (
              <View style={{ gap: space[8] }}>
                <SectionHeader
                  title="Case actions"
                  description="A decision note is required before saving."
                />
                {data.status === 'OPEN' ? (
                  <Button
                    label="Start review"
                    onPress={() => setAction('START')}
                  />
                ) : (
                  <>
                    <Button
                      label="Resolve report"
                      onPress={() => setAction('RESOLVE')}
                    />
                    <Button
                      label="Dismiss report"
                      variant="ghost"
                      onPress={() => setAction('DISMISS')}
                    />
                  </>
                )}
              </View>
            )
          ) : null}
          {final && data.resultingTargetState ? (
            <AdminTile
              icon={
                data.resultingTargetState === 'HIDDEN'
                  ? EyeOffIcon
                  : BadgeCheckIcon
              }
              title={`${reportHeading(data.targetType)} · ${formatStatus(
                data.resultingTargetState,
              )}`}
            />
          ) : null}
          {data.decision ? (
            <AdminPanel tone="notice">
              <SectionHeader title="Saved decision" />
              <AppText>{data.decision}</AppText>
            </AdminPanel>
          ) : null}
          <AuditHistory items={data.audit} />
          {final ? (
            <AdminPanel>
              <SectionHeader title="Reported reason" />
              <AppText>{data.reason}</AppText>
              {data.reporterName ? (
                <AppText variant="meta" color="muted">
                  Reported by {data.reporterName}
                </AppText>
              ) : null}
            </AdminPanel>
          ) : null}
        </>
      )}
    </KeyboardForm>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap' },
});
