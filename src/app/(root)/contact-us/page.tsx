import ContactUsComponent from "./components/ContactUsComponent";
import { pageMetadata } from "@/lib/page-metadata";

export const dynamic = "force-dynamic"; // no database at build time; the texts come from the cache

export const generateMetadata = () =>
  pageMetadata({
    path: "/contact-us",
    title: "যোগাযোগ",
    description: "অর্ডার, ডেলিভারি বা পণ্য নিয়ে কোনো প্রশ্ন আছে? ফোন, WhatsApp বা মেসেজে আমাদের জানান।",
  });

const ContactUsPage = () => {
  return (
   <ContactUsComponent />
  );
};


export default ContactUsPage;
