'use client';

import SectionHeader from '@/components/shared/SectionHeader';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { useGetCategoriesQuery } from '@/redux/service/categories';
import Autoplay from 'embla-carousel-autoplay';
import { CategoryCard, CategoryCardSkeleton, getDisplayCategories } from './CategoryCard';

const ITEM = 'basis-1/3 pl-2.5 sm:basis-1/4 md:basis-1/5 md:pl-4 lg:basis-1/6 xl:basis-1/7';
const ARROW =
  'hidden h-9 w-9 border border-slate-200 bg-white text-slate-700 hover:border-brand hover:bg-white hover:text-brand disabled:hidden md:inline-flex';

const SliderCategories = () => {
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
        {isLoading ? (
          <div className="-ml-2.5 flex overflow-hidden md:-ml-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className={`shrink-0 ${ITEM}`}>
                <CategoryCardSkeleton />
              </div>
            ))}
          </div>
        ) : (
          <Carousel
            plugins={[Autoplay({ delay: 3500, stopOnInteraction: false, stopOnMouseEnter: true })]}
            opts={{ align: 'start', loop: true }}
            className="w-full"
          >
            <CarouselContent className="-ml-2.5 md:-ml-4">
              {categories.map((category) => (
                <CarouselItem key={category.id} className={ITEM}>
                  <CategoryCard category={category} />
                </CarouselItem>
              ))}
            </CarouselContent>

            <CarouselPrevious className={`${ARROW} -left-3`} />
            <CarouselNext className={`${ARROW} -right-3`} />
          </Carousel>
        )}
      </div>
    </section>
  );
};

export default SliderCategories;
