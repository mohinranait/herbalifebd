'use client';

import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { addToCart } from '@/redux/features/cartSlice';
import { toggleWishlist } from '@/redux/features/wishlistSlice';
import { ICartItem } from '@/redux/service/orders/type';
import { IProduct, IProductVariant } from '@/redux/service/products/type';
import { useGetAppSettingQuery } from '@/redux/service/setting';
import { trackAddToCart, trackContactClick, trackViewContent } from '@/lib/tracking';
import WhatsAppIcon from '@/components/svg/WhatsApp';
import { formatWhatsappNumber } from '@/components/shared/WhatsAppButton';

import React, { useState } from 'react';
import ImageGallary from './image-gallary';
import {
  Building2,
  Heart,
  MessageSquare,
  Minus,
  PlayCircle,
  Plus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { PRODUCT_IMG } from '@/lib/default-import';
import { BASE_URL, CURRENCY } from '@/lib/envSecret';
import { computeEffectivePrice } from '@/lib/pricing';
import MobileBuyBar from './MobileBuyBar';
import RequestQuote from './RequestQuote';
import VideoSection from './VideoSection';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import ViewHTML from '@/components/shared/html-viewer/HTMLView';
import RegisterOfferNote from '@/components/shared/RegisterOfferNote';
import StarRating from '@/components/shared/StarRating';
import { formatDistanceToNow } from 'date-fns';
import { useGetCommentByProductIdQuery } from '@/redux/service/comments';
import {
  useAskProductQuestionMutation,
  useGetProductQuestionsQuery,
} from '@/redux/service/questions';
import { useTranslation } from '@/hooks/useTranslation';
import { Skeleton } from '@/components/ui/skeleton';

type Props = {
  product: IProduct;
  /** The page is still loading and `product` is what its card knew (no description, no reviews) */
  preview?: boolean;
};

const ProductView = ({ product, preview = false }: Props) => {
  const t = useTranslation();
  const router = useRouter();
  const { data: appSetting } = useGetAppSettingQuery();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const wishlistItems = useAppSelector((state) => state.wishlist?.items || []);
  const isWishlisted = Boolean(product?.id && wishlistItems.some((w) => w.id === product.id));

  const [quantity, setQuantity] = useState(1);
  // The video can be played in the gallery and in the details tab, never in both at once
  const [playingVideo, setPlayingVideo] = useState<'gallery' | 'details' | null>(null);
  const showGalleryImages = () =>
    setPlayingVideo((current) => (current === 'gallery' ? null : current));
  const [activeTab, setActiveTab] = useState<'details' | 'reviews' | 'questions'>('details');
  const [qName, setQName] = useState(user?.name || '');
  const [qPhone, setQPhone] = useState(user?.phone || '');
  const [qText, setQText] = useState('');

  const { data: getComments } = useGetCommentByProductIdQuery(
    { productId: product?.id || '1', params: 'accessMode=public' },
    { skip: preview || !product?.id }
  );
  const reviews = getComments?.data || [];

  const { data: questionsRes } = useGetProductQuestionsQuery(product?.id || '', {
    skip: preview || !product?.id,
  });
  const [askQuestion, { isLoading: askingQuestion }] = useAskProductQuestionMutation();
  const questions = questionsRes?.data || [];

  const isVariant = product.productType === 'variant';

  // ---------------------------------------------------------------------------
  // ATTRIBUTE GROUPS DERIVATION
  // ---------------------------------------------------------------------------
  // Extracts attribute groups from product.selectedAttributes or infers them
  // dynamically from variation names (e.g., "Lemon Flavor (50g)", "Red / M", etc.)
  interface IAttrGroup {
    name: string;
    values: string[];
  }

  const attributeGroups = React.useMemo<IAttrGroup[]>(() => {
    // 1. Explicit selectedAttributes from product configuration
    if (product.selectedAttributes && product.selectedAttributes.length > 0) {
      const explicit = product.selectedAttributes
        .filter((attr) => attr.name && attr.selectedValues && attr.selectedValues.length > 0)
        .map((attr) => ({
          name: attr.name,
          values: attr.selectedValues,
        }));
      if (explicit.length > 0) return explicit;
    }

    // 2. Derive dynamically from variations if it is a variant product
    if (isVariant && product.variations && product.variations.length > 0) {
      const varNames = product.variations.map((v) => (v.name || '').trim()).filter(Boolean);
      if (varNames.length === 0) return [];

      // Pattern A: "Val1 / Val2" (Standard delimiter)
      if (varNames.some((n) => n.includes(' / '))) {
        const partsCount = Math.max(...varNames.map((n) => n.split(' / ').length));
        const groups: IAttrGroup[] = [];

        for (let i = 0; i < partsCount; i++) {
          const values: string[] = [];
          varNames.forEach((name) => {
            const parts = name.split(' / ');
            const val = parts[i]?.trim();
            if (val && !values.includes(val)) values.push(val);
          });

          let groupName = `Option ${i + 1}`;
          if (partsCount === 2) {
            groupName = i === 0 ? 'Color (কালার)' : 'Size (সাইজ)';
          }
          groups.push({ name: groupName, values });
        }
        return groups;
      }

      // Pattern B: "Name (Detail)" e.g. "Lemon Flavor (50g)", "Original Flavor (100g)"
      const parenRegex = /^(.+?)\s*\((.+?)\)$/;
      const allMatchParen = varNames.every((n) => parenRegex.test(n));

      if (allMatchParen) {
        const part1Values: string[] = [];
        const part2Values: string[] = [];

        varNames.forEach((name) => {
          const match = name.match(parenRegex);
          if (match) {
            const p1 = match[1].trim();
            const p2 = match[2].trim();
            if (!part1Values.includes(p1)) part1Values.push(p1);
            if (!part2Values.includes(p2)) part2Values.push(p2);
          }
        });

        const isWeightOrSize = part2Values.some((v) =>
          /\b(g|kg|ml|l|oz|pcs|packet|size|s|m|xl|xxl)\b/i.test(v)
        );
        const group2Name = isWeightOrSize ? 'Size / Weight (সাইজ / ওজন)' : 'Size (সাইজ)';
        const group1Name = 'Flavor / Type (ফ্লেভার / টাইপ)';

        return [
          { name: group1Name, values: part1Values },
          { name: group2Name, values: part2Values },
        ];
      }

      // Pattern C: Flat variation list (single attribute)
      const allVals = Array.from(new Set(varNames));
      return [{ name: 'ভ্যারিয়েন্ট (Variant)', values: allVals }];
    }

    return [];
  }, [product.selectedAttributes, isVariant, product.variations]);

  // Helper to extract attribute map for a given variation
  const getAttributesForVariation = React.useCallback(
    (variation: IProductVariant | null): Record<string, string> => {
      if (!variation || attributeGroups.length === 0) return {};
      const result: Record<string, string> = {};
      const varName = (variation.name || '').trim();

      if (varName.includes(' / ')) {
        const parts = varName.split(' / ');
        attributeGroups.forEach((g, idx) => {
          result[g.name] = parts[idx]?.trim() || g.values[0] || '';
        });
        return result;
      }

      const parenRegex = /^(.+?)\s*\((.+?)\)$/;
      const match = varName.match(parenRegex);
      if (match && attributeGroups.length === 2) {
        result[attributeGroups[0].name] = match[1].trim();
        result[attributeGroups[1].name] = match[2].trim();
        return result;
      }

      if (attributeGroups.length === 1) {
        result[attributeGroups[0].name] = varName;
        return result;
      }

      attributeGroups.forEach((g) => {
        const found = g.values.find((val) => varName.includes(val));
        result[g.name] = found || g.values[0] || '';
      });

      return result;
    },
    [attributeGroups]
  );

  // Selected variation state (defaults to first variation if variant product)
  const [selectedVariation, setSelectedVariation] = useState<IProductVariant | null>(
    isVariant && product.variations && product.variations.length > 0 ? product.variations[0] : null
  );

  // Initial selected attributes state
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>(() => {
    if (isVariant && product.variations && product.variations.length > 0) {
      return getAttributesForVariation(product.variations[0]);
    }
    if (product.selectedAttributes && product.selectedAttributes.length > 0) {
      const defaults: Record<string, string> = {};
      product.selectedAttributes.forEach((attr) => {
        if (attr.name && attr.selectedValues?.[0]) {
          defaults[attr.name] = attr.selectedValues[0];
        }
      });
      return defaults;
    }
    return {};
  });

  // Resolve selected attributes safely without cascading effect setState
  const resolvedSelectedAttributes = React.useMemo(() => {
    if (attributeGroups.length === 0) return selectedAttributes;
    const next = { ...selectedAttributes };
    attributeGroups.forEach((g) => {
      if (!next[g.name] || !g.values.includes(next[g.name])) {
        next[g.name] = g.values[0] || '';
      }
    });
    return next;
  }, [attributeGroups, selectedAttributes]);

  // Helper to find variation from selected attributes map
  const findVariationForAttributes = React.useCallback(
    (attrs: Record<string, string>): IProductVariant | null => {
      if (!product.variations || product.variations.length === 0) return null;

      // 1. Check exact "val1 / val2"
      const slashCombo = attributeGroups.map((g) => attrs[g.name]).filter(Boolean).join(' / ');
      const matchSlash = product.variations.find((v) => (v.name || '').trim() === slashCombo);
      if (matchSlash) return matchSlash;

      // 2. Check "val1 (val2)"
      if (attributeGroups.length === 2) {
        const parenCombo = `${attrs[attributeGroups[0].name]} (${attrs[attributeGroups[1].name]})`;
        const matchParen = product.variations.find((v) => (v.name || '').trim() === parenCombo);
        if (matchParen) return matchParen;
      }

      // 3. Check variation containing all selected values
      const attrVals = Object.values(attrs).filter(Boolean);
      const matchAll = product.variations.find((v) =>
        attrVals.every((val) => (v.name || '').includes(val))
      );
      if (matchAll) return matchAll;

      // 4. Check variation containing any selected value
      const matchSome = product.variations.find((v) =>
        attrVals.some((val) => (v.name || '').includes(val))
      );
      if (matchSome) return matchSome;

      return product.variations[0];
    },
    [product.variations, attributeGroups]
  );

  // Handle clicking on an attribute option
  const handleSelectAttribute = (groupName: string, value: string) => {
    showGalleryImages();
    const updated = {
      ...resolvedSelectedAttributes,
      [groupName]: value,
    };

    if (isVariant && product.variations && product.variations.length > 0) {
      // Find matching variation
      let matchingVar = findVariationForAttributes(updated);

      // If the exact combination doesn't exist, search for variation matching this value
      if (!matchingVar || !(matchingVar.name || '').includes(value)) {
        const altVar = product.variations.find((v) => (v.name || '').includes(value));
        if (altVar) {
          matchingVar = altVar;
        }
      }

      if (matchingVar) {
        setSelectedVariation(matchingVar);
        const resolvedAttrs = getAttributesForVariation(matchingVar);
        setSelectedAttributes(resolvedAttrs);
      } else {
        setSelectedAttributes(updated);
      }
    } else {
      setSelectedAttributes(updated);
    }
  };

  const currentVariation = selectedVariation || (isVariant ? product.variations?.[0] : null);
  const trackedProductIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (preview || !product?.id || !appSetting?.tracking) return;
    if (trackedProductIdRef.current === product.id) return;
    trackedProductIdRef.current = product.id;

    const initialPrice = isVariant
      ? computeEffectivePrice(
          product.variations?.[0]?.price,
          product.variations?.[0]?.offerPriceFixed,
          product.variations?.[0]?.offerPriceParcent
        ).finalPrice
      : computeEffectivePrice(
          product?.price,
          product?.discountPrice,
          product?.discountParcent
        ).finalPrice;

    trackViewContent(appSetting.tracking, {
      id: product.id,
      name: product.name,
      price: initialPrice,
      quantity: 1,
      category: typeof product.category === 'object' ? product.category?.name : undefined,
      brand: typeof product.brand === 'object' ? product.brand?.name : undefined,
      variant: isVariant ? product.variations?.[0]?.name : undefined,
    });
  }, [preview, product, appSetting?.tracking, isVariant]);

  const computedPricing = isVariant
    ? computeEffectivePrice(
        currentVariation?.price,
        currentVariation?.offerPriceFixed,
        currentVariation?.offerPriceParcent
      )
    : computeEffectivePrice(
        product.price,
        product.discountPrice,
        product.discountParcent
      );

  const price = computedPricing.originalPrice;
  const offerPrice = computedPricing.finalPrice;
  const discountPercent = computedPricing.discountPercent;

  const stock = isVariant
    ? currentVariation?.stock || 0
    : product.stock || 0;
  const isTrackStock = product.trackStock !== false;
  const isOutOfStock = isTrackStock && stock <= 0;

  const images = React.useMemo(() => {
    const list: string[] = [];
    if (isVariant && currentVariation?.images && currentVariation.images.length > 0) {
      currentVariation.images.forEach((img) => {
        if (img && !list.includes(img)) list.push(img);
      });
    }
    if (product.gallery && product.gallery.length > 0) {
      product.gallery.forEach((img) => {
        if (img && !list.includes(img)) list.push(img);
      });
    }
    if (product.thumbnail && !list.includes(product.thumbnail)) {
      list.push(product.thumbnail);
    }
    return list.length > 0 ? list : product.gallery || [];
  }, [isVariant, currentVariation, product.gallery, product.thumbnail]);

  const areAllAttributesSelected = () => {
    if (attributeGroups.length > 0) {
      return attributeGroups.every((g) => Boolean(resolvedSelectedAttributes[g.name]));
    }
    if (isVariant) {
      return Boolean(currentVariation);
    }
    return true;
  };

  const handleAddToCart = (action: 'cart' | 'order' = 'cart') => {
    if (isOutOfStock) {
      toast.error('দুঃখিত, এই পণ্যটি বর্তমানে স্টকে নেই');
      return;
    }

    if (!areAllAttributesSelected()) {
      toast.error('অনুগ্রহ করে ভ্যারিয়েন্ট সিলেক্ট করুন');
      return;
    }

    const sku = isVariant ? (currentVariation?.sku || 'N/A') : 'N/A';

    const selectedVariantsObj: Record<string, string> = { ...resolvedSelectedAttributes };
    if (isVariant && currentVariation) {
      selectedVariantsObj['Option'] = currentVariation.name;
    }

    const cartItem: ICartItem = {
      productId: product.id,
      productName: product.name,
      productSlug: product?.slug,
      sku: sku || 'N/A',
      quantity: quantity,
      price: price,
      productType: product.productType,
      salePrice: offerPrice,
      productImage: images[0] || `/${PRODUCT_IMG}`,
      selectedVariants: Object.keys(selectedVariantsObj).length > 0 ? selectedVariantsObj : undefined,
      variationId: currentVariation?.id || null,
      freeShipping: Boolean(product?.isFreeShipping),
      maxStock: stock,
      trackStock: isTrackStock,
      categoryName: typeof product.category === 'object' ? product.category?.name : undefined,
      brandName: typeof product.brand === 'object' ? product.brand?.name : undefined,
    };

    dispatch(addToCart({ cart: cartItem }));

    trackAddToCart(appSetting?.tracking, {
      id: product.id,
      name: product.name,
      price: offerPrice,
      quantity,
      category: typeof product.category === 'object' ? product.category?.name : undefined,
      brand: typeof product.brand === 'object' ? product.brand?.name : undefined,
      variant: currentVariation?.name,
    });

    if (action === 'order') {
      router.push('/checkout');
    } else {
      toast.success('পণ্যটি সফলভাবে কার্টে যোগ করা হয়েছে!', {
        description: isVariant && currentVariation ? `${product.name} (${currentVariation.name})` : product.name,
        action: {
          label: 'কার্ট দেখুন',
          onClick: () => router.push('/cart'),
        },
      });
    }
  };

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((acc, review) => acc + review.rating, 0) / reviews.length
      : product.ratingsAverage || 0;

  const ratings = [5, 4, 3, 2, 1].map((star) => {
    const totalReviews = reviews.filter((st) => st.rating === star).length;
    return {
      label: star,
      width: reviews.length > 0 ? (totalReviews / reviews.length) * 100 : 0,
      reviews: totalReviews,
    };
  });

  const formateDateRevalidate = (date: string) => {
    try {
      const formate = new Date(date);
      return formatDistanceToNow(formate, { addSuffix: true });
    } catch {
      return '';
    }
  };

  // Dynamic Shipping Zones from settings (handles any number of areas gracefully)
  const shippingZones =
    appSetting?.shipping?.shippingZones && appSetting.shipping.shippingZones.length > 0
      ? appSetting.shipping.shippingZones
      : [
          { areaName: 'ঢাকার ভিতরে', fee: 60 },
          { areaName: 'ঢাকার বাহিরে', fee: 120 },
        ];

  const whatsappNumber = appSetting?.contactPhone
    ? formatWhatsappNumber(appSetting.contactPhone)
    : '';
  // The link on a line of its own: WhatsApp then shows the product's picture with it
  const productUrl = `${BASE_URL}/products/${encodeURIComponent(product.slug)}`;
  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `হ্যালো! আমি "${product.name}"${isVariant && currentVariation ? ` (${currentVariation.name})` : ''} সম্পর্কে জানতে এবং অর্ডার করতে চাই।\n\n${productUrl}`
      )}`
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
      <MobileBuyBar
        outOfStock={isOutOfStock}
        disabled={!areAllAttributesSelected()}
        onAddToCart={() => handleAddToCart('cart')}
        onBuyNow={() => handleAddToCart('order')}
        selection={
          isVariant && currentVariation
            ? { name: currentVariation.name, price: `${CURRENCY} ${offerPrice.toLocaleString()}` }
            : undefined
        }
        onChangeSelection={() =>
          document.getElementById('product-options')?.scrollIntoView({ behavior: 'smooth' })
        }
      />

      {/* --------------------------------------------------------------------- */}
      {/* LEFT COLUMN: STICKY PRODUCT IMAGE GALLERY                             */}
      {/* --------------------------------------------------------------------- */}
      <div className="lg:col-span-5 lg:sticky lg:top-24 self-start">
        <ImageGallary
          product={product}
          images={images}
          isOutOfStock={isOutOfStock}
          videoOpen={playingVideo === 'gallery'}
          onOpenVideo={() => setPlayingVideo('gallery')}
          onCloseVideo={showGalleryImages}
        />
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* RIGHT COLUMN: SCROLLABLE INFO, ACTIONS, DYNAMIC ZONES & TABS          */}
      {/* --------------------------------------------------------------------- */}
      <div className="lg:col-span-7 space-y-4">
        {currentVariation?.sku && (
          <span className="inline-block text-xs text-slate-400 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
            SKU: {currentVariation.sku}
          </span>
        )}

        {/* Product Title */}
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 leading-snug tracking-tight">
          {product.name}
        </h1>

        {/* Ratings, Questions & Wishlist Bar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-slate-500 py-1">
          {product.totalReviews && product.ratingsAverage ? (
            <>
              <div className="flex items-center text-amber-400 gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < Math.floor(product.ratingsAverage || 0)
                        ? 'fill-amber-400 text-amber-400'
                        : 'fill-slate-200 text-slate-300'
                    }`}
                  />
                ))}
              </div>

              <span className="font-semibold text-slate-700">{product.ratingsAverage.toFixed(1)}</span>

              <span className="text-slate-300">|</span>

              <span>{product.totalReviews} রেটিং</span>
            </>
          ) : (
            <span>এখনো কোনো রিভিউ নেই</span>
          )}

          <span className="text-slate-300">|</span>

          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className="inline-flex items-center gap-1 text-brand hover:underline cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{questions.length} প্রশ্ন ও উত্তর</span>
          </button>

          {appSetting?.features?.wishlist !== false && (
            <>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => {
                  dispatch(toggleWishlist(product));
                  toast.success(isWishlisted ? 'উইশলিস্ট থেকে সরানো হয়েছে' : 'উইশলিস্টে যোগ করা হয়েছে');
                }}
                className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  isWishlisted ? 'text-rose-500 font-semibold' : 'text-slate-600 hover:text-rose-500'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-rose-500' : ''}`} />
                <span>{isWishlisted ? 'উইশলিস্টে আছে' : 'উইশলিস্ট'}</span>
              </button>
            </>
          )}
        </div>

        {/* ----------------------------------------------------------------- */}
        {/* PRICE ROW (Clean Sokherhut layout)                                */}
        {/* ----------------------------------------------------------------- */}
        <div className="flex items-baseline gap-2.5 pt-1">
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {CURRENCY} {offerPrice.toLocaleString()}
          </span>

          {price > offerPrice && (
            <>
              <del className="text-base sm:text-lg text-slate-400 font-normal">
                {CURRENCY} {price.toLocaleString()}
              </del>

              {discountPercent > 0 && (
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-[#ff3b30] text-white">
                  {Math.round(discountPercent)}% OFF
                </span>
              )}
            </>
          )}
        </div>

        {/* ----------------------------------------------------------------- */}
        {/* ATTRIBUTE SELECTORS (Color, Size, Flavor, Weight, etc.)           */}
        {/* ----------------------------------------------------------------- */}
        {attributeGroups.length > 0 && (
          <div id="product-options" className="space-y-3.5 pt-2 scroll-mt-20">
            {attributeGroups.map((group) => {
              const currentValue = resolvedSelectedAttributes[group.name] || group.values[0];

              return (
                <div key={group.name} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      {group.name}:
                    </span>
                    {currentValue && (
                      <span className="text-xs font-bold text-brand">
                        {currentValue}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {group.values.map((val) => {
                      const isSelected = currentValue === val;

                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => handleSelectAttribute(group.name, val)}
                          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all border cursor-pointer flex items-center gap-1.5 ${
                            isSelected
                              ? 'border-brand text-brand bg-brand-light ring-2 ring-brand/30 font-bold'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                          }`}
                        >
                          <span>{val}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Fallback for flat variant products without attributes */}
        {attributeGroups.length === 0 && isVariant && product.variations && product.variations.length > 0 && (
          <div id="product-options" className="space-y-2.5 pt-2 scroll-mt-20">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                ভ্যারিয়েন্ট নির্বাচন করুন:
              </span>
              {currentVariation && (
                <span className="text-xs font-bold text-brand">
                  {currentVariation.name}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              {product.variations.map((v) => {
                const isSelected = currentVariation?.name === v.name;
                const vOffer = computeEffectivePrice(
                  v.price,
                  v.offerPriceFixed,
                  v.offerPriceParcent
                ).finalPrice;

                return (
                  <button
                    key={v.id || v.name}
                    type="button"
                    onClick={() => {
                      showGalleryImages();
                      setSelectedVariation(v);
                    }}
                    className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all border cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'border-brand text-brand bg-brand-light ring-2 ring-brand/30 font-bold'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <span>{v.name}</span>
                    {vOffer > 0 && (
                      <span className={`text-[11px] font-bold ${isSelected ? 'text-brand' : 'text-slate-500'}`}>
                        ({CURRENCY}{vOffer.toLocaleString()})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* QUANTITY SELECTOR                                                 */}
        {/* ----------------------------------------------------------------- */}
        {!isOutOfStock && (
          <div className="flex items-center gap-3 pt-2">
            <span className="text-xs font-semibold text-slate-700">পরিমাণ:</span>

            <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
              <button
                type="button"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <span className="w-10 text-center text-xs font-bold text-slate-900">
                {quantity}
              </span>

              <button
                type="button"
                onClick={() =>
                  setQuantity(isTrackStock ? Math.min(stock, quantity + 1) : quantity + 1)
                }
                disabled={isTrackStock && quantity >= stock}
                className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="text-xs text-slate-500">
              ({!isTrackStock || stock > 10 ? 'স্টকে আছে' : `মাত্র ${stock} টি বাকি`})
            </span>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* ACTION BUTTONS (Placed below quantity, above delivery card)       */}
        {/* ----------------------------------------------------------------- */}
        <div className="pt-2 space-y-2.5">
          {!isOutOfStock && <RegisterOfferNote amount={offerPrice * quantity} showEligible />}

          <div className="grid grid-cols-2 gap-3">
            {/* Cart Button (Secondary Outlined Brand) */}
            <button
              type="button"
              onClick={() => handleAddToCart('cart')}
              disabled={isOutOfStock || !areAllAttributesSelected()}
              className="w-full h-11 sm:h-12 rounded-lg font-bold text-xs sm:text-sm md:text-base text-brand bg-white border-2 border-brand hover:bg-brand-light transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{t["add-to-cart"] || "কার্টে রাখুন"}</span>
            </button>

            {/* Buy Now Button (Theme Brand Color) */}
            <button
              type="button"
              onClick={() => handleAddToCart('order')}
              disabled={isOutOfStock || !areAllAttributesSelected()}
              className="w-full h-11 sm:h-12 rounded-lg font-bold text-xs sm:text-sm md:text-base text-white bg-brand hover:bg-brand-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
            >
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
              <span>{t["buy-now"] || "এখনই কিনুন"}</span>
            </button>
          </div>

          {/* WhatsApp Order / Inquiry Button (uses contactPhone from AppSetting) */}
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackContactClick(appSetting?.tracking, "whatsapp", product?.name)}
              className="w-full h-11 px-4 rounded-lg text-xs sm:text-sm font-bold text-white bg-[#16a34a] hover:bg-[#15803d] transition-colors flex items-center justify-center gap-2 shadow-xs"
            >
              <WhatsAppIcon className="w-5 h-5 text-white shrink-0" />
              <span>WhatsApp-এ অর্ডার / মেসেজ করুন</span>
            </a>
          )}

          {/* Request Quote Option */}
          {/* <div className="pt-0.5">
            <RequestQuote
              image={images[0] || product?.gallery?.[0]}
              title={product?.name}
              productId={product?.id}
              sku={currentVariation?.sku ?? undefined}
              price={offerPrice}
            />
          </div> */}
        </div>

        {/* ----------------------------------------------------------------- */}
        {/* DYNAMIC DELIVERY CHARGES & TRUST BOX (Handles any number of areas)*/}
        {/* ----------------------------------------------------------------- */}
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white my-4">
          {/* Header */}
          <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-brand" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                ডেলিভারি চার্জ ও এরিয়া
              </span>
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              {shippingZones.length} টি এলাকা
            </span>
          </div>

          {/* Free Shipping Highlight if applicable */}
          {product?.isFreeShipping && (
            <div className="mx-4 mt-3 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>এই পণ্যটিতে ডেলিভারি সম্পূর্ণ ফ্রি!</span>
            </div>
          )}

          {/* Dynamic Delivery Areas List (Scrollable if more than 4 areas) */}
          <div className={`p-3.5 ${shippingZones.length > 4 ? 'max-h-52 overflow-y-auto pr-2' : ''}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shippingZones.map((zone, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-xs font-medium text-slate-700 truncate" title={zone.areaName}>
                      {zone.areaName}
                    </span>
                  </div>
                  <span className="text-xs font-bold shrink-0">
                    {zone.fee === 0 ? (
                      <span className="text-emerald-600 font-bold">ফ্রি</span>
                    ) : (
                      <span className="text-slate-900">{CURRENCY} {zone.fee.toLocaleString()}</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Trust Guarantees */}
          <div className="px-4 py-3 bg-slate-50/50 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="font-medium text-slate-800">সারাদেশ এ ক্যাশ অন ডেলিভারি</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="font-medium text-slate-800">নিরাপদ পেমেন্ট করার সহজ মাধ্যম</span>
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------------- */}
        {/* TABS (Product Details, Rating & Reviews, Q&A)                      */}
        {/* ----------------------------------------------------------------- */}
        <div className="border-b border-slate-200 flex items-center gap-6 text-sm font-semibold pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`pb-2.5 transition-colors cursor-pointer ${
              activeTab === 'details'
                ? 'border-b-2 border-brand text-brand font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t["product-description-tab"] || "প্রডাক্টের বিবরণ"}
          </button>

          {appSetting?.features?.review && (
            <button
              type="button"
              onClick={() => setActiveTab('reviews')}
              className={`pb-2.5 transition-colors cursor-pointer ${
                activeTab === 'reviews'
                  ? 'border-b-2 border-brand text-brand font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t["ratings-and-reviews"] || "রেটিং ও রিভিউ"} ({reviews?.length || 0})
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`pb-2.5 transition-colors cursor-pointer ${
              activeTab === 'questions'
                ? 'border-b-2 border-brand text-brand font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            প্রশ্ন ও উত্তর ({questions.length})
          </button>
        </div>

        {/* ----------------------------------------------------------------- */}
        {/* TAB CONTENT                                                       */}
        {/* ----------------------------------------------------------------- */}
        {activeTab === 'details' ? (
          <div className="pt-2 text-slate-700 leading-relaxed text-sm sm:text-base space-y-3">
            {product?.videoUrl && (
              <section className="pb-3 space-y-2.5">
                <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-slate-900">
                  <PlayCircle className="w-5 h-5 text-red-600" />
                  <span>ভিডিওতে বিস্তারিত দেখুন</span>
                </h2>
                <VideoSection
                  url={product.videoUrl}
                  title={product.name}
                  playing={playingVideo === 'details'}
                  onPlay={() => setPlayingVideo('details')}
                />
              </section>
            )}

            {preview ? (
              <div className="space-y-2.5" aria-hidden>
                <Skeleton className="h-4 w-full rounded" />
                <Skeleton className="h-4 w-11/12 rounded" />
                <Skeleton className="h-4 w-3/4 rounded" />
              </div>
            ) : product?.description ? (
              <ViewHTML htmlText={product.description} />
            ) : product?.shortDescription ? (
              <p>{product.shortDescription}</p>
            ) : (
              <p className="text-slate-500 text-sm">কোন বিস্তারিত তথ্য পাওয়া যায়নি।</p>
            )}

          </div>
        ) : (
          <div className="pt-3 space-y-5">
            {/* Rating Breakdown */}
            <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-center sm:pr-6 sm:border-r border-slate-200 shrink-0">
                <div className="text-4xl font-extrabold text-slate-900">
                  {avgRating.toFixed(1)}
                  <span className="text-base text-slate-400 font-normal">/5</span>
                </div>
                <div className="flex items-center justify-center my-1">
                  <StarRating value={avgRating} />
                </div>
                <p className="text-xs text-slate-500">{reviews.length} টি রিভিউ</p>
              </div>

              <div className="flex-1 w-full space-y-1.5">
                {ratings.map((star) => (
                  <div key={star.label} className="flex items-center gap-2 text-xs">
                    <span className="w-8 text-slate-600 font-medium">{star.label} স্টার</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{ width: `${star.width}%` }}
                      />
                    </div>
                    <span className="w-6 text-right text-slate-400">{star.reviews}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Reviews List */}
            {reviews && reviews.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {reviews.map((rev, index) => (
                  <div key={index} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs sm:text-sm text-slate-800">
                        {rev?.userId?.name || 'ক্রেতা'}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {rev?.createdAt ? formateDateRevalidate(rev.createdAt) : ''}
                      </span>
                    </div>
                    <StarRating size={12} value={rev?.rating} />
                    <p className="text-xs sm:text-sm text-slate-600 pt-1 leading-relaxed">
                      {rev?.comment}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">
                এখনো কোনো রিভিউ পাওয়া যায়নি
              </div>
            )}
          </div>
        )}

        {activeTab === 'questions' && (
          <div className="pt-3 space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const nameVal = (qName || user?.name || '').trim();
                if (!nameVal) {
                  toast.error('অনুগ্রহ করে আপনার নাম লিখুন');
                  return;
                }
                if (!qText.trim() || qText.trim().length < 4) {
                  toast.error('অনুগ্রহ করে আপনার প্রশ্নটি লিখুন');
                  return;
                }
                try {
                  await askQuestion({
                    productId: product.id,
                    userName: nameVal,
                    userPhone: (qPhone || user?.phone || '').trim() || undefined,
                    question: qText.trim(),
                  }).unwrap();
                  setQText('');
                  toast.success('আপনার প্রশ্নটি জমা হয়েছে। উত্তর দেওয়া হলে এখানে দেখতে পাবেন।');
                } catch (err: unknown) {
                  const msg =
                    (err as { data?: { message?: string } })?.data?.message ||
                    'প্রশ্ন পাঠাতে সমস্যা হয়েছে';
                  toast.error(msg);
                }
              }}
              className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
            >
              <h4 className="text-sm font-bold text-slate-800">পণ্য সম্পর্কে প্রশ্ন করুন</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={qName || user?.name || ''}
                  onChange={(e) => setQName(e.target.value)}
                  placeholder="আপনার নাম *"
                  maxLength={60}
                  className="h-9 px-3 text-xs sm:text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-brand"
                />
                <input
                  type="tel"
                  value={qPhone || user?.phone || ''}
                  onChange={(e) => setQPhone(e.target.value)}
                  placeholder="মোবাইল নম্বর (ঐচ্ছিক)"
                  maxLength={20}
                  className="h-9 px-3 text-xs sm:text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>
              <textarea
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="এই পণ্যটি সম্পর্কে আপনার প্রশ্ন লিখুন..."
                maxLength={1000}
                rows={2}
                className="w-full p-3 text-xs sm:text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-brand"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={askingQuestion}
                  className="px-4 h-9 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{askingQuestion ? 'পাঠানো হচ্ছে...' : 'প্রশ্ন পাঠান'}</span>
                </button>
              </div>
            </form>

            {questions.length > 0 ? (
              <div className="divide-y divide-slate-100 bg-white border border-slate-200 rounded-xl px-4">
                {questions.map((item) => (
                  <div key={item.id} className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs sm:text-sm font-semibold text-slate-800">
                        প্রশ্ন: {item.question}
                      </p>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {item.userName}
                      </span>
                    </div>
                    {item.answer ? (
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs sm:text-sm text-slate-700">
                        <span className="font-bold text-brand mr-1.5">উত্তর:</span>
                        {item.answer}
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-600 font-medium">
                        উত্তর অপেক্ষমাণ (শীঘ্রই উত্তর দেওয়া হবে)
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">
                এই পণ্য সম্পর্কে এখনো কোনো প্রশ্ন করা হয়নি
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductView;
