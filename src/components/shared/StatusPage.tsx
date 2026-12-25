import type { ReactNode } from "react";

/** A page that says why there is nothing here, with the way onward as its children. */
export default function StatusPage({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-xl font-bold text-slate-800 sm:text-2xl">{title}</h1>
      <p className="max-w-md text-sm leading-relaxed text-slate-500">{text}</p>
      <div className="flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

export const STATUS_BUTTON =
  "inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-6 text-sm font-bold text-brand-foreground transition-colors hover:bg-brand-hover";
