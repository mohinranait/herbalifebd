import { unstable_cache } from "next/cache";
import { cache } from "react";
import { db } from "@/prisma/db";
import { toPublicProduct } from "@/lib/private-fields";
import { TAG, commentsTag, productTag, questionsTag } from "@/lib/cache-tags";
import { acc } from "@prisma/orm-mongo/query-builder";
import { ObjectId } from "@prisma/orm-mongo/bson";
import { MongoAndExpr, MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";
import { ICategory } from "@/redux/service/categories/type";
import { IBrand } from "@/redux/service/brand/type";
import { ISlider } from "@/redux/service/sliders/type";
import { IFaq } from "@/redux/service/faqs/type";
import { ICompanyIntroduction, IWhyChooseUs } from "@/redux/service/site-content/type";
import {
  IProduct,
  IProductCategoryRef,
  IProductBrandRef,
} from "@/redux/service/products/type";
import { IAppSettings } from "@/models/app-setting";
import { IMetaPagination } from "@/types/common.type";
import { findCategory } from "./category-link";
import { sortCategories } from "./category-order";
import { computeEffectivePrice } from "./pricing";
import type { SavedSocialLogin } from "./social-login-keys";
import { sanitizeSettingsForPublic } from "./tracking-sanitize";

/* -------------------------------------------------------------------------- */
/*                                Types & Models                               */
/* -------------------------------------------------------------------------- */

export interface IStorefrontListResponse<T> {
  success: boolean;
  message?: string;
  data: T[];
  meta: IMetaPagination;
}

export interface ICategoryWithCount extends ICategory {
  totalProducts: number;
}

export interface ICategoryIndexItem {
  id: string;
  name: string;
  slug: string;
}

export interface IBrandIndexItem {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
}

export interface IBrandCategoryItem {
  id: string;
  name: string;
  logo?: string | null;
}

export interface IBrandsByCategoryResponse {
  success: boolean;
  data: IBrandCategoryItem[];
}

export interface IProductCommentUser {
  id: string;
  name: string;
}

export interface IProductCommentItem {
  id: string;
  comment: string;
  rating: number;
  isApproved: boolean;
  isFeature: boolean;
  productId: string;
  userId: IProductCommentUser | string;
  user?: IProductCommentUser | null;
  createdAt: string;
  updatedAt: string;
}

export interface IProductCommentsResponse {
  success: boolean;
  message: string;
  data: IProductCommentItem[];
}

export type ProductListParams = {
  type?: string;
  category?: string | null;
  search?: string | null;
  page?: number;
  limit?: number;
};

export type ProductFilterParams = {
  search?: string | null;
  category?: string | null;
  brand?: string | null;
  minPrice?: number | string | null;
  maxPrice?: number | string | null;
  minRating?: number | string | null;
  sort?: string | null;
  page?: number;
  limit?: number;
};

type QueryFieldExpr = {
  eq: (val: unknown) => unknown;
  asc: () => unknown;
  desc: () => unknown;
  contains: (value: unknown) => unknown;
  matches: (pattern: RegExp) => unknown;
  in: (values: unknown[]) => unknown;
  gt: (value: unknown) => unknown;
  gte: (value: unknown) => unknown;
  lt: (value: unknown) => unknown;
  lte: (value: unknown) => unknown;
  isNotNull: () => unknown;
  isNull: () => unknown;
  [key: string]: unknown;
};

type QueryFilterRecord = {
  $or: (...exprs: unknown[]) => unknown;
  $and: (...exprs: unknown[]) => unknown;
} & Record<string, QueryFieldExpr>;

type PrismaCollectionQuery = {
  where: (...args: unknown[]) => PrismaCollectionQuery;
  orderBy: (...args: unknown[]) => PrismaCollectionQuery;
  select: (...fields: string[]) => PrismaCollectionQuery;
  include: (...args: unknown[]) => PrismaCollectionQuery;
  offset: (count: number) => PrismaCollectionQuery;
  limit: (count: number) => PrismaCollectionQuery;
  count: () => Promise<number>;
  all: () => Promise<unknown[]>;
  first: () => Promise<unknown | null>;
};

interface CommentDbRow {
  id: string;
  comment: string;
  rating: number;
  isApproved: boolean;
  isFeature: boolean;
  productId: string;
  userId: string;
  user?: IProductCommentUser | null;
  createdAt: string;
  updatedAt: string;
}

type ProductCardDbRow = Omit<IProduct, "category" | "brand">;

/* -------------------------------------------------------------------------- */
/*                     Storefront data: one cached read layer                  */
/* -------------------------------------------------------------------------- */
// Everything the public pages show is read here, straight from the database
// (no HTTP hop to our own API) and kept in the Next.js data cache.
//
// Freshness: every write made through `db` clears the matching tags (see
// CACHE_RULES in src/prisma/db.ts), so admin changes show up on the
// next request. REVALIDATE_SECONDS is only a safety net for changes made
// outside the app (seed script, a database GUI).

const REVALIDATE_SECONDS = 300;

// Part of every cache key. Bump it whenever the shape of the cached data changes,
// so entries written by an older version of the code are never served.
const CACHE_VERSION = "v6";

/** Dates / ObjectIds to plain JSON, so a cache hit and a cache miss look the same. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));

function cached<A extends unknown[], R>(
  name: string,
  tags: string[] | ((...args: A) => string[]),
  fn: (...args: A) => Promise<R>
) {
  // unstable_cache = shared across requests; cache() = shared within one render
  return cache((...args: A) =>
    unstable_cache(fn, ["storefront", CACHE_VERSION, name], {
      tags: typeof tags === "function" ? tags(...args) : tags,
      revalidate: REVALIDATE_SECONDS,
    })(...args)
  );
}

/** A page should still render (with a fallback) when one read fails. Failures are never cached. */
export async function safe<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    console.error("Storefront data error:", error);
    return fallback;
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Settings                                   */
/* -------------------------------------------------------------------------- */

export const getSettings = cached("settings", [TAG.setting], async (): Promise<IAppSettings | null> => {
  const settings = await db.orm.public.AppSetting.first();
  return settings ? sanitizeSettingsForPublic(plain(settings as IAppSettings)) : null;
});

/** For src/lib/social-login-keys.ts. The secrets in it are sealed, in this cache too. */
export const getSavedSocialLogin = cached("social-login", [TAG.config], async (): Promise<SavedSocialLogin | null> => {
  const config = await db.orm.public.AppConfig.select("socialLogin").first();
  return plain((config?.socialLogin ?? null) as SavedSocialLogin | null);
});

/* -------------------------------------------------------------------------- */
/*                                 Categories                                  */
/* -------------------------------------------------------------------------- */

/** All active categories (by priority), each with the product count of its whole subtree. */
const getActiveCategories = cached(
  "categories",
  // In the header of every page: a saved product may change a count, but must not empty them all
  [TAG.categories, TAG.productsLater],
  async (): Promise<ICategoryWithCount[]> => {
    const runtime = await db.runtime();
    const categoryCountPlan = db.query
      .from("products")
      .match(
        MongoAndExpr.of([
          MongoFieldFilter.eq("status", true),
          MongoFieldFilter.eq("isDelete", false),
        ])
      )
      .group((p) => ({
        _id: p.categoryId,
        count: acc.count(),
      }))
      .build();

    const [rows, directCountRows] = await Promise.all([
      db.orm.public.Category.where({ isDelete: false, status: true })
        .orderBy((c: QueryFilterRecord) => c.createdAt.desc())
        .all() as Promise<ICategory[]>,
      Promise.resolve(runtime.query(categoryCountPlan)),
    ]);
    const categories = sortCategories(rows);

    const childrenOf = new Map<string, string[]>();
    for (const node of categories) {
      if (!node.parentId) continue;
      const parentId = String(node.parentId);
      childrenOf.set(parentId, [...(childrenOf.get(parentId) || []), String(node.id)]);
    }

    const directCount = new Map<string, number>();
    for (const row of directCountRows) {
      if (!row._id) continue;
      directCount.set(String(row._id), Number(row.count) || 0);
    }

    const countWithDescendants = (categoryId: string) => {
      let count = 0;
      const seen = new Set<string>();
      const queue = [categoryId];
      while (queue.length > 0) {
        const current = queue.shift()!;
        if (seen.has(current)) continue; // guards against a parent/child loop
        seen.add(current);
        count += directCount.get(current) || 0;
        queue.push(...(childrenOf.get(current) || []));
      }
      return count;
    };

    const withCount: ICategoryWithCount[] = categories.map((cat) => ({
      ...cat,
      totalProducts: countWithDescendants(String(cat.id)),
    }));

    return plain(withCount);
  }
);

/**
 * The categories the shop shows: the active ones with a product on sale in them or below them.
 * GET /api/admin/categories?hasProducts=true gives this same list.
 */
export async function getCategoryList(
  options: { page?: number; limit?: number } = {}
): Promise<IStorefrontListResponse<ICategoryWithCount>> {
  const all = (await getActiveCategories()).filter((category) => category.totalProducts > 0);
  const page = options.page || 1;
  const limit = options.limit || 10000;
  const data = all.slice((page - 1) * limit, page * limit);

  return {
    success: true,
    message: "Successfull",
    data,
    meta: { total: all.length, page, limit, totalPages: Math.ceil(all.length / limit) || 1 },
  };
}

/**
 * The category (its id, or its slug as in the links) plus every active sub-category below it (no
 * extra query). Nothing for a name that is not in use any more: the database only takes ids.
 */
async function getDescendantCategoryIds(category: string): Promise<string[]> {
  const all = await getActiveCategories();
  const categoryId = findCategory(all, category)?.id ?? category;
  if (!/^[a-f\d]{24}$/i.test(categoryId)) return [];

  const result: string[] = [];
  const seen = new Set<string>();
  const queue: string[] = [categoryId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (seen.has(current)) continue;
    seen.add(current);
    result.push(current);
    for (const cat of all) {
      if (cat.parentId && String(cat.parentId) === current) queue.push(String(cat.id));
    }
  }

  return result;
}

/* -------------------------------------------------------------------------- */
/*                              Sliders and brands                             */
/* -------------------------------------------------------------------------- */

/** Same shape as GET /api/admin/sliders?page=1&limit=10&isDelete=false&status=true. */
export const getSliderList = cached(
  "sliders",
  [TAG.sliders],
  async (limit: number = 10): Promise<IStorefrontListResponse<ISlider>> => {
    const sliders = (await db.orm.public.Slider.where({ status: true, isDelete: false })
      .orderBy([(s: QueryFilterRecord) => s.order.asc(), (s: QueryFilterRecord) => s.createdAt.desc()])
      .all()) as ISlider[];

    return {
      success: true,
      data: plain(sliders.slice(0, limit)),
      meta: { total: sliders.length, page: 1, limit, totalPages: Math.ceil(sliders.length / limit) || 1 },
    };
  }
);

/** Same shape as GET /api/admin/brands?page=1&limit=30&status=true&isDelete=false. */
export const getBrandList = cached(
  "brands",
  [TAG.brands],
  async (limit: number = 30): Promise<IStorefrontListResponse<IBrand>> => {
    const brands = (await db.orm.public.Brand.where({ status: true, isDelete: false })
      .orderBy((b: QueryFilterRecord) => b.createdAt.desc())
      .all()) as IBrand[];

    return {
      success: true,
      message: "Success",
      data: plain(brands.slice(0, limit)),
      meta: { total: brands.length, page: 1, limit, totalPages: Math.ceil(brands.length / limit) || 1 },
    };
  }
);

/* -------------------------------------------------------------------------- */
/*                         FAQs and the texts of the shop                      */
/* -------------------------------------------------------------------------- */

/** The questions switched on in Admin → FAQ, in the order set there. */
export const getFaqList = cached("faqs", [TAG.faqs], async (): Promise<Array<Pick<IFaq, "id" | "title" | "contents">>> => {
  const faqs = (await db.orm.public.Faq.where({ status: true })
    .orderBy([(f: QueryFilterRecord) => f.priority.asc(), (f: QueryFilterRecord) => f.createdAt.desc()])
    .all()) as IFaq[];

  return plain(faqs.map(({ id, title, contents }) => ({ id, title, contents })));
});

export interface IShopTexts {
  company: { title: string; heading: string; paragraphs: string[]; image: string; buttonText: string; buttonLink: string } | null;
  whyChooseUs: IWhyChooseUs | null;
}

/** The texts of Admin → Site Content. A part nobody has written yet is null, so it is not shown. */
export const getShopTexts = cached("shop-texts", [TAG.siteContent], async (): Promise<IShopTexts> => {
  const content = (await db.orm.public.SiteContent.first()) as {
    // The first version saved one description, and the image as a plain address
    companyIntroduction?: Partial<ICompanyIntroduction> & { description?: string; image?: { url?: string } | string };
    whyChooseUs?: Partial<IWhyChooseUs>;
  } | null;

  const company = content?.companyIntroduction;
  const paragraphs = [company?.description1 || company?.description, company?.description2].filter(
    (text): text is string => Boolean(text?.trim())
  );
  const image = company?.image as { url?: string } | string | undefined;
  const why = content?.whyChooseUs;

  return plain({
    company:
      paragraphs.length > 0
        ? {
            title: company?.title || "",
            heading: company?.heading || "",
            paragraphs,
            image: (typeof image === "string" ? image : image?.url) || "",
            buttonText: company?.buttonText || "",
            buttonLink: company?.buttonLink || "",
          }
        : null,
    whyChooseUs: why?.items?.length
      ? { title: why.title || "", heading: why.heading || "", items: why.items }
      : null,
  });
});

/* -------------------------------------------------------------------------- */
/*                                Product lists                                */
/* -------------------------------------------------------------------------- */

// What a product card needs. The long HTML description, the SEO fields and the
// cost price stay out of list responses: smaller queries, smaller pages.
const PRODUCT_CARD_FIELDS = [
  "id",
  "name",
  "slug",
  "videoUrl",
  "shortDescription",
  "thumbnail",
  "gallery",
  "price",
  "discountPrice",
  "discountParcent",
  "productType",
  "selectedAttributes",
  "categoryId",
  "brandId",
  "stock",
  "trackStock",
  "weight",
  "isFreeShipping",
  "ratingsAverage",
  "totalReviews",
  "tags",
  "isFeatured",
  "totalSold",
  "isDelete",
  "status",
  "createdAt",
  "updatedAt",
] as const;

const activeProducts = (): PrismaCollectionQuery =>
  db.orm.public.Product.where({ status: true, isDelete: false });

// Category and brand names for the cards come from two tiny cached lookups
// instead of being joined onto every product row: the joined documents (with
// their descriptions and banners) were about half of every list response.
const getCategoryIndex = cached("category-index", [TAG.categories], async (): Promise<ICategoryIndexItem[]> => {
  const rows = (await db.orm.public.Category.select("id", "name", "slug").all()) as ICategoryIndexItem[];
  return plain(rows);
});

const getBrandIndex = cached("brand-index", [TAG.brands], async (): Promise<IBrandIndexItem[]> => {
  const rows = (await db.orm.public.Brand.select("id", "name", "slug", "logo").all()) as IBrandIndexItem[];
  return plain(rows);
});

/** The same shape as `.include("category").include("brand")` would give. */
export async function withCategoryAndBrand<T extends { categoryId?: string | null; brandId?: string | null }>(
  query: Promise<T[]>
): Promise<Array<T & { category: IProductCategoryRef | null; brand: IProductBrandRef | null }>> {
  const [products, categories, brands] = await Promise.all([query, getCategoryIndex(), getBrandIndex()]);

  const categoryById = new Map<string, IProductCategoryRef>(
    categories.map((c) => [String(c.id), c])
  );
  const brandById = new Map<string, IProductBrandRef>(
    brands.map((b) => [String(b.id), b])
  );

  return products.map((product) => ({
    ...product,
    category: categoryById.get(String(product.categoryId)) ?? null,
    brand: brandById.get(String(product.brandId)) ?? null,
  }));
}

/** One light query for the products (+ variations), names attached from the cached lookups. */
async function loadCards(query: PrismaCollectionQuery, page: number, limit: number): Promise<IProduct[]> {
  const rows = await withCategoryAndBrand(
    query
      .select(...PRODUCT_CARD_FIELDS)
      .include("variations", (v: PrismaCollectionQuery) => v.all())
      .offset((page - 1) * limit)
      .limit(limit)
      .all() as Promise<ProductCardDbRow[]>
  );
  return plain(rows.map((row) => toPublicProduct(row)));
}

/* -------------------------------------------------------------------------- */
/*                                Product search                               */
/* -------------------------------------------------------------------------- */

/**
 * Each word of a search as a regular expression. The letters য়, ড় and ঢ় can be typed as one
 * character or as two that look the same: both are found.
 */
function searchWords(search: string): string[] {
  const words = search.slice(0, 100).toLowerCase().normalize("NFC").split(/\s+/).filter(Boolean);
  const oneCharacter: Record<string, string> = { "\u09AF": "\u09DF", "\u09A1": "\u09DC", "\u09A2": "\u09DD" };
  return [...new Set(words)].slice(0, 6).map((word) =>
    word
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/([\u09AF\u09A1\u09A2])\u09BC/g, (two, letter) => `(?:${two}|${oneCharacter[letter]})`)
  );
}

