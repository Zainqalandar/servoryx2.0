import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  PermissionChangedState,
  UnavailableState,
} from '../../components/States';
import { AppHeader, Card } from '../../components/Surfaces';
import { SearchField } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { PageFooter, PublicList } from '../discovery/parts';
import { useManagerAccess } from '../manager/ManagerAccessProvider';
import { OwnerChoice, PageControls } from '../owner/shared';
import { Conversation, type ConversationAccess } from './Conversation';
import { inquiryApi, type Inquiry } from './inquiryApi';
import type { InquiryStack } from './navigation';
import { messageTime } from './parts';
import {
  denied,
  inquiryKeys,
  mergeSaved,
  useInquiryAccount,
  useInquiryPages,
} from './queries';

const Stack = createNativeStackNavigator<InquiryStack>();
const InboxContext = createContext<{
  access: ConversationAccess;
  controls?: React.ReactNode;
} | null>(null);

function Inbox({ navigation }: NativeStackScreenProps<InquiryStack, 'Inbox'>) {
  const { access, controls } = useContext(InboxContext)!;
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const [filter, setFilter] = useState('');
  const page = useInquiryPages([...access.key, 'list'], (cursor, signal) =>
    inquiryApi.list(access.businessId, cursor, signal),
  );
  const lost = denied(page.error);
  const onDenied = access.onDenied;
  const { refetch } = page;
  useFocusEffect(
    useCallback(() => {
      if (online) refetch();
    }, [online, refetch]),
  );
  useEffect(() => {
    if (lost) onDenied?.();
  }, [lost, onDenied]);
  const term = filter.trim().toLocaleLowerCase();
  const records = lost
    ? []
    : mergeSaved(page.data?.pages.flatMap(value => value.items) ?? []);
  const items = records.filter(
    row =>
      (access.allows?.(row, false) ?? true) &&
      [
        row.offering.companyName,
        row.offering.businessName,
        row.offering.branchName,
        row.offering.serviceName,
      ].some(label => label.toLocaleLowerCase().includes(term)),
  );
  return (
    <PublicList
      items={items}
      identify={row => row.id}
      header={
        <View style={{ gap: space[12] }}>
          <AppHeader title="Inquiries" />
          {!online ? <OfflineBanner /> : null}
          {controls}
          {records.length > 0 ? (
            <SearchField
              label="Search loaded inquiries"
              value={filter}
              onChangeText={setFilter}
              placeholder="Company, branch or service"
              maxLength={120}
            />
          ) : null}
          <Button
            label="Refresh inquiries"
            variant="secondary"
            disabled={!online}
            loading={page.isRefetching}
            onPress={() => {
              refetch();
            }}
          />
          {lost ? (
            <UnavailableState
              title="Inbox unavailable"
              message="Check your current company and inquiry access."
            />
          ) : null}
          {!lost && !page.isFetchNextPageError && page.error ? (
            <ErrorState
              title="Could not load inquiries"
              message="Try again to load your saved conversations."
              onRetry={() => {
                refetch();
              }}
            />
          ) : null}
        </View>
      }
      render={({ item }) => (
        <Card>
          <AppText variant="subtitle">{item.offering.serviceName}</AppText>
          <AppText color="muted">
            {item.offering.companyName} · {item.offering.branchName}
          </AppText>
          <AppText variant="meta" color="muted">
            Started {messageTime(item.createdAt)}
          </AppText>
          <Button
            label="Open conversation"
            accessibilityLabel={`Open conversation for ${item.offering.serviceName}`}
            variant="secondary"
            onPress={() =>
              navigation.navigate('Conversation', { inquiryId: item.id })
            }
          />
        </Card>
      )}
      empty={
        online && page.isPending ? (
          <LoadingState label="Loading inquiries…" />
        ) : page.isSuccess ? (
          <EmptyState
            title={
              term
                ? 'No matching inquiries on the loaded pages'
                : 'No inquiries yet'
            }
            message={
              term
                ? 'Clear your search or load more inquiries.'
                : access.role === 'CUSTOMER'
                ? 'Contact a company from Explore to start a conversation.'
                : 'New customer inquiries in this scope will appear here.'
            }
          />
        ) : undefined
      }
      footer={
        <PageFooter
          more={!lost && page.hasNextPage}
          pending={page.isFetchingNextPage}
          failed={page.isFetchNextPageError && !lost}
          load={() => {
            page.fetchNextPage();
          }}
        />
      }
    />
  );
}

function ConversationRoute({
  route,
  navigation,
}: NativeStackScreenProps<InquiryStack, 'Conversation'>) {
  const { access } = useContext(InboxContext)!;
  return (
    <Conversation
      id={route.params.inquiryId}
      access={access}
      back={navigation.goBack}
    />
  );
}

function InquiryNavigator({
  access,
  controls,
}: {
  access: ConversationAccess;
  controls?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <InboxContext.Provider value={{ access, controls }}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'default',
        }}
      >
        <Stack.Screen name="Inbox" component={Inbox} />
        <Stack.Screen name="Conversation" component={ConversationRoute} />
      </Stack.Navigator>
    </InboxContext.Provider>
  );
}

