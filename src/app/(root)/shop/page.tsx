import React, { Suspense } from 'react';
import { ShopContent } from './components/ShopContent';
import { sortForType } from './sort';
import QueryHydrator from '@/providers/QueryHydrator';
import { categoryHref, findCategory } from '@/lib/category-link';
import { breadcrumbJsonLd } from '@/lib/json-ld';
import { pageMetadata } from '@/lib/page-metadata';
import { getBrandsByCategory, getCategoryList, getProductFilters, safe } from '@/lib/storefront-data';
import { IProductFilterParams } from '@/redux/client/products/type';
import type { Metadata } from 'next';

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) || '';

/** Null when the database did not answer: then nobody knows whether a category exists. */
const shopCategories = async () => (await safe(getCategoryList(), null))?.data ?? null;

/**
 * Every category is a page of its own for Google. The same list in another order or with a
 * brand chosen is not: its canonical address leaves those out.
 */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const search = first(params.search).trim();
  const param = first(params.category);
  const categories = await shopCategories();
  const category = findCategory(categories ?? [], param);

  const metadata = await pageMetadata(
    category
      ? {
          path: categoryHref(category),
          title: `${category.name} Price in Bangladesh`,
          description: `${category.name} এর দাম দেখুন ও অনলাইনে অর্ডার করুন, সারা বাংলাদেশে হোম ডেলিভারি। ${category.description || ''}`.trim(),
          image: category.banner || category.thumbnail,
        }
      : {
          path: param && !categories ? `/shop?category=${encodeURIComponent(param)}` : '/shop',
          title: search ? `সার্চ: ${search.slice(0, 60)}` : 'সকল প্রডাক্ট',
          description: 'আমাদের সব পণ্য এক জায়গায়। দাম দেখুন, পছন্দ করুন এবং অনলাইনে অর্ডার করুন, সারা বাংলাদেশে হোম ডেলিভারি।',
        }
  );

  // Search results, and a category that is gone, have no place in Google
  return search || (param && categories && !category) ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

const ShopPage = async ({ searchParams }: Props) => {
  const params = await searchParams;
  const categories = (await shopCategories()) ?? [];
  const current = findCategory(categories, first(params.category));
  const category = current?.id || first(params.category);
  const search = first(params.search);
  const brand = first(params.brand);

  // Exactly the first query ShopContent makes for this URL, so its products and
  // brands are already in the page instead of being fetched after it loads.
  const filterArg: IProductFilterParams = { sort: sortForType(first(params.type)), limit: 20 };
  if (category) filterArg.category = category;
  if (search) filterArg.search = search;
  if (brand) filterArg.brand = brand;

  const [products, brands] = await Promise.all([
    safe(getProductFilters({ ...filterArg, page: 1 }), null),
    safe(getBrandsByCategory(category || null), null),
  ]);

  const crumbs: { name: string; path: string }[] = [];
  for (let step = current; step && crumbs.length < 5; ) {
    crumbs.unshift({ name: step.name, path: categoryHref(step) });
    const parentId = step.parentId;
    step = parentId ? categories.find((item) => item.id === parentId) : undefined;
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd([{ name: 'শপ', path: '/shop' }, ...crumbs]) }}
      />
      <QueryHydrator
        entries={[
          {
            endpointName: 'getShopProducts',
            arg: filterArg,
            value: products && { pages: [products], pageParams: [1] },
          },
          { endpointName: 'getBrandsByCategory', arg: category || undefined, value: brands },
        ]}
      />
      <Suspense fallback={<div>Loading...</div>}>
        <ShopContent />
      </Suspense>
    </>
  );
};

export default ShopPage;
