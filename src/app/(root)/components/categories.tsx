'use client';

import SectionHeader from '@/components/shared/SectionHeader';
import { useGetCategoriesQuery } from '@/redux/service/categories';
import { CategoryCard, CategoryCardSkeleton, getDisplayCategories } from './CategoryCard';

const GRID = 'grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:gap-4 lg:grid-cols-6';

const Categories = () => {
  const { data, isLoading } = useGetCategoriesQuery('page=1&limit=20&isDelete=false&status=true&hasProducts=true');
  const categories = getDisplayCategories(data?.data);

  if (!isLoading && categories.length === 0) {
    return null;
  }

  return (
    <section className="py-4 md:py-6">
      <SectionHeader
        title="জনপ্রিয় ক্যাটাগরি"
        titleKey="popular-categories-title"
        seeAllLink="/categories"
      />

      <div className="container mx-auto px-2 md:px-4">
        <div className={GRID}>
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => <CategoryCardSkeleton key={i} />)
            : categories
                .slice(0, 12)
                .map((category) => <CategoryCard key={category.id} category={category} />)}
        </div>
      </div>
    </section>
  );
};

export default Categories;
