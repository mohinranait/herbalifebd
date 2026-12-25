import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/lib/ordering-faqs";

/** A list of questions; a click opens the answer. */
export default function Faqs({ items }: { items: FaqItem[] }) {
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <details
          key={index}
          open={index === 0}
          className="group rounded-xl border border-slate-200 bg-white open:border-brand-border"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
            <h3 className="text-sm font-bold text-slate-800 group-open:text-brand sm:text-base">{item.title}</h3>
            <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 px-4 pb-5 text-sm leading-relaxed text-slate-600 sm:px-6">
            {item.contents?.map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
