import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { Card, FilterChip, SectionHeader } from '../../components/Surfaces';
import { TextField } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ChatHeader } from '../inquiries/parts';
import {
  adminApi,
  categoryName,
  decisionNote,
  recordKind,
  type AdminRecord,
  type ModerationState,
  type RecordKind,
} from './api';
import {
  AuditHistory,
  changesFor,
  DecisionForm,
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
  PORTFOLIO: 'Portfolio posts',
  PRODUCT: 'Products',
  CATEGORY: 'Service categories',
};

export function AdminRecords({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'AdminRecords'>) {
  const fixed = route.params?.kind;
  const parent = route.params?.parentId;
  const [kind, setKind] = useState<RecordKind>(fixed ?? 'ACCOUNT');
  const { space } = useAppTheme();
  return (
    <Queue
      title={plural[kind].toLowerCase()}
      parts={['records', kind, parent ?? 'all']}
      read={(cursor, signal) => adminApi.records(kind, parent, cursor, signal)}
      header={
        <>
          <ChatHeader
            title={fixed ? plural[fixed] : 'Platform records'}
            onBack={navigation.goBack}
          />
          {route.params?.title ? (
            <AppText color="muted">{route.params.title}</AppText>
          ) : null}
          {!fixed ? (
            <View style={[styles.filters, { gap: space[8] }]}>
              {recordKind.options.map(value => (
                <FilterChip
                  key={value}
                  label={plural[value]}
                  selected={kind === value}
                  selection="radio"
                  onPress={() => setKind(value)}
                />
              ))}
            </View>
          ) : null}
          {kind === 'CATEGORY' ? (
            <Card>
              <SectionHeader title="Supported business types" />
              <AppText>Plumbing · Electrical</AppText>
              <Button
                label="Add category"
                onPress={() => navigation.navigate('AdminCategory')}
              />
            </Card>
          ) : null}
        </>
      }
      render={item => (
        <Card>
          <StateBadge value={item.state} />
          <SectionHeader
            title={item.name}
            description={
              [
                item.role && formatStatus(item.role),
                item.businessType && formatStatus(item.businessType),
                item.city,
                item.countryCode,
              ]
                .filter(Boolean)
                .join(' · ') || kindLabel[item.kind]
            }
          />
          {item.verificationStatus ? (
            <AppText variant="meta">
              Verification · {formatStatus(item.verificationStatus)}
            </AppText>
          ) : null}
          <AppText variant="meta" color="muted">
            {showDate(item.createdAt)}
          </AppText>
          <Button
            label={'Inspect ' + kindLabel[kind].toLowerCase()}
            variant="secondary"
            onPress={() =>
              navigation.navigate('AdminRecordDetail', { kind, id: item.id })
            }
          />
        </Card>
      )}
    />
  );
}

const prompts: Record<ModerationState, string> = {
  ACTIVE: 'Activate',
  BLOCKED: 'Block',
  DISABLED: 'Deactivate',
  HIDDEN: 'Hide',
  REMOVED: 'Remove',
  VISIBLE: 'Make visible',
};

function Details({ data }: { data: AdminRecord }) {
  const d = data.details;
  const fields = [
    { label: 'Email', value: data.email },
    { label: 'Role', value: data.role && formatStatus(data.role) },
    {
      label: 'Business type',
      value: data.businessType && formatStatus(data.businessType),
    },
    {
      label: 'Verification',
      value: data.verificationStatus && formatStatus(data.verificationStatus),
    },
    {
      label: 'Publication',
      value:
        data.published === null
          ? null
          : data.published
          ? 'Published by company'
          : 'Unpublished by company',
    },
    { label: 'Address', value: d.address },
    { label: 'City', value: data.city },
    { label: 'Country', value: data.countryCode },
    {
      label: 'Contact',
      value: [d.contactPhone, d.contactEmail].filter(Boolean).join(' · '),
    },
    { label: 'Employees', value: d.employeeCount?.toLocaleString() },
    { label: 'Timezone', value: d.timezone },
    { label: 'Currency', value: d.currency },
    { label: 'Coverage', value: d.serviceAreas.join(', ') },
    {
      label: 'Coordinates',
      value: d.location && `${d.location.latitude}, ${d.location.longitude}`,
    },
    {
      label: 'Price',
      value: d.price && `${d.price.currencyCode} ${d.price.amount}`,
    },
  ].filter(field => field.value?.length);
  return (
    <>
      <Card>
        <StateBadge value={data.state} />
        <SectionHeader title={data.name} description={kindLabel[data.kind]} />
        {d.description ? <AppText>{d.description}</AppText> : null}
        {fields.map(field => (
          <View key={field.label}>
            <AppText variant="label" color="muted">
              {field.label}
            </AppText>
            <AppText>{field.value}</AppText>
          </View>
        ))}
        <AppText variant="meta" color="muted">
          Created {showDate(data.createdAt)}
        </AppText>
        {d.hours.length ? (
          <>
            <AppText variant="subtitle">Working hours</AppText>
            {d.hours.map(day => (
              <AppText key={day.weekday}>
                {
                  [
                    'Sunday',
                    'Monday',
                    'Tuesday',
                    'Wednesday',
                    'Thursday',
                    'Friday',
                    'Saturday',
                  ][day.weekday]
                }{' '}
                ·{' '}
                {day.intervals.length
                  ? day.intervals
                      .map(
                        range =>
                          `${range.open}–${range.close}${
                            range.overnight ? ' next day' : ''
                          }`,
                      )
                      .join(', ')
                  : 'Closed'}
              </AppText>
            ))}
          </>
        ) : null}
      </Card>
    </>
  );
}
const children: Partial<Record<RecordKind, RecordKind[]>> = {
  COMPANY: ['BUSINESS', 'PORTFOLIO'],
  BUSINESS: ['BRANCH', 'SERVICE', 'PRODUCT', 'PORTFOLIO'],
  BRANCH: ['PORTFOLIO'],
};

export function AdminRecordDetail({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'AdminRecordDetail'>) {
  const target = route.params;
  const operation = useOperation();
  const [next, setNext] = useState<ModerationState>();
  const { query, data, online, blocked, saved } = useAdminData(
    ['record-detail', target.kind, target.id],
    signal => adminApi.record(target, signal),
  );
  const label = kindLabel[target.kind].toLowerCase();
  return (
    <KeyboardForm topInset>
      <ChatHeader title={kindLabel[target.kind]} onBack={navigation.goBack} />
      {!data ? (
        <LoadPanel
          label={label}
          online={online}
          blocked={blocked}
          failed={query.error}
          pending={query.isPending || query.isFetching}
          retry={() => {
            query.refetch();
          }}
        />
      ) : (
        <>
          <Details data={data} />
          {data.ownerId ||
          data.companyId ||
          data.businessId ||
          data.parentId ||
          children[data.kind]?.length ? (
            <Card>
              <SectionHeader title="Related records" />
              {data.ownerId ? (
                <Button
                  label="Owner account"
                  variant="secondary"
                  onPress={() =>
                    navigation.push('AdminRecordDetail', {
                      kind: 'ACCOUNT',
                      id: data.ownerId!,
                    })
                  }
                />
              ) : null}
              {data.companyId ? (
                <Button
                  label="Parent company"
                  variant="secondary"
                  onPress={() =>
                    navigation.push('AdminRecordDetail', {
                      kind: 'COMPANY',
                      id: data.companyId!,
                    })
                  }
                />
              ) : null}
              {data.businessId ? (
                <Button
                  label="Parent business"
                  variant="secondary"
                  onPress={() =>
                    navigation.push('AdminRecordDetail', {
                      kind: 'BUSINESS',
                      id: data.businessId!,
                    })
                  }
                />
              ) : null}
              {data.parentId &&
              ['COMPANY', 'BUSINESS', 'BRANCH'].includes(
                data.parentScope ?? '',
              ) ? (
                <Button
                  label="Portfolio scope"
                  variant="secondary"
                  onPress={() =>
                    navigation.push('AdminRecordDetail', {
                      kind: data.parentScope as RecordKind,
                      id: data.parentId!,
                    })
                  }
                />
              ) : null}
              {children[data.kind]?.map(kind => (
                <Button
                  key={kind}
                  label={plural[kind]}
                  variant="secondary"
                  onPress={() =>
                    navigation.push('AdminRecords', {
                      kind,
                      parentId: data.id,
                      title: data.name,
                    })
                  }
                />
              ))}
            </Card>
          ) : null}
          {data.kind === 'CATEGORY' ? (
            <Button
              label="Edit category name"
              variant="secondary"
              onPress={() =>
                navigation.navigate('AdminCategory', { id: data.id })
              }
            />
          ) : null}
          {data.role !== 'ADMIN' && changesFor(data.kind, data.state).length ? (
            next ? (
              <DecisionForm
                key={next}
                label={prompts[next] + ' ' + label}
                online={online}
                operation={operation}
                danger={['REMOVED', 'BLOCKED', 'DISABLED'].includes(next)}
                reload={() => {
                  query.refetch();
                }}
                onCancel={() => {
                  setNext(undefined);
                  operation.clear();
                }}
                onSave={note => {
                  operation.run(
                    signal =>
                      adminApi.recordAction(
                        target,
                        { expectedState: data.state, state: next, note },
                        signal,
                      ),
                    value => {
                      saved(value);
                      setNext(undefined);
                    },
                  );
                }}
              >
                <AppText color="muted">
                  {data.name} · {formatStatus(data.state)} →{' '}
                  {formatStatus(next)}
                </AppText>
                {data.kind === 'ACCOUNT' && next === 'BLOCKED' ? (
                  <AppText color="muted">
                    Active sessions will end. Blocking an Owner also deactivates
                    their company.
                  </AppText>
                ) : null}
              </DecisionForm>
            ) : (
              <Card>
                <SectionHeader title="Moderation actions" />
                {changesFor(data.kind, data.state).map(value => (
                  <Button
                    key={value}
                    label={prompts[value] + ' ' + label}
                    variant="secondary"
                    onPress={() => setNext(value)}
                  />
                ))}
              </Card>
            )
          ) : null}
          <AuditHistory items={data.audit} />
        </>
      )}
    </KeyboardForm>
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
});
