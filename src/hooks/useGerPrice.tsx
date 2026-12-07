import { CURRENCY } from "@/lib/envSecret";
import { computeEffectivePrice } from "@/lib/pricing";
import { IProduct } from "@/redux/service/products/type";

// calculate price for single product
export const getSingleProductPrice = (product: IProduct) => {
  const { productType, price, discountPrice, discountParcent } = product;

  if (productType === "single") {
    const computed = computeEffectivePrice(price, discountPrice, discountParcent);
    return { finalPrice: computed.finalPrice, price: computed.originalPrice };
  }
}



// calculate price range for variant product
export const getPriceRange = (product: IProduct) => {
  const { productType, variations } = product;

  // VARIANT PRODUCT
  if (
    productType === "variant" &&
    variations?.length
  ) {
    const prices = variations.map((variant) => {
      return computeEffectivePrice(
        variant.price,
        variant.offerPriceFixed,
        variant.offerPriceParcent
      ).finalPrice;
    });

    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    // same price
    if (minPrice === maxPrice) {
      return `${CURRENCY}${minPrice}`;
    }

    return `${CURRENCY}${minPrice} - ${CURRENCY}${maxPrice}`;
  }

  return `${CURRENCY}0`;
};