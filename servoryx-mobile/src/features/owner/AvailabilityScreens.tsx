import React, { useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { Card, SectionHeader, StatusBadge } from '../../components/Surfaces';
import { TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { PublicList } from '../discovery/parts';
import type { Branch, Offering, Service } from './contracts';
import { amountInput, decimalAmount } from './forms';
import type { BranchScope, OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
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
  return (
    <KeyboardForm bottomInset={false}>
      <OwnerHeader title="Branch availability" scope={scope} back={back} />
      {!write.online ? <OfflineBanner /> : null}
      <Card>
        <SectionHeader
          title={service.name}
          description={'Branch currency ' + currency}
        />
        <StatusBadge
          label={
            displayed?.available
              ? 'Available'
              : displayed?.enabled
              ? 'Unavailable'
              : displayed
              ? 'Disabled'
              : 'Unconfigured'
          }
          tone={displayed?.available ? 'success' : 'neutral'}
        />
        <AppText>Catalogue base {priceLabel(service.basePrice)}</AppText>
        {displayed?.overridePrice ? (
          <AppText>
            Saved override {priceLabel(displayed.overridePrice)}
          </AppText>
        ) : null}
        <AppText variant="subtitle" color="primary">
          Effective price {priceLabel(displayed?.effectivePrice)}
        </AppText>
        {displayed?.priceSource ? (
          <AppText color="muted">
            {displayed.priceSource === 'BASE'
              ? 'Catalogue base price'
              : 'Branch override'}
          </AppText>
        ) : null}
      </Card>
      {!active ? (
        <UnavailableState
          title="Offering inactive"
          message="An active business, branch and service are required to enable availability."
        />
      ) : null}
      {canSave ? (
        <Card>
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
          {active ? (
            <>
              <OwnerChoice
                label="Pricing mode"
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
              {mode === 'override' ? (
                <TextField
                  label={'Override amount · ' + currency}
                  value={amount}
                  keyboardType="decimal-pad"
                  onChangeText={value => {
                    setAmount(value);
                    setFieldError('');
                  }}
                  editable={!write.busy}
                  error={fieldError || undefined}
                />
              ) : null}
              {displayed?.overridePrice && mode !== 'base' ? (
                <Button
                  label="Reset to base price"
                  variant="secondary"
                  disabled={write.busy}
                  onPress={() => changeMode('base')}
                />
              ) : null}
            </>
          ) : null}
          {enabled && conflict && !fieldError ? (
            <AppText color="warningInk">
              Set a {currency} override to enable this service.
            </AppText>
          ) : null}
          {fieldError && mode !== 'override' ? (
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
          <Button
            label="Save availability"
            loading={write.busy}
            disabled={!write.online}
            onPress={save}
          />
        </Card>
      ) : null}
    </KeyboardForm>
  );
}
