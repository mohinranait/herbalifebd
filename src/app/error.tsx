"use client";

import RetryPage from "@/components/shared/RetryPage";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return <RetryPage reset={reset} />;
}
