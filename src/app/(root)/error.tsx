"use client";

import RetryPage from "@/components/shared/RetryPage";

export default function ShopError({ reset }: { error: Error; reset: () => void }) {
  return <RetryPage reset={reset} />;
}
