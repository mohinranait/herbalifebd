import OffersContent from "./OffersContent";
import { pageMetadata } from "@/lib/page-metadata";
import { OFFERS_QUERY } from "@/lib/product-list-queries";
import { getProductList, safe } from "@/lib/storefront-data";
import QueryHydrator from "@/providers/QueryHydrator";

export const dynamic = "force-dynamic"; // no database at build time; the lists come from the cache

export const generateMetadata = () =>
  pageMetadata({
    path: "/offers",
    title: "অফার ও ডিসকাউন্ট",
    description: "এখন যেসব পণ্যে ছাড় চলছে সেগুলো এক জায়গায়। অফার শেষ হওয়ার আগেই অর্ডার করুন।",
  });

export default async function OffersPage() {
  const products = await safe(getProductList({ page: 1, limit: 100, type: "offer" }), null);
  return (
    <>
      <QueryHydrator entries={[{ endpointName: "getClientProducts", arg: OFFERS_QUERY, value: products }]} />
      <OffersContent />
    </>
  );
}