const countWordsIn = (text: string | null | undefined, words: string[]) =>
  words.filter((word) => new RegExp(word, "i").test(text || "")).length;

/**
 * The products in which every word of the search is found somewhere: in the name, the
 * descriptions, the tags, or the name of the category or the brand.
 */
async function searchFilter(words: string[]) {
  const [categories, brands] = await Promise.all([getCategoryIndex(), getBrandIndex()]);

  const perWord = await Promise.all(
    words.map(async (word) => {
      const named = categories.filter((c) => countWordsIn(c.name, [word]) > 0);
      const withChildren = await Promise.all(named.map((c) => getDescendantCategoryIds(String(c.id))));
      return {
        word: new RegExp(word, "i"),
        // The description is HTML: a word inside a tag ("strong", an image address) does not count
        inHtml: new RegExp(`${word}(?![^<>]*>)`, "i"),
        categoryIds: withChildren.flat(),
        brandIds: brands.filter((b) => countWordsIn(b.name, [word]) > 0).map((b) => String(b.id)),
      };
    })
  );

  return (p: QueryFilterRecord) =>
    p.$and(
      ...perWord.map(({ word, inHtml, categoryIds, brandIds }) =>
        p.$or(
          p.name.matches(word),
          p.shortDescription.matches(word),
          p.tags.matches(word),
          p.description.matches(inHtml),
          ...(categoryIds.length > 0 ? [p.categoryId.in(categoryIds)] : []),
          ...(brandIds.length > 0 ? [p.brandId.in(brandIds)] : [])
        )
      )
    );
}

