import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  BranchHeader,
  BranchPage,
  BranchScopeLine,
  BranchTabs,
  useDraftGuard,
  ui,
  IconTile,
} from './BranchUI';
import { ServiceRow } from './ServiceRow';
import {
  CircleAlertIcon,
  RotateCcwIcon,
  ListIcon,
  WrenchIcon,
} from '../../components/icons';
import { Screen } from '../../components/Screen';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { Card, Divider } from '../../components/Surfaces';
import { TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { PublicList } from '../discovery/parts';
import type { Branch, Offering, Service } from './contracts';
import { amountInput, decimalAmount } from './forms';
import type { BranchScope, OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import { OwnerNotice } from './OwnerVisuals';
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
      {() => <Availability {...route.params} navigation={navigation} />}
    </VerifiedOperation>
  );
}

function Availability({
  businessId,
  branchId,
  navigation,
  saved,
}: BranchScope & { navigation: AvailabilityNavigation; saved?: boolean }) {
  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(
      () => navigation.setParams({ saved: undefined }),
      4500,
    );
    return () => clearTimeout(id);
  }, [saved, navigation]);
  const { colors, space } = useAppTheme();
  const [tab, setTab] = useState<'Configured' | 'Catalogue'>('Configured');
  const business = useBusiness(businessId);
  const branch = useBranch(businessId, branchId);
  const error = business.error ?? branch.error;
  const ready = !!business.data && !!branch.data && !error;
  const active = !!business.data?.active && !!branch.data?.active;
  const catalogue = active && tab === 'Catalogue';
  const services = useOwnerPage(
    ['business', businessId, 'services'],
    (cursor, signal) => ownerApi.services(businessId, cursor, signal),
    ready && catalogue,
  );
  const configured = useOwnerPage(
    ['business', businessId, 'branch', branchId, 'offerings'],
    (cursor, signal) =>
      ownerApi.offerings(businessId, branchId, cursor, signal),
    ready && !catalogue,
  );
  const page = catalogue ? services : configured;
  const items: {
    id: string;
    name: string;
    base: Service['basePrice'];
    active: boolean;
    offering?: Offering;
  }[] = catalogue
    ? services.items.map(item => ({
        id: item.id,
        name: item.name,
        base: item.basePrice,
        active: item.active,
        offering: undefined,
      }))
    : configured.items.map(item => ({
        id: item.serviceId,
        name: item.serviceName,
        base: item.basePrice,
        active: true,
        offering: item,
      }));
  const browse = (
    <Button
      label="Browse catalogue"
      icon={ListIcon}
      variant="secondary"
      onPress={() => setTab('Catalogue')}
    />
  );
  return (
    <View style={ui.flex}>
      <BranchHeader
        title={active ? 'Services & prices' : 'Branch services'}
        back={navigation.goBack}
      />
      {active ? (
        <BranchTabs
          values={['Configured', 'Catalogue'] as const}
          selected={tab}
          change={setTab}
        />
      ) : null}
      {saved && ready ? (
        <AppText
          style={[
            ui.center,
            ui.bold,
            { padding: space[12], backgroundColor: colors.primarySoft },
          ]}
          color="primary"
          accessibilityLiveRegion="polite"
        >
          Branch service saved
        </AppText>
      ) : null}
      <PublicList
        key={tab}
        grouped
        insetHandled
        items={ready && (!page.error || page.isFetchNextPageError) ? items : []}
        identify={item => item.id}
        header={
          <Stack>
            <FetchState
              label="branch"
              pending={branch.isPending || business.isPending}
              error={error}
              retry={() => {
                branch.refetch();
                business.refetch();
              }}
            />
            {ready && branch.data && business.data ? (
              <>
                <BranchScopeLine
                  scope={[business.data.name, branch.data.name]}
                />
                {!active ? (
                  <OwnerNotice
                    icon={CircleAlertIcon}
                    tone="warning"
                    title="Services unavailable"
                    message="This branch or its business is inactive. Customers can’t start new inquiries."
                  />
                ) : null}
                <AppText variant="section" accessibilityRole="header">
                  {catalogue ? 'Business catalogue' : 'Branch services'}
                </AppText>
              </>
            ) : null}
          </Stack>
        }
        empty={
          ready ? (
            <Stack>
              <FetchState
                label="services"
                pending={page.isPending}
                error={page.error}
                retry={() => {
                  page.refetch();
                }}
              />
              {page.isSuccess ? (
                <>
                  <EmptyState
                    centered
                    title={
                      catalogue ? 'No catalogue services' : 'No services set up'
                    }
                    message={
                      !active
                        ? 'There are no saved services.'
                        : catalogue
                        ? 'Add a service to the business catalogue first.'
                        : 'Choose a catalogue service to set its availability and price here.'
                    }
                  />
                  {catalogue ? (
                    <Button
                      label="Open service catalogue"
                      onPress={() =>
                        navigation.push('Catalogue', { businessId })
                      }
                    />
                  ) : null}
                </>
              ) : null}
            </Stack>
          ) : undefined
        }
        footer={
          ready ? (
            <Stack>
              <PageControls query={page} />
              {active && !catalogue ? (
                browse
              ) : catalogue && items.length ? (
                <AppText variant="meta" color="muted">
                  Choose a service to set its price and availability at{' '}
                  {branch.data?.name}.
                </AppText>
              ) : null}
            </Stack>
          ) : undefined
        }
        render={({ item, index }) => (
          <ServiceRow
            {...item}
            first={!index}
            last={index === items.length - 1}
            open={
              active || item.offering?.enabled
                ? () =>
                    navigation.push('OfferingEdit', {
                      businessId,
                      branchId,
                      serviceId: item.id,
                    })
                : undefined
            }
          />
        )}
      />
    </View>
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
          done={
            navigation.getState().routes.at(-2)?.name === 'Availability'
              ? () =>
                  navigation.popTo('Availability', {
                    businessId: route.params.businessId,
                    branchId: route.params.branchId,
                    saved: true,
                  })
              : undefined
          }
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
  done,
  back,
}: BranchScope & {
  serviceId: string;
  companyName: string;
  done?: () => void;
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
        done={done}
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
  done,
}: {
  saved: Offering | null;
  branch: Branch;
  service: Pick<Service, 'id' | 'name' | 'basePrice' | 'active'>;
  businessActive: boolean;
  scope: string[];
  back: () => void;
  onCommit?: (offering: Offering) => void;
  done?: () => void;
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
    const overridePrice = !enabled
      ? undefined
      : mode === 'keep'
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
        if (done) {
          guard.release();
          done();
          return;
        }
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
  const parsed = amountInput.safeParse(amount);
  const preview =
    chosenPrice ??
    (parsed.success
      ? { currencyCode: currency, amount: decimalAmount(parsed.data) }
      : null);
  const mismatch =
    enabled &&
    (conflict || (!preview && service.basePrice.currencyCode !== currency));
  const dirty =
    enabled !== (saved?.enabled ?? false) ||
    mode === 'override' ||
    (mode === 'base' && !!saved?.overridePrice);
  const guard = useDraftGuard(dirty, write.busy);
  const { colors, radius, sizes } = useAppTheme();
  const choice = (custom: boolean) => {
    const selected = custom ? mode !== 'base' : mode === 'base';
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={
          custom ? 'Set branch override' : 'Use catalogue base'
        }
        disabled={write.busy}
        accessibilityState={{ checked: selected, disabled: write.busy }}
        onPress={() => changeMode(custom ? 'override' : 'base')}
        style={[
          ui.line,
          ui.wrap,
          ui.outline,
          {
            minHeight: sizes.control,
            padding: space[12],
            gap: space[8],
            borderRadius: radius.control,

            borderColor: selected ? colors.primary : colors.controlBorder,
            backgroundColor: selected ? colors.primarySoft : colors.surface,
          },
        ]}
      >
        <View
          style={[
            ui.middle,
            ui.ring,
            {
              borderRadius: radius.pill,
              width: sizes.smallIcon,
              height: sizes.smallIcon,
              borderColor: selected ? colors.primary : colors.controlBorder,
            },
          ]}
        >
          {selected ? (
            <View
              style={{
                backgroundColor: colors.primary,
                borderRadius: radius.pill,
                width: space[12],
                height: space[12],
              }}
            />
          ) : null}
        </View>
        <AppText style={ui.bold} color={selected ? 'primary' : 'ink'}>
          {custom ? 'Custom price' : 'Catalogue price'}
        </AppText>
        {!custom ? (
          <AppText variant="meta" style={ui.trailing}>
            {priceLabel(service.basePrice)}
          </AppText>
        ) : null}
      </Pressable>
    );
  };
  return (
    <BranchPage
      full
      header={<BranchHeader title="Service pricing" back={back} />}
      actions={
        canSave ? (
          <Button
            label="Save changes"
            accessibilityLabel="Save availability"
            loading={write.busy}
            disabled={!write.online || mismatch || (!active && enabled)}
            onPress={save}
          />
        ) : undefined
      }
    >
      {!write.online ? <OfflineBanner /> : null}
      <View style={[ui.line, { gap: space[12] }]}>
        <IconTile icon={WrenchIcon} tone="plumbing" />
        <View style={ui.flex}>
          <AppText variant="section">{service.name}</AppText>
          <AppText variant="meta" color="muted">
            {scope.slice(-2).join(' · ')} · {currency}
          </AppText>
        </View>
      </View>
      <Card style={{ padding: space[16] }}>
        {canSave ? (
          <OwnerToggle
            label="Enable at this branch"
            checked={enabled}
            change={value => {
              setEnabled(value);
              setFeedback('');
              setFieldError('');
              if (!value) {
                setMode(saved?.overridePrice ? 'keep' : 'base');
                setAmount(
                  saved?.overridePrice?.currencyCode === currency
                    ? saved.overridePrice.amount
                    : '',
                );
              }
            }}
            disabled={write.busy || (!active && !enabled)}
          />
        ) : null}
        <Divider />
        <PriceLine
          label="Current effective price"
          value={priceLabel(saved?.effectivePrice)}
        />
        {saved?.overridePrice && !saved.available ? (
          <PriceLine
            label="Saved branch price"
            value={priceLabel(saved.overridePrice)}
          />
        ) : null}
      </Card>
      {!active ? (
        <UnavailableState
          title="Offering inactive"
          message="An active business, branch and service are required to enable availability."
        />
      ) : null}
      {active && enabled ? (
        <Stack>
          <AppText variant="section">Price for this branch</AppText>
          {choice(false)}
          {choice(true)}
          {mode !== 'base' ? (
            <TextField
              label="Branch price"
              accessibilityLabel={'Override amount · ' + currency}
              leading={
                <AppText variant="label" color="muted">
                  {currency}
                </AppText>
              }
              value={amount}
              placeholder={'Enter a ' + currency + ' amount'}
              keyboardType="decimal-pad"
              editable={!write.busy}
              onChangeText={value => {
                setAmount(value);
                changeMode('override');
              }}
              error={fieldError || undefined}
            />
          ) : null}
          {saved?.overridePrice && mode !== 'base' ? (
            <Button
              label="Reset to catalogue price"
              accessibilityLabel="Reset to base price"
              icon={RotateCcwIcon}
              variant="ghost"
              disabled={write.busy}
              onPress={() => changeMode('base')}
            />
          ) : null}
          {mismatch ? (
            <OwnerNotice
              title="Currency mismatch"
              message={
                'Set a ' + currency + ' override before enabling this service.'
              }
              tone="danger"
              icon={CircleAlertIcon}
            />
          ) : null}
        </Stack>
      ) : null}
      {!enabled && saved?.enabled ? (
        <OwnerNotice
          title="New inquiries will stop"
          message={
            'Existing conversations and the saved price at ' +
            branch.name +
            ' will remain.'
          }
          tone="warning"
          icon={CircleAlertIcon}
        />
      ) : null}
      {fieldError && mode === 'base' ? (
        <AppText color="danger" accessibilityRole="alert">
          {fieldError}
        </AppText>
      ) : null}
      {dirty && (!enabled || (!mismatch && preview)) ? (
        <View
          style={{
            backgroundColor: colors.primarySoft,
            borderRadius: radius.control,
            padding: space[16],
          }}
        >
          <PriceLine
            label="After saving"
            highlight
            value={enabled ? priceLabel(preview) : 'Disabled'}
          />
        </View>
      ) : null}
      {feedback ? (
        <AppText color="primary" accessibilityLiveRegion="polite">
          {feedback}
        </AppText>
      ) : null}
      <SaveFeedback error={write.error} />
      {guard.prompt}
    </BranchPage>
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
