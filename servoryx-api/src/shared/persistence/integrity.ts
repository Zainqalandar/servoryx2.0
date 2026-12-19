import { Types, type Document, type Model, type ClientSession } from 'mongoose';
import {
  grantValue,
  mediaRef,
  normalizedKey,
  type Money,
  type MediaRef,
} from './values';
import { integrity } from './states';
import { isCompanyDiscoverable } from '../../modules/companies/eligibility';

export type Row = Record<string, unknown>;
export type IntegrityModels = Record<string, Model<Row>>;
const same = (left: unknown, right: unknown) => String(left) === String(right);
export function effectivePrice(
  base: Money,
  currency: string,
  override?: Money,
): Money {
  if (override) {
    if (override.currencyCode !== currency)
      integrity('overridePrice', 'currency_mismatch');
    return override;
  }
  if (base.currencyCode !== currency)
    integrity('overridePrice', 'currency_override_required');
  return base;
}
const targetCollections: Record<string, string> = {
  ACCOUNT: 'accounts',
  COMPANY: 'companies',
  BUSINESS: 'businesses',
  BRANCH: 'branches',
  SERVICE: 'services',
  BRANCH_SERVICE: 'branchServices',
  INQUIRY: 'inquiries',
  MESSAGE: 'messages',
  REVIEW: 'reviews',
  PRODUCT: 'productListings',
  PORTFOLIO: 'portfolioPosts',
  VERIFICATION: 'verificationSubmissions',
  MEMBERSHIP: 'companyMemberships',
  INVITATION: 'managerInvitations',
  GRANT: 'accessGrants',
  MEDIA: 'mediaAssets',
  SESSION: 'authSessions',
  REPORT: 'reports',
  CATEGORY: 'serviceCategories',
};
export const mediaTargets = {
  COMPANY_LOGO: ['COMPANY', 'logo'],
  COMPANY_COVER: ['COMPANY', 'cover'],
  SERVICE_IMAGE: ['SERVICE', 'image'],
  PRODUCT_IMAGE: ['PRODUCT', 'image'],
  PORTFOLIO_MEDIA: ['PORTFOLIO', 'media'],
  VERIFICATION_DOCUMENT: ['VERIFICATION', 'documents'],
  CHAT_IMAGE: ['MESSAGE', 'attachments'],
  ACCOUNT_PHOTO: ['ACCOUNT', 'photo'],
} as const;

const eventCollections: Record<string, string> = {
  INQUIRY_CREATED: 'inquiries',
  MESSAGE_CREATED: 'messages',
  REVIEW_CREATED: 'reviews',
  COMPANY_SUBMITTED: 'verificationSubmissions',
  COMPANY_VERIFIED: 'companies',
  INVITATION_ACCEPTED: 'managerInvitations',
  MEMBERSHIP_REVOKED: 'companyMemberships',
  GRANT_CHANGED: 'auditLogs',
};

