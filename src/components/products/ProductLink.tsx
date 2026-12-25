'use client';

import { rememberClickedProduct } from '@/lib/product-preview';
import type { IProduct } from '@/redux/service/products/type';
import Link, { useLinkStatus } from 'next/link';
import { ReactNode } from 'react';
import InstantProductPage from './InstantProductPage';

type Props = {
  product: IProduct;
  className?: string;
  children: ReactNode;
};

const WhileLoading = ({ product }: { product: IProduct }) => {
  const { pending } = useLinkStatus();
  return <InstantProductPage product={product} pending={pending} />;
};

/** Link of a product card: the product page shows at once, see InstantProductPage. */
export default function ProductLink({ product, className, children }: Props) {
  return (
    <Link
      href={`/products/${product.slug}`}
      onClick={() => rememberClickedProduct(product.slug)}
      className={className}
    >
      {children}
      <WhileLoading product={product} />
    </Link>
  );
}
