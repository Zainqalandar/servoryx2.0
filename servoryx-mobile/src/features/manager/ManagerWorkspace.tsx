import React, { useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompanyTabs } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  PermissionChangedState,
  UnavailableState,
} from '../../components/States';
import {
  AppHeader,
  Card,
  SectionHeader,
  StatusBadge,
} from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { PublicList } from '../discovery/parts';
import { BranchEditor } from '../owner/BranchScreens';
import { ServiceForm } from '../owner/CatalogueScreens';
import { OfferingEditor } from '../owner/AvailabilityScreens';
import { weekdayNames } from '../owner/forms';
import { createCatalogueClient } from '../owner/ownerApi';
import { useOwnerPage } from '../owner/queries';
import {
  FetchState,
  OperationsScope,
  OwnerChoice,
  OwnerHeader,
  PageControls,
  priceLabel,
  scopeLost,
  Stack,
  useOperations,
} from '../owner/shared';
import {
  accessApi,
  actionLabel,
  type Action,
  type ServiceOption,
} from './accessApi';
import { hasGrant, operatingBranches } from './grants';
import { ShowcaseLink } from '../showcase/ShowcaseLink';
import { AnalyticsLink } from '../analytics/AnalyticsLink';
import { FeedbackLink } from '../reviews/ReviewLinks';
import { useManagerAccess } from './ManagerAccessProvider';

type ManagerStack = {
  AssignedHome: undefined;
  AssignedBranch: { branchId: string };
  AssignedBranchEdit: { branchId: string };
  AssignedAvailability: { branchId: string };
  AssignedPrice: { branchId: string; serviceId: string };
  AssignedCatalogue: undefined;
  AssignedService: { serviceId?: string } | undefined;
};
type Props<T extends keyof ManagerStack> = NativeStackScreenProps<
  ManagerStack,
  T
>;
const StackNav = createNativeStackNavigator<ManagerStack>();

function AccessChanged() {
  const { acknowledge, refreshing } = useManagerAccess();
  return (
    <PermissionChangedState
      title="Access changed"
      message={
        refreshing
          ? 'Checking your remaining assignments.'
          : 'This company, branch or action may no longer be assigned. Refresh to see your current access.'
      }
      onRefresh={() => {
        if (!refreshing) acknowledge();
      }}
    />
  );
}

function AccessStatus() {
  const access = useManagerAccess();
  return (
    <Stack>
      <FetchState
        label="companies"
        pending={access.memberships.isPending}
        error={access.memberships.error}
        retry={() => {
          access.memberships.refetch();
        }}
      />
      {access.memberships.isSuccess && !access.members.length ? (
        <EmptyState
          title="No companies assigned"
          message="Accept a Manager invitation to see assigned work here."
        />
      ) : null}
      {access.members.length ? (
        <>
          <OwnerChoice
            label="Company"
            value={access.member?.id ?? ''}
            onChange={access.switchCompany}
            options={access.members.map(item => ({
              label: item.companyName,
              value: item.id,
            }))}
          />
          <PageControls query={access.memberships} />
        </>
      ) : null}
      {access.member ? (
        <FetchState
          label="grants"
          pending={access.grantsQuery.isPending}
          error={access.grantsQuery.error}
          retry={() => {
            access.grantsQuery.refetch();
          }}
        />
      ) : null}
      {access.member &&
      access.grantsQuery.isSuccess &&
      !access.businesses.length ? (
        <EmptyState
          title="No work assigned"
          message="Your Owner can grant access to a specific business or branch."
        />
      ) : null}
    </Stack>
  );
}

