import { createHash, randomBytes } from "node:crypto";
import { Types, type Connection } from "mongoose";
import { createDatabase } from "../src/configs/database";
import {
  developmentMongoPort,
  developmentReplicaName,
} from "../src/configs/development-database";
import { hashPassword } from "../src/modules/auth/password";
import {
  createModels,
  inTransaction,
  type Models,
} from "../src/shared/persistence/models";
import { demoDatabaseName } from "./seed-demo";
import { feedbackDemoOwnerEmails } from "./seed-demo-marketplace";

const seedName = "servoryx-demo-feedback-v1";
const uri = `mongodb://127.0.0.1:${developmentMongoPort}/${demoDatabaseName}?replicaSet=${developmentReplicaName}&directConnection=true`;
const customerCount = 24;

function digest(key: string) {
  return createHash("sha256").update(`${seedName}:${key}`).digest("hex");
}

function id(key: string) {
  return new Types.ObjectId(digest(key).slice(0, 24));
}

function requestKey(key: string) {
  const value = digest(key);
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-4${value.slice(
    13,
    16
  )}-8${value.slice(17, 20)}-${value.slice(20, 32)}`;
}

function number(key: string, range: number) {
  return parseInt(digest(key).slice(0, 8), 16) % range;
}

function fingerprint(value: object) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

const remarks: Record<number, readonly string[]> = {
  1: [
    "The visit took longer than expected and the issue still needs attention.",
    "The explanation was unclear and I would want a better follow-up.",
  ],
  2: [
    "The team identified the issue, but the follow-up was slower than expected.",
    "The visit was useful, although the scope and next steps could have been clearer.",
  ],
  3: [
    "The inspection was helpful and the team explained the main options.",
    "The work was satisfactory, with room for clearer timing updates.",
  ],
  4: [
    "The team arrived prepared and explained the work and price clearly.",
    "A useful visit with clear advice and careful attention to the issue.",
  ],
  5: [
    "Excellent communication and a careful, thorough service visit.",
    "The team handled the issue promptly and explained each step well.",
  ],
};

type Plan = { _id: string; companyTargets: Record<string, number> };

async function feedbackPlan(
  connection: Connection,
  models: Models
): Promise<Plan> {
  const runs = connection.db!.collection<Plan>("demoSeedRuns");
  const saved = await runs.findOne({ _id: `${seedName}:plan` });
  if (saved) return saved;

  const ownerIds = await models.accounts
    .find({
      role: "OWNER",
      normalizedEmail: { $in: feedbackDemoOwnerEmails },
    })
    .distinct("_id");
  const companies = await models.companies
    .find({ ownerId: { $in: ownerIds } })
    .select("_id verificationStatus active")
    .lean();
  if (companies.length !== 45)
    throw new Error(
      "This feedback fixture expects the original 45 local demo companies."
    );
  const existing = await models.reviews.aggregate<{
    _id: Types.ObjectId;
    count: number;
  }>([
    { $match: { moderationStatus: "VISIBLE" } },
    { $group: { _id: "$companyId", count: { $sum: 1 } } },
  ]);
  const counts = new Map(existing.map((row) => [String(row._id), row.count]));
  const pending = companies.filter(
    (row) => row.verificationStatus !== "VERIFIED" || !row.active
  );
  if (pending.length !== 1)
    throw new Error("Expected one unavailable demo company to remain unrated.");
  const verified = companies.filter(
    (row) => row.verificationStatus === "VERIFIED" && row.active
  );
  const randomized = verified.sort((a, b) =>
    digest(String(a._id)).localeCompare(digest(String(b._id)))
  );
  const zero = randomized
    .filter((row) => !counts.has(String(row._id)))
    .slice(0, 8);
  if (zero.length !== 8)
    throw new Error("Not enough unrated verified companies.");
  const remaining = randomized.filter(
    (row) => !zero.some((item) => item._id.equals(row._id))
  );
  const companyTargets: Record<string, number> = {};
  for (const row of pending.concat(zero)) companyTargets[String(row._id)] = 0;
  for (const [index, row] of remaining.entries()) {
    const key = String(row._id);
    const target =
      index < 7
        ? 16 + number(`${key}:high`, 17)
        : index < 21
        ? 4 + number(`${key}:medium`, 8)
        : 1 + number(`${key}:low`, 3);
    companyTargets[key] = Math.max(target, counts.get(key) ?? 0);
  }
  const plan = { _id: `${seedName}:plan`, companyTargets };
  await runs.insertOne(plan);
  return plan;
}

async function ensureCustomers(connection: Connection, models: Models) {
  const runs = connection.db!.collection<{ _id: string; target?: number }>("demoSeedRuns");
  if (await runs.findOne({ _id: `${seedName}:customers` })) return;
  const credentials: string[] = [];
  for (let index = 0; index < customerCount; index++)
    credentials.push(await hashPassword(randomBytes(32).toString("base64url")));
  await inTransaction(connection, async (session) => {
    if (await runs.findOne({ _id: `${seedName}:customers` }, { session }))
      return;
    for (let index = 0; index < customerCount; index++) {
      const label = String(index + 1).padStart(2, "0");
      await new models.accounts({
        _id: id(`customer:${label}`),
        name: `Demo Feedback Customer ${label}`,
        normalizedEmail: `feedback-customer-${label}@demo.servoryx.test`,
        role: "CUSTOMER",
        credentialHash: credentials[index],
      }).save({ session });
    }
    await runs.insertOne({ _id: `${seedName}:customers` }, { session });
  });
}

async function seedCompany(
  connection: Connection,
  models: Models,
  companyId: string,
  target: number
) {
  const runs = connection.db!.collection<{ _id: string; target?: number }>("demoSeedRuns");
  const marker = `${seedName}:company:${companyId}`;
  if (await runs.findOne({ _id: marker })) return 0;
  const before = await models.reviews.countDocuments({
    companyId,
    moderationStatus: "VISIBLE",
  });
  const add = target - before;
  if (add < 0)
    throw new Error("Existing review count exceeds the saved fixture target.");
  const offerings = add
    ? await models.branchServices
        .find({ companyId, enabled: true })
        .sort({ _id: 1 })
        .lean()
    : [];
  if (add && !offerings.length)
    throw new Error("A rated company has no enabled offering.");
  const base = Date.now();
  await inTransaction(connection, async (session) => {
    if (await runs.findOne({ _id: marker }, { session })) return;
    for (let index = 0; index < add; index++) {
      const key = `${companyId}:${index}`;
      const customerNumber = 1 + number(`${key}:customer`, customerCount);
      const customerId = id(
        `customer:${String(customerNumber).padStart(2, "0")}`
      );
      const offering =
        offerings[
          (index + number(`${companyId}:offset`, offerings.length)) %
            offerings.length
        ];
      if (!offering) throw new Error("Missing feedback offering.");
      const inquiryId = id(`inquiry:${key}`);
      const messageId = id(`message:${key}`);
      const daysAgo = 3 + number(`${key}:age`, 85);
      const inquiryAt = new Date(base - (daysAgo + 2) * 86_400_000);
      const reviewAt = new Date(base - daysAgo * 86_400_000);
      const body =
        "Demo inquiry: Please explain the scope and estimated price of this service.";
      const requestFingerprint = fingerprint({
        branchServiceId: String(offering._id),
        body,
        attachmentAssetIds: [],
      });
      await new models.inquiries({
        _id: inquiryId,
        customerId,
        branchServiceId: offering._id,
        requestKey: requestKey(`inquiry:${key}`),
        requestFingerprint,
        firstMessageId: messageId,
        lastMessageAt: inquiryAt,
        createdAt: inquiryAt,
      }).save({ session });
      await new models.messages({
        _id: messageId,
        inquiryId,
        senderId: customerId,
        requestKey: requestKey(`message:${key}`),
        requestFingerprint,
        kind: "TEXT",
        body,
        attachments: [],
        createdAt: inquiryAt,
      }).save({ session });
      const inquiryEvent = await new models.pendingEvents({
        type: "INQUIRY_CREATED",
        subjectId: inquiryId,
        createdAt: inquiryAt,
      }).save({ session });
      await new models.activityEvents({
        type: "INQUIRY_CREATED",
        subjectId: inquiryId,
        sourceEventId: inquiryEvent._id,
        occurredAt: inquiryAt,
      }).save({ session });
      const baseline = 2 + number(`${companyId}:quality`, 4);
      const variation = number(`${key}:stars`, 5) - 2;
      const stars = Math.max(1, Math.min(5, baseline + variation));
      const options = remarks[stars];
      if (!options?.length) throw new Error("Missing feedback examples.");
      const review = await new models.reviews({
        _id: id(`review:${key}`),
        inquiryId,
        stars,
        text: `Demo feedback: ${
          options[number(`${key}:text`, options.length)]
        }`,
        createdAt: reviewAt,
      }).save({ session });
      const reviewEvent = await new models.pendingEvents({
        type: "REVIEW_CREATED",
        subjectId: review._id,
        createdAt: reviewAt,
      }).save({ session });
      await new models.activityEvents({
        type: "REVIEW_CREATED",
        subjectId: review._id,
        sourceEventId: reviewEvent._id,
        occurredAt: reviewAt,
      }).save({ session });
    }
    await runs.insertOne({ _id: marker, target }, { session });
  });
  return add;
}

async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Local demo seed only.");
  const database = createDatabase(uri);
  try {
    await database.connect();
    if (
      !database.connection ||
      database.connection.name !== demoDatabaseName ||
      !(await database.status()).transactions
    )
      throw new Error("Expected the transaction-capable local demo database.");
    const connection = database.connection;
    const models = createModels(connection);
    const plan = await feedbackPlan(connection, models);
    await ensureCustomers(connection, models);
    let added = 0;
    for (const [companyId, target] of Object.entries(plan.companyTargets)) {
      added += await seedCompany(connection, models, companyId, target);
      console.log(
        `Feedback company processed: ${
          Object.keys(plan.companyTargets).indexOf(companyId) + 1
        }/45`
      );
    }
    console.log(
      `Demo feedback complete; ${added} reviews added to ${demoDatabaseName}.`
    );
  } finally {
    await database.disconnect();
  }
}

if (require.main === module)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
