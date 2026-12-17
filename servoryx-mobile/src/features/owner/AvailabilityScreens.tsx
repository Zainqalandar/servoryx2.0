import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import { CircleAlertIcon, RotateCcwIcon } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { Card, Divider, StatusBadge } from '../../components/Surfaces';
import { TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { PublicList } from '../discovery/parts';
import type { Branch, Offering, Service } from './contracts';
import { amountInput, decimalAmount } from './forms';
import type { BranchScope, OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import { OwnerForm, OwnerNotice, OwnerTitle } from './OwnerVisuals';
import {
  useBranch,
  useBusiness,
  useOffering,
  useOwnerPage,
  useService,
} from './queries';
import {
  FetchState,
  OwnerHeader,
  OwnerChoice,
  OwnerToggle,
  PageControls,
  priceLabel,
  SaveFeedback,
  Stack,
  useOwnerWrite,
  useOperations,
  VerifiedOperation,
} from './shared';

type AvailabilityNavigation = NativeStackScreenProps<
  OwnerStack,
  'Availability'
>['navigation'];

export function AvailabilityScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'Availability'>) {
  return (
    <VerifiedOperation title="Branch availability" back={navigation.goBack}>
      {company => (
        <Availability
          {...route.params}
          companyName={company.name}
          navigation={navigation}
        />
      )}
    </VerifiedOperation>
  );
}

function Availability({
  businessId,
  branchId,
  companyName,
  navigation,
}: BranchScope & {
  companyName: string;
  navigation: AvailabilityNavigation;
}) {
  const business = useBusiness(businessId);
  const branch = useBranch(businessId, branchId);
  const error = business.error ?? branch.error;
  const pending = business.isPending || branch.isPending;
  const hasScope = !error && !!business.data && !!branch.data;
  const services = useOwnerPage(
    ['business', businessId, 'services'],
    (cursor, signal) => ownerApi.services(businessId, cursor, signal),
    hasScope,
  );
  return (
    <PublicList
      items={
        hasScope && (!services.error || services.isFetchNextPageError)
          ? services.items
          : []
      }
      identify={item => item.id}
      header={
        <Stack>
          <OwnerHeader
            title="Branch availability"
            scope={[
              companyName,
              ...(business.data ? [business.data.name] : []),
              ...(branch.data ? [branch.data.name] : []),
            ]}
            back={navigation.goBack}
          />
          <FetchState
            label="branch scope"
            pending={pending}
            error={error}
            retry={() => {
              business.refetch();
              branch.refetch();
            }}
          />
          {hasScope ? (
            <AppText color="muted">
              Branch currency {branch.data?.priceCurrencyCode}. Choose a
              catalogue service to see and set its availability and price.
            </AppText>
          ) : null}
        </Stack>
      }
      empty={
        hasScope ? (
          <Stack>
            <FetchState
              label="catalogue services"
              pending={services.isPending}
              error={services.error}
              retry={() => {
                services.refetch();
              }}
            />
            {services.isSuccess ? (
              <EmptyState
                title="No catalogue services"
                message="Add a service to this business before enabling one at the branch."
              />
            ) : null}
          </Stack>
        ) : undefined
      }
      footer={hasScope ? <PageControls query={services} /> : undefined}
      render={({ item }) => (
        <Card>
          <AppText variant="subtitle">{item.name}</AppText>
          <AppText color="muted">
            Catalogue base {priceLabel(item.basePrice)}
          </AppText>
          {!item.active ? <StatusBadge label="Inactive service" /> : null}
          <Button
            label="View price and availability"
            accessibilityLabel={'Price and availability for ' + item.name}
            variant="secondary"
            onPress={() =>
              navigation.push('OfferingEdit', {
                businessId,
                branchId,
                serviceId: item.id,
              })
            }
          />
        </Card>
      )}
    />
  );
}

export function OfferingEditScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'OfferingEdit'>) {
  return (
    <VerifiedOperation title="Service availability" back={navigation.goBack}>
      {company => (
        <OfferingContent
          {...route.params}
          companyName={company.name}
          back={navigation.goBack}
        />
      )}
    </VerifiedOperation>
  );
}

