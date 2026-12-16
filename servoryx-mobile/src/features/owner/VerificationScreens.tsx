import React, { useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  CompanyFormSection,
  CompanyGroup,
  CompanyHero,
  CompanyRow,
} from '../../components/CompanySurfaces';
import {
  ClockIcon,
  FileIcon,
  MapPinIcon,
  MailIcon,
  PhoneIcon,
  UserRoundIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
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
  const { colors, space } = useAppTheme();
  return (
    <Screen bottomInset={false} style={{ gap: space[16] }}>
      <OwnerHeader title="Verification" back={navigation.goBack} inline />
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
          <CompanyHero>
            <AppText variant="title" color="onFeature">
              {company.name}
            </AppText>
            <CompanyStatus company={company} />
          </CompanyHero>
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
            <Card
              style={{
                backgroundColor: colors.warningSoft,
                padding: space[16],
              }}
            >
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
          <CompanyGroup>
            {latest ? (
              <CompanyRow
                title={titleFor(latest)}
                detail={
                  verificationLabel[latest.status] +
                  ' · ' +
                  formatDate(latest.submittedAt)
                }
                icon={FileIcon}
                accessibilityLabel="View latest revision"
                onPress={() =>
                  navigation.push('VerificationDetail', {
                    submissionId: latest.id,
                  })
                }
              />
            ) : null}
            <CompanyRow
              title="Submission history"
              icon={ClockIcon}
              onPress={() => navigation.push('VerificationHistory')}
            />
          </CompanyGroup>
          <Button
            label="Refresh verification status"
            variant="ghost"
            disabled={!online}
            loading={query.isFetching}
            onPress={() => {
              query.refetch();
              history.refetch();
            }}
          />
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
      <CompanyFormSection
        title="Verification evidence"
        description="Choose 1 to 10 private documents for this revision."
      >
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
        <AppText variant="meta" accessibilityLiveRegion="polite">
          {selected.length} of 10 selected
        </AppText>
      </CompanyFormSection>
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
      bottomInset={false}
      items={history.items}
      identify={row => row.id}
      header={
        <OwnerHeader
          title="Submission history"
          back={navigation.goBack}
          inline
        />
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
            detail={
              verificationLabel[item.status] +
              ' · ' +
              formatDate(item.submittedAt) +
              ' · ' +
              item.documentCount +
              (item.documentCount === 1 ? ' document' : ' documents')
            }
            icon={FileIcon}
            accessibilityLabel={'View ' + titleFor(item)}
            onPress={() =>
              navigation.push('VerificationDetail', { submissionId: item.id })
            }
          />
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
      <OwnerHeader
        title={row ? titleFor(row) : 'Verification revision'}
        scope={[row?.companyName ?? 'Company', 'Verification']}
        back={navigation.goBack}
        inline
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
          <Stack>
            <StatusBadge
              label={verificationLabel[row.status]}
              tone={
                row.status === 'APPROVED'
                  ? 'success'
                  : row.status === 'REJECTED'
                  ? 'danger'
                  : 'warning'
              }
            />
            <AppText color="muted" variant="meta">
              Submitted {formatDate(row.submittedAt)}
              {row.reviewedAt
                ? ' · Reviewed ' + formatDate(row.reviewedAt)
                : ''}
            </AppText>
          </Stack>
          {row.decisionNote ? (
            <CompanyFormSection title="Reviewer note">
              <AppText>{row.decisionNote}</AppText>
            </CompanyFormSection>
          ) : null}
          {row.profile ? (
            <CompanyGroup title="Submitted profile">
              <CompanyRow
                title={row.profile.name}
                detail={row.profile.description}
                icon={UserRoundIcon}
              />
              <CompanyRow
                title="Address"
                detail={row.profile.address}
                icon={MapPinIcon}
              />
              <CompanyRow
                title="Contact email"
                detail={row.profile.contactEmail}
                icon={MailIcon}
              />
              <CompanyRow
                title="Contact phone"
                detail={row.profile.contactPhone}
                icon={PhoneIcon}
              />
              <CompanyRow
                title="Employee count"
                detail={String(row.profile.employeeCount)}
                icon={UserRoundIcon}
              />
            </CompanyGroup>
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
