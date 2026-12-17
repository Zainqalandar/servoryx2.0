import { readFile } from 'node:fs/promises';
import { mongo, type Connection } from 'mongoose';
import sharp from 'sharp';
import { imageLimit } from '../src/modules/media/contracts';
import { marketplaceImagePath } from '../src/modules/media/demo-media';
import { inTransaction, type Models } from '../src/shared/persistence/models';
import { marketplaceCompanies } from './demo-marketplace-data';
import { demoDatabaseName } from './seed-demo';

const seedName = 'servoryx-marketplace-v1';
const artworkVersion = 'servoryx-marketplace-artwork-v2';

const replacements = marketplaceCompanies.flatMap(company => [
  {
    previousId: `demo_marketplace_logo_${company.key}`,
    assetId: `demo_marketplace_v2_logo_${company.key}`,
    purpose: 'COMPANY_LOGO' as const,
  },
  ...company.businesses.flatMap(business =>
    business.services.map(([, , , photo], index) => {
      const suffix = `${company.key}_${business.type.toLowerCase()}_${index + 1}`;
      return {
        previousId: `demo_marketplace_service_${photo}_${suffix}`,
        assetId: `demo_marketplace_v2_service_${suffix}`,
        purpose: 'SERVICE_IMAGE' as const,
      };
    }),
  ),
]);

export async function refreshMarketplaceArtwork(
  connection: Connection,
  models: Models,
) {
  if (connection.name !== demoDatabaseName || !connection.db)
    throw new Error('Expected the dedicated Servoryx demo database.');
  const runs = connection.db.collection<{ _id: string }>('demoSeedRuns');
  if (await runs.findOne({ _id: artworkVersion })) return 'already-present';
  if (!(await runs.findOne({ _id: seedName })))
    throw new Error('The marketplace must be seeded before replacing its artwork.');

  const artwork = await Promise.all(replacements.map(async entry => {
    const path = marketplaceImagePath(entry.assetId);
    if (!path) throw new Error('Invalid marketplace artwork identifier.');
    const file = await readFile(path);
    const metadata = await sharp(file).metadata();
    if (metadata.format !== 'webp' || file.length > imageLimit)
      throw new Error('Marketplace artwork must be a bounded WebP.');
    return { ...entry, bytes: file.length };
  }));

  try {
    return await inTransaction(connection, async session => {
      if (await runs.findOne({ _id: artworkVersion }, { session }))
        return 'already-present';
      await runs.insertOne({ _id: artworkVersion }, { session });

      let attached = 0;
      for (const { previousId, assetId, purpose, bytes } of artwork) {
        // Only replace the current stock seed attachment, never an Owner's edit.
        const previous = await models.mediaAssets.findOne({
          assetId: previousId,
          purpose,
          status: 'ATTACHED',
          visibility: 'PUBLIC',
          providerPublicId: { $exists: false },
        }).session(session);
        if (!previous?.companyId || !previous.targetId) continue;

        const ref = { assetId, resourceType: 'image', visibility: 'PUBLIC' } as const;
        const newMedia = new models.mediaAssets({
          ...ref,
          purpose,
          uploaderId: previous.uploaderId,
          companyId: previous.companyId,
          ...(previous.businessId ? { businessId: previous.businessId } : {}),
          mimeType: 'image/webp',
          bytes,
        });
        const scope = { _id: previous.targetId, companyId: previous.companyId };
        if (purpose === 'COMPANY_LOGO') {
          const company = await models.companies.findOne({
            _id: previous.companyId,
            ownerId: previous.uploaderId,
            'logo.assetId': previousId,
          }).session(session);
          if (!company || !company._id.equals(previous.targetId)) continue;
          await newMedia.save({ session });
          previous.status = 'REVOKED';
          await previous.save({ session });
          company.logo = ref;
          await company.save({ session });
        } else {
          if (!previous.businessId) continue;
          const service = await models.services.findOne({
            ...scope,
            businessId: previous.businessId,
            'image.assetId': previousId,
          }).session(session);
          if (!service) continue;
          await newMedia.save({ session });
          previous.status = 'REVOKED';
          await previous.save({ session });
          service.image = ref;
          await service.save({ session });
        }
        newMedia.set({
          status: 'ATTACHED', targetType: previous.targetType, targetId: previous.targetId,
        });
        await newMedia.save({ session });
        attached++;
      }
      return attached;
    });
  } catch (error) {
    if (
      error instanceof mongo.MongoServerError &&
      error.code === 11000 &&
      (await runs.findOne({ _id: artworkVersion }))
    )
      return 'already-present';
    throw error;
  }
}