export function CustomerInbox() {
  const account = useInquiryAccount();
  return (
    <InquiryNavigator
      key={account}
      access={{ key: inquiryKeys(account, 'CUSTOMER'), role: 'CUSTOMER' }}
    />
  );
}

export function OwnerInbox() {
  const account = useInquiryAccount();
  return (
    <InquiryNavigator
      key={account}
      access={{ key: inquiryKeys(account, 'OWNER'), role: 'OWNER' }}
    />
  );
}

export function ManagerInbox() {
  const access = useManagerAccess();
  const client = useQueryClient();
  const [selected, setBusiness] = useState<string>();
  const [restricted, setRestricted] = useState(false);
  // P14 allows historical conversations on an inactive branch or business.
  const grants = access.grants.filter(
    grant =>
      grant.active &&
      grant.businessId &&
      grant.actions.includes('INQUIRY_READ'),
  );
  const choices = Array.from(
    new Map(
      grants.map(grant => [
        grant.businessId!,
        {
          value: grant.businessId!,
          label: grant.businessName ?? 'Assigned business',
        },
      ]),
    ).values(),
  );
  const business =
    choices.find(
      choice => choice.value === (selected ?? access.business?.id),
    ) ?? choices[0];
  const signature = grants
    .map(grant => [grant.id, grant.actions.includes('INQUIRY_REPLY')].join(':'))
    .sort()
    .join('|');
  const memberId = access.member?.id;
  const companyId = access.member?.companyId;
  const previous = useRef<{ member?: string; signature: string }>({
    signature: '',
  });
  const grantsLoaded = access.grantsQuery.isSuccess;
  const changed =
    !!previous.current.member &&
    (!memberId ||
      (memberId === previous.current.member &&
        grantsLoaded &&
        previous.current.signature !== signature));
  const { refresh } = access;
  const onDenied = useCallback(() => {
    setRestricted(true);
    refresh();
  }, [refresh]);
  useEffect(() => {
    if (changed) setRestricted(true);
    if (!memberId || grantsLoaded)
      previous.current = { member: memberId, signature };
  }, [changed, memberId, grantsLoaded, signature]);

  const account = access.account ?? '';
  const businessId = business?.value;
  const scope = useMemo(
    () =>
      inquiryKeys(
        account,
        'MANAGER',
        memberId ?? '',
        businessId ?? '',
        signature,
      ),
    [account, memberId, businessId, signature],
  );
  const ready =
    !!businessId && grantsLoaded && !restricted && !changed && !!memberId;
  useEffect(() => {
    if (!ready) return;
    return () => {
      client.cancelQueries({ queryKey: scope });
      client.removeQueries({ queryKey: scope });
    };
  }, [client, scope, ready]);

  const controls = (
    <>
      {access.members.length ? (
        <>
          <OwnerChoice
            label="Company"
            value={memberId ?? ''}
            options={access.members.map(entry => ({
              value: entry.id,
              label: entry.companyName,
            }))}
            onChange={id => {
              access.switchCompany(id);
              setBusiness(undefined);
              setRestricted(false);
            }}
          />
          <PageControls query={access.memberships} />
        </>
      ) : null}
      {choices.length ? (
        <OwnerChoice
          label="Business"
          options={choices}
          value={businessId ?? ''}
          onChange={value => setBusiness(value)}
        />
      ) : null}
    </>
  );

  if (!ready)
    return (
      <Screen bottomInset={false}>
        <AppHeader title="Inquiries" />
        {controls}
        {restricted || changed ? (
          <PermissionChangedState
            title="Access changed"
            message="Refresh to see inquiries for your current company and branch assignments."
            onRefresh={() => {
              refresh().then(() => setRestricted(false));
            }}
          />
        ) : access.memberships.isPending ||
          (!!memberId && access.grantsQuery.isPending) ? (
          <LoadingState label="Loading inquiry access…" />
        ) : access.memberships.error || access.grantsQuery.error ? (
          <ErrorState
            title="Could not check inquiry access"
            message="Refresh to check your current assignments."
            onRetry={() => {
              refresh();
            }}
          />
        ) : (
          <EmptyState
            title="No inquiry access"
            message="Your Owner can assign inquiry access for a business or branch."
          />
        )}
      </Screen>
    );
  const allowed = (row: Inquiry, reply: boolean) =>
    row.companyId === companyId &&
    row.businessId === businessId &&
    grants.some(
      grant =>
        grant.businessId === businessId &&
        (grant.scope === 'BUSINESS' || grant.targetId === row.branchId) &&
        (!reply || grant.actions.includes('INQUIRY_REPLY')),
    );
  return (
    <InquiryNavigator
      key={JSON.stringify(scope)}
      access={{
        key: scope,
        role: 'MANAGER',
        businessId,
        allows: allowed,
        onDenied,
      }}
      controls={controls}
    />
  );
}
