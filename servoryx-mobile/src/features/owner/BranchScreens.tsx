import React, { useState } from 'react';
import { ShowcaseLink } from '../showcase/ShowcaseLink';
import { FeedbackLink } from '../reviews/ReviewLinks';
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import { OfflineBanner, UnavailableState } from '../../components/States';
import { Card, SectionHeader, StatusBadge } from '../../components/Surfaces';
import type { Branch } from './contracts';
import { currency } from './contracts';
import { branchForm, splitAreas, weekdayNames } from './forms';
import type { OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import { useBranch, useBusiness, useOwnerPage } from './queries';
import { BranchMapPin } from './BranchMapPin';
import {
  applyFieldErrors,
  ConfirmDeactivate,
  FetchState,
  OwnerField,
  OwnerHeader,
  OwnerChoice,
  OwnerToggle,
  PageControls,
  SaveFeedback,
  Stack,
  useOwnerWrite,
  useOperations,
  VerifiedOperation,
  priceLabel,
} from './shared';

const currencies = currency.options.map(value => ({ value, label: value }));
type BranchFields = z.infer<typeof branchForm>;
type BranchNavigation = NativeStackNavigationProp<OwnerStack>;

export function BranchEditScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'BranchEdit'>) {
  return (
    <VerifiedOperation title="Branch profile" back={navigation.goBack}>
      {company => (
        <BranchContent
          {...route.params}
          companyName={company.name}
          navigation={navigation}
          edit
        />
      )}
    </VerifiedOperation>
  );
}

export function BranchScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'Branch'>) {
  return (
    <VerifiedOperation title="Branch" back={navigation.goBack}>
      {company => (
        <BranchContent
          {...route.params}
          companyName={company.name}
          navigation={navigation}
        />
      )}
    </VerifiedOperation>
  );
}

function BranchContent({
  companyName,
  businessId,
  branchId,
  navigation,
  edit,
}: {
  companyName: string;
  businessId: string;
  branchId?: string;
  navigation: BranchNavigation;
  edit?: boolean;
}) {
  const business = useBusiness(businessId);
  const branch = useBranch(businessId, branchId);
  const error = business.error ?? branch.error;
  const pending = business.isPending || (!!branchId && branch.isPending);
  const scope = [
    companyName,
    ...(business.data ? [business.data.name] : []),
    ...(branch.data ? [branch.data.name] : []),
  ];
  const locked =
    edit && (!business.data?.active || branch.data?.active === false);
  if (
    !pending &&
    !error &&
    business.data &&
    (!branchId || branch.data) &&
    !locked
  ) {
    if (edit)
      return (
        <BranchEditor
          key={branchId ?? businessId}
          businessId={businessId}
          branch={branch.data}
          scope={scope}
          back={navigation.goBack}
          onSaved={saved => {
            if (branchId) navigation.goBack();
            else
              navigation.replace('Branch', { businessId, branchId: saved.id });
          }}
        />
      );
    if (branch.data)
      return (
        <BranchDetails
          branch={branch.data}
          businessActive={business.data.active}
          scope={scope}
          navigation={navigation}
        />
      );
  }
  return (
    <Screen bottomInset={false}>
      <OwnerHeader
        title="Branch profile"
        scope={scope}
        back={navigation.goBack}
      />
      <FetchState
        label="branch scope"
        pending={pending}
        error={error}
        retry={() => {
          business.refetch();
          if (branchId) branch.refetch();
        }}
      />
      {!pending && !error && locked ? (
        <UnavailableState
          title="Branch editing unavailable"
          message="An active business and branch are required."
        />
      ) : null}
    </Screen>
  );
}

