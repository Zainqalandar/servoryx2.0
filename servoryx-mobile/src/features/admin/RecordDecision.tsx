import React, { useState } from 'react';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import { EyeIcon, EyeOffIcon, TrashIcon } from '../../components/icons';
import { NativeBottomSheet } from '../../components/NativeBottomSheet';
import { Card } from '../../components/Surfaces';
import { TextField } from '../../components/TextField';
import {
  adminApi,
  decisionNote,
  type AdminRecord,
  type ModerationState,
} from './api';
import {
  changesFor,
  decisionChanged,
  DecisionRecoveryActions,
  formatStatus,
  kindLabel,
  operationError,
  useOperation,
} from './shared';

const prompts: Record<ModerationState, string> = {
  ACTIVE: 'Activate',
  BLOCKED: 'Block',
  DISABLED: 'Deactivate',
  HIDDEN: 'Hide',
  REMOVED: 'Remove',
  VISIBLE: 'Make visible',
};
function impact(data: AdminRecord, next: ModerationState) {
  if (data.kind === 'ACCOUNT') {
    if (next === 'BLOCKED')
      return data.role === 'OWNER'
        ? 'Active sessions will end and the company will be deactivated. Unblocking this owner will leave the company inactive.'
        : 'Active sessions will end. This account will no longer be able to sign in.';
    return data.role === 'OWNER'
      ? 'The owner can sign in again. Reactivate the company separately.'
      : 'This account can sign in again.';
  }
  if (data.kind === 'PRODUCT') {
    if (next === 'REMOVED')
      return 'Removal is permanent. This product cannot be restored.';
    return next === 'HIDDEN'
      ? 'Customers will no longer see this product. You can restore it later.'
      : 'The company’s publication setting will stay unchanged.';
  }
  if (data.kind === 'CATEGORY')
    return next === 'DISABLED'
      ? 'This category will no longer be available for new assignments.'
      : 'This category will be available for assignment again.';
  return next === 'DISABLED'
    ? 'Affected listings will leave discovery. Existing inquiry history will be preserved.'
    : 'Public visibility still depends on the company and its related records.';
}

export function RecordDecision({
  data,
  saved,
  close,
  reload,
  reloading,
  note,
  setNote,
}: {
  note: string;
  setNote: (text: string) => void;
  data: AdminRecord;
  saved: (value: AdminRecord) => void;
  close: () => void;
  reload: () => Promise<AdminRecord | undefined>;
  reloading: boolean;
}) {
  const operation = useOperation();
  const [expected, setExpected] = useState(data.state);
  const choices = changesFor(data.kind, expected);
  const [next, setNext] = useState<ModerationState | undefined>(
    choices.length === 1 ? choices[0] : undefined,
  );
  const [error, setError] = useState<string>();
  const stale = expected !== data.state || decisionChanged(operation.error);
  const noun = kindLabel[data.kind].toLowerCase();
  const action =
    next === 'ACTIVE'
      ? data.kind === 'ACCOUNT'
        ? 'Unblock'
        : data.kind === 'PRODUCT'
        ? 'Restore'
        : 'Activate'
      : next
      ? prompts[next]
      : 'Manage';
  const title = action + ' ' + noun;
  const destructive =
    next === 'BLOCKED' || next === 'DISABLED' || next === 'REMOVED';
  const cancel = () => {
    if (!operation.busy) close();
  };
  async function refresh() {
    const fresh = await reload();
    if (!fresh) return;
    setExpected(fresh.state);
    setNext(undefined);
    operation.clear();
  }
  return (
    <NativeBottomSheet
      visible
      title={stale ? 'Decision changed' : title + (next ? '?' : '')}
      onClose={cancel}
    >
      <Card>
        <AppText variant="subtitle">{data.name}</AppText>
        {data.email ? <AppText color="muted">{data.email}</AppText> : null}
        {data.kind === 'PRODUCT' ? (
          <AppText variant="meta">
            {data.published ? 'Published by company' : 'Unpublished by company'}
          </AppText>
        ) : null}
        <AppText variant="label" color="primary">
          {formatStatus(data.state)}
          {next && !stale ? ' → ' + formatStatus(next) : ''}
        </AppText>
      </Card>
      {stale ? (
        <>
          <AppText>
            Reload this record and choose an action again. Your note will be
            kept.
          </AppText>
          <TextField
            label="Unsaved decision note"
            multiline
            editable={false}
            value={note}
          />
          <DecisionRecoveryActions
            online
            reloading={reloading}
            reload={refresh}
            cancel={cancel}
          />
        </>
      ) : next ? (
        <>
          <AppText>{impact(data, next)}</AppText>
          <TextField
            label="Decision note"
            multiline
            maxLength={1000}
            value={note}
            editable={!operation.busy}
            error={error}
            onChangeText={value => {
              setNote(value);
              setError(undefined);
            }}
          />
          {operation.error ? (
            <AppText color="danger" accessibilityRole="alert">
              {operationError(operation.error)}
            </AppText>
          ) : null}
          <Button
            label={title}
            variant={destructive ? 'destructive' : 'primary'}
            loading={operation.busy}
            onPress={() => {
              const parsed = decisionNote.safeParse(note);
              if (!parsed.success) {
                setError(parsed.error.issues[0]?.message);
                return;
              }
              operation.run(
                signal =>
                  adminApi.recordAction(
                    { kind: data.kind, id: data.id },
                    { expectedState: expected, state: next, note: parsed.data },
                    signal,
                  ),
                value => {
                  saved(value);
                  close();
                },
              );
            }}
          />
          <Button
            label="Cancel decision"
            variant="ghost"
            disabled={operation.busy}
            onPress={cancel}
          />
        </>
      ) : (
        <>
          {choices.length ? (
            <CompanyGroup>
              {choices.map(choice => (
                <CompanyRow
                  key={choice}
                  icon={
                    choice === 'REMOVED'
                      ? TrashIcon
                      : choice === 'HIDDEN'
                      ? EyeOffIcon
                      : EyeIcon
                  }
                  tone={choice === 'REMOVED' ? 'danger' : 'primary'}
                  title={
                    (choice === 'ACTIVE' && data.kind === 'PRODUCT'
                      ? 'Restore'
                      : choice === 'ACTIVE' && data.kind === 'ACCOUNT'
                      ? 'Unblock'
                      : prompts[choice]) +
                    ' ' +
                    noun
                  }
                  detail={impact(data, choice)}
                  onPress={() => setNext(choice)}
                />
              ))}
            </CompanyGroup>
          ) : (
            <AppText>No further actions are available.</AppText>
          )}
          <Button label="Cancel" variant="secondary" onPress={cancel} />
        </>
      )}
    </NativeBottomSheet>
  );
}
