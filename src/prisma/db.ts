import mongo from "@prisma/orm-mongo/runtime";
import { contractFromJson } from "@prisma/orm-mongo/static";
import { ObjectId } from "@prisma/orm-mongo/bson";
import type { OrmFieldAccessor } from "@/lib/orm-types";
import { forgetAccounts } from "@/lib/account-cache";
import { TAG, commentsTag, productTag, questionsTag } from "@/lib/cache-tags";
import {
  MongoFieldFilter,
  MongoOrExpr,
  MongoAndExpr,
  MongoExistsExpr,
  MongoExprFilter,
  MongoAggFieldRef,
  isMongoFilterExpr,
  type MongoFilterExpr,
} from "@prisma/orm-mongo/query-ast/execution";
import type { Contract } from "./contract.d";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

type RawMongoClient = ReturnType<typeof mongo<Contract>>;
type MongoFilterValue = Parameters<typeof MongoFieldFilter.eq>[1];
type MongoFilterExprArray = Parameters<typeof MongoOrExpr.of>[0];
type SortDirection = 1 | -1 | "asc" | "desc";
type SortSpecPart = Record<string, SortDirection> | ((accessor: OrmFieldAccessor) => Record<string, 1 | -1>);
type SortSpecInput = SortSpecPart | SortSpecPart[];

type OrmCollectionTarget = {
  where: (filter: unknown) => OrmCollectionTarget;
  select: (...fields: string[]) => OrmCollectionTarget;
  orderBy: (spec: Record<string, 1 | -1>) => OrmCollectionTarget;
  first: () => Promise<unknown>;
  all: () => Promise<unknown[]>;
  [key: string]: unknown;
};

const modelToCollectionMap: Record<string, string> = {
  User: "users",
  Category: "categories",
  Brand: "brands",
  Attribute: "attributes",
  Product: "products",
  ProductVariation: "product_variations",
  Order: "orders",
  OrderItem: "order_items",
  Comment: "comments",
  Contact: "contacts",
  Faq: "faqs",
  Media: "media",
  Slider: "sliders",
  RequestQuote: "request_quotes",
  AppSetting: "app_settings",
  SiteContent: "site_contents",
  AppConfig: "app_configs",
  Expense: "expenses",
  SiteTranslation: "site_translations",
  Coupon: "coupons",
  OfferLock: "offer_locks",
  ProductQuestion: "product_questions",
  Reseller: "resellers",
};

const rawUrl = process.env["DATABASE_URL"];

/**
 * The database is far away: every round trip costs its full network latency and
 * setting up a new connection takes ~2s. A page fires several queries side by
 * side, so a pool of ready connections is kept open (minPoolSize) and it is
 * allowed to grow a few connections at a time (maxConnecting). An option
 * already present in the connection string is left alone.
 */
function tuneConnectionUrl(value: string | undefined): string | undefined {
  if (!value || !value.trim().startsWith("mongodb")) return value;

  let tuned = value.trim();
  const add = (name: string, option: string) => {
    if (new RegExp(`[?&]${name}=`, "i").test(tuned)) return;
    if (!tuned.includes("?")) {
      // options need a "/" between the host and the "?"
      const afterScheme = tuned.slice(tuned.indexOf("://") + 3);
      if (!afterScheme.includes("/")) tuned += "/";
      tuned += "?";
    } else if (!tuned.endsWith("?") && !tuned.endsWith("&")) {
      tuned += "&";
    }
    tuned += `${name}=${option}`;
  };

  add("minPoolSize", "10");
  add("maxConnecting", "5");
  return tuned;
}

const url = tuneConnectionUrl(rawUrl);

// One client per process, in production too: Next.js bundles this module into
// every route separately, so without the global each page / API route would
// open its own connection pool and pay the ~2s connect on its first request
// (and in development on every hot reload).
const globalForDb = globalThis as unknown as {
  __mongoClient?: RawMongoClient;
  __contractHash?: string;
};

const contractMeta = contractJson as {
  profileHash?: string;
  storage?: { storageHash?: string };
  execution?: { executionHash?: string };
};

const currentContractHash =
  [
    contractMeta?.storage?.storageHash,
    contractMeta?.execution?.executionHash,
    contractMeta?.profileHash,
  ]
    .filter(Boolean)
    .join(":") || "initial";

if (!globalForDb.__mongoClient || globalForDb.__contractHash !== currentContractHash) {
  globalForDb.__mongoClient = mongo({
    contract,
    ...(url && url.trim().startsWith("mongodb") ? { url } : {}),
  });
  globalForDb.__contractHash = currentContractHash;
}

