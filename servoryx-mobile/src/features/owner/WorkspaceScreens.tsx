import React from 'react';
import { ShowcaseLink } from '../showcase/ShowcaseLink';
import { FeedbackLink } from '../reviews/ReviewLinks';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import {
  AppHeader,
  Card,
  SectionHeader,
  StatusBadge,
} from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { PublicList } from '../discovery/parts';
import { CompanyStatus } from './CompanyScreens';
import { businessType, type Business, type BusinessType } from './contracts';
import { businessForm } from './forms';
import type { OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import {
  ownerKey,
  useBusiness,
  useBusinesses,
  useCompany,
  useOwnerPage,
  useOwnerScope,
} from './queries';
import {
  applyFieldErrors,
  canEditCompany,
  canOperate,
  FetchState,
  OwnerField,
  OwnerHeader,
  OwnerChoice,
  PageControls,
  SaveFeedback,
  Stack,
  typeLabel,
  useOwnerWrite,
  VerifiedOperation,
} from './shared';

export function OwnerHomeScreen({
  navigation,
}: NativeStackScreenProps<OwnerStack, 'OwnerHome'>) {
  const query = useCompany();
  const company = !query.error ? query.data : undefined;
  const verified = canOperate(company);
  const businesses = useBusinesses(verified);
  const online = useSession(state => state.online);
  return (
    <Screen bottomInset={false}>
      <AppHeader title="Workspace" />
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
        <Card feature>
          <AppText variant="display" color="onFeature">
            Start your company profile
          </AppText>
          <AppText color="featureMuted">
            Save a draft before submitting your verification documents.
          </AppText>
          <Button
            label="Create company profile"
            onPress={() => navigation.push('CompanyEdit')}
          />
        </Card>
      ) : null}
      {company ? (
        <>
          <Card>
            <SectionHeader title={company.name} description="Company scope" />
            <CompanyStatus company={company} />
            <AppText color="muted">{company.employeeCount} employees</AppText>
            {canEditCompany(company) ? (
              <Button
                label="Edit company profile"
                variant="secondary"
                onPress={() => navigation.push('CompanyEdit')}
              />
            ) : null}
            <Button
              label="Verification and history"
              variant="secondary"
              onPress={() => navigation.push('Verification')}
            />
          </Card>
          {verified ? (
            <Stack>
              <Button
                label="Manage team access"
                variant="secondary"
                onPress={() => navigation.push('Managers')}
              />
              <SectionHeader
                title="Business profiles"
                description="Choose a business to manage its branches and shared catalogue."
              />
              <FetchState
                label="business profiles"
                pending={businesses.isPending}
                error={businesses.error}
                retry={() => {
                  businesses.refetch();
                }}
              />
              {!businesses.error &&
                businesses.items.map(item => (
                  <Card key={item.id}>
                    <AppText variant="subtitle">{item.name}</AppText>
                    <StatusBadge
                      label={
                        item.active
                          ? typeLabel[item.type]
                          : typeLabel[item.type] + ' · Inactive'
                      }
                    />
                    <Button
                      label="Open business"
                      accessibilityLabel={'Open business ' + item.name}
                      variant="secondary"
                      onPress={() =>
                        navigation.push('Business', { businessId: item.id })
                      }
                    />
                  </Card>
                ))}
              {businesses.isSuccess && businesses.items.length < 2 ? (
                <Button
                  label="Create business"
                  onPress={() => navigation.push('BusinessEdit')}
                />
              ) : null}
              <PageControls query={businesses} />
            </Stack>
          ) : (
            <UnavailableState
              title="Business tools locked"
              message={
                company.active
                  ? 'An approved company is required to create businesses, branches and catalogue services.'
                  : 'This company is inactive.'
              }
            />
          )}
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

export function BusinessEditScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'BusinessEdit'>) {
  return (
    <VerifiedOperation title="Business profile" back={navigation.goBack}>
      {company => (
        <BusinessEdit
          companyName={company.name}
          id={route.params?.businessId}
          navigation={navigation}
        />
      )}
    </VerifiedOperation>
  );
}

function BusinessEdit({
  companyName,
  id,
  navigation,
}: {
  companyName: string;
  id?: string;
  navigation: NativeStackScreenProps<OwnerStack, 'BusinessEdit'>['navigation'];
}) {
  const query = useBusiness(id);
  const list = useBusinesses(!id);
  const active = id ? query : list;
  const choices = businessType.options.filter(
    type => !list.items.some(value => value.type === type),
  );
  if (
    !active.error &&
    (id ? query.data : list.isSuccess && choices.length > 0)
  ) {
    return (
      <BusinessForm
        key={id ?? 'new'}
        editing={query.data}
        available={choices}
        companyName={companyName}
        navigation={navigation}
      />
    );
  }
  return (
    <Screen bottomInset={false}>
      <OwnerHeader
        title="Business profile"
        scope={[companyName]}
        back={navigation.goBack}
      />
      <FetchState
        label="business profiles"
        pending={active.isPending}
        error={active.error}
        retry={() => {
          active.refetch();
        }}
      />
      {!id && list.isSuccess && !choices.length ? (
        <UnavailableState
          title="Both business types are set up"
          message="Open an existing Plumbing or Electrical business to make changes."
        />
      ) : null}
    </Screen>
  );
}

function BusinessForm({
  editing,
  available,
  companyName,
  navigation,
}: {
  editing?: Business;
  available: BusinessType[];
  companyName: string;
  navigation: NativeStackScreenProps<OwnerStack, 'BusinessEdit'>['navigation'];
}) {
  const write = useOwnerWrite<Business>();
  const client = useQueryClient();
  const account = useOwnerScope();
  const form = useForm<z.infer<typeof businessForm>>({
    resolver: zodResolver(businessForm),
    defaultValues: {
      name: editing?.name ?? '',
      description: editing?.description ?? '',
      type: editing?.type ?? available[0] ?? 'PLUMBING',
    },
  });
  const submit = form.handleSubmit(values =>
    write.run(
      () => ownerApi.saveBusiness(values, editing?.id),
      saved => {
        client.setQueryData(
          [...ownerKey(account), 'business', saved.id],
          saved,
        );
        if (editing) navigation.goBack();
        else navigation.replace('Business', { businessId: saved.id });
      },
      error =>
        applyFieldErrors(error, form.setError, {
          name: 'name',
          description: 'description',
          type: 'type',
        }),
    ),
  );
  return (
    <KeyboardForm bottomInset={false}>
      <OwnerHeader
        title={editing ? 'Edit business' : 'Create business'}
        scope={[companyName, ...(editing ? [editing.name] : [])]}
        back={navigation.goBack}
      />
      {!write.online ? <OfflineBanner /> : null}
      {editing ? (
        <StatusBadge label={typeLabel[editing.type]} />
      ) : (
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <OwnerChoice
              label="Business type"
              value={field.value}
              disabled={write.busy}
              options={available.map(value => ({
                value,
                label: typeLabel[value],
              }))}
              onChange={field.onChange}
            />
          )}
        />
      )}
      <OwnerField
        control={form.control}
        name="name"
        label="Business name"
        maxLength={160}
        editable={!write.busy}
      />
      <OwnerField
        control={form.control}
        name="description"
        label="Business description"
        area
        maxLength={4000}
        editable={!write.busy}
      />
      <SaveFeedback
        error={write.error}
        conflict="This business type already exists or the company status changed. Check the workspace."
      />
      <Button
        label="Save business"
        disabled={!write.online}
        loading={write.busy}
        onPress={() => {
          submit();
        }}
      />
    </KeyboardForm>
  );
}

