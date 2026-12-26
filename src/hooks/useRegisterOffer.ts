import { useAppSelector } from "@/hooks/hooks";
import { offerDiscount, registerOffer } from "@/lib/register-offer";
import { useGetRegisterOfferQuery } from "@/redux/client/register-offer";
import { useGetAppSettingQuery } from "@/redux/service/setting";

/** The discount for customers with an account, as it is for this visitor. */
export function useRegisterOffer() {
  const { data: setting } = useGetAppSettingQuery();
  const user = useAppSelector((state) => state.auth.user);
  const offer = registerOffer(setting);

  const isCustomer = Boolean(user?.id) && user?.role !== "Admin";
  const { data } = useGetRegisterOfferQuery(undefined, { skip: !offer || !isCustomer });
  const eligible = Boolean(offer && isCustomer && data?.data?.eligible);

  return {
    percent: offer?.percent ?? 0,
    firstOrderOnly: offer?.firstOrderOnly ?? false,
    /** A visitor who is not logged in: an account would get them the discount */
    forGuest: Boolean(offer && !user?.id),
    /** A customer whose next order gets the discount */
    eligible,
    /** What the offer is worth on this amount, for whoever gets it */
    worth: (amount: number) => (offer ? offerDiscount(offer, amount) : 0),
  };
}
