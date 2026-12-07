import { baseApi } from "../index";

export interface IProductQuestion {
  id: string;
  productId: string;
  userId?: string | null;
  userName: string;
  userPhone?: string | null;
  question: string;
  answer?: string | null;
  answeredAt?: string | null;
  isPublished?: boolean | null;
  createdAt?: string;
  updatedAt?: string;
  product?: { id: string; name: string; slug: string } | null;
}

const questionsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProductQuestions: builder.query<{ success: boolean; data: IProductQuestion[] }, string>({
      query: (productId) => `/client/questions?productId=${productId}`,
      providesTags: ["questions"],
    }),
    askProductQuestion: builder.mutation<
      { success: boolean; message?: string; data: IProductQuestion },
      { productId: string; userName: string; userPhone?: string; question: string }
    >({
      query: (body) => ({
        url: "/client/questions",
        method: "POST",
        body,
      }),
      invalidatesTags: ["questions"],
    }),
    getAdminQuestions: builder.query<{ success: boolean; data: IProductQuestion[] }, void>({
      query: () => "/admin/questions",
      providesTags: ["questions"],
    }),
    updateAdminQuestion: builder.mutation<
      { success: boolean; message?: string; data: IProductQuestion },
      { id: string; answer?: string | null; isPublished?: boolean }
    >({
      query: ({ id, ...payload }) => ({
        url: `/admin/questions/${id}`,
        method: "PATCH",
        body: payload,
      }),
      invalidatesTags: ["questions"],
    }),
    deleteAdminQuestion: builder.mutation<{ success: boolean; message?: string }, string>({
      query: (id) => ({
        url: `/admin/questions/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["questions"],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetProductQuestionsQuery,
  useAskProductQuestionMutation,
  useGetAdminQuestionsQuery,
  useUpdateAdminQuestionMutation,
  useDeleteAdminQuestionMutation,
} = questionsApi;
