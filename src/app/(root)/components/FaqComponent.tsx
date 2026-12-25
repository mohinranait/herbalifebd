import Faqs from "@/components/shared/Faqs";
import SectionHeader from "@/components/shared/SectionHeader";
import { getFaqList, safe } from "@/lib/storefront-data";

/** The first questions of Admin → FAQ. */
export default async function FaqSection() {
  const faqs = await safe(getFaqList(), []);
  if (faqs.length === 0) return null;

  return (
    <section className="py-4 md:py-6">
      <SectionHeader
        title="সাধারণ কিছু প্রশ্ন"
        titleKey="faq-section-title"
        seeAllLink="/faqs"
        seeAllText="সবগুলো দেখুন"
        seeAllKey="see-all-text"
      />
      <div className="container mx-auto px-2 md:px-4">
        <Faqs items={faqs.slice(0, 6)} />
      </div>
    </section>
  );
}
