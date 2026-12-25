"use client";

import { startTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import StatusPage, { STATUS_BUTTON } from "./StatusPage";

type Props = { reset: () => void; title?: string };

/** Something could not be loaded (the database did not answer). It is not a "not found". */
export default function RetryPage({ reset, title = "পাতাটি এই মুহূর্তে লোড করা যায়নি" }: Props) {
  const router = useRouter();

  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <StatusPage title={title} text="ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।">
      <button type="button" onClick={retry} className={STATUS_BUTTON}>
        <RotateCw className="h-4 w-4" />
        আবার চেষ্টা করুন
      </button>
    </StatusPage>
  );
}
