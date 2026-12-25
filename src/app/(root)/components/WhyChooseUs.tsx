import { iconMap } from "@/lib/iconMap";
import { getShopTexts, safe } from "@/lib/storefront-data";
import { Award } from "lucide-react";

/** "Why choose us" of Admin → Site Content. */
export default async function WhyChooseUs() {
  const texts = await safe(getShopTexts(), null);
  const whyChooseUs = texts?.whyChooseUs;
  if (!whyChooseUs) return null;

  return (
    <section className="py-6 lg:py-12">
      <div className="container mx-auto px-4">
        <div className="mb-6 text-center lg:mb-10">
          <p className="font-semibold text-brand">{whyChooseUs.title}</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-800 lg:text-3xl">{whyChooseUs.heading}</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {whyChooseUs.items.map((item, i) => {
            const Icon = iconMap[item.icon] ?? Award;
            return (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-light text-brand">
                  <Icon />
                </div>
                <h3 className="mb-2 font-bold text-slate-800">{item.title}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{item.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