const rawClient: RawMongoClient = globalForDb.__mongoClient;

/* -------------------------------------------------------------------------- */
/*              Storefront cache invalidation on every write                   */
/* -------------------------------------------------------------------------- */
// The storefront reads through a tagged server cache (src/lib/storefront-data.ts), and the
// product pages themselves are kept as finished pages. Every write that goes through this
// client clears the tags of what it touched, in one of two ways:
//
// - expire:  the next visitor waits for the database. For what the admin changed, so it is
//            visible on the next page load.
// - refresh: the next visitor still gets the kept page at once, and it is renewed behind it.
//            Without this every order and every saved product would empty the cache of the
//            whole shop, and each product page would be slow again for its next visitor.

const WRITE_METHODS = new Set([
  "create",
  "createAll",
  "createAndCount",
  "update",
  "updateAll",
  "updateAndCount",
  "delete",
  "deleteAll",
  "deleteAndCount",
  "upsert",
]);

type Row = Record<string, unknown>;

type CacheRule = {
  expire?: string[];
  refresh?: string[];
  /** Tag of the one row that was written: only its page expires, not everyone's */
  row?: (row: Row) => string | null;
  /** Expired instead when the write does not tell which rows it touched */
  anyRow?: string;
};

const CACHE_RULES: Record<string, CacheRule> = {
  products: {
    expire: [TAG.products],
    refresh: [TAG.productsLater],
    row: (product) => (product.slug ? productTag(product.slug) : null),
  },
  product_variations: { expire: [TAG.products], refresh: [TAG.productsLater] },
  categories: { expire: [TAG.categories] },
  brands: { expire: [TAG.brands] },
  sliders: { expire: [TAG.sliders] },
  app_settings: { expire: [TAG.setting] },
  app_configs: { expire: [TAG.config] },
  comments: { row: (c) => (c.productId ? commentsTag(c.productId) : null), anyRow: TAG.comments },
  faqs: { expire: [TAG.faqs] },
  site_contents: { expire: [TAG.siteContent] },
  product_questions: { row: (q) => (q.productId ? questionsTag(q.productId) : null), anyRow: TAG.questions },
};

// These change with every order and every review, not by the hand of the admin
const COUNTER_FIELDS = new Set(["stock", "totalSold", "totalReviews", "ratingsAverage"]);

/** An update of only the numbers above, or one written with operators (`(p) => [p.stock.inc(-1)]`). */
function onlyMovesCounters(method: string, data: unknown): boolean {
  if (!method.startsWith("update")) return false;
  if (typeof data === "function") return true;
  return Boolean(data) && typeof data === "object" && Object.keys(data as Row).every((key) => COUNTER_FIELDS.has(key));
}

async function clearCacheTags(expire: string[], refresh: string[]) {
  try {
    const { revalidateTag } = await import("next/cache");
    for (const tag of refresh) revalidateTag(tag, "max");
    for (const tag of expire) revalidateTag(tag, { expire: 0 });
  } catch {
    // Outside a request (seed script) or during a render there is nothing to clear.
  }
}

/**
 * Shows the current state of these product pages on their next visit. For a change the write
 * itself cannot be read from: a product that moved to another slug, or its variations.
 */
export const expireProductPages = (...slugs: unknown[]) => clearCacheTags(slugs.filter(Boolean).map(productTag), []);

async function clearStorefrontCache(collName: string, method: string, data: unknown, result: unknown) {
  if (collName === "users") forgetAccounts();

  const rule = CACHE_RULES[collName];
  if (!rule) return;
  const { expire = [], refresh = [], row, anyRow } = rule;

  if ((collName === "products" || collName === "product_variations") && onlyMovesCounters(method, data)) {
    return clearCacheTags([], [...expire, ...refresh]);
  }

  // The write returns the row it touched, or only a number when it was for many
  const written = (Array.isArray(result) ? result : [result]).filter((r): r is Row => Boolean(r) && typeof r === "object");
  const rowTags = row ? written.map(row).filter((tag): tag is string => Boolean(tag)) : [];
  return clearCacheTags([...expire, ...rowTags, ...(anyRow && rowTags.length === 0 ? [anyRow] : [])], refresh);
}

/* -------------------------------------------------------------------------- */
/*        Callback-style filters and sorting, translated for the Mongo ORM     */
/* -------------------------------------------------------------------------- */
// The Mongo ORM only understands `.where({ field: value })`, `.where(MongoFilterExpr)`
// and `.orderBy({ field: 1 | -1 })`. Route handlers are written callback-style
// (`.where((p) => p.price.gte(10))`, `.orderBy((p) => p.createdAt.desc())`), which the
// ORM would otherwise silently ignore (filters) or reject (sorting).

