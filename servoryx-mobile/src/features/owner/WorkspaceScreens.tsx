import React from 'react';
import { Alert, View, Pressable, useWindowDimensions } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  CompanyGroup,
  CompanyHero,
  CompanyRow,
} from '../../components/CompanySurfaces';
import {
  Building2Icon,
  DropletIcon,
  ListIcon,
  PlusIcon,
  MessageSquareIcon,
  PackageIcon,
  ShieldCheckIcon,
  UserPenIcon,
  UserRoundIcon,
  ZapIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../components/Screen';
import type { AppStack } from '../../app/navigation/types';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import {
  AppHeader,
  SectionHeader,
  StatusBadge,
} from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { PublicList } from '../discovery/parts';
import { OwnerCompanyIdentity } from './CompanyScreens';
import { businessType, type Business, type BusinessType } from './contracts';
import { businessForm } from './forms';
import type { OwnerStack } from './navigation';
import { BranchListRow } from './BranchProfile';
import { BranchHeader, ui } from './BranchUI';
import { Card } from '../../components/Surfaces';
import { ownerApi } from './ownerApi';
import { OwnerForm, OwnerIdentity, OwnerTitle } from './OwnerVisuals';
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
  const { space } = useAppTheme();
  const query = useCompany();
  const company = !query.error ? query.data : undefined;
  const verified = canOperate(company);
  const businesses = useBusinesses(verified);
  const online = useSession(state => state.online);
  return (
    <Screen bottomInset={false} style={{ gap: space[16] }}>
      <AppHeader title="Workspace" display />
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
        <CompanyHero>
          <AppText variant="title" color="onFeature">
            Start your company profile
          </AppText>
          <AppText color="featureMuted">
            Save a draft before submitting your verification documents.
          </AppText>
          <Button
            label="Create company profile"
            onPress={() => navigation.push('CompanyEdit')}
          />
        </CompanyHero>
      ) : null}
      {company ? (
        <>
          <OwnerCompanyIdentity company={company} />
          {verified ? (
            <Stack>
              <FetchState
                label="business profiles"
                pending={businesses.isPending}
                error={businesses.error}
                retry={() => {
                  businesses.refetch();
                }}
              />
              {!businesses.error && (
                <CompanyGroup title="Business profiles">
                  {businesses.items.map(item => (
                    <CompanyRow
                      key={item.id}
                      title={item.name}
                      detail={
                        typeLabel[item.type] +
                        (item.active
                          ? ' · Branches and shared catalogue'
                          : ' · Inactive')
                      }
                      icon={item.type === 'PLUMBING' ? DropletIcon : ZapIcon}
                      tone={
                        item.type === 'PLUMBING' ? 'plumbing' : 'electrical'
                      }
                      accessibilityLabel={'Open business ' + item.name}
                      onPress={() =>
                        navigation.push('Business', { businessId: item.id })
                      }
                    />
                  ))}
                </CompanyGroup>
              )}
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
          <CompanyGroup title="Company tools">
            {canEditCompany(company) ? (
              <CompanyRow
                title="Edit company profile"
                icon={UserPenIcon}
                onPress={() => navigation.push('CompanyEdit')}
              />
            ) : null}
            <CompanyRow
              title="Verification and history"
              icon={ShieldCheckIcon}
              onPress={() => navigation.push('Verification')}
            />
            {verified ? (
              <CompanyRow
                title="Manage team access"
                icon={UserRoundIcon}
                onPress={() => navigation.push('Managers')}
              />
            ) : null}
          </CompanyGroup>
          <Button
            label="Refresh company status"
            variant="ghost"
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
    (id ? query.data?.active : list.isSuccess && choices.length > 0)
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
      {id && query.data?.active === false ? (
        <UnavailableState
          title="Inactive business"
          message="You can view the business and its existing records from the workspace."
        />
      ) : null}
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
  const deletion = useOwnerWrite<void>();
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
  function confirmDeletion(business: Business) {
    Alert.alert(
      'Delete business?',
      `${business.name} and its branches, services and products will be hidden from customers. ` +
        'New inquiries will stop and existing conversations will stay available. ' +
        `This record still uses your ${typeLabel[business.type]} slot.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete business',
          style: 'destructive',
          onPress: () =>
            deletion.run(
              () => ownerApi.deactivateBusiness(business.id),
              () => {
                client.setQueryData<Business>(
                  [...ownerKey(account), 'business', business.id],
                  current => current && { ...current, active: false },
                );
                navigation.goBack();
              },
            ),
        },
      ],
      { cancelable: true },
    );
  }
  return (
    <OwnerForm
      actions={
        <Button
          label="Save business"
          disabled={!write.online || deletion.busy}
          loading={write.busy}
          onPress={() => {
            submit();
          }}
        />
      }
    >
      <OwnerTitle
        parent="Workspace"
        title={editing ? 'Edit business' : 'Create business'}
        back={navigation.goBack}
      />
      <OwnerIdentity
        title={companyName}
        detail="Company profile"
        icon={Building2Icon}
      />
      {!write.online ? <OfflineBanner /> : null}
      {editing ? (
        <CompanyGroup title="Business type">
          <CompanyRow
            title={typeLabel[editing.type]}
            icon={editing.type === 'PLUMBING' ? DropletIcon : ZapIcon}
          />
        </CompanyGroup>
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
      <Stack>
        <SectionHeader title="Business details" />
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
      </Stack>
      <SaveFeedback
        error={write.error}
        conflict="This business type already exists or the company status changed. Check the workspace."
      />
      {editing ? (
        <Stack>
          <Button
            label="Delete business"
            variant="destructive"
            disabled={!deletion.online || write.busy}
            loading={deletion.busy}
            onPress={() => confirmDeletion(editing)}
          />
          <SaveFeedback
            error={deletion.error}
            fallback="Could not delete this business. Try again."
          />
        </Stack>
      ) : null}
    </OwnerForm>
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
  const { space, sizes, colors } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const root = useNavigation<NavigationProp<AppStack>>();
  const business = useBusiness(id);
  const data = !business.error ? business.data : undefined;
  const branches = useOwnerPage(
    ['business', id, 'branches'],
    (cursor, signal) => ownerApi.branches(id, cursor, signal),
    !!data,
  );
  return (
    <View style={ui.flex}>
      <BranchHeader title="Business workspace" back={navigation.goBack} />
      <PublicList
        grouped
        insetHandled
        items={
          !branches.error || branches.isFetchNextPageError ? branches.items : []
        }
        identify={item => item.id}
        header={
          <Stack>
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
                <OwnerIdentity
                  title={data.name}
                  detail={companyName + ' · ' + typeLabel[data.type]}
                  icon={data.type === 'PLUMBING' ? DropletIcon : ZapIcon}
                >
                  <StatusBadge
                    label={
                      data.active ? 'Active business' : 'Inactive business'
                    }
                    tone={data.active ? 'success' : 'neutral'}
                  />
                  <AppText variant="meta" color="featureMuted">
                    {data.description}
                  </AppText>
                </OwnerIdentity>
                <SectionHeader title="Branches" />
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
        footer={
          data ? (
            <Stack>
              <PageControls query={branches} />
              {data.active ? (
                <Button
                  label="Add branch"
                  icon={PlusIcon}
                  variant="secondary"
                  onPress={() =>
                    navigation.push('BranchEdit', { businessId: id })
                  }
                />
              ) : null}
              <SectionHeader title="Business tools" />
              <Card
                style={[ui.line, ui.wrap, { padding: space[8], gap: space[0] }]}
              >
                {[
                  ...(data.active
                    ? [
                        {
                          name: 'Edit profile',
                          label: 'Edit business profile',
                          icon: UserPenIcon,
                          open: () =>
                            navigation.push('BusinessEdit', { businessId: id }),
                        },
                      ]
                    : []),
                  {
                    name: 'Catalogue',
                    label: 'Open service catalogue',
                    icon: ListIcon,
                    open: () =>
                      navigation.push('Catalogue', { businessId: id }),
                  },
                  {
                    name: 'Products',
                    label: 'Manage products',
                    icon: PackageIcon,
                    open: () =>
                      root.navigate('ManageShowcase', {
                        kind: 'products',
                        scope: 'BUSINESS',
                        targetId: id,
                      }),
                  },
                  {
                    name: 'Feedback',
                    label: 'View business feedback',
                    icon: MessageSquareIcon,
                    open: () =>
                      root.navigate('CompanyFeedback', {
                        scope: 'BUSINESS',
                        id,
                      }),
                  },
                ].map(({ icon: Icon, name, label, open }) => (
                  <Pressable
                    key={name}
                    onPress={open}
                    accessibilityLabel={label}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      ui.line,
                      {
                        gap: space[8],
                        width: width / fontScale < 340 ? '100%' : '50%',
                        minHeight: sizes.touch,
                        padding: space[8],
                        backgroundColor: pressed
                          ? colors.primarySoft
                          : colors.surface,
                      },
                    ]}
                  >
                    <Icon
                      accessible={false}
                      size={sizes.smallIcon}
                      color={colors.primary}
                    />
                    <AppText variant="meta" style={ui.bold}>
                      {name}
                    </AppText>
                  </Pressable>
                ))}
              </Card>
            </Stack>
          ) : undefined
        }
        render={({ item, index }) => (
          <BranchListRow
            branch={item}
            first={index === 0}
            last={index === branches.items.length - 1}
            open={() =>
              navigation.push('Branch', { businessId: id, branchId: item.id })
            }
          />
        )}
      />
    </View>
  );
}