function OfferingContent({
  businessId,
  branchId,
  serviceId,
  companyName,
  back,
}: BranchScope & {
  serviceId: string;
  companyName: string;
  back: () => void;
}) {
  const business = useBusiness(businessId);
  const branch = useBranch(businessId, branchId);
  const service = useService(businessId, serviceId);
  const hasScope =
    !!business.data &&
    !!branch.data &&
    !!service.data &&
    !business.error &&
    !branch.error &&
    !service.error;
  const offering = useOffering(businessId, branchId, serviceId, hasScope);
  const scope = [
    companyName,
    ...(business.data ? [business.data.name] : []),
    ...(branch.data ? [branch.data.name] : []),
  ];
  if (
    hasScope &&
    !offering.error &&
    offering.data !== undefined &&
    branch.data &&
    service.data &&
    business.data
  )
    return (
      <OfferingEditor
        saved={offering.data}
        branch={branch.data}
        service={service.data}
        businessActive={business.data.active}
        scope={scope}
        back={back}
      />
    );
  return (
    <Screen bottomInset={false}>
      <OwnerHeader title="Service availability" scope={scope} back={back} />
      <FetchState
        label="branch service"
        pending={
          business.isPending ||
          branch.isPending ||
          service.isPending ||
          (hasScope && offering.isPending)
        }
        error={
          business.error ?? branch.error ?? service.error ?? offering.error
        }
        retry={() => {
          business.refetch();
          branch.refetch();
          service.refetch();
          if (hasScope) offering.refetch();
        }}
      />
    </Screen>
  );
}

