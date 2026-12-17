import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import type { AppStack, CompanyTabs } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import {
  Building2Icon,
  CheckIcon,
  ClockIcon,
  ChartColumnIcon,
  LayersIcon,
  ImageIcon,
  MessageSquareIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../components/Screen';
import { OfflineBanner, UnavailableState } from '../../components/States';
import {
  AppHeader,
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
import { OwnerForm, OwnerIdentity, OwnerTitle } from './OwnerVisuals';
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
            : status === 'DRAFT'
            ? 'neutral'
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

export function OwnerCompanyIdentity({
  company,
  children,
  showAddress = true,
}: React.PropsWithChildren<{
  company: Company;
  showAddress?: boolean;
}>) {
  return (
    <OwnerIdentity
      title={company.name}
      detail={showAddress ? company.address : undefined}
      icon={Building2Icon}
    >
      <CompanyStatus company={company} />
      {children}
    </OwnerIdentity>
  );
}

export function OwnerOverview({
  navigation,
}: BottomTabScreenProps<CompanyTabs, 'Overview'>) {
  const root = useNavigation<NavigationProp<AppStack>>();
  const { space } = useAppTheme();
  const query = useCompany();
  const company = !query.error ? query.data : undefined;
  const verified = canOperate(company);
  const businesses = useBusinesses(verified);
  const online = useSession(state => state.online);
  const status = company?.verificationStatus;
  const action = !company
    ? 'Create company profile'
    : status === 'DRAFT'
    ? 'Prepare verification'
    : status === 'CORRECTION_REQUIRED'
    ? 'Review requested corrections'
    : verified
    ? 'Open workspace'
    : 'View verification status';
  const checklist = [
    { title: 'Company profile', complete: !!company },
    ...(status === 'VERIFIED'
      ? []
      : [
          {
            title: 'Submit verification documents',
            complete: !!company && status !== 'DRAFT',
          },
        ]),
    { title: 'Company verification', complete: status === 'VERIFIED' },
    {
      title: 'Business profile',
      complete: businesses.items.length > 0,
      detail:
        verified && businesses.isPending
          ? 'Checking business profile status…'
          : verified && businesses.isError
          ? 'Status unavailable'
          : undefined,
    },
  ];
  const openWork = () => {
    if (verified) navigation.navigate('Workspace', { screen: 'OwnerHome' });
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
  };
  const next = (
    <>
      {!verified ? (
        <AppText variant="meta" color="featureMuted">
          {company?.active === false
            ? 'Business tools are unavailable while this company is inactive.'
            : 'Complete company verification to unlock business tools.'}
        </AppText>
      ) : null}
      <Button label={action} variant="secondary" onPress={openWork} />
    </>
  );
  return (
    <Screen bottomInset={false} style={{ gap: space[16] }}>
      <AppHeader title="Overview" display />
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
          {company ? (
            <OwnerCompanyIdentity company={company}>
              {next}
            </OwnerCompanyIdentity>
          ) : (
            <OwnerIdentity title="Set up your company" icon={Building2Icon}>
              {next}
            </OwnerIdentity>
          )}
          {company?.active ? (
            <CompanyGroup title="Company tools">
              <CompanyRow
                title="Company analytics"
                icon={ChartColumnIcon}
                onPress={() =>
                  root.navigate('Analytics', {
                    scope: 'COMPANY',
                    id: company.id,
                  })
                }
              />
              <CompanyRow
                title="Company feedback"
                icon={MessageSquareIcon}
                onPress={() =>
                  root.navigate('CompanyFeedback', {
                    scope: 'COMPANY',
                    id: company.id,
                  })
                }
              />
              {verified ? (
                <CompanyRow
                  title="Company portfolio"
                  icon={LayersIcon}
                  onPress={() =>
                    root.navigate('ManageShowcase', {
                      kind: 'portfolio',
                      scope: 'COMPANY',
                      targetId: company.id,
                    })
                  }
                />
              ) : null}
            </CompanyGroup>
          ) : null}
          <CompanyGroup title="Setup checklist">
            {checklist.map(({ title, complete, detail }) => (
              <CompanyRow
                key={title}
                title={title}
                detail={detail ?? (complete ? 'Complete' : 'Not completed')}
                icon={complete ? CheckIcon : ClockIcon}
                tone={complete ? 'success' : 'muted'}
              />
            ))}
          </CompanyGroup>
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
      <OwnerHeader title="Company profile" back={navigation.goBack} inline />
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
  const { space, typography } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const lineHeight = typography.body.lineHeight * fontScale;
  const fieldPadding = space[12] * 2;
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
    <OwnerForm
      actions={
        <Button
          label={company ? 'Save company profile' : 'Create draft'}
          loading={write.busy}
          disabled={!write.online || logoBusy || coverBusy}
          onPress={() => {
            submit();
          }}
        />
      }
    >
      <OwnerTitle
        parent="Workspace"
        title={company ? 'Edit company profile' : 'Create company profile'}
        back={back}
      />
      {!write.online ? <OfflineBanner /> : null}
      {company ? (
        <OwnerCompanyIdentity company={company} showAddress={false} />
      ) : null}
      <Stack>
        <SectionHeader title="Company details" />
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
          style={{
            minHeight: Math.max(
              space[40] + space[20],
              lineHeight + fieldPadding,
            ),
            maxHeight: Math.max(space[40] * 3, lineHeight * 4 + fieldPadding),
          }}
          maxLength={4000}
          editable={!write.busy}
        />
      </Stack>
      <Stack>
        <SectionHeader title="Contact information" />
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
          multiline
          style={{
            maxHeight: Math.max(space[40] * 2, lineHeight * 2 + fieldPadding),
          }}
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
      </Stack>
      <CompanyGroup>
        <CompanyRow
          title={showImages ? 'Hide company images' : 'Logo and cover'}
          icon={ImageIcon}
          expanded={showImages}
          onPress={() => setShowImages(value => !value)}
        />
      </CompanyGroup>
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
    </OwnerForm>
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
  const [expanded, setExpanded] = useState(false);
  const title = kind === 'logo' ? 'Company logo' : 'Company cover';
  return (
    <Stack>
      <CompanyGroup>
        <CompanyRow
          title={title}
          icon={kind === 'logo' ? ImageIcon : LayersIcon}
          detail={
            change
              ? 'Staged replacement'
              : change === null
              ? 'Removal not saved'
              : current
              ? 'Saved image'
              : undefined
          }
          action={expanded ? 'Hide' : 'Upload'}
          expanded={expanded}
          onPress={() => setExpanded(value => !value)}
        />
      </CompanyGroup>
      <View style={expanded ? undefined : styles.hidden}>
        <Stack>
          {current && change === undefined ? (
            <>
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
            scope={{
              purpose: kind === 'logo' ? 'COMPANY_LOGO' : 'COMPANY_COVER',
            }}
            online={online}
            onChange={value => set(value?.ref)}
            onBusyChange={onBusyChange}
          />
        </Stack>
      </View>
    </Stack>
  );
}

const styles = StyleSheet.create({ hidden: { display: 'none' } });
