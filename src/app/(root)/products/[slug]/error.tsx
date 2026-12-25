"use client";

import RetryPage from "@/components/shared/RetryPage";

export default function ProductError({ reset }: { error: Error; reset: () => void }) {
  return <RetryPage reset={reset} title="পণ্যটি এই মুহূর্তে লোড করা যায়নি" />;
}
