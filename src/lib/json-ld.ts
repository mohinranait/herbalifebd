import { BASE_URL } from "@/lib/envSecret";
import type { IAppSettings } from "@/models/app-setting";
import { shopContact } from "@/lib/shop-contact";

/** For a <script type="application/ld+json">: "</script>" in a name must not end that script. */
export const jsonLdText = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");

/** Home › category › product: Google shows this path in place of the address. */
export function breadcrumbJsonLd(crumbs: { name: string; path: string }[]): string {
  return jsonLdText({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "হোম", path: "" }, ...crumbs].map(({ name, path }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: `${BASE_URL}${path}`,
    })),
  });
}

/** Who the shop is, for the home page: its name, logo, phone number and social pages. */
export function shopJsonLd(setting: IAppSettings | null): string {
  const { name, phone } = shopContact(setting);
  const { street, city, country } = setting?.address ?? {};
  const social = Object.values(setting?.socialLinks ?? {}).filter(
    (link): link is string => typeof link === "string" && link.startsWith("http")
  );

  return jsonLdText({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OnlineStore",
        "@id": `${BASE_URL}/#shop`,
        name,
        url: BASE_URL,
        ...(setting?.logo ? { logo: setting.logo } : {}),
        ...(setting?.metaDescription ? { description: setting.metaDescription } : {}),
        ...(phone ? { contactPoint: { "@type": "ContactPoint", telephone: phone, contactType: "customer service" } } : {}),
        ...(street || city
          ? {
              address: {
                "@type": "PostalAddress",
                ...(street ? { streetAddress: street } : {}),
                ...(city ? { addressLocality: city } : {}),
                addressCountry: country || "BD",
              },
            }
          : {}),
        ...(social.length ? { sameAs: social } : {}),
      },
      { "@type": "WebSite", "@id": `${BASE_URL}/#website`, name, url: BASE_URL, publisher: { "@id": `${BASE_URL}/#shop` } },
    ],
  });
}
