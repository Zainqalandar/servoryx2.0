import { createHash } from 'node:crypto';
import { mongo, Types, type ClientSession, type Connection } from 'mongoose';
import { createDatabase } from '../src/configs/database';
import {
  developmentMongoPort,
  developmentReplicaName,
} from '../src/configs/development-database';
import { password } from '../src/modules/auth/contracts';
import { hashPassword } from '../src/modules/auth/password';
import {
  createDatabaseIndexes,
  createModels,
  inTransaction,
  type Models,
} from '../src/shared/persistence/models';
import type { roles } from '../src/shared/persistence/values';

export const demoDatabaseName = 'servoryx_demo';
const seedName = 'servoryx-handover-v1';
const demoUri = `mongodb://127.0.0.1:${developmentMongoPort}/${demoDatabaseName}?replicaSet=${developmentReplicaName}&directConnection=true`;
const domain = 'demo.servoryx.test';

function digest(key: string) {
  return createHash('sha256').update(`${seedName}:${key}`).digest('hex');
}

function id(key: string) {
  return new Types.ObjectId(digest(key).slice(0, 24));
}

function requestKey(key: string) {
  const value = digest(key);
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-4${value.slice(
    13,
    16,
  )}-8${value.slice(17, 20)}-${value.slice(20, 32)}`;
}

const money = (amount: string) => ({
  amount: Types.Decimal128.fromString(amount),
  currencyCode: 'PKR',
});

const demoAccounts = [
  ['customer', 'Demo Customer', 'CUSTOMER'],
  ['customer-two', 'Demo Customer Two', 'CUSTOMER'],
  ['owner-plumbing', 'Demo Plumbing Owner', 'OWNER'],
  ['owner-electrical', 'Demo Electrical Owner', 'OWNER'],
  ['owner-pending', 'Demo Applicant', 'OWNER'],
  ['manager', 'Demo Manager', 'MANAGER'],
  ['admin', 'Demo Administrator', 'ADMIN'],
] as const satisfies readonly (readonly [
  string,
  string,
  (typeof roles)[number],
])[];

const companies = [
  {
    owner: 'owner-plumbing',
    key: 'plumbing',
    name: 'Demo Harbor Plumbing',
    employees: 12,
  },
  {
    owner: 'owner-electrical',
    key: 'electrical',
    name: 'Demo Meridian Electrical',
    employees: 8,
  },
  {
    owner: 'owner-pending',
    key: 'pending',
    name: 'Demo Horizon Services',
    employees: 4,
  },
] as const;

export const baseDemoCompanyOwnerEmails = companies.map(({ owner }) => `${owner}@${domain}`);

const catalogues = [
  {
    key: 'plumbing',
    type: 'PLUMBING',
    name: 'Pipe and fixture services',
    service: 'Leak inspection',
    basePrice: '1500.00',
    branches: [
      {
        key: 'clifton',
        city: 'Karachi',
        area: 'Clifton',
        latitude: 24.82,
        longitude: 67.03,
        override: '1250.00',
      },
      {
        key: 'gulberg',
        city: 'Lahore',
        area: 'Gulberg',
        latitude: 31.51,
        longitude: 74.35,
      },
    ],
  },
  {
    key: 'electrical',
    type: 'ELECTRICAL',
    name: 'Wiring and safety services',
    service: 'Safety inspection',
    basePrice: '2200.00',
    branches: [
      {
        key: 'saddar',
        city: 'Karachi',
        area: 'Saddar',
        latitude: 24.86,
        longitude: 67.03,
        override: '0.00',
      },
      {
        key: 'f10',
        city: 'Islamabad',
        area: 'F-10',
        latitude: 33.69,
        longitude: 73.01,
      },
    ],
  },
] as const;

async function insertDemonstration(
  models: Models,
  session: ClientSession,
  credentials: readonly string[],
) {
  for (const [index, [key, name, role]] of demoAccounts.entries()) {
    await new models.accounts({
      _id: id(key),
      name,
      role,
      normalizedEmail: `${key}@${domain}`,
      credentialHash: credentials[index],
    }).save({ session });
  }
  await new models.auditLogs({
    _id: id('admin-provision'),
    actorId: id('admin'),
    targetType: 'ACCOUNT',
    targetId: id('admin'),
    action: 'ADMIN_PROVISIONED',
    newState: 'ACTIVE',
    requestId: requestKey('admin-provision'),
  }).save({ session });

  // These refs have no provider public ID. The isolated seed never uploads or
  // serves substitute content for a real service image or verification document.
  async function media(
    key: string,
    owner: string,
    companyId: Types.ObjectId,
    purpose:
      | 'VERIFICATION_DOCUMENT'
      | 'SERVICE_IMAGE'
      | 'PRODUCT_IMAGE'
      | 'PORTFOLIO_MEDIA',
  ) {
    const document = purpose === 'VERIFICATION_DOCUMENT';
    return new models.mediaAssets({
      _id: id(`media-${key}`),
      assetId: `demo_${key}`,
      resourceType: document ? 'raw' : 'image',
      visibility: document ? 'RESTRICTED' : 'PUBLIC',
      mimeType: document ? 'application/pdf' : 'image/png',
      bytes: 1,
      uploaderId: id(owner),
      companyId,
      purpose,
    }).save({ session });
  }

  for (const { owner, key, name, employees } of companies) {
    const profileSnapshot = {
      name,
      description: 'Synthetic company for the local Servoryx demonstration.',
      contactEmail: `${owner}@${domain}`,
      contactPhone: '+920000000000',
      address: 'Demo service office, Pakistan',
      employeeCount: employees,
    };
    const company = await new models.companies({
      _id: id(key),
      ownerId: id(owner),
      ...profileSnapshot,
    }).save({ session });
    const asset = await media(
      `verification-${key}`,
      owner,
      company._id,
      'VERIFICATION_DOCUMENT',
    );
    const submission = await new models.verificationSubmissions({
      _id: id(`submission-${key}`),
      companyId: company._id,
      submittedBy: id(owner),
      documents: [
        {
          assetId: asset.assetId,
          resourceType: 'raw',
          visibility: 'RESTRICTED',
        },
      ],
      profileSnapshot,
      revision: 1,
      requestKey: requestKey(`submission-${key}`),
      requestFingerprint: digest(`submission-${key}`),
    }).save({ session });
    asset.set({
      status: 'ATTACHED',
      targetType: 'VERIFICATION',
      targetId: submission._id,
    });
    await asset.save({ session });
    company.verificationStatus = 'PENDING_REVIEW';
    await company.save({ session });

    if (key !== 'pending') {
      company.verificationStatus = 'VERIFIED';
      await company.save({ session });
      submission.set({
        status: 'APPROVED',
        reviewedBy: id('admin'),
        reviewedAt: new Date(),
        decisionNote: 'Prepared for the isolated local demonstration.',
      });
      await submission.save({ session });
      await new models.auditLogs({
        _id: id(`decision-${key}`),
        actorId: id('admin'),
        action: 'COMPANY_DECIDED',
        targetType: 'VERIFICATION',
        targetId: submission._id,
        previousState: 'PENDING_REVIEW',
        newState: 'APPROVED',
        requestId: requestKey(`decision-${key}`),
      }).save({ session });
    }
  }

  for (const catalogue of catalogues) {
    const { key, type, name } = catalogue;
    const companyId = id(key);
    const businessId = id(`business-${key}`);
    const category = await new models.serviceCategories({
      _id: id(`category-${key}`),
      businessType: type,
      name: `Demo ${catalogue.service}`,
    }).save({ session });
    await new models.businesses({
      _id: businessId,
      companyId,
      type,
      name,
      description: 'Example service catalogue.',
    }).save({ session });
    const asset = await media(
      `service-${key}`,
      `owner-${key}`,
      companyId,
      'SERVICE_IMAGE',
    );
    const service = await new models.services({
      _id: id(`service-${key}`),
      businessId,
      categoryId: category._id,
      name: catalogue.service,
      description: 'Initial inspection and a written estimate.',
      image: {
        assetId: asset.assetId,
        resourceType: 'image',
        visibility: 'PUBLIC',
      },
      basePrice: money(catalogue.basePrice),
    }).save({ session });
    asset.set({
      status: 'ATTACHED',
      targetType: 'SERVICE',
      targetId: service._id,
    });
    await asset.save({ session });

    for (const branch of catalogue.branches) {
      const branchId = id(branch.key);
      await new models.branches({
        _id: branchId,
        businessId,
        name: `${branch.city} ${branch.area}`,
        address: `Demo service desk, ${branch.area}`,
        contactPhone: '+920000000000',
        countryCode: 'PK',
        city: branch.city,
        serviceAreas: [branch.area],
        location: { latitude: branch.latitude, longitude: branch.longitude },
        timezone: 'Asia/Karachi',
        priceCurrencyCode: 'PKR',
        workingHours: Array.from({ length: 7 }, (_, weekday) => ({
          weekday,
          intervals:
            weekday > 0 && weekday < 6
              ? [{ open: '09:00', close: '17:00', overnight: false }]
              : [],
        })),
      }).save({ session });
      await new models.branchServices({
        _id: id(`offering-${branch.key}`),
        branchId,
        serviceId: service._id,
        ...('override' in branch
          ? { overridePrice: money(branch.override) }
          : {}),
      }).save({ session });
    }

    const membership = await new models.companyMemberships({
      _id: id(`membership-${key}`),
      companyId,
      accountId: id('manager'),
    }).save({ session });
    await new models.accessGrants({
      _id: id(`grant-${key}`),
      membershipId: membership._id,
      scope: key === 'plumbing' ? 'BUSINESS' : 'BRANCH',
      targetId: key === 'plumbing' ? businessId : id('saddar'),
      actions:
        key === 'plumbing'
          ? [
              'BRANCH_READ',
              'CATALOGUE_MANAGE',
              'INQUIRY_READ',
              'INQUIRY_REPLY',
              'ANALYTICS_READ',
            ]
          : [
              'BRANCH_READ',
              'BRANCH_UPDATE',
              'BRANCH_SERVICE_MANAGE',
              'INQUIRY_READ',
            ],
    }).save({ session });
  }

  const harbour = id('plumbing');
  const productImage = await media(
    'pipe-fitting',
    'owner-plumbing',
    harbour,
    'PRODUCT_IMAGE',
  );
  const product = await new models.productListings({
    _id: id('pipe-fitting'),
    businessId: id('business-plumbing'),
    name: 'Demo pipe fitting',
    description:
      'Example material information. Ask the company about suitability.',
    image: {
      assetId: productImage.assetId,
      resourceType: 'image',
      visibility: 'PUBLIC',
    },
    price: money('350.00'),
  }).save({ session });
  productImage.set({
    status: 'ATTACHED',
    targetType: 'PRODUCT',
    targetId: product._id,
  });
  await productImage.save({ session });
  const postImage = await media(
    'branch-post',
    'owner-plumbing',
    harbour,
    'PORTFOLIO_MEDIA',
  );
  const post = await new models.portfolioPosts({
    _id: id('branch-post'),
    companyId: harbour,
    scope: 'BRANCH',
    targetId: id('clifton'),
    caption: 'Demo Clifton service desk update.',
    media: [
      {
        assetId: postImage.assetId,
        resourceType: 'image',
        visibility: 'PUBLIC',
      },
    ],
  }).save({ session });
  postImage.set({
    status: 'ATTACHED',
    targetType: 'PORTFOLIO',
    targetId: post._id,
  });
  await postImage.save({ session });

  const history = [
    {
      key: 'clifton-reviewed',
      branch: 'clifton',
      customer: 'customer',
      stars: 5,
    },
    {
      key: 'gulberg-reviewed-a',
      branch: 'gulberg',
      customer: 'customer',
      stars: 2,
    },
    {
      key: 'gulberg-reviewed-b',
      branch: 'gulberg',
      customer: 'customer-two',
      stars: 2,
    },
    { key: 'saddar-open', branch: 'saddar', customer: 'customer' },
  ] as const;
  for (const entry of history) {
    const messageId = id(`message-${entry.key}`);
    const inquiry = await new models.inquiries({
      _id: id(entry.key),
      customerId: id(entry.customer),
      branchServiceId: id(`offering-${entry.branch}`),
      requestKey: requestKey(entry.key),
      requestFingerprint: digest(entry.key),
      firstMessageId: messageId,
    }).save({ session });
    const message = await new models.messages({
      _id: messageId,
      inquiryId: inquiry._id,
      senderId: inquiry.customerId,
      kind: 'TEXT',
      body: 'Could you explain what the inspection includes?',
      requestKey: requestKey(`message-${entry.key}`),
      requestFingerprint: digest(`message-${entry.key}`),
    }).save({ session });
    inquiry.lastMessageAt = message.createdAt;
    await inquiry.save({ session });
    await new models.pendingEvents({
      _id: id(`event-${entry.key}`),
      type: 'INQUIRY_CREATED',
      subjectId: inquiry._id,
    }).save({ session });
    if ('stars' in entry) {
      await new models.reviews({
        _id: id(`review-${entry.key}`),
        inquiryId: inquiry._id,
        stars: entry.stars,
        text: 'Example feedback for this demonstration inquiry.',
      }).save({ session });
    }
  }
  await new models.reports({
    _id: id('review-report'),
    reporterId: id('customer-two'),
    targetType: 'REVIEW',
    targetId: id('review-clifton-reviewed'),
    reason: 'Demo moderation case. Review the accessible record.',
  }).save({ session });
}

export async function seedDemo(
  connection: Connection,
  models: Models,
  secret: string,
) {
  if (connection.name !== demoDatabaseName || !connection.db)
    throw new Error('Expected the dedicated Servoryx demo database.');
  const progress = connection.db.collection<{ _id: string }>('demoSeedRuns');
  if (await progress.findOne({ _id: seedName })) return 'already-present';
  const input = password.parse(secret);
  const credentials: string[] = [];
  for (const _account of demoAccounts)
    credentials.push(await hashPassword(input));
  await createDatabaseIndexes(models);
  await connection.db.createCollection('demoSeedRuns');
  try {
    return await inTransaction(connection, async (session) => {
      if (await progress.findOne({ _id: seedName }, { session }))
        return 'already-present';
      await progress.insertOne({ _id: seedName }, { session });
      await insertDemonstration(models, session, credentials);
      return 'created';
    });
  } catch (error) {
    if (
      error instanceof mongo.MongoServerError &&
      error.code === 11000 &&
      (await progress.findOne({ _id: seedName }))
    )
      return 'already-present';
    throw error;
  }
}

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Demo seeds are for local development.');
  const secret = password.parse(process.env.SERVORYX_DEMO_PASSWORD);
  const database = createDatabase(demoUri);
  try {
    await database.connect();
    if (!database.connection || !(await database.status()).transactions)
      throw new Error('The local development replica set is required.');
    const result = await seedDemo(
      database.connection,
      createModels(database.connection),
      secret,
    );
    console.log(
      result === 'created'
        ? 'Demo records created in servoryx_demo.'
        : 'Demo records already present. No data changed.',
    );
  } finally {
    await database.disconnect();
  }
}

if (require.main === module) {
  void main().catch(() => {
    console.error(
      'Demo seed failed. Check the local replica set, demo password and reserved demo identities. Seed records were not overwritten.',
    );
    process.exitCode = 1;
  });
}
