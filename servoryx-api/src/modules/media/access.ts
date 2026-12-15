import { Types, type ClientSession } from 'mongoose';
import type { Models, Records } from '../../shared/persistence/models';
import { mediaTargets } from '../../shared/persistence/integrity';
import { AppError } from '../../shared/errors';
import { createAccessPolicy, type Actor } from '../access/policy';
import { discoverableCompany } from '../companies/eligibility';
import { availableOffering, conversationAccess } from '../inquiries/access';
import { publicShowcaseScope, showcaseAction } from '../showcase/scope';
import type { UploadInput } from './contracts';

export type { Actor } from '../access/policy';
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
  const conversation = conversationAccess(models);

  async function upload(
    actor: Actor,
    input: Omit<UploadInput, 'requestKey'>,
    session: ClientSession | null = null,
  ) {
    if (!(await policy.currentRole(actor, actor.role, session)))
      throw forbidden();
    if (input.purpose === 'ACCOUNT_PHOTO') {
      if (actor.role !== 'CUSTOMER') throw forbidden();
      return {};
    }
    if (input.purpose === 'CHAT_IMAGE') {
      if (input.inquiryId) {
        const inquiry = await models.inquiries
          .findById(input.inquiryId)
          .session(session);
        if (!inquiry || !(await conversation(actor, inquiry, 'reply', session)))
          throw forbidden();
        return { companyId: inquiry.companyId, inquiryId: inquiry._id };
      }
      if (actor.role !== 'CUSTOMER') throw forbidden();
      const link =
        input.branchServiceId &&
        (await availableOffering(models, input.branchServiceId, session));
      if (!link) throw forbidden();
      return { companyId: link.companyId, branchServiceId: link._id };
    }
    if (
      input.purpose === 'PORTFOLIO_MEDIA' &&
      input.portfolioScope &&
      input.portfolioTargetId
    ) {
      const target = {
        scope: input.portfolioScope,
        targetId: new Types.ObjectId(input.portfolioTargetId),
      };
      if (
        !(await policy.allows(actor, target, ['POST_MANAGE'], {
          session,
          verified: true,
          activeTarget: true,
        }))
      )
        throw forbidden();
      const scope = await policy.resolve(target, session);
      if (!scope) throw forbidden();
      return {
        companyId: scope.companyId,
        portfolioScope: target.scope,
        portfolioTargetId: target.targetId,
        ...(scope.scope === 'BRANCH'
          ? { businessId: scope.businessId }
          : scope.scope === 'BUSINESS'
          ? { businessId: scope.targetId }
          : {}),
      };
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
        ...(asset.portfolioScope && asset.portfolioTargetId
          ? {
              portfolioScope: asset.portfolioScope,
              portfolioTargetId: String(asset.portfolioTargetId),
            }
          : asset.businessId
          ? { businessId: String(asset.businessId) }
          : {}),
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
      case 'SERVICE_IMAGE': {
        if (!asset.businessId) return false;
        const business = await models.businesses.exists({
          _id: asset.businessId,
          companyId: company._id,
          active: true,
        });
        if (!business) return false;
        const service = await models.services.findOne({
          _id: asset.targetId,
          businessId: asset.businessId,
          companyId: company._id,
          active: true,
        });
        return containsRef(service?.image, asset.assetId);
      }
      case 'PORTFOLIO_MEDIA':
        try {
          await showcaseDelivery(null, asset);
          return true;
        } catch (error) {
          if (error instanceof AppError && error.status === 404) return false;
          throw error;
        }
      default:
        return false;
    }
  }

  async function showcaseDelivery(actor: Actor | null, asset: Asset) {
    if (!asset.targetId || !asset.companyId) throw missing();
    const key = { _id: asset.targetId, companyId: asset.companyId };
    const product =
      asset.purpose === 'PRODUCT_IMAGE'
        ? await models.productListings.findOne(key)
        : null;
    const post =
      asset.purpose === 'PORTFOLIO_MEDIA'
        ? await models.portfolioPosts.findOne(key)
        : null;
    const row = product ?? post;
    if (
      !row ||
      row.status === 'REMOVED' ||
      !containsRef(product?.image ?? post?.media, asset.assetId)
    )
      throw missing();
    const target = product
      ? { scope: 'BUSINESS' as const, targetId: product.businessId }
      : { scope: post!.scope, targetId: post!.targetId };
    if (row.status === 'ACTIVE' && row.active !== false) {
      const [visible] = await publicShowcaseScope(models, target);
      if (visible?.companyId.equals(row.companyId)) return;
    }
    if (
      !actor ||
      !(await policy.allows(actor, target, [
        showcaseAction(product ? 'products' : 'portfolio'),
      ]))
    )
      throw missing();
  }

  async function deliver(actor: Actor | null, asset: Asset) {
    if (!asset.providerPublicId || asset.status === 'REVOKED') throw missing();
    if (
      asset.status === 'ATTACHED' &&
      asset.targetId &&
      (asset.purpose === 'PRODUCT_IMAGE' || asset.purpose === 'PORTFOLIO_MEDIA')
    )
      return showcaseDelivery(actor, asset);
    if (await isPublished(asset)) return;
    if (!actor || actor.status !== 'ACTIVE') throw missing();
    if (asset.purpose === 'ACCOUNT_PHOTO' && asset.status === 'ATTACHED') {
      if (
        !sameId(actor._id, asset.uploaderId) ||
        !sameId(actor._id, asset.targetId) ||
        !(await models.accounts.exists({
          _id: actor._id,
          role: 'CUSTOMER',
          status: 'ACTIVE',
          'photo.assetId': asset.assetId,
        }))
      )
        throw missing();
      return;
    }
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
        !(await conversation(actor, inquiry, 'read'))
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

  return { upload, deliver, attach, liveUploader, isPublished };
}