/** SQL LIKE pattern (`%` / `_`) to an anchored RegExp. */
function likeToRegExp(pattern: string, flags: string): RegExp {
  const source = String(pattern)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/%/g, ".*")
    .replace(/_/g, ".");
  return new RegExp(`^${source}$`, flags);
}

function escapeRegExp(value: string): string {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fieldOperators(field: string) {
  return {
    // filters
    eq: (value: unknown) => MongoFieldFilter.eq(field, value as MongoFilterValue),
    neq: (value: unknown) => MongoFieldFilter.neq(field, value as MongoFilterValue),
    ne: (value: unknown) => MongoFieldFilter.neq(field, value as MongoFilterValue),
    gt: (value: unknown) => MongoFieldFilter.gt(field, value as MongoFilterValue),
    gte: (value: unknown) => MongoFieldFilter.gte(field, value as MongoFilterValue),
    lt: (value: unknown) => MongoFieldFilter.lt(field, value as MongoFilterValue),
    lte: (value: unknown) => MongoFieldFilter.lte(field, value as MongoFilterValue),
    in: (values: unknown[]) => MongoFieldFilter.in(field, values as MongoFilterValue[]),
    nin: (values: unknown[]) => MongoFieldFilter.nin(field, values as MongoFilterValue[]),
    notIn: (values: unknown[]) => MongoFieldFilter.nin(field, values as MongoFilterValue[]),
    isNull: () => MongoFieldFilter.isNull(field),
    isNotNull: () => MongoFieldFilter.isNotNull(field),
    like: (pattern: string) =>
      MongoFieldFilter.of(field, "$regex", likeToRegExp(pattern, "") as unknown as MongoFilterValue),
    ilike: (pattern: string) =>
      MongoFieldFilter.of(field, "$regex", likeToRegExp(pattern, "i") as unknown as MongoFilterValue),
    contains: (value: string) =>
      MongoFieldFilter.of(field, "$regex", new RegExp(escapeRegExp(value), "i") as unknown as MongoFilterValue),
    matches: (pattern: RegExp) => MongoFieldFilter.of(field, "$regex", pattern as unknown as MongoFilterValue),
    // sorting
    asc: () => ({ [field]: 1 as const }),
    desc: () => ({ [field]: -1 as const }),
  };
}

const fieldAccessor = new Proxy(
  {} as OrmFieldAccessor,
  {
    get: (_, field) => {
      if (field === "$or") {
        return (...exprs: MongoFilterExpr[]) => MongoOrExpr.of(exprs as MongoFilterExprArray);
      }
      if (field === "$and") {
        return (...exprs: MongoFilterExpr[]) => MongoAndExpr.of(exprs as MongoFilterExprArray);
      }
      return typeof field === "string" ? fieldOperators(field) : undefined;
    },
  }
);

/** `fn`, `[fn, fn]` or `{ field: 1 | -1 | "asc" | "desc" }` to `{ field: 1 | -1 }`. */
function toSortSpec(spec: SortSpecInput): Record<string, 1 | -1> {
  const parts = (Array.isArray(spec) ? spec : [spec]).map((part) =>
    typeof part === "function" ? part(fieldAccessor) : part
  );
  const merged: Record<string, 1 | -1> = {};
  for (const part of parts) {
    for (const [field, direction] of Object.entries(part || {})) {
      merged[field] = direction === -1 || direction === "desc" ? -1 : 1;
    }
  }
  return merged;
}

const HEX24_RE = /^[a-f\d]{24}$/i;

type ContractJsonShape = {
  roots?: Record<string, { model?: string }>;
  domain?: {
    namespaces?: {
      __unbound__?: {
        models?: Record<string, { fields?: Record<string, { type?: { codecId?: string } }> }>;
      };
    };
  };
  storage?: {
    collections?: Record<string, { fields?: Record<string, { field?: string }> }>;
  };
};

const objectIdStoredFieldsByColl: Record<string, Set<string>> = (() => {
  const result: Record<string, Set<string>> = {};
  const cj = contractJson as unknown as ContractJsonShape;
  const roots = cj.roots || {};
  const models = cj.domain?.namespaces?.__unbound__?.models || {};
  const storageCols = cj.storage?.collections || {};

  for (const [collName, rootMeta] of Object.entries(roots)) {
    const modelName = rootMeta?.model || "";
    const fields = models[modelName]?.fields || {};
    const storageFields = storageCols[collName]?.fields || {};
    const set = new Set<string>(["_id"]);
    for (const [fieldName, fieldDef] of Object.entries(fields)) {
      if (fieldDef?.type?.codecId === "mongo/objectId@1") {
        const stored = storageFields[fieldName]?.field || (fieldName === "id" ? "_id" : fieldName);
        set.add(stored);
      }
    }
    result[collName] = set;
  }
  return result;
})();

function toStoredField(field: string): string {
  return field === "id" ? "_id" : field.replace(/^id\./, "_id.");
}

function encodeValueForCount(val: unknown, isObjId: boolean): unknown {
  if (!isObjId || val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val.map((item) =>
      typeof item === "string" && HEX24_RE.test(item) ? new ObjectId(item) : item
    );
  }
  if (typeof val === "string" && HEX24_RE.test(val)) {
    return new ObjectId(val);
  }
  return val;
}

function toCountFilterExprs(rawFilters: unknown[], collName: string): MongoFilterExpr[] {
  const objIdSet = objectIdStoredFieldsByColl[collName] || new Set<string>(["_id"]);
  const out: MongoFilterExpr[] = [];

  for (const raw of rawFilters) {
    if (!raw) continue;
    if (isMongoFilterExpr(raw)) {
      const encoded = raw.rewrite({
        field: (ff: MongoFieldFilter) => {
          const stored = toStoredField(ff.field);
          const isObjId = objIdSet.has(stored.split(".")[0] ?? stored);
          return new MongoFieldFilter(
            stored,
            ff.op,
            encodeValueForCount(ff.value, isObjId) as MongoFilterValue
          );
        },
        exists: (ef: MongoExistsExpr) => new MongoExistsExpr(toStoredField(ef.field), ef.exists),
        expr: (ex: MongoExprFilter) =>
          MongoExprFilter.of(
            ex.aggExpr.rewrite({
              fieldRef: (ref: MongoAggFieldRef) =>
                ref.path.startsWith("$") ? ref : MongoAggFieldRef.of(toStoredField(ref.path)),
            })
          ),
      });
      out.push(encoded);
    } else if (typeof raw === "object") {
      for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
        if (val === undefined) continue;
        const stored = toStoredField(key);
        const isObjId = objIdSet.has(stored.split(".")[0] ?? stored);
        out.push(MongoFieldFilter.eq(stored, encodeValueForCount(val, isObjId) as MongoFilterValue));
      }
    }
  }

  return out;
}

