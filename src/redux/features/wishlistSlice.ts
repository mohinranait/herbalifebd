import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { IProduct } from "../service/products/type";

type TWishlistState = {
  items: IProduct[];
};

const initialState: TWishlistState = {
  items: [],
};

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState,
  reducers: {
    toggleWishlist: (state, action: PayloadAction<IProduct>) => {
      const product = action.payload;
      const index = state.items.findIndex((item) => item.id === product.id);
      if (index > -1) {
        state.items.splice(index, 1);
      } else {
        state.items.unshift(product);
      }
    },
    removeFromWishlist: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
    clearWishlist: (state) => {
      state.items = [];
    },
  },
});

export const { toggleWishlist, removeFromWishlist, clearWishlist } = wishlistSlice.actions;
export default wishlistSlice.reducer;
