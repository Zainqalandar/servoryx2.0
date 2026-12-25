import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ChevronDownIcon } from '../../components/icons';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
} from '../../components/States';
import { Avatar, ChatRow, ChatPill } from './ChatViews';
import { SearchField } from '../../components/TextField';
import { useSession } from '../../services/session';
import {
  discardChatPages,
  readChatPage,
  rememberChatPage,
} from '../../services/chatPageCache';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { PublicList } from '../discovery/parts';
import { useManagerAccess } from '../manager/ManagerAccessProvider';
import { OwnerChoice, PageControls } from '../owner/shared';
import { Conversation, type ConversationAccess } from './Conversation';
import {
  conversationInbox,
  inquiryApi,
  type Inquiry,
  type ChatFilter,
} from './inquiryApi';
import type { InquiryStack } from './navigation';
import { InquiryAccessChanged, InquiryHeading } from './InquiryVisuals';

import {
  defaultInboxKey,
  denied,
  inquiryKeys,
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
  const client = useQueryClient();
  const { space } = useAppTheme();
  const account = useInquiryAccount();
  const focused = useIsFocused();
  const online = useSession(s => s.online);
  const customer = access.role === 'CUSTOMER';
  const manager = access.role === 'MANAGER';
  const [text, setText] = useState('');
  const [q, setQuery] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [ownerBusiness, setBusiness] = useState<string>();
  const [branchId, setBranch] = useState<string>();
  const [choose, setChoose] = useState<'business' | 'branch'>();
  const [pulling, setPulling] = useState(false);
  const businessId = access.businessId ?? ownerBusiness;
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const branches = useInquiryPages(
    [...access.key, 'branches'],
    (cursor, signal) => inquiryApi.branches(access.businessId, cursor, signal),
    focused && online && !customer,
  );
  const options = branches.data?.pages.flatMap(p => p.items) ?? [];
  const businesses = Array.from(
    new Map(
      options.map(b => [
        b.businessId,
        b.businessType === 'PLUMBING' ? 'Plumbing' : 'Electrical',
      ]),
    ).entries(),
  );
  const available = options.filter(
    b => !businessId || b.businessId === businessId,
  );
  const defaultList = !q && filter === 'all' && !branchId && !ownerBusiness;
  const cacheKey = defaultInboxKey(access.key, access.businessId);
  const page = useInquiryPages(
    [...access.key, 'list', businessId, branchId, q, filter],
    async (cursor, signal) => {
      const result = await inquiryApi.chats(
        { businessId, branchId, q: q || undefined, filter },
        cursor,
        signal,
      );
      if (defaultList && !cursor && !signal.aborted)
        rememberChatPage(cacheKey, {
          ...result,
          items: result.items.map(entry => ({
            ...entry,
            message: {
              ...entry.message,
              body: entry.message.body?.slice(0, 240) ?? null,
            },
          })),
        });
      return result;
    },
    focused && online,
    false,
    defaultList ? () => readChatPage(cacheKey, conversationInbox) : undefined,
  );
  const lost = denied(page.error) || denied(branches.error);
  const { onDenied } = access;
  const { refetch } = page;
  const { refetch: refreshBranches } = branches;
  const refresh = useCallback(async () => {
    if (!online) return;
    await Promise.all([
      refetch({ cancelRefetch: false }),
      customer ? undefined : refreshBranches({ cancelRefetch: false }),
    ]);
  }, [online, refetch, customer, refreshBranches]);
  async function pullToRefresh() {
    if (pulling || !online) return;
    setPulling(true);
    try {
      await refresh();
    } finally {
      setPulling(false);
    }
  }
  useEffect(() => {
    if (lost) {
      discardChatPages(access.key);
      onDenied?.();
    }
  }, [lost, onDenied, access.key]);
  const seen = new Set<string>();
  const key = (i: Inquiry) => i.customerId + '-' + i.branchId;
  const items = lost
    ? []
    : (page.data?.pages.flatMap(p => p.items) ?? []).filter(
        ({ inquiry: i }) => {
          if (seen.has(key(i)) || !(access.allows?.(i, false) ?? true))
            return false;
          seen.add(key(i));
          return true;
        },
      );
  const unread = page.data?.pages[0]?.unreadChats;
  const top = options[0] ?? items[0]?.identity;
  const choices =
    choose === 'business'
      ? businesses
      : available.map(b => [b.id, b.name] as const);
  const select = (id?: string) => {
    if (choose === 'business') {
      setBusiness(id);
      setBranch(undefined);
    } else setBranch(id);
    setChoose(undefined);
  };
  if (lost)
    return (
      <Screen bottomInset={false}>
        <InquiryHeading title="Messages" />
        <InquiryAccessChanged
          online={online}
          refreshing={pulling}
          refresh={pullToRefresh}
        />
      </Screen>
    );
  return (
    <PublicList
      grouped
      items={items}
      identify={e => key(e.inquiry)}
      refreshing={pulling}
      onRefresh={pullToRefresh}
      header={
        <View style={{ gap: space[8] }}>
          <InquiryHeading title="Messages" />
          {!online ? <OfflineBanner /> : null}
          {!customer && top ? (
            <View style={[styles.line, { gap: space[8] }]}>
              <Avatar small name={top.companyName} logo={top.logo} />
              <AppText variant="subtitle" style={styles.fill}>
                {top.companyName}
              </AppText>
              <AppText color="primary" variant="label">
                {manager ? 'Manager' : 'Owner'}
              </AppText>
            </View>
          ) : null}
          {controls}
          {!customer && options.length ? (
            <View style={{ gap: space[4] }}>
              {manager && available.length <= 4 && !branches.hasNextPage ? (
                <View style={[styles.wrap, { gap: space[8] }]}>
                  {available.length > 1 ? (
                    <ChatPill
                      label="All assigned"
                      active={!branchId}
                      select={() => setBranch(undefined)}
                    />
                  ) : null}
                  {available.length === 1 ? (
                    <AppText color="muted">{available[0].name}</AppText>
                  ) : (
                    available.map(b => (
                      <ChatPill
                        key={b.id}
                        label={b.name}
                        active={branchId === b.id}
                        select={() => setBranch(b.id)}
                      />
                    ))
                  )}
                </View>
              ) : (
                <View style={[styles.line, { gap: space[8] }]}>
                  {!manager ? (
                    <Button
                      compact
                      style={styles.fill}
                      icon={ChevronDownIcon}
                      label={
                        businesses.find(([id]) => id === businessId)?.[1] ??
                        'All businesses'
                      }
                      variant="secondary"
                      onPress={() =>
                        setChoose(
                          choose === 'business' ? undefined : 'business',
                        )
                      }
                    />
                  ) : null}
                  <Button
                    compact
                    style={styles.fill}
                    icon={ChevronDownIcon}
                    label={
                      available.find(b => b.id === branchId)?.name ??
                      (manager ? 'All assigned' : 'All branches')
                    }
                    variant="secondary"
                    onPress={() =>
                      setChoose(choose === 'branch' ? undefined : 'branch')
                    }
                  />
                </View>
              )}
              {choose ? (
                <>
                  <View style={[styles.wrap, { gap: space[8] }]}>
                    <ChatPill
                      label={
                        choose === 'business'
                          ? 'All businesses'
                          : manager
                          ? 'All assigned'
                          : 'All branches'
                      }
                      active={!(choose === 'business' ? businessId : branchId)}
                      select={() => select()}
                    />
                    {choices.map(([id, label]) => (
                      <ChatPill
                        key={id}
                        label={label}
                        active={
                          id === (choose === 'business' ? businessId : branchId)
                        }
                        select={() => select(id)}
                      />
                    ))}
                  </View>
                  <PageControls query={branches} />
                </>
              ) : null}
            </View>
          ) : null}
          {branches.error ? (
            <ErrorState
              title="Could not load branches"
              message="Refresh your branch filters."
              onRetry={refresh}
            />
          ) : null}
          <SearchField
            label="Search conversations"
            hideLabel
            value={text}
            onChangeText={setText}
            placeholder={
              customer
                ? 'Search company, branch or service'
                : 'Search customers'
            }
            maxLength={120}
          />
          <View style={[styles.wrap, { gap: space[8] }]}>
            <ChatPill
              label="All"
              active={filter === 'all'}
              select={() => setFilter('all')}
            />
            <ChatPill
              label={unread ? 'Unread  ' + unread : 'Unread'}
              active={filter === 'unread'}
              select={() => setFilter('unread')}
            />
            {!customer ? (
              <ChatPill
                label="Unanswered"
                active={filter === 'unanswered'}
                select={() => setFilter('unanswered')}
              />
            ) : null}
          </View>
          {page.error && !page.isFetchNextPageError ? (
            <ErrorState
              title="Could not load messages"
              message="Try again to load your conversations."
              onRetry={refresh}
            />
          ) : null}
        </View>
      }
      render={({ item }) => (
        <ChatRow
          entry={item}
          account={account}
          customer={customer}
          open={() => {
            client.setQueryData(
              [...access.key, 'detail', item.inquiry.id],
              item.inquiry,
            );
            navigation.navigate('Conversation', { inquiryId: item.inquiry.id });
          }}
        />
      )}
      empty={
        online && page.isPending ? (
          <LoadingState label="Loading messages…" />
        ) : page.isSuccess ? (
          <EmptyState
            title={
              q || filter !== 'all'
                ? 'No matching conversations'
                : 'No messages yet'
            }
            message={
              q || filter !== 'all'
                ? 'Try a different search or filter.'
                : customer
                ? 'Choose a service in Explore to message a company.'
                : 'Customer messages will appear here.'
            }
          />
        ) : undefined
      }
      footer={<PageControls query={page} />}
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
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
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
    if (access.account)
      discardChatPages(inquiryKeys(access.account, 'MANAGER'));
    setRestricted(true);
    refresh();
  }, [access.account, refresh]);
  useEffect(() => {
    if (changed && access.account) {
      discardChatPages(inquiryKeys(access.account, 'MANAGER'));
      setRestricted(true);
    }
    if (!memberId || grantsLoaded)
      previous.current = { member: memberId, signature };
  }, [access.account, changed, memberId, grantsLoaded, signature]);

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
      client.removeQueries({ queryKey: ['inquiries', account, 'delivery'] });
    };
  }, [client, account, scope, ready]);

  const controls = (
    <View style={{ gap: space[8] }}>
      {access.members.length > 1 || access.memberships.hasNextPage ? (
        <>
          <OwnerChoice
            label="Company"
            disclosure
            value={memberId ?? ''}
            options={access.members.map(entry => ({
              value: entry.id,
              label: entry.companyName,
            }))}
            onChange={id => {
              if (id !== memberId) discardChatPages(scope);
              access.switchCompany(id);
              setBusiness(undefined);
              setRestricted(false);
            }}
          />
          <PageControls query={access.memberships} />
        </>
      ) : null}
      {choices.length > 1 ? (
        <OwnerChoice
          label="Business"
          disclosure
          options={choices}
          value={businessId ?? ''}
          onChange={value => {
            if (value !== businessId) discardChatPages(scope);
            setBusiness(value);
            access.chooseBusiness(value);
          }}
        />
      ) : choices.length ? (
        <AppText variant="label" color="primary">
          {business?.label}
        </AppText>
      ) : null}
    </View>
  );
  if (!ready)
    return (
      <Screen bottomInset={false}>
        <InquiryHeading title="Messages" />
        {!online ? <OfflineBanner /> : null}
        {!restricted && !changed ? controls : null}
        {restricted || changed ? (
          <InquiryAccessChanged
            online={online}
            refreshing={access.refreshing}
            refresh={() => {
              refresh().then(() => setRestricted(false));
            }}
          />
        ) : access.memberships.isPending ||
          (!!memberId && access.grantsQuery.isPending) ? (
          <LoadingState label="Loading message access…" />
        ) : access.memberships.error || access.grantsQuery.error ? (
          <ErrorState
            title="Could not check message access"
            message="Refresh to check your current assignments."
            onRetry={() => {
              refresh();
            }}
          />
        ) : (
          <EmptyState
            title="No message access"
            message="Your Owner can grant message access for a business or branch."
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

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  fill: { flex: 1, minWidth: 0 },
});