/** The products with a variation whose SKU contains the search. */
async function productIdsBySku(search: string): Promise<string[]> {
  const rows = (await db.orm.public.ProductVariation.where((v: QueryFilterRecord) => v.sku.contains(search))
    .select("productId")
    .all()) as Array<{ productId: string }>;
  return [...new Set(rows.map((row) => String(row.productId)))];
}

/** The products with a discount. That of a variant product is on its variations. */
async function offerFilter() {
  const discounted = (await db.orm.public.ProductVariation
    .where((v: QueryFilterRecord) => v.$or(v.offerPriceFixed.gt(0), v.offerPriceParcent.gt(0)))
    .select("productId")
    .all()) as Array<{ productId: string }>;
  const variantIds = [...new Set(discounted.map((v) => String(v.productId)))];

  return (p: QueryFilterRecord) =>
    p.$or(
      p.discountPrice.gt(0),
      p.discountParcent.gt(0),
      ...(variantIds.length > 0 ? [p.$and(p.productType.eq("variant"), p.id.in(variantIds))] : [])
    );
}

/** Whether the flash sale page has a product to show: the menus link to it only then. */
export const hasOffers = cached(
  "has-offers",
  // In the header of every page, like the categories
  [TAG.productsLater],
  async (): Promise<boolean> => Boolean(await activeProducts().where(await offerFilter()).select("id").first())
);

