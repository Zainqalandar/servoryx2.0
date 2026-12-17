import React, { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
import { Button, IconButton } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import { CircleAlertIcon, MapPinIcon, XIcon } from '../../components/icons';
import { BottomActionBar, Screen } from '../../components/Screen';
import { OfflineBanner, UnavailableState } from '../../components/States';
import {
  AppHeader,
  Card,
  SectionHeader,
  StatusBadge,
} from '../../components/Surfaces';
import { ApiError } from '../../services/http';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { BackHeader } from '../discovery/parts';
import type { Branch } from './contracts';
import { currency } from './contracts';
import { branchForm, splitAreas, weekdayNames } from './forms';
import type { OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import { useBranch, useBusiness, useOwnerPage } from './queries';
import { BranchMapPin } from './BranchMapPin';
import { OwnerForm, OwnerNotice, OwnerPair, OwnerTitle } from './OwnerVisuals';
import {
  applyFieldErrors,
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
  const { space } = useAppTheme();
  const [day, setDay] = useState('1');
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
  const scheduleError = form.formState.errors.workingHours;
  const selectedDay = Number(day);
  const overlap = Array.isArray(scheduleError)
    ? scheduleError[selectedDay]?.intervals?.find(
        (interval: { open?: { message?: string } } | undefined) =>
          interval?.open?.message?.startsWith('Overlaps'),
      )?.open?.message
    : undefined;
  const requestStatus =
    write.error instanceof ApiError ? write.error.status : undefined;
  const retry = !!write.error && (!requestStatus || requestStatus >= 500);
  return (
    <OwnerForm
      actions={
        <Button
          label={retry ? 'Retry save' : 'Save branch'}
          loading={write.busy}
          disabled={!write.online}
          onPress={() => {
            submit();
          }}
        />
      }
    >
      <OwnerTitle
        title={branch ? 'Edit branch' : 'Add branch'}
        parent={scope[1] ?? scope[0] ?? 'Workspace'}
        detail={retry ? branch?.name : undefined}
        back={back}
      />
      {!write.online ? <OfflineBanner /> : null}
      {retry ? (
        <OwnerNotice
          title="Couldn’t save this branch"
          message="Your edits are still here. Check your connection and try again."
          tone="danger"
          icon={CircleAlertIcon}
        />
      ) : (
        <SaveFeedback error={write.error} />
      )}
      <Stack>
        <SectionHeader title="Branch details" />
        <OwnerPair>
          <OwnerField
            name="name"
            label="Branch name"
            control={form.control}
            maxLength={160}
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
        </OwnerPair>
        <OwnerField
          name="address"
          label="Address"
          control={form.control}
          maxLength={500}
          editable={!write.busy}
        />
      </Stack>
      <Stack>
        <SectionHeader title="Location and coverage" />
        <OwnerPair>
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
        </OwnerPair>
        <OwnerField
          name="serviceAreas"
          label="Coverage areas"
          hint="Separate areas with commas or line breaks."
          control={form.control}
          area
          style={{ minHeight: space[40] + space[12] }}
          maxLength={6200}
          editable={!write.busy}
        />
      </Stack>
      <Stack>
        <SectionHeader title="Map pin" />
        <OwnerPair>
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
        </OwnerPair>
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
      </Stack>
      <Stack>
        <SectionHeader title="Working hours" description={branch?.name} />
        <OwnerPair>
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
            disclosure
            value={day}
            onChange={setDay}
            disabled={write.busy}
            options={weekdayNames.map((label, index) => ({
              value: String(index),
              label,
            }))}
          />
        </OwnerPair>
        <AppText variant="subtitle" accessibilityRole="header">
          {weekdayNames[selectedDay]} intervals
        </AppText>
        <DayIntervals
          key={day}
          day={selectedDay}
          control={form.control}
          disabled={write.busy}
        />
        {overlap ? (
          <OwnerNotice
            title="Intervals overlap"
            message={overlap}
            tone="danger"
            icon={CircleAlertIcon}
          />
        ) : null}
        {scheduleError && !overlap && !Array.isArray(scheduleError) ? (
          <AppText color="danger" accessibilityRole="alert">
            {scheduleError.message ?? 'Check the highlighted working hours.'}
          </AppText>
        ) : null}
        <AppText variant="meta" color="muted">
          A day without an interval is closed.
        </AppText>
      </Stack>
      <Controller
        control={form.control}
        name="priceCurrencyCode"
        render={({ field, fieldState }) => (
          <Stack>
            <OwnerChoice
              label="Branch currency"
              disclosure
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
    </OwnerForm>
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
          <OwnerPair>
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
          </OwnerPair>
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
          <IconButton
            label={'Remove interval ' + (index + 1)}
            icon={XIcon}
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
      {confirm ? (
        <BranchDeactivation
          branch={branch}
          businessName={scope[1]}
          close={() => setConfirm(false)}
        />
      ) : null}
    </Screen>
  );
}

function BranchDeactivation({
  branch,
  businessName,
  close,
}: {
  branch: Branch;
  businessName?: string;
  close: () => void;
}) {
  const write = useOwnerWrite<void>();
  const reduced = useReducedMotion();
  const { colors, space, radius } = useAppTheme();
  const dismiss = () => {
    if (!write.busy) close();
  };
  return (
    <Modal
      visible
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={dismiss}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider>
        <Screen
          bottomInset={false}
          style={{ gap: space[16] }}
          footer={
            <BottomActionBar>
              <Button
                label="Deactivate branch"
                variant="destructive"
                disabled={!write.online || !branch.active}
                loading={write.busy}
                onPress={() => {
                  write.run(
                    () =>
                      ownerApi.deactivateBranch(branch.businessId, branch.id),
                    close,
                  );
                }}
              />
              <Button
                label="Keep branch"
                variant="secondary"
                disabled={write.busy}
                onPress={dismiss}
              />
            </BottomActionBar>
          }
        >
          <BackHeader title={branch.name} onBack={dismiss} inline />
          <View
            style={[
              styles.deactivateArt,
              {
                backgroundColor: colors.dangerSoft,
                borderRadius: radius.feature,
              },
            ]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {[90, 116, 142].map((size, index) => (
              <View
                key={size}
                style={[
                  styles.deactivateRing,
                  {
                    width: size,
                    height: size,
                    borderRadius: radius.pill,
                    borderColor: colors.danger,
                    opacity: 0.28 - index * 0.06,
                  },
                ]}
              />
            ))}
            <View
              style={[
                styles.deactivateIcon,
                { backgroundColor: colors.surface, borderRadius: radius.pill },
              ]}
            >
              <MapPinIcon
                accessible={false}
                size={space[32]}
                color={colors.danger}
              />
            </View>
          </View>
          <AppHeader title="Deactivate branch?" display />
          <CompanyGroup>
            <CompanyRow
              title={branch.name}
              icon={MapPinIcon}
              detail={[businessName, branch.city].filter(Boolean).join(' · ')}
            />
          </CompanyGroup>
          <OwnerNotice
            title="Discovery will change"
            icon={CircleAlertIcon}
            tone="danger"
            message="This branch will stop accepting new inquiries and disappear from discovery. Existing records stay available."
          />
          <SaveFeedback error={write.error} />
        </Screen>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  deactivateArt: {
    minHeight: 146,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deactivateIcon: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deactivateRing: {
    position: 'absolute',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