export function ManagerOverview({
  navigation,
}: BottomTabScreenProps<CompanyTabs, 'Overview'>) {
  const access = useManagerAccess();
  const online = useSession(state => state.online);
  const analyticsGrants = access.grants.filter(grant =>
    grant.active && grant.actions.includes('ANALYTICS_READ'),
  );
  const analyticsGrant = analyticsGrants.find(grant => grant.scope === 'BUSINESS') ?? analyticsGrants[0];
  return (
    <Screen bottomInset={false}>
      <AppHeader title="Overview" />
      {access.notice ? (
        <AccessChanged />
      ) : (
        <>
          <Card feature>
            <AppText variant="display" color="onFeature">
              {access.member?.companyName ?? 'Assigned work'}
            </AppText>
            <AppText color="featureMuted">
              Switch companies to see the work assigned to you.
            </AppText>
          </Card>
          <AccessStatus />
          {analyticsGrant ? (
            <AnalyticsLink target={{ scope: analyticsGrant.scope, id: analyticsGrant.targetId }} />
          ) : null}
          {access.grantsQuery.isSuccess && access.businesses.length ? (
            <Card>
              <SectionHeader title="Your permissions" />
              {access.businesses.map(business => (
                <Stack key={business.id}>
                  <AppText variant="subtitle">{business.name}</AppText>
                  {access.grants
                    .filter(
                      grant =>
                        grant.businessId === business.id &&
                        grant.active &&
                        grant.targetAvailable,
                    )
                    .map(grant => (
                      <Stack key={grant.id}>
                        <AppText variant="label">
                          {grant.scope === 'BUSINESS'
                            ? 'Business grant · Includes child branches'
                            : grant.targetName ?? 'Assigned branch'}
                        </AppText>
                        <AppText color="muted">
                          {grant.actions
                            .map(action => actionLabel[action])
                            .join(' · ')}
                        </AppText>
                        {grant.actions.includes('REVIEW_READ') ? (
                          <FeedbackLink
                            target={{ scope: grant.scope, id: grant.targetId }}
                            label={
                              grant.scope === 'BUSINESS'
                                ? 'View business feedback'
                                : 'View branch feedback'
                            }
                          />
                        ) : null}
                      </Stack>
                    ))}
                </Stack>
              ))}
              <Button
                label="Open assigned workspace"
                onPress={() => navigation.navigate('Assigned')}
              />
            </Card>
          ) : null}
          <Button
            label="Refresh access"
            variant="secondary"
            loading={access.refreshing}
            disabled={!online}
            onPress={() => {
              access.refresh();
            }}
          />
        </>
      )}
    </Screen>
  );
}

export function ManagerWorkspace() {
  const { notice, scopeKey, deny, member, business, grantsQuery, refresh } =
    useManagerAccess();
  useFocusEffect(
    React.useCallback(() => {
      refresh();
    }, [refresh]),
  );
  if (
    notice ||
    !member ||
    !business ||
    grantsQuery.error ||
    !grantsQuery.isSuccess
  )
    return (
      <Screen bottomInset={false}>
        <AppHeader title="Assigned" />
        {notice ? <AccessChanged /> : <AccessStatus />}
      </Screen>
    );
  return (
    <ScopedNavigator
      key={JSON.stringify(scopeKey)}
      cacheKey={scopeKey}
      deny={deny}
    />
  );
}

function ScopedNavigator({
  cacheKey,
  deny,
}: {
  cacheKey: readonly unknown[];
  deny: () => void;
}) {
  const [controller] = useState(() => new AbortController());
  const [key] = useState(cacheKey);
  const client = useQueryClient();
  const reduced = useReducedMotion();
  const api = useMemo(
    () => createCatalogueClient('manager', controller.signal),
    [controller],
  );
  useEffect(
    () => () => {
      controller.abort();
      client.cancelQueries({ queryKey: key });
      client.removeQueries({ queryKey: key });
    },
    [client, controller, key],
  );
  return (
    <OperationsScope.Provider
      value={{ key, api, onDenied: deny, signal: controller.signal }}
    >
      <StackNav.Navigator
        screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'default',
        }}
      >
        <StackNav.Screen name="AssignedHome" component={AssignedHome} />
        <StackNav.Screen name="AssignedBranch" component={AssignedBranch} />
        <StackNav.Screen
          name="AssignedBranchEdit"
          component={AssignedBranchEdit}
        />
        <StackNav.Screen
          name="AssignedAvailability"
          component={AssignedAvailability}
        />
        <StackNav.Screen name="AssignedPrice" component={AssignedPrice} />
        <StackNav.Screen
          name="AssignedCatalogue"
          component={AssignedCatalogue}
        />
        <StackNav.Screen name="AssignedService" component={AssignedService} />
      </StackNav.Navigator>
    </OperationsScope.Provider>
  );
}

