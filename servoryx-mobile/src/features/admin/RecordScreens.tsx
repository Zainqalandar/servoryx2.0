import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  BriefcaseBusinessIcon,
  PencilIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  TrashIcon,
  Building2Icon,
  DropletIcon,
  ListIcon,
  MapPinIcon,
  PackageIcon,
  UserRoundIcon,
  WrenchIcon,
  XIcon,
  ZapIcon,
  type LucideIcon,
} from '../../components/icons';
import { BottomActionBar, KeyboardForm } from '../../components/Screen';
import { OfflineBanner, Skeleton } from '../../components/States';
import { Card, FilterChip, SectionHeader } from '../../components/Surfaces';
import { SearchField, TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import { BackHeader, PublicList } from '../discovery/parts';
import {
  OrganisationProfile,
  useOrganisationSelection,
} from './OrganisationProfile';
import { RecordDecision } from './RecordDecision';
import {
  AccountProfile,
  BranchProfile,
  Field,
  LatestDecision,
  ListingProfile,
  styles as profileStyles,
} from './RecordProfiles';
import { ChatHeader } from '../inquiries/parts';
import {
  adminApi,
  categoryName,
  decisionNote,
  recordKind,
  type AdminRecord,
  type RecordKind,
} from './api';
import {
  AdminChoices,
  AdminHeading,
  AdminPanel,
  AdminTile,
} from './AdminVisuals';
import {
  AuditHistory,
  changesFor,
  formatStatus,
  kindLabel,
  LoadPanel,
  operationError,
  Queue,
  showDate,
  StateBadge,
  useAdminData,
  useOperation,
} from './shared';

const plural: Record<RecordKind, string> = {
  ACCOUNT: 'Accounts',
  COMPANY: 'Companies',
  BUSINESS: 'Businesses',
  BRANCH: 'Branches',
  SERVICE: 'Services',
  PRODUCT: 'Products',
  CATEGORY: 'Service categories',
};
const recordIcon: Record<RecordKind, LucideIcon> = {
  ACCOUNT: UserRoundIcon,
  COMPANY: Building2Icon,
  BUSINESS: BriefcaseBusinessIcon,
  BRANCH: MapPinIcon,
  SERVICE: WrenchIcon,
  PRODUCT: PackageIcon,
  CATEGORY: ListIcon,
};
const searchPlaceholder: Partial<Record<RecordKind, string>> = {
  ACCOUNT: 'Search by name or email',
  BUSINESS: 'Search by name or business type',
  BRANCH: 'Search by name or city',
  CATEGORY: 'Search by name or business type',
};

export function AdminRecords({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'AdminRecords'>) {
  const fixed = route.params?.kind;
  const parent = route.params?.parentId;
  const [kind, setKind] = useState<RecordKind>(fixed ?? 'ACCOUNT');
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const { colors, radius, sizes, space } = useAppTheme();
  const categories = kind === 'CATEGORY';
  const online = useSession(state => state.online);
  const term = input.trim();
  const title = plural[kind].toLowerCase();
  useEffect(() => {
    if (term === search) return;
    const timer = setTimeout(() => setSearch(term), 300);
    return () => clearTimeout(timer);
  }, [search, term]);
  function clearSearch() {
    setInput('');
    setSearch('');
  }
  return (
    <Queue
      title={title}
      parts={['records', kind, parent ?? 'all', search]}
      read={(cursor, signal) =>
        adminApi.records(kind, parent, search, cursor, signal)
      }
      search={{ term: search, pending: term !== search }}
      heading={
        <ChatHeader title="Administration" onBack={navigation.goBack} compact />
      }
      dock={
        categories ? (
          <BottomActionBar>
            <Button
              label="Add category"
              disabled={!online}
              onPress={() => navigation.navigate('AdminCategory')}
            />
          </BottomActionBar>
        ) : undefined
      }
      header={
        <>
          <AdminHeading
            title={fixed ? plural[fixed] : 'Platform records'}
            description={route.params?.title}
          />
          {!fixed ? (
            <View style={{ gap: space[8] }}>
              <SectionHeader title="Record type" />
              <AdminChoices
                value={kind}
                onChange={next => {
                  if (next === kind) return;
                  setKind(next);
                  clearSearch();
                }}
                options={recordKind.options.map(value => ({
                  value,
                  label: value === 'CATEGORY' ? 'Categories' : plural[value],
                  icon: recordIcon[value],
                }))}
              />
            </View>
          ) : null}
          <SearchField
            label={`Search ${title}`}
            hideLabel
            placeholder={searchPlaceholder[kind] ?? `Search ${title}`}
            value={input}
            onChangeText={value => {
              if (value.trim()) setInput(value);
              else clearSearch();
            }}
            onSubmitEditing={() => setSearch(term)}
            submitBehavior="blurAndSubmit"
            maxLength={160}
            autoCapitalize="none"
            autoCorrect={false}
            editable={online}
            trailing={
              input ? (
                <IconButton
                  icon={XIcon}
                  label="Clear record search"
                  onPress={clearSearch}
                />
              ) : undefined
            }
          />
          {categories ? (
            <AdminPanel tone="feature">
              <AppText variant="subtitle" color="onFeature">
                Supported business types
              </AppText>
              <View style={[styles.filters, { gap: space[8] }]}>
                {[
                  { label: 'Plumbing', Icon: DropletIcon },
                  { label: 'Electrical', Icon: ZapIcon },
                ].map(({ label, Icon }) => (
                  <View
                    key={label}
                    style={[
                      styles.typeChip,
                      {
                        gap: space[4],
                        padding: space[4],
                        paddingHorizontal: space[8],
                        backgroundColor: colors.onFeature + '1D',
                        borderRadius: radius.pill,
                      },
                    ]}
                  >
                    <Icon
                      accessible={false}
                      size={sizes.smallIcon}
                      color={colors.featureProgress}
                    />
                    <AppText variant="label" color="onFeature">
                      {label}
                    </AppText>
                  </View>
                ))}
              </View>
            </AdminPanel>
          ) : null}
        </>
      }
      renderListHeader={total => (
        <View style={{ gap: space[4] }}>
          {total !== undefined ? (
            <AppText
              variant="label"
              color="muted"
              accessibilityLiveRegion="polite"
            >
              {total.toLocaleString()}{' '}
              {total === 1 ? 'total record' : 'total records'}
            </AppText>
          ) : null}
          {!fixed || categories ? (
            <SectionHeader title={categories ? 'Categories' : plural[kind]} />
          ) : null}
        </View>
      )}
      render={item => {
        const description =
          [
            item.role && formatStatus(item.role) + ' account',
            item.businessType && formatStatus(item.businessType),
            item.city,
            item.countryCode,
          ]
            .filter(Boolean)
            .join(' · ') || kindLabel[item.kind];
        const Icon = categories
          ? item.businessType === 'ELECTRICAL'
            ? ZapIcon
            : DropletIcon
          : recordIcon[item.kind];
        return (
          <AdminTile
            title={item.name}
            description={description}
            icon={Icon}
            label={`Inspect ${kindLabel[kind].toLowerCase()}: ${item.name}`}
            hint={`${description}. ${formatStatus(item.state)}`}
            onPress={() =>
              navigation.navigate('AdminRecordDetail', { kind, id: item.id })
            }
          >
            <StateBadge value={item.state} />
            {item.verificationStatus ? (
              <AppText variant="meta">
                Verification · {formatStatus(item.verificationStatus)}
              </AppText>
            ) : null}
          </AdminTile>
        );
      }}
    />
  );
}

export function AdminRecordHistory({
  route,
  navigation,
}: NativeStackScreenProps<AppStack, 'AdminRecordHistory'>) {
  const target = route.params;
  const { query, data, online, blocked } = useAdminData(
    ['record-detail', target.kind, target.id],
    signal => adminApi.record(target, signal),
  );
  return (
    <KeyboardForm>
      <ChatHeader title="Audit history" compact onBack={navigation.goBack} />
      {data ? (
        <>
          <SectionHeader
            title={data.name}
            description={
              data.role
                ? formatStatus(data.role) + ' account'
                : kindLabel[data.kind]
            }
          />
          {data.audit.length ? (
            <AuditHistory items={data.audit} />
          ) : (
            <AppText color="muted">No decisions yet</AppText>
          )}
        </>
      ) : (
        <LoadPanel
          label="audit history"
          online={online}
          blocked={blocked}
          failed={query.error}
          pending={query.isPending || query.isFetching}
          retry={() => {
            query.refetch();
          }}
        />
      )}
    </KeyboardForm>
  );
}

export function AdminRecordDetail({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'AdminRecordDetail'>) {
  const target = route.params;
  const deletion = useOperation();
  const client = useQueryClient();
  const [managing, setManaging] = useState(false);
  const [note, setNote] = useState('');
  const selection = useOrganisationSelection();
  function closeDecision() {
    setManaging(false);
    setNote('');
  }
  const { space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const { key, query, data, online, blocked, saved } = useAdminData(
    ['record-detail', target.kind, target.id],
    signal => adminApi.record(target, signal),
  );
  useEffect(() => {
    if (blocked) closeDecision();
  }, [blocked]);
  function confirmCategoryDeletion(category: AdminRecord) {
    Alert.alert(
      'Delete category?',
      `“${category.name}” will be permanently deleted if no services use it.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete category',
          style: 'destructive',
          onPress: () =>
            deletion.run(
              signal => adminApi.deleteCategory(category.id, signal),
              () => {
                const scope = key.slice(0, 2);
                const lists = { queryKey: [...scope, 'records', 'CATEGORY'] };
                client.setQueriesData<
                  InfiniteData<{ items: { id: string }[]; total?: number }>
                >(lists, current => {
                  if (
                    !current?.pages.some(page =>
                      page.items.some(item => item.id === category.id),
                    )
                  ) {
                    return current;
                  }
                  return {
                    ...current,
                    pages: current.pages.map(page => ({
                      ...page,
                      items: page.items.filter(item => item.id !== category.id),
                      total:
                        page.total === undefined
                          ? undefined
                          : Math.max(0, page.total - 1),
                    })),
                  };
                });
                client.invalidateQueries(lists);
                client.removeQueries({ queryKey: key, exact: true });
                client.removeQueries({
                  queryKey: [...scope, 'category-edit', category.id],
                  exact: true,
                });
                navigation.goBack();
              },
            ),
        },
      ],
      { cancelable: true },
    );
  }
  const categoryInUse =
    deletion.error instanceof ApiError &&
    deletion.error.details.some(detail => detail.code === 'category_in_use');
  const label =
    target.kind === 'CATEGORY' ? 'Category' : kindLabel[target.kind];
  const heading = (
    <View style={[profileStyles.row, { gap: space[8] }]}>
      <View style={profileStyles.fill}>
        <BackHeader
          inline
          title={label + ' details'}
          onBack={navigation.goBack}
        />
      </View>
      {data ? (
        <View>
          <StateBadge value={data.state} />
        </View>
      ) : null}
    </View>
  );
  if (!data)
    return (
      <KeyboardForm>
        {heading}
        {online && query.isPending ? (
          <Skeleton label={'Loading ' + label.toLowerCase()} />
        ) : (
          <LoadPanel
            label={label.toLowerCase()}
            online={online}
            blocked={blocked}
            failed={query.error}
            pending={query.isFetching || query.isPending}
            retry={() => {
              query.refetch();
            }}
          />
        )}
      </KeyboardForm>
    );
  const canChange =
    data.role !== 'ADMIN' && changesFor(data.kind, data.state).length > 0;
  const stacked = width < 360 || fontScale > 1.1;
  const dock = (
    <BottomActionBar>
      <View style={[!stacked && profileStyles.row, { gap: space[8] }]}>
        <Button
          label="History"
          variant="secondary"
          icon={RotateCcwIcon}
          disabled={deletion.busy}
          style={!stacked && !canChange ? profileStyles.fill : undefined}
          onPress={() => navigation.navigate('AdminRecordHistory', target)}
        />
        {canChange ? (
          <Button
            label="Manage status"
            icon={SlidersHorizontalIcon}
            style={!stacked ? profileStyles.fill : undefined}
            disabled={deletion.busy}
            onPress={() => setManaging(true)}
          />
        ) : null}
      </View>
    </BottomActionBar>
  );
  return (
    <>
      {data.kind === 'COMPANY' || data.kind === 'BUSINESS' ? (
        <OrganisationProfile
          selection={selection}
          data={data}
          heading={heading}
          dock={dock}
        />
      ) : (
        <PublicList
          heading={heading}
          dock={dock}
          items={[]}
          identify={() => ''}
          render={() => null}
          header={
            <View style={{ gap: space[16] }}>
              {data.kind === 'ACCOUNT' ? (
                <AccountProfile data={data} />
              ) : data.kind === 'BRANCH' ? (
                <BranchProfile data={data} />
              ) : data.kind === 'CATEGORY' ? (
                <>
                  <CompanyGroup>
                    <CompanyRow
                      title={data.name}
                      detail={
                        data.businessType
                          ? formatStatus(data.businessType) +
                            ' service category'
                          : label
                      }
                      icon={
                        data.businessType === 'ELECTRICAL'
                          ? ZapIcon
                          : DropletIcon
                      }
                      tone={
                        data.businessType === 'ELECTRICAL'
                          ? 'electrical'
                          : 'plumbing'
                      }
                    />
                  </CompanyGroup>
                  <CompanyGroup title="Category information">
                    <Field
                      label="Business type"
                      value={
                        data.businessType
                          ? formatStatus(data.businessType)
                          : null
                      }
                    />
                    <Field label="Created" value={showDate(data.createdAt)} />
                  </CompanyGroup>
                  <CompanyGroup title="Category settings">
                    <CompanyRow
                      title="Edit category name"
                      icon={PencilIcon}
                      detail="Keep the same business type"
                      onPress={
                        deletion.busy
                          ? undefined
                          : () =>
                              navigation.navigate('AdminCategory', {
                                id: data.id,
                              })
                      }
                    />
                  </CompanyGroup>
                  <LatestDecision data={data} />
                  <Card style={{ padding: space[12] }}>
                    <Button
                      label="Delete category"
                      icon={TrashIcon}
                      variant="dangerGhost"
                      loading={deletion.busy}
                      onPress={() => confirmCategoryDeletion(data)}
                    />
                    {deletion.error ? (
                      <AppText color="danger" accessibilityRole="alert">
                        {categoryInUse
                          ? 'Services use this category. You can deactivate it or remove its service assignments before deleting.'
                          : 'Could not delete the category. Try again.'}
                      </AppText>
                    ) : (
                      <AppText variant="meta" color="muted">
                        Only unused categories can be deleted.
                      </AppText>
                    )}
                  </Card>
                </>
              ) : (
                <ListingProfile data={data} />
              )}
            </View>
          }
        />
      )}
      {managing && data.role !== 'ADMIN' ? (
        <RecordDecision
          data={data}
          saved={saved}
          note={note}
          setNote={setNote}
          close={closeDecision}
          reloading={query.isRefetching}
          reload={async () => {
            const result = await query.refetch();
            return result.isSuccess ? result.data : undefined;
          }}
        />
      ) : null}
    </>
  );
}

export function AdminCategory({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'AdminCategory'>) {
  const id = route.params?.id;
  return id ? (
    <CategoryLoader id={id} onBack={navigation.goBack} />
  ) : (
    <CategoryForm onBack={navigation.goBack} />
  );
}

function CategoryLoader({ id, onBack }: { id: string; onBack: () => void }) {
  const { query, data, online, blocked } = useAdminData(
    ['category-edit', id],
    signal => adminApi.record({ kind: 'CATEGORY', id }, signal),
  );
  if (data)
    return <CategoryForm key={data.id} existing={data} onBack={onBack} />;
  return (
    <KeyboardForm topInset>
      <ChatHeader title="Edit category" onBack={onBack} />
      <LoadPanel
        label="service category"
        online={online}
        blocked={blocked}
        failed={query.error}
        pending={query.isPending || query.isFetching}
        retry={() => {
          query.refetch();
        }}
      />
    </KeyboardForm>
  );
}

function CategoryForm({
  existing,
  onBack,
}: {
  existing?: AdminRecord;
  onBack: () => void;
}) {
  const { space } = useAppTheme();
  const client = useQueryClient();
  const online = useSession(state => state.online);
  const operation = useOperation();
  const [type, setType] = useState<'PLUMBING' | 'ELECTRICAL'>(
    existing?.businessType ?? 'PLUMBING',
  );
  const [name, setName] = useState(existing?.name ?? '');
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState(false);
  const parsedName = categoryName.safeParse(name);
  const parsedNote = decisionNote.safeParse(note);
  return (
    <KeyboardForm topInset>
      <ChatHeader
        title={existing ? 'Edit category' : 'Add category'}
        onBack={onBack}
      />
      {!online ? <OfflineBanner /> : null}
      <Card>
        <SectionHeader title="Business type" />
        {!existing ? (
          <View style={[styles.filters, { gap: space[8] }]}>
            {(['PLUMBING', 'ELECTRICAL'] as const).map(value => (
              <FilterChip
                key={value}
                label={formatStatus(value)}
                selected={type === value}
                selection="radio"
                onPress={() => setType(value)}
              />
            ))}
          </View>
        ) : (
          <AppText>{formatStatus(type)}</AppText>
        )}
        <TextField
          label="Category name"
          maxLength={120}
          value={name}
          editable={!operation.busy}
          onChangeText={setName}
          error={checked ? parsedName.error?.issues[0]?.message : undefined}
        />
        {existing ? (
          <TextField
            label="Decision note"
            maxLength={1000}
            multiline
            value={note}
            editable={!operation.busy}
            onChangeText={setNote}
            error={checked ? parsedNote.error?.issues[0]?.message : undefined}
          />
        ) : null}
        {operation.error ? (
          <AppText color="danger" accessibilityRole="alert">
            {operationError(operation.error)}
          </AppText>
        ) : null}
        <Button
          label="Save category"
          disabled={!online}
          loading={operation.busy}
          onPress={() => {
            setChecked(true);
            if (!parsedName.success || (existing && !parsedNote.success))
              return;
            const value = existing
              ? {
                  id: existing.id,
                  name: parsedName.data,
                  expectedName: existing.name,
                  note: parsedNote.data!,
                }
              : { name: parsedName.data, businessType: type };
            operation.run(
              signal => adminApi.category(value, signal),
              () => {
                client.invalidateQueries({ queryKey: ['admin'] });
                onBack();
              },
            );
          }}
        />
      </Card>
    </KeyboardForm>
  );
}
const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap' },
  typeChip: { flexDirection: 'row', alignItems: 'center' },
});
