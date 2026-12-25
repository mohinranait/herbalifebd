'use client';

import type { IProduct } from '@/redux/service/products/type';
import Breadcrumb from './Breadcrumb';
import ProductView from './ProductView';

/**
 * The product page made of what the product card already knew: picture, name, price and
 * options. Only the description is still a skeleton. Shown by InstantProductPage.
 */
export default function ProductPreview({ product }: { product: IProduct }) {
  return (
    // inert: a choice made here would be lost when the real page takes over a moment later
    <div className="min-h-screen bg-white pb-16" inert>
      <Breadcrumb name={product.name} />
      <div className="container mx-auto px-4 max-w-[1276px] py-6 sm:py-8">
        <ProductView product={product} preview />
      </div>
    </div>
  );
}
