import HeroSection from './components/hero-area';
import SliderCategories from './components/SliderCategories';
import Categories from './components/categories';
import SectionHeader from '@/components/shared/SectionHeader';
import TopSelling from './components/TopSelling';
import NewProducts from './components/NewProducts';
import OfferProducts from './components/OfferProducts';
import FeatureProducts from './components/FeatureProducts';
import AllProducts from './components/AllProducts';
import BrandsSection from './components/BrandsSection';
import WhyChooseUs from './components/WhyChooseUs';
import { getAppSetting } from '@/lib/get-app-setting';
import { BASE_URL } from '@/lib/envSecret';
import { shopJsonLd } from '@/lib/json-ld';
import { shopContact } from '@/lib/shop-contact';
import { Suspense } from 'react';
import ProductsSkeleton from './components/ProductsSkeleton';
import HorizontalProductsSkeleton from './components/HorizontalProductsSkeleton';
import QueryHydrator from '@/providers/QueryHydrator';
import {
  getBrandList,
  getCategoryList,
  getProductList,
  getSliderList,
  safe,
} from '@/lib/storefront-data';
import { HOME_PRODUCT_LISTS } from './components/home-queries';

// Rendered per request from cached data: no database is needed at build time
export const dynamic = 'force-dynamic';

// Title and description come from the layout: they are those of the shop
export const generateMetadata = () => ({ alternates: { canonical: BASE_URL } });

const HomePage = async () => {
  // Start the product lists now, so they load side by side with everything else
  // (the sections below pick up these same promises).
  for (const params of Object.values(HOME_PRODUCT_LISTS)) {
    void getProductList(params).catch(() => null);
  }

  const [appSetting, sliders, categories, brands] = await Promise.all([
    getAppSetting(),
    safe(getSliderList(10), null),
    safe(getCategoryList({ page: 1, limit: 20 }), null),
    safe(getBrandList(30), null),
  ]);
  const enableCategory = appSetting?.layouts?.categorySection || 1;
  // The switches of Admin → Settings → Features; a section is on until it is switched off
  const features = appSetting?.features;

  return (
    <div className="bg-[#f8fafc] min-h-screen  space-y-4 md:space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: shopJsonLd(appSetting) }} />
      {/* The page starts with pictures: this is its title for Google and for screen readers */}
      <h1 className="sr-only">{appSetting?.metaTitle || shopContact(appSetting).name}</h1>

      {/* Slider, categories and brands arrive inside the HTML: no loading state */}
      <QueryHydrator
        entries={[
          { endpointName: 'getSliders', arg: 'page=1&limit=10&isDelete=false&status=true', value: sliders },
          { endpointName: 'getCategories', arg: 'page=1&limit=20&isDelete=false&status=true&hasProducts=true', value: categories },
          { endpointName: 'getBrands', arg: 'page=1&limit=30&status=true&isDelete=false', value: brands },
        ]}
      />

      {/* 1. Hero / Slider Section */}
      <HeroSection />

      {/* 2. জনপ্রিয় ক্যাটাগরি Section */}
      {enableCategory === 1 ? <SliderCategories /> : <Categories />}

      {/* 3. বেস্ট সেলিং প্রডাক্ট Section */}
      {features?.bestSelling !== false && <section className="py-4 md:py-6">
        <SectionHeader
          title="বেস্ট সেলিং প্রডাক্ট"
          titleKey="best-selling-title"
          icon="🔥"
          seeAllLink="/shop?type=bestselling"
          seeAllText="সবগুলো দেখুন"
          seeAllKey="see-all-text"
        />
        <Suspense fallback={<ProductsSkeleton />}>
          <TopSelling />
        </Suspense>
      </section>}

      {/* 4. শপে নতুন এসেছে Section */}
      {features?.latestSection !== false && <section className="py-4 md:py-6">
        <SectionHeader
          title="শপে নতুন এসেছে"
          titleKey="shop-new-asca"
          seeAllLink="/shop?type=new"
          seeAllText="সবগুলো দেখুন"
          seeAllKey="see-all-text"
        />
        <Suspense fallback={<HorizontalProductsSkeleton />}>
          <NewProducts />
        </Suspense>
      </section>}

      {/* Offers and featured products: only while there are some */}
      {features?.offerSection !== false && <Suspense><OfferProducts /></Suspense>}
      {features?.featureSection !== false && <Suspense><FeatureProducts /></Suspense>}

      {/* 5. সকল প্রডাক্ট Section */}
      <section className="py-4 md:py-6">
        <SectionHeader
          title="সকল প্রডাক্ট"
          titleKey="all-products-title"
          icon="📦"
          seeAllLink="/shop"
          seeAllText="সবগুলো দেখুন"
          seeAllKey="see-all-text"
        />
        <Suspense fallback={<ProductsSkeleton />}>
          <AllProducts />
        </Suspense>
      </section>

      {/* 6. ব্র্যান্ড সমূহ Section */}
      <BrandsSection />

      {/* 7. "Why choose us" of Admin → Site Content; the questions and the company have pages of their own */}
      {features?.whyChooseUs !== false && <Suspense><WhyChooseUs /></Suspense>}
    </div>
  );
};

export default HomePage;
