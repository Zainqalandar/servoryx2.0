import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { link, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { mongo, Types, type Connection } from 'mongoose';
import { createDatabase } from '../src/configs/database';
import {
  developmentMongoPort,
  developmentReplicaName,
} from '../src/configs/development-database';
import { password } from '../src/modules/auth/contracts';
import { hashPassword } from '../src/modules/auth/password';
import { imageLimit } from '../src/modules/media/contracts';
import { marketplaceImagePath } from '../src/modules/media/demo-media';
import { AppError } from '../src/shared/errors';
import {
  createModels,
  inTransaction,
  type Models,
} from '../src/shared/persistence/models';
import { marketplaceCompanies, type MarketplaceCompany } from './demo-marketplace-data';
import { additionalMarketplaceCompanies } from './demo-marketplace-expansion';
import { regionalMarketplaceCompanies } from './demo-marketplace-regional';
import { frontierMarketplaceCompanies } from './demo-marketplace-frontier';
import { communityMarketplaceCompanies } from './demo-marketplace-community';
import { neighborhoodMarketplaceCompanies } from './demo-marketplace-neighborhood';
import { tradeAreaMarketplaceCompanies } from './demo-marketplace-trade-areas';
import { refreshMarketplaceArtwork } from './refresh-demo-marketplace-artwork';
import { baseDemoCompanyOwnerEmails, demoDatabaseName } from './seed-demo';

const seedName = 'servoryx-marketplace-v1';
const expansionSeedName = 'servoryx-marketplace-expansion-v1';
const regionalSeedName = 'servoryx-marketplace-regional-v1';
const frontierSeedName = 'servoryx-marketplace-frontier-v1';
const communitySeedName = 'servoryx-marketplace-community-v1';
const neighborhoodSeedName = 'servoryx-marketplace-neighborhood-v1';
const tradeAreaSeedName = 'servoryx-marketplace-trade-areas-v1';
const baseSeed = 'servoryx-handover-v1';
const domain = 'demo.servoryx.test';
export const feedbackDemoOwnerEmails = [
  ...baseDemoCompanyOwnerEmails,
  ...[
    marketplaceCompanies,
    additionalMarketplaceCompanies,
    regionalMarketplaceCompanies,
    frontierMarketplaceCompanies,
    communityMarketplaceCompanies,
  ].flatMap(batch => batch.map(({ key }) => `owner-${key}@${domain}`)),
];
const demoPhone = '+920000000000';
const demoUri = `mongodb://127.0.0.1:${developmentMongoPort}/${demoDatabaseName}?replicaSet=${developmentReplicaName}&directConnection=true`;
const passwordFile = resolve(__dirname, '../.cache/marketplace-owner-password');
const imageType = { resourceType: 'image', visibility: 'PUBLIC' } as const;
const money = (pkr: number) => ({
  amount: Types.Decimal128.fromString(`${pkr}.00`),
  currencyCode: 'PKR',
});
const workingHours = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  intervals:
    weekday > 0 && weekday < 6
      ? [{ open: '09:00', close: '17:00', overnight: false }]
      : [],
}));

async function imageBytes(assetId: string) {
  const file = marketplaceImagePath(assetId);
  if (!file) throw new Error('Unexpected marketplace image identifier.');
  const content = await readFile(file);
  if (
    content.length > imageLimit ||
    content.toString('ascii', 0, 4) !== 'RIFF' ||
    content.toString('ascii', 8, 12) !== 'WEBP'
  )
    throw new Error('A marketplace image is not a WebP file.');
  return content.length;
}

export function seedMarketplace(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
) {
  return seedMarketplaceBatch(connection, models, getPassword, seedName, marketplaceCompanies);
}

export function seedMarketplaceExpansion(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
) {
  return seedMarketplaceBatch(
    connection, models, getPassword, expansionSeedName, additionalMarketplaceCompanies,
  );
}