export async function validateReferences(
  models: IntegrityModels,
  collection: string,
  document: Document,
) {
  const value = (field: string): unknown => document.get(field);
  const session: ClientSession | null = document.$session();
  async function load(name: string, id: unknown): Promise<Row> {
    if (!(id instanceof Types.ObjectId)) integrity(name, 'reference_required');
    const model = models[name];
    if (!model) integrity('reference', 'reference_type_invalid');
    const row = await model.findById(id).session(session).lean<Row>();
    if (!row) integrity(name, 'reference_not_found');
    return row;
  }
  function derive(field: string, expected: unknown) {
    if (value(field) !== undefined && !same(value(field), expected))
      integrity(field, 'reference_scope_mismatch');
    document.set(field, expected);
  }
  async function company(id = value('companyId')) {
    return load('companies', id);
  }
  async function business(id = value('businessId')) {
    const parent = await load('businesses', id);
    derive('companyId', parent.companyId);
    return parent;
  }
  async function branch(id = value('branchId')) {
    const parent = await load('branches', id);
    derive('companyId', parent.companyId);
    derive('businessId', parent.businessId);
    return parent;
  }
  async function scopeTarget(scope: unknown, id: unknown) {
    const row = await load(
      scope === 'COMPANY'
        ? 'companies'
        : scope === 'BUSINESS'
        ? 'businesses'
        : 'branches',
      id,
    );
    derive('companyId', scope === 'COMPANY' ? row._id : row.companyId);
    return row;
  }
  function eligible(companyRow: Row, businessRow?: Row) {
    if (
      !isCompanyDiscoverable(companyRow) ||
      (businessRow && !businessRow.active)
    )
      integrity('companyId', 'offering_unavailable');
  }
  async function media(
    ref: MediaRef,
    purpose: keyof typeof mediaTargets,
    uploader?: unknown,
    retained = false,
  ) {
    ref = mediaRef.parse(
      ref && {
        assetId: ref.assetId,
        resourceType: ref.resourceType,
        visibility: ref.visibility,
      },
    );
    const asset = await models
      .mediaAssets!.findOne({ provider: 'CLOUDINARY', assetId: ref.assetId })
      .session(session)
      .lean<Row>();
    if (
      !asset ||
      asset.resourceType !== ref.resourceType ||
      asset.visibility !== ref.visibility ||
      asset.status === 'REVOKED' ||
      asset.purpose !== purpose
    )
      integrity('media', 'media_reference_invalid');
    if (uploader && !same(asset.uploaderId, uploader))
      integrity('media', 'media_uploader_mismatch');
    if (purpose === 'CHAT_IMAGE' && asset.status === 'ATTACHED') {
      if (asset.targetType !== 'MESSAGE')
        integrity('media', 'media_attachment_mismatch');
      const attached = await load('messages', asset.targetId);
      if (!same(attached.inquiryId, value('inquiryId')))
        integrity('media', 'media_conversation_mismatch');
    }
    if (
      value('companyId') &&
      asset.companyId &&
      !same(asset.companyId, value('companyId'))
    )
      integrity('media', 'media_company_mismatch');
    if (value('companyId') && !asset.companyId && !uploader)
      integrity('media', 'media_context_required');
    if (asset.providerPublicId) {
      const [type, field] = mediaTargets[purpose];
      if (asset.status === 'ATTACHED') {
        if (
          asset.targetType !== type ||
          (!retained && !same(asset.targetId, value('_id')))
        )
          integrity(field, 'media_attachment_mismatch');
      } else if (
        !session?.inTransaction() ||
        !same(document.$locals.mediaActorId, asset.uploaderId)
      ) {
        integrity(field, 'media_actor_transaction_required');
      }
    }
  }
  async function actor(id: unknown, role?: string) {
    const row = await load('accounts', id);
    if (role && row.role !== role)
      integrity('accountId', 'account_role_mismatch');
    return row;
  }
  async function owner(id: unknown, companyRow: Row) {
    await actor(id, 'OWNER');
    if (!same(companyRow.ownerId, id)) integrity('companyId', 'owner_mismatch');
  }
  async function target(type: unknown, id: unknown): Promise<Row> {
    const name = targetCollections[String(type)];
    if (!name) integrity('targetType', 'target_type_invalid');
    const row = await load(name, id);
    if (type === 'MESSAGE') {
      const inquiry = await load('inquiries', row.inquiryId);
      return {
        ...row,
        companyId: inquiry.companyId,
        businessId: inquiry.businessId,
        branchId: inquiry.branchId,
      };
    }
    if (type === 'COMPANY') return { ...row, companyId: row._id };
    if (type === 'BUSINESS') return { ...row, businessId: row._id };
    if (type === 'BRANCH') return { ...row, branchId: row._id };
    if (type === 'PORTFOLIO') {
      const parent = await target(row.scope, row.targetId);
      return { ...parent, ...row, companyId: parent.companyId };
    }
    if (type === 'REPORT') {
      const reported = await target(row.targetType, row.targetId);
      return {
        ...row,
        companyId: reported.companyId,
        businessId: reported.businessId,
        branchId: reported.branchId,
      };
    }
    return row;
  }
  switch (collection) {
    case 'accounts':
      if (value('photo')) {
        if (value('role') !== 'CUSTOMER')
          integrity('photo', 'account_role_mismatch');
        await media(value('photo') as MediaRef, 'ACCOUNT_PHOTO', document._id);
      }
      break;
    case 'companies': {
      await actor(value('ownerId'), 'OWNER');
      if (value('logo'))
        await media(
          value('logo') as MediaRef,
          'COMPANY_LOGO',
          value('ownerId'),
        );
      if (value('cover'))
        await media(
          value('cover') as MediaRef,
          'COMPANY_COVER',
          value('ownerId'),
        );
      break;
    }
    case 'businesses':
      if (document.isNew) eligible(await company());
      else await company();
      break;
    case 'branches': {
      const parent = await business();
      if (document.isNew) eligible(await company(), parent);
      document.set('cityKey', normalizedKey(String(value('city'))));
      const areas = (value('serviceAreas') as string[] | undefined) ?? [];
      const keys = areas.map(normalizedKey);
      if (new Set(keys).size !== keys.length)
        integrity('serviceAreas', 'duplicate_area');
      document.set('serviceAreaKeys', keys);
      if (!document.isNew && document.isModified('priceCurrencyCode')) {
        const links = await models
          .branchServices!.find({ branchId: document._id, enabled: true })
          .session(session)
          .lean<Row>()
          .cursor();
        for await (const link of links) {
          const service = await load('services', link.serviceId);
          if (!service.active) continue;
          effectivePrice(
            service.basePrice as Money,
            String(value('priceCurrencyCode')),
            link.overridePrice as Money | undefined,
          );
        }
      }
      break;
    }
    case 'services':
    case 'productListings': {
      const parent = await business();
      if (document.isNew) eligible(await company(), parent);
      if (value('categoryId')) {
        const category = await load('serviceCategories', value('categoryId'));
        if (category.businessType !== parent.type)
          integrity('categoryId', 'business_type_mismatch');
      }
      await media(
        value('image') as MediaRef,
        collection === 'services' ? 'SERVICE_IMAGE' : 'PRODUCT_IMAGE',
      );
      if (
        collection === 'services' &&
        !document.isNew &&
        document.isModified('basePrice')
      ) {
        const links = await models
          .branchServices!.find({ serviceId: document._id, enabled: true })
          .session(session)
          .lean<Row>()
          .cursor();
        for await (const link of links) {
          const branchRow = await load('branches', link.branchId);
          if (!branchRow.active) continue;
          effectivePrice(
            value('basePrice') as Money,
            String(branchRow.priceCurrencyCode),
            link.overridePrice as Money | undefined,
          );
        }
      }
      break;
    }
    case 'serviceCategories':
      document.set('normalizedName', normalizedKey(String(value('name'))));
      break;
    case 'branchServices': {
      const branchRow = await branch();
      const service = await load('services', value('serviceId'));
      if (
        !same(service.businessId, branchRow.businessId) ||
        !same(service.companyId, branchRow.companyId)
      )
        integrity('serviceId', 'business_mismatch');
      if (
        value('overridePrice') &&
        (value('enabled') ||
          document.isNew ||
          document.isModified('overridePrice')) &&
        (value('overridePrice') as Money).currencyCode !==
          branchRow.priceCurrencyCode
      )
        integrity('overridePrice', 'currency_mismatch');
      if (value('enabled')) {
        effectivePrice(
          service.basePrice as Money,
          String(branchRow.priceCurrencyCode),
          value('overridePrice') as Money | undefined,
        );
        if (document.isNew || document.isModified('enabled')) {
          eligible(await company(), await business());
          if (!branchRow.active || !service.active)
            integrity('enabled', 'offering_unavailable');
        }
      }
      break;
    }
    case 'companyMemberships':
      await company();
      await actor(value('accountId'), 'MANAGER');
      break;
    case 'accessGrants': {
      const member = await load('companyMemberships', value('membershipId'));
      derive('companyId', member.companyId);
      await scopeTarget(value('scope'), value('targetId'));
      grantValue.parse({
        scope: value('scope'),
        targetId: value('targetId'),
        actions: value('actions'),
      });
      break;
    }
    case 'managerInvitations': {
      const companyRow = await company();
      await owner(value('invitedBy'), companyRow);
      for (const proposed of (value('proposedGrants') as Row[] | undefined) ??
        []) {
        grantValue.parse({
          scope: proposed.scope,
          targetId: proposed.targetId,
          actions: proposed.actions,
        });
        await scopeTarget(proposed.scope, proposed.targetId);
      }
      if (value('acceptedBy')) {
        const accepted = await actor(value('acceptedBy'), 'MANAGER');
        if (accepted.normalizedEmail !== value('invitedEmail'))
          integrity('acceptedBy', 'invited_email_mismatch');
      }
      if (document.isNew && (value('expiresAt') as Date) <= new Date())
        integrity('expiresAt', 'invitation_expired');
      if (
        value('status') === 'EXPIRED' &&
        (value('expiresAt') as Date) > new Date()
      )
        integrity('expiresAt', 'not_expired');
      break;
    }
    case 'verificationSubmissions': {
      const row = await company();
      await owner(value('submittedBy'), row);
      if (document.isNew || document.isModified('documents')) {
        let retained: MediaRef[] = [];
        if (value('previousSubmissionId')) {
          const predecessor = await load(
            'verificationSubmissions',
            value('previousSubmissionId'),
          );
          if (
            !same(predecessor.companyId, row._id) ||
            !same(predecessor.submittedBy, value('submittedBy')) ||
            predecessor.status !== 'CORRECTION_REQUIRED' ||
            Number(predecessor.revision) + 1 !== value('revision')
          )
            integrity('previousSubmissionId', 'verification_revision_mismatch');
          retained = predecessor.documents as MediaRef[];
        }
        for (const ref of (value('documents') as MediaRef[] | undefined) ?? [])
          await media(
            ref,
            'VERIFICATION_DOCUMENT',
            value('submittedBy'),
            retained.some(prior => prior.assetId === ref.assetId),
          );
      }
      if (value('reviewedBy')) await actor(value('reviewedBy'), 'ADMIN');
      break;
    }
    case 'inquiries': {
      const offering = await load('branchServices', value('branchServiceId'));
      for (const field of ['companyId', 'businessId', 'branchId', 'serviceId'])
        derive(field, offering[field]);
      await actor(value('customerId'), 'CUSTOMER');
      if (document.isNew) {
        const companyRow = await company();
        const businessRow = await business();
        const branchRow = await branch();
        const serviceRow = await load('services', offering.serviceId);
        eligible(companyRow, businessRow);
        if (!offering.enabled || !branchRow.active || !serviceRow.active)
          integrity('branchServiceId', 'offering_unavailable');
        // Snapshot is always derived, never accepted as client-supplied history.
        document.set('offeringSnapshot', {
          companyName: companyRow.name,
          businessName: businessRow.name,
          branchName: branchRow.name,
          serviceName: serviceRow.name,
          price: effectivePrice(
            serviceRow.basePrice as Money,
            String(branchRow.priceCurrencyCode),
            offering.overridePrice as Money | undefined,
          ),
        });
      }
      break;
    }
    case 'inquiryReads': {
      await actor(value('accountId'));
      const message = await load('messages', value('messageId'));
      derive('inquiryId', message.inquiryId);
      const through = value('through');
      if (
        !(through instanceof Date) ||
        !(message.createdAt instanceof Date) ||
        through.getTime() !== message.createdAt.getTime()
      )
        integrity('through', 'reference_scope_mismatch');
      break;
    }
    case 'messages': {
      const inquiry = await load('inquiries', value('inquiryId'));
      const sender = await actor(value('senderId'));
      const companyRow = await load('companies', inquiry.companyId);
      const isCustomer = same(value('senderId'), inquiry.customerId);
      if (!isCustomer && !same(value('senderId'), companyRow.ownerId)) {
        const member = await models
          .companyMemberships!.findOne({
            companyId: inquiry.companyId,
            accountId: sender._id,
            status: 'ACTIVE',
          })
          .session(session);
        if (sender.role !== 'MANAGER' || !member)
          integrity('senderId', 'conversation_sender_mismatch');
      }
      if (value('kind') === 'QUOTATION' && isCustomer)
        integrity('quotation', 'company_sender_required');
      for (const ref of (value('attachments') as MediaRef[] | undefined) ??
        []) {
        await media(ref, 'CHAT_IMAGE', value('senderId'));
        const asset = await models
          .mediaAssets!.findOne({ assetId: ref.assetId })
          .session(session)
          .lean<Row>();
        if (asset?.companyId && !same(asset.companyId, inquiry.companyId))
          integrity('attachments', 'media_company_mismatch');
      }
      break;
    }
    case 'reviews': {
      const inquiry = await load('inquiries', value('inquiryId'));
      for (const field of [
        'customerId',
        'companyId',
        'businessId',
        'branchId',
        'serviceId',
      ])
        derive(field, inquiry[field]);
      break;
    }
    case 'pendingEvents': {
      const subject = await load(
        eventCollections[String(value('type'))] ?? '',
        value('subjectId'),
      );
      derive(
        'companyId',
        value('type') === 'COMPANY_VERIFIED'
          ? subject._id
          : subject.companyId ??
              (await load('inquiries', subject.inquiryId)).companyId,
      );
      break;
    }
    case 'notifications': {
      await actor(value('recipientId'));
      const event = await load('pendingEvents', value('eventId'));
      if (value('type') !== event.type)
        integrity('type', 'event_type_mismatch');
      derive('targetId', event.subjectId);
      break;
    }
    case 'pushDeliveries': {
      await load('notifications', value('notificationId'));
      await load('deviceRegistrations', value('deviceId'));
      break;
    }
    case 'portfolioPosts':
      await scopeTarget(value('scope'), value('targetId'));
      for (const ref of (value('media') as MediaRef[] | undefined) ?? [])
        await media(ref, 'PORTFOLIO_MEDIA');
      break;
    case 'activityEvents': {
      const type = String(value('type'));
      const typeTargets: Record<string, string> = {
        COMPANY_VIEW: 'COMPANY',
        BUSINESS_VIEW: 'BUSINESS',
        BRANCH_VIEW: 'BRANCH',
        SERVICE_VIEW: 'SERVICE',
        BRANCH_SERVICE_VIEW: 'BRANCH_SERVICE',
        PRODUCT_VIEW: 'PRODUCT',
        PORTFOLIO_VIEW: 'PORTFOLIO',
        INQUIRY_CREATED: 'INQUIRY',
        REVIEW_CREATED: 'REVIEW',
      };
      const subject = await target(typeTargets[type], value('subjectId'));
      derive('companyId', subject.companyId);
      derive('businessId', subject.businessId);
      derive('branchId', subject.branchId);
      if (value('businessId')) await business();
      if (value('branchId')) await branch();
      if (value('sourceEventId')) {
        const event = await load('pendingEvents', value('sourceEventId'));
        if (event.type !== type || !same(event.subjectId, subject._id))
          integrity('sourceEventId', 'event_subject_mismatch');
      }
      break;
    }
    case 'reports': {
      await actor(value('reporterId'));
      const subject = await target(value('targetType'), value('targetId'));
      if (value('reviewerId')) await actor(value('reviewerId'), 'ADMIN');
      for (const id of (value('evidenceMessageIds') as
        | Types.ObjectId[]
        | undefined) ?? []) {
        const message = await load('messages', id);
        if (
          value('targetType') !== 'MESSAGE' ||
          (document.isNew
            ? !same(message._id, subject._id)
            : !same(message.inquiryId, subject.inquiryId))
        )
          integrity('evidenceMessageIds', 'unrelated_evidence');
      }
      if (document.isNew && value('targetType') === 'MESSAGE') {
        const inquiry = await load('inquiries', subject.inquiryId);
        const companyRow = await load('companies', inquiry.companyId);
        const member = await models
          .companyMemberships!.exists({
            companyId: inquiry.companyId,
            accountId: value('reporterId'),
            status: 'ACTIVE',
          })
          .session(session);
        if (
          !same(inquiry.customerId, value('reporterId')) &&
          !same(companyRow.ownerId, value('reporterId')) &&
          !member
        )
          integrity('reporterId', 'unrelated_reporter');
      }
      break;
    }
    case 'authSessions': {
      await actor(value('accountId'));
      if (value('replacedBySessionId')) {
        const replacement = await load(
          'authSessions',
          value('replacedBySessionId'),
        );
        if (
          !same(replacement.accountId, value('accountId')) ||
          !same(replacement.familyId, value('familyId')) ||
          replacement.installationId !== value('installationId') ||
          (replacement.authVersion ?? 0) !== value('authVersion') ||
          same(replacement._id, document._id)
        )
          integrity('replacedBySessionId', 'session_family_mismatch');
      }
      break;
    }
    case 'deviceRegistrations': {
      const account = await actor(value('accountId'));
      const sessionRow = await load('authSessions', value('sessionId'));
      if (
        !same(sessionRow.accountId, account._id) ||
        sessionRow.installationId !== value('installationId')
      )
        integrity('sessionId', 'device_session_mismatch');
      if (
        (account.role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY') !==
        value('audience')
      )
        integrity('audience', 'audience_role_mismatch');
      if (
        !value('revokedAt') &&
        (sessionRow.status !== 'ACTIVE' ||
          (sessionRow.expiresAt as Date) <= new Date())
      )
        integrity('sessionId', 'inactive_session');
      break;
    }
    case 'mediaAssets': {
      const uploader = await actor(value('uploaderId'));
      if (
        value('purpose') === 'ACCOUNT_PHOTO' &&
        (uploader.role !== 'CUSTOMER' ||
          (value('targetId') && !same(value('targetId'), uploader._id)))
      )
        integrity('uploaderId', 'media_uploader_mismatch');
      if (value('companyId')) {
        const companyRow = await company();
        const member = await models
          .companyMemberships!.exists({
            companyId: companyRow._id,
            accountId: uploader._id,
            status: 'ACTIVE',
          })
          .session(session);
        if (
          !same(companyRow.ownerId, uploader._id) &&
          !member &&
          value('purpose') !== 'CHAT_IMAGE' &&
          value('status') !== 'REVOKED'
        )
          integrity('uploaderId', 'media_company_mismatch');
      }
      if (value('portfolioScope') && value('portfolioTargetId')) {
        const parent = await target(value('portfolioScope'), value('portfolioTargetId'));
        if (!same(parent.companyId, value('companyId')) ||
            (parent.businessId && !same(parent.businessId, value('businessId'))))
          integrity('portfolioTargetId', 'media_scope_mismatch');
      }
      if (value('targetId')) {
        const subject = await target(value('targetType'), value('targetId'));
        if (subject.companyId) derive('companyId', subject.companyId);
        const purpose = String(value('purpose')) as keyof typeof mediaTargets;
        const [type, refField] = mediaTargets[purpose];
        if (type !== value('targetType'))
          integrity('targetType', 'media_purpose_target_mismatch');
        if (value('providerPublicId') && document.isModified('targetId')) {
          if (
            !session?.inTransaction() ||
            !same(document.$locals.mediaActorId, uploader._id)
          )
            integrity('targetId', 'media_actor_transaction_required');
          if (
            value('businessId') &&
            !same(value('businessId'), subject.businessId)
          )
            integrity('targetId', 'media_business_mismatch');
          if (purpose === 'PORTFOLIO_MEDIA' &&
              (value('portfolioScope')
                ? value('portfolioScope') !== subject.scope ||
                  !same(value('portfolioTargetId'), subject.targetId)
                : subject.scope !== 'BUSINESS'))
            integrity('targetId', 'media_scope_mismatch');
          if (
            purpose === 'VERIFICATION_DOCUMENT' &&
            !same(subject.submittedBy, uploader._id)
          )
            integrity('targetId', 'media_uploader_mismatch');
          if (purpose === 'CHAT_IMAGE') {
            const inquiry = await load('inquiries', subject.inquiryId);
            if (
              value('inquiryId')
                ? !same(value('inquiryId'), inquiry._id)
                : !same(value('branchServiceId'), inquiry.branchServiceId) ||
                  !same(uploader._id, inquiry.customerId)
            )
              integrity('targetId', 'media_conversation_mismatch');
          }
        }
        const reference = subject[refField];
        const refs = Array.isArray(reference) ? reference : [reference];
        if (
          !refs.some(
            ref =>
              ref &&
              typeof ref === 'object' &&
              'assetId' in ref &&
              ref.assetId === value('assetId'),
          )
        )
          integrity('targetId', 'media_attachment_missing');
        if (
          value('purpose') === 'CHAT_IMAGE' &&
          !same(subject.senderId, uploader._id)
        )
          integrity('targetId', 'media_uploader_mismatch');
      }
      break;
    }
    case 'auditLogs': {
      await actor(value('actorId'));
      const subject = await target(value('targetType'), value('targetId'));
      if (subject.companyId) derive('companyId', subject.companyId);
      if (value('targetType') === 'COMPANY') derive('companyId', subject._id);
      if (value('companyId')) await company();
      if (value('businessId')) await business();
      if (value('branchId')) await branch();
      break;
    }
  }
}
