
import CommentModal from '@/components/modals/CommentModal'
import CallButton from '@/components/shared/CallButton'

import EcommerceCartDrawer from '@/components/shared/CartDroware'
import Footer from '@/components/shared/Footer'
import Header from '@/components/shared/Header'
import MessengerButton from '@/components/shared/MessengerButton'
import BottomNav from '@/components/shared/MobileNavigation'
import FloatingCartButton from '@/components/shared/PriceCartButton'
import ScrollToTop from '@/components/shared/ScrollToTop'
import WhatsAppButton from '@/components/shared/WhatsAppButton'
import ThemeStyle from '@/components/shared/ThemeStyle'
import TrackingScripts from '@/components/shared/TrackingScripts'
import { BASE_URL } from '@/lib/envSecret'
import { getAppSetting, getAppSettingForMeta } from '@/lib/get-app-setting'
import { getBrandList, getCategoryList, hasOffers, safe } from '@/lib/storefront-data'
import QueryHydrator from '@/providers/QueryHydrator'
import { Metadata } from 'next'
import React, { Suspense } from 'react'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getAppSettingForMeta();
  
  // আপনার ডোমেইন বা BASE_URL ভ্যালিড তা নিশ্চিত করুন
  const siteUrl = BASE_URL || "http://localhost:3000";

   const imageUrl = settings?.ogImage || settings?.logo || '';

  // ইউআরএল এর শেষ অংশ থেকে এক্সটেনশন (যেমন: jpg, png, webp) বের করার লজিক
  const extension = imageUrl ? imageUrl.split('.').pop()?.split(/[?#]/)[0]?.toLowerCase() : '';

  // এক্সটেনশন অনুযায়ী সঠিক MIME Type সেট করা
  let imageType = "image/jpeg"; // ডিফল্ট টাইপ
  if (extension === "png") {
    imageType = "image/png";
  } else if (extension === "webp") {
    imageType = "image/webp";
  } else if (extension === "gif") {
    imageType = "image/gif";
  }


  const codeOf = (pasted?: string | null) =>
    pasted?.match(/content=["']([^"']+)/)?.[1] || (pasted?.includes("<") ? "" : pasted?.trim());
  const googleCode = codeOf(settings?.tracking?.googleSiteVerification);
  const facebookCode = codeOf(settings?.tracking?.metaDomainVerification);

  return {
    // ১. এটি অবশ্যই যোগ করতে হবে
    metadataBase: new URL(siteUrl), 

    title: settings?.metaTitle || settings?.siteName || "Online Store",
    description: settings?.metaDescription || settings?.siteDescription || "Online shopping in Bangladesh with cash on delivery.",
    keywords: settings?.metaKeyword || '',
    icons: {
      icon: settings?.favicon || "/favicon.ico",
      shortcut: settings?.favicon || "/favicon.ico",
      apple: settings?.favicon || "/favicon.ico",
    },
    openGraph: {
      type: "website",
      siteName: settings?.siteName,
      title: settings?.metaTitle,
      description: settings?.metaDescription,
      images: imageUrl
        ? [
            {
              url: imageUrl,
              secureUrl: imageUrl, // HTTPS লিংকের জন্য এটি সাহায্য করে
              type: imageType,
              alt: settings?.siteName || "Online store",
            },
          ]
        : [],
    },
    // Google Search Console (Admin → Settings → SEO): the code, or the whole tag it stands in
    ...(googleCode ? { verification: { google: googleCode } } : {}),
    // Meta Business Suite → Brand safety → Domains: the code or the whole tag as well
    ...(facebookCode ? { other: { "facebook-domain-verification": facebookCode } } : {}),
  };
}


type Props = {
  children: React.ReactNode
}
const MyRootLayout = async ({ children }: Props) => {
  // Loaded once on the server (cached) and handed to the header, logo, marquee,
  // mobile menu, floating buttons... so none of them fetches after the page loads.
  const [settings, categories, brands, offers] = await Promise.all([
    getAppSetting(),
    safe(getCategoryList(), null),
    safe(getBrandList(30), null),
    safe(hasOffers(), false),
  ]);
  // The links to the brands on the home page: only while there are some
  const hasBrands = Boolean(brands?.data?.length);

  return (
    <main className='min-h-screen bg-background'>
      <Suspense fallback={null}>
        <TrackingScripts tracking={settings?.tracking} />
      </Suspense>
      <ThemeStyle themeColor={settings?.themeColor} />
      <QueryHydrator
        entries={[
          { endpointName: 'getAppSetting', value: settings },
          { endpointName: 'getCategories', arg: 'status=true&isDelete=false&hasProducts=true', value: categories },
        ]}
      />
      <Header hasBrands={hasBrands} hasOffers={offers} />
      {/* <EcommerceHeader /> */}
      {children}
      <Footer hasBrands={hasBrands} hasOffers={offers} />
      <BottomNav />
      <EcommerceCartDrawer />
      <ScrollToTop />
      <WhatsAppButton />
      <MessengerButton />
      <FloatingCartButton />
      <CommentModal />
      <CallButton />
    </main>
  )
}

export default MyRootLayout