export function seedRegionalMarketplace(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
) {
  return seedMarketplaceBatch(
    connection, models, getPassword, regionalSeedName, regionalMarketplaceCompanies,
  );
}

export function seedFrontierMarketplace(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
) {
  return seedMarketplaceBatch(
    connection, models, getPassword, frontierSeedName, frontierMarketplaceCompanies,
  );
}

export function seedCommunityMarketplace(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
) {
  return seedMarketplaceBatch(
    connection, models, getPassword, communitySeedName, communityMarketplaceCompanies,
  );
}

export function seedNeighborhoodMarketplace(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
) {
  return seedMarketplaceBatch(
    connection, models, getPassword, neighborhoodSeedName, neighborhoodMarketplaceCompanies,
  );
}

export function seedTradeAreaMarketplace(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
) {
  return seedMarketplaceBatch(
    connection, models, getPassword, tradeAreaSeedName, tradeAreaMarketplaceCompanies,
  );
}

async function seedMarketplaceBatch(
  connection: Connection,
  models: Models,
  getPassword: () => Promise<string>,
  marker: string,
  companies: readonly MarketplaceCompany[],
) {
  if (connection.name !== demoDatabaseName || !connection.db)
    throw new Error('Expected the dedicated Servoryx demo database.');
  const runs = connection.db.collection<{ _id: string }>('demoSeedRuns');
  if (await runs.findOne({ _id: marker })) return 'already-present';
  if (!(await runs.findOne({ _id: baseSeed })))
    throw new Error('Run the base demo seed before adding the marketplace.');

  const images = new Map<string, number>();
  const logoPrefix = marker === seedName ? 'demo_marketplace_logo_' : 'demo_marketplace_v2_logo_';
  for (const company of companies) {
    const logoId = logoPrefix + company.key;
    images.set(logoId, await imageBytes(logoId));
    for (const business of company.businesses)
      for (const [index, [, , , photo]] of business.services.entries()) {
        const assetId = serviceImageId(company.key, business.type, index, photo);
        images.set(assetId, await imageBytes(assetId));
      }
  }
  const secret = password.parse(await getPassword());
  const credentials = new Map<string, string>();
  for (const company of companies)
    credentials.set(company.key, await hashPassword(secret));

  try {
    return await inTransaction(connection, async session => {
      if (await runs.findOne({ _id: marker }, { session }))
        return 'already-present';
      await runs.insertOne({ _id: marker }, { session });
      const admin = await models.accounts.findOne({
        normalizedEmail: `admin@${domain}`,
        role: 'ADMIN',
        status: 'ACTIVE',
      }).session(session).orFail(() => new Error('The active demo administrator is required.'));
      if (await models.companies.exists({
        name: { $in: companies.map(company => company.name) },
      }).session(session))
        throw new Error('A marketplace company name is already in use.');

      for (const entry of companies) {
        const login = `owner-${entry.key}@${domain}`;
        const owner = await new models.accounts({
          name: entry.ownerName,
          role: 'OWNER',
          normalizedEmail: login,
          credentialHash: credentials.get(entry.key),
        }).save({ session });
        const profile = {
          name: entry.name,
          description: entry.description,
          address: `Demo service office, ${entry.office}, Pakistan`,
          contactEmail: login,
          contactPhone: demoPhone,
          employeeCount: entry.employeeCount,
        };
        const company = await new models.companies({
          ownerId: owner._id,
          ...profile,
        }).save({ session });
        const logoId = logoPrefix + entry.key;
        const logo = await new models.mediaAssets({
          ...imageType,
          assetId: logoId,
          purpose: 'COMPANY_LOGO',
          uploaderId: owner._id,
          companyId: company._id,
          mimeType: 'image/webp',
          bytes: images.get(logoId),
        }).save({ session });
        company.logo = { ...imageType, assetId: logoId };
        await company.save({ session });
        logo.set({ status: 'ATTACHED', targetType: 'COMPANY', targetId: company._id });
        await logo.save({ session });

        // Preserve the verification history format used by the base local demo.
        // This reference has no downloadable evidence and is never uploaded.
        const evidence = {
          assetId: `demo_marketplace_verification_${entry.key}`,
          resourceType: 'raw',
          visibility: 'RESTRICTED',
        } as const;
        const document = await new models.mediaAssets({
          ...evidence,
          purpose: 'VERIFICATION_DOCUMENT',
          uploaderId: owner._id,
          companyId: company._id,
          mimeType: 'application/pdf',
          bytes: 1,
        }).save({ session });
        const submission = await new models.verificationSubmissions({
          companyId: company._id,
          submittedBy: owner._id,
          documents: [evidence],
          profileSnapshot: profile,
          revision: 1,
          requestKey: randomUUID(),
          requestFingerprint: createHash('sha256')
            .update(JSON.stringify({ profile, evidence }))
            .digest('hex'),
        }).save({ session });
        document.set({
          status: 'ATTACHED', targetType: 'VERIFICATION', targetId: submission._id,
        });
        await document.save({ session });
        company.verificationStatus = 'PENDING_REVIEW';
        await company.save({ session });
        submission.set({
          status: 'APPROVED',
          reviewedBy: admin._id,
          reviewedAt: new Date(),
          decisionNote: 'Synthetic marketplace fixture for local development.',
        });
        await submission.save({ session });
        company.verificationStatus = 'VERIFIED';
        await company.save({ session });
        await new models.auditLogs({
          actorId: admin._id,
          targetType: 'VERIFICATION',
          targetId: submission._id,
          action: 'COMPANY_DECIDED',
          previousState: 'PENDING_REVIEW',
          newState: 'APPROVED',
          requestId: randomUUID(),
        }).save({ session });

        for (const catalogue of entry.businesses) {
          const business = await new models.businesses({
            companyId: company._id,
            type: catalogue.type,
            name: catalogue.name,
            description: 'Branch-specific inspection, repair and installation services. See the selected branch for coverage and price.',
          }).save({ session });
          const serviceIds: Types.ObjectId[] = [];
          for (const [index, [name, description, price, photo]] of catalogue.services.entries()) {
            const assetId = serviceImageId(entry.key, catalogue.type, index, photo);
            const asset = await new models.mediaAssets({
              ...imageType,
              assetId,
              purpose: 'SERVICE_IMAGE',
              uploaderId: owner._id,
              companyId: company._id,
              businessId: business._id,
              mimeType: 'image/webp',
              bytes: images.get(assetId),
            }).save({ session });
            const service = await new models.services({
              businessId: business._id,
              name,
              description,
              basePrice: money(price),
              image: { ...imageType, assetId },
            }).save({ session });
            asset.set({ status: 'ATTACHED', targetType: 'SERVICE', targetId: service._id });
            await asset.save({ session });
            serviceIds.push(service._id);
          }
          for (const [index, [city, area, latitude, longitude, price]] of catalogue.branches.entries()) {
            const branch = await new models.branches({
              businessId: business._id,
              name: `${city} ${area}`,
              address: `Demo service desk, ${area}, ${city}`,
              contactPhone: demoPhone,
              countryCode: 'PK',
              city,
              serviceAreas: [area],
              location: { latitude, longitude },
              timezone: 'Asia/Karachi',
              priceCurrencyCode: 'PKR',
              workingHours,
            }).save({ session });
            // Older four-service catalogues vary one listing by location.
            // The newer three-service catalogues are fully offered at every branch.
            const excluded = serviceIds.length > 3
              ? (index + serviceIds.length - 1) % serviceIds.length
              : -1;
            for (const [serviceIndex, serviceId] of serviceIds.entries()) {
              if (serviceIndex === excluded) continue;
              await new models.branchServices({
                branchId: branch._id,
                serviceId,
                ...(serviceIndex === index ? { overridePrice: money(price) } : {}),
              }).save({ session });
            }
          }
        }
      }
      return 'created';
    });
  } catch (error) {
    if (
      error instanceof mongo.MongoServerError &&
      error.code === 11000 &&
      (await runs.findOne({ _id: marker }))
    )
      return 'already-present';
    throw error;
  }
}