async function queryProductList(key: string): Promise<IStorefrontListResponse<IProduct>> {
  const params: ProductListParams = JSON.parse(key);
  const page = params.page || 1;
  const limit = params.limit || 10;
  const type = (params.type || "latest").toLowerCase();

  let query: PrismaCollectionQuery = activeProducts();

  if (params.search) {
    query = query.where(await searchFilter(searchWords(params.search)));
  }

  const newest = (p: QueryFilterRecord) => p.createdAt.desc();

  switch (type) {
    case "featured":
      query = query.where({ isFeatured: true }).orderBy(newest);
      break;
    case "toprated":
      query = query.orderBy([(p: QueryFilterRecord) => p.ratingsAverage.desc(), newest]);
      break;
    case "bestselling":
      query = query.orderBy([(p: QueryFilterRecord) => p.totalSold.desc(), newest]);
      break;
    case "freeshipping":
      query = query.where({ isFreeShipping: true }).orderBy(newest);
      break;
    case "offer":
    case "discount":
      query = query.where(await offerFilter()).orderBy(newest);
      break;
    default:
      query = query.orderBy(newest);
      break;
  }

  const [products, total] = await Promise.all([
    loadCards(query, page, limit),
    query.count(),
  ]);

  return {
    success: true,
    data: products,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
  };
}

