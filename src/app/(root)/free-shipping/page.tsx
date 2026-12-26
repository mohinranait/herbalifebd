import FreeShippingContent from "./FreeShippingContent";
import { pageMetadata } from "@/lib/page-metadata";
import { FREE_SHIPPING_QUERY } from "@/lib/product-list-queries";
import { getProductList, safe } from "@/lib/storefront-data";
import QueryHydrator from "@/providers/QueryHydrator";

export const dynamic = "force-dynamic"; // no database at build time; the lists come from the cache

export const generateMetadata = () =>
  pageMetadata({
    path: "/free-shipping",
    title: "ফ্রি ডেলিভারির পণ্য",
    description: "এই পণ্যগুলোতে কোনো ডেলিভারি চার্জ নেই। শুধু পণ্যের দাম দিন, আমরা আপনার ঠিকানায় পৌঁছে দেব।",
  });

export default async function FreeShippingPage() {
  const products = await safe(getProductList({ page: 1, limit: 100, type: "freeshipping" }), null);
  return (
    <>
      <QueryHydrator entries={[{ endpointName: "getClientProducts", arg: FREE_SHIPPING_QUERY, value: products }]} />
      <FreeShippingContent />
    </>
  );
}
