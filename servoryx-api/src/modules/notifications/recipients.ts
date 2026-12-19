import type { Types } from 'mongoose';
import type { Models, Records } from '../../shared/persistence/models';
import { conversationAccess } from '../inquiries/access';

export const supportedEvents = [
  'INQUIRY_CREATED',
  'MESSAGE_CREATED',
  'INVITATION_ACCEPTED',
  'MEMBERSHIP_REVOKED',
  'GRANT_CHANGED',
] as const;
type Event = Pick<Records['pendingEvents'], 'type' | 'companyId' | 'subjectId'>;
type Destination =
  | { kind: 'INQUIRY'; inquiryId: string; canReply: boolean }
  | { kind: 'ACCOUNT' };
export const notificationTitle = {
  INQUIRY_CREATED: 'New message',
  MESSAGE_CREATED: 'New reply',
  INVITATION_ACCEPTED: 'Company invitation accepted',
  MEMBERSHIP_REVOKED: 'Company access changed',
  GRANT_CHANGED: 'Company access changed',
} as const;

export function notificationRecipients(models: Models) {
  const canAccess = conversationAccess(models);
  async function context(event: Event) {
    const company = await models.companies.findById(event.companyId).lean();
    if (!company) return null;
    switch (event.type) {
      case 'INQUIRY_CREATED':
      case 'MESSAGE_CREATED': {
        const message =
          event.type === 'MESSAGE_CREATED'
            ? await models.messages.findById(event.subjectId).lean()
            : null;
        const subject =
          event.type === 'MESSAGE_CREATED'
            ? message?.inquiryId
            : event.subjectId;
        const inquiry =
          subject &&
          (await models.inquiries
            .findOne({ _id: subject, companyId: company._id })
            .lean());
        return inquiry
          ? {
              inquiry,
              senderId: message?.senderId ?? inquiry.customerId,
              ownerId: company.ownerId,
            }
          : null;
      }
      case 'INVITATION_ACCEPTED': {
        const invite = await models.managerInvitations
          .findOne({
            _id: event.subjectId,
            companyId: company._id,
            status: 'ACCEPTED',
          })
          .lean();
        const membership =
          invite?.acceptedBy &&
          company.active &&
          (await models.companyMemberships.exists({
            companyId: company._id,
            accountId: invite.acceptedBy,
            status: 'ACTIVE',
          }));
        return membership ? { accountIds: [company.ownerId] } : null;
      }
      case 'MEMBERSHIP_REVOKED': {
        const membership = await models.companyMemberships
          .findOne({
            _id: event.subjectId,
            companyId: company._id,
            status: 'REVOKED',
          })
          .lean();
        return membership ? { accountIds: [membership.accountId] } : null;
      }
      case 'GRANT_CHANGED': {
        const audit = await models.auditLogs
          .findOne({
            _id: event.subjectId,
            companyId: company._id,
            action: 'GRANT_CHANGED',
            targetType: 'GRANT',
          })
          .lean();
        const grant =
          audit &&
          (await models.accessGrants
            .findOne({ _id: audit.targetId, companyId: company._id })
            .lean());
        const membership =
          grant &&
          (await models.companyMemberships
            .findOne({
              _id: grant.membershipId,
              companyId: company._id,
              status: 'ACTIVE',
            })
            .lean());
        return membership ? { accountIds: [membership.accountId] } : null;
      }
      default:
        return null;
    }
  }

  async function destination(
    event: Event,
    recipientId: Types.ObjectId,
    reply = false,
  ): Promise<Destination | null> {
    const target = await context(event);
    if (!target) return null;
    const actor = await models.accounts
      .findOne({ _id: recipientId, status: 'ACTIVE' })
      .lean();
    if (!actor) return null;
    if ('accountIds' in target)
      return target.accountIds.some(id => id.equals(recipientId))
        ? { kind: 'ACCOUNT' }
        : null;
    if (
      target.senderId.equals(recipientId) ||
      !(await canAccess(actor, target.inquiry, 'read'))
    )
      return null;
    return {
      kind: 'INQUIRY',
      inquiryId: String(target.inquiry._id),
      canReply: reply && (await canAccess(actor, target.inquiry, 'reply')),
    };
  }

  async function* recipients(event: Event) {
    const target = await context(event);
    if (!target) return;
    if ('accountIds' in target) {
      yield* target.accountIds;
      return;
    }
    yield target.inquiry.customerId;
    yield target.ownerId;
    const members = models.companyMemberships
      .find({ companyId: event.companyId, status: 'ACTIVE' })
      .select('accountId')
      .lean()
      .cursor();
    try {
      for await (const member of members) yield member.accountId;
    } finally {
      await members.close();
    }
  }

  return { destination, recipients };
}
