import React, { useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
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
import { CompanyStatus } from './CompanyScreens';
import type { Revision, RevisionDetail } from './contracts';
import type { OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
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
  OwnerHeader,
  PageControls,
  SaveFeedback,
  Stack,
  useOwnerWrite,
  verificationLabel,
} from './shared';

const evidenceScope = { purpose: 'VERIFICATION_DOCUMENT' } as const;
const formatDate = (value: string) => new Date(value).toLocaleDateString();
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
  return (
    <Screen bottomInset={false}>
      <OwnerHeader
        title="Verification"
        scope={company ? [company.name] : undefined}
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
      {company === null ? (
        <UnavailableState
          title="Company profile required"
          message="Create a company draft before submitting verification evidence."
        />
      ) : null}
      {company ? (
        <>
          <CompanyStatus company={company} />
          {company.verificationStatus === 'PENDING_REVIEW' ? (
            <UnavailableState
              title="Under review"
              message="Your submitted profile and evidence are locked until a reviewer records a decision."
            />
          ) : null}
          {company.verificationStatus === 'REJECTED' ? (
            <UnavailableState
              title="Verification rejected"
              message="Open the latest revision to read the decision."
            />
          ) : null}
          <Button
            label="Refresh verification status"
            variant="secondary"
            disabled={!online}
            loading={query.isFetching}
            onPress={() => {
              query.refetch();
              history.refetch();
            }}
          />
          {latest ? (
            <Card>
              <SectionHeader
                title={titleFor(latest)}
                description={'Submitted ' + formatDate(latest.submittedAt)}
              />
              <Button
                label="View latest revision"
                variant="secondary"
                onPress={() =>
                  navigation.push('VerificationDetail', {
                    submissionId: latest.id,
                  })
                }
              />
            </Card>
          ) : null}
          <Button
            label="Submission history"
            variant="secondary"
            onPress={() => navigation.push('VerificationHistory')}
          />
          {correcting || history.isError ? (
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
          ) : null}
          {correcting && history.isSuccess && !correctionId ? (
            <UnavailableState
              title="Correction revision unavailable"
              message="Refresh verification status and open the recorded history."
            />
          ) : null}
          {correcting && correction.data && !correction.error ? (
            <Card>
              <SectionHeader title="Reviewer note" />
              <AppText>
                {correction.data.decisionNote ?? 'No note was recorded.'}
              </AppText>
              {canEditCompany(company) ? (
                <Button
                  label="Edit company profile"
                  variant="secondary"
                  onPress={() => navigation.push('CompanyEdit')}
                />
              ) : null}
            </Card>
          ) : null}
          {canSubmitCompany(company) &&
          (!correcting || (correction.data && !correction.error)) ? (
            <EvidenceEditor
              key={company.id + (correcting ? correction.data?.id : '')}
              previous={correcting ? correction.data : undefined}
              completed={id =>
                navigation.replace('VerificationDetail', { submissionId: id })
              }
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function EvidenceEditor({
  previous,
  completed,
}: {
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
    <Stack>
      <SectionHeader
        title="Verification evidence"
        description="Choose 1 to 10 private documents for this revision."
      />
      <MediaUploader
        title="Verification document"
        scope={evidenceScope}
        allowAnother
        online={write.online && !write.busy}
        onBusyChange={setTransferBusy}
        onChange={media => {
          if (media) {
            const id = media.ref.assetId;
            setCurrent(id);
            setPageIndex(0);
            if (!selected.includes(id)) toggle(id);
          } else {
            setSelected(ids => ids.filter(id => id !== current));
            setCurrent(undefined);
          }
          client.invalidateQueries({
            queryKey: [...ownerKey(account), ...path],
          });
        }}
      />
      <FetchState
        label="staged files"
        pending={staged.isPending}
        error={staged.isFetchNextPageError ? undefined : staged.error}
        retry={() => {
          staged.refetch();
        }}
      />
      {documents.map((ref, index) => (
        <Card key={ref.assetId}>
          <AppText variant="label">
            {previous?.documents.some(item => item.assetId === ref.assetId)
              ? 'Previous evidence'
              : 'Staged evidence'}{' '}
            {index + 1}
          </AppText>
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
      ))}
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
      <AppText variant="meta" accessibilityLiveRegion="polite">
        {selected.length} of 10 selected
      </AppText>
      {validation ? (
        <AppText color="danger" accessibilityRole="alert">
          {validation}
        </AppText>
      ) : null}
      <SaveFeedback
        error={write.error}
        conflict="Your verification state or evidence changed. Review the latest revision before retrying."
      />
      <Button
        label={previous ? 'Submit corrected revision' : 'Submit for review'}
        loading={write.busy}
        disabled={!write.online || transferBusy}
        onPress={submit}
      />
    </Stack>
  );
}

export function VerificationHistoryScreen({
  navigation,
}: NativeStackScreenProps<OwnerStack, 'VerificationHistory'>) {
  const history = useOwnerPage(['revisions'], ownerApi.revisions);
  return (
    <PublicList
      items={history.items}
      identify={row => row.id}
      header={
        <OwnerHeader title="Submission history" back={navigation.goBack} />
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
        <Card>
          <AppText variant="subtitle">{titleFor(item)}</AppText>
          <StatusBadge label={verificationLabel[item.status]} />
          <AppText color="muted">
            {formatDate(item.submittedAt)} · {item.documentCount} documents
          </AppText>
          <Button
            label="View revision"
            accessibilityLabel={'View ' + titleFor(item)}
            variant="secondary"
            onPress={() =>
              navigation.push('VerificationDetail', { submissionId: item.id })
            }
          />
        </Card>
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
  const row = !query.error ? query.data : undefined;
  return (
    <Screen bottomInset={false}>
      <OwnerHeader
        title={row ? titleFor(row) : 'Verification revision'}
        scope={[row?.companyName ?? 'Company', 'Verification']}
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
          <StatusBadge label={verificationLabel[row.status]} />
          <AppText color="muted">
            Submitted {formatDate(row.submittedAt)}
            {row.reviewedAt ? ' · Reviewed ' + formatDate(row.reviewedAt) : ''}
          </AppText>
          {row.decisionNote ? (
            <Card>
              <SectionHeader title="Reviewer note" />
              <AppText>{row.decisionNote}</AppText>
            </Card>
          ) : null}
          {row.profile ? (
            <Card>
              <SectionHeader title="Submitted profile" />
              <AppText variant="subtitle">{row.profile.name}</AppText>
              <AppText>{row.profile.description}</AppText>
              <AppText>{row.profile.address}</AppText>
              <AppText>{row.profile.contactEmail}</AppText>
              <AppText>{row.profile.contactPhone}</AppText>
              <AppText>{row.profile.employeeCount} employees</AppText>
            </Card>
          ) : (
            <AppText color="muted">
              This earlier submission has no saved profile snapshot.
            </AppText>
          )}
          <SectionHeader title="Submitted evidence" />
          {row.documents.map((ref: MediaRef, index) => (
            <Card key={ref.assetId}>
              <AppText variant="label">Document {index + 1} · Private</AppText>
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
