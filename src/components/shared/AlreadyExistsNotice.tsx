import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  /** What already has the web address (slug) that was typed. */
  existing: { name: string; status: boolean; isDelete?: boolean };
  /** Where it is, e.g. the name of its parent category. */
  under?: string;
  isLoading?: boolean;
  onUse: () => void;
};

/** Instead of a second one with the same slug: the one that is there can be used, also when it was off. */
export default function AlreadyExistsNotice({ existing, under, isLoading, onUse }: Props) {
  const state = existing.isDelete ? ", but it is in the trash" : existing.status ? "" : ", but it is turned off";
  const action = existing.isDelete ? "Restore and use it" : existing.status ? "Use it" : "Turn on and use it";

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3"
    >
      <p className="flex-1 min-w-48 flex gap-2 text-xs text-amber-900 dark:text-amber-200">
        <TriangleAlert className="w-4 h-4 shrink-0" />
        <span>
          <strong>{existing.name}</strong>
          {under && ` (under ${under})`} already exists{state}. Use it, or change the slug to create another one.
        </span>
      </p>
      <Button type="button" size="sm" className="h-8 text-xs" onClick={onUse} disabled={isLoading}>
        {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        {action}
      </Button>
    </div>
  );
}
