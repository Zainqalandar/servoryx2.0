import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { seedDemo, demoDatabaseName } from '../scripts/seed-demo';
import { seedMeridianProducts } from '../scripts/seed-demo-meridian-products';
import { createDemoMediaReader } from '../src/modules/media/demo-media';
import { createMediaService } from '../src/modules/media/service';
import { createModels } from '../src/shared/persistence/models';
import { databaseFixture } from './database/fixture';
import { fixture } from './helpers';

test('Meridian demo adds products per business and checks publication on each photo request', async () => {
  const isolated = await databaseFixture();
  const connection = mongoose.createConnection();
  try {
    await assert.rejects(
      seedMeridianProducts(isolated.connection, isolated.models),
      /dedicated/
    );
    await connection.openUri(isolated.replica.getUri(demoDatabaseName), {
      autoCreate: false,
      autoIndex: false,
    });
    const models = createModels(connection);
    await seedDemo(connection, models, randomUUID());
    const company = await models.companies
      .findOne({ name: 'Demo Meridian Electrical' })
      .orFail();
    assert.equal(await seedMeridianProducts(connection, models), 6);
    const downlight = await models.productListings
      .findOne({
        companyId: company._id,
        'image.assetId': 'demo_meridian_product_downlight',
      })
      .orFail();

    const { config, logger } = fixture(undefined, {
      NODE_ENV: 'development',
      MONGODB_URI:
        'mongodb://127.0.0.1:27018/servoryx_demo?replicaSet=servoryx-rs',
    });
    const reader = createDemoMediaReader(config, demoDatabaseName);
    assert.ok(reader);
    const media = createMediaService(models, null, logger, reader);
    const assetId = downlight.image.assetId;
    assert.equal(
      (await media.link(null, assetId)).url,
      `/api/v1/media/${assetId}/demo-image`
    );
    assert.equal(
      (await media.demoImage(assetId)).toString('ascii', 8, 12),
      'WEBP'
    );
    downlight.active = false;
    await downlight.save();
    await assert.rejects(media.link(null, assetId), { status: 404 });
    await assert.rejects(media.demoImage(assetId), { status: 404 });

    const plumbing = await models.businesses.create({
      companyId: company._id,
      type: 'PLUMBING',
      name: 'Fixtures',
      description: 'Plumbing fixtures',
    });
    assert.equal(await seedMeridianProducts(connection, models), 6);
    assert.equal(await seedMeridianProducts(connection, models), 0);
    assert.equal(
      await models.productListings.countDocuments({ businessId: plumbing._id }),
      6
    );
    assert.equal(
      await models.productListings.countDocuments({ companyId: company._id }),
      12
    );
    assert.equal(await models.productListings.countDocuments(), 13);
    assert.equal(
      (await models.productListings.findById(downlight._id).orFail()).active,
      false
    );
    await assert.rejects(media.demoImage('demo_meridian_product_mixer'), {
      status: 404,
    });
  } finally {
    await connection.close();
    await isolated.close();
  }
});
