import React, { useState } from 'react';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStack, CompanyTabs } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import { AppHeader, Card, SectionHeader } from '../../components/Surfaces';
import { ChatHeader } from '../inquiries/parts';
import { MediaPreview } from '../media/MediaPreview';
import { adminApi } from './api';
import {
  DecisionForm,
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
  const { data, query, online, blocked } = useAdminData(
    ['overview'],
    adminApi.overview,
  );
  return (
    <Screen bottomInset={false}>
      <AppHeader title="Administration" />
      {data ? (
        <Card feature>
          <AppText variant="label" color="featureMuted">
            Review workload
          </AppText>
          <AppText variant="display" color="onFeature">
            {data.pendingVerification.toLocaleString()} pending{' '}
            {data.pendingVerification === 1 ? 'verification' : 'verifications'}
          </AppText>
          <AppText color="featureMuted">
            {data.openReports.toLocaleString()}{' '}
            {data.openReports === 1 ? 'report awaits' : 'reports await'} a
            decision
          </AppText>
        </Card>
      ) : (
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
      )}
      <Button
        label="Verification queue"
        onPress={() => navigation.navigate('Verification')}
      />
      <Button
        label="Reported content"
        variant="secondary"
        onPress={() => navigation.navigate('Reports')}
      />
      <SectionHeader title="Platform records" />
      <Button
        label="Accounts and listings"
        variant="secondary"
        onPress={() => root.navigate('AdminRecords')}
      />
      <Button
        label="Service categories"
        variant="secondary"
        onPress={() => root.navigate('AdminRecords', { kind: 'CATEGORY' })}
      />
      {data ? (
        <Card>
          <SectionHeader title="Supported business types" />
          {data.supportedTypes.map(type => (
            <AppText key={type}>{formatStatus(type)}</AppText>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

export function VerificationQueue() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Queue
      title="verification queue"
      parts={['verification']}
      read={adminApi.verification}
      inTab
      header={
        <AppHeader title="Verification" eyebrow="Pending company submissions" />
      }
      render={item => (
        <Card>
          <StateBadge value={item.status} />
          <SectionHeader
            title={item.companyName ?? 'Company submission'}
            description={`Revision ${item.revision ?? '—'} · ${showDate(
              item.submittedAt,
            )}`}
          />
          <AppText>
            {item.documentCount}{' '}
            {item.documentCount === 1 ? 'document' : 'documents'}
          </AppText>
          <Button
            label="Review submission"
            variant="secondary"
            onPress={() =>
              navigation.navigate('AdminVerificationDetail', { id: item.id })
            }
          />
        </Card>
      )}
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
  const operation = useOperation();
  const [action, setAction] = useState<keyof typeof verificationActions>();
  const { query, data, online, blocked, saved } = useAdminData(
    ['verification-detail', id],
    signal => adminApi.submission(id, signal),
  );
  const profile = data?.profile;
  return (
    <KeyboardForm topInset>
      <ChatHeader title="Review submission" onBack={navigation.goBack} />
      {!data ? (
        <LoadPanel
          label="submission"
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
            <StateBadge value={data.status} />
            <SectionHeader
              title={data.companyName ?? 'Company submission'}
              description={`Revision ${data.revision ?? '—'} · ${showDate(
                data.submittedAt,
              )}`}
            />
            {data.reviewedAt ? (
              <AppText>Reviewed {showDate(data.reviewedAt)}</AppText>
            ) : null}
            {data.decisionNote ? <AppText>{data.decisionNote}</AppText> : null}
            {data.previousSubmissionId ? (
              <Button
                label="View previous revision"
                variant="secondary"
                onPress={() =>
                  navigation.push('AdminVerificationDetail', {
                    id: data.previousSubmissionId!,
                  })
                }
              />
            ) : null}
          </Card>
          {profile ? (
            <Card>
              <SectionHeader title="Submitted company" />
              <AppText>{profile.description}</AppText>
              <AppText>
                {profile.employeeCount}{' '}
                {profile.employeeCount === 1 ? 'employee' : 'employees'}
              </AppText>
              <AppText>{profile.address}</AppText>
              <AppText>
                {profile.contactEmail} · {profile.contactPhone}
              </AppText>
            </Card>
          ) : null}
          <Card>
            <SectionHeader title="Restricted documents" />
            {data.documents.length ? (
              data.documents.map((asset, index) => (
                <React.Fragment key={asset.assetId}>
                  <AppText variant="label">Document {index + 1}</AppText>
                  <MediaPreview
                    media={asset}
                    online={online}
                    loadTicket={(ref, signal) =>
                      adminApi.verificationTicket(id, ref.assetId, signal)
                    }
                  />
                </React.Fragment>
              ))
            ) : (
              <AppText color="muted">
                No evidence is available for this revision.
              </AppText>
            )}
          </Card>
          {data.status === 'PENDING_REVIEW' && data.revision ? (
            action ? (
              <DecisionForm
                key={action}
                label={verificationActions[action]}
                online={online}
                danger={action === 'REJECT'}
                operation={operation}
                reload={() => {
                  query.refetch();
                }}
                onCancel={() => {
                  setAction(undefined);
                  operation.clear();
                }}
                onSave={value => {
                  operation.run(
                    signal => adminApi.verify(id, action, value, signal),
                    result => {
                      saved(result);
                      setAction(undefined);
                    },
                  );
                }}
              />
            ) : (
              <Card>
                <SectionHeader title="Verification decision" />
                {Object.entries(verificationActions).map(([key, label]) => (
                  <Button
                    key={key}
                    label={label}
                    variant="secondary"
                    onPress={() =>
                      setAction(key as keyof typeof verificationActions)
                    }
                  />
                ))}
              </Card>
            )
          ) : null}
        </>
      )}
    </KeyboardForm>
  );
}
