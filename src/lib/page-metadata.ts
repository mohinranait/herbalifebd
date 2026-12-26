import type { Metadata } from "next";
import { BASE_URL } from "@/lib/envSecret";
import { getAppSetting } from "@/lib/get-app-setting";
import { shopContact } from "@/lib/shop-contact";

type PageInfo = {
  /** The one address of this page, without the shop's domain */
  path: string;
  title: string;
  description: string;
  /** A picture for a shared link; the picture of the shop when there is none */
  image?: string | null;
};

/**
 * What Google and a shared link show of a page. Title, address and picture always belong
 * together: a page that leaves some out would show those of the home page.
 */
export async function pageMetadata({ path, title, description, image }: PageInfo): Promise<Metadata> {
  const setting = await getAppSetting();
  const { name } = shopContact(setting);
  const url = `${BASE_URL}${path}`;
  const picture = image || setting?.ogImage || setting?.logo;
  const fullTitle = `${title} | ${name}`;

  return {
    title: fullTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: name,
      title: fullTitle,
      description,
      url,
      ...(picture ? { images: [{ url: picture, alt: title }] } : {}),
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, ...(picture ? { images: [picture] } : {}) },
  };
}
