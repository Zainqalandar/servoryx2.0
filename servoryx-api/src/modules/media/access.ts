import type { Types, ClientSession } from 'mongoose';
import type { Models, Records } from '../../shared/persistence/models';
import { mediaTargets } from '../../shared/persistence/integrity';
import { AppError } from '../../shared/errors';
import { matchesGrantScope } from '../access/scope';
import type { actions } from '../../shared/persistence/values';
import {
  discoverableCompany,
  isCompanyDiscoverable,
} from '../companies/eligibility';
import type { UploadInput } from './contracts';

export type Actor = Pick<Records['accounts'], 'role' | 'status'> & {
  _id: Types.ObjectId;
};
type Inquiry = Records['inquiries'] & { _id: Types.ObjectId };
export type Asset = Records['mediaAssets'] & { _id: Types.ObjectId };
export const forbidden = () =>
  new AppError(403, 'FORBIDDEN', 'This media operation is not permitted.');
export const missing = () =>
  new AppError(404, 'NOT_FOUND', 'Media is unavailable.');
export const sameId = (a: unknown, b: unknown) =>
  !!a && !!b && String(a) === String(b);

export function containsRef(value: unknown, assetId: string): boolean {
  return (Array.isArray(value) ? value : [value]).some(
    ref =>
      ref &&
      typeof ref === 'object' &&
      'assetId' in ref &&
      ref.assetId === assetId,
  );
}

