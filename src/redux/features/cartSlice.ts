

import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ICartItem, ICurrentItemPrice } from "../service/orders/type";

type TCartState = {
  carts: ICartItem[];
  totalItems: number;
  subtotal: number;
  discount: number;
  open: boolean;
};

const initialState: TCartState = {
  carts: [],
  totalItems: 0,
  subtotal: 0,
  discount: 0,
  open: false,
};


const calculateSubtotal = (carts: ICartItem[]) => {
  return carts.reduce((total, item) => {
    return total + item.salePrice * item.quantity;
  }, 0);
};

const calculateTotalQuantity = (carts: ICartItem[]) => {
  return carts.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
};


const isSameCartItem = (
  item: ICartItem,
  target: {
    productId: string;
    sku?: string;
    variationId?: string | null;
    selectedVariants?: Record<string, string>;
  }
) => {
  if (item.productId !== target.productId) return false;
  if (target.variationId || item.variationId) {
    return String(target.variationId || "") === String(item.variationId || "");
  }
  if (target.selectedVariants && item.selectedVariants) {
    return JSON.stringify(item.selectedVariants) === JSON.stringify(target.selectedVariants);
  }
  return item.sku === target.sku;
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action: PayloadAction<{ cart: ICartItem }>) => {
      const { cart } = action.payload;
      const existingItemIndex = state.carts.findIndex((item) =>
        isSameCartItem(item, cart)
      );

      const clampToStock = (qty: number, item: ICartItem) => {
        if (item.trackStock === false) return qty;
        const limit = typeof item.maxStock === "number" && item.maxStock >= 0 ? item.maxStock : null;
        return limit !== null ? Math.min(qty, Math.max(1, limit)) : qty;
      };

      let updatedCart: ICartItem[];
      if (existingItemIndex > -1) {
        updatedCart = [...state.carts];
        const current = updatedCart[existingItemIndex];
        const mergedMeta: ICartItem = {
          ...current,
          maxStock: cart.maxStock ?? current.maxStock,
          trackStock: cart.trackStock ?? current.trackStock,
          freeShipping: cart.freeShipping ?? current.freeShipping,
        };
        updatedCart[existingItemIndex] = {
          ...mergedMeta,
          quantity: clampToStock(current.quantity + cart.quantity, mergedMeta),
        };
      } else {
        updatedCart = [
          ...state.carts,
          { ...cart, quantity: clampToStock(cart.quantity, cart) },
        ];
      }
      state.carts = updatedCart;
      state.totalItems = calculateTotalQuantity(state.carts);
      state.subtotal = calculateSubtotal(state.carts);
    },
    removeToCart: (
      state,
      action: PayloadAction<{
        productId: string;
        sku?: string;
        variationId?: string | null;
        selectedVariants?: Record<string, string>;
      }>
    ) => {
      state.carts = state.carts.filter(
        (item) => !isSameCartItem(item, action.payload)
      );

      state.totalItems = calculateTotalQuantity(state.carts);
      state.subtotal = calculateSubtotal(state.carts);
    },
    toggleCartDroware: (state) => {
      state.open = !state.open;
    },
    updateCartQuantity: (
      state,
      action: PayloadAction<{
        productId: string;
        sku?: string;
        variationId?: string | null;
        selectedVariants?: Record<string, string>;
        quantity: number;
      }>
    ) => {
      const { quantity } = action.payload;

      const itemIndex = state.carts.findIndex((item) =>
        isSameCartItem(item, action.payload)
      );

      if (itemIndex > -1) {
        if (quantity <= 0) {
          state.carts.splice(itemIndex, 1);
        } else {
          const item = state.carts[itemIndex];
          const limit =
            item.trackStock !== false && typeof item.maxStock === "number" && item.maxStock >= 0
              ? item.maxStock
              : null;
          state.carts[itemIndex].quantity = limit !== null ? Math.min(quantity, Math.max(1, limit)) : quantity;
        }
      }

      state.totalItems = calculateTotalQuantity(state.carts);
      state.subtotal = calculateSubtotal(state.carts);
    },

    /** The cart is kept in localStorage: brings its prices up to date with the shop. */
    syncCartPrices: (state, action: PayloadAction<ICurrentItemPrice[]>) => {
      for (const { productId, variationId, ...current } of action.payload) {
        for (const item of state.carts) {
          if (item.productId === productId && (item.variationId || null) === variationId) {
            Object.assign(item, current);
          }
        }
      }
      state.subtotal = calculateSubtotal(state.carts);
    },

    /** The server had fewer pieces than the cart knew of: the quantity can go down, not up. */
    syncCartStock: (
      state,
      action: PayloadAction<{ productId: string; variationId: string | null; available: number }>
    ) => {
      const { productId, variationId, available } = action.payload;
      for (const item of state.carts) {
        if (item.productId === productId && (item.variationId || null) === variationId) {
          item.maxStock = available;
          item.trackStock = true;
        }
      }
    },

    clearShoppingCarts: (state) => {
      state.carts = []
      state.totalItems = 0
      state.subtotal = 0
      state.discount = 0
    }
  },
});

export const { addToCart, removeToCart, toggleCartDroware, updateCartQuantity, syncCartPrices, syncCartStock, clearShoppingCarts } = cartSlice.actions;
export default cartSlice.reducer;