const cachedProductList = cached(
  "product-list",
  [TAG.products, TAG.categories, TAG.brands],
  queryProductList
);

// Part of every product page, so it may be one visit behind (see TAG.productsLater).
// The sub-categories are looked up by the caller: inside a cached function nothing else
// comes from the cache, and it would cost two more trips to the database.
const cachedRelatedProducts = cached(
  "related-products",
  [TAG.productsLater, TAG.categories, TAG.brands],
  async (categoryIds: string, page: number, limit: number): Promise<IStorefrontListResponse<IProduct>> => {
    let query = activeProducts();
    if (categoryIds) {
      query = query.where((p: QueryFilterRecord) => p.categoryId.in(categoryIds.split(",")));
    }

    const [products, total] = await Promise.all([
      loadCards(query.orderBy((p: QueryFilterRecord) => p.createdAt.desc()), page, limit),
      query.count(),
    ]);

    return {
      success: true,
      data: products,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }
);

/** Same shape as GET /api/client/products. */
export async function getProductList(params: ProductListParams): Promise<IStorefrontListResponse<IProduct>> {
  if (params.type?.toLowerCase() === "related" && !params.search?.trim()) {
    const categoryIds = params.category ? await getDescendantCategoryIds(params.category) : [];
    // One string: the page and its related section then share a single read
    return cachedRelatedProducts(categoryIds.join(","), params.page || 1, params.limit || 10);
  }

  const key = JSON.stringify({
    type: (params.type || "latest").toLowerCase(),
    category: params.category || null,
    search: params.search?.trim() || null,
    page: params.page || 1,
    limit: params.limit || 10,
  });
  // Free-text searches are not cached: the key space is unbounded
  return params.search?.trim() ? queryProductList(key) : cachedProductList(key);
}

/* -------------------------------------------------------------------------- */
/*                              Shop filter results                            */
/* -------------------------------------------------------------------------- */

const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function getEffectiveProductPrice(product: IProduct): number {
  if (product.productType === "variant" && Array.isArray(product.variations) && product.variations.length > 0) {
    const prices = product.variations.map(
      (v) => computeEffectivePrice(v.price, v.offerPriceFixed, v.offerPriceParcent).finalPrice
    );
    return Math.min(...prices);
  }
  return computeEffectivePrice(product.price, product.discountPrice, product.discountParcent).finalPrice;
}

async function queryProductFilters(key: string): Promise<IStorefrontListResponse<IProduct>> {
  const params = JSON.parse(key) as {
    search: string | null;
    category: string | null;
    brands: string[];
    minPrice: number | null;
    maxPrice: number | null;
    minRating: number | null;
    sort: string;
    page: number;
    limit: number;
  };

  let query: PrismaCollectionQuery = activeProducts();

  if (params.category) {
    const categoryIds = await getDescendantCategoryIds(params.category);
    query = query.where((p: QueryFilterRecord) => p.categoryId.in(categoryIds));
  }
  if (params.brands.length > 0) {
    query = query.where((p: QueryFilterRecord) => p.brandId.in(params.brands));
  }
  if (params.minRating !== null) {
    query = query.where((p: QueryFilterRecord) => p.ratingsAverage.gte(params.minRating));
  }

  const needsPriceEvaluation =
    params.minPrice !== null ||
    params.maxPrice !== null ||
    params.sort === "price_asc" ||
    params.sort === "price_desc";

  // Prices, and how well a product fits the search, cannot be sorted by the database: they are
  // worked out on a light version of every match, and only the products of this page are
  // loaded in full
  if (needsPriceEvaluation || params.search) {
    type Candidate = {
      id: string;
      name?: string | null;
      isFeatured?: boolean | null;
      price?: number | null;
      discountPrice?: number | null;
      discountParcent?: number | null;
      effectivePrice?: number | null;
      productType?: string;
      ratingsAverage?: number | null;
      totalSold?: number | null;
      variations?: Array<{ price?: number | null; offerPriceFixed?: number | null; offerPriceParcent?: number | null }>;
    };
    const loadCandidates = (matches: PrismaCollectionQuery) => {
      const light = matches
        .select("id", "name", "isFeatured", "price", "discountPrice", "discountParcent", "effectivePrice", "productType", "ratingsAverage", "totalSold", "createdAt")
        .orderBy((p: QueryFilterRecord) => p.createdAt.desc());
      return (
        needsPriceEvaluation ? light.include("variations", (v: PrismaCollectionQuery) => v.all()) : light
      ).all() as Promise<Candidate[]>;
    };

    const words = params.search ? searchWords(params.search) : [];
    let candidates: Candidate[];
    let skuIds = new Set<string>();
    if (params.search) {
      const inText = await searchFilter(words);
      const [found, bySku] = await Promise.all([loadCandidates(query.where(inText)), productIdsBySku(params.search)]);
      candidates = found;
      skuIds = new Set(bySku);
      const known = new Set(found.map((row) => String(row.id)));
      if (bySku.some((id) => !known.has(id))) {
        candidates = await loadCandidates(query.where((p: QueryFilterRecord) => p.$or(inText(p), p.id.in(bySku))));
      }
    } else {
      candidates = await loadCandidates(query);
    }

    const matched: Array<{ id: string; effectivePrice: number; ratingsAverage: number; totalSold: number; fit: number }> = [];
    for (const row of candidates) {
      const effectivePrice = !needsPriceEvaluation
        ? 0
        : row.effectivePrice !== null && row.effectivePrice !== undefined
          ? Number(row.effectivePrice)
          : getEffectiveProductPrice(row as IProduct);
      if (params.minPrice !== null && effectivePrice < params.minPrice) continue;
      if (params.maxPrice !== null && effectivePrice > params.maxPrice) continue;
      matched.push({
        id: String(row.id),
        effectivePrice,
        ratingsAverage: Number(row.ratingsAverage) || 0,
        totalSold: Number(row.totalSold) || 0,
        // The SKU first, then the most words in the name; a featured product before its equals
        fit: (skuIds.has(String(row.id)) ? 100 : countWordsIn(row.name, words) * 2) + (row.isFeatured ? 1 : 0),
      });
    }

    if (params.sort === "price_asc") {
      matched.sort((a, b) => a.effectivePrice - b.effectivePrice);
    } else if (params.sort === "price_desc") {
      matched.sort((a, b) => b.effectivePrice - a.effectivePrice);
    } else if (params.sort === "rating") {
      matched.sort((a, b) => b.ratingsAverage - a.ratingsAverage);
    } else if (params.sort === "bestselling") {
      matched.sort((a, b) => b.totalSold - a.totalSold);
    } else if (params.sort !== "newest") {
      matched.sort((a, b) => b.fit - a.fit);
    }

    const total = matched.length;
    const offset = (params.page - 1) * params.limit;
    const pageIds = matched.slice(offset, offset + params.limit).map((m) => m.id);

    let products: IProduct[] = [];
    if (pageIds.length > 0) {
      const pageCards = await loadCards(
        activeProducts().where((p: QueryFilterRecord) => p.id.in(pageIds)),
        1,
        pageIds.length
      );
      const byId = new Map(pageCards.map((p) => [String(p.id), p]));
      products = pageIds.map((pid) => byId.get(pid)).filter((p): p is IProduct => Boolean(p));
    }

    return {
      success: true,
      data: products,
      meta: {
        total,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(total / params.limit) || 1,
      },
    };
  }

  let ordered = query;
  switch (params.sort) {
    case "rating":
      // Most products have the same rating: without a second order the pages would overlap
      ordered = ordered.orderBy([
        (p: QueryFilterRecord) => p.ratingsAverage.desc(),
        (p: QueryFilterRecord) => p.createdAt.desc(),
      ]);
      break;
    case "newest":
      ordered = ordered.orderBy((p: QueryFilterRecord) => p.createdAt.desc());
      break;
    case "bestselling":
      ordered = ordered.orderBy([
        (p: QueryFilterRecord) => p.totalSold.desc(),
        (p: QueryFilterRecord) => p.createdAt.desc(),
      ]);
      break;
    default:
      ordered = ordered.orderBy([
        (p: QueryFilterRecord) => p.isFeatured.desc(),
        (p: QueryFilterRecord) => p.createdAt.desc(),
      ]);
      break;
  }

  // The count and the page are independent: run them side by side, not one after the other
  const [total, products] = await Promise.all([
    query.count(),
    loadCards(ordered, params.page, params.limit),
  ]);

  return {
    success: true,
    data: products,
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit) || 1,
    },
  };
}