export function BranchEditor({
  businessId,
  branch,
  scope,
  back,
  onSaved,
}: {
  businessId: string;
  branch?: Branch;
  scope: string[];
  back: () => void;
  onSaved: (branch: Branch) => void;
}) {
  const write = useOwnerWrite<Branch>();
  const client = useQueryClient();
  const { key, api } = useOperations();
  const [day, setDay] = useState('0');
  const form = useForm<BranchFields>({
    resolver: zodResolver(branchForm),
    defaultValues: {
      name: branch?.name ?? '',
      address: branch?.address ?? '',
      contactPhone: branch?.contactPhone ?? '',
      countryCode: branch?.countryCode ?? 'PK',
      city: branch?.city ?? '',
      serviceAreas: branch?.serviceAreas.join('\n') ?? '',
      latitude: branch ? String(branch.location.latitude) : '',
      longitude: branch ? String(branch.location.longitude) : '',
      timezone: branch?.timezone ?? 'Asia/Karachi',
      priceCurrencyCode: branch?.priceCurrencyCode ?? 'PKR',
      workingHours:
        branch?.workingHours ??
        weekdayNames.map((_, weekday) => ({ weekday, intervals: [] })),
    },
  });
  const [lat, lng] = useWatch({
    control: form.control,
    name: ['latitude', 'longitude'],
  });
  const pin =
    lat.trim() &&
    lng.trim() &&
    Math.abs(Number(lat)) <= 90 &&
    Math.abs(Number(lng)) <= 180
      ? { latitude: Number(lat), longitude: Number(lng) }
      : undefined;
  const submit = form.handleSubmit(
    ({ latitude, longitude, serviceAreas, ...values }) =>
      write.run(
        () =>
          api.saveBranch(
            businessId,
            {
              ...values,
              countryCode: values.countryCode.toUpperCase(),
              serviceAreas: splitAreas(serviceAreas),
              location: {
                latitude: Number(latitude),
                longitude: Number(longitude),
              },
            },
            branch?.id,
          ),
        saved => {
          client.setQueryData(
            [...key, 'business', businessId, 'branch', saved.id],
            saved,
          );
          onSaved(saved);
        },
        error =>
          applyFieldErrors(error, form.setError, {
            name: 'name',
            address: 'address',
            contactPhone: 'contactPhone',
            countryCode: 'countryCode',
            city: 'city',
            serviceAreas: 'serviceAreas',
            'location.latitude': 'latitude',
            'location.longitude': 'longitude',
            timezone: 'timezone',
            priceCurrencyCode: 'priceCurrencyCode',
            workingHours: 'workingHours',
          }),
      ),
    errors => {
      const schedule = errors.workingHours;
      if (Array.isArray(schedule)) {
        const first = schedule.findIndex(Boolean);
        if (first >= 0) setDay(String(first));
      }
    },
  );
  return (
    <KeyboardForm bottomInset={false}>
      <OwnerHeader
        title={branch ? 'Edit branch' : 'Add branch'}
        scope={scope}
        back={back}
      />
      {!write.online ? <OfflineBanner /> : null}
      <Stack>
        <SectionHeader title="Branch details" />
        <OwnerField
          name="name"
          label="Branch name"
          control={form.control}
          maxLength={160}
          editable={!write.busy}
        />
        <OwnerField
          name="address"
          label="Address"
          control={form.control}
          maxLength={500}
          editable={!write.busy}
        />
        <OwnerField
          name="contactPhone"
          label="Contact phone"
          keyboardType="phone-pad"
          control={form.control}
          maxLength={40}
          editable={!write.busy}
        />
      </Stack>
      <Card>
        <SectionHeader title="Location and cover area" />
        <OwnerField
          name="countryCode"
          label="Country code"
          control={form.control}
          maxLength={2}
          autoCapitalize="characters"
          editable={!write.busy}
        />
        <OwnerField
          name="city"
          label="City"
          control={form.control}
          maxLength={120}
          editable={!write.busy}
        />
        <OwnerField
          name="serviceAreas"
          label="Coverage areas"
          hint="Separate areas with commas or line breaks."
          control={form.control}
          area
          maxLength={6200}
          editable={!write.busy}
        />
        <SectionHeader title="Map pin" />
        <OwnerField
          name="latitude"
          label="Latitude"
          control={form.control}
          keyboardType="numbers-and-punctuation"
          editable={!write.busy}
        />
        <OwnerField
          name="longitude"
          label="Longitude"
          control={form.control}
          keyboardType="numbers-and-punctuation"
          editable={!write.busy}
        />
        <BranchMapPin
          location={pin}
          disabled={write.busy}
          online={write.online}
          onChange={point => {
            form.setValue('latitude', String(point.latitude), {
              shouldValidate: true,
              shouldDirty: true,
            });
            form.setValue('longitude', String(point.longitude), {
              shouldValidate: true,
              shouldDirty: true,
            });
          }}
        />
      </Card>
      <Card>
        <SectionHeader
          title="Local working hours"
          description="A day without an interval is closed. Overnight intervals close on the following day."
        />
        <OwnerField
          name="timezone"
          label="Timezone"
          hint="Use an IANA timezone such as Asia/Karachi or UTC."
          control={form.control}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={100}
          editable={!write.busy}
        />
        <OwnerChoice
          label="Day"
          value={day}
          onChange={setDay}
          disabled={write.busy}
          options={weekdayNames.map((label, index) => ({
            value: String(index),
            label,
          }))}
        />
        <DayIntervals
          key={day}
          day={Number(day)}
          control={form.control}
          disabled={write.busy}
        />
        {form.formState.errors.workingHours ? (
          <AppText color="danger" accessibilityRole="alert">
            {form.formState.errors.workingHours.message ??
              'Check the highlighted working hours.'}
          </AppText>
        ) : null}
      </Card>
      <Controller
        control={form.control}
        name="priceCurrencyCode"
        render={({ field, fieldState }) => (
          <Stack>
            <OwnerChoice
              label="Branch currency"
              options={currencies}
              value={field.value}
              onChange={field.onChange}
              disabled={write.busy}
            />
            {fieldState.error ? (
              <AppText accessibilityRole="alert" color="danger">
                {fieldState.error.message}
              </AppText>
            ) : null}
          </Stack>
        )}
      />
      <SaveFeedback error={write.error} />
      <Button
        label="Save branch"
        loading={write.busy}
        disabled={!write.online}
        onPress={() => {
          submit();
        }}
      />
    </KeyboardForm>
  );
}

