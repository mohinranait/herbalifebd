import { configureStore } from "@reduxjs/toolkit";
import {
  persistStore,
  persistReducer,
} from "redux-persist";

import storage from "redux-persist/lib/storage";

import { baseApi } from "./service";

import authReducer from "@/redux/features/authSlice";
import uiReducer from "@/redux/features/uiSlice";
import cartReducer from "@/redux/features/cartSlice";
import wishlistReducer from "@/redux/features/wishlistSlice";

/* -------------------------------------------------------------------------- */
/*                               Persist Config                               */
/* -------------------------------------------------------------------------- */

const cartPersistConfig = {
  key: "cart",
  storage,
};

const persistedCartReducer = persistReducer(
  cartPersistConfig,
  cartReducer
);

const wishlistPersistConfig = {
  key: "wishlist",
  storage,
};

const persistedWishlistReducer = persistReducer(
  wishlistPersistConfig,
  wishlistReducer
);

/* -------------------------------------------------------------------------- */
/*                                   Store                                    */
/* -------------------------------------------------------------------------- */

export const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,

    auth: authReducer,

    cart: persistedCartReducer,

    wishlist: persistedWishlistReducer,

    ui: uiReducer,
  },

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(baseApi.middleware),
});

/* -------------------------------------------------------------------------- */
/*                                 Persistor                                  */
/* -------------------------------------------------------------------------- */

// manualPersist: the saved cart is restored by ReduxProvider after hydration
// (persistor.persist()), never before the first render.
export const persistor = persistStore(
  store,
  { manualPersist: true } as unknown as Parameters<typeof persistStore>[1]
);

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export type RootState = ReturnType<
  typeof store.getState
>;

export type AppDispatch = typeof store.dispatch;