const cachedProductFilters = cached(
  "product-filters",
  [TAG.products, TAG.categories, TAG.brands],
  queryProductFilters
);

/** Same shape as GET /api/client/products/filters. */
export function getProductFilters(params: ProductFilterParams): Promise<IStorefrontListResponse<IProduct>> {
  const search = params.search?.trim() || null;
  const key = JSON.stringify({
    search,
    category: params.category || null,
    brands: params.brand
      ? params.brand.split(",").map((b) => b.trim()).filter(Boolean).sort()
      : [],
    minPrice: toNumber(params.minPrice),
    maxPrice: toNumber(params.maxPrice),
    minRating: toNumber(params.minRating),
    sort: params.sort || "default",
    page: params.page || 1,
    limit: params.limit || 20,
  });
  return search ? queryProductFilters(key) : cachedProductFilters(key);
}

/** Same shape as GET /api/client/products/brands-by-category. */
export const getBrandsByCategory = cached(
  "brands-by-category",
  [TAG.products, TAG.brands, TAG.categories],
  async (category: string | null = null): Promise<IBrandsByCategoryResponse> => {
    const runtime = await db.runtime();
    const matchFilters: Array<ReturnType<typeof MongoFieldFilter.eq>> = [
      MongoFieldFilter.eq("status", true),
      MongoFieldFilter.eq("isDelete", false),
      MongoFieldFilter.isNotNull("brandId") as unknown as ReturnType<typeof MongoFieldFilter.eq>,
    ];

    if (category) {
      const categoryIds = await getDescendantCategoryIds(category);
      const objIds = categoryIds.map((cid) =>
        /^[a-f\d]{24}$/i.test(cid) ? new ObjectId(cid) : cid
      );
      matchFilters.push(
        MongoFieldFilter.in(
          "categoryId",
          objIds as unknown as Parameters<typeof MongoFieldFilter.in>[1]
        )
      );
    }

    const plan = db.query
      .from("products")
      .match(MongoAndExpr.of(matchFilters))
      .group((p) => ({
        _id: p.brandId,
      }))
      .build();

    const distinctBrandRows = (await runtime.query(plan)) as Array<{ _id?: unknown }>;
    const brandIds = distinctBrandRows
      .map((r) => (r._id ? String(r._id) : ""))
      .filter(Boolean);

    if (brandIds.length === 0) {
      return { success: true, data: [] };
    }

    const matchedBrands = (await db.orm.public.Brand
      .where({ status: true, isDelete: false })
      .where((b: QueryFilterRecord) => b.id.in(brandIds))
      .select("id", "name", "logo")
      .all()) as IBrandCategoryItem[];

    const brands = matchedBrands.sort((a, b) => a.name.localeCompare(b.name));
    return { success: true, data: plain(brands) };
  }
);

