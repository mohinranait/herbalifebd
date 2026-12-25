import InfoPage, { InfoSection, infoMetadata } from "@/components/shared/InfoPage";
import { getAppSetting } from "@/lib/get-app-setting";
import { shopContact } from "@/lib/shop-contact";
import { getShopTexts, safe } from "@/lib/storefront-data";

export const dynamic = "force-dynamic"; // no database at build time; the texts come from the cache

export const generateMetadata = () =>
  infoMetadata("/about-us", "আমাদের সম্পর্কে", "আমরা কারা, কী বিক্রি করি এবং কীভাবে আমাদের সাথে যোগাযোগ করবেন।");

export default async function AboutUsPage() {
  const [setting, texts] = await Promise.all([getAppSetting(), safe(getShopTexts(), null)]);
  const { name } = shopContact(setting);
  const { company, whyChooseUs } = texts ?? {};
  const description = setting?.siteDescription?.trim();

  return (
    <InfoPage title="আমাদের সম্পর্কে">
      <InfoSection title={company?.heading || name}>
        {company ? company.paragraphs.map((text, i) => <p key={i}>{text}</p>) : <p>{description}</p>}
      </InfoSection>

      {whyChooseUs && (
        <InfoSection title={whyChooseUs.heading || whyChooseUs.title}>
          <ul>
            {whyChooseUs.items.map((item, i) => (
              <li key={i}>
                <strong className="text-slate-800">{item.title}:</strong> {item.description}
              </li>
            ))}
          </ul>
        </InfoSection>
      )}
    </InfoPage>
  );
}
