import React, { useMemo, useRef, useState } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import {
  ArrowRightIcon,
  Building2Icon,
  DropletIcon,
  MailIcon,
  MapPinIcon,
  PackageIcon,
  PhoneIcon,
  UserRoundIcon,
  WrenchIcon,
  ZapIcon,
} from '../../components/icons';
import { Card, FilterChip, StatusBadge } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CompanyBranchMap } from '../discovery/CompanyBranchMap';
import { CompanyTabs, type CompanyTab } from '../discovery/CompanyProfileTabs';
import { PageFooter, PublicList } from '../discovery/parts';
import { denied, useInquiryAccount } from '../inquiries/queries';
import { adminApi, type AdminRecord } from './api';
import {
  Created,
  Field,
  Identity,
  styles,
  TradePhoto,
  useRecordLinks,
} from './RecordProfiles';
import { formatStatus, LoadPanel, StateBadge } from './shared';

type Branch = Awaited<ReturnType<typeof adminApi.records>>['items'][number];
type Trade = NonNullable<AdminRecord['businessType']>;
function useBranches(parentId?: string) {
  const account = useInquiryAccount();
  return useInfiniteQuery({
    queryKey: ['admin', account, 'records', 'BRANCH', parentId, ''],
    enabled: !!account && !!parentId,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      adminApi.records('BRANCH', parentId, '', pageParam, signal),
    getNextPageParam: page => page.page.nextCursor ?? undefined,
  });
}
function countOf(q: ReturnType<typeof useBranches>) {
  if (q.isError && !q.isFetchNextPageError) return undefined;
  return q.data?.pages.at(-1)?.total;
}
function branches(
  pages:
    | NonNullable<ReturnType<typeof useBranches>['data']>['pages']
    | undefined,
  data: AdminRecord,
  parentId?: string,
) {
  if (!parentId || !pages) return [];
  const companyId = data.kind === 'COMPANY' ? data.id : data.companyId;
  return pages
    .flatMap(page => page.items)
    .filter(row => row.businessId === parentId && row.companyId === companyId);
}
function BranchFooter({ query }: { query: ReturnType<typeof useBranches> }) {
  return query.isPending ||
    (query.isError && !query.isFetchNextPageError) ||
    denied(query.error) ? (
    <LoadPanel
      label="branches"
      online
      blocked={denied(query.error)}
      pending={query.isPending}
      failed={query.error}
      retry={() => {
        query.refetch();
      }}
    />
  ) : (
    <PageFooter
      more={query.hasNextPage}
      pending={query.isFetchingNextPage}
      failed={query.isFetchNextPageError}
      load={() => {
        query.fetchNextPage();
      }}
    />
  );
}
const withCount = (label: string, count?: number) =>
  count === undefined ? label : label + ' (' + count + ')';

export function useOrganisationSelection() {
  const [tab, setTab] = useState<CompanyTab>('Branches');
  const [filter, setFilter] = useState<Trade>();
  const [selectedId, select] = useState<string>();
  return { tab, setTab, filter, setFilter, selectedId, select };
}

