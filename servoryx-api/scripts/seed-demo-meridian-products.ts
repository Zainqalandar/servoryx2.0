import { readFile } from 'node:fs/promises';
import { Types, type Connection } from 'mongoose';
import sharp from 'sharp';
import { createDatabase } from '../src/configs/database';
import {
  developmentMongoPort,
  developmentReplicaName,
} from '../src/configs/development-database';
import { discoverableCompany } from '../src/modules/companies/eligibility';
import { imageLimit } from '../src/modules/media/contracts';
import { meridianProductImagePath } from '../src/modules/media/demo-media';
import {
  createModels,
  inTransaction,
  type Models,
} from '../src/shared/persistence/models';
import { demoDatabaseName } from './seed-demo';

const catalogue = {
  ELECTRICAL: [
    {
      key: 'tester',
      name: 'Non-contact voltage tester',
      amount: '1850.00',
      description:
        'Pocket-size inspection pen with a translucent sensing tip, rubber grip and belt clip. The compact body fits in a technician’s tool pouch. Price is for one tester.',
    },
    {
      key: 'wire',
      name: 'Copper wire · 1.5 mm², 30 m',
      amount: '4950.00',
      description:
        'A 30-metre coil of single-core stranded copper wire with red PVC insulation. The listed price covers one coil. Cable routing, fittings and labour are quoted separately.',
    },
    {
      key: 'breaker',
      name: 'Single-pole circuit breaker · 16 A',
      amount: '1450.00',
      description:
        'Compact DIN-rail breaker with a blue lever and a separate status window. The single-module body is designed for a compatible distribution board. Price is per breaker.',
    },
    {
      key: 'regulator',
      name: 'Rotary ceiling fan regulator',
      amount: '1650.00',
      description:
        'A flush wall control with a silver-trimmed rotary dial, a marked pointer and a matte white faceplate. Designed for compatible ceiling fans. Includes the dial and faceplate.',
    },
    {
      key: 'socket',
      name: 'Switched wall socket · 13 A',
      amount: '1250.00',
      description:
        'A single Type G outlet and an indicator rocker switch on one square white plate. Rounded corners and a concealed fixing give the wall a neat finish. Back box sold separately.',
    },
    {
      key: 'downlight',
      name: 'Recessed LED downlight · 12 W',
      amount: '1150.00',
      description:
        'Warm white 3000 K ceiling light with a slim white bezel, frosted diffuser and spring clips. The round face gives a soft, even glow over a hallway or seating area. Price is per light.',
    },
  ],
  PLUMBING: [
    {
      key: 'union',
      name: 'Brass pipe union · ¾ inch',
      amount: '1050.00',
      description:
        'A three-piece brass fitting with female threaded ends and a central hex nut. Its removable centre joint lets a plumber separate two exposed pipe sections without turning the entire line.',
    },
    {
      key: 'float',
      name: 'Water tank float valve · ½ inch',
      amount: '1850.00',
      description:
        'Mechanical inlet valve for a water storage tank. The brass body, threaded inlet, connecting arm and blue float ball come together as one replacement set.',
    },
    {
      key: 'flush',
      name: 'Dual-flush cistern valve kit',
      amount: '2650.00',
      description:
        'Replacement outlet tower with an adjustable flush mechanism, rubber base seal and chrome split push button. The two buttons select a light or full flush. Inlet valve sold separately.',
    },
    {
      key: 'valve',
      name: 'Chrome angle stop valve · ½ inch',
      amount: '1350.00',
      description:
        'Quarter-turn shut-off valve with a chrome-plated brass body, compact lever and matching wall trim. The angled outlet keeps the supply hose close to the wall beneath a basin.',
    },
    {
      key: 'strainer',
      name: 'Stainless steel sink strainer',
      amount: '1550.00',
      description:
        'A removable basket catches food scraps at the kitchen sink. Lift the centre knob to empty the basket. The assembly includes a brushed steel flange, rubber seal and threaded waste outlet.',
    },
    {
      key: 'mixer',
      name: 'Single-lever basin mixer',
      amount: '8750.00',
      description:
        'Polished chrome basin tap with a single lever for flow and temperature, a short spout and a removable aerator. The compact base fits a single tap hole. Price covers the mixer only.',
    },
  ],
} as const;

