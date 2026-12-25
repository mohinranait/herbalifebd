'use client';
import { IProduct } from "@/redux/service/products/type";
import { ArrowRight, Heart, ShoppingCart } from "lucide-react";
import Image from "next/image";
import { CURRENCY } from "@/lib/envSecret";
import { cn } from "@/lib/utils";
import { ICartItem } from "@/redux/service/orders/type";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import { addToCart } from "@/redux/features/cartSlice";
import { toggleWishlist } from "@/redux/features/wishlistSlice";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import findProductImage from "@/hooks/useFindProductImage";
import { getPriceRange, getSingleProductPrice } from "@/hooks/useGerPrice";
import { showTwoDecimals } from "@/lib/helpers";
import { useTranslation } from "@/hooks/useTranslation";
import { useGetAppSettingQuery } from "@/redux/service/setting";
import { trackAddToCart } from "@/lib/tracking";
import { rememberClickedProduct } from "@/lib/product-preview";
import InstantProductPage from "./InstantProductPage";
import ProductLink from "./ProductLink";

type Props = {
  product: IProduct;
};

const ProductCard = ({ product }: Props) => {
  const t = useTranslation();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [openingPage, startOpeningPage] = useTransition();
  const { data: appSetting } = useGetAppSettingQuery();
  const wishlistItems = useAppSelector((state) => state.wishlist?.items || []);
  const isWishlisted = Boolean(product?.id && wishlistItems.some((w) => w.id === product.id));
  const {
    name,
    productType,
    gallery,
    variations,
    brand,
  } = product || {};

  // Find product image
  const productImage = findProductImage({ product });
  // Calculate price
  const singleProductPrice = getSingleProductPrice(product);
  const productPrice = getPriceRange(product);

  const handleAddToCart = (action: 'cart' | 'buy' = 'cart', e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (product.productType !== 'single') {
      rememberClickedProduct(product?.slug);
      startOpeningPage(() => router.push(`/products/${product?.slug}`));
      return;
    }

    const sku = 'N/A';
    const cartItem: ICartItem = {
      productId: product.id,
      productName: product.name,
      productSlug: product?.slug,
      sku: sku || 'N/A',
      quantity: 1,
      productType: 'single',
      price: (singleProductPrice?.price || 0),
      salePrice: (singleProductPrice?.finalPrice || 0),
      productImage: productImage,
      freeShipping: Boolean(product?.isFreeShipping),
      maxStock: product?.stock ?? null,
      trackStock: product?.trackStock !== false,
      categoryName: typeof product.category === "object" ? product.category?.name : undefined,
      brandName: typeof brand === "object" ? brand?.name : undefined,
    };

    dispatch(addToCart({ cart: cartItem }));

    trackAddToCart(appSetting?.tracking, {
      id: product.id,
      name: product.name,
      price: singleProductPrice?.finalPrice || 0,
      quantity: 1,
      category: typeof product.category === "object" ? product.category?.name : undefined,
      brand: typeof brand === "object" ? brand?.name : undefined,
    });

    if (action === 'buy') {
      router.push(`/checkout`);
      return;
    }

    toast.success(t["added-to-cart-success"] || "পণ্যটি কার্টে যোগ করা হয়েছে");
  };

  const getOfferAmount = (): number => {
    let discount = 0;
    if (productType === "single") {
      const price = singleProductPrice?.price || 0;
      const finalPrice = singleProductPrice?.finalPrice || 0;
      discount = price - finalPrice;
    } else if (productType === 'variant') {
      if (variations?.length) {
        const offerVariant = variations.find(
          (variant) => (variant?.offerPriceFixed ?? 0) > 0
        );
        if (offerVariant) {
          discount = offerVariant.offerPriceFixed ?? 0;
        }
      }
    }
    return discount > 0 ? discount : 0;
  };

  const getDiscountPercentage = (): number => {
    if (productType === "single") {
      const regular = singleProductPrice?.price || 0;
      const finalPrice = singleProductPrice?.finalPrice || 0;
      if (regular > finalPrice && regular > 0) {
        return Math.round(((regular - finalPrice) / regular) * 100);
      }
    }
    return 0;
  };

  const getHoverImage = () => {
    if (gallery?.length > 1 && gallery[1]) {
      return gallery[1];
    }
    if (variations?.length) {
      for (const variant of variations) {
        if (variant?.images && variant.images.length > 1 && variant.images[1]) {
          return variant.images[1];
        }
        if (variant?.images?.length && variant.images[0]) {
          return variant.images[0];
        }
      }
    }
    return findProductImage({ product });
  };

  const hoverImage = getHoverImage();
  const isStockOut = product.trackStock !== false && (product.stock ?? 0) <= 0;
  const discountAmount = getOfferAmount();
  const discountPercent = getDiscountPercentage();

  return (
    <div className="group relative bg-white border border-slate-200 hover:border-brand rounded-xl overflow-hidden p-2 flex flex-col justify-between transition-all duration-300 h-full">
      {/* Top row: badges on the left, wishlist button in the right corner */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1">
          {discountPercent > 0 ? (
            <span className="bg-rose-500 text-white font-bold text-[10px] md:text-xs px-2 py-0.5 rounded-md">
              {discountPercent}% OFF
            </span>
          ) : discountAmount > 0 ? (
            <span className="bg-rose-500 text-white font-bold text-[10px] md:text-xs px-2 py-0.5 rounded-md">
              ৳{discountAmount} {t["discount-text"] || "ছাড়"}
            </span>
          ) : null}

          {isStockOut && (
            <span className="bg-slate-900/80 text-white text-[10px] md:text-xs font-semibold px-2 py-0.5 rounded-md backdrop-blur-xs">
              {t["out-of-stock"] || "স্টক আউট"}
            </span>
          )}
        </div>

        {appSetting?.features?.wishlist !== false && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              dispatch(toggleWishlist(product));
              toast.success(isWishlisted ? "উইশলিস্ট থেকে সরানো হয়েছে" : "উইশলিস্টে যোগ করা হয়েছে");
            }}
            title={isWishlisted ? "উইশলিস্ট থেকে সরান" : "উইশলিস্টে রাখুন"}
            aria-label={isWishlisted ? "উইশলিস্ট থেকে সরান" : "উইশলিস্টে রাখুন"}
            aria-pressed={isWishlisted}
            className={cn(
              "pointer-events-auto h-8 w-8 rounded-full border shadow-xs flex items-center justify-center transition-all shrink-0 cursor-pointer",
              isWishlisted
                ? "border-rose-300 bg-rose-50 text-rose-500"
                : "border-slate-200 bg-white/90 text-slate-500 hover:border-rose-300 hover:text-rose-500 hover:bg-rose-50"
            )}
          >
            <Heart className={cn("w-4 h-4", isWishlisted && "fill-rose-500")} />
          </button>
        )}
      </div>

      {/* Product Image */}
      <div>
        <ProductLink product={product} className="block relative aspect-square w-full rounded-lg overflow-hidden bg-slate-50 mb-2.5">
          {productImage && (
            <>
              <Image
                width={500}
                height={500}
                src={productImage}
                alt={name || "Product"}
                className={cn(
                  "absolute inset-0 w-full h-full rounded-lg object-cover p-1 transition-all duration-500",
                  hoverImage && hoverImage !== productImage ? "group-hover:opacity-0 scale-100 group-hover:scale-105" : "group-hover:scale-105"
                )}
              />
              {hoverImage && hoverImage !== productImage && (
                <Image
                  width={500}
                  height={500}
                  src={hoverImage}
                  alt={name || "Product Hover"}
                  className="absolute inset-0 w-full h-full rounded-lg object-cover p-1 transition-all duration-500 opacity-0 group-hover:opacity-100 scale-105 group-hover:scale-100"
                />
              )}
            </>
          )}

          {isStockOut && (
            <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px] flex items-center justify-center">
              <span className="bg-white text-slate-900 text-xs font-bold px-3 py-1 rounded border border-slate-200">
                স্টক নেই
              </span>
            </div>
          )}
        </ProductLink>

        {/* Title */}
        <ProductLink product={product} className="block px-0.5">
          <h3 className="text-xs md:text-sm font-semibold text-slate-800 hover:text-brand line-clamp-2 min-h-[2lh] transition-colors leading-snug">
            {name}
          </h3>
        </ProductLink>

        {/* Pricing */}
        <div className="px-0.5 mt-2 mb-3 flex items-baseline gap-1.5 flex-wrap">
          {productType === 'single' ? (
            <>
              <span className="text-base md:text-lg font-bold text-rose-600">
                {CURRENCY}{showTwoDecimals(singleProductPrice?.finalPrice || 0)}
              </span>
              {discountAmount > 0 && (
                <del className="text-xs md:text-sm text-slate-400 font-normal">
                  {CURRENCY}{showTwoDecimals(singleProductPrice?.price || 0)}
                </del>
              )}
            </>
          ) : (
            <span className="text-base md:text-lg font-bold text-rose-600">
              {productPrice}
            </span>
          )}

          {productType === "variant" && variations && variations.length > 0 && (
            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
              {variations.length} ভ্যারিয়েন্ট
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons Row */}
      <div className="flex items-center gap-1.5 pt-1 mt-auto">
        {/* Cart Icon Button */}
        <button
          type="button"
          disabled={isStockOut}
          onClick={(e) => handleAddToCart('cart', e)}
          title={t["add-to-cart"] || "কার্টে যোগ করুন"}
          className="h-9 w-9 rounded-lg border border-brand text-brand hover:bg-brand-light active:bg-brand-light flex items-center justify-center transition-all shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <ShoppingCart className="w-4 h-4" />
        </button>

        {/* Buy Now Button */}
        <button
          type="button"
          disabled={isStockOut}
          onClick={(e) => handleAddToCart('buy', e)}
          className="flex-1 h-9 bg-brand hover:bg-brand-hover active:opacity-95 text-white font-medium text-xs md:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <span>{t["buy-now"] || "এখনই কিনুন"}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Both buttons open the product page when there is an option to choose first */}
      <InstantProductPage product={product} pending={openingPage} />
    </div>
  );
};

export default ProductCard;
