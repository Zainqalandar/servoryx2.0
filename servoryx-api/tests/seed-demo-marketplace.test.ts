import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { refreshMarketplaceArtwork } from '../scripts/refresh-demo-marketplace-artwork';
import {
  feedbackDemoOwnerEmails,
  seedCommunityMarketplace,
  seedFrontierMarketplace,
  seedMarketplace,
  seedMarketplaceExpansion,
  seedNeighborhoodMarketplace,
  seedRegionalMarketplace,
  seedTradeAreaMarketplace,
} from '../scripts/seed-demo-marketplace';
import { demoDatabaseName, seedDemo } from '../scripts/seed-demo';
import { createModels } from '../src/shared/persistence/models';
import { databaseFixture } from './database/fixture';

test('marketplace seed rolls back a late identity collision and safely retries', { timeout: 180_000 }, async () => {
  const fixture = await databaseFixture();
  const connection = mongoose.createConnection();
  const password = randomUUID();
  try {
    await connection.openUri(fixture.replica.getUri(demoDatabaseName), {
      autoCreate: false,
      autoIndex: false,
    });
    const models = createModels(connection);
    await assert.rejects(
      seedMarketplace(fixture.connection, fixture.models, async () => password),
      /dedicated/,
    );
    assert.equal(await seedDemo(connection, models, password), 'created');
    const collision = await models.accounts.create({
      name: 'Existing account',
      role: 'CUSTOMER',
      normalizedEmail: 'owner-spark@demo.servoryx.test',
      credentialHash: 'isolated collision fixture',
    });
    await assert.rejects(
      seedMarketplace(connection, models, async () => password),
      { code: 11000 },
    );
    assert.equal(await models.companies.countDocuments(), 3);
    assert.equal(await models.branches.countDocuments(), 4);
    assert.equal(await models.mediaAssets.exists({ assetId: 'demo_marketplace_logo_cedar' }), null);
    assert.equal((await models.accounts.findById(collision._id))?.name, 'Existing account');

    collision.normalizedEmail = 'existing@example.test';
    await collision.save();
    const results = await Promise.all([
      seedMarketplace(connection, models, async () => password),
      seedMarketplace(connection, models, async () => password),
    ]);
    assert.deepEqual(results.sort(), ['already-present', 'created']);
    assert.equal(await models.companies.countDocuments(), 10);
    assert.equal(await models.businesses.countDocuments(), 13);
    assert.equal(await models.branches.countDocuments(), 29);
    assert.equal(await models.services.countDocuments(), 46);
    assert.equal(await models.branchServices.countDocuments(), 79);
    assert.equal(await models.reviews.countDocuments(), 3);
    assert.equal(
      await seedMarketplace(connection, models, async () => {
        throw new Error('Replay must not request a password.');
      }),
      'already-present',
    );

    const customized = await models.companies.findOne({ name: 'Demo Cedar Home Works' }).orFail();
    customized.set('logo', undefined);
    await customized.save();
    assert.equal(await refreshMarketplaceArtwork(connection, models), 50);
    assert.equal(await refreshMarketplaceArtwork(connection, models), 'already-present');
    assert.equal((await models.companies.findById(customized._id))?.logo, undefined);
    assert.equal(await models.companies.countDocuments({
      'logo.assetId': /^demo_marketplace_v2_logo_/,
    }), 6);
    assert.equal(await models.services.countDocuments({
      'image.assetId': /^demo_marketplace_v2_service_/,
    }), 44);
    assert.equal(await models.mediaAssets.countDocuments({
      assetId: /^demo_marketplace_v2_/,
      status: 'ATTACHED',
    }), 50);

    const original = await models.companies.find({}).sort({ _id: 1 }).lean();
    assert.equal(await seedMarketplaceExpansion(connection, models, async () => password), 'created');
    assert.equal(await seedMarketplaceExpansion(connection, models, async () => {
      throw new Error('Expansion replay must not request a password.');
    }), 'already-present');
    assert.deepEqual(
      await models.companies.find({ _id: { $in: original.map(company => company._id) } })
        .sort({ _id: 1 }).lean(),
      original,
    );
    assert.equal(await models.companies.countDocuments(), 15);
    assert.equal(await models.businesses.countDocuments(), 21);
    assert.equal(await models.branches.countDocuments(), 47);
    assert.equal(await models.services.countDocuments(), 78);
    assert.equal(await models.branchServices.countDocuments(), 133);
    assert.equal(await models.mediaAssets.countDocuments({
      assetId: /^demo_marketplace_v2_/,
      status: 'ATTACHED',
    }), 87);

    assert.equal(await seedRegionalMarketplace(connection, models, async () => password), 'created');
    assert.equal(await seedRegionalMarketplace(connection, models, async () => {
      throw new Error('Regional replay must not request a password.');
    }), 'already-present');
    assert.equal(await models.companies.countDocuments(), 25);
    assert.equal(await models.businesses.countDocuments(), 35);
    assert.equal(await models.branches.countDocuments(), 81);
    assert.equal(await models.services.countDocuments(), 120);
    assert.equal(await models.branchServices.countDocuments(), 235);
    assert.equal(await models.mediaAssets.countDocuments({
      assetId: /^demo_marketplace_v2_/,
      status: 'ATTACHED',
    }), 139);

    assert.equal(await seedFrontierMarketplace(connection, models, async () => password), 'created');
    assert.equal(await seedFrontierMarketplace(connection, models, async () => {
      throw new Error('Frontier replay must not request a password.');
    }), 'already-present');
    assert.equal(await models.companies.countDocuments(), 35);
    assert.equal(await models.businesses.countDocuments(), 47);
    assert.equal(await models.branches.countDocuments(), 113);
    assert.equal(await models.services.countDocuments(), 156);
    assert.equal(await models.branchServices.countDocuments(), 331);
    assert.equal(await models.mediaAssets.countDocuments({
      assetId: /^demo_marketplace_v2_/,
      status: 'ATTACHED',
    }), 185);

    assert.equal(await seedCommunityMarketplace(connection, models, async () => password), 'created');
    assert.equal(await seedCommunityMarketplace(connection, models, async () => {
      throw new Error('Community replay must not request a password.');
    }), 'already-present');
    assert.equal(await models.companies.countDocuments(), 45);
    assert.equal(await models.businesses.countDocuments(), 59);
    assert.equal(await models.branches.countDocuments(), 145);
    assert.equal(await models.services.countDocuments(), 192);
    assert.equal(await models.branchServices.countDocuments(), 427);
    assert.equal(await models.mediaAssets.countDocuments({
      assetId: /^demo_marketplace_v2_/,
      status: 'ATTACHED',
    }), 231);

    assert.equal(await seedNeighborhoodMarketplace(connection, models, async () => password), 'created');
    assert.equal(await seedNeighborhoodMarketplace(connection, models, async () => {
      throw new Error('Neighborhood replay must not request a password.');
    }), 'already-present');
    assert.equal(await models.companies.countDocuments({ verificationStatus: 'VERIFIED' }), 59);
    assert.equal(await models.businesses.countDocuments(), 77);
    assert.equal(await models.branches.countDocuments(), 193);
    assert.equal(await models.services.countDocuments(), 246);
    assert.equal(await models.branchServices.countDocuments({ enabled: true }), 571);
    assert.equal(await models.mediaAssets.countDocuments({
      assetId: /^demo_marketplace_v2_/,
      status: 'ATTACHED',
    }), 300);
    assert.equal(await models.reviews.countDocuments(), 3);

    assert.equal(await seedTradeAreaMarketplace(connection, models, async () => password), 'created');
    assert.equal(await seedTradeAreaMarketplace(connection, models, async () => {
      throw new Error('Trade area replay must not request a password.');
    }), 'already-present');
    assert.equal(await models.companies.countDocuments({ verificationStatus: 'VERIFIED' }), 74);
    assert.equal(await models.businesses.countDocuments(), 95);
    assert.equal(await models.branches.countDocuments(), 241);
    assert.equal(await models.services.countDocuments(), 300);
    assert.equal(await models.branchServices.countDocuments({ enabled: true }), 715);
    assert.equal(await models.mediaAssets.countDocuments({
      assetId: /^demo_marketplace_v2_/,
      status: 'ATTACHED',
    }), 369);
    const feedbackOwners = await models.accounts
      .find({ role: 'OWNER', normalizedEmail: { $in: feedbackDemoOwnerEmails } })
      .distinct('_id');
    assert.equal(await models.companies.countDocuments({ ownerId: { $in: feedbackOwners } }), 45);
    assert.equal(await models.reviews.countDocuments(), 3);
  } finally {
    await connection.close();
    await fixture.close();
  }
});