function useBusinessScope() {
  const { business, member, grants, deny } = useManagerAccess();
  if (!business || !member) throw new Error('Manager scope is required.');
  return {
    business,
    member,
    grants,
    deny,
    path: [member.companyName, business.name],
  };
}
function useDenied(error: unknown, allowed = true) {
  const { deny } = useManagerAccess();
  const denied = !allowed || scopeLost(error);
  useEffect(() => {
    if (denied) deny();
  }, [denied, deny]);
  return denied;
}
function useScopedQuery<T>(
  path: readonly string[],
  fetch: (signal: AbortSignal) => Promise<T>,
  enabled = true,
) {
  const { key } = useOperations();
  return useQuery({
    queryKey: [...key, ...path],
    queryFn: ({ signal }) => fetch(signal),
    enabled,
  });
}

function AssignedHome({ navigation }: Props<'AssignedHome'>) {
  const { business, grants } = useBusinessScope();
  const access = useManagerAccess();
  const { key, api } = useOperations();
  const canRead = operatingBranches(grants, business.id);
  const catalogue = hasGrant(grants, 'CATALOGUE_MANAGE', business.id);
  const branches = useOwnerPage(
    ['business', business.id, 'branches'],
    (cursor, signal) => api.branches(business.id, cursor, signal),
    canRead,
    key,
  );
  const denied = useDenied(branches.error);
  return (
    <PublicList
      items={
        denied
          ? []
          : branches.items.filter(branch =>
              hasGrant(grants, 'BRANCH_READ', business.id, branch.id),
            )
      }
      identify={item => item.id}
      header={
        <Stack>
          <AppHeader title="Assigned" />
          <AccessStatus />
          <OwnerChoice
            label="Business scope"
            value={business.id}
            onChange={access.chooseBusiness}
            options={access.businesses.map(item => ({
              value: item.id,
              label: item.name,
            }))}
          />
          {catalogue ? (
            <Button
              label="Open shared catalogue"
              variant="secondary"
              onPress={() => navigation.push('AssignedCatalogue')}
            />
          ) : null}
          {hasGrant(grants, 'PRODUCT_MANAGE', business.id) ? (
            <ShowcaseLink
              manage
              label="Manage products"
              target={{
                kind: 'products',
                scope: 'BUSINESS',
                targetId: business.id,
              }}
            />
          ) : null}
          {hasGrant(grants, 'POST_MANAGE', business.id) ? (
            <ShowcaseLink
              manage
              label="Manage business portfolio"
              target={{
                kind: 'portfolio',
                scope: 'BUSINESS',
                targetId: business.id,
              }}
            />
          ) : null}
          <SectionHeader
            title="Assigned branches"
            description="Only branches with current read access are listed."
          />
        </Stack>
      }
      empty={
        <Stack>
          <FetchState
            label="assigned branches"
            pending={canRead && branches.isPending}
            error={branches.error}
            retry={() => {
              branches.refetch();
            }}
          />
          {!canRead || (branches.isSuccess && !branches.items.length) ? (
            <EmptyState
              title="No branches available"
              message="Your current grants do not give you an active branch to open in this business."
            />
          ) : null}
        </Stack>
      }
      footer={<PageControls query={branches} />}
      render={({ item }) => (
        <Card>
          <SectionHeader
            title={item.name}
            description={item.city + ' · ' + item.priceCurrencyCode}
          />
          <Button
            label="Open branch"
            accessibilityLabel={'Open branch ' + item.name}
            variant="secondary"
            onPress={() =>
              navigation.push('AssignedBranch', { branchId: item.id })
            }
          />
        </Card>
      )}
    />
  );
}

