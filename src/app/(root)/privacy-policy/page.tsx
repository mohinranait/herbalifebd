import InfoPage, { InfoSection, infoMetadata } from "@/components/shared/InfoPage";
import { getAppSetting } from "@/lib/get-app-setting";
import { shopContact } from "@/lib/shop-contact";
import { socialLoginOn } from "@/lib/social-login-keys";

export const dynamic = "force-dynamic"; // no database at build time; the texts come from the cache

export const generateMetadata = () =>
  infoMetadata("/privacy-policy", "প্রাইভেসি পলিসি", "আমরা কোন তথ্য নিই, কেন নিই এবং কার সাথে শেয়ার করি।");

export default async function PrivacyPage() {
  const [setting, google, facebook] = await Promise.all([
    getAppSetting(),
    socialLoginOn("google"),
    socialLoginOn("facebook"),
  ]);
  const { name } = shopContact(setting);
  const tracking = setting?.tracking;
  const measures = tracking?.metaPixelEnabled || tracking?.metaCapiEnabled || tracking?.ga4Enabled || tracking?.gtmEnabled;

  const socialLogin = google || facebook;

  return (
    <InfoPage title="প্রাইভেসি পলিসি" intro={`${name} আপনার কোন তথ্য নেয় এবং সেগুলো দিয়ে কী করে।`}>
      <InfoSection title="আমরা কোন তথ্য নিই">
        <ul>
          <li>অর্ডার দিলে: নাম, মোবাইল নম্বর, ঠিকানা এবং আপনার লেখা নোট।</li>
          <li>বিকাশ বা নগদে টাকা পাঠালে: Transaction ID। কার্ডের তথ্য বা পিন আমরা কখনো চাই না।</li>
          <li>অ্যাকাউন্ট খুললে: নাম, মোবাইল নম্বর এবং পাসওয়ার্ড। পাসওয়ার্ড এমনভাবে রাখা হয় যে আমরাও সেটি পড়তে পারি না।</li>
          {socialLogin && (
            <li>
              Google বা Facebook দিয়ে লগইন করলে: তাদের কাছ থেকে আপনার নাম, ইমেইল এবং অ্যাকাউন্টের আইডি। আপনার পাসওয়ার্ড,
              বন্ধু তালিকা বা পোস্ট আমরা পাই না।
            </li>
          )}
          <li>মেসেজ, প্রশ্ন বা রিভিউ পাঠালে: আপনি যা লেখেন। প্রকাশিত প্রশ্ন ও রিভিউয়ের সাথে আপনার নাম দেখা যায়, মোবাইল নম্বর নয়।</li>
        </ul>
      </InfoSection>

      <InfoSection title="কেন নিই">
        <p>অর্ডার পৌঁছে দিতে, আপনার সাথে যোগাযোগ করতে এবং কোনো সমস্যা হলে সমাধান করতে।</p>
      </InfoSection>

      <InfoSection title="কার সাথে শেয়ার করি">
        <ul>
          <li>কুরিয়ার: পণ্য পৌঁছে দেওয়ার জন্য নাম, মোবাইল নম্বর ও ঠিকানা।</li>
          {measures && (
            <li>
              Meta (Facebook) ও Google: বিজ্ঞাপনের ফলাফল বোঝার জন্য কোন পণ্য দেখা বা কেনা হয়েছে, ব্রাউজার ও IP
              ঠিকানা, এবং আপনার নাম, মোবাইল নম্বর ও ঠিকানার সাংকেতিক (hash করা) রূপ।
            </li>
          )}
        </ul>
      </InfoSection>

      <InfoSection title="কুকি ও ব্রাউজারে রাখা তথ্য">
        <p>
          লগইন রাখতে একটি কুকি ব্যবহার হয়। আপনার কার্ট ও উইশলিস্ট আপনার নিজের ব্রাউজারে জমা থাকে।
          {measures && " Meta ও Google তাদের নিজস্ব কুকিও ব্যবহার করতে পারে।"}
        </p>
      </InfoSection>

      <InfoSection title="আপনার তথ্য দেখা, ঠিক করা বা মুছে ফেলা">
        <p>আপনার তথ্য জানতে, ঠিক করতে বা মুছে ফেলতে চাইলে নিচের নম্বর বা ইমেইলে আমাদের জানান।</p>
        {socialLogin && (
          <p>
            Google বা Facebook দিয়ে খোলা অ্যাকাউন্ট মুছতে চাইলে আমাদের আপনার নাম ও ইমেইল জানান, আমরা অ্যাকাউন্টসহ সেখান থেকে
            পাওয়া সব তথ্য মুছে দেব। চাইলে আপনার Google বা Facebook সেটিংস থেকেও আমাদের অ্যাপের অনুমতি তুলে নিতে পারেন।
          </p>
        )}
      </InfoSection>
    </InfoPage>
  );
}