export function BusinessScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'Business'>) {
  return (
    <VerifiedOperation title="Business workspace" back={navigation.goBack}>
      {company => (
        <BusinessTools
          companyName={company.name}
          navigation={navigation}
          id={route.params.businessId}
        />
      )}
    </VerifiedOperation>
  );
}

function BusinessTools({
  id,
  navigation,
  companyName,
}: {
  id: string;
  companyName: string;
  navigation: NativeStackScreenProps<OwnerStack, 'Business'>['navigation'];
}) {
  const business = useBusiness(id);
  const data = !business.error ? business.data : undefined;
  const branches = useOwnerPage(
    ['business', id, 'branches'],
    (cursor, signal) => ownerApi.branches(id, cursor, signal),
    !!data,
  );
  return (
    <PublicList
      items={
        !branches.error || branches.isFetchNextPageError ? branches.items : []
      }
      identify={item => item.id}
      header={
        <Stack>
          <OwnerHeader
            title={data?.name ?? 'Business workspace'}
            scope={[companyName, ...(data ? [typeLabel[data.type]] : [])]}
            back={navigation.goBack}
          />
          <FetchState
            label="business profile"
            pending={business.isPending}
            error={business.error}
            retry={() => {
              business.refetch();
            }}
          />
          {data ? (
            <>
              <Card>
                <StatusBadge
                  label={data.active ? 'Active business' : 'Inactive business'}
                />
                <AppText>{data.description}</AppText>
                {data.active ? (
                  <Button
                    label="Edit business profile"
                    variant="secondary"
                    onPress={() =>
                      navigation.push('BusinessEdit', { businessId: id })
                    }
                  />
                ) : null}
              </Card>
              <ShowcaseLink
                manage
                label="Manage products"
                target={{ kind: 'products', scope: 'BUSINESS', targetId: id }}
              />
              <ShowcaseLink
                manage
                label="Manage business portfolio"
                target={{ kind: 'portfolio', scope: 'BUSINESS', targetId: id }}
              />
              <FeedbackLink
                target={{ scope: 'BUSINESS', id }}
                label="View business feedback"
              />
              <Button
                label="Open service catalogue"
                variant="secondary"
                onPress={() => navigation.push('Catalogue', { businessId: id })}
              />
              <SectionHeader title="Branches" />
              {data.active ? (
                <Button
                  label="Add branch"
                  onPress={() =>
                    navigation.push('BranchEdit', { businessId: id })
                  }
                />
              ) : null}
            </>
          ) : null}
        </Stack>
      }
      empty={
        data ? (
          <Stack>
            <FetchState
              label="branches"
              pending={branches.isPending}
              error={branches.error}
              retry={() => {
                branches.refetch();
              }}
            />
            {branches.isSuccess ? (
              <EmptyState
                title="No branches yet"
                message="Add a branch with a location, coverage and working hours."
              />
            ) : null}
          </Stack>
        ) : undefined
      }
      footer={data ? <PageControls query={branches} /> : undefined}
      render={({ item }) => (
        <Card>
          <AppText variant="subtitle">{item.name}</AppText>
          <AppText color="muted">
            {item.city}, {item.countryCode} · {item.priceCurrencyCode}
          </AppText>
          <StatusBadge
            label={item.active ? 'Active' : 'Inactive'}
            tone={item.active ? 'success' : 'neutral'}
          />
          <Button
            label="Open branch"
            accessibilityLabel={'Open branch ' + item.name}
            variant="secondary"
            onPress={() =>
              navigation.push('Branch', { businessId: id, branchId: item.id })
            }
          />
        </Card>
      )}
    />
  );
}
