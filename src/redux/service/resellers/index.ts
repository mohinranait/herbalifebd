import { TResellerForm } from "@/components/validations/reseller";
import { baseApi } from "..";
import { IReseller, IResellerListResponse } from "./type";

export const resellerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getResellers: builder.query<IResellerListResponse, void>({
      query: () => "/admin/resellers",
      // "products": the list carries a product count per reseller
      providesTags: ["resellers", "products"],
    }),

    createReseller: builder.mutation<{ data: IReseller }, TResellerForm>({
      query: (payload) => ({ url: "/admin/resellers", method: "POST", body: payload }),
      invalidatesTags: ["resellers"],
    }),

    updateReseller: builder.mutation<{ data: IReseller }, { id: string; payload: TResellerForm }>({
      query: ({ id, payload }) => ({ url: `/admin/resellers/${id}`, method: "PUT", body: payload }),
      invalidatesTags: ["resellers", "products"],
    }),

    deleteReseller: builder.mutation<{ data: IReseller }, string>({
      query: (id) => ({ url: `/admin/resellers/${id}`, method: "DELETE" }),
      invalidatesTags: ["resellers"],
    }),
  }),
});

export const {
  useGetResellersQuery,
  useCreateResellerMutation,
  useUpdateResellerMutation,
  useDeleteResellerMutation,
} = resellerApi;
