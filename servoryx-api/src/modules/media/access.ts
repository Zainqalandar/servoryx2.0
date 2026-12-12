import type { Types, ClientSession } from 'mongoose';
import type { Models, Records } from '../../shared/persistence/models';
import { mediaTargets } from '../../shared/persistence/integrity';
import { AppError } from '../../shared/errors';
import { createAccessPolicy, type Actor } from '../access/policy';
import { discoverableCompany } from '../companies/eligibility';
import type { UploadInput } from './contracts';

export type { Actor } from '../access/policy';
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
  const policy = createAccessPolicy(models);

  async function conversation(
    actor: Actor,
    inquiry: Inquiry,
    write: boolean,
    session: ClientSession | null = null,
  ) {
    if (actor.role === 'CUSTOMER' && sameId(actor._id, inquiry.customerId))
      return policy.currentRole(actor, 'CUSTOMER', session);
    return policy.allows(
      actor,
      { scope: 'BRANCH', targetId: inquiry.branchId },
      write ? ['INQUIRY_READ', 'INQUIRY_REPLY'] : ['INQUIRY_READ'],
      { session, verified: write },
    );
  }

  async function upload(
    actor: Actor,
    input: Omit<UploadInput, 'requestKey'>,
    session: ClientSession | null = null,
  ) {
    if (!(await policy.currentRole(actor, actor.role, session)))
      throw forbidden();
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
      const required =
        input.purpose === 'SERVICE_IMAGE'
          ? 'CATALOGUE_MANAGE'
          : input.purpose === 'PRODUCT_IMAGE'
          ? 'PRODUCT_MANAGE'
          : 'POST_MANAGE';
      if (
        !(await policy.allows(
          actor,
          { scope: 'BUSINESS', targetId: business._id },
          [required],
          { session, verified: true, activeTarget: true },
        ))
      )
        throw forbidden();
      return { companyId: business.companyId, businessId: business._id };
    }
    if (actor.role !== 'OWNER') throw forbidden();
    const company = await policy.ownedCompany(actor, { session });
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
      if (actor.role === 'ADMIN' && (await policy.currentRole(actor, 'ADMIN')))
        return;
      if (
        actor.role === 'OWNER' &&
        sameId(
          (await policy.ownedCompany(actor, { includeInactive: true }))?._id,
          submission.companyId,
        )
      )
        return;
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

  return { upload, deliver, attach, liveUploader };
}