/* -------------------------------------------------------------------------- */
/*                     `.include("user", (u) => u.select(…))`                  */
/* -------------------------------------------------------------------------- */
// The Mongo ORM's `include` takes only the relation name: it ignores the callback and
// always loads the whole related row. Public responses would then carry everything the
// callback meant to leave out (a user's password hash, a product's purchase price), so
// the selection is applied here to the loaded rows.

/** Relation name to the fields selected from it. */
type IncludeSelections = Record<string, string[]>;

type IncludeRefiner = (relation: {
  select: (...fields: string[]) => unknown;
  all: () => unknown;
}) => unknown;

/** The fields a refiner selects, or null when it keeps the whole row (`(v) => v.all()`). */
function selectedFields(refine: IncludeRefiner | undefined): string[] | null {
  if (typeof refine !== "function") return null;
  let selected: string[] | null = null;
  const relation = {
    select: (...fields: string[]) => {
      selected = fields;
      return relation;
    },
    all: () => relation,
  };
  refine(relation);
  return selected;
}

function pickFields(row: unknown, fields: string[]): unknown {
  if (Array.isArray(row)) return row.map((item) => pickFields(item, fields));
  if (!row || typeof row !== "object") return row;
  const source = row as Record<string, unknown>;
  return Object.fromEntries(fields.filter((field) => field in source).map((field) => [field, source[field]]));
}

function applySelections<R>(row: R, selections: IncludeSelections): R {
  if (!row || typeof row !== "object") return row;
  const result = { ...row } as Record<string, unknown>;
  for (const [relation, fields] of Object.entries(selections)) {
    if (relation in result) result[relation] = pickFields(result[relation], fields);
  }
  return result as R;
}

