import { baseApi } from "../index";

export interface ICouponRecord {
  id: string;
  code: string;
  description?: string | null;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount?: number | null;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  usedCount?: number | null;
  expiresAt?: string | null;
  isActive?: boolean | null;
  createdAt?: string;
  updatedAt?: string;
}

const couponsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCoupons: builder.query<{ success: boolean; data: ICouponRecord[] }, void>({
      query: () => ({
        url: "/admin/coupons",
        method: "GET",
      }),
      providesTags: ["coupons"],
    }),
    createCoupon: builder.mutation<{ success: boolean; data: ICouponRecord; message?: string }, Partial<ICouponRecord>>({
      query: (payload) => ({
        url: "/admin/coupons",
        method: "POST",
        body: payload,
      }),
      invalidatesTags: ["coupons"],
    }),
    updateCoupon: builder.mutation<{ success: boolean; data: ICouponRecord; message?: string }, { id: string; payload: Partial<ICouponRecord> }>({
      query: ({ id, payload }) => ({
        url: `/admin/coupons/${id}`,
        method: "PATCH",
        body: payload,
      }),
      invalidatesTags: ["coupons"],
    }),
    deleteCoupon: builder.mutation<{ success: boolean; message?: string }, string>({
      query: (id) => ({
        url: `/admin/coupons/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["coupons"],
    }),
    validateCoupon: builder.mutation<
      {
        success: boolean;
        message?: string;
        data?: { code: string; discountType: string; discountValue: number; discountAmount: number };
      },
      { code: string; subtotal: number }
    >({
      query: (body) => ({
        url: "/client/coupons/validate",
        method: "POST",
        body,
      }),
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetCouponsQuery,
  useCreateCouponMutation,
  useUpdateCouponMutation,
  useDeleteCouponMutation,
  useValidateCouponMutation,
} = couponsApi;
