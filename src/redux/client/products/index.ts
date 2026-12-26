
import { baseApi } from "@/redux/service";
import { IBrand } from "@/redux/service/brand/type";
import { IProductFilterParams } from "./type";
import { IProductListResponse } from "@/redux/service/products/type";


const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getClientProducts : builder.query<IProductListResponse, string>({
      query: (params) => `/client/products?${params}`
    }),
    getShopProducts: builder.infiniteQuery<IProductListResponse, IProductFilterParams, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: ({ meta }) => (meta && meta.page < meta.totalPages ? meta.page + 1 : undefined),
      },
      query: ({ queryArg, pageParam }) => ({
        url: "/client/products/filters",
        params: { ...queryArg, page: pageParam },
      }),
      // Back from a product page the whole list is still there, at the place it was left
      keepUnusedDataFor: 300,
    }),
    getBrandsByCategory: builder.query<{ data: IBrand[] }, string | undefined>({
      query: (category) => ({
        url: "client/products/brands-by-category",
        params: category ? { category } : {},
      }),
    }),
  
  }),
});

export const { useGetClientProductsQuery, useGetShopProductsInfiniteQuery, useGetBrandsByCategoryQuery  } = authApi;
