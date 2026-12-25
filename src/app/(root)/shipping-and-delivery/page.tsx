import InfoPage, { InfoSection, infoMetadata } from "@/components/shared/InfoPage";
import { getAppSetting } from "@/lib/get-app-setting";
import { CHECK_BEFORE_PAYING, DELIVERY_TIME, RETURN_POLICY, deliveryCharge } from "@/lib/ordering-faqs";

export const dynamic = "force-dynamic"; // no database at build time; the texts come from the cache

export const generateMetadata = () =>
  infoMetadata("/shipping-and-delivery", "ডেলিভারি ও রিটার্ন পলিসি", "ডেলিভারি চার্জ, কত দিনে পণ্য পাবেন, এবং পণ্যে সমস্যা হলে কী করবেন।");

export default async function ShippingPage() {
  const setting = await getAppSetting();
  const charge = deliveryCharge(setting);

  return (
    <InfoPage title="ডেলিভারি ও রিটার্ন পলিসি">
      {charge && (
        <InfoSection title="ডেলিভারি চার্জ">
          <p>{charge}</p>
          <p>কিছু পণ্যে ডেলিভারি ফ্রি থাকে, সেটি পণ্যের পাতায় লেখা থাকে। অর্ডার দেওয়ার আগে চেকআউটে মোট খরচ দেখতে পাবেন।</p>
        </InfoSection>
      )}

      <InfoSection title="কত দিনে পণ্য পাবেন">
        <p>{DELIVERY_TIME}</p>
        <p>কুরিয়ার বা আবহাওয়ার কারণে কখনো বেশি সময় লাগতে পারে।</p>
      </InfoSection>

      <InfoSection title="পণ্য বুঝে নেওয়া">
        <p>{CHECK_BEFORE_PAYING}</p>
      </InfoSection>

      <InfoSection title="ফেরত ও বদল">
        <p>{RETURN_POLICY}</p>
        <p>কল করার সময় ইনভয়েস নম্বর এবং পণ্যের ছবি কাছে রাখুন, তাহলে দ্রুত সমাধান করা যায়।</p>
      </InfoSection>
    </InfoPage>
  );
}
