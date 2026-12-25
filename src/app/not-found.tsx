import Link from "next/link";
import StatusPage, { STATUS_BUTTON } from "@/components/shared/StatusPage";

export default function NotFound() {
  return (
    <StatusPage title="পাতাটি খুঁজে পাওয়া যায়নি" text="লিংকটি ভুল হতে পারে, অথবা পাতাটি আর নেই।">
      <Link href="/shop" className={STATUS_BUTTON}>
        সব পণ্য দেখুন
      </Link>
      <Link
        href="/"
        className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-6 text-sm font-bold text-slate-700 hover:border-brand hover:text-brand"
      >
        হোম পেজ
      </Link>
    </StatusPage>
  );
}
