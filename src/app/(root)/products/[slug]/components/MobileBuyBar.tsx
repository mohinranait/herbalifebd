'use client';

import { ShoppingBag, ShoppingCart, Zap } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { useTranslation } from '@/hooks/useTranslation';
import { toggleCartDroware } from '@/redux/features/cartSlice';

type Props = {
  outOfStock: boolean;
  disabled: boolean;
  onAddToCart: () => void;
  onBuyNow: () => void;
  /** The chosen option, for a product that has some: it may be scrolled out of view */
  selection?: { name: string; price: string };
  onChangeSelection: () => void;
};

const buttonClass =
  'flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-1 text-[13px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

/**
 * The two buttons of the page once more, always in reach at the bottom of a phone. Takes the place of the
 * bottom menu (which hides while `data-buy-bar` is on the page), so the cart stays in it.
 */
export default function MobileBuyBar({
  outOfStock,
  disabled,
  onAddToCart,
  onBuyNow,
  selection,
  onChangeSelection,
}: Props) {
  const t = useTranslation();
  const dispatch = useAppDispatch();
  const { totalItems } = useAppSelector((state) => state.cart);

  return (
    <div
      data-buy-bar
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white shadow-[0_-4px_14px_rgb(15_23_42/0.08)] md:hidden"
    >
      {selection && !outOfStock && (
        <button
          type="button"
          onClick={onChangeSelection}
          className="flex w-full items-center gap-2 border-b border-slate-100 px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
        >
          <span className="min-w-0 truncate">
            নির্বাচিত: <span className="font-bold text-slate-900">{selection.name}</span>
          </span>
          <span className="shrink-0 font-bold text-slate-900">{selection.price}</span>
          <span className="ml-auto shrink-0 font-semibold text-brand">বদলান</span>
        </button>
      )}

      <div className="flex items-center gap-1.5 px-2 py-2">
        <button
          type="button"
          onClick={() => dispatch(toggleCartDroware())}
          className="flex w-10 shrink-0 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-600 cursor-pointer"
        >
          <span className="relative">
            <ShoppingBag className="h-5 w-5" />
            {totalItems > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {totalItems}
              </span>
            )}
          </span>
          <span>কার্ট</span>
        </button>

        {outOfStock ? (
          <button type="button" disabled className={`${buttonClass} bg-slate-200 text-slate-600`}>
            স্টক শেষ
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onAddToCart}
              disabled={disabled}
              className={`${buttonClass} border-2 border-brand bg-white text-brand active:bg-brand-light`}
            >
              <ShoppingCart className="hidden h-4 w-4 shrink-0 min-[400px]:block" />
              <span className="truncate">{t['add-to-cart'] || 'কার্টে রাখুন'}</span>
            </button>
            <button
              type="button"
              onClick={onBuyNow}
              disabled={disabled}
              className={`${buttonClass} bg-brand text-white active:bg-brand-hover`}
            >
              <Zap className="hidden h-4 w-4 shrink-0 fill-current min-[400px]:block" />
              <span className="truncate">{t['buy-now'] || 'এখনই কিনুন'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
