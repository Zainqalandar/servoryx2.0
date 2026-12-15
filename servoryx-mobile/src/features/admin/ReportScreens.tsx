import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import {
  AppHeader,
  Card,
  FilterChip,
  SectionHeader,
} from '../../components/Surfaces';
import { TextArea } from '../../components/TextField';
import { requestKey } from '../../services/requestKey';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ChatHeader } from '../inquiries/parts';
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
  AuditHistory,
  changesFor,
  DecisionForm,
  formatStatus,
  kindLabel,
  LoadPanel,
  operationError,
  Queue,
  showDate,
  StateBadge,
  useAdminData,
  useOperation,
} from './shared';

export function ReportFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'SubmitReport'>) {
  const target = route.params;
  const { colors, space } = useAppTheme();
  const online = useSession(state => state.online);
  const client = useQueryClient();
  const operation = useOperation();
  const stable = useRef<{ reason: string; key: string }>(undefined);
  const [input, setInput] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [receipt, setReceipt] = useState<Report>();
  if (receipt)
    return (
      <Screen>
        <ChatHeader title="Your report" onBack={navigation.goBack} />
        <Card>
          <StateBadge value={receipt.status} />
          <SectionHeader
            title="Report received"
            description={
              kindLabel[receipt.targetType] +
              ' · ' +
              showDate(receipt.createdAt)
            }
          />
          <AppText>Track the case from Your reports.</AppText>
        </Card>
        <Button
          label="View your reports"
          onPress={() => navigation.replace('YourReports')}
        />
        <Button
          label="Return"
          variant="secondary"
          onPress={navigation.goBack}
        />
      </Screen>
    );
  return (
    <KeyboardForm topInset style={{ gap: space[16] }}>
      <ChatHeader title="Report content" onBack={navigation.goBack} />
      {!online ? <OfflineBanner /> : null}
      <Card style={{ backgroundColor: colors.primarySoft }}>
        <AppText variant="label" color="primary">
          {kindLabel[target.targetType]}
        </AppText>
        <SectionHeader title={target.title} />
        {target.targetType === 'MESSAGE' ? (
          <AppText color="muted">
            The case includes this message and its attachments.
          </AppText>
        ) : null}
      </Card>
      <TextArea
        label="Reason"
        placeholder="Describe what happened"
        hint="Describe what happened. Avoid adding unrelated personal details."
        style={styles.reason}
        multiline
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
      <Button
        label="Submit report"
        disabled={!online}
        loading={operation.busy}
        onPress={() => {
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
        }}
      />
      <Button
        label="Cancel"
        variant="ghost"
        disabled={operation.busy}
        onPress={navigation.goBack}
      />
    </KeyboardForm>
  );
}

function ReportSummary({ row }: { row: Report }) {
  return (
    <>
      <StateBadge value={row.status} />
      <SectionHeader
        title={kindLabel[row.targetType]}
        description={showDate(row.createdAt)}
      />
      <AppText>{row.reason}</AppText>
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
    </>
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
      header={<ChatHeader title="Your reports" onBack={navigation.goBack} />}
      render={row => (
        <Card>
          <ReportSummary row={row} />
        </Card>
      )}
    />
  );
}

const statuses: ReportStatus[] = [
  'OPEN',
  'UNDER_REVIEW',
  'RESOLVED',
  'DISMISSED',
];
export function ReportQueue() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const [status, setStatus] = useState<ReportStatus>('OPEN');
  const { space } = useAppTheme();
  return (
    <Queue
      title="reports"
      parts={['cases', status]}
      inTab
      read={(cursor, signal) => adminApi.cases(status, cursor, signal)}
      header={
        <>
          <AppHeader title="Reports" />
          <View style={[styles.filters, { gap: space[8] }]}>
            {statuses.map(value => (
              <FilterChip
                key={value}
                label={formatStatus(value)}
                selected={value === status}
                onPress={() => setStatus(value)}
              />
            ))}
          </View>
        </>
      }
      render={row => (
        <Card>
          <ReportSummary row={row} />
          <Button
            label="Open report"
            variant="secondary"
            onPress={() =>
              navigation.navigate('AdminReportDetail', { id: row.id })
            }
          />
        </Card>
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
    <KeyboardForm topInset>
      <ChatHeader title="Review report" onBack={navigation.goBack} />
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
          <Card>
            <ReportSummary row={data} />
            <AppText color="muted">
              Reported by{' '}
              {[
                data.reporterName,
                data.reporterRole && formatStatus(data.reporterRole),
              ]
                .filter(Boolean)
                .join(' · ') || 'Account unavailable'}
            </AppText>
          </Card>
          {data.target ? (
            <Card>
              <SectionHeader title={data.target.name} />
              <StateBadge value={data.target.state} />
              {data.target.stars ? (
                <AppText>{data.target.stars} out of 5</AppText>
              ) : null}
              {data.target.description ? (
                <AppText>{data.target.description}</AppText>
              ) : null}
            </Card>
          ) : null}
          {data.evidence ? (
            <Card>
              <SectionHeader
                title="Reported message"
                description={showDate(data.evidence.createdAt)}
              />
              {data.evidence.quotation ? (
                <>
                  <AppText>
                    {data.evidence.quotation.price.currencyCode}{' '}
                    {data.evidence.quotation.price.amount}
                  </AppText>
                  <AppText>{data.evidence.quotation.summary}</AppText>
                  {data.evidence.quotation.validityNote ? (
                    <AppText>{data.evidence.quotation.validityNote}</AppText>
                  ) : null}
                </>
              ) : null}
              {data.evidence.body ? (
                <AppText>{data.evidence.body}</AppText>
              ) : null}
              {data.evidence.attachments.map((asset, index) => (
                <React.Fragment key={asset.assetId}>
                  <AppText variant="label">Attachment {index + 1}</AppText>
                  <MediaPreview
                    media={asset}
                    online={online}
                    loadTicket={(ref, signal) =>
                      adminApi.reportTicket(id, ref.assetId, signal)
                    }
                  />
                </React.Fragment>
              ))}
            </Card>
          ) : data.targetType === 'MESSAGE' ? (
            <Card>
              <SectionHeader title="Restricted evidence" />
              <AppText color="muted">
                {data.status === 'OPEN'
                  ? 'Start the review to open the reported message.'
                  : 'Reported message access closed with this case.'}
              </AppText>
            </Card>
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
                reload={() => {
                  query.refetch();
                }}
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
              <Card>
                <SectionHeader title="Case actions" />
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
                      variant="secondary"
                      onPress={() => setAction('DISMISS')}
                    />
                  </>
                )}
              </Card>
            )
          ) : null}
          {data.decision ? (
            <Card>
              <SectionHeader title="Saved decision" />
              <AppText>{data.decision}</AppText>
            </Card>
          ) : null}
          <AuditHistory items={data.audit} />
        </>
      )}
    </KeyboardForm>
  );
}

const styles = StyleSheet.create({
  reason: { minHeight: 120, textAlignVertical: 'top' },
  filters: { flexDirection: 'row', flexWrap: 'wrap' },
});