function DayIntervals({
  day,
  control,
  disabled,
}: {
  day: number;
  control: Control<BranchFields>;
  disabled: boolean;
}) {
  const name = `workingHours.${day}.intervals` as const;
  const intervals = useFieldArray({ control, name });
  return (
    <Stack>
      {!intervals.fields.length ? (
        <AppText color="muted">{weekdayNames[day]} · Closed</AppText>
      ) : null}
      {intervals.fields.map((field, index) => (
        <Stack key={field.id}>
          <OwnerField
            control={control}
            name={`${name}.${index}.open` as const}
            label={'Opening time ' + (index + 1)}
            placeholder="09:00"
            maxLength={5}
            editable={!disabled}
          />
          <OwnerField
            control={control}
            name={`${name}.${index}.close` as const}
            label={'Closing time ' + (index + 1)}
            placeholder="17:00"
            maxLength={5}
            editable={!disabled}
          />
          <Controller
            control={control}
            name={`${name}.${index}.overnight` as const}
            render={({ field: value }) => (
              <OwnerToggle
                label={'Closes next day for interval ' + (index + 1)}
                checked={value.value}
                change={value.onChange}
                disabled={disabled}
              />
            )}
          />
          <Button
            label={'Remove interval ' + (index + 1)}
            variant="ghost"
            onPress={() => intervals.remove(index)}
            disabled={disabled}
          />
        </Stack>
      ))}
      {intervals.fields.length < 3 ? (
        <Button
          label="Add interval"
          variant="secondary"
          disabled={disabled}
          onPress={() =>
            intervals.append(
              { open: '', close: '', overnight: false },
              { shouldFocus: false },
            )
          }
        />
      ) : null}
    </Stack>
  );
}