export function OrganisationProfile({
  selection,
  data,
  heading,
  dock,
}: {
  selection: ReturnType<typeof useOrganisationSelection>;
  data: AdminRecord;
  heading: React.ReactElement;
  dock: React.ReactElement;
}) {
  const { colors, space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const { inspect, list } = useRecordLinks(data);
  const ref = useRef<FlatList<Branch>>(null);
  const company = data.kind === 'COMPANY';
  const d = data.details;
  const { tab, setTab, filter, setFilter, selectedId, select } = selection;
  const electricId = company
    ? d.businesses?.find(b => b.type === 'ELECTRICAL')?.id
    : data.id;
  const plumbingId = company
    ? d.businesses?.find(b => b.type === 'PLUMBING')?.id
    : undefined;
  const first = useBranches(electricId);
  const second = useBranches(plumbingId);
  const firstTotal = electricId ? countOf(first) : 0;
  const secondTotal = plumbingId ? countOf(second) : 0;
  const total =
    firstTotal !== undefined && secondTotal !== undefined
      ? firstTotal + secondTotal
      : undefined;
  const selectedQueries = [
    ...(electricId && filter !== 'PLUMBING' ? [first] : []),
    ...(plumbingId && filter !== 'ELECTRICAL' ? [second] : []),
  ];
  const firstPages = denied(first.error) ? undefined : first.data?.pages;
  const secondPages = denied(second.error) ? undefined : second.data?.pages;
  const items = useMemo(() => {
    const rows = [
      ...(filter === 'PLUMBING' ? [] : branches(firstPages, data, electricId)),
      ...(filter === 'ELECTRICAL'
        ? []
        : branches(secondPages, data, plumbingId)),
    ];
    return Array.from(new Map(rows.map(item => [item.id, item])).values());
  }, [data, electricId, plumbingId, firstPages, secondPages, filter]);
  const pins = useMemo(
    () =>
      items.flatMap(item =>
        item.coordinates
          ? [{ id: item.id, name: item.name, location: item.coordinates }]
          : [],
      ),
    [items],
  );
  const selected = company
    ? items.find(item => item.id === selectedId) ?? items[0]
    : undefined;
  function tradeOf(item: Branch) {
    return company
      ? item.businessId === electricId
        ? 'Electrical'
        : 'Plumbing'
      : item.city;
  }
  function choose(id: string) {
    select(id);
    ref.current?.scrollToOffset({ offset: 0, animated: false });
  }
  const about = tab === 'About';
  const unavailable = company && !d.businesses;
  return (
    <PublicList<Branch>
      listRef={ref}
      heading={heading}
      dock={dock}
      items={about ? [] : items.filter(item => item.id !== selected?.id)}
      identify={item => item.id}
      render={({ item }) => (
        <CompanyGroup>
          <CompanyRow
            title={item.name}
            icon={
              company
                ? item.businessId === electricId
                  ? ZapIcon
                  : DropletIcon
                : MapPinIcon
            }
            tone={
              company
                ? item.businessId === electricId
                  ? 'electrical'
                  : 'plumbing'
                : 'primary'
            }
            detail={tradeOf(item) ?? undefined}
            accessibilityLabel={
              (company ? 'Select ' : 'View branch ') +
              item.name +
              ', ' +
              formatStatus(item.state)
            }
            onPress={() =>
              company ? choose(item.id) : inspect('BRANCH', item.id)
            }
          >
            <StateBadge value={item.state} />
          </CompanyRow>
        </CompanyGroup>
      )}
      header={
        <View style={{ gap: space[12] }}>
          {company ? (
            <>
              <Identity data={data}>
                {data.verificationStatus === 'VERIFIED' ? (
                  <StatusBadge
                    label="Verified company"
                    verified
                    tone="success"
                  />
                ) : data.verificationStatus ? (
                  <StateBadge value={data.verificationStatus} />
                ) : null}
              </Identity>
              <AppText variant="meta" color="muted">
                {[
                  d.employeeCount != null
                    ? d.employeeCount +
                      (d.employeeCount === 1 ? ' employee' : ' employees')
                    : null,
                  d.businesses?.map(b => formatStatus(b.type)).join(' & '),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
              <CompanyTabs
                tab={tab}
                total={unavailable ? undefined : total}
                onChange={value => {
                  setTab(value);
                  ref.current?.scrollToOffset({ offset: 0, animated: false });
                }}
              />
              {unavailable ? (
                <Button
                  label="Businesses"
                  variant="secondary"
                  onPress={() => list('BUSINESS')}
                />
              ) : null}
              {about ? (
                <>
                  {d.description ? (
                    <Card
                      style={{
                        padding: space[12],
                        backgroundColor: colors.primarySoft,
                      }}
                    >
                      <AppText>{d.description}</AppText>
                    </Card>
                  ) : null}
                  <CompanyGroup title="Businesses">
                    {d.businesses?.map(b => {
                      const electric = b.type === 'ELECTRICAL';
                      const count = electric ? firstTotal : secondTotal;
                      return (
                        <CompanyRow
                          key={b.id}
                          icon={electric ? ZapIcon : DropletIcon}
                          tone={electric ? 'electrical' : 'plumbing'}
                          title={formatStatus(b.type)}
                          detail={b.name}
                          action={
                            count === undefined
                              ? undefined
                              : count + (count === 1 ? ' branch' : ' branches')
                          }
                          onPress={() => inspect('BUSINESS', b.id)}
                        >
                          {!b.active ? <StateBadge value="DISABLED" /> : null}
                        </CompanyRow>
                      );
                    })}
                  </CompanyGroup>
                  <CompanyGroup title="Company information">
                    {data.ownerId ? (
                      <CompanyRow
                        title={d.ownerName ?? 'Owner account'}
                        detail="Owner account"
                        icon={UserRoundIcon}
                        onPress={() => inspect('ACCOUNT', data.ownerId!)}
                      />
                    ) : null}
                    {d.address ? (
                      <Field
                        icon={MapPinIcon}
                        label="Address"
                        value={d.address}
                      />
                    ) : null}
                    {d.contactEmail ? (
                      <Field
                        icon={MailIcon}
                        label="Email"
                        value={d.contactEmail}
                      />
                    ) : null}
                    {d.contactPhone ? (
                      <Field
                        icon={PhoneIcon}
                        label="Phone"
                        value={d.contactPhone}
                      />
                    ) : null}
                  </CompanyGroup>
                  <Created data={data} />
                </>
              ) : (
                <>
                  {pins.length && selected ? (
                    <CompanyBranchMap
                      items={pins}
                      selectedId={selected.id}
                      select={choose}
                      online
                      compact
                      markerAction="Select"
                    />
                  ) : null}
                  {electricId && plumbingId ? (
                    <View style={[styles.wrap, { gap: space[8] }]}>
                      {([undefined, 'ELECTRICAL', 'PLUMBING'] as const).map(
                        type => {
                          const count =
                            type === 'ELECTRICAL'
                              ? firstTotal
                              : type === 'PLUMBING'
                              ? secondTotal
                              : total;
                          return (
                            <FilterChip
                              key={type ?? 'all'}
                              selection="radio"
                              label={
                                (type ? formatStatus(type) : 'All') +
                                (count === undefined ? '' : ' ' + count)
                              }
                              selected={filter === type}
                              onPress={() => {
                                setFilter(type);
                                select(undefined);
                              }}
                            />
                          );
                        },
                      )}
                    </View>
                  ) : null}
                  {selected ? (
                    <Card
                      style={{
                        padding: space[12],
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      }}
                    >
                      <View
                        style={[
                          width >= 360 && fontScale <= 1.1 && styles.row,
                          { gap: space[8] },
                        ]}
                      >
                        <View
                          style={
                            width >= 360 && fontScale <= 1.1
                              ? styles.fill
                              : undefined
                          }
                        >
                          <AppText variant="label" color="primary">
                            Selected branch
                          </AppText>
                          <AppText variant="subtitle">{selected.name}</AppText>
                          <AppText variant="meta" color="muted">
                            {tradeOf(selected)} · {formatStatus(selected.state)}
                          </AppText>
                        </View>
                        <Button
                          label="View branch"
                          compact
                          icon={ArrowRightIcon}
                          onPress={() => inspect('BRANCH', selected.id)}
                        />
                      </View>
                    </Card>
                  ) : null}
                </>
              )}
            </>
          ) : (
            <>
              <Card style={styles.photoCard}>
                <TradePhoto data={data} />
                <View style={{ padding: space[16], gap: space[8] }}>
                  <Identity data={data}>
                    {data.companyId ? (
                      <Button
                        label={d.companyName ?? 'Parent company'}
                        icon={Building2Icon}
                        compact
                        variant="ghost"
                        onPress={() => inspect('COMPANY', data.companyId!)}
                      />
                    ) : null}
                  </Identity>
                  {!d.cover && data.businessType ? (
                    <AppText variant="label" color="primary">
                      {formatStatus(data.businessType)}
                    </AppText>
                  ) : null}
                  {d.description ? <AppText>{d.description}</AppText> : null}
                </View>
              </Card>
              <CompanyGroup title="Catalogue">
                <CompanyRow
                  icon={WrenchIcon}
                  title="Services"
                  action={d.catalogue?.services.toString()}
                  onPress={() => list('SERVICE')}
                />
                <CompanyRow
                  icon={PackageIcon}
                  title="Products"
                  action={d.catalogue?.products.toString()}
                  onPress={() => list('PRODUCT')}
                />
              </CompanyGroup>
              <View style={[styles.row, { gap: space[8] }]}>
                <AppText variant="subtitle" style={styles.fill}>
                  {withCount('Branches', total)}
                </AppText>
                <Button
                  label="All branches"
                  variant="ghost"
                  compact
                  onPress={() => list('BRANCH')}
                />
              </View>
            </>
          )}
          {!about &&
          !unavailable &&
          !items.length &&
          selectedQueries.every(q => q.isSuccess) ? (
            <AppText color="muted">No branches here.</AppText>
          ) : null}
        </View>
      }
      footer={
        !about ? (
          <View style={{ gap: space[12] }}>
            {selectedQueries.map((query, index) => (
              <BranchFooter key={index} query={query} />
            ))}
            {!company ? <Created data={data} /> : null}
          </View>
        ) : undefined
      }
    />
  );
}
