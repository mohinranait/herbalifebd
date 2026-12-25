'use client';

import type { IProduct } from '@/redux/service/products/type';
import { ComponentType, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// The page's code is not needed to show a card: it is fetched once the browser has nothing
// else to do, so that it is there before the first click.
let Preview: ComponentType<{ product: IProduct }> | null = null;
let requested = false;

function loadPreview() {
  if (requested) return;
  requested = true;
  const load = () =>
    import('@/app/(root)/products/[slug]/components/ProductPreview')
      .then((module) => {
        Preview = module.default;
      })
      .catch(() => {
        requested = false; // offline for a moment: the next card tries again
      });
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 2000 });
  else setTimeout(load, 200);
}

// A page that <Link> has already loaded is there within this time: nothing to bridge
const WAIT_MS = 40;

type Props = {
  product: IProduct;
  /** The product page was asked for and has not arrived yet */
  pending: boolean;
};

/**
 * Shows the product page in the moment its card is clicked, from what the card knows, and
 * stays until the real page is there. It lies over the current page without touching it, so
 * the back button still finds the list where the visitor left it.
 */
export default function InstantProductPage({ product, pending }: Props) {
  const [top, setTop] = useState<number | null>(null);

  useEffect(loadPreview, []);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      // Below the header, which stays usable
      const header = document.querySelector('header')?.getBoundingClientRect();
      setTop(Math.max(0, header?.bottom ?? 0));
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      setTop(null);
    };
  }, [pending]);

  if (!pending || top === null || !Preview || !product?.id) return null;

  return createPortal(
    <div
      className="fixed inset-x-0 bottom-0 z-40 overflow-hidden bg-white"
      style={{ top }}
      aria-busy="true"
      // React hands events of a portal to the card it was opened from
      onClick={(e) => e.stopPropagation()}
    >
      <Preview product={product} />
    </div>,
    document.body
  );
}