/* -------------------------------------------------------------------------- */
/*                               Product details                               */
/* -------------------------------------------------------------------------- */

/** The full product (description, SEO, variations), or null when it is not for sale (inactive, in the trash). */
export const getProductBySlug = cached(
  "product-by-slug",
  (slug) => [productTag(slug), TAG.productsLater, TAG.categories, TAG.brands],
  async (slug: string): Promise<IProduct | null> => {
    const product = (await activeProducts()
      .where({ slug })
      .include("category", (c: PrismaCollectionQuery) => c.select("id", "name", "slug"))
      .include("brand", (b: PrismaCollectionQuery) => b.select("id", "name", "slug"))
      .include("variations", (v: PrismaCollectionQuery) => v.all())
      .first()) as IProduct | null;

    return product ? plain(toPublicProduct(product)) : null;
  }
);

/** The address and the pictures of every product on sale, for the sitemap. */
export const getProductPages = cached(
  "product-pages",
  [TAG.productsLater],
  async (): Promise<Array<{ slug: string; updatedAt: string; images: string[] }>> => {
    const rows = (await activeProducts()
      .select("slug", "updatedAt", "gallery")
      .orderBy((p: QueryFilterRecord) => p.createdAt.desc())
      .all()) as Array<{ slug: string; updatedAt: string; gallery?: string[] | null }>;
    return plain(rows.map(({ slug, updatedAt, gallery }) => ({ slug, updatedAt, images: gallery ?? [] })));
  }
);