export async function seedMeridianProducts(
  connection: Connection,
  models: Models
) {
  if (connection.name !== demoDatabaseName || !connection.db)
    throw new Error('Expected the dedicated Servoryx demo database.');
  const runs = connection.db.collection<{ _id: string }>('demoSeedRuns');
  const products = await Promise.all(
    (['ELECTRICAL', 'PLUMBING'] as const).flatMap((type) =>
      catalogue[type].map(async (item) => {
        const assetId = 'demo_meridian_product_' + item.key;
        const file = meridianProductImagePath(assetId);
        if (!file) throw new Error('Invalid product photo name.');
        const data = await readFile(file);
        const info = await sharp(data).metadata();
        if (
          info.format !== 'webp' ||
          data.length > imageLimit ||
          Math.min(info.width, info.height) < 800
        )
          throw new Error('Invalid product photo.');
        return { ...item, type, assetId, bytes: data.length };
      })
    )
  );

  return inTransaction(connection, async (session) => {
    if (!(await runs.findOne({ _id: 'servoryx-handover-v1' }, { session })))
      throw new Error('The base demo is required.');
    const owner = await models.accounts
      .findOne({
        normalizedEmail: 'owner-electrical@demo.servoryx.test',
        role: 'OWNER',
        status: 'ACTIVE',
      })
      .select('_id')
      .session(session)
      .orFail();
    const company = await models.companies
      .findOne({
        ...discoverableCompany,
        name: 'Demo Meridian Electrical',
        ownerId: owner._id,
      })
      .session(session)
      .orFail();
    const businesses = await models.businesses
      .find({ companyId: company._id, active: true })
      .session(session);
    if (!businesses.length) throw new Error('No active Meridian business.');
    let added = 0;
    for (const business of businesses) {
      // New base demos can have just the electrical business. Seed each trade once.
      const marker = 'meridian-products-v1:' + business.type;
      if (await runs.findOne({ _id: marker }, { session })) continue;
      await runs.insertOne({ _id: marker }, { session });
      for (const product of products) {
        if (product.type !== business.type) continue;
        const image = {
          assetId: product.assetId,
          resourceType: 'image',
          visibility: 'PUBLIC',
        };
        const asset = await new models.mediaAssets({
          ...image,
          mimeType: 'image/webp',
          bytes: product.bytes,
          purpose: 'PRODUCT_IMAGE',
          uploaderId: owner._id,
          companyId: company._id,
          businessId: business._id,
        }).save({ session });
        const listing = await new models.productListings({
          businessId: business._id,
          name: product.name,
          description: product.description,
          image,
          price: {
            amount: Types.Decimal128.fromString(product.amount),
            currencyCode: 'PKR',
          },
        }).save({ session });
        asset.set({
          status: 'ATTACHED',
          targetType: 'PRODUCT',
          targetId: listing._id,
        });
        await asset.save({ session });
        added++;
      }
    }
    return added;
  });
}

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Local demo only.');
  const database = createDatabase(
    `mongodb://127.0.0.1:${developmentMongoPort}/${demoDatabaseName}?replicaSet=${developmentReplicaName}&directConnection=true`
  );
  try {
    await database.connect();
    if (!database.connection || !(await database.status()).transactions)
      throw new Error('The local development replica set is required.');
    const added = await seedMeridianProducts(
      database.connection,
      createModels(database.connection)
    );
    console.log(`Added ${added} Meridian products in servoryx_demo.`);
  } finally {
    await database.disconnect();
  }
}

if (require.main === module) {
  void main().catch(() => {
    console.error(
      'Meridian product seed failed. Check the local demo, active businesses and bundled photos.'
    );
    process.exitCode = 1;
  });
}
