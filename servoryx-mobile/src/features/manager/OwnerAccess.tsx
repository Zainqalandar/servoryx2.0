import React, { useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  CompanyFormSection,
  CompanyGroup,
  CompanyHero,
  CompanyRow,
} from '../../components/CompanySurfaces';
import {
  BadgeCheckIcon,
  CheckIcon,
  MailIcon,
  UserRoundIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { KeyboardForm } from '../../components/Screen';
import { EmptyState } from '../../components/States';
import {
  Card,
  FilterChip,
  SectionHeader,
  StatusBadge,
} from '../../components/Surfaces';
import { TextField } from '../../components/TextField';
import { z } from 'zod';
import { PublicList } from '../discovery/parts';
import type { Business } from '../owner/contracts';
import type { OwnerStack } from '../owner/navigation';
import { ownerApi } from '../owner/ownerApi';
import { useBusinesses, useOwnerPage } from '../owner/queries';
import {
  FetchState,
  OwnerHeader,
  PageControls,
  SaveFeedback,
  Stack,
  useOwnerWrite,
  VerifiedOperation,
} from '../owner/shared';
import {
  accessApi,
  actionLabel,
  type GrantInput,
  type Invitation,
  type OwnedMembership,
  type ScopedGrant,
} from './accessApi';
import { targetActions, targetKey, toggleAction } from './grants';

const inheritance =
  'A business grant covers its current and future branches for selected branch actions. A branch grant covers only that branch and cannot edit the shared catalogue.';
const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
const timeLabel = (value: string) => new Date(value).toLocaleString();
type AccessNav = Pick<
  NativeStackScreenProps<OwnerStack, 'Managers'>['navigation'],
  'push' | 'goBack'
>;
type Target = Pick<GrantInput, 'scope' | 'targetId'> & {
  name: string;
  businessName?: string;
};
type Selection = GrantInput & { label: string };

function GrantSummary({ values }: { values: Selection[] }) {
  return (
    <Stack>
      {values.map(value => (
        <CompanyFormSection
          key={targetKey(value)}
          title={value.label}
          description={
            value.scope === 'BUSINESS'
              ? 'Business · Current and future branches'
              : 'Branch only'
          }
        >
          <CompanyGroup>
            {value.actions.map(action => (
              <CompanyRow
                key={action}
                title={actionLabel[action]}
                icon={CheckIcon}
                tone="success"
              />
            ))}
          </CompanyGroup>
        </CompanyFormSection>
      ))}
    </Stack>
  );
}

function ConfirmAccessChange({
  label,
  confirmLabel,
  message,
  perform,
  done,
  access,
}: {
  label: string;
  confirmLabel: string;
  message: string;
  perform: () => Promise<void>;
  done?: () => void;
  access?: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const write = useOwnerWrite<void>();
  return confirm ? (
    <Card>
      <SectionHeader title={confirmLabel + '?'} />
      <AppText>{message}</AppText>
      <SaveFeedback error={write.error} />
      <Button
        label="Keep access"
        variant="secondary"
        disabled={write.busy}
        onPress={() => setConfirm(false)}
      />
      <Button
        label={confirmLabel}
        variant="destructive"
        loading={write.busy}
        disabled={!write.online}
        onPress={() => {
          write.run(perform, () => {
            setConfirm(false);
            done?.();
          });
        }}
      />
    </Card>
  ) : (
    <Button
      label={label}
      variant={access ? 'destructive' : 'secondary'}
      disabled={!write.online}
      onPress={() => setConfirm(true)}
    />
  );
}

export function ManagersScreen({
  navigation,
}: NativeStackScreenProps<OwnerStack, 'Managers'>) {
  return (
    <VerifiedOperation title="Managers" back={navigation.goBack}>
      {company => <Managers company={company.name} navigation={navigation} />}
    </VerifiedOperation>
  );
}

function Managers({
  company,
  navigation,
}: {
  company: string;
  navigation: AccessNav;
}) {
  const { space } = useAppTheme();
  const [view, setView] = useState<'members' | 'invites'>('members');
  const members = useOwnerPage(
    ['memberships'],
    accessApi.members,
    view === 'members',
  );
  const invitations = useOwnerPage(
    ['invitations'],
    accessApi.invitations,
    view === 'invites',
  );
  const header = (
    <Stack>
      <OwnerHeader title="Managers" back={navigation.goBack} inline />
      <CompanyHero>
        <AppText variant="title" color="onFeature">
          {company}
        </AppText>
        <Button
          label="Invite manager"
          icon={MailIcon}
          variant="secondary"
          onPress={() => navigation.push('ManagerInvite')}
        />
      </CompanyHero>
      <View
        accessibilityRole="radiogroup"
        style={[styles.filters, { gap: space[8] }]}
      >
        <View style={styles.filter}>
          <FilterChip
            label="Memberships"
            selection="radio"
            selected={view === 'members'}
            onPress={() => setView('members')}
          />
        </View>
        <View style={styles.filter}>
          <FilterChip
            label="Invitations"
            selection="radio"
            selected={view === 'invites'}
            onPress={() => setView('invites')}
          />
        </View>
      </View>
    </Stack>
  );
  if (view === 'invites')
    return (
      <PublicList
        key="invites"
        bottomInset={false}
        items={invitations.items}
        identify={row => row.id}
        header={header}
        render={({ item }) => <InvitationCard invitation={item} />}
        empty={
          <Stack>
            <FetchState
              label="invitations"
              pending={invitations.isPending}
              error={invitations.error}
              retry={() => {
                invitations.refetch();
              }}
            />
            {invitations.isSuccess ? (
              <EmptyState
                title="No invitations yet"
                message="Invite someone with their work email and selected grants."
              />
            ) : null}
          </Stack>
        }
        footer={<PageControls query={invitations} />}
      />
    );
  return (
    <PublicList
      key="members"
      bottomInset={false}
      items={members.items}
      identify={row => row.id}
      header={header}
      render={({ item }) => (
        <CompanyGroup>
          <CompanyRow
            title={memberName(item)}
            detail={
              item.status === 'ACTIVE'
                ? 'Active membership'
                : 'Revoked membership'
            }
            icon={UserRoundIcon}
            tone={item.status === 'ACTIVE' ? 'primary' : 'muted'}
            accessibilityLabel={'Manage ' + memberName(item)}
            onPress={() => navigation.push('ManagerMember', { member: item })}
          />
        </CompanyGroup>
      )}
      empty={
        <Stack>
          <FetchState
            label="memberships"
            pending={members.isPending}
            error={members.error}
            retry={() => {
              members.refetch();
            }}
          />
          {members.isSuccess ? (
            <EmptyState
              title="No Managers yet"
              message="Accepted invitations appear here."
            />
          ) : null}
        </Stack>
      }
      footer={<PageControls query={members} />}
    />
  );
}

function InvitationCard({ invitation }: { invitation: Invitation }) {
  const [show, setShow] = useState(false);
  const state =
    invitation.status === 'PENDING' &&
    Date.parse(invitation.expiresAt) <= Date.now()
      ? 'EXPIRED'
      : invitation.status;
  return (
    <Card>
      <AppText variant="subtitle">{invitation.invitedEmail}</AppText>
      <StatusBadge
        label={
          {
            PENDING: 'Pending',
            ACCEPTED: 'Accepted',
            EXPIRED: 'Expired',
            REVOKED: 'Revoked',
          }[state]
        }
        tone={
          state === 'ACCEPTED'
            ? 'success'
            : state === 'PENDING'
            ? 'warning'
            : 'neutral'
        }
      />
      <AppText color="muted" variant="meta">
        {state === 'EXPIRED' ? 'Expired' : 'Expires'}{' '}
        {timeLabel(invitation.expiresAt)}
      </AppText>
      <Button
        label={show ? 'Hide proposed access' : 'See proposed access'}
        variant="secondary"
        accessibilityState={{ expanded: show }}
        onPress={() => setShow(current => !current)}
      />
      {show ? <InvitationScope grants={invitation.grants} /> : null}
      {state === 'PENDING' ? (
        <ConfirmAccessChange
          label="Revoke invitation"
          confirmLabel="Revoke invitation"
          message="This link will stop working. You can issue a new invitation later."
          perform={() => accessApi.revokeInvitation(invitation.id)}
        />
      ) : null}
    </Card>
  );
}

function InvitationScope({ grants }: { grants: GrantInput[] }) {
  const businesses = useBusinesses();
  return (
    <GrantSummary
      values={grants.map(grant => ({
        ...grant,
        label:
          grant.scope === 'BUSINESS'
            ? businesses.items.find(business => business.id === grant.targetId)
                ?.name ?? 'Business'
            : 'Branch · ' + grant.targetId.slice(-6),
      }))}
    />
  );
}

const memberName = (member: OwnedMembership) =>
  member.name ?? member.email ?? 'Manager';

export function ManagerMemberScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'ManagerMember'>) {
  return (
    <VerifiedOperation title="Manager membership" back={navigation.goBack}>
      {company => (
        <MemberDetail
          company={company.name}
          member={route.params.member}
          navigation={navigation}
        />
      )}
    </VerifiedOperation>
  );
}

function MemberDetail({
  company,
  member,
  navigation,
}: {
  company: string;
  member: OwnedMembership;
  navigation: AccessNav;
}) {
  const grants = useOwnerPage(
    ['membership', member.id, 'grants'],
    (cursor, signal) => accessApi.grants(member.id, cursor, signal),
  );
  const readOnly = member.status !== 'ACTIVE';
  return (
    <PublicList
      bottomInset={false}
      items={grants.items}
      identify={row => row.id}
      header={
        <Stack>
          <OwnerHeader
            title="Manager membership"
            scope={[company]}
            back={navigation.goBack}
            inline
          />
          <CompanyHero>
            <AppText variant="title" color="onFeature">
              {memberName(member)}
            </AppText>
            <StatusBadge
              label={readOnly ? 'Revoked membership' : 'Active membership'}
              tone={readOnly ? 'neutral' : 'success'}
            />
            {member.email && member.name ? (
              <AppText color="featureMuted">{member.email}</AppText>
            ) : null}
          </CompanyHero>
          <SectionHeader title="Access grants" description={inheritance} />
        </Stack>
      }
      render={({ item }) => (
        <Card>
          <SectionHeader
            title={item.targetName ?? 'Unavailable target'}
            description={
              item.scope === 'BRANCH'
                ? (item.businessName ?? 'Business') + ' · Branch'
                : 'Business · Current and future branches'
            }
          />
          <StatusBadge
            label={
              !item.active
                ? 'Revoked'
                : item.targetAvailable
                ? 'Active grant'
                : 'Target inactive'
            }
          />
          <AppText>
            {item.actions.map(action => actionLabel[action]).join(' · ')}
          </AppText>
          {item.active && !readOnly ? (
            <>
              {item.targetAvailable ? (
                <Button
                  label="Edit grant"
                  variant="secondary"
                  onPress={() =>
                    navigation.push('ManagerGrant', { member, grant: item })
                  }
                />
              ) : null}
              <ConfirmAccessChange
                label="Revoke grant"
                confirmLabel="Revoke grant"
                message="Removes this grant. Another grant may still allow some of the same actions."
                perform={() => accessApi.revokeGrant(member.id, item.id)}
              />
            </>
          ) : null}
        </Card>
      )}
      empty={
        <Stack>
          <FetchState
            label="Manager grants"
            pending={grants.isPending}
            error={grants.error}
            retry={() => {
              grants.refetch();
            }}
          />
          {grants.isSuccess ? (
            <EmptyState
              title="No grants recorded"
              message="Add a business or branch grant to assign work."
            />
          ) : null}
        </Stack>
      }
      footer={
        <Stack>
          <PageControls query={grants} />
          {!readOnly ? (
            <>
              <Button
                label="Add or replace grant"
                onPress={() => navigation.push('ManagerGrant', { member })}
              />
              <ConfirmAccessChange
                label="Revoke membership"
                confirmLabel="Revoke membership"
                access
                message="Removes this Manager’s access to this company, including all of its grants."
                perform={() => accessApi.revokeMember(member.id)}
                done={navigation.goBack}
              />
            </>
          ) : null}
        </Stack>
      }
    />
  );
}

export function ManagerInviteScreen({
  navigation,
}: NativeStackScreenProps<OwnerStack, 'ManagerInvite'>) {
  return (
    <VerifiedOperation title="Invite manager" back={navigation.goBack}>
      {company => (
        <AccessEditor company={company.name} back={navigation.goBack} />
      )}
    </VerifiedOperation>
  );
}

export function ManagerGrantScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'ManagerGrant'>) {
  return (
    <VerifiedOperation title="Edit Manager access" back={navigation.goBack}>
      {company => (
        <AccessEditor
          company={company.name}
          back={navigation.goBack}
          {...route.params}
        />
      )}
    </VerifiedOperation>
  );
}

