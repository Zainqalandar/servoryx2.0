import React, { useState } from 'react';
import { ShowcaseLink } from '../showcase/ShowcaseLink';
import { AnalyticsLink } from '../analytics/AnalyticsLink';
import { FeedbackLink } from '../reviews/ReviewLinks';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import type { CompanyTabs } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import { OfflineBanner, UnavailableState } from '../../components/States';
import {
  AppHeader,
  Card,
  SectionHeader,
  StatusBadge,
} from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { MediaUploader } from '../media/MediaUploader';
import { MediaPreview } from '../media/MediaPreview';
import type { MediaRef } from '../media/mediaApi';
import type { Company } from './contracts';
import { companyForm } from './forms';
import type { OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import { ownerKey, useBusinesses, useCompany, useOwnerScope } from './queries';
import {
  applyFieldErrors,
  canEditCompany,
  canOperate,
  FetchState,
  OwnerField,
  OwnerHeader,
  SaveFeedback,
  scopeLost,
  Stack,
  useOwnerWrite,
  verificationLabel,
} from './shared';

export function CompanyStatus({ company }: { company: Company }) {
  const status = company.verificationStatus;
  return (
    <Stack>
      <StatusBadge
        label={verificationLabel[status]}
        tone={
          status === 'VERIFIED'
            ? 'success'
            : status === 'REJECTED'
            ? 'danger'
            : 'warning'
        }
        verified={status === 'VERIFIED'}
      />
      {!company.active ? (
        <StatusBadge label="Inactive company" tone="danger" />
      ) : null}
    </Stack>
  );
}

export function OwnerOverview({
  navigation,
}: BottomTabScreenProps<CompanyTabs, 'Overview'>) {
  const query = useCompany();
  const company = !query.error ? query.data : undefined;
  const verified = canOperate(company);
  const businesses = useBusinesses(verified);
  const online = useSession(state => state.online);
  const canReview = !!company && company.verificationStatus !== 'DRAFT';
  const actions = !company
    ? 'Create company profile'
    : company.verificationStatus === 'DRAFT'
    ? 'Prepare verification'
    : company.verificationStatus === 'CORRECTION_REQUIRED'
    ? 'Review requested corrections'
    : verified
    ? 'Open business workspace'
    : 'View verification status';
  return (
    <Screen bottomInset={false}>
      <AppHeader title="Overview" />
      {!online && !query.isPending ? <OfflineBanner /> : null}
      <FetchState
        label="company status"
        pending={query.isPending}
        error={query.error}
        retry={() => {
          query.refetch();
        }}
      />
      {company !== undefined ? (
        <>
          <Card feature>
            <AppText variant="display" color="onFeature">
              {company?.name ?? 'Set up your company'}
            </AppText>
            <AppText color="featureMuted">
              {verified
                ? 'Manage your businesses, branches and services.'
                : company?.active === false
                ? 'Business tools are unavailable while this company is inactive.'
                : 'Complete company verification to unlock business tools.'}
            </AppText>
          </Card>
          {company ? <CompanyStatus company={company} /> : null}
          {verified && company ? (
            <ShowcaseLink
              manage
              label="Manage company portfolio"
              target={{
                kind: 'portfolio',
                scope: 'COMPANY',
                targetId: company.id,
              }}
            />
          ) : null}
          {company?.active ? (
            <AnalyticsLink target={{ scope: 'COMPANY', id: company.id }} label="View company analytics" />
          ) : null}
          {company?.active ? (
            <FeedbackLink
              target={{ scope: 'COMPANY', id: company.id }}
              label="View company feedback"
            />
          ) : null}
          <Card>
            <SectionHeader title="Setup checklist" />
            <AppText>{company ? '✓' : '○'} Company profile</AppText>
            <AppText>
              {canReview ? '✓' : '○'} Submit verification documents
            </AppText>
            <AppText>
              {company?.verificationStatus === 'VERIFIED' ? '✓' : '○'} Approved
              company verification
            </AppText>
            <AppText>
              {verified && businesses.isPending
                ? 'Checking business profile status…'
                : verified && businesses.isError
                ? 'Business profile status unavailable'
                : (businesses.items.length ? '✓' : '○') +
                  ' Create a business profile'}
            </AppText>
            {verified ? (
              <AppText color="muted">
                Open a business to set up branches, catalogue services and
                availability.
              </AppText>
            ) : null}
          </Card>
          {verified && businesses.isError ? (
            <FetchState
              label="business setup"
              error={businesses.error}
              retry={() => {
                businesses.refetch();
              }}
            />
          ) : null}
          <Button
            label={actions}
            onPress={() => {
              if (verified)
                navigation.navigate('Workspace', { screen: 'OwnerHome' });
              else if (company)
                navigation.navigate('Workspace', {
                  screen: 'Verification',
                  initial: false,
                });
              else
                navigation.navigate('Workspace', {
                  screen: 'CompanyEdit',
                  initial: false,
                });
            }}
          />
          <Button
            label="Refresh company status"
            variant="secondary"
            disabled={!online}
            loading={query.isFetching}
            onPress={() => {
              query.refetch();
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}

export function CompanyEditScreen({
  navigation,
}: NativeStackScreenProps<OwnerStack, 'CompanyEdit'>) {
  const query = useCompany();
  if (
    !scopeLost(query.error) &&
    query.data !== undefined &&
    (!query.data || canEditCompany(query.data))
  ) {
    // Keep the form mounted when a successful create hydrates the company query.
    return <CompanyEditor company={query.data} back={navigation.goBack} />;
  }
  return (
    <Screen bottomInset={false}>
      <OwnerHeader title="Company profile" back={navigation.goBack} />
      <FetchState
        label="company profile"
        pending={query.isPending}
        error={query.error}
        retry={() => {
          query.refetch();
        }}
      />
      {query.data && !query.error ? (
        <UnavailableState
          title="Profile editing unavailable"
          message="Company status or verification review currently prevents edits. See verification for details."
        />
      ) : null}
    </Screen>
  );
}

function CompanyEditor({
  company,
  back,
}: {
  company: Company | null;
  back: () => void;
}) {
  const [initial] = useState(company);
  const [logo, setLogo] = useState<MediaRef | null | undefined>();
  const [cover, setCover] = useState<MediaRef | null | undefined>();
  const [showImages, setShowImages] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const client = useQueryClient();
  const account = useOwnerScope();
  const write = useOwnerWrite<Company>();
  const form = useForm<z.infer<typeof companyForm>>({
    resolver: zodResolver(companyForm),
    defaultValues: {
      name: initial?.name ?? '',
      description: initial?.description ?? '',
      address: initial?.address ?? '',
      contactPhone: initial?.contactPhone ?? '',
      contactEmail: initial?.contactEmail ?? '',
      employeeCount: initial ? String(initial.employeeCount) : '',
    },
  });
  const submit = form.handleSubmit(values =>
    write.run(
      () =>
        ownerApi.saveCompany(
          {
            ...values,
            employeeCount: Number(values.employeeCount),
            logoAssetId: logo === undefined ? undefined : logo?.assetId ?? null,
            coverAssetId:
              cover === undefined ? undefined : cover?.assetId ?? null,
          },
          !!company,
        ),
      saved => {
        client.setQueryData([...ownerKey(account), 'company'], saved);
        back();
      },
      error =>
        applyFieldErrors(error, form.setError, {
          name: 'name',
          description: 'description',
          address: 'address',
          contactPhone: 'contactPhone',
          contactEmail: 'contactEmail',
          employeeCount: 'employeeCount',
        }),
    ),
  );
  return (
    <KeyboardForm bottomInset={false}>
      <OwnerHeader
        title={company ? 'Company profile' : 'Create company profile'}
        scope={company ? [company.name] : undefined}
        back={back}
      />
      {!write.online ? <OfflineBanner /> : null}
      {company ? <CompanyStatus company={company} /> : null}
      <OwnerField
        control={form.control}
        name="name"
        label="Company name"
        maxLength={160}
        editable={!write.busy}
      />
      <OwnerField
        control={form.control}
        name="description"
        label="Description"
        area
        maxLength={4000}
        editable={!write.busy}
      />
      <OwnerField
        control={form.control}
        name="contactEmail"
        label="Contact email"
        keyboardType="email-address"
        autoCapitalize="none"
        maxLength={254}
        editable={!write.busy}
      />
      <OwnerField
        control={form.control}
        name="contactPhone"
        label="Contact phone"
        keyboardType="phone-pad"
        maxLength={40}
        editable={!write.busy}
      />
      <OwnerField
        control={form.control}
        name="address"
        label="Address"
        maxLength={500}
        editable={!write.busy}
      />
      <OwnerField
        control={form.control}
        name="employeeCount"
        label="Employee count"
        keyboardType="number-pad"
        maxLength={7}
        editable={!write.busy}
      />
      <Button
        label={showImages ? 'Hide company images' : 'Logo and cover'}
        variant="secondary"
        onPress={() => setShowImages(value => !value)}
        accessibilityState={{ expanded: showImages }}
        disabled={write.busy}
      />
      <View style={showImages ? undefined : styles.hidden}>
        <Stack>
          <CompanyImage
            kind="logo"
            current={company?.logo}
            change={logo}
            set={setLogo}
            online={write.online && !write.busy}
            onBusyChange={setLogoBusy}
          />
          <CompanyImage
            kind="cover"
            current={company?.cover}
            change={cover}
            set={setCover}
            online={write.online && !write.busy}
            onBusyChange={setCoverBusy}
          />
        </Stack>
      </View>
      <SaveFeedback
        error={write.error}
        conflict="A company already exists or verification changed while you were editing. Check the latest company status."
      />
      <Button
        label={company ? 'Save company profile' : 'Create draft'}
        loading={write.busy}
        disabled={!write.online || logoBusy || coverBusy}
        onPress={() => {
          submit();
        }}
      />
    </KeyboardForm>
  );
}

function CompanyImage({
  kind,
  current,
  change,
  set,
  online,
  onBusyChange,
}: {
  kind: 'logo' | 'cover';
  current?: MediaRef | null;
  change?: MediaRef | null;
  set: (value: MediaRef | null | undefined) => void;
  online: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const title = kind === 'logo' ? 'Company logo' : 'Company cover';
  return (
    <Stack>
      {current && change === undefined ? (
        <>
          <AppText variant="label">{title}</AppText>
          <MediaPreview media={current} online={online} />
          <Button
            label={'Remove saved ' + kind}
            variant="secondary"
            disabled={!online}
            onPress={() => set(null)}
          />
        </>
      ) : null}
      {change === null ? (
        <Button
          label={'Keep saved ' + kind}
          variant="secondary"
          onPress={() => set(undefined)}
        />
      ) : null}
      <MediaUploader
        title={title}
        scope={{ purpose: kind === 'logo' ? 'COMPANY_LOGO' : 'COMPANY_COVER' }}
        online={online}
        onChange={value => set(value?.ref)}
        onBusyChange={onBusyChange}
      />
    </Stack>
  );
}

const styles = StyleSheet.create({ hidden: { display: 'none' } });
