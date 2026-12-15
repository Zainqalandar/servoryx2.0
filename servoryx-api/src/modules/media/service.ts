import { randomUUID, createHash } from 'node:crypto';
import mongoose from 'mongoose';
import type { Logger } from 'pino';
import type { Models } from '../../shared/persistence/models';
import { AppError } from '../../shared/errors';
import {
  providerUnavailable,
  type MediaProvider,
  type StoredObject,
} from '../../integrations/cloudinary';
import { cursorPage } from '../../shared/pagination';
import {
  accessSeconds,
  type UploadInput,
  type parseStagedQuery,
} from './contracts';
import {
  forbidden,
  mediaAccess,
  missing,
  type Actor,
  type Asset,
} from './access';
import { validateContent } from './content';
import { restrictedMediaPurposes } from '../infrastructure/schemas';
import type { createDemoMediaReader } from './demo-media';

function storedObject(asset: Asset): StoredObject {
  if (!asset.providerPublicId) throw missing();
  return {
    publicId: asset.providerPublicId,
    resourceType: asset.resourceType,
    format: asset.resourceType === 'raw' ? 'pdf' : 'webp',
  };
}

function dto(asset: Asset) {
  return {
    ref: {
      assetId: asset.assetId,
      resourceType: asset.resourceType,
      visibility: asset.visibility,
    },
    purpose: asset.purpose,
    mimeType: asset.mimeType,
    bytes: asset.bytes,
    status: asset.status,
  };
}

