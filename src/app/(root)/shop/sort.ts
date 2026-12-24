export const SORT_OPTIONS = [
  { value: "default", label: "ফিচার্ড / জনপ্রিয়" },
  { value: "bestselling", label: "সর্বাধিক বিক্রিত" },
  { value: "price_asc", label: "মূল্য: কম থেকে বেশি" },
  { value: "price_desc", label: "মূল্য: বেশি থেকে কম" },
  { value: "rating", label: "টপ রেটেড" },
  { value: "newest", label: "নতুন আগমন" },
];

/** The order a "see all" link asks for: /shop?type=bestselling, /shop?type=new */
export function sortForType(type: string | null | undefined): string {
  if (type === "bestselling") return "bestselling";
  if (type === "new") return "newest";
  return "default";
}