function useAssignedBranch(branchId: string, action: Action = 'BRANCH_READ') {
  const scope = useBusinessScope();
  const { api } = useOperations();
  const allowed = hasGrant(scope.grants, action, scope.business.id, branchId);
  const branch = useScopedQuery(
    ['business', scope.business.id, 'branch', branchId],
    signal => api.branch(scope.business.id, branchId, signal),
    allowed,
  );
  const denied = useDenied(branch.error, allowed);
  return {
    ...scope,
    branch,
    denied,
    path: [
      ...scope.path,
      ...(!denied && branch.data ? [branch.data.name] : []),
    ],
  };
}

function AssignedBranch({ navigation, route }: Props<'AssignedBranch'>) {
  const { branchId } = route.params;
  const { branch, business, grants, path, denied } =
    useAssignedBranch(branchId);
  const data = !denied ? branch.data : undefined;
  const canEdit = hasGrant(grants, 'BRANCH_UPDATE', business.id, branchId);
  const canPrice = hasGrant(
    grants,
    'BRANCH_SERVICE_MANAGE',
    business.id,
    branchId,
  );
  return (
    <Screen bottomInset={false}>
      <OwnerHeader
        title={data?.name ?? 'Assigned branch'}
        scope={path}
        back={navigation.goBack}
      />
      <FetchState
        label="branch"
        pending={branch.isPending}
        error={branch.error}
        retry={() => {
          branch.refetch();
        }}
      />
      {data ? (
        <>
          <Card>
            <AppText variant="subtitle">{data.address}</AppText>
            <AppText color="muted">
              {data.city}, {data.countryCode} · {data.contactPhone}
            </AppText>
            <AppText>Coverage {data.serviceAreas.join(', ')}</AppText>
            <AppText>Branch currency {data.priceCurrencyCode}</AppText>
          </Card>
          {canEdit ? (
            <Button
              label="Edit branch details"
              onPress={() =>
                navigation.push('AssignedBranchEdit', { branchId })
              }
            />
          ) : null}
          <Button
            label={
              canPrice ? 'Availability and prices' : 'View branch services'
            }
            variant="secondary"
            onPress={() =>
              navigation.push('AssignedAvailability', { branchId })
            }
          />
          {hasGrant(grants, 'POST_MANAGE', business.id, branchId) ? (
            <ShowcaseLink
              manage
              label="Manage branch portfolio"
              target={{
                kind: 'portfolio',
                scope: 'BRANCH',
                targetId: branchId,
              }}
            />
          ) : null}
          <Card>
            <SectionHeader title="Working hours" description={data.timezone} />
            {data.workingHours.map(day => (
              <AppText key={day.weekday}>
                {weekdayNames[day.weekday]} ·{' '}
                {day.intervals
                  .map(
                    item =>
                      item.open +
                      '–' +
                      item.close +
                      (item.overnight ? ' (next day)' : ''),
                  )
                  .join(', ') || 'Closed'}
              </AppText>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function AssignedBranchEdit({
  navigation,
  route,
}: Props<'AssignedBranchEdit'>) {
  const { branch, business, path, denied } = useAssignedBranch(
    route.params.branchId,
    'BRANCH_UPDATE',
  );
  return !denied && branch.data ? (
    <BranchEditor
      branch={branch.data}
      businessId={business.id}
      scope={path}
      back={navigation.goBack}
      onSaved={navigation.goBack}
    />
  ) : (
    <Screen bottomInset={false}>
      <OwnerHeader
        title="Edit branch details"
        back={navigation.goBack}
        scope={path}
      />
      <FetchState
        label="branch"
        pending={branch.isPending}
        error={branch.error}
        retry={() => {
          branch.refetch();
        }}
      />
    </Screen>
  );
}

function AssignedAvailability({
  navigation,
  route,
}: Props<'AssignedAvailability'>) {
  const { branchId } = route.params;
  const { branch, business, grants, path, denied } =
    useAssignedBranch(branchId);
  const { key, api } = useOperations();
  const canPrice = hasGrant(
    grants,
    'BRANCH_SERVICE_MANAGE',
    business.id,
    branchId,
  );
  const showOptions = !!branch.data && !denied && canPrice;
  const options = useOwnerPage(
    ['business', business.id, 'branch', branchId, 'options'],
    (cursor, signal) =>
      accessApi.serviceOptions(business.id, branchId, cursor, signal),
    showOptions,
    key,
  );
  const configured = useOwnerPage(
    ['business', business.id, 'branch', branchId, 'offerings'],
    (cursor, signal) => api.offerings(business.id, branchId, cursor, signal),
    !!branch.data && !denied && !canPrice,
    key,
  );
  const page = canPrice ? options : configured;
  const noAccess = useDenied(page.error);
  const items =
    noAccess || !branch.data
      ? []
      : canPrice
      ? options.items
      : configured.items.map(item => ({
          serviceId: item.serviceId,
          serviceName: item.serviceName,
          basePrice: item.basePrice,
          offering: item,
          active: true,
        }));
  return (
    <PublicList
      items={items}
      identify={item => item.serviceId}
      header={
        <Stack>
          <OwnerHeader
            title="Branch availability"
            scope={path}
            back={navigation.goBack}
          />
          <FetchState
            label="branch"
            pending={branch.isPending}
            error={branch.error}
            retry={() => {
              branch.refetch();
            }}
          />
          <AppText color="muted">
            {canPrice
              ? 'Choose a service to set its availability or price for this branch.'
              : 'You can view configured services for this branch.'}
          </AppText>
        </Stack>
      }
      empty={
        branch.data ? (
          <Stack>
            <FetchState
              label="branch services"
              pending={page.isPending}
              error={page.error}
              retry={() => {
                page.refetch();
              }}
            />
            {page.isSuccess ? (
              <EmptyState
                title="No branch services"
                message="There are no services to show for this branch."
              />
            ) : null}
          </Stack>
        ) : undefined
      }
      footer={<PageControls query={page} />}
      render={({ item }) => (
        <Card>
          <SectionHeader title={item.serviceName} />
          <AppText>Base price {priceLabel(item.basePrice)}</AppText>
          <StatusBadge
            label={
              item.offering?.available
                ? 'Available'
                : item.offering?.enabled
                ? 'Unavailable'
                : item.offering
                ? 'Disabled'
                : 'Unconfigured'
            }
          />
          {item.offering?.effectivePrice ? (
            <AppText>
              Effective price {priceLabel(item.offering.effectivePrice)}
            </AppText>
          ) : null}
          {canPrice ? (
            <Button
              label="Edit availability and price"
              accessibilityLabel={'Edit price for ' + item.serviceName}
              variant="secondary"
              onPress={() =>
                navigation.push('AssignedPrice', {
                  branchId,
                  serviceId: item.serviceId,
                })
              }
            />
          ) : null}
        </Card>
      )}
    />
  );
}

function AssignedPrice({ navigation, route }: Props<'AssignedPrice'>) {
  const { branchId, serviceId } = route.params;
  const { branch, business, path, denied } = useAssignedBranch(
    branchId,
    'BRANCH_SERVICE_MANAGE',
  );
  const { key } = useOperations();
  const client = useQueryClient();
  const pathKey = [
    'business',
    business.id,
    'branch',
    branchId,
    'option',
    serviceId,
  ];
  const option = useScopedQuery(
    pathKey,
    signal => accessApi.serviceOption(business.id, branchId, serviceId, signal),
    !!branch.data && !denied,
  );
  const lost = useDenied(option.error);
  if (!denied && !lost && branch.data && option.data) {
    const value = option.data;
    return (
      <OfferingEditor
        branch={branch.data}
        saved={value.offering}
        businessActive
        scope={path}
        service={{
          id: value.serviceId,
          name: value.serviceName,
          active: value.active,
          basePrice: value.basePrice,
        }}
        back={navigation.goBack}
        onCommit={offering => {
          client.setQueryData<ServiceOption>([...key, ...pathKey], {
            ...value,
            offering,
          });
        }}
      />
    );
  }
  return (
    <Screen bottomInset={false}>
      <OwnerHeader title="Branch price" scope={path} back={navigation.goBack} />
      <FetchState
        label="branch price"
        error={branch.error ?? option.error}
        pending={branch.isPending || option.isPending}
        retry={() => {
          branch.refetch();
          if (!denied && branch.data) option.refetch();
        }}
      />
    </Screen>
  );
}

function AssignedCatalogue({ navigation }: Props<'AssignedCatalogue'>) {
  const { business, grants, path } = useBusinessScope();
  const allowed = hasGrant(grants, 'CATALOGUE_MANAGE', business.id);
  const { key, api } = useOperations();
  const catalogue = useOwnerPage(
    ['business', business.id, 'services'],
    (cursor, signal) => api.services(business.id, cursor, signal),
    allowed,
    key,
  );
  const denied = useDenied(catalogue.error, allowed);
  return (
    <PublicList
      items={denied ? [] : catalogue.items}
      identify={item => item.id}
      header={
        <Stack>
          <OwnerHeader
            title="Shared catalogue"
            scope={path}
            back={navigation.goBack}
          />
          <AppText color="muted">
            Catalogue edits apply to the business. Each branch keeps its own
            availability and overrides.
          </AppText>
          {!denied ? (
            <Button
              label="Add service"
              onPress={() => navigation.push('AssignedService')}
            />
          ) : null}
        </Stack>
      }
      empty={
        <Stack>
          <FetchState
            label="shared catalogue"
            pending={catalogue.isPending}
            error={catalogue.error}
            retry={() => {
              catalogue.refetch();
            }}
          />
          {catalogue.isSuccess ? (
            <EmptyState
              title="No services yet"
              message="Add a service to the shared business catalogue."
            />
          ) : null}
        </Stack>
      }
      footer={<PageControls query={catalogue} />}
      render={({ item }) => (
        <Card>
          <SectionHeader
            title={item.name}
            description={priceLabel(item.basePrice)}
          />
          {item.active ? (
            <Button
              label="Edit service"
              accessibilityLabel={'Edit ' + item.name}
              onPress={() =>
                navigation.push('AssignedService', { serviceId: item.id })
              }
            />
          ) : (
            <StatusBadge label="Inactive service" />
          )}
        </Card>
      )}
    />
  );
}

function AssignedService({ navigation, route }: Props<'AssignedService'>) {
  const serviceId = route.params?.serviceId;
  const { business, member, grants, path } = useBusinessScope();
  const { api } = useOperations();
  const allowed = hasGrant(grants, 'CATALOGUE_MANAGE', business.id);
  const service = useScopedQuery(
    ['business', business.id, 'service', serviceId ?? ''],
    signal => api.service(business.id, serviceId!, signal),
    allowed && !!serviceId,
  );
  const denied = useDenied(service.error, allowed);
  return !denied && (!serviceId || service.data?.active) ? (
    <ServiceForm
      editing={service.data}
      business={business}
      companyName={member.companyName}
      back={navigation.goBack}
    />
  ) : (
    <Screen bottomInset={false}>
      <OwnerHeader
        title="Service editor"
        scope={path}
        back={navigation.goBack}
      />
      <FetchState
        label="service"
        pending={service.isPending}
        error={service.error}
        retry={() => {
          service.refetch();
        }}
      />
      {service.data?.active === false ? (
        <UnavailableState
          title="Service unavailable"
          message="This catalogue service was deactivated."
        />
      ) : null}
    </Screen>
  );
}