function BranchDetails({
  branch,
  scope,
  businessActive,
  navigation,
}: {
  branch: Branch;
  scope: string[];
  businessActive: boolean;
  navigation: BranchNavigation;
}) {
  const [confirm, setConfirm] = useState(false);
  const write = useOwnerWrite<void>();
  const params = { businessId: branch.businessId, branchId: branch.id };
  const offerings = useOwnerPage(
    ['business', branch.businessId, 'branch', branch.id, 'offerings'],
    (cursor, signal) =>
      ownerApi.offerings(branch.businessId, branch.id, cursor, signal),
  );
  return (
    <Screen bottomInset={false}>
      <OwnerHeader title={branch.name} scope={scope} back={navigation.goBack} />
      <Card>
        <StatusBadge
          label={branch.active ? 'Active branch' : 'Inactive branch'}
          tone={branch.active ? 'success' : 'neutral'}
        />
        <AppText>{branch.address}</AppText>
        <AppText color="muted">
          {branch.city}, {branch.countryCode} · {branch.priceCurrencyCode}
        </AppText>
        <AppText>{branch.contactPhone}</AppText>
        <AppText variant="meta" color="muted">
          Map pin {branch.location.latitude}, {branch.location.longitude}
        </AppText>
        <AppText variant="meta" color="muted">
          Coverage {branch.serviceAreas.join(', ')}
        </AppText>
        {businessActive && branch.active ? (
          <Button
            label="Edit branch"
            variant="secondary"
            onPress={() => navigation.push('BranchEdit', params)}
          />
        ) : null}
      </Card>
      <Button
        label="Manage branch availability"
        onPress={() => navigation.push('Availability', params)}
      />
      <ShowcaseLink
        manage
        label="Manage branch portfolio"
        target={{ kind: 'portfolio', scope: 'BRANCH', targetId: branch.id }}
      />
      <FeedbackLink
        target={{ scope: 'BRANCH', id: branch.id }}
        label="View branch feedback"
      />
      <Card>
        <SectionHeader title="Configured services" />
        <FetchState
          label="configured services"
          pending={offerings.isPending}
          error={offerings.isFetchNextPageError ? undefined : offerings.error}
          retry={() => {
            offerings.refetch();
          }}
        />
        {offerings.isSuccess && !offerings.items.length ? (
          <AppText color="muted">
            No services are configured at this branch.
          </AppText>
        ) : null}
        {offerings.items.map(item => (
          <Stack key={item.id}>
            <AppText variant="label">{item.serviceName}</AppText>
            <AppText color="muted">
              {item.available
                ? priceLabel(item.effectivePrice)
                : item.enabled
                ? 'Unavailable'
                : 'Disabled'}
            </AppText>
          </Stack>
        ))}
        <PageControls query={offerings} />
      </Card>
      <Card>
        <SectionHeader title="Working hours" description={branch.timezone} />
        {branch.workingHours.map(day => (
          <Stack key={day.weekday}>
            <AppText variant="label">{weekdayNames[day.weekday]}</AppText>
            <AppText color="muted">
              {day.intervals
                .map(
                  value =>
                    value.open +
                    '–' +
                    value.close +
                    (value.overnight ? ' (next day)' : ''),
                )
                .join(', ') || 'Closed'}
            </AppText>
          </Stack>
        ))}
      </Card>
      {branch.active ? (
        <Button
          label="Deactivate branch"
          variant="destructive"
          disabled={!write.online}
          onPress={() => setConfirm(true)}
        />
      ) : null}
      <ConfirmDeactivate
        label={branch.name}
        kind="branch"
        open={confirm}
        close={() => setConfirm(false)}
        online={write.online}
        pending={write.busy}
        error={write.error}
        confirm={() => {
          write.run(
            () => ownerApi.deactivateBranch(branch.businessId, branch.id),
            () => setConfirm(false),
          );
        }}
      />
    </Screen>
  );
}
