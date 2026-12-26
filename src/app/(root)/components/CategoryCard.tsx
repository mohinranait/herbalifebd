import { PRODUCT_IMG } from '@/lib/default-import';
import { ICategory } from '@/redux/service/categories/type';
import Image from 'next/image';
import Link from 'next/link';
import { categoryHref } from '@/lib/category-link';

/** Categories with a picture; all of them when none has one. */
export const getDisplayCategories = (categories: ICategory[] = []) => {
  const withThumbnail = categories.filter((category) => category.thumbnail);
  return withThumbnail.length > 0 ? withThumbnail : categories;
};

export const CategoryCard = ({ category }: { category: ICategory }) => (
  <Link
    href={categoryHref(category)}
    className="group/category flex h-full flex-col rounded-xl border border-slate-200 bg-white p-2 transition-colors duration-300 hover:border-brand"
  >
    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-50">
      <Image
        src={category.thumbnail || `/${PRODUCT_IMG}`}
        alt={category.name}
        fill
        sizes="(min-width: 1024px) 180px, (min-width: 640px) 25vw, 33vw"
        className="object-cover transition-transform duration-300 group-hover/category:scale-105"
      />
    </div>
    <div className="flex flex-1 flex-col items-center justify-center px-0.5 pt-2 pb-1 text-center">
      <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800 transition-colors group-hover/category:text-brand md:text-sm">
        {category.name}
      </h3>
      {category.totalProducts > 0 && (
        <span className="mt-0.5 text-[11px] text-slate-500 md:text-xs">
          {category.totalProducts} টি পণ্য
        </span>
      )}
    </div>
  </Link>
);

export const CategoryCardSkeleton = () => (
  <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-2">
    <div className="aspect-square w-full rounded-lg bg-slate-100" />
    <div className="mx-auto mt-3 mb-2 h-4 w-3/4 rounded bg-slate-100" />
  </div>
);
