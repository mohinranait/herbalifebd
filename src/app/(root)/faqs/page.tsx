import InfoPage, { infoMetadata } from "@/components/shared/InfoPage";
import { getAppSetting } from "@/lib/get-app-setting";
import Faqs from "@/components/shared/Faqs";
import { orderingFaqs } from "@/lib/ordering-faqs";
import { getFaqList, safe } from "@/lib/storefront-data";

export const dynamic = "force-dynamic"; // no database at build time; the texts come from the cache

export const generateMetadata = () =>
  infoMetadata("/faqs", "প্রশ্ন ও উত্তর", "অর্ডার, ডেলিভারি, পেমেন্ট ও পণ্য ফেরত নিয়ে সাধারণ প্রশ্নের উত্তর।");

export default async function FaqsPage() {
  const [setting, faqs] = await Promise.all([getAppSetting(), safe(getFaqList(), [])]);

  return (
    <InfoPage title="প্রশ্ন ও উত্তর" intro="এখানে উত্তর না পেলে আমাদের কল করুন অথবা মেসেজ পাঠান।">
      {/* The admin's own questions, or the usual ones about ordering while there are none */}
      <Faqs items={faqs.length > 0 ? faqs : orderingFaqs(setting)} />
    </InfoPage>
  );
}
