import SectionHeader from '@/components/shared/SectionHeader';
import { getProductList, safe } from '@/lib/storefront-data';
import ProductList from './ProductList';
import { HOME_PRODUCT_LISTS } from './home-queries';

/** The products with a discount; nothing while there are none. */
const OfferProducts = async () => {
  const result = await safe(getProductList(HOME_PRODUCT_LISTS.offers), null);
  if (!result?.data.length) return null;

  return (
    <section className="py-4 md:py-6">
      <SectionHeader
        title="হট অফার"
        titleKey="offer-products-title"
        icon="🎁"
        seeAllLink="/offers"
        seeAllText="সবগুলো দেখুন"
        seeAllKey="see-all-text"
      />
      <ProductList products={result.data} />
    </section>
  );
};

export default OfferProducts;
