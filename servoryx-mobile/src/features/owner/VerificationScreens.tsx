import React, { useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import {
  ClockIcon,
  FileIcon,
  InfoIcon,
  LockKeyholeIcon,
  MessageSquareIcon,
  UserPenIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { BottomActionBar, Screen } from '../../components/Screen';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import {
  Card,
  FilterChip,
  SectionHeader,
  StatusBadge,
} from '../../components/Surfaces';
import { requestKey } from '../../services/requestKey';
import { useSession } from '../../services/session';
import { PublicList } from '../discovery/parts';
import { MediaPreview } from '../media/MediaPreview';
import { MediaUploader } from '../media/MediaUploader';
import { listStagedMedia, type MediaRef } from '../media/mediaApi';
import { OwnerCompanyIdentity } from './CompanyScreens';
import type { Revision, RevisionDetail } from './contracts';
import type { OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import {
  OwnerForm,
  OwnerIdentity,
  OwnerNotice,
  OwnerTitle,
} from './OwnerVisuals';
import {
  ownerKey,
  useCompany,
  useOwnerPage,
  useOwnerScope,
  useRevision,
} from './queries';
import {
  canEditCompany,
  canSubmitCompany,
  FetchState,
  PageControls,
  SaveFeedback,
  Stack,
  useOwnerWrite,
  verificationLabel,
} from './shared';

const evidenceScope = { purpose: 'VERIFICATION_DOCUMENT' } as const;
const date = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const clock = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
const formatDate = (value: string) => {
  const instant = new Date(value);
  return date.format(instant) + ' · ' + clock.format(instant) + ' UTC';
};
const titleFor = (revision: Revision) =>
  revision.revision === null
    ? 'Earlier submission'
    : 'Revision ' + revision.revision;

export function VerificationScreen({
  navigation,
}: NativeStackScreenProps<OwnerStack, 'Verification'>) {
  const query = useCompany();
  const company = !query.error ? query.data : undefined;
  const history = useOwnerPage(['revisions'], ownerApi.revisions, !!company);
  const latest = history.items[0];
  const correcting = company?.verificationStatus === 'CORRECTION_REQUIRED';
  const correctionId =
    correcting && latest?.status === 'CORRECTION_REQUIRED' && latest.revision
      ? latest.id
      : undefined;
  const correction = useRevision(correctionId);
  const online = useSession(state => state.online);
  const { space } = useAppTheme();
  const pending = company?.verificationStatus === 'PENDING_REVIEW';
  const corrected =
    correcting && !correction.error ? correction.data : undefined;
  const header = (
    <>
      <OwnerTitle
        title="Verification"
        parent="Workspace"
        back={navigation.goBack}
      />
      {!online && !query.isPending ? <OfflineBanner /> : null}
      <FetchState
        label="company status"
        pending={query.isPending}
        error={query.error}
        retry={() => {
          query.refetch();
        }}
      />
      {company ? <OwnerCompanyIdentity company={company} /> : null}
      {corrected ? (
        <>
          <OwnerNotice
            title="Reviewer note"
            message={corrected.decisionNote ?? 'No note was recorded.'}
            tone="warning"
            icon={MessageSquareIcon}
          />
          {company && canEditCompany(company) ? (
            <CompanyGroup>
              <CompanyRow
                title="Edit company profile"
                icon={UserPenIcon}
                onPress={() => navigation.push('CompanyEdit')}
              />
            </CompanyGroup>
          ) : null}
        </>
      ) : null}
    </>
  );
  const historyLink = (
    <CompanyGroup>
      <CompanyRow
        title="Submission history"
        icon={ClockIcon}
        onPress={() => navigation.push('VerificationHistory')}
      />
    </CompanyGroup>
  );
  if (company && canSubmitCompany(company) && (!correcting || corrected)) {
    return (
      <EvidenceEditor
        key={company.id + (corrected?.id ?? '')}
        header={header}
        history={
          corrected ? (
            historyLink
          ) : (
            <Stack>
              <OwnerNotice
                title="Before you submit"
                message="Check your company profile and select the evidence you want reviewed."
                icon={InfoIcon}
              />
              {history.isSuccess && !latest ? (
                <SectionHeader
                  title="Submission history"
                  description="Your submitted revisions will appear here."
                />
              ) : (
                historyLink
              )}
            </Stack>
          )
        }
        previous={corrected}
        completed={id =>
          navigation.replace('VerificationDetail', { submissionId: id })
        }
      />
    );
  }
  const refresh = (
    <Button
      label="Refresh verification status"
      variant="secondary"
      disabled={!online}
      loading={query.isFetching || history.isRefetching}
      onPress={() => {
        query.refetch();
        if (company) history.refetch();
      }}
    />
  );
  const openRevision = () => {
    if (latest)
      navigation.push('VerificationDetail', { submissionId: latest.id });
  };
  return (
    <Screen
      bottomInset={false}
      style={{ gap: space[16] }}
      footer={
        company ? (
          <BottomActionBar bottomInset={false}>{refresh}</BottomActionBar>
        ) : undefined
      }
    >
      {header}
      {company === null ? (
        <UnavailableState
          title="Company profile required"
          message="Create a company draft before submitting verification evidence."
        />
      ) : null}
      {pending ? (
        <OwnerNotice
          title="Editing is locked"
          tone="warning"
          icon={LockKeyholeIcon}
          message="Your submitted profile and documents cannot be changed while this revision is under review."
        />
      ) : null}
      {company?.verificationStatus === 'REJECTED' ? (
        <UnavailableState
          title="Verification rejected"
          message="Open the latest revision to read the decision."
        />
      ) : null}
      {company ? (
        <>
          <FetchState
            label={correcting ? 'correction request' : 'submission history'}
            pending={
              history.isPending || (!!correctionId && correction.isPending)
            }
            error={history.error ?? correction.error}
            retry={() => {
              history.refetch();
              if (correctionId) correction.refetch();
            }}
          />
          {correcting && history.isSuccess && !correctionId ? (
            <UnavailableState
              title="Correction revision unavailable"
              message="Refresh verification status and open the recorded history."
            />
          ) : null}
          {latest && !history.error ? (
            <Stack>
              <CompanyGroup title="Latest submission">
                <CompanyRow
                  title={titleFor(latest)}
                  detail={'Submitted ' + formatDate(latest.submittedAt)}
                  icon={FileIcon}
                  accessibilityLabel="View latest revision"
                  onPress={openRevision}
                >
                  <RevisionStatus status={latest.status} />
                </CompanyRow>
              </CompanyGroup>
              {pending ? (
                <CompanyGroup>
                  <CompanyRow
                    title="View submitted evidence"
                    icon={LockKeyholeIcon}
                    onPress={openRevision}
                  />
                </CompanyGroup>
              ) : null}
            </Stack>
          ) : null}
          {pending ? (
            <OwnerNotice
              title="Business tools locked"
              icon={LockKeyholeIcon}
              message="Available after company verification is approved."
            />
          ) : null}
          {historyLink}
        </>
      ) : null}
    </Screen>
  );
}

function RevisionStatus({ status }: { status: Revision['status'] }) {
  return (
    <StatusBadge
      label={
        status === 'PENDING_REVIEW' ? 'Under review' : verificationLabel[status]
      }
      tone={
        status === 'APPROVED'
          ? 'success'
          : status === 'REJECTED'
          ? 'danger'
          : 'warning'
      }
    />
  );
}

function EvidenceEditor({
  header,
  history,
  previous,
  completed,
}: {
  header: React.ReactNode;
  history: React.ReactNode;
  previous?: RevisionDetail;
  completed: (id: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [current, setCurrent] = useState<string>();
  const [validation, setValidation] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const keys = useRef(new Map<string, string>());
  const write = useOwnerWrite<RevisionDetail>();
  const client = useQueryClient();
  const account = useOwnerScope();
  const path = ['staged', evidenceScope.purpose];
  const staged = useOwnerPage(path, (cursor, signal) =>
    listStagedMedia(evidenceScope, cursor, signal),
  );
  const stagedPageCount = staged.data?.pages.length ?? 0;
  const currentPage = Math.min(pageIndex, Math.max(0, stagedPageCount - 1));
  const documents = [
    ...(previous?.documents ?? []),
    ...(staged.data?.pages[currentPage]?.items.map(item => item.ref) ?? []),
  ].filter(
    (ref, index, all) =>
      index === all.findIndex(item => item.assetId === ref.assetId),
  );
  function toggle(id: string) {
    setValidation('');
    if (selected.includes(id))
      setSelected(currentIds => currentIds.filter(item => item !== id));
    else if (selected.length < 10)
      setSelected(currentIds =>
        currentIds.length < 10 && !currentIds.includes(id)
          ? [...currentIds, id]
          : currentIds,
      );
    else setValidation('Choose up to 10 documents.');
  }
  function submit() {
    if (transferBusy) return;
    if (!selected.length) {
      setValidation('Choose at least one document.');
      return;
    }
    const documentAssetIds = [...selected].sort();
    const signature = JSON.stringify([previous?.id, documentAssetIds]);
    const key = keys.current.get(signature) ?? requestKey();
    keys.current.set(signature, key);
    write.run(
      () =>
        ownerApi.submit({
          requestKey: key,
          previousSubmissionId: previous?.id,
          documentAssetIds,
        }),
      saved => {
        client.setQueryData(
          [...ownerKey(account), 'revision', saved.id],
          saved,
        );
        completed(saved.id);
      },
    );
  }
  return (
    <OwnerForm
      actions={
        <Button
          label={previous ? 'Submit corrected revision' : 'Submit for review'}
          loading={write.busy}
          disabled={!write.online || transferBusy}
          onPress={submit}
        />
      }
    >
      {header}
      <SectionHeader title="Verification evidence" />
      <FetchState
        label="staged files"
        pending={staged.isPending}
        error={staged.isFetchNextPageError ? undefined : staged.error}
        retry={() => {
          staged.refetch();
        }}
      />
      {documents.map((ref, index) => {
        const earlier = previous?.documents.some(
          item => item.assetId === ref.assetId,
        );
        return (
          <Card key={ref.assetId}>
            <SectionHeader
              title={'Document ' + (index + 1)}
              description={
                (earlier && previous
                  ? 'From ' + titleFor(previous)
                  : 'Staged') +
                ' · Private ' +
                (ref.resourceType === 'raw' ? 'PDF' : 'image')
              }
            />
            <FilterChip
              label={'Include document ' + (index + 1)}
              selected={selected.includes(ref.assetId)}
              disabled={write.busy}
              onPress={() => toggle(ref.assetId)}
            />
            {ref.assetId !== current ? (
              <MediaPreview media={ref} online={write.online} />
            ) : null}
          </Card>
        );
      })}
      <AppText variant="meta" color="muted" accessibilityLiveRegion="polite">
        {selected.length} of 10 documents selected
      </AppText>
      <MediaUploader
        title="Upload a document"
        scope={evidenceScope}
        compactTrigger
        allowAnother
        online={write.online && !write.busy}
        onBusyChange={setTransferBusy}
        onChange={(media, action) => {
          if (media) {
            const id = media.ref.assetId;
            setCurrent(id);
            setPageIndex(0);
            if (!selected.includes(id)) toggle(id);
          } else {
            if (action === 'discarded')
              setSelected(ids => ids.filter(id => id !== current));
            setCurrent(undefined);
          }
          client.invalidateQueries({
            queryKey: [...ownerKey(account), ...path],
          });
        }}
      />
      {currentPage > 0 ? (
        <Button
          label="Previous staged files"
          variant="secondary"
          onPress={() => setPageIndex(currentPage - 1)}
          disabled={write.busy}
        />
      ) : null}
      {currentPage + 1 < stagedPageCount ? (
        <Button
          label="Next staged files"
          variant="secondary"
          onPress={() => setPageIndex(currentPage + 1)}
          disabled={write.busy}
        />
      ) : null}
      {currentPage + 1 === stagedPageCount && staged.hasNextPage ? (
        <Button
          label={
            staged.isFetchNextPageError
              ? 'Retry staged files'
              : 'More staged files'
          }
          variant="secondary"
          loading={staged.isFetchingNextPage}
          disabled={!write.online || write.busy}
          onPress={() => {
            staged.fetchNextPage().then(result => {
              if ((result.data?.pages.length ?? 0) > stagedPageCount)
                setPageIndex(currentPage + 1);
            });
          }}
        />
      ) : null}
      {validation ? (
        <AppText color="danger" accessibilityRole="alert">
          {validation}
        </AppText>
      ) : null}
      <SaveFeedback
        error={write.error}
        conflict="Your verification state or evidence changed. Review the latest revision before retrying."
      />
      {history}
    </OwnerForm>
  );
}

export function VerificationHistoryScreen({
  navigation,
}: NativeStackScreenProps<OwnerStack, 'VerificationHistory'>) {
  const history = useOwnerPage(['revisions'], ownerApi.revisions);
  const company = useCompany();
  return (
    <PublicList
      bottomInset={false}
      items={history.items}
      identify={row => row.id}
      header={
        <Stack>
          <OwnerTitle
            title="Submission history"
            parent="Verification"
            back={navigation.goBack}
          />
          {company.data && !company.error ? (
            <OwnerIdentity
              title={company.data.name}
              detail="Past verification submissions"
              icon={ClockIcon}
            />
          ) : null}
        </Stack>
      }
      empty={
        <Stack>
          <FetchState
            label="verification history"
            pending={history.isPending}
            error={history.error}
            retry={() => {
              history.refetch();
            }}
          />
          {history.isSuccess ? (
            <EmptyState
              title="No submitted revisions"
              message="Submitted evidence and decisions will appear here."
            />
          ) : null}
        </Stack>
      }
      footer={<PageControls query={history} />}
      render={({ item }) => (
        <CompanyGroup>
          <CompanyRow
            title={titleFor(item)}
            detail={'Submitted ' + formatDate(item.submittedAt)}
            accessibilityHint={
              verificationLabel[item.status] +
              ' · ' +
              item.documentCount +
              (item.documentCount === 1 ? ' document' : ' documents')
            }
            icon={FileIcon}
            accessibilityLabel={'View ' + titleFor(item)}
            onPress={() =>
              navigation.push('VerificationDetail', { submissionId: item.id })
            }
          >
            <RevisionStatus status={item.status} />
          </CompanyRow>
        </CompanyGroup>
      )}
    />
  );
}

export function VerificationDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'VerificationDetail'>) {
  const query = useRevision(route.params.submissionId);
  const online = useSession(state => state.online);
  const { space } = useAppTheme();
  const row = !query.error ? query.data : undefined;
  return (
    <Screen bottomInset={false} style={{ gap: space[16] }}>
      <OwnerTitle
        title={row ? titleFor(row) : 'Verification revision'}
        parent="Submission history"
        back={navigation.goBack}
      />
      <FetchState
        label="submitted revision"
        pending={query.isPending}
        error={query.error}
        retry={() => {
          query.refetch();
        }}
      />
      {row ? (
        <>
          <OwnerIdentity
            title={row.companyName ?? 'Company submission'}
            icon={FileIcon}
            detail={'Submitted ' + formatDate(row.submittedAt)}
          >
            <RevisionStatus status={row.status} />
            {row.reviewedAt ? (
              <AppText color="featureMuted" variant="meta">
                Reviewed {formatDate(row.reviewedAt)}
              </AppText>
            ) : null}
          </OwnerIdentity>
          {row.decisionNote ? (
            <OwnerNotice
              title="Reviewer note"
              message={row.decisionNote}
              icon={MessageSquareIcon}
              tone={row.status === 'CORRECTION_REQUIRED' ? 'warning' : 'notice'}
            />
          ) : null}
          {row.profile ? (
            <Stack>
              <SectionHeader title="Submitted profile" />
              <Card style={{ padding: space[12], gap: space[4] }}>
                <AppText variant="label">{row.profile.name}</AppText>
                <AppText variant="meta">{row.profile.address}</AppText>
                <AppText variant="meta">{row.profile.contactEmail}</AppText>
                <AppText variant="meta">
                  {row.profile.contactPhone} · {row.profile.employeeCount}{' '}
                  {row.profile.employeeCount === 1 ? 'employee' : 'employees'}
                </AppText>
                <AppText variant="meta" color="muted">
                  {row.profile.description}
                </AppText>
              </Card>
            </Stack>
          ) : (
            <AppText color="muted">
              This earlier submission has no saved profile snapshot.
            </AppText>
          )}
          <SectionHeader title="Submitted evidence" />
          {row.documents.map((ref: MediaRef, index) => (
            <Card key={ref.assetId}>
              <SectionHeader
                title={'Document ' + (index + 1)}
                description={
                  'Private ' +
                  (ref.resourceType === 'raw' ? 'PDF' : 'image') +
                  ' · ' +
                  titleFor(row)
                }
              />
              <MediaPreview media={ref} online={online} />
            </Card>
          ))}
          {row.status === 'CORRECTION_REQUIRED' ? (
            <Button
              label="Review verification status"
              variant="secondary"
              onPress={() => navigation.navigate('Verification')}
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
