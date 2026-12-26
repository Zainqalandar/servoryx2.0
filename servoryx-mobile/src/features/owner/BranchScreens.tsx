import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import {
  useForm,
  useWatch,
  type FieldErrors,
  type FieldPath,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import {
  CircleAlertIcon,
  ClockIcon,
  MapIcon,
  MapPinIcon,
  PhoneIcon,
  PowerIcon,
  StoreIcon,
  PencilIcon,
  EyeOffIcon,
  MessagesIcon,
  MessageSquareIcon,
} from '../../components/icons';
import {
  OfflineBanner,
  UnavailableState,
  Skeleton,
} from '../../components/States';
import { ApiError } from '../../services/http';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Branch } from './contracts';
import {
  branchForm,
  branchLocationKey,
  coordinatesForm,
  weekdayNames,
  type BranchFields,
} from './forms';
import type { BranchTab, OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import { useBranch, useBusiness } from './queries';
import { BranchMapPin, type BranchCoordinates } from './BranchMapPin';
import { BranchLocationFields } from './BranchLocationFields';
import { BranchWorkingHours } from './BranchWorkingHours';
import { BranchProfile } from './BranchProfile';
import {
  BranchHeader,
  BranchPage,
  BranchScopeLine,
  BranchSheet,
  BranchTabs,
  ui,
  useDraftGuard,
} from './BranchUI';
import { OwnerNotice } from './OwnerVisuals';
import {
  applyFieldErrors,
  FetchState,
  OwnerField,
  SaveFeedback,
  useOwnerWrite,
  useOperations,
  VerifiedOperation,
  scopeLost,
} from './shared';

type BranchProps =
  | NativeStackScreenProps<OwnerStack, 'Branch'>
  | NativeStackScreenProps<OwnerStack, 'BranchEdit'>;

export function BranchScreen(props: BranchProps) {
  return (
    <VerifiedOperation title="Branch profile" back={props.navigation.goBack}>
      {company => <BranchContent {...props} companyName={company.name} />}
    </VerifiedOperation>
  );
}

function BranchContent({
  companyName,
  navigation,
  route,
}: BranchProps & { companyName: string }) {
  const { businessId, branchId } = route.params;
  const business = useBusiness(businessId);
  const branch = useBranch(businessId, branchId);
  const error = business.error ?? branch.error;
  const pending = business.isPending || (!!branchId && branch.isPending);
  const locked =
    route.name === 'BranchEdit' &&
    (!business.data?.active || branch.data?.active === false);
  const back = navigation.goBack;
  if (
    !pending &&
    !scopeLost(error) &&
    business.data &&
    (!branchId || branch.data) &&
    !locked
  ) {
    const scope = [
      companyName,
      business.data.name,
      ...(branch.data ? [branch.data.name] : []),
    ];
    if (route.name === 'BranchEdit')
      return (
        <BranchEditor
          key={branchId ?? businessId}
          businessId={businessId}
          branch={branch.data}
          scope={scope}
          back={back}
          initialTab={route.params.tab}
          allowDeactivate={!!branchId}
          onSaved={saved => {
            if (branchId) back();
            else
              navigation.replace('Branch', { businessId, branchId: saved.id });
          }}
        />
      );
    if (branch.data) {
      const params = { businessId, branchId: branch.data.id };
      return (
        <BranchProfile
          branch={branch.data}
          scope={scope}
          businessActive={business.data.active}
          type={business.data.type}
          back={back}
          canReview
          canPrice
          view={route.params.view}
          show={view => navigation.push('Branch', { ...params, view })}
          edit={tab => navigation.push('BranchEdit', { ...params, tab })}
          services={() => navigation.push('Availability', params)}
        />
      );
    }
  }
  return (
    <BranchPage header={<BranchHeader title="Branch profile" back={back} />}>
      {pending ? <Skeleton label="Loading branch" /> : null}
      <FetchState
        label="branch"
        error={error}
        pending={pending}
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
    </BranchPage>
  );
}

const tabs = ['Details', 'Location', 'Hours'] as const;
const fields: Record<string, FieldPath<BranchFields>> = {
  name: 'name',
  address: 'address',
  contactPhone: 'contactPhone',
  city: 'city',
  serviceAreas: 'serviceAreas',
  'location.latitude': 'latitude',
  'location.longitude': 'longitude',
  location: 'latitude',
  timezone: 'timezone',
  workingHours: 'workingHours',
};
function invalidTabs(errors: FieldErrors<BranchFields>) {
  const result: BranchTab[] = [];
  if (errors.name || errors.contactPhone || errors.address)
    result.push('Details');
  if (errors.city || errors.serviceAreas || errors.latitude || errors.longitude)
    result.push('Location');
  if (errors.timezone || errors.workingHours) result.push('Hours');
  return result;
}

export function BranchEditor({
  businessId,
  branch,
  scope,
  back,
  onSaved,
  initialTab = 'Details',
  allowDeactivate = false,
}: {
  businessId: string;
  branch?: Branch;
  scope: string[];
  back: () => void;
  onSaved: (branch: Branch) => void;
  initialTab?: BranchTab;
  allowDeactivate?: boolean;
}) {
  const write = useOwnerWrite<Branch>();
  const remove = useOwnerWrite<void>();
  const client = useQueryClient();
  const { key, api } = useOperations();
  const { colors, space, sizes } = useAppTheme();
  const [tab, setTab] = useState<BranchTab>(initialTab);
  const [cityCenter, setCityCenter] = useState<BranchCoordinates | null>();
  const [manual, setManual] = useState(false);
  const [changedCity, setChangedCity] = useState(false);
  const [confirm, setConfirm] = useState<'discard' | 'deactivate'>();
  const form = useForm<BranchFields>({
    resolver: zodResolver(branchForm),
    defaultValues: {
      name: branch?.name ?? '',
      address: branch?.address ?? '',
      contactPhone: branch?.contactPhone ?? '',
      city: branch?.city ?? '',
      serviceAreas: branch?.serviceAreas ?? [],
      latitude: branch ? String(branch.location.latitude) : '',
      longitude: branch ? String(branch.location.longitude) : '',
      timezone: branch?.timezone ?? 'Asia/Karachi',
      workingHours: weekdayNames.map((_, weekday) => ({
        weekday,
        intervals:
          branch?.workingHours.find(entry => entry.weekday === weekday)
            ?.intervals ?? [],
      })),
    },
  });
  const {
    control,
    setValue,
    formState: { errors, isDirty },
  } = form;
  const busy = write.busy || remove.busy;
  const guard = useDraftGuard(isDirty, busy);
  const [latitude, longitude, city, areas, zone] = useWatch({
    control,
    name: ['latitude', 'longitude', 'city', 'serviceAreas', 'timezone'],
  });
  const point = coordinatesForm.safeParse({ latitude, longitude });
  const pin = point.success
    ? { latitude: Number(latitude), longitude: Number(longitude) }
    : undefined;
  const branchKey = [...key, 'business', businessId, 'branch', branch?.id];
  const savePin = (location: BranchCoordinates) => {
    setValue('latitude', String(location.latitude), {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue('longitude', String(location.longitude), {
      shouldDirty: true,
      shouldValidate: true,
    });
  };
  function showFirstError(issues: FieldErrors<BranchFields>) {
    const next = invalidTabs(issues)[0];
    if (!next) return;
    setTab(next);
    const focus = (
      ['name', 'contactPhone', 'address', 'timezone'] as const
    ).find(name => issues[name]);
    if (focus) requestAnimationFrame(() => form.setFocus(focus));
  }
  const submit = form.handleSubmit(
    ({ latitude: lat, longitude: lng, ...values }) =>
      write.run(
        () =>
          api.saveBranch(
            businessId,
            {
              ...values,
              location: { latitude: Number(lat), longitude: Number(lng) },
            },
            branch?.id,
          ),
        saved => {
          client.setQueryData(
            [...key, 'business', businessId, 'branch', saved.id],
            saved,
          );
          guard.release();
          onSaved(saved);
        },
        error => {
          applyFieldErrors(error, form.setError, fields);
          if (error instanceof ApiError) {
            const field = error.details
              .map(
                issue => fields[issue.path] ?? fields[issue.path.split('.')[0]],
              )
              .find(Boolean);
            if (field) showFirstError({ [field]: { type: 'server' } });
          }
        },
      ),
    showFirstError,
  );
  const retry =
    !!write.error &&
    (!(write.error instanceof ApiError) ||
      !write.error.status ||
      write.error.status >= 500);
  const title = branch ? 'Edit branch' : 'Add branch';
  const changeTab = (next: BranchTab) => {
    if (!busy) setTab(next);
  };
  return (
    <BranchPage
      section={tab}
      header={
        <>
          <BranchHeader title={title} back={back} />
          <BranchTabs
            values={tabs}
            selected={tab}
            change={changeTab}
            errors={invalidTabs(errors)}
            disabled={busy}
          />
        </>
      }
      actions={
        <Button
          label={retry ? 'Retry save' : branch ? 'Save changes' : 'Save branch'}
          accessibilityLabel={retry ? 'Retry save' : 'Save branch'}
          loading={write.busy}
          disabled={!write.online || remove.busy}
          onPress={() => {
            submit();
          }}
        />
      }
    >
      <BranchScopeLine scope={scope} />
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
      {invalidTabs(errors).length ? (
        <AppText accessibilityRole="alert" variant="meta" color="danger">
          Check {invalidTabs(errors).join(' and ')}. Your entries are still
          here.
        </AppText>
      ) : null}
      {tab === 'Details' ? (
        <>
          <OwnerField
            name="name"
            label="Branch name"
            placeholder="Enter a name"
            leading={
              <StoreIcon
                accessible={false}
                color={colors.muted}
                size={sizes.smallIcon}
              />
            }
            control={control}
            maxLength={160}
            editable={!busy}
          />
          <OwnerField
            name="contactPhone"
            label="Contact phone"
            placeholder="Enter a phone number"
            leading={
              <PhoneIcon
                accessible={false}
                color={colors.muted}
                size={sizes.smallIcon}
              />
            }
            keyboardType="phone-pad"
            control={control}
            maxLength={40}
            editable={!busy}
          />
          <OwnerField
            name="address"
            label="Street address"
            accessibilityLabel="Address"
            placeholder="Building, street and block"
            leading={
              <MapPinIcon
                accessible={false}
                color={colors.muted}
                size={sizes.smallIcon}
              />
            }
            multiline
            style={{ minHeight: space[40] * 2 }}
            control={control}
            maxLength={500}
            editable={!busy}
          />
          {retry && branch && form.getValues('address') !== branch.address ? (
            <AppText color="muted" variant="meta">
              Last saved address · {branch.address}
            </AppText>
          ) : null}
          <CompanyGroup title="Branch settings">
            <CompanyRow
              title={
                city
                  ? [city, branch?.countryCode ?? 'PK'].join(', ')
                  : 'Location'
              }
              detail={
                city
                  ? areas.length +
                    ' coverage ' +
                    (areas.length === 1 ? 'area' : 'areas') +
                    (pin ? ' · Pin set' : ' · Pin required')
                  : 'City, coverage and pin'
              }
              icon={MapIcon}
              onPress={() => changeTab('Location')}
            />
            <CompanyRow
              title="Working hours"
              detail={zone}
              icon={ClockIcon}
              onPress={() => changeTab('Hours')}
            />
          </CompanyGroup>
          {allowDeactivate && branch ? (
            <Button
              label="Deactivate branch"
              icon={PowerIcon}
              variant="dangerGhost"
              disabled={busy || !write.online}
              onPress={() => setConfirm(isDirty ? 'discard' : 'deactivate')}
            />
          ) : null}
        </>
      ) : tab === 'Location' ? (
        <>
          {changedCity ? (
            <OwnerNotice
              icon={MapPinIcon}
              tone="warning"
              title="City changed"
              message="Check the street address, coverage areas and map pin before saving."
            />
          ) : null}
          <BranchLocationFields
            city={city}
            areas={areas}
            hasPin={!!latitude || !!longitude}
            cityError={errors.city?.message}
            areaError={errors.serviceAreas?.message}
            disabled={busy}
            online={write.online}
            onCity={option => {
              if (branchLocationKey(city) !== branchLocationKey(option.name)) {
                setChangedCity(!!city);
                setValue('serviceAreas', [], { shouldDirty: true });
                setValue('latitude', '', { shouldDirty: true });
                setValue('longitude', '', { shouldDirty: true });
                form.clearErrors(['serviceAreas', 'latitude', 'longitude']);
              }
              setCityCenter(option.center);
              setValue('city', option.name, {
                shouldDirty: true,
                shouldValidate: true,
              });
            }}
            onAreas={values =>
              setValue('serviceAreas', values, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
          <AppText variant="subtitle">Branch pin</AppText>
          <BranchMapPin
            location={pin}
            cityCenter={cityCenter}
            disabled={busy || !city}
            online={write.online}
            onChange={savePin}
          />
          <Button
            label="Enter coordinates"
            icon={PencilIcon}
            variant="ghost"
            disabled={busy || !city}
            onPress={() => setManual(true)}
          />
          {errors.latitude || errors.longitude ? (
            <AppText color="danger" accessibilityRole="alert">
              Set a map pin or enter valid coordinates.
            </AppText>
          ) : null}
          {manual ? (
            <Coordinates
              latitude={latitude}
              longitude={longitude}
              close={() => setManual(false)}
              apply={savePin}
            />
          ) : null}
        </>
      ) : (
        <BranchWorkingHours
          control={control}
          disabled={busy}
          apply={value =>
            setValue('workingHours', value, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
          error={errors.workingHours?.message}
        />
      )}
      {guard.prompt}
      {confirm === 'discard' ? (
        <BranchSheet
          title="Discard edits first?"
          close={() => setConfirm(undefined)}
          actions={
            <>
              <Button
                label="Keep editing"
                onPress={() => setConfirm(undefined)}
              />
              <Button
                variant="dangerGhost"
                label="Discard and continue"
                onPress={() => {
                  form.reset();
                  setCityCenter(undefined);
                  setChangedCity(false);
                  setConfirm('deactivate');
                }}
              />
            </>
          }
        >
          <AppText>
            Deactivation uses the saved branch details. Your unsaved changes
            will be lost.
          </AppText>
        </BranchSheet>
      ) : null}
      {confirm === 'deactivate' && branch && allowDeactivate ? (
        <BranchSheet
          title={'Deactivate ' + branch.name + '?'}
          locked={remove.busy}
          close={() => setConfirm(undefined)}
          actions={
            <>
              <Button
                label="Deactivate branch"
                variant="destructive"
                disabled={!remove.online}
                loading={remove.busy}
                onPress={() =>
                  remove.run(
                    () => ownerApi.deactivateBranch(businessId, branch.id),
                    () => {
                      guard.release();
                      setConfirm(undefined);
                      client.setQueryData(branchKey, {
                        ...branch,
                        active: false,
                      });
                      back();
                    },
                  )
                }
              />
              <Button
                label="Keep branch active"
                variant="ghost"
                disabled={remove.busy}
                onPress={() => setConfirm(undefined)}
              />
            </>
          }
        >
          <AppText color="muted">
            {scope[1]} · {branch.city}, {branch.countryCode}
          </AppText>
          <View style={[ui.line, { gap: space[12] }]}>
            <EyeOffIcon color={colors.muted} />
            <AppText>Customers won’t find this branch in search.</AppText>
          </View>
          <View style={[ui.line, { gap: space[12] }]}>
            <MessageSquareIcon color={colors.muted} />
            <AppText>New inquiries will stop.</AppText>
          </View>
          <View style={[ui.line, { gap: space[12] }]}>
            <MessagesIcon color={colors.muted} />
            <AppText>
              Existing conversations and records will stay available.
            </AppText>
          </View>
          <SaveFeedback
            error={remove.error}
            fallback="Couldn’t deactivate this branch. Try again."
          />
        </BranchSheet>
      ) : null}
    </BranchPage>
  );
}

function Coordinates({
  latitude,
  longitude,
  close,
  apply,
}: {
  latitude: string;
  longitude: string;
  close: () => void;
  apply: (point: BranchCoordinates) => void;
}) {
  const { control, handleSubmit } = useForm<{
    latitude: string;
    longitude: string;
  }>({
    resolver: zodResolver(coordinatesForm),
    defaultValues: { latitude, longitude },
  });
  return (
    <BranchSheet
      title="Enter coordinates"
      close={close}
      actions={
        <Button
          label="Apply coordinates"
          onPress={() =>
            handleSubmit(values => {
              apply({
                latitude: Number(values.latitude),
                longitude: Number(values.longitude),
              });
              close();
            })()
          }
        />
      }
    >
      <OwnerField
        control={control}
        name="latitude"
        label="Latitude"
        keyboardType="numbers-and-punctuation"
        hint="Between −90 and 90"
      />
      <OwnerField
        control={control}
        name="longitude"
        label="Longitude"
        keyboardType="numbers-and-punctuation"
        hint="Between −180 and 180"
      />
    </BranchSheet>
  );
}
