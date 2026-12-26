import CategoriesContent from "./CategoriesContent";
import { pageMetadata } from "@/lib/page-metadata";

export const dynamic = "force-dynamic"; // no database at build time; the lists come from the cache

export const generateMetadata = () =>
  pageMetadata({
    path: "/categories",
    title: "সব ক্যাটাগরি",
    description: "সব ক্যাটাগরি এক জায়গায়। পছন্দের ক্যাটাগরি বেছে নিন, দাম দেখুন এবং ঘরে বসেই অর্ডার করুন।",
  });

export default function CategoriesPage() {
  return <CategoriesContent />;
}