function AccessEditor({
  company,
  back,
  member,
  grant,
}: {
  company: string;
  back: () => void;
  member?: OwnedMembership;
  grant?: ScopedGrant;
}) {
  const { space } = useAppTheme();
  const [email, setEmail] = useState('');
  const [expires, setExpires] = useState('48');
  const [selected, setSelected] = useState<Selection[]>(
    grant
      ? [
          {
            scope: grant.scope,
            targetId: grant.targetId,
            actions: grant.actions,
            label: grant.targetName ?? 'Assigned target',
          },
        ]
      : [],
  );
  const [editing, setEditing] = useState<Target | null>(
    grant
      ? {
          scope: grant.scope,
          targetId: grant.targetId,
          name: grant.targetName ?? 'Assigned target',
        }
      : null,
  );
  const [review, setReview] = useState(false);
  const [formError, setFormError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [expiryError, setExpiryError] = useState('');
  const [issued, setIssued] = useState<{
    invitation: Invitation;
    invitationLink: string;
  }>();
  const [shareError, setShareError] = useState(false);
  const [sharing, setSharing] = useState(false);
  const operation = useRef<AbortController>(null);
  const write = useOwnerWrite<void>();
  useEffect(
    () => () => {
      operation.current?.abort();
    },
    [],
  );

  const editingValue =
    editing && selected.find(item => targetKey(item) === targetKey(editing));
  function choose(target: Target) {
    setFormError('');
    setEditing(target);
    if (member) {
      setSelected(current =>
        current.filter(item => targetKey(item) === targetKey(target)),
      );
    }
  }
  function toggle(action: keyof typeof actionLabel) {
    if (!editing) return;
    setFormError('');
    setSelected(current => {
      const others = current.filter(
        item => targetKey(item) !== targetKey(editing),
      );
      const former = current.find(
        item => targetKey(item) === targetKey(editing),
      );
      const actions = toggleAction(former?.actions ?? [], action);
      return actions.length
        ? [
            ...others,
            {
              scope: editing.scope,
              targetId: editing.targetId,
              actions,
              label: editing.businessName
                ? editing.businessName + ' / ' + editing.name
                : editing.name,
            },
          ]
        : others;
    });
  }
  function validate() {
    setFormError('');
    setEmailError('');
    setExpiryError('');
    const parsed = emailSchema.safeParse(email);
    const hours = Number(expires);
    if (!member && !parsed.success) {
      setEmailError('Enter a valid work email.');
      return null;
    }
    if (
      !member &&
      (!/^[0-9]{1,3}$/.test(expires) || hours < 1 || hours > 168)
    ) {
      setExpiryError('Enter 1 to 168 hours.');
      return null;
    }
    if (!selected.length || selected.length > 100) {
      setFormError('Select actions for at least one target, up to 100.');
      return null;
    }
    return {
      email: parsed.data ?? '',
      expiresInHours: hours,
      grants: selected.map(({ scope, targetId, actions }) => ({
        scope,
        targetId,
        actions,
      })),
    };
  }
  function submit() {
    const input = validate();
    if (!input || write.busy || operation.current) return;
    if (member) {
      write.run(async () => {
        await accessApi.setGrant(member.id, input.grants[0]!);
      }, back);
      return;
    }
    write.run(async () => {
      const controller = new AbortController();
      operation.current = controller;
      try {
        const result = await accessApi.issue(input, controller.signal);
        if (!controller.signal.aborted) setIssued(result);
      } finally {
        operation.current = null;
      }
    });
  }
  async function share() {
    if (
      !issued ||
      sharing ||
      Date.parse(issued.invitation.expiresAt) <= Date.now()
    )
      return;
    setSharing(true);
    setShareError(false);
    try {
      await Share.share({
        message:
          'Open your Servoryx Company invitation on your phone.\n' +
          issued.invitationLink,
      });
    } catch {
      setShareError(true);
    } finally {
      setSharing(false);
    }
  }
  const title = issued
    ? 'Invitation ready'
    : review
    ? member
      ? 'Review access'
      : 'Review invitation'
    : member
    ? 'Manager grant'
    : 'Invite manager';
  return (
    <KeyboardForm bottomInset={false} style={{ gap: space[16] }}>
      <OwnerHeader title={title} scope={[company]} back={back} inline />
      {issued ? (
        <>
          <CompanyGroup>
            <CompanyRow
              title={issued.invitation.invitedEmail}
              detail="Invitation created"
              icon={BadgeCheckIcon}
              tone="success"
            />
          </CompanyGroup>
          <CompanyFormSection title="One-time invitation">
            <AppText>
              Share directly with the recipient. This link can be used once and
              expires {timeLabel(issued.invitation.expiresAt)}.
            </AppText>
          </CompanyFormSection>
          {shareError ? (
            <AppText color="danger" accessibilityRole="alert">
              Could not open sharing. Try again.
            </AppText>
          ) : null}
          <Button
            label="Share invitation link"
            icon={MailIcon}
            loading={sharing}
            onPress={share}
          />
          <Button label="Done" variant="secondary" onPress={back} />
        </>
      ) : review ? (
        <>
          <CompanyHero>
            <AppText variant="label" color="featureMuted">
              {member ? 'Manager' : 'Recipient'}
            </AppText>
            <AppText variant="subtitle" color="onFeature">
              {member ? memberName(member) : email.trim().toLowerCase()}
            </AppText>
            {!member ? (
              <AppText color="featureMuted">
                Expires after {expires} hours
              </AppText>
            ) : null}
          </CompanyHero>
          <SectionHeader title="Scoped permission summary" />
          <GrantSummary values={selected} />
          {formError ? (
            <AppText color="danger" accessibilityRole="alert">
              {formError}
            </AppText>
          ) : null}
          <SaveFeedback
            error={write.error}
            conflict={
              member
                ? 'Membership or grants changed. Refresh the Manager list.'
                : 'This email has a pending invitation, active membership or incompatible account role.'
            }
          />
          <Button
            label={member ? 'Save grant' : 'Create invitation'}
            loading={write.busy}
            disabled={!write.online}
            onPress={submit}
          />
          <Button
            label="Edit access"
            variant="secondary"
            disabled={write.busy}
            onPress={() => setReview(false)}
          />
        </>
      ) : (
        <>
          {!member ? (
            <CompanyFormSection title="Invitation details">
              <TextField
                label="Work email"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                maxLength={254}
                error={emailError || undefined}
              />
              <TextField
                label="Expires after hours"
                keyboardType="number-pad"
                value={expires}
                onChangeText={setExpires}
                maxLength={3}
                error={expiryError || undefined}
              />
            </CompanyFormSection>
          ) : (
            <CompanyGroup>
              <CompanyRow
                title={memberName(member)}
                detail={member.email ?? 'Manager'}
                icon={UserRoundIcon}
              />
            </CompanyGroup>
          )}
          <SectionHeader
            title="Access by business and branch"
            description={inheritance}
          />
          {!grant ? <TargetPicker select={choose} current={editing} /> : null}
          {editing ? (
            <CompanyFormSection
              title={editing.name}
              description={
                editing.scope === 'BUSINESS'
                  ? 'Business actions'
                  : 'Branch actions'
              }
            >
              <AppText color="muted">
                Editing a branch or its services requires branch read. Select
                Read messages before granting Reply to messages.
              </AppText>
              {targetActions(editing.scope).map(action => (
                <FilterChip
                  key={action}
                  label={actionLabel[action]}
                  selected={!!editingValue?.actions.includes(action)}
                  onPress={() => toggle(action)}
                />
              ))}
            </CompanyFormSection>
          ) : null}
          {selected.length ? <GrantSummary values={selected} /> : null}
          {formError ? (
            <AppText color="danger" accessibilityRole="alert">
              {formError}
            </AppText>
          ) : null}
          <Button
            label={member ? 'Review grant' : 'Review invitation'}
            onPress={() => {
              if (validate()) setReview(true);
            }}
          />
        </>
      )}
    </KeyboardForm>
  );
}

function TargetPicker({
  select,
  current,
}: {
  select: (target: Target) => void;
  current: Target | null;
}) {
  const businesses = useBusinesses();
  return (
    <Stack>
      <FetchState
        label="business profiles"
        pending={businesses.isPending}
        error={businesses.error}
        retry={() => {
          businesses.refetch();
        }}
      />
      {businesses.isSuccess &&
      !businesses.items.some(business => business.active) ? (
        <EmptyState
          title="No active grant targets"
          message="Create a business before assigning access."
        />
      ) : null}
      {!businesses.error
        ? businesses.items
            .filter(business => business.active)
            .map(business => (
              <BusinessTargets
                key={business.id}
                business={business}
                select={select}
                current={current}
              />
            ))
        : null}
      <PageControls query={businesses} />
    </Stack>
  );
}

function BusinessTargets({
  business,
  select,
  current,
}: {
  business: Business;
  select: (target: Target) => void;
  current: Target | null;
}) {
  const [open, setOpen] = useState(false);
  const branches = useOwnerPage(
    ['business', business.id, 'branches'],
    (cursor, signal) => ownerApi.branches(business.id, cursor, signal),
    open,
  );
  return (
    <Card>
      <SectionHeader title={business.name} />
      <FilterChip
        label={'All branches of ' + business.name}
        selection="radio"
        selected={
          current?.scope === 'BUSINESS' && current.targetId === business.id
        }
        onPress={() =>
          select({
            scope: 'BUSINESS',
            targetId: business.id,
            name: business.name,
          })
        }
      />
      <Button
        label={open ? 'Hide branches' : 'Choose a branch'}
        variant="secondary"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(value => !value)}
      />
      {open ? (
        <>
          <FetchState
            label="branches"
            pending={branches.isPending}
            error={branches.error}
            retry={() => {
              branches.refetch();
            }}
          />
          {branches.items
            .filter(branch => branch.active)
            .map(branch => (
              <FilterChip
                key={branch.id}
                label={branch.name}
                selection="radio"
                selected={
                  current?.scope === 'BRANCH' && current.targetId === branch.id
                }
                onPress={() =>
                  select({
                    scope: 'BRANCH',
                    targetId: branch.id,
                    name: branch.name,
                    businessName: business.name,
                  })
                }
              />
            ))}
          <PageControls query={branches} />
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row' },
  filter: { flex: 1 },
});