export function mediaAccess(models: Models) {
  async function manager(
    actor: Actor,
    companyId: Types.ObjectId,
    target: Parameters<typeof matchesGrantScope>[2],
    required: readonly (typeof actions)[number][],
    session: ClientSession | null,
  ) {
    if (actor.role !== 'MANAGER') return false;
    const member = await models.companyMemberships
      .findOne({ accountId: actor._id, companyId, status: 'ACTIVE' })
      .session(session);
    if (!member) return false;
    const grants = await models.accessGrants
      .find({
        membershipId: member._id,
        companyId,
        active: true,
        targetId: {
          $in: [
            target.targetId,
            ...(target.businessId ? [target.businessId] : []),
          ],
        },
      })
      .session(session);
    return required.every(action =>
      grants.some(grant => matchesGrantScope(grant, action, target)),
    );
  }

  async function conversation(
    actor: Actor,
    inquiry: Inquiry,
    write: boolean,
    session: ClientSession | null = null,
  ) {
    if (actor.status !== 'ACTIVE') return false;
    if (actor.role === 'CUSTOMER' && sameId(actor._id, inquiry.customerId))
      return true;
    const company = await models.companies
      .findById(inquiry.companyId)
      .session(session);
    if (!company?.active) return false;
    if (actor.role === 'OWNER' && sameId(company.ownerId, actor._id))
      return true;
    return manager(
      actor,
      inquiry.companyId,
      {
        scope: 'BRANCH',
        targetId: inquiry.branchId,
        businessId: inquiry.businessId,
      },
      write ? ['INQUIRY_READ', 'INQUIRY_REPLY'] : ['INQUIRY_READ'],
      session,
    );
  }

  async function upload(
    actor: Actor,
    input: Omit<UploadInput, 'requestKey'>,
    session: ClientSession | null = null,
  ) {
    if (actor.status !== 'ACTIVE') throw forbidden();
    if (input.purpose === 'CHAT_IMAGE') {
      if (input.inquiryId) {
        const inquiry = await models.inquiries
          .findById(input.inquiryId)
          .session(session);
        if (!inquiry || !(await conversation(actor, inquiry, true, session)))
          throw forbidden();
        return { companyId: inquiry.companyId, inquiryId: inquiry._id };
      }
      if (actor.role !== 'CUSTOMER') throw forbidden();
      const link = await models.branchServices
        .findById(input.branchServiceId)
        .session(session);
      if (!link?.enabled) throw forbidden();
      const company = await models.companies
        .exists({
          _id: link.companyId,
          ...discoverableCompany,
        })
        .session(session);
      const business = await models.businesses
        .exists({
          _id: link.businessId,
          companyId: link.companyId,
          active: true,
        })
        .session(session);
      const branch = await models.branches
        .exists({
          _id: link.branchId,
          companyId: link.companyId,
          businessId: link.businessId,
          active: true,
        })
        .session(session);
      const service = await models.services
        .exists({
          _id: link.serviceId,
          companyId: link.companyId,
          businessId: link.businessId,
          active: true,
        })
        .session(session);
      if (!company || !business || !branch || !service) throw forbidden();
      return { companyId: link.companyId, branchServiceId: link._id };
    }
    if (input.businessId) {
      const business = await models.businesses
        .findById(input.businessId)
        .session(session);
      if (!business?.active) throw forbidden();
      const company = await models.companies
        .findById(business.companyId)
        .session(session);
      if (!company || !isCompanyDiscoverable(company)) throw forbidden();
      const required =
        input.purpose === 'SERVICE_IMAGE'
          ? 'CATALOGUE_MANAGE'
          : input.purpose === 'PRODUCT_IMAGE'
          ? 'PRODUCT_MANAGE'
          : 'POST_MANAGE';
      if (
        !(actor.role === 'OWNER' && sameId(company.ownerId, actor._id)) &&
        !(await manager(
          actor,
          company._id,
          { scope: 'BUSINESS', targetId: business._id },
          [required],
          session,
        ))
      )
        throw forbidden();
      return { companyId: company._id, businessId: business._id };
    }
    if (actor.role !== 'OWNER') throw forbidden();
    const company = await models.companies
      .findOne({ ownerId: actor._id })
      .session(session);
    if (company && !company.active) throw forbidden();
    return company ? { companyId: company._id } : {};
  }

  async function liveUploader(
    actor: Actor,
    asset: Asset,
    session: ClientSession | null = null,
  ) {
    if (!asset.uploadKey || !sameId(actor._id, asset.uploaderId))
      throw forbidden();
    const scope = await upload(
      actor,
      {
        purpose: asset.purpose,
        ...(asset.businessId ? { businessId: String(asset.businessId) } : {}),
        ...(asset.inquiryId ? { inquiryId: String(asset.inquiryId) } : {}),
        ...(asset.branchServiceId
          ? { branchServiceId: String(asset.branchServiceId) }
          : {}),
      },
      session,
    );
    if (asset.companyId && !sameId(asset.companyId, scope.companyId))
      throw forbidden();
  }

  async function isPublished(asset: Asset) {
    if (
      asset.visibility !== 'PUBLIC' ||
      asset.status !== 'ATTACHED' ||
      !asset.targetId ||
      !asset.companyId
    )
      return false;
    const company = await models.companies.findOne({
      _id: asset.companyId,
      ...discoverableCompany,
    });
    if (!company) return false;
    switch (asset.purpose) {
      case 'COMPANY_LOGO':
        return (
          sameId(asset.targetId, company._id) &&
          containsRef(company.logo, asset.assetId)
        );
      case 'COMPANY_COVER':
        return (
          sameId(asset.targetId, company._id) &&
          containsRef(company.cover, asset.assetId)
        );
      case 'SERVICE_IMAGE':
      case 'PRODUCT_IMAGE':
      case 'PORTFOLIO_MEDIA': {
        if (!asset.businessId) return false;
        const business = await models.businesses.exists({
          _id: asset.businessId,
          companyId: company._id,
          active: true,
        });
        if (!business) return false;
        if (asset.purpose === 'SERVICE_IMAGE') {
          const service = await models.services.findOne({
            _id: asset.targetId,
            businessId: asset.businessId,
            companyId: company._id,
            active: true,
          });
          return containsRef(service?.image, asset.assetId);
        }
        if (asset.purpose === 'PRODUCT_IMAGE') {
          const product = await models.productListings.findOne({
            _id: asset.targetId,
            businessId: asset.businessId,
            companyId: company._id,
            status: 'ACTIVE',
          });
          return containsRef(product?.image, asset.assetId);
        }
        const post = await models.portfolioPosts.findOne({
          _id: asset.targetId,
          companyId: company._id,
          status: 'ACTIVE',
        });
        if (!post || !containsRef(post.media, asset.assetId)) return false;
        if (post.scope === 'BUSINESS')
          return sameId(post.targetId, asset.businessId);
        return (
          post.scope === 'BRANCH' &&
          Boolean(
            await models.branches.exists({
              _id: post.targetId,
              companyId: company._id,
              businessId: asset.businessId,
              active: true,
            }),
          )
        );
      }
      default:
        return false;
    }
  }

  async function deliver(actor: Actor | null, asset: Asset) {
    if (!asset.providerPublicId || asset.status === 'REVOKED') throw missing();
    if (await isPublished(asset)) return;
    if (!actor || actor.status !== 'ACTIVE') throw missing();
    if (
      asset.status === 'ATTACHED' &&
      asset.targetId &&
      asset.purpose === 'CHAT_IMAGE'
    ) {
      const message = await models.messages.findById(asset.targetId);
      const inquiry =
        message && (await models.inquiries.findById(message.inquiryId));
      if (
        !message ||
        !inquiry ||
        !containsRef(message.attachments, asset.assetId) ||
        !(await conversation(actor, inquiry, false))
      )
        throw missing();
      return;
    }
    if (
      asset.status === 'ATTACHED' &&
      asset.targetId &&
      asset.purpose === 'VERIFICATION_DOCUMENT'
    ) {
      if (!asset.companyId) throw missing();
      const submission = await models.verificationSubmissions.findOne({
        _id: asset.targetId,
        companyId: asset.companyId,
      });
      if (!submission || !containsRef(submission.documents, asset.assetId))
        throw missing();
      if (actor.role === 'ADMIN') return;
      const company = await models.companies.findById(submission.companyId);
      if (actor.role === 'OWNER' && sameId(company?.ownerId, actor._id)) return;
      throw missing();
    }
    try {
      await liveUploader(actor, asset);
    } catch (error) {
      if (error instanceof AppError && error.status === 403) throw missing();
      throw error;
    }
  }

  async function attach(
    actorId: Types.ObjectId,
    assetId: string,
    purpose: Asset['purpose'],
    targetId: Types.ObjectId,
    session: ClientSession,
  ) {
    if (!session.inTransaction())
      throw new Error('Media attachment requires the target transaction.');
    const actor = await models.accounts
      .findOne({ _id: actorId, status: 'ACTIVE' })
      .session(session);
    const asset = await models.mediaAssets
      .findOne({ assetId, uploaderId: actorId, purpose, status: 'UPLOADED' })
      .session(session);
    if (!actor || !asset) throw forbidden();
    await liveUploader(actor, asset, session);
    asset.$locals.mediaActorId = actorId;
    asset.status = 'ATTACHED';
    asset.targetType = mediaTargets[purpose][0];
    asset.targetId = targetId;
    await asset.save({ session });
    return {
      assetId: asset.assetId,
      resourceType: asset.resourceType,
      visibility: asset.visibility,
    };
  }

  return { upload, deliver, attach };
}
