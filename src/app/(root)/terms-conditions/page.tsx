import InfoPage, { InfoSection, infoMetadata } from "@/components/shared/InfoPage";
import { getAppSetting } from "@/lib/get-app-setting";
import Link from "next/link";
import { shopContact } from "@/lib/shop-contact";

export const dynamic = "force-dynamic"; // no database at build time; the texts come from the cache

export const generateMetadata = () =>
  infoMetadata("/terms-conditions", "শর্তাবলী ও নিয়মাবলী", "অর্ডার, মূল্য, পেমেন্ট, ডেলিভারি ও অ্যাকাউন্ট ব্যবহারের নিয়ম।");

export default async function TermsPage() {
  const setting = await getAppSetting();
  const { name } = shopContact(setting);
  const pay = setting?.paymentMethods;
  const methods = [pay?.cod !== false && "ক্যাশ অন ডেলিভারি", pay?.bKash?.enabled && "বিকাশ", pay?.nagad?.enabled && "নগদ"]
    .filter(Boolean)
    .join(", ");
  const mobilePayment = pay?.bKash?.enabled || pay?.nagad?.enabled;

  return (
    <InfoPage
      title="শর্তাবলী ও নিয়মাবলী"
      intro={`${name} থেকে কেনাকাটা করলে নিচের নিয়মগুলো প্রযোজ্য হবে।`}
    >
      <InfoSection title="অর্ডার">
        <ul>
          <li>সঠিক নাম, মোবাইল নম্বর ও ঠিকানা দিন। ভুল তথ্যের কারণে ডেলিভারি না হতে পারে।</li>
          <li>অর্ডার নিশ্চিত করতে আমরা আপনাকে কল করতে পারি।</li>
          <li>অর্ডার বদলাতে বা বাতিল করতে চাইলে যত দ্রুত সম্ভব আমাদের জানান।</li>
        </ul>
      </InfoSection>

      <InfoSection title="মূল্য ও স্টক">
        <ul>
          <li>অর্ডার দেওয়ার সময় চেকআউটে যে মোট মূল্য দেখানো হয়, সেটিই প্রযোজ্য।</li>
          <li>স্টক শেষ হলে বা মূল্য বদলালে অর্ডার নেওয়ার আগেই আপনাকে জানানো হয়।</li>
        </ul>
      </InfoSection>

      <InfoSection title="পেমেন্ট">
        <ul>
          <li>পেমেন্টের মাধ্যম: {methods || "ক্যাশ অন ডেলিভারি"}।</li>
          {mobilePayment && <li>মোবাইলে টাকা পাঠালে সঠিক Transaction ID দিন। পেমেন্ট মিলিয়ে দেখার পর অর্ডার পাঠানো হয়।</li>}
        </ul>
      </InfoSection>

      <InfoSection title="ডেলিভারি ও ফেরত">
        <p>
          বিস্তারিত দেখুন{" "}
          <Link href="/shipping-and-delivery" className="font-semibold text-brand hover:underline">
            ডেলিভারি ও রিটার্ন পলিসি
          </Link>{" "}
          পাতায়।
        </p>
      </InfoSection>

      <InfoSection title="অ্যাকাউন্ট, রিভিউ ও প্রশ্ন">
        <ul>
          <li>আপনার পাসওয়ার্ড কাউকে দেবেন না।</li>
          <li>পণ্য হাতে পাওয়ার পর রিভিউ দেওয়া যায়। রিভিউ ও প্রশ্ন যাচাই করে প্রকাশ করা হয়।</li>
          <li>ভুয়া অর্ডার বা অপব্যবহার হলে অ্যাকাউন্ট বন্ধ করা হতে পারে।</li>
        </ul>
      </InfoSection>

      <InfoSection title="নিয়মের পরিবর্তন">
        <p>প্রয়োজনে এই নিয়ম বদলানো হতে পারে। বদলালে নতুন নিয়ম এই পাতায় থাকবে।</p>
      </InfoSection>
    </InfoPage>
  );
}