/** Approved reviews of a product. Same shape as GET /api/comments/:productId?accessMode=public. */
export const getProductComments = cached(
  "product-comments",
  (productId) => [commentsTag(productId), TAG.comments],
  async (productId: string): Promise<IProductCommentsResponse> => {
    const comments = (await db.orm.public.Comment.where({ productId, isApproved: true })
      .include("user", (u: PrismaCollectionQuery) => u.select("id", "name"))
      .orderBy((c: QueryFilterRecord) => c.createdAt.desc())
      .limit(100)
      .all()) as CommentDbRow[];

    const formatted: IProductCommentItem[] = comments.map((c) => ({
      ...c,
      userId: c.user ? c.user : c.userId,
    }));

    return { success: true, message: "Successfully", data: plain(formatted) };
  }
);

export interface IProductQuestionsResponse {
  success: boolean;
  data: Array<{
    id: string;
    productId: string;
    userName: string;
    question: string;
    answer?: string | null;
    answeredAt?: string | null;
    isPublished?: boolean | null;
    createdAt?: string;
  }>;
}

/** Published questions about a product. Same shape as GET /api/client/questions?productId=. */
export const getProductQuestions = cached(
  "product-questions",
  (productId) => [questionsTag(productId), TAG.questions],
  async (productId: string): Promise<IProductQuestionsResponse> => {
    // Everyone can read this: the phone number of who asked stays out
    const questions = (await db.orm.public.ProductQuestion.where({ productId, isPublished: true })
      .select("id", "productId", "userName", "question", "answer", "answeredAt", "isPublished", "createdAt")
      .orderBy((q: QueryFilterRecord) => q.createdAt.desc())
      .limit(50)
      .all()) as IProductQuestionsResponse["data"];

    return { success: true, data: plain(questions) };
  }
);
