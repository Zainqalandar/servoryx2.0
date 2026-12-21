import { readFile, readdir, lstat, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "dotenv";
import { mongo } from "mongoose";
import {
  developmentMongoPort,
  developmentReplicaName,
} from "../src/configs/development-database";

// One-time, repeatable cleanup for the explicitly retired feature. Never drops a
// database or touches the standalone legacy items collection. No secrets/content
// are written to stdout. Provider-backed assets require separate provider cleanup.
async function main() {
  const apply = process.argv.includes("--apply");
  const client = new mongo.MongoClient(
    `mongodb://127.0.0.1:${developmentMongoPort}/?directConnection=true`,
    { serverSelectionTimeoutMS: 5000 }
  );
  try {
    await client.connect();
    const hello = await client.db("admin").command({ hello: 1 });
    if (hello.setName !== developmentReplicaName || !hello.isWritablePrimary)
      throw new Error("Expected the local development replica-set primary.");
    const existing = new Set(
      (
        await client.db("admin").admin().listDatabases({ nameOnly: true })
      ).databases.map((db) => db.name)
    );
    for (const name of ["servoryx_demo", "servoryx_dev"]) {
      if (!existing.has(name)) continue;
      const db = client.db(name);
      const mediaFilter = {
        $or: [{ purpose: "PORTFOLIO_MEDIA" }, { targetType: "PORTFOLIO" }],
      };
      const assets = await db
        .collection("mediaAssets")
        .find(mediaFilter, {
          projection: { assetId: 1, providerPublicId: 1, providerDeletedAt: 1 },
        })
        .toArray();
      if (
        assets.some(
          (asset) => asset.providerPublicId && !asset.providerDeletedAt
        )
      )
        throw new Error(
          "Provider-backed retired assets must be deleted before removing their metadata."
        );
      const assetIds = assets.map((asset) => asset.assetId);
      for (const [collection, fields] of [
        ["companies", ["logo.assetId", "cover.assetId"]],
        ["services", ["image.assetId"]],
        ["productListings", ["image.assetId"]],
        ["accounts", ["photo.assetId"]],
        ["messages", ["attachments.assetId"]],
      ] as const) {
        if (
          assetIds.length &&
          (await db.collection(collection).countDocuments({
            $or: fields.map((field) => ({ [field]: { $in: assetIds } })),
          }))
        )
          throw new Error("A retired asset is referenced by retained content.");
      }
      const before = {
        posts: await db.collection("portfolioPosts").countDocuments(),
        media: assets.length,
        views: await db
          .collection("activityEvents")
          .countDocuments({ type: "PORTFOLIO_VIEW" }),
        reports: await db
          .collection("reports")
          .countDocuments({ targetType: "PORTFOLIO" }),
        grants: await db
          .collection("accessGrants")
          .countDocuments({ actions: "POST_MANAGE" }),
        invitations: await db
          .collection("managerInvitations")
          .countDocuments({ "proposedGrants.actions": "POST_MANAGE" }),
      };
      const retainedCollections = [
        "items",
        "companies",
        "businesses",
        "branches",
        "services",
        "branchServices",
        "productListings",
        "inquiries",
        "messages",
        "reviews",
      ];
      const retainedBefore = await Promise.all(
        retainedCollections.map((collection) =>
          db.collection(collection).countDocuments()
        )
      );
      if (apply) {
        const session = client.startSession();
        try {
          await session.withTransaction(async () => {
            await db
              .collection("activityEvents")
              .deleteMany({ type: "PORTFOLIO_VIEW" }, { session });
            await db
              .collection("reports")
              .deleteMany({ targetType: "PORTFOLIO" }, { session });
            await db
              .collection("auditLogs")
              .deleteMany({ targetType: "PORTFOLIO" }, { session });
            await db
              .collection("mediaAssets")
              .deleteMany(mediaFilter, { session });
            const grants = db.collection<{ actions: string[] }>("accessGrants");
            await grants.updateMany(
              { actions: "POST_MANAGE" },
              { $pull: { actions: "POST_MANAGE" } },
              { session }
            );
            const invitations = await db
              .collection("managerInvitations")
              .find(
                { "proposedGrants.actions": "POST_MANAGE" },
                { projection: { _id: 1, proposedGrants: 1 }, session }
              )
              .toArray();
            for (const invitation of invitations) {
              const proposedGrants = invitation.proposedGrants.map(
                (grant: { actions: string[] }) => ({
                  ...grant,
                  actions: grant.actions.filter(
                    (action) => action !== "POST_MANAGE"
                  ),
                })
              );
              if (
                proposedGrants.some(
                  (grant: { actions: string[] }) => grant.actions.length === 0
                )
              )
                throw new Error(
                  "An invitation needs an explicit remaining grant."
                );
              await db
                .collection("managerInvitations")
                .updateOne(
                  { _id: invitation._id },
                  { $set: { proposedGrants } },
                  { session }
                );
            }
            await db.collection("portfolioPosts").deleteMany({}, { session });
          });
        } finally {
          await session.endSession();
        }
        const exists = await db
          .listCollections({ name: "portfolioPosts" }, { nameOnly: true })
          .hasNext();
        if (exists) await db.collection("portfolioPosts").drop();
      }
      const retainedAfter = await Promise.all(
        retainedCollections.map((collection) =>
          db.collection(collection).countDocuments()
        )
      );
      if (retainedBefore.some((count, index) => count !== retainedAfter[index]))
        throw new Error(
          "Retained record counts changed during cleanup; inspect concurrent activity."
        );
      console.log(
        JSON.stringify({
          database: name,
          applied: apply,
          removed: apply ? before : undefined,
          inventory: apply ? undefined : before,
          retainedCountsUnchanged: true,
        })
      );
    }
    // Only files exclusively named for the retired local demo gallery are removed.
    const env = parse(await readFile(resolve(__dirname, "../.env"), "utf8"));
    const directory = resolve(
      __dirname,
      "..",
      env.DEMO_MEDIA_DIRECTORY ?? "../.cache/demo-meridian-media"
    );
    const files = await readdir(directory).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return [];
        throw error;
      }
    );
    let removedFiles = 0;
    for (const name of files.filter((file) =>
      /^portfolio-[a-z0-9-]+\.webp$/.test(file)
    )) {
      const assetId =
        "demo_meridian_" + name.replace(/\.webp$/, "").replaceAll("-", "_");
      for (const database of ["servoryx_demo", "servoryx_dev"]) {
        if (
          await client
            .db(database)
            .collection("mediaAssets")
            .countDocuments({ assetId })
        ) {
          if (apply) throw new Error("Demo image is still referenced.");
        }
      }
      const path = resolve(directory, name);
      if (!(await lstat(path)).isFile())
        throw new Error("Unexpected demo image file type.");
      if (apply) {
        await unlink(path);
        removedFiles += 1;
      }
    }
    console.log(
      JSON.stringify({ applied: apply, demoFilesRemoved: removedFiles })
    );
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(
    error instanceof Error && !("code" in error)
      ? error.message
      : "Retired feature cleanup failed."
  );
  process.exitCode = 1;
});