export function OfferingEditor({
  saved,
  branch,
  service,
  businessActive,
  scope,
  back,
  onCommit,
}: {
  saved: Offering | null;
  branch: Branch;
  service: Pick<Service, 'id' | 'name' | 'basePrice' | 'active'>;
  businessActive: boolean;
  scope: string[];
  back: () => void;
  onCommit?: (offering: Offering) => void;
}) {
  const { space } = useAppTheme();
  const [enabled, setEnabled] = useState(saved?.enabled ?? false);
  const [mode, setMode] = useState<'keep' | 'base' | 'override'>(
    saved?.overridePrice ? 'keep' : 'base',
  );
  const [amount, setAmount] = useState(
    saved?.overridePrice?.currencyCode === branch.priceCurrencyCode
      ? saved.overridePrice.amount
      : '',
  );
  const displayed = saved;
  const [feedback, setFeedback] = useState('');
  const [fieldError, setFieldError] = useState('');
  const write = useOwnerWrite<Offering>();
  const client = useQueryClient();
  const { key, api } = useOperations();
  const active = branch.active && service.active && businessActive;
  const currency = branch.priceCurrencyCode;
  const chosenPrice =
    mode === 'keep'
      ? displayed?.overridePrice ?? service.basePrice
      : mode === 'base'
      ? service.basePrice
      : null;
  const conflict = !!chosenPrice && chosenPrice.currencyCode !== currency;
  const canSave = active || !!displayed?.enabled;
  function changeMode(value: 'keep' | 'base' | 'override') {
    setMode(value);
    setFieldError('');
    setFeedback(
      value === 'base'
        ? 'Base pricing selected. Save availability to apply.'
        : '',
    );
  }
  function save() {
    setFieldError('');
    const parsed = amountInput.safeParse(amount);
    if (mode === 'override' && !parsed.success) {
      setFieldError(
        parsed.error.issues[0]?.message ?? 'Enter a valid override.',
      );
      return;
    }
    if (enabled && (conflict || !active)) {
      setFieldError(
        !active
          ? 'This branch or service is inactive.'
          : 'Set a ' + currency + ' override before enabling this service.',
      );
      return;
    }
    const overridePrice =
      mode === 'keep'
        ? undefined
        : mode === 'base'
        ? null
        : { amount: decimalAmount(amount), currencyCode: currency };
    write.run(
      () =>
        api.saveOffering(branch.businessId, branch.id, service.id, {
          enabled,
          overridePrice,
        }),
      result => {
        if (onCommit) onCommit(result);
        else
          client.setQueryData(
            [
              ...key,
              'business',
              branch.businessId,
              'branch',
              branch.id,
              'offering',
              service.id,
            ],
            result,
          );
        setMode(result.overridePrice ? 'keep' : 'base');
        setAmount(result.overridePrice?.amount ?? '');
        setEnabled(result.enabled);
        setFeedback(
          mode === 'base' && displayed?.overridePrice
            ? 'Override cleared. ' +
                (result.available
                  ? 'Base price now applies.'
                  : 'The service remains unavailable.')
            : 'Availability saved.',
        );
      },
      error => {
        if (error instanceof ApiError && error.status === 400) {
          setFieldError(
            'The branch price is incompatible. Verify the current branch currency and price.',
          );
        }
      },
    );
  }
  const action = canSave ? (
    <Button
      label="Save availability"
      loading={write.busy}
      disabled={!write.online}
      onPress={save}
    />
  ) : null;
  const currencyMismatch =
    enabled &&
    (conflict ||
      (mode === 'override' &&
        !amountInput.safeParse(amount).success &&
        service.basePrice.currencyCode !== currency));
  return (
    <OwnerForm actions={action}>
      <OwnerTitle
        title="Branch availability"
        parent={branch.name}
        detail={scope.slice(-2).join(' · ')}
        back={back}
      />
      {!write.online ? <OfflineBanner /> : null}
      <Card style={{ padding: space[12], gap: space[8] }}>
        <View style={[styles.priceLine, { gap: space[8] }]}>
          <AppText variant="subtitle">{service.name}</AppText>
          <StatusBadge
            label={displayed?.available ? 'Available' : 'Unavailable'}
            tone={displayed?.available ? 'success' : 'warning'}
          />
        </View>
        <PriceLine
          label="Catalogue base"
          value={priceLabel(service.basePrice)}
        />
        {displayed?.overridePrice ? (
          <PriceLine
            label="Saved branch override"
            value={priceLabel(displayed.overridePrice)}
          />
        ) : null}
        {service.basePrice.currencyCode !== currency ? (
          <PriceLine label="Branch currency" value={currency} />
        ) : null}
        <Divider />
        <PriceLine
          label="Current effective price"
          value={
            displayed?.effectivePrice
              ? priceLabel(displayed.effectivePrice)
              : 'Not available'
          }
          highlight={!!displayed?.effectivePrice}
        />
      </Card>
      {!active ? (
        <UnavailableState
          title="Offering inactive"
          message="An active business, branch and service are required to enable availability."
        />
      ) : null}
      {canSave ? (
        <Stack>
          <Card
            style={{ paddingHorizontal: space[12], paddingVertical: space[8] }}
          >
            <OwnerToggle
              label="Enable at this branch"
              checked={enabled}
              change={value => {
                setEnabled(value);
                setFeedback('');
                setFieldError('');
              }}
              disabled={write.busy || (!active && !enabled)}
            />
          </Card>
          {active ? (
            <>
              <OwnerChoice
                label="Pricing mode"
                disclosure
                value={mode}
                onChange={changeMode}
                disabled={write.busy}
                options={[
                  ...(displayed?.overridePrice
                    ? [{ value: 'keep' as const, label: 'Keep saved override' }]
                    : []),
                  { value: 'base' as const, label: 'Use catalogue base' },
                  { value: 'override' as const, label: 'Set branch override' },
                ]}
              />
              {mode === 'override' ||
              (mode === 'keep' &&
                displayed?.overridePrice?.currencyCode === currency) ? (
                <TextField
                  label={'Override amount · ' + currency}
                  placeholder={'Enter a ' + currency + ' amount'}
                  value={amount}
                  keyboardType="decimal-pad"
                  onChangeText={value => {
                    if (mode === 'keep') changeMode('override');
                    setAmount(value);
                    setFieldError('');
                  }}
                  editable={!write.busy}
                  error={fieldError || undefined}
                />
              ) : null}
              {displayed?.overridePrice && mode !== 'base' ? (
                <CompanyGroup>
                  <CompanyRow
                    title="Reset to base price"
                    icon={RotateCcwIcon}
                    onPress={write.busy ? undefined : () => changeMode('base')}
                  />
                </CompanyGroup>
              ) : null}
            </>
          ) : null}
          {currencyMismatch ? (
            <OwnerNotice
              title="Currency mismatch"
              message={
                'Set a ' + currency + ' override before enabling this service.'
              }
              tone="danger"
              icon={CircleAlertIcon}
            />
          ) : null}
          {fieldError && mode !== 'override' && !currencyMismatch ? (
            <AppText color="danger" accessibilityRole="alert">
              {fieldError}
            </AppText>
          ) : null}
          {feedback ? (
            <AppText color="primary" accessibilityLiveRegion="polite">
              {feedback}
            </AppText>
          ) : null}
          <SaveFeedback error={write.error} />
        </Stack>
      ) : null}
    </OwnerForm>
  );
}

function PriceLine({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  const { space } = useAppTheme();
  return (
    <View
      accessible
      accessibilityLabel={label + ', ' + value}
      style={[styles.priceLine, { gap: space[8] }]}
    >
      <AppText variant="meta" color="muted">
        {label}
      </AppText>
      <AppText
        variant={highlight ? 'subtitle' : 'label'}
        color={highlight ? 'primary' : 'ink'}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  priceLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
