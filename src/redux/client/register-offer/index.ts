import { baseApi } from "@/redux/service";

const registerOfferApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** Whether the logged-in customer still gets the offer. Asked anew after a login and after an order. */
    getRegisterOffer: builder.query<{ data: { eligible: boolean } }, void>({
      query: () => "/client/register-offer",
      providesTags: ["user", "orders"],
    }),
  }),
});

export const { useGetRegisterOfferQuery } = registerOfferApi;
