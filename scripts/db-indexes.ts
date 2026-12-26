/**
 * Creates the indexes written in src/prisma/schema (@unique, @@index) in the database.
 * They are only a plan there until they are created: nothing else does it.
 *
 *   npm run db:indexes              only looks: what is missing, what stands in the way
 *   npm run db:indexes -- --apply   creates the missing ones; never changes or deletes any data
 *
 * A field that became optional (the phone number, since there is a login with Google) had an index
 * that takes only one row without a value: it is replaced by one that looks at filled values only.
 */
import "dotenv/config";
import mongoose from "mongoose";
import contract from "../src/prisma/contract.json";

type Index = { name: string; unique?: boolean; keys: Array<{ field: string; direction: 1 | -1 }> };
type Collection = {
  indexes?: Index[];
  validator?: { jsonSchema?: { properties?: Record<string, { bsonType?: string | string[] }> } };
};

const apply = process.argv.includes("--apply");
const collections = contract.storage.namespaces.__unbound__.entries.collection as unknown as Record<string, Collection>;

/** Optional fields: many rows without a value are fine, only a value may not come twice. */
function optionalKeys(collection: Collection, index: Index) {
  const properties = collection.validator?.jsonSchema?.properties ?? {};
  return index.keys.map((key) => key.field).filter((field) => {
    const types = properties[field]?.bsonType;
    return Array.isArray(types) && types.includes("null");
  });
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = await new mongoose.mongo.MongoClient(url, { serverSelectionTimeoutMS: 20_000 }).connect();
  const db = client.db();
  let missing = 0;
  let blocked = 0;

  await Promise.all(
    Object.entries(collections).map(async ([name, collection]) => {
      const rows = db.collection(name);
      const existing = await rows.indexes().catch(() => []); // the collection does not exist yet

      for (const index of collection.indexes ?? []) {
        const key = Object.fromEntries(index.keys.map(({ field, direction }) => [field, direction]));
        const label = `${name}.${index.name}${index.unique ? " (unique)" : ""}`;
        const filled = Object.fromEntries(optionalKeys(collection, index).map((field) => [field, { $exists: true, $type: "string" }]));
        const onlyFilled = Boolean(index.unique) && Object.keys(filled).length > 0;

        const current = existing.find((other) => JSON.stringify(other.key) === JSON.stringify(key));
        const tooStrict = Boolean(current?.unique) && onlyFilled && !current?.partialFilterExpression;
        if (current && !tooStrict) continue;
        missing += 1;
        if (index.unique) {
          const twice = await rows
            .aggregate([
              { $match: filled },
              { $group: { _id: Object.fromEntries(Object.keys(key).map((field) => [field, `$${field}`])), count: { $sum: 1 } } },
              { $match: { count: { $gt: 1 } } },
              { $count: "groups" },
            ])
            .toArray();
          if (twice.length > 0) {
            blocked += 1;
            console.log(`STOP    ${label}: ${twice[0].groups} value(s) are in more than one row. Fix these rows first.`);
            continue;
          }
        }

        if (apply) {
          await rows.createIndex(key, {
            name: current ? `${index.name}_filled` : index.name,
            ...(index.unique ? { unique: true } : {}),
            ...(onlyFilled ? { partialFilterExpression: filled } : {}),
          });
          // Only now, so that the values are never without a unique index
          if (current?.name) await rows.dropIndex(current.name);
        }
        console.log(`${apply ? "created" : "missing"} ${label}${current ? " in place of the stricter one" : ""}`);
      }
    })
  );

  await client.close();
  console.log(
    apply
      ? `\nDone: ${missing - blocked} created, ${blocked} not possible yet.`
      : `\n${missing} missing, ${blocked} of them not possible yet. Nothing was changed. To create them: npm run db:indexes -- --apply`
  );
}

main().catch((error) => {
  console.error("Failed:", error instanceof Error ? error.message.replace(/mongodb(\+srv)?:\/\/\S+/g, "<database url>") : error);
  process.exit(1);
});