function serviceImageId(company: string, type: string, index: number, legacyPhoto?: string) {
  const suffix = `${company}_${type.toLowerCase()}_${index + 1}`;
  return legacyPhoto
    ? `demo_marketplace_service_${legacyPhoto}_${suffix}`
    : `demo_marketplace_v2_service_${suffix}`;
}

async function localPassword() {
  if (process.env.SERVORYX_DEMO_PASSWORD !== undefined)
    return process.env.SERVORYX_DEMO_PASSWORD;
  try {
    return (await readFile(passwordFile, 'utf8')).trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  await mkdir(dirname(passwordFile), { recursive: true, mode: 0o700 });
  const staged = `${passwordFile}.${randomUUID()}`;
  await writeFile(staged, randomBytes(24).toString('base64url') + '\n', {
    flag: 'wx',
    mode: 0o600,
  });
  try {
    await link(staged, passwordFile);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  } finally {
    await unlink(staged);
  }
  return (await readFile(passwordFile, 'utf8')).trim();
}

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Demo seeds are for local development.');
  const database = createDatabase(demoUri);
  try {
    await database.connect();
    if (!database.connection || !(await database.status()).transactions)
      throw new Error('The local development replica set is required.');
    const models = createModels(database.connection);
    const result = await seedMarketplace(database.connection, models, localPassword);
    console.log(
      result === 'created'
        ? 'Seven marketplace companies added to servoryx_demo.'
        : 'Marketplace companies already present.',
    );
    const artwork = await refreshMarketplaceArtwork(database.connection, models);
    console.log(
      artwork === 'already-present'
        ? 'Marketplace artwork already present. No artwork changed.'
        : `Attached ${artwork} new marketplace logos and catalogue photos.`,
    );
    const expansion = await seedMarketplaceExpansion(database.connection, models, localPassword);
    console.log(
      expansion === 'created'
        ? 'Five more marketplace companies added with their own artwork.'
        : 'Marketplace expansion already present. No data changed.',
    );
    const regional = await seedRegionalMarketplace(database.connection, models, localPassword);
    console.log(
      regional === 'created'
        ? 'Ten regional marketplace companies added with their own artwork.'
        : 'Regional marketplace batch already present. No data changed.',
    );
    const frontier = await seedFrontierMarketplace(database.connection, models, localPassword);
    console.log(
      frontier === 'created'
        ? 'Ten more marketplace companies added with their own artwork.'
        : 'Frontier marketplace batch already present. No data changed.',
    );
    const community = await seedCommunityMarketplace(database.connection, models, localPassword);
    console.log(
      community === 'created'
        ? 'Ten community marketplace companies added with their own artwork.'
        : 'Community marketplace batch already present. No data changed.',
    );
    const neighborhood = await seedNeighborhoodMarketplace(database.connection, models, localPassword);
    console.log(
      neighborhood === 'created'
        ? 'Fifteen neighborhood marketplace companies added with their own artwork.'
        : 'Neighborhood marketplace batch already present. No data changed.',
    );
    const tradeAreas = await seedTradeAreaMarketplace(database.connection, models, localPassword);
    console.log(
      tradeAreas === 'created'
        ? 'Fifteen trade area marketplace companies added with their own artwork.'
        : 'Trade area marketplace batch already present. No data changed.',
    );
  } finally {
    await database.disconnect();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    // Report only known validation details, never Mongo fields or credentials.
    const reason = error instanceof AppError
      ? JSON.stringify(error.details)
      : error instanceof Error ? error.name : 'Unknown error';
    console.error(`Marketplace seed failed (${reason}). Check the local replica, base seed and reserved demo identities.`);
    process.exitCode = 1;
  });
}