function wrapCollection<T extends OrmCollectionTarget>(
  collection: T,
  collName: string,
  filters: unknown[] = [],
  selections: IncludeSelections = {}
): T {
  if (!collection) return collection;
  return new Proxy(collection, {
    get(target, prop, receiver) {
      if (prop === "include") {
        return function (relation: string, refine?: IncludeRefiner) {
          const fields = selectedFields(refine);
          return wrapCollection(
            (target.include as (name: string) => OrmCollectionTarget)(relation),
            collName,
            filters,
            fields ? { ...selections, [relation]: fields } : selections
          );
        };
      }
      if (prop === "all" && Object.keys(selections).length > 0) {
        return async function () {
          const rows = await target.all();
          return rows.map((row) => applySelections(row, selections));
        };
      }
      if (prop === "where") {
        return function (filter: unknown) {
          const resolved =
            typeof filter === "function"
              ? (filter as (a: OrmFieldAccessor) => unknown)(fieldAccessor)
              : filter;
          return wrapCollection(target.where(resolved), collName, [...filters, resolved], selections);
        };
      }
      if (typeof prop === "string" && WRITE_METHODS.has(prop) && typeof target[prop] === "function") {
        return function (...args: unknown[]) {
          const fnMethod = target[prop] as (...a: unknown[]) => unknown;
          const res = fnMethod.apply(target, args);
          if (!res || typeof (res as Promise<unknown>).then !== "function") return res;
          // Resolves once the write is done and the cached storefront data is cleared
          return Promise.resolve(res).then(async (value: unknown) => {
            await clearStorefrontCache(collName, prop, args[0], value);
            return value;
          });
        };
      }
      if (prop === "count") {
        // Server-side MongoDB $count aggregation (O(1) network transfer); falls back cleanly on unknown filters.
        return async function () {
          try {
            const filterExprs = toCountFilterExprs(filters, collName);
            const queryRoot = rawClient.query as unknown as {
              from: (name: string) => {
                match: (f: MongoFilterExpr) => unknown;
                count: (field: string) => { build: () => Parameters<RawMongoClient["runtime"] extends () => Promise<infer R> ? R extends { query: (p: infer P) => unknown } ? (p: P) => void : never : never>[0] };
              };
            };
            let pipeline: unknown = queryRoot.from(collName);
            if (filterExprs.length === 1) {
              pipeline = (pipeline as { match: (f: MongoFilterExpr) => unknown }).match(filterExprs[0]);
            } else if (filterExprs.length > 1) {
              pipeline = (pipeline as { match: (f: MongoFilterExpr) => unknown }).match(
                MongoAndExpr.of(filterExprs)
              );
            }
            const plan = (pipeline as { count: (f: string) => { build: () => unknown } })
              .count("total")
              .build();
            const runtime = await rawClient.runtime();
            const rows = (await Promise.resolve(
              (
                runtime as unknown as {
                  query: (p: unknown) => PromiseLike<Array<{ total?: number }>>;
                }
              ).query(plan)
            )) as Array<{ total?: number }>;
            return Number(rows?.[0]?.total ?? 0);
          } catch {
            const rows = await target.select("id").all();
            return rows.length;
          }
        };
      }
      if (prop === "orderBy") {
        return function (spec: SortSpecInput) {
          return wrapCollection(target.orderBy(toSortSpec(spec)), collName, filters, selections);
        };
      }
      if (prop === "first") {
        return async function (filter?: Record<string, unknown>) {
          const query = filter && typeof filter === "object" ? target.where(filter) : target;
          return applySelections(await query.first(), selections);
        };
      }
      const val = Reflect.get(target, prop, receiver);
      if (typeof val === "function") {
        return function (...args: unknown[]) {
          const res = (val as (...a: unknown[]) => unknown).apply(target, args);
          if (res && typeof res === "object" && typeof (res as OrmCollectionTarget).where === "function") {
            return wrapCollection(res as OrmCollectionTarget, collName, filters, selections);
          }
          return res;
        };
      }
      return val;
    },
  });
}

const publicProxy = new Proxy(
  {} as Record<string, OrmCollectionTarget>,
  {
    get(_, prop: string) {
      const collName = modelToCollectionMap[prop] || prop.toLowerCase();
      const ormMap = rawClient.orm as unknown as Record<string, OrmCollectionTarget>;
      const coll = ormMap[collName];
      return wrapCollection(coll, collName);
    },
  }
);

const ormProxy = new Proxy(rawClient.orm as unknown as Record<string, unknown>, {
  get(target, prop: string, receiver) {
    if (prop === "public") {
      return publicProxy;
    }
    const collName = modelToCollectionMap[prop] || prop;
    const coll = Reflect.get(target, collName, receiver);
    if (coll && typeof coll === "object") {
      return wrapCollection(coll as OrmCollectionTarget, collName);
    }
    return Reflect.get(target, prop, receiver);
  },
});

export type DbClient = Omit<RawMongoClient, "orm"> & {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  orm: Record<string, any> & { public: Record<string, any> };
};

export const db: DbClient = new Proxy(rawClient as unknown as DbClient, {
  get(target, prop, receiver) {
    if (prop === "orm") {
      return ormProxy;
    }
    return Reflect.get(target, prop, receiver);
  },
});

export default db;
