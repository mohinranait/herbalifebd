import SectionHeader from "@/components/shared/SectionHeader";
import { getProductList, safe } from "@/lib/storefront-data";
import ProductList from "./ProductList";
import { HOME_PRODUCT_LISTS } from "./home-queries";

/** The products marked "Featured" in the admin panel; nothing while there are none. */
const FeatureProducts = async () => {
  const result = await safe(getProductList(HOME_PRODUCT_LISTS.featured), null);
  if (!result?.data.length) return null;

  return (
    <section className="py-4 md:py-6">
      <SectionHeader
        title="ফিচার্ড প্রডাক্ট"
        titleKey="featured-products-title"
        icon="⭐"
        seeAllLink="/shop?type=featured"
        seeAllText="সবগুলো দেখুন"
        seeAllKey="see-all-text"
      />
      <ProductList products={result.data} />
    </section>
  );
};

export default FeatureProducts;
