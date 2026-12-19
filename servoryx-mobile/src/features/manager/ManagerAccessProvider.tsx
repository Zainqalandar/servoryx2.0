import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSession } from '../../services/session';
import { ApiError } from '../../services/http';
import { scopeLost } from '../owner/shared';
import { accessApi, type ScopedGrant } from './accessApi';

const accessRefreshMs = 12000;
async function allGrants(member: string, signal: AbortSignal) {
  const results: ScopedGrant[] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;
  do {
    const page = await accessApi.myGrants(member, cursor, signal);
    results.push(...page.items);
    cursor = page.page.nextCursor;
    if (cursor && seen.has(cursor)) throw new ApiError('INVALID_RESPONSE');
    if (cursor) seen.add(cursor);
  } while (cursor && !signal.aborted);
  return results;
}

function useAccessState() {
  const account = useSession(state =>
    state.session.state === 'active' && state.session.role === 'MANAGER'
      ? state.session.accountId
      : null,
  );
  const [selected, setSelected] = useState<string>();
  const [selectedBusiness, setSelectedBusiness] = useState<string>();
  const [notice, setNotice] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const memberships = useInfiniteQuery({
    queryKey: ['manager', account, 'memberships'],
    enabled: !!account,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => accessApi.mine(pageParam, signal),
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    refetchInterval: accessRefreshMs,
  });
  const members = memberships.data?.pages.flatMap(page => page.items) ?? [];
  const member = !scopeLost(memberships.error)
    ? members.find(item => item.id === (selected ?? members[0]?.id))
    : undefined;
  useEffect(() => {
    if (!selected && member) setSelected(member.id);
  }, [member, selected]);
  const grantsQuery = useQuery({
    queryKey: ['manager', account, 'grants', member?.id],
    enabled: !!member,
    queryFn: ({ signal }) => allGrants(member!.id, signal),
    refetchInterval: accessRefreshMs,
  });
  const grants = !grantsQuery.error ? grantsQuery.data ?? [] : [];
  const available = grants.filter(
    grant =>
      grant.active &&
      grant.targetAvailable &&
      grant.businessId &&
      grant.businessType,
  );
  const businesses = Array.from(
    new Map(
      available.map(grant => [
        grant.businessId!,
        {
          id: grant.businessId!,
          name: grant.businessName ?? 'Assigned business',
          type: grant.businessType!,
        },
      ]),
    ).values(),
  );
  const business =
    businesses.find(item => item.id === selectedBusiness) ?? businesses[0];
  const { refetch: refetchMembers } = memberships;
  const { refetch: refetchGrants } = grantsQuery;
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await refetchMembers();
      if (
        member &&
        result.data?.pages.some(page =>
          page.items.some(item => item.id === member.id),
        )
      ) {
        await refetchGrants();
      }
    } finally {
      setRefreshing(false);
    }
  }, [member, refetchMembers, refetchGrants]);
  const deny = useCallback(() => {
    setNotice(true);
    refresh();
  }, [refresh]);

  const signature = available
    .map(grant =>
      [grant.scope, grant.targetId, [...grant.actions].sort()].join(':'),
    )
    .sort()
    .join('|');
  const previous = useRef<{ memberId: string; signature: string } | null>(null);
  const invalidMember = !!selected && memberships.isSuccess && !member;
  const grantChanged =
    !!member &&
    grantsQuery.isSuccess &&
    previous.current?.memberId === member.id &&
    previous.current.signature !== signature;
  useEffect(() => {
    if (
      grantChanged ||
      invalidMember ||
      scopeLost(grantsQuery.error) ||
      scopeLost(memberships.error)
    )
      setNotice(true);
    if (member && grantsQuery.isSuccess)
      previous.current = { memberId: member.id, signature };
  }, [
    grantChanged,
    grantsQuery.error,
    grantsQuery.isSuccess,
    invalidMember,
    member,
    memberships.error,
    signature,
  ]);

  function switchCompany(id: string) {
    previous.current = null;
    setSelectedBusiness(undefined);
    setSelected(id);
    setNotice(false);
  }
  async function acknowledge() {
    await refresh();
    if (invalidMember) {
      setSelected(undefined);
      setSelectedBusiness(undefined);
    }
    setNotice(false);
  }

  return {
    account,
    members,
    memberships,
    member,
    grants,
    grantsQuery,
    businesses,
    business,
    notice:
      notice ||
      grantChanged ||
      invalidMember ||
      scopeLost(grantsQuery.error) ||
      scopeLost(memberships.error),
    scopeKey: [
      'manager',
      account,
      'operations',
      member?.id,
      business?.id,
      signature,
    ] as const,
    chooseBusiness: setSelectedBusiness,
    switchCompany,
    deny,
    refresh,
    refreshing,
    acknowledge,
  };
}

const ManagerContext = createContext<ReturnType<typeof useAccessState> | null>(
  null,
);
export function ManagerAccessProvider({ children }: React.PropsWithChildren) {
  const value = useAccessState();
  return (
    <ManagerContext.Provider value={value}>{children}</ManagerContext.Provider>
  );
}
export function useManagerAccess() {
  const context = useContext(ManagerContext);
  if (!context) throw new Error('Manager access must be inside its workspace.');
  return context;
}
export function useOptionalManagerAccess() {
  return useContext(ManagerContext);
}