export function createMediaService(
  models: Models,
  provider: MediaProvider | null,
  logger: Logger,
  demoMedia?: ReturnType<typeof createDemoMediaReader>,
) {
  const access = mediaAccess(models);
  function configured() {
    if (!provider) throw providerUnavailable();
    return provider;
  }

  async function upload(
    actor: Actor,
    input: UploadInput,
    file: Express.Multer.File,
  ) {
    const storage = configured();
    const scope = await access.upload(actor, input);
    const content = await validateContent(file, input.purpose);
    // Hash raw bytes for replay consistency across image normalizer upgrades.
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          input.purpose,
          input.businessId,
          input.inquiryId,
          input.branchServiceId,
          file.mimetype,
          ...(input.portfolioScope
            ? [input.portfolioScope, input.portfolioTargetId]
            : []),
        ]),
      )
      .update(file.buffer)
      .digest('hex');
    const key = { uploaderId: actor._id, uploadKey: input.requestKey };
    function replay(asset: Asset) {
      if (asset.fingerprint !== fingerprint || asset.status === 'REVOKED')
        throw new AppError(
          409,
          'CONFLICT',
          'This upload key was used. Choose the file again.',
        );
      return { created: false, data: dto(asset) };
    }
    const existing = await models.mediaAssets.findOne(key);
    if (existing) return replay(existing);

    const object: StoredObject = {
      publicId:
        'servoryx_' +
        randomUUID().replaceAll('-', '') +
        (content.resourceType === 'raw' ? '.pdf' : ''),
      resourceType: content.resourceType,
      format: content.format,
    };
    let committed = false;
    try {
      let result: Awaited<ReturnType<MediaProvider['upload']>>;
      try {
        result = await storage.upload(object, content.buffer);
      } catch {
        throw providerUnavailable();
      }
      // Recheck status and authorization after the external upload finishes.
      const current = await models.accounts.findOne({
        _id: actor._id,
        status: 'ACTIVE',
      });
      if (!current) throw forbidden();
      const currentScope = await access.upload(current, input);
      if (JSON.stringify(currentScope) !== JSON.stringify(scope))
        throw forbidden();
      const asset = await models.mediaAssets.create({
        ...key,
        ...scope,
        fingerprint,
        assetId: result.assetId,
        providerPublicId: object.publicId,
        resourceType: object.resourceType,
        purpose: input.purpose,
        visibility: restrictedMediaPurposes.has(input.purpose)
          ? 'RESTRICTED'
          : 'PUBLIC',
        mimeType: content.mimeType,
        bytes: content.buffer.length,
      });
      committed = true;
      return { created: true, data: dto(asset) };
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000 &&
        typeof error.keyPattern === 'object' &&
        error.keyPattern?.uploadKey === 1
      ) {
        const winner = await models.mediaAssets.findOne(key);
        if (winner) return replay(winner);
      }
      throw error;
    } finally {
      if (!committed) {
        // A write can succeed even if the response is lost. Check its unique
        // provider ID before compensating. An unavailable DB leaves the object
        // authenticated and flagged for operator reconciliation.
        try {
          const saved = await models.mediaAssets.exists({
            providerPublicId: object.publicId,
          });
          if (!saved) await storage.destroy(object);
        } catch {
          logger.warn(
            { event: 'media_reconcile', providerObject: object.publicId },
            'Check unconfirmed authenticated upload',
          );
        }
      }
    }
  }

  async function staged(
    actor: Actor,
    input: ReturnType<typeof parseStagedQuery>,
  ) {
    const scope = await access.upload(actor, input.scope);
    const cursor = input.cursor;
    const rows = await models.mediaAssets
      .find({
        uploaderId: actor._id,
        status: 'UPLOADED',
        purpose: input.scope.purpose,
        providerPublicId: { $type: 'string' },
        ...(input.scope.purpose === 'PORTFOLIO_MEDIA'
          ? {
              portfolioScope: input.scope.portfolioScope ?? { $exists: false },
              portfolioTargetId: input.scope.portfolioTargetId ?? {
                $exists: false,
              },
            }
          : {}),
        ...('businessId' in scope && scope.businessId
          ? { businessId: scope.businessId }
          : {}),
        ...('inquiryId' in scope && scope.inquiryId
          ? { inquiryId: scope.inquiryId }
          : {}),
        ...('branchServiceId' in scope && scope.branchServiceId
          ? { branchServiceId: scope.branchServiceId }
          : {}),
        ...(cursor
          ? {
              $or: [
                { createdAt: { $lt: new Date(cursor.createdAt) } },
                {
                  createdAt: new Date(cursor.createdAt),
                  _id: { $lt: cursor.id },
                },
              ],
            }
          : {}),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(input.limit + 1);
    const page = cursorPage(rows, input.limit, row => ({
      v: 1,
      createdAt: row.createdAt.toISOString(),
      id: String(row._id),
    }));
    return {
      page: page.page,
      items: page.items.map(row => ({
        ...dto(row),
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  function ticketExpiry() {
    return new Date(
      Math.floor(Date.now() / 1000) * 1000 + accessSeconds * 1000,
    );
  }

  function issueTicket(asset: Asset) {
    const expiresAt = ticketExpiry();
    try {
      return {
        url: configured().signedDownload(storedObject(asset), expiresAt),
        expiresAt: expiresAt.toISOString(),
        mimeType: asset.mimeType,
      };
    } catch {
      throw providerUnavailable();
    }
  }

  async function readDemoAsset(asset: Asset) {
    if (
      !demoMedia || asset.providerPublicId || asset.resourceType !== 'image' ||
      asset.mimeType !== 'image/webp' ||
      (asset.purpose !== 'COMPANY_LOGO' && asset.purpose !== 'SERVICE_IMAGE' &&
        !(asset.purpose === 'PORTFOLIO_MEDIA' && asset.assetId.startsWith('demo_meridian_portfolio_'))) ||
      !(await access.isPublished(asset))
    ) return null;
    return demoMedia(asset.assetId, asset.bytes);
  }

  async function demoImage(assetId: string) {
    if (!demoMedia) throw missing();
    const asset = await models.mediaAssets.findOne({ assetId });
    const content = asset && await readDemoAsset(asset);
    if (!content) throw missing();
    return content;
  }

  async function link(actor: Actor | null, assetId: string) {
    const asset = await models.mediaAssets.findOne({ assetId });
    if (!asset) throw missing();
    if (await readDemoAsset(asset)) {
      return {
        url: `/api/v1/media/${assetId}/demo-image`,
        expiresAt: ticketExpiry().toISOString(),
        mimeType: 'image/webp' as const,
      };
    }
    await access.deliver(actor, asset);
    return issueTicket(asset);
  }

  async function discard(actor: Actor, assetId: string) {
    const asset = await models.mediaAssets.findOne({
      assetId,
      uploaderId: actor._id,
    });
    if (!asset?.providerPublicId) throw missing();
    await access.liveUploader(actor, asset);
    if (asset.status === 'ATTACHED' || asset.targetId)
      throw new AppError(
        409,
        'CONFLICT',
        'Attached media must be removed through its parent record.',
      );
    if (asset.providerDeletedAt) return;
    const storage = configured();
    if (asset.status !== 'REVOKED') {
      asset.status = 'REVOKED';
      await asset.save();
    }
    try {
      await storage.destroy(storedObject(asset));
    } catch {
      throw providerUnavailable();
    }
    asset.providerDeletedAt = new Date();
    await asset.save();
  }

  return { upload, staged, link, demoImage, issueTicket, discard, attach: access.attach };
